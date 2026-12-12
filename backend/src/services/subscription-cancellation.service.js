import mongoose from "mongoose";

import BillingPayment from "../models/billing-payment.model.js";
import Subscription from "../models/subscription.model.js";
import SubscriptionMandate from "../models/subscription-mandate.model.js";

import { createServiceError } from "../utils/service-error.util.js";

import {
  fetchRazorpayOrder,
  fetchRazorpayOrderPayments,
  fetchRazorpaySubscription,
  cancelRazorpaySubscription,
} from "./razorpay.service.js";

import {
  acquireSubscriptionOperationLock,
  startSubscriptionOperationLockHeartbeat,
  releaseSubscriptionOperationLock,
} from "../utils/subscription-operation-lock.util.js";

const CANCELLATION_FAILURE_REASON =
  "RENEWAL_CHECKOUT_ABANDONED_BY_SUBSCRIPTION_CANCELLATION";

async function cancelCurrentAutopayMandate({
  organizationId,
  subscriptionId,
  heartbeat,
}) {
  const mandate = await SubscriptionMandate.findOne({
    organization: organizationId,
    subscription: subscriptionId,
    isCurrent: true,
  });

  if (!mandate) {
    return;
  }

  if (!mandate.razorpaySubscriptionId) {
    throw createServiceError(
      409,
      "AUTOPAY_MANDATE_ID_MISSING",
      "The current Autopay mandate cannot be verified. Cancellation requires review.",
    );
  }

  const subscriptionIdFromProvider = mandate.razorpaySubscriptionId;

  await heartbeat.assertOwnership();

  // Persist cancellation intent before contacting Razorpay.

  await SubscriptionMandate.updateOne(
    {
      _id: mandate._id,
      organization: organizationId,
      subscription: subscriptionId,
      isCurrent: true,
    },
    {
      $set: {
        cancellationStatus: "requested",
        cancellationRequestedAt: mandate.cancellationRequestedAt || new Date(),
        cancellationFailureReason: null,
      },
    },
  );

  await heartbeat.assertOwnership();

  let providerSubscription;

  try {
    // Recover a previous request whose response may have been lost.
    providerSubscription = await fetchRazorpaySubscription(
      subscriptionIdFromProvider,
    );
  } catch (error) {
    // Never let a process that lost its lock modify mandate state.
    await heartbeat.assertOwnership();

    await SubscriptionMandate.updateOne(
      {
        _id: mandate._id,
        organization: organizationId,
        subscription: subscriptionId,
        isCurrent: true,
        cancellationStatus: "requested",
      },
      {
        $set: {
          cancellationStatus: "unknown",
          cancellationFailureReason:
            error.code || "RAZORPAY_SUBSCRIPTION_FETCH_FAILED",
        },
      },
    );

    throw createServiceError(
      503,
      "AUTOPAY_CANCELLATION_STATUS_UNKNOWN",
      "Razorpay Autopay cancellation status could not be verified. Please retry cancellation.",
    );
  }

  // Keep this outside the API error handler.
  await heartbeat.assertOwnership();

  if (
    providerSubscription.id !== subscriptionIdFromProvider ||
    providerSubscription.planId !== mandate.razorpayPlanId
  ) {
    await heartbeat.assertOwnership();
    await SubscriptionMandate.updateOne(
      { _id: mandate._id },
      {
        $set: {
          cancellationStatus: "unknown",
          cancellationFailureReason: "RAZORPAY_SUBSCRIPTION_MISMATCH",
        },
      },
    );

    throw createServiceError(
      409,
      "AUTOPAY_MANDATE_VERIFICATION_FAILED",
      "Razorpay mandate details do not match the saved mandate.",
    );
  }

  const providerStatus = providerSubscription.status;

  // A terminal provider state means no future automatic debit is possible.
  if (["cancelled", "completed", "expired"].includes(providerStatus)) {
    const effectiveAt = providerSubscription.endedAt
      ? new Date(providerSubscription.endedAt * 1000)
      : new Date();
    await heartbeat.assertOwnership();
    await SubscriptionMandate.updateOne(
      { _id: mandate._id },
      {
        $set: {
          status: providerStatus,
          isCurrent: false,
          cancellationStatus: "confirmed",
          cancellationConfirmedAt: new Date(),
          cancellationEffectiveAt: effectiveAt,
          cancellationFailureReason: null,
          lastSyncedAt: new Date(),
        },
      },
    );

    return;
  }

  // A previous cancellation request may already have been scheduled.
  if (
    providerSubscription.hasScheduledChanges === true &&
    providerSubscription.changeScheduledAt
  ) {
    await heartbeat.assertOwnership();
    await SubscriptionMandate.updateOne(
      { _id: mandate._id },
      {
        $set: {
          cancellationStatus: "scheduled",
          cancellationEffectiveAt: new Date(
            providerSubscription.changeScheduledAt * 1000,
          ),
          cancellationFailureReason: null,
          lastSyncedAt: new Date(),
        },
      },
    );

    return;
  }

  await heartbeat.assertOwnership();

  let cancellationResult;

  try {
    cancellationResult = await cancelRazorpaySubscription({
      subscriptionId: subscriptionIdFromProvider,
      cancelAtCycleEnd: true,
    });
  } catch (error) {
    // Do not let a process that lost its lock modify mandate state.
    await heartbeat.assertOwnership();

    const outcomeUnknown = error.outcomeUnknown === true;

    await SubscriptionMandate.updateOne(
      {
        _id: mandate._id,
        organization: organizationId,
        subscription: subscriptionId,
        isCurrent: true,
        cancellationStatus: "requested",
      },
      {
        $set: {
          cancellationStatus: outcomeUnknown ? "unknown" : "failed",
          cancellationFailureReason:
            error.code || "RAZORPAY_CANCELLATION_FAILED",
        },
      },
    );

    throw createServiceError(
      outcomeUnknown ? 503 : 502,
      outcomeUnknown
        ? "AUTOPAY_CANCELLATION_STATUS_UNKNOWN"
        : "AUTOPAY_CANCELLATION_FAILED",
      outcomeUnknown
        ? "Razorpay cancellation outcome is unknown. Retry after reconciliation."
        : "Razorpay could not schedule Autopay cancellation. RetailFlow cancellation was not completed.",
    );
  }

  // Keep this outside the API error handler.
  await heartbeat.assertOwnership();

  if (
    cancellationResult.id !== subscriptionIdFromProvider ||
    cancellationResult.planId !== mandate.razorpayPlanId
  ) {
    await heartbeat.assertOwnership();
    await SubscriptionMandate.updateOne(
      { _id: mandate._id },
      {
        $set: {
          cancellationStatus: "unknown",
          cancellationFailureReason: "RAZORPAY_CANCELLATION_RESPONSE_MISMATCH",
        },
      },
    );

    throw createServiceError(
      503,
      "AUTOPAY_CANCELLATION_STATUS_UNKNOWN",
      "Razorpay returned an unverifiable cancellation response. Retry after reconciliation.",
    );
  }

  if (cancellationResult.status === "cancelled") {
    await heartbeat.assertOwnership();
    await SubscriptionMandate.updateOne(
      { _id: mandate._id },
      {
        $set: {
          status: "cancelled",
          isCurrent: false,
          cancellationStatus: "confirmed",
          cancellationConfirmedAt: new Date(),
          cancellationEffectiveAt: cancellationResult.endedAt
            ? new Date(cancellationResult.endedAt * 1000)
            : new Date(),
          cancellationFailureReason: null,
          lastSyncedAt: new Date(),
        },
      },
    );

    return;
  }

  if (
    cancellationResult.hasScheduledChanges === true &&
    cancellationResult.changeScheduledAt
  ) {
    await heartbeat.assertOwnership();
    await SubscriptionMandate.updateOne(
      { _id: mandate._id },
      {
        $set: {
          cancellationStatus: "scheduled",
          cancellationEffectiveAt: new Date(
            cancellationResult.changeScheduledAt * 1000,
          ),
          cancellationFailureReason: null,
          lastSyncedAt: new Date(),
        },
      },
    );

    return;
  }
  await heartbeat.assertOwnership();
  await SubscriptionMandate.updateOne(
    { _id: mandate._id },
    {
      $set: {
        cancellationStatus: "unknown",
        cancellationFailureReason: "RAZORPAY_CANCELLATION_NOT_CONFIRMED",
      },
    },
  );

  throw createServiceError(
    503,
    "AUTOPAY_CANCELLATION_NOT_CONFIRMED",
    "Razorpay has not confirmed scheduled Autopay cancellation. RetailFlow cancellation was not completed.",
  );
}

