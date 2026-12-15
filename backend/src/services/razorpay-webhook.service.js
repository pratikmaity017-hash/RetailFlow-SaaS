import { randomUUID } from "node:crypto";
import SubscriptionMandate from "../models/subscription-mandate.model.js";
import WebhookEvent from "../models/webhook-event.model.js";

import {
  processCapturedPaymentFromWebhook,
  processFailedPaymentFromWebhook,
  reconcileWebhookRazorpayOrder,
  processAutopayCapturedPaymentFromWebhook,
} from "./subscription-payment.service.js";

import {
  fetchRazorpayOrderPayments,
  fetchRazorpaySubscription,
} from "./razorpay.service.js";
import {
  processCancelledRenewalRefund,
  processRefundWebhook,
} from "./subscription-refund.service.js";

function createServiceError(message, statusCode, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

const WEBHOOK_PROCESSING_TIMEOUT_MS = 10 * 60 * 1000;

const WEBHOOK_MAX_RETRIES = 8;
const WEBHOOK_RETRY_BASE_DELAY_MS = 60 * 1000;
const WEBHOOK_RETRY_MAX_DELAY_MS = 60 * 60 * 1000;

function isRetryableWebhookError(error) {
  const statusCode = error.statusCode;

  if (!Number.isInteger(statusCode)) {
    return true;
  }

  return (
    statusCode === 408 ||
    statusCode === 409 ||
    statusCode === 429 ||
    statusCode >= 500
  );
}

function calculateWebhookRetryDelay(retryCount) {
  const delay = WEBHOOK_RETRY_BASE_DELAY_MS * 2 ** Math.max(0, retryCount);

  return Math.min(delay, WEBHOOK_RETRY_MAX_DELAY_MS);
}

function unixToDate(value) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    return null;
  }

  return new Date(value * 1000);
}

