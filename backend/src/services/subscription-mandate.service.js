import BillingPayment from "../models/billing-payment.model.js";
import Subscription from "../models/subscription.model.js";
import SubscriptionPlan from "../models/subscription-plan.model.js";
import SubscriptionMandate from "../models/subscription-mandate.model.js";

import {
  createRazorpaySubscription,
  fetchRazorpayPlan,
} from "./razorpay.service.js";
import {
  acquireSubscriptionOperationLock,
  startSubscriptionOperationLockHeartbeat,
  releaseSubscriptionOperationLock,
} from "../utils/subscription-operation-lock.util.js";

function createServiceError(message, statusCode, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

const AUTOPAY_TERMS_VERSION = "retailflow-autopay-v1";
const AUTHORIZATION_EXPIRY_SECONDS = 48 * 60 * 60;

const PROVIDER_STATUSES = [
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

function unixToDate(value) {
  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    return value;
  }

  if (typeof value === "number") {
    return new Date(value * 1000);
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function buildMandateResponse(mandate) {
  return {
    mandateId: mandate._id,
    razorpaySubscriptionId: mandate.razorpaySubscriptionId,
    status: mandate.status,
    authorizationUrl: mandate.shortUrl,
    amountPaise: mandate.amountPaise,
    currency: mandate.currency,
    billingInterval: mandate.billingInterval,
    plan: mandate.plan,
    createdAt: mandate.createdAt,
  };
}

async function createSubscriptionMandateWithLock({
  organizationId,
  planCode,
  billingInterval,
  consentAccepted,
  heartbeat,
}) {
  if (!["monthly", "quarterly", "yearly"].includes(billingInterval)) {
    throw createServiceError(
      "Invalid billing interval",
      400,
      "INVALID_BILLING_INTERVAL",
    );
  }

  if (consentAccepted !== true) {
    throw createServiceError(
      "Explicit Autopay consent is required",
      400,
      "AUTOPAY_CONSENT_REQUIRED",
    );
  }

  if (typeof planCode !== "string" || !/^[a-z0-9_-]{1,50}$/.test(planCode)) {
    throw createServiceError(
      "Invalid subscription plan",
      400,
      "INVALID_SUBSCRIPTION_PLAN",
    );
  }

  const subscription = await Subscription.findOne({
    organization: organizationId,
  }).populate("plan", "code name isActive");

  if (!subscription) {
    throw createServiceError(
      "Organization subscription was not found",
      404,
      "SUBSCRIPTION_NOT_FOUND",
    );
  }

  if (subscription.status !== "active" || !subscription.plan?.isActive) {
    throw createServiceError(
      "Current subscription is not eligible for Autopay setup",
      409,
      "SUBSCRIPTION_NOT_ELIGIBLE",
    );
  }

  // Initial Autopay setup is only for Free-to-Paid checkout.
  // Paid plan changes must continue through the existing plan-change flow.
  if (subscription.plan.code !== "free") {
    throw createServiceError(
      "Autopay setup for an existing paid subscription is not available through initial checkout",
      409,
      "PAID_SUBSCRIPTION_ALREADY_EXISTS",
    );
  }

  if (subscription.pendingChange || subscription.cancelAtPeriodEnd) {
    throw createServiceError(
      "Resolve the pending subscription operation before creating an Autopay mandate",
      409,
      "SUBSCRIPTION_OPERATION_PENDING",
    );
  }

  const plan = await SubscriptionPlan.findOne({
    code: planCode,
    isActive: true,
  });

  if (!plan || plan.code === "free") {
    throw createServiceError(
      "Selected paid subscription plan was not found",
      404,
      "SUBSCRIPTION_PLAN_NOT_FOUND",
    );
  }

  const selectedPrice = plan.prices?.[billingInterval];

  if (
    !selectedPrice ||
    !Number.isSafeInteger(selectedPrice.amountPaise) ||
    selectedPrice.amountPaise < 100 ||
    selectedPrice.currency !== "INR"
  ) {
    throw createServiceError(
      "Selected plan price is invalid or not configured",
      400,
      "PLAN_PRICE_NOT_CONFIGURED",
    );
  }

  const razorpayPlanId = selectedPrice.razorpayPlanId;

  if (
    typeof razorpayPlanId !== "string" ||
    !/^plan_[A-Za-z0-9]+$/.test(razorpayPlanId)
  ) {
    throw createServiceError(
      "Razorpay Plan is not configured for this billing interval",
      409,
      "RAZORPAY_PLAN_NOT_CONFIGURED",
    );
  }

  const providerPeriod = billingInterval === "yearly" ? "yearly" : "monthly";

  const providerInterval = billingInterval === "quarterly" ? 3 : 1;

  const razorpayPlan = await fetchRazorpayPlan(razorpayPlanId);

  if (
    razorpayPlan.id !== razorpayPlanId ||
    razorpayPlan.period !== providerPeriod ||
    razorpayPlan.interval !== providerInterval ||
    razorpayPlan.item?.amount !== selectedPrice.amountPaise ||
    razorpayPlan.item?.currency !== selectedPrice.currency
  ) {
    throw createServiceError(
      "Razorpay Plan details do not match the selected subscription price and billing interval",
      409,
      "RAZORPAY_PLAN_DETAILS_MISMATCH",
    );
  }

  // Do not allow a manual checkout and Autopay checkout
  // to remain unresolved simultaneously.
  const unresolvedPayment = await BillingPayment.findOne({
    organization: organizationId,
    status: {
      $in: ["pending", "authorized", "cancellation_pending", "refund_pending"],
    },
  }).select("_id paymentType status");

  if (unresolvedPayment) {
    throw createServiceError(
      "An unresolved billing payment already exists. Recover or resolve it before creating an Autopay mandate.",
      409,
      "UNRESOLVED_BILLING_PAYMENT_EXISTS",
    );
  }

  // The unique current-mandate index also protects against
  // concurrent mandate creation requests.
  const existingMandate = await SubscriptionMandate.findOne({
    subscription: subscription._id,
    isCurrent: true,
  });

  if (existingMandate) {
    const sameSelection =
      existingMandate.plan.toString() === plan._id.toString() &&
      existingMandate.billingInterval === billingInterval;

    if (
      sameSelection &&
      existingMandate.razorpaySubscriptionId &&
      existingMandate.shortUrl &&
      existingMandate.status === "created"
    ) {
      return buildMandateResponse(existingMandate);
    }

    throw createServiceError(
      "A current Autopay mandate already exists or requires reconciliation",
      409,
      "CURRENT_AUTOPAY_MANDATE_EXISTS",
    );
  }

  const totalCount =
    billingInterval === "monthly"
      ? 1200
      : billingInterval === "quarterly"
        ? 400
        : 100;

  const now = new Date();

  const expireBy =
    Math.floor(now.getTime() / 1000) + AUTHORIZATION_EXPIRY_SECONDS;

  // Persist the local mandate before making the external API call.
  let mandate;

  try {
    mandate = await SubscriptionMandate.create({
      organization: organizationId,
      subscription: subscription._id,
      plan: plan._id,
      gateway: "razorpay",
      razorpayPlanId,
      billingInterval,
      amountPaise: selectedPrice.amountPaise,
      currency: selectedPrice.currency,
      status: "created",
      isCurrent: true,
      totalCount,
      paidCount: 0,
      remainingCount: totalCount,
      expireBy: new Date(expireBy * 1000),

      consent: {
        accepted: true,
        acceptedAt: now,
        planCode: plan.code,
        amountPaise: selectedPrice.amountPaise,
        currency: selectedPrice.currency,
        billingInterval,
        termsVersion: AUTOPAY_TERMS_VERSION,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      throw createServiceError(
        "Another Autopay mandate request is already being created",
        409,
        "AUTOPAY_MANDATE_CREATION_CONFLICT",
      );
    }

    throw error;
  }

  let razorpaySubscription;

  try {
    await heartbeat.assertOwnership();
    razorpaySubscription = await createRazorpaySubscription({
      planId: razorpayPlanId,
      period: billingInterval,
      totalCount,
      expireBy,
      customerNotify: true,
      notes: {
        mandateId: mandate._id.toString(),
        organizationId: organizationId.toString(),
        subscriptionId: subscription._id.toString(),
        planCode: plan.code,
        billingInterval,
      },
    });
  } catch (error) {
    // An unknown outcome must never be treated as a definite failure.
    // Keep the current local record so another request cannot
    // accidentally create a duplicate Razorpay subscription.
    if (error.outcomeUnknown === true) {
      await SubscriptionMandate.updateOne(
        { _id: mandate._id },
        {
          $set: {
            failureReason: "RAZORPAY_SUBSCRIPTION_CREATION_OUTCOME_UNKNOWN",
          },
        },
      );

      throw createServiceError(
        "Razorpay subscription creation outcome is unknown. Do not retry automatically; reconciliation is required.",
        503,
        "RAZORPAY_SUBSCRIPTION_CREATION_OUTCOME_UNKNOWN",
      );
    }

    await SubscriptionMandate.updateOne(
      {
        _id: mandate._id,
        isCurrent: true,
      },
      {
        $set: {
          status: "failed",
          isCurrent: false,
          failureReason: error.code || "RAZORPAY_SUBSCRIPTION_CREATION_FAILED",
          endedAt: new Date(),
        },
      },
    );

    throw error;
  }

  if (
    typeof razorpaySubscription?.id !== "string" ||
    !/^sub_[A-Za-z0-9]+$/.test(razorpaySubscription.id) ||
    razorpaySubscription.planId !== razorpayPlanId ||
    !PROVIDER_STATUSES.includes(razorpaySubscription.status) ||
    typeof razorpaySubscription.shortUrl !== "string" ||
    !/^https:\/\/rzp\.io\//.test(razorpaySubscription.shortUrl)
  ) {
    await SubscriptionMandate.updateOne(
      { _id: mandate._id },
      {
        $set: {
          failureReason: "RAZORPAY_SUBSCRIPTION_RESPONSE_INVALID",
        },
      },
    );

    throw createServiceError(
      "Razorpay returned an incomplete subscription response. Reconciliation is required.",
      503,
      "RAZORPAY_SUBSCRIPTION_RESPONSE_INVALID",
    );
  }

  const updatedMandate = await SubscriptionMandate.findOneAndUpdate(
    {
      _id: mandate._id,
      isCurrent: true,
      status: "created",
      razorpaySubscriptionId: null,
    },
    {
      $set: {
        razorpaySubscriptionId: razorpaySubscription.id,
        status: razorpaySubscription.status,
        shortUrl: razorpaySubscription.shortUrl,
        totalCount: razorpaySubscription.totalCount ?? totalCount,
        paidCount: razorpaySubscription.paidCount ?? 0,
        remainingCount: razorpaySubscription.remainingCount ?? totalCount,
        startAt: unixToDate(razorpaySubscription.startAt),
        chargeAt: unixToDate(razorpaySubscription.chargeAt),
        currentStart: unixToDate(razorpaySubscription.currentStart),
        currentEnd: unixToDate(razorpaySubscription.currentEnd),
        lastSyncedAt: new Date(),
        failureReason: null,
      },
    },
    {
      returnDocument: "after",
    },
  );

  if (!updatedMandate) {
    // The provider may have created the subscription.
    // Never create another one merely because local persistence failed.
    throw createServiceError(
      "Razorpay subscription was created but local synchronization is pending",
      503,
      "AUTOPAY_MANDATE_SYNC_PENDING",
    );
  }

  return buildMandateResponse(updatedMandate);
}

export async function createSubscriptionMandate(input) {
  const lock = await acquireSubscriptionOperationLock({
    organizationId: input.organizationId,
    operation: "autopay_mandate",
  });

  const heartbeat = startSubscriptionOperationLockHeartbeat(lock);

  try {
    await heartbeat.assertOwnership();
    const result = await createSubscriptionMandateWithLock({ ...input, heartbeat });
    await heartbeat.assertOwnership();
    return result;
  } finally {
    heartbeat.stop();
    await releaseSubscriptionOperationLock(lock);
  }
}