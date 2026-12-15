import Subscription from "../models/subscription.model.js";
import SubscriptionMandate from "../models/subscription-mandate.model.js";
import { createServiceError } from "../utils/service-error.util.js";
import { getSubscriptionAccessState } from "../utils/subscription-access.util.js";

export async function getOrganizationSubscription({ organizationId }) {
  const subscription = await Subscription.findOne({
    organization: organizationId,
  }).populate({
    path: "plan",
    select: "code name description prices entitlements isActive",
  });

  if (!subscription) {
    throw createServiceError(
      404,
      "SUBSCRIPTION_NOT_FOUND",
      "Subscription not found for this organization",
    );
  }

  if (!subscription.plan) {
    throw createServiceError(
      500,
      "SUBSCRIPTION_PLAN_UNAVAILABLE",
      "The subscription plan could not be found",
    );
  }

  const plan = subscription.plan;

  // Calculate the effective status using the actual billing expiry date.
  const accessState = getSubscriptionAccessState(subscription, new Date());

  const currentMandate = await SubscriptionMandate.findOne({
    subscription: subscription._id,
    isCurrent: true,
  }).select(
    [
      "razorpaySubscriptionId",
      "status",
      "amountPaise",
      "currency",
      "billingInterval",
      "cancellationStatus",
      "cancellationRequestedAt",
      "cancellationConfirmedAt",
      "cancellationEffectiveAt",
      "createdAt",
      "lastSyncedAt",
    ].join(" "),
  );

  return {
    subscription: {
      id: subscription._id,

      // Keep the original database status for backward compatibility.
      status: subscription.status,

      // Effective status reflects the actual expiry date.
      effectiveStatus: accessState.status,
      accessAllowed: accessState.accessAllowed,
      accessReason: accessState.reason,
      effectiveGracePeriodEndsAt: accessState.gracePeriodEndsAt,

      billingInterval: subscription.billingInterval,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      nextBillingAt: subscription.nextBillingAt,
      gracePeriodEndsAt: subscription.gracePeriodEndsAt,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      canceledAt: subscription.canceledAt,
      pendingChange: subscription.pendingChange,
      lastPaymentAt: subscription.lastPaymentAt,
    },

    plan: {
      id: plan._id,
      code: plan.code,
      name: plan.name,
      description: plan.description,
      prices: {
        monthly: plan.prices?.monthly ?? null,
        quarterly: plan.prices?.quarterly ?? null,
        yearly: plan.prices?.yearly ?? null,
      },
      entitlements: {
        features: Object.fromEntries(plan.entitlements?.features ?? []),
        limits: Object.fromEntries(plan.entitlements?.limits ?? []),
      },
      isActive: plan.isActive,
    },

    autopay: currentMandate
      ? {
          mandateId: currentMandate._id,
          razorpaySubscriptionId: currentMandate.razorpaySubscriptionId,
          status: currentMandate.status,
          amountPaise: currentMandate.amountPaise,
          currency: currentMandate.currency,
          billingInterval: currentMandate.billingInterval,
          cancellationStatus: currentMandate.cancellationStatus,
          cancellationRequestedAt: currentMandate.cancellationRequestedAt,
          cancellationConfirmedAt: currentMandate.cancellationConfirmedAt,
          cancellationEffectiveAt: currentMandate.cancellationEffectiveAt,
          createdAt: currentMandate.createdAt,
          lastSyncedAt: currentMandate.lastSyncedAt,
        }
      : null,
  };
}