async function syncAutopayMandateFromWebhook({ eventType, payload, eventId }) {
  const eventPayload = payload?.payload ?? payload;
  const eventSubscription = eventPayload?.subscription?.entity;

  const razorpaySubscriptionId = eventSubscription?.id;

  if (!razorpaySubscriptionId) {
    throw createServiceError(
      "Autopay subscription details are missing",
      400,
      "AUTOPAY_SUBSCRIPTION_DETAILS_MISSING",
    );
  }

  const providerSubscription = await fetchRazorpaySubscription(
    razorpaySubscriptionId,
  );

  if (providerSubscription.id !== razorpaySubscriptionId) {
    throw createServiceError(
      "Razorpay subscription identity does not match the webhook event",
      409,
      "AUTOPAY_SUBSCRIPTION_IDENTITY_MISMATCH",
    );
  }

  let mandate = await SubscriptionMandate.findOne({
    razorpaySubscriptionId,
  });

  if (!mandate) {
    // The provider may have created the subscription while the API response
    // was lost. Recover only from notes returned by Razorpay's authenticated
    // subscription-fetch endpoint, never from unverified webhook notes.
    const mandateId = providerSubscription.notes?.mandateId;
    const notesOrganizationId = providerSubscription.notes?.organizationId;
    const notesSubscriptionId = providerSubscription.notes?.subscriptionId;

    if (
      typeof mandateId !== "string" ||
      !/^[a-f\d]{24}$/i.test(mandateId) ||
      typeof notesOrganizationId !== "string" ||
      !/^[a-f\d]{24}$/i.test(notesOrganizationId) ||
      typeof notesSubscriptionId !== "string" ||
      !/^[a-f\d]{24}$/i.test(notesSubscriptionId)
    ) {
      throw createServiceError(
        "Autopay mandate recovery metadata is missing or invalid",
        409,
        "AUTOPAY_MANDATE_RECOVERY_METADATA_INVALID",
      );
    }

    const unlinkedMandate = await SubscriptionMandate.findOne({
      _id: mandateId,
      organization: notesOrganizationId,
      subscription: notesSubscriptionId,
      razorpayPlanId: providerSubscription.planId,
      isCurrent: true,
      $or: [
        { razorpaySubscriptionId: null },
        { razorpaySubscriptionId: { $exists: false } },
      ],
    });

    if (!unlinkedMandate) {
      // Another webhook may have linked this exact provider subscription.
      mandate = await SubscriptionMandate.findOne({
        razorpaySubscriptionId,
      });

      if (!mandate) {
        throw createServiceError(
          "The local AutoPay mandate could not be safely recovered",
          409,
          "AUTOPAY_MANDATE_RECOVERY_CONFLICT",
        );
      }
    } else {
      try {
        mandate = await SubscriptionMandate.findOneAndUpdate(
          {
            _id: unlinkedMandate._id,
            organization: notesOrganizationId,
            subscription: notesSubscriptionId,
            razorpayPlanId: providerSubscription.planId,
            isCurrent: true,
            $or: [
              { razorpaySubscriptionId: null },
              { razorpaySubscriptionId: { $exists: false } },
            ],
          },
          {
            $set: {
              razorpaySubscriptionId,
              shortUrl: providerSubscription.shortUrl,
              failureReason: null,
              lastSyncedAt: new Date(),
            },
          },
          { returnDocument: "after" },
        );

        if (!mandate) {
          mandate = await SubscriptionMandate.findOne({
            razorpaySubscriptionId,
          });
        }
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }

        mandate = await SubscriptionMandate.findOne({
          razorpaySubscriptionId,
        });
      }

      if (!mandate) {
        throw createServiceError(
          "The provider subscription could not be linked to its local mandate",
          409,
          "AUTOPAY_MANDATE_RECOVERY_CONFLICT",
        );
      }
    }
  }

  if (
    mandate.razorpaySubscriptionId !== razorpaySubscriptionId ||
    mandate.razorpayPlanId !== providerSubscription.planId
  ) {
    throw createServiceError(
      "Razorpay subscription identity does not match the local mandate",
      409,
      "AUTOPAY_SUBSCRIPTION_IDENTITY_MISMATCH",
    );
  }

  const allowedStatuses = [
    "created",
    "authenticated",
    "active",
    "pending",
    "halted",
    "paused",
    "cancelled",
    "completed",
    "expired",
  ];

  if (!allowedStatuses.includes(providerSubscription.status)) {
    throw createServiceError(
      "Razorpay returned an unsupported mandate status",
      502,
      "AUTOPAY_SUBSCRIPTION_STATUS_INVALID",
    );
  }

  const terminalStatuses = ["cancelled", "completed", "expired"];

  const eventCreatedAt = unixToDate(payload?.created_at);

  const update = {
    $set: {
      status: providerSubscription.status,
      isCurrent: terminalStatuses.includes(providerSubscription.status)
        ? false
        : mandate.isCurrent,
      totalCount: providerSubscription.totalCount ?? mandate.totalCount,
      paidCount: providerSubscription.paidCount ?? mandate.paidCount,
      remainingCount:
        providerSubscription.remainingCount ?? mandate.remainingCount,
      startAt: unixToDate(providerSubscription.startAt),
      chargeAt: unixToDate(providerSubscription.chargeAt),
      currentStart: unixToDate(providerSubscription.currentStart),
      currentEnd: unixToDate(providerSubscription.currentEnd),
      endedAt: unixToDate(providerSubscription.endedAt),
      lastSyncedAt: new Date(),
      lastWebhookEventId: eventId || null,
    },
  };

  if (eventCreatedAt) {
    update.$max = {
      lastWebhookEventAt: eventCreatedAt,
    };
  }

  const query = {
    _id: mandate._id,
  };

  if (eventCreatedAt) {
    query.$or = [
      { lastWebhookEventAt: null },
      { lastWebhookEventAt: { $exists: false } },
      { lastWebhookEventAt: { $lte: eventCreatedAt } },
    ];
  }

  const updatedMandate = await SubscriptionMandate.findOneAndUpdate(
    query,
    update,
    {
      returnDocument: "after",
    },
  );

  return {
    synced: Boolean(updatedMandate),
    status: updatedMandate?.status || mandate.status,
  };
}

async function claimExistingWebhookEvent({ eventId, processingToken }) {
  const now = new Date();

  const staleBefore = new Date(now.getTime() - WEBHOOK_PROCESSING_TIMEOUT_MS);

  return WebhookEvent.findOneAndUpdate(
    {
      eventId,
      $or: [
        {
          status: "failed",
          nextRetryAt: { $lte: now },
        },
        {
          status: "processing",
          $or: [
            { processingStartedAt: { $lte: staleBefore } },
            { processingStartedAt: null },
            { processingStartedAt: { $exists: false } },
          ],
        },
      ],
      retryCount: { $lt: WEBHOOK_MAX_RETRIES },
    },
    {
      $set: {
        status: "processing",
        processingStartedAt: now,
        processingToken,
        failureReason: null,
        nextRetryAt: null,
      },
      $inc: {
        retryCount: 1,
      },
    },
    {
      returnDocument: "after",
    },
  );
}

