const GRACE_PERIOD_DAYS = 7;

export const getSubscriptionAccessState = (subscription, now = new Date()) => {
  if (!subscription || !subscription.plan) {
    return {
      status: "inactive",
      accessAllowed: false,
      reason: "SUBSCRIPTION_NOT_FOUND",
      gracePeriodEndsAt: null,
    };
  }

  const storedStatus = subscription.status;
  const plan = subscription.plan;

  if (storedStatus === "canceled") {
    return {
      status: "canceled",
      accessAllowed: false,
      reason: "SUBSCRIPTION_CANCELED",
      gracePeriodEndsAt: null,
    };
  }

  if (storedStatus === "expired") {
    return {
      status: "expired",
      accessAllowed: false,
      reason: "SUBSCRIPTION_EXPIRED",
      gracePeriodEndsAt: null,
    };
  }

  const planCode = String(plan.code || "").toLowerCase();
  const planName = String(plan.name || "").toLowerCase();

  const isFreePlan =
    planCode === "free" || planName === "free" || plan.isFree === true;

  if (isFreePlan) {
    return {
      status: storedStatus === "active" ? "active" : storedStatus,
      accessAllowed: storedStatus === "active",
      reason:
        storedStatus === "active"
          ? "FREE_PLAN_ACTIVE"
          : "SUBSCRIPTION_NOT_ACTIVE",
      gracePeriodEndsAt: null,
    };
  }

  const periodEnd = subscription.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd)
    : null;

  if (!periodEnd || Number.isNaN(periodEnd.getTime())) {
    return {
      status: "expired",
      accessAllowed: false,
      reason: "INVALID_SUBSCRIPTION_EXPIRY",
      gracePeriodEndsAt: null,
    };
  }

  if (storedStatus === "active" && periodEnd.getTime() > now.getTime()) {
    return {
      status: "active",
      accessAllowed: true,
      reason: "SUBSCRIPTION_ACTIVE",
      gracePeriodEndsAt: null,
    };
  }

  if (storedStatus === "active" || storedStatus === "past_due") {
    if (
      subscription.cancelAtPeriodEnd === true &&
      periodEnd.getTime() <= now.getTime()
    ) {
      return {
        status: "expired",
        accessAllowed: false,
        reason: "SUBSCRIPTION_CANCELED_AT_PERIOD_END",
        gracePeriodEndsAt: null,
      };
    }

    const calculatedGraceEnd = new Date(
      periodEnd.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000,
    );

    const storedGraceEnd = subscription.gracePeriodEndsAt
      ? new Date(subscription.gracePeriodEndsAt)
      : null;

    const gracePeriodEndsAt =
      storedGraceEnd && !Number.isNaN(storedGraceEnd.getTime())
        ? storedGraceEnd
        : calculatedGraceEnd;

    if (gracePeriodEndsAt.getTime() > now.getTime()) {
      return {
        status: "past_due",
        accessAllowed: true,
        reason: "SUBSCRIPTION_IN_GRACE_PERIOD",
        gracePeriodEndsAt,
      };
    }
  }

  return {
    status: "expired",
    accessAllowed: false,
    reason: "SUBSCRIPTION_EXPIRED",
    gracePeriodEndsAt: null,
  };
};