export async function cancelOrganizationSubscription({ organizationId }) {
  const lock = await acquireSubscriptionOperationLock({
    organizationId,
    operation: "cancellation",
  });

  const heartbeat = startSubscriptionOperationLockHeartbeat(lock);

  try {
    const subscription = await Subscription.findOne({
      _id: lock.subscriptionId,
      organization: organizationId,
    }).populate("plan", "code name");

    await heartbeat.assertOwnership();

    if (!subscription) {
      throw createServiceError(
        404,
        "SUBSCRIPTION_NOT_FOUND",
        "Subscription not found",
      );
    }

    if (subscription.plan?.code === "free") {
      throw createServiceError(
        400,
        "FREE_PLAN_CANCELLATION_NOT_REQUIRED",
        "Free plan does not require cancellation",
      );
    }

    if (subscription.status !== "active" || !subscription.currentPeriodEnd) {
      throw createServiceError(
        409,
        "SUBSCRIPTION_NOT_ACTIVE",
        "Only an active paid subscription can be cancelled",
      );
    }

    const now = new Date();

    const pendingChange = subscription.pendingChange;

    let capturedUpcomingPayment = null;

    if (pendingChange?.billingPayment) {
      capturedUpcomingPayment = await BillingPayment.findOne({
        _id: pendingChange.billingPayment,
        organization: organizationId,
        subscription: subscription._id,
        plan: pendingChange.plan,
        paymentType: "plan_change",
        billingInterval: pendingChange.billingInterval,
      });

      if (!capturedUpcomingPayment) {
        throw createServiceError(
          409,
          "UPCOMING_PLAN_PAYMENT_NOT_FOUND",
          "Upcoming plan payment could not be verified. Cancellation requires review.",
        );
      }

      if (
        capturedUpcomingPayment.status === "captured" &&
        capturedUpcomingPayment.reconciliation?.status !== "resolved"
      ) {
        throw createServiceError(
          409,
          "UPCOMING_PLAN_PAYMENT_RECONCILIATION_PENDING",
          "Upcoming plan payment reconciliation must finish before cancellation.",
        );
      }

      if (capturedUpcomingPayment.status !== "captured") {
        throw createServiceError(
          409,
          "UPCOMING_PLAN_PAYMENT_NOT_CAPTURED",
          "Upcoming plan payment is not in a refundable captured state. Cancellation requires review.",
        );
      }
    }

    if (subscription.currentPeriodEnd <= now) {
      throw createServiceError(
        409,
        "SUBSCRIPTION_PERIOD_ALREADY_ENDED",
        "The current subscription period has already ended",
      );
    }

    if (subscription.cancelAtPeriodEnd) {
      await cancelCurrentAutopayMandate({
        organizationId,
        subscriptionId: subscription._id,
        heartbeat,
      });

      if (capturedUpcomingPayment) {
        const session = await mongoose.startSession();

        try {
          await session.withTransaction(async () => {
            const currentSubscription = await Subscription.findOne({
              _id: subscription._id,
              organization: organizationId,
              status: "active",
              cancelAtPeriodEnd: true,
              currentPeriodEnd: subscription.currentPeriodEnd,
              "pendingChange.billingPayment": pendingChange.billingPayment,
              "pendingChange.plan": pendingChange.plan,
              "pendingChange.billingInterval": pendingChange.billingInterval,
              "pendingChange.effectiveAt": pendingChange.effectiveAt,
            }).session(session);

            if (!currentSubscription) {
              throw createServiceError(
                409,
                "UPCOMING_PLAN_REFUND_RECOVERY_CONFLICT",
                "Upcoming plan refund recovery could not verify the subscription state.",
              );
            }

            const refundPayment = await BillingPayment.findOneAndUpdate(
              {
                _id: capturedUpcomingPayment._id,
                organization: organizationId,
                subscription: subscription._id,
                plan: pendingChange.plan,
                paymentType: "plan_change",
                billingInterval: pendingChange.billingInterval,
                status: "captured",
                "reconciliation.status": "resolved",
              },
              {
                $set: {
                  status: "refund_pending",
                  refundStatus: "pending",
                  refundProcessingAt: null,
                  refundManualReviewRequired: false,
                },
              },
              {
                returnDocument: "after",
                session,
              },
            );

            if (!refundPayment) {
              throw createServiceError(
                409,
                "UPCOMING_PLAN_REFUND_RECOVERY_CONFLICT",
                "Upcoming plan payment could not be reserved for refund.",
              );
            }

            currentSubscription.pendingChange = null;

            await currentSubscription.save({ session });
          });
        } finally {
          await session.endSession();
        }
      }

      return {
        cancelAtPeriodEnd: true,
        canceledAt: subscription.canceledAt,
        currentPeriodEnd: subscription.currentPeriodEnd,
        alreadyCancelled: true,
      };
    }

    const pendingRenewal = await BillingPayment.findOne({
      organization: organizationId,
      subscription: subscription._id,
      paymentType: "renewal",
      status: {
        $in: ["pending", "authorized", "cancellation_pending"],
      },
    });

    await heartbeat.assertOwnership();

    if (pendingRenewal) {
      if (
        pendingRenewal.status === "authorized" ||
        !pendingRenewal.razorpayOrderId
      ) {
        throw createServiceError(
          409,
          "RENEWAL_PAYMENT_REQUIRES_REVIEW",
          "An existing renewal payment must be resolved before cancellation. Its Razorpay order is not safely identifiable.",
        );
      }

      if (pendingRenewal.status === "pending") {
        const reservedPayment = await BillingPayment.findOneAndUpdate(
          {
            _id: pendingRenewal._id,
            status: "pending",
          },
          {
            $set: {
              status: "cancellation_pending",
            },
          },
          {
            returnDocument: "after",
          },
        );

        if (!reservedPayment) {
          throw createServiceError(
            409,
            "RENEWAL_PAYMENT_STATE_CHANGED",
            "Renewal payment changed. Please refresh and try again",
          );
        }
      }

      let safeToAbandon = false;

      try {
        await heartbeat.assertOwnership();

        const [order, payments] = await Promise.all([
          fetchRazorpayOrder(pendingRenewal.razorpayOrderId),
          fetchRazorpayOrderPayments(pendingRenewal.razorpayOrderId),
        ]);

        await heartbeat.assertOwnership();

        safeToAbandon =
          order.status === "created" &&
          order.attempts === 0 &&
          order.amountPaid === 0 &&
          payments.length === 0;
      } catch (error) {
        // Do not modify payment state after losing the operation lock.
        await heartbeat.assertOwnership();

        await BillingPayment.updateOne(
          {
            _id: pendingRenewal._id,
            status: "cancellation_pending",
          },
          {
            $set: {
              status: "pending",
            },
          },
        );

        throw error;
      }

      if (!safeToAbandon) {
        await heartbeat.assertOwnership();

        await BillingPayment.updateOne(
          {
            _id: pendingRenewal._id,
            status: "cancellation_pending",
          },
          {
            $set: {
              status: "pending",
            },
          },
        );

        throw createServiceError(
          409,
          "RENEWAL_PAYMENT_REQUIRES_REVIEW",
          "A payment attempt exists for the renewal order. Resolve it before cancellation",
        );
      }
    }

    await heartbeat.assertOwnership();

    await cancelCurrentAutopayMandate({
      organizationId,
      subscriptionId: subscription._id,
      heartbeat,
    });

    await heartbeat.assertOwnership();

    const canceledAt = new Date();
    const session = await mongoose.startSession();

    let updatedSubscription;

    try {
      await session.withTransaction(async () => {
        // Verify that the subscription has not changed since it was read.
        const currentSubscription = await Subscription.findOne({
          _id: subscription._id,
          organization: organizationId,
          status: "active",
          cancelAtPeriodEnd: false,
          currentPeriodEnd: subscription.currentPeriodEnd,
        }).session(session);

        if (!currentSubscription) {
          throw createServiceError(
            409,
            "SUBSCRIPTION_CANCELLATION_CONFLICT",
            "Subscription changed. Please refresh and try again",
          );
        }

        const currentPendingChange = currentSubscription.pendingChange;

        const pendingChangeMatches =
          (currentPendingChange?.billingPayment?.toString() ?? null) ===
            (pendingChange?.billingPayment?.toString() ?? null) &&
          (currentPendingChange?.plan?.toString() ?? null) ===
            (pendingChange?.plan?.toString() ?? null) &&
          (currentPendingChange?.billingInterval ?? null) ===
            (pendingChange?.billingInterval ?? null) &&
          (currentPendingChange?.effectiveAt?.getTime() ?? null) ===
            (pendingChange?.effectiveAt?.getTime() ?? null);

        if (!pendingChangeMatches) {
          throw createServiceError(
            409,
            "UPCOMING_PLAN_CHANGED_DURING_CANCELLATION",
            "Upcoming plan changed during cancellation. Please refresh and try again.",
          );
        }

        // Only finalize abandonment in the same transaction that
        // schedules subscription cancellation.
        if (pendingRenewal) {
          const abandonedPayment = await BillingPayment.findOneAndUpdate(
            {
              _id: pendingRenewal._id,
              organization: organizationId,
              status: "cancellation_pending",
              paymentType: "renewal",
            },
            {
              $set: {
                status: "failed",
                failureReason: CANCELLATION_FAILURE_REASON,
              },
            },
            {
              returnDocument: "after",
              session,
            },
          );

          if (!abandonedPayment) {
            throw createServiceError(
              409,
              "RENEWAL_PAYMENT_STATE_CHANGED",
              "Renewal payment changed. Cancellation was not completed",
            );
          }
        }

        currentSubscription.cancelAtPeriodEnd = true;
        currentSubscription.canceledAt = canceledAt;

        // Refund a captured Upcoming Plan payment before clearing
        // the scheduled plan change. Both updates are atomic.
        if (capturedUpcomingPayment) {
          const refundPayment = await BillingPayment.findOneAndUpdate(
            {
              _id: capturedUpcomingPayment._id,
              organization: organizationId,
              subscription: subscription._id,
              plan: pendingChange.plan,
              paymentType: "plan_change",
              billingInterval: pendingChange.billingInterval,
              status: "captured",
              "reconciliation.status": "resolved",
            },
            {
              $set: {
                status: "refund_pending",
                refundStatus: "pending",
                refundProcessingAt: null,
                refundManualReviewRequired: false,
              },
            },
            {
              returnDocument: "after",
              session,
            },
          );

          if (!refundPayment) {
            throw createServiceError(
              409,
              "UPCOMING_PLAN_REFUND_RESERVATION_FAILED",
              "Upcoming plan payment changed. Subscription cancellation was not completed.",
            );
          }
        }

        // Cancellation takes priority over any scheduled plan change.
        currentSubscription.pendingChange = null;

        await currentSubscription.save({ session });

        updatedSubscription = currentSubscription;
      });
    } finally {
      await session.endSession();
    }

    return {
      cancelAtPeriodEnd: updatedSubscription.cancelAtPeriodEnd,
      canceledAt: updatedSubscription.canceledAt,
      currentPeriodEnd: updatedSubscription.currentPeriodEnd,
      alreadyCancelled: false,
    };
  } finally {
    heartbeat.stop();
    await releaseSubscriptionOperationLock(lock);
  }
}