async function processPaymentEvent(eventType, payload, eventId) {
  const mandateLifecycleEvents = [
    "subscription.authenticated",
    "subscription.activated",
    "subscription.pending",
    "subscription.halted",
    "subscription.paused",
    "subscription.resumed",
    "subscription.cancelled",
    "subscription.completed",
    "subscription.updated",
  ];

  if (mandateLifecycleEvents.includes(eventType)) {
    await syncAutopayMandateFromWebhook({
      eventType,
      payload,
      eventId,
    });

    return;
  }

  if (eventType === "subscription.charged") {
    const eventPayload = payload?.payload ?? payload;

    const subscription = eventPayload?.subscription?.entity;
    const payment = eventPayload?.payment?.entity;
    const razorpaySubscriptionId = subscription?.id || payment?.subscription_id;

    const invoiceId = payment?.invoice_id;
    if (
      !razorpaySubscriptionId ||
      !payment?.id ||
      !invoiceId ||
      !Number.isSafeInteger(payment.amount) ||
      !payment.currency
    ) {
      throw createServiceError(
        "Subscription charged webhook details are incomplete",
        400,
        "AUTOPAY_WEBHOOK_DETAILS_MISSING",
      );
    }

    const result = await processAutopayCapturedPaymentFromWebhook({
      razorpaySubscriptionId,
      paymentId: payment.id,
      invoiceId,
      amount: payment.amount,
      currency: payment.currency,
    });

    if (result?.refundRequired && result.billingPaymentId) {
      await processCancelledRenewalRefund({
        billingPaymentId: result.billingPaymentId,
      });
    }

    return;
  }

  // Keep all existing event handling below this point unchanged.
  if (eventType === "refund.processed" || eventType === "refund.failed") {
    const eventPayload = payload?.payload ?? payload;
    const refund = eventPayload?.refund?.entity;

    await processRefundWebhook({
      eventType,
      refund,
    });

    return;
  }
  if (eventType === "payment.failed") {
    const eventPayload = payload?.payload ?? payload;
    const payment = eventPayload?.payment?.entity;

    if (!payment?.id || !payment?.order_id) {
      throw createServiceError(
        "Failed webhook payment details are missing",
        400,
        "WEBHOOK_FAILED_PAYMENT_DETAILS_MISSING",
      );
    }

    await reconcileWebhookRazorpayOrder(payment.order_id);

    await processFailedPaymentFromWebhook({
      orderId: payment.order_id,
      paymentId: payment.id,
      amount: payment.amount,
      currency: payment.currency,
    });

    return;
  }

  // Razorpay sends payment/order entities inside payload.payload.
  // The fallback also supports a directly nested payload structure.
  const eventPayload = payload?.payload ?? payload;

  let payment = eventPayload?.payment?.entity;
  const order = eventPayload?.order?.entity;

  if (eventType === "order.paid" && !payment?.id) {
    const orderId = order?.id;

    if (!orderId) {
      throw createServiceError(
        "Paid order details are missing",
        400,
        "WEBHOOK_ORDER_DETAILS_MISSING",
      );
    }

    const payments = await fetchRazorpayOrderPayments(orderId);

    const matchingPayments = payments.filter(
      (item) =>
        item.orderId === orderId &&
        item.status === "captured" &&
        item.captured === true,
    );

    if (matchingPayments.length !== 1) {
      throw createServiceError(
        "Could not identify one captured payment for this order",
        409,
        "WEBHOOK_CAPTURED_PAYMENT_AMBIGUOUS",
      );
    }

    payment = {
      id: matchingPayments[0].id,
      order_id: matchingPayments[0].orderId,
      amount: matchingPayments[0].amount,
      currency: matchingPayments[0].currency,
    };
  }

  if (!payment?.id || !payment?.order_id) {
    throw createServiceError(
      "Webhook payment details are missing",
      400,
      "WEBHOOK_PAYMENT_DETAILS_MISSING",
    );
  }

  await reconcileWebhookRazorpayOrder(payment.order_id);

  const result = await processCapturedPaymentFromWebhook({
    orderId: payment.order_id,
    paymentId: payment.id,
    amount: payment.amount,
    currency: payment.currency,
  });

  if (result?.refundRequired && result.billingPaymentId) {
    await processCancelledRenewalRefund({
      billingPaymentId: result.billingPaymentId,
    });
  }
}

export async function processRazorpayWebhook({ eventId, eventType, payload }) {
  if (!eventId || !eventType || !payload) {
    throw createServiceError(
      "Webhook event details are incomplete",
      400,
      "WEBHOOK_EVENT_DETAILS_INVALID",
    );
  }

  const processingToken = randomUUID();

  let webhookEvent;

  try {
    webhookEvent = await WebhookEvent.create({
      eventId,
      eventType,
      payload,
      status: "processing",
      processingStartedAt: new Date(),
      processingToken,
    });
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    webhookEvent = await claimExistingWebhookEvent({
      eventId,
      processingToken,
    });

    if (!webhookEvent) {
      const existingEvent = await WebhookEvent.findOne({ eventId });

      if (!existingEvent) {
        throw error;
      }

      if (existingEvent.status === "processed") {
        return {
          duplicate: true,
          processed: true,
        };
      }

      return {
        duplicate: true,
        processing: true,
      };
    }
  }

  // Always process the stored event data, not duplicate request data.
  const storedEventType = webhookEvent.eventType;
  const storedPayload = webhookEvent.payload;

  try {
    await processPaymentEvent(storedEventType, storedPayload, eventId);

    const completedEvent = await WebhookEvent.findOneAndUpdate(
      {
        _id: webhookEvent._id,
        status: "processing",
        processingToken,
      },
      {
        $set: {
          status: "processed",
          processedAt: new Date(),
          processingStartedAt: null,
          processingToken: null,
          failureReason: null,
          nextRetryAt: null,
        },
      },
      {
        returnDocument: "after",
      },
    );

    if (!completedEvent) {
      return {
        duplicate: true,
        processing: true,
      };
    }

    return {
      duplicate: false,
      processed: true,
    };
  } catch (error) {
    const shouldRetry =
      isRetryableWebhookError(error) &&
      webhookEvent.retryCount < WEBHOOK_MAX_RETRIES;

    const nextRetryAt = shouldRetry
      ? new Date(
          Date.now() + calculateWebhookRetryDelay(webhookEvent.retryCount),
        )
      : null;

    await WebhookEvent.findOneAndUpdate(
      {
        _id: webhookEvent._id,
        status: "processing",
        processingToken,
      },
      {
        $set: {
          status: "failed",
          processingStartedAt: null,
          processingToken: null,
          failureReason: error.message.slice(0, 1000),
          nextRetryAt,
        },
      },
    );

    throw error;
  }
}

export async function recoverWebhookEvents({ batchSize = 10 } = {}) {
  const now = new Date();

  const staleBefore = new Date(now.getTime() - WEBHOOK_PROCESSING_TIMEOUT_MS);

  const candidates = await WebhookEvent.find({
    retryCount: { $lt: WEBHOOK_MAX_RETRIES },
    $or: [
      {
        status: "failed",
        nextRetryAt: { $lte: now },
      },
      {
        status: "processing",
        $or: [
          { processingStartedAt: { $lte: staleBefore } },
          { processingStartedAt: null },
          { processingStartedAt: { $exists: false } },
        ],
      },
    ],
  })
    .select("_id")
    .sort({ createdAt: 1 })
    .limit(batchSize)
    .lean();

  let processed = 0;
  let failed = 0;
  let skipped = 0;

  for (const candidate of candidates) {
    const processingToken = randomUUID();
    const claimTime = new Date();

    const claimStaleBefore = new Date(
      claimTime.getTime() - WEBHOOK_PROCESSING_TIMEOUT_MS,
    );

    const claimedEvent = await WebhookEvent.findOneAndUpdate(
      {
        _id: candidate._id,
        retryCount: { $lt: WEBHOOK_MAX_RETRIES },
        $or: [
          {
            status: "failed",
            nextRetryAt: { $lte: claimTime },
          },
          {
            status: "processing",
            $or: [
              { processingStartedAt: { $lte: claimStaleBefore } },
              { processingStartedAt: null },
              { processingStartedAt: { $exists: false } },
            ],
          },
        ],
      },
      {
        $set: {
          status: "processing",
          processingStartedAt: claimTime,
          processingToken,
          failureReason: null,
          nextRetryAt: null,
        },
        $inc: {
          retryCount: 1,
        },
      },
      {
        returnDocument: "after",
      },
    );

    if (!claimedEvent) {
      skipped += 1;
      continue;
    }

    try {
      await processPaymentEvent(
        claimedEvent.eventType,
        claimedEvent.payload,
        claimedEvent.eventId,
      );

      const completedEvent = await WebhookEvent.findOneAndUpdate(
        {
          _id: claimedEvent._id,
          status: "processing",
          processingToken,
        },
        {
          $set: {
            status: "processed",
            processedAt: new Date(),
            processingStartedAt: null,
            processingToken: null,
            failureReason: null,
            nextRetryAt: null,
          },
        },
      );

      if (completedEvent) {
        processed += 1;
      } else {
        skipped += 1;
      }
    } catch (error) {
      const shouldRetry =
        isRetryableWebhookError(error) &&
        claimedEvent.retryCount < WEBHOOK_MAX_RETRIES;

      const nextRetryAt = shouldRetry
        ? new Date(
            Date.now() + calculateWebhookRetryDelay(claimedEvent.retryCount),
          )
        : null;

      await WebhookEvent.findOneAndUpdate(
        {
          _id: claimedEvent._id,
          status: "processing",
          processingToken,
        },
        {
          $set: {
            status: "failed",
            processingStartedAt: null,
            processingToken: null,
            failureReason: error.message.slice(0, 1000),
            nextRetryAt,
          },
        },
      );

      failed += 1;

      console.error(
        `Webhook recovery failed for event ${claimedEvent.eventId}:`,
        error.message,
      );
    }
  }

  return {
    checked: candidates.length,
    processed,
    failed,
    skipped,
  };
}