export async function resumeOrganizationSubscription({ organizationId }) {
  // Resume and cancellation use the same lock to prevent concurrent changes.
  const lock = await acquireSubscriptionOperationLock({
    organizationId,
    operation: "cancellation",
  });

  const heartbeat = startSubscriptionOperationLockHeartbeat(lock);

  try {
    await heartbeat.assertOwnership();

    const now = new Date();

    const latestMandate = await SubscriptionMandate.findOne({
      organization: organizationId,
      subscription: lock.subscriptionId,
    }).sort({ createdAt: -1 });

    if (
      latestMandate &&
      (!latestMandate.isCurrent ||
        latestMandate.status !== "active" ||
        ["requested", "scheduled", "unknown", "confirmed"].includes(
          latestMandate.cancellationStatus,
        ))
    ) {
      throw createServiceError(
        409,
        "AUTOPAY_REAUTHORIZATION_REQUIRED",
        "This Autopay mandate cannot be resumed. A new Autopay authorization is required before subscription renewal can continue.",
      );
    }

    await heartbeat.assertOwnership();

    const updatedSubscription = await Subscription.findOneAndUpdate(
      {
        _id: lock.subscriptionId,
        organization: organizationId,
        status: "active",
        cancelAtPeriodEnd: true,
        currentPeriodEnd: {
          $gt: now,
        },
      },
      {
        $set: {
          cancelAtPeriodEnd: false,
          canceledAt: null,
        },
      },
      {
        returnDocument: "after",
      },
    );

    if (!updatedSubscription) {
      throw createServiceError(
        409,
        "SUBSCRIPTION_CANCELLATION_NOT_REVERSIBLE",
        "Cancellation cannot be reversed. The subscription may already have ended",
      );
    }

    return {
      cancelAtPeriodEnd: updatedSubscription.cancelAtPeriodEnd,
      canceledAt: updatedSubscription.canceledAt,
      currentPeriodEnd: updatedSubscription.currentPeriodEnd,
    };
  } finally {
    heartbeat.stop();
    await releaseSubscriptionOperationLock(lock);
  }
}
