import mongoose from "mongoose";
import BillingPayment from "../models/billing-payment.model.js";
import Subscription from "../models/subscription.model.js";

import { env } from "../config/env.js";
import {
  createRazorpayOrder,
  fetchRazorpayOrdersByReceipt,
} from "./razorpay.service.js";

import {
  acquireSubscriptionOperationLock,
  startSubscriptionOperationLockHeartbeat,
  releaseSubscriptionOperationLock,
} from "../utils/subscription-operation-lock.util.js";
import { createLifecycleSafeBillingPayment } from "../utils/create-lifecycle-safe-billing-payment.util.js";

function createServiceError(message, statusCode, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function calculatePeriodEnd(startDate, billingInterval) {
  if (!["monthly", "yearly"].includes(billingInterval)) {
    throw createServiceError(
      "Invalid billing interval",
      400,
      "INVALID_BILLING_INTERVAL",
    );
  }

  const originalDate = new Date(startDate);
  const originalDay = originalDate.getUTCDate();

  const targetYear =
    originalDate.getUTCFullYear() + (billingInterval === "yearly" ? 1 : 0);

  const targetMonth =
    originalDate.getUTCMonth() + (billingInterval === "monthly" ? 1 : 0);

  const normalizedTarget = new Date(Date.UTC(targetYear, targetMonth, 1));

  const lastDayOfTargetMonth = new Date(
    Date.UTC(
      normalizedTarget.getUTCFullYear(),
      normalizedTarget.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate();

  const endDate = new Date(originalDate);

  endDate.setUTCDate(1);
  endDate.setUTCFullYear(
    normalizedTarget.getUTCFullYear(),
    normalizedTarget.getUTCMonth(),
    1,
  );

  endDate.setUTCDate(Math.min(originalDay, lastDayOfTargetMonth));

  return endDate;
}

async function findExistingRazorpayOrder(billingPayment) {
  const receipt = billingPayment._id.toString();

  const orders = await fetchRazorpayOrdersByReceipt(receipt);

  const matchingOrders = orders.filter((order) => order.receipt === receipt);

  if (matchingOrders.length > 1) {
    throw createServiceError(
      "Multiple Razorpay orders found for this billing payment. Manual review is required.",
      409,
      "MULTIPLE_RAZORPAY_ORDERS_FOUND",
    );
  }

  if (matchingOrders.length === 0) {
    return null;
  }

  const order = matchingOrders[0];
  await billingPayment.populate("plan", "code");

  const expectedNotes = {
    billingPaymentId: receipt,
    organizationId: billingPayment.organization?.toString(),
    planCode: billingPayment.plan?.code,
    billingInterval: billingPayment.billingInterval,
    paymentType: billingPayment.paymentType,
  };

  const notesMismatch = Object.entries(expectedNotes).some(
    ([key, value]) => !value || order.notes?.[key] !== String(value),
  );

  if (
    order.receipt !== receipt ||
    order.amount !== billingPayment.amountPaise ||
    order.currency !== billingPayment.currency ||
    notesMismatch
  ) {
    throw createServiceError(
      "Razorpay order details do not match the billing payment. Manual review is required.",
      409,
      "RAZORPAY_ORDER_DETAILS_MISMATCH",
    );
  }

  return order;
}

async function saveRazorpayOrder(billingPayment, razorpayOrder) {
  const savedPayment = await BillingPayment.findOneAndUpdate(
    {
      _id: billingPayment._id,
      status: "pending",
      orderCreationStatus: {
        $in: ["creating", "unknown"],
      },
    },
    {
      $set: {
        razorpayOrderId: razorpayOrder.id,
        orderCreationStatus: "created",
        failureReason: null,
      },
    },
    {
      returnDocument: "after",
    },
  );

  if (!savedPayment) {
    throw createServiceError(
      "Could not safely save the recovered Razorpay order.",
      409,
      "RENEWAL_PAYMENT_STATE_CHANGED",
    );
  }

  return savedPayment;
}

function buildRenewalCheckout({
  billingPayment,
  razorpayOrder,
  plan,
  billingInterval,
}) {
  return {
    payment: {
      id: billingPayment._id,
      type: billingPayment.paymentType,
      amountPaise: billingPayment.amountPaise,
      currency: billingPayment.currency,
      status: billingPayment.status,
    },

    checkout: {
      keyId: env.RAZORPAY_KEY_ID,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,

      plan: {
        code: plan.code,
        name: plan.name,
      },

      billingInterval,
      paymentType: "renewal",
    },
  };
}

export async function createSubscriptionRenewal({
  organizationId,
  billingInterval,
}) {
  if (!["monthly", "yearly"].includes(billingInterval)) {
    throw createServiceError(
      "Invalid billing interval",
      400,
      "INVALID_BILLING_INTERVAL",
    );
  }

  const lock = await acquireSubscriptionOperationLock({
    organizationId,
    operation: "renewal",
  });

  const heartbeat = startSubscriptionOperationLockHeartbeat(lock);

  try {
    const subscription = await Subscription.findOne({
      _id: lock.subscriptionId,
      organization: organizationId,
    })
      .populate("plan", "code name isActive prices")
      .populate("pendingChange.plan", "code name isActive prices")
      .populate("pendingChange.billingPayment");

    await heartbeat.assertOwnership();

    if (!subscription) {
      throw createServiceError(
        "Organization subscription was not found",
        404,
        "SUBSCRIPTION_NOT_FOUND",
      );
    }

    if (!subscription.plan) {
      throw createServiceError(
        "Current subscription plan was not found",
        404,
        "SUBSCRIPTION_PLAN_NOT_FOUND",
      );
    }

    const pendingChange = subscription.pendingChange;
    const isPlanChange = Boolean(pendingChange);

    const checkoutPlan = isPlanChange ? pendingChange.plan : subscription.plan;

    const checkoutBillingInterval = isPlanChange
      ? pendingChange.billingInterval
      : billingInterval;

    if (isPlanChange) {
      if (!checkoutPlan) {
        throw createServiceError(
          "Scheduled subscription plan was not found",
          409,
          "PENDING_CHANGE_PLAN_NOT_FOUND",
        );
      }

      if (
        !pendingChange.effectiveAt ||
        pendingChange.effectiveAt.getTime() !==
          subscription.currentPeriodEnd?.getTime()
      ) {
        throw createServiceError(
          "Scheduled plan change period does not match the subscription period",
          409,
          "PENDING_CHANGE_PERIOD_MISMATCH",
        );
      }

      if (pendingChange.effectiveAt > new Date()) {
        throw createServiceError(
          "Scheduled plan change is not due yet",
          409,
          "PENDING_PLAN_CHANGE_NOT_DUE",
        );
      }

      if (billingInterval !== pendingChange.billingInterval) {
        throw createServiceError(
          "Billing interval does not match the scheduled plan change",
          409,
          "PENDING_PLAN_CHANGE_INTERVAL_MISMATCH",
        );
      }
    }

    if (subscription.cancelAtPeriodEnd) {
      throw createServiceError(
        "Subscription cancellation is already scheduled. Resume the subscription before renewing.",
        409,
        "SUBSCRIPTION_CANCELLATION_SCHEDULED",
      );
    }

    if (subscription.plan.code === "free") {
      throw createServiceError(
        "Free plan does not require renewal",
        400,
        "FREE_PLAN_RENEWAL_NOT_REQUIRED",
      );
    }

    if (!isPlanChange && !checkoutPlan.isActive) {
      throw createServiceError(
        "Current subscription plan is no longer available",
        409,
        "SUBSCRIPTION_PLAN_INACTIVE",
      );
    }

    if (!["active", "past_due", "expired"].includes(subscription.status)) {
      throw createServiceError(
        "Subscription is not eligible for renewal",
        409,
        "SUBSCRIPTION_NOT_ELIGIBLE_FOR_RENEWAL",
      );
    }

    if (!subscription.currentPeriodEnd) {
      throw createServiceError(
        "Subscription period end date is not configured",
        409,
        "SUBSCRIPTION_PERIOD_NOT_CONFIGURED",
      );
    }

    // A prepaid plan change is activated at the end of the current period.
    // No new Razorpay order or payment is created.
    if (isPlanChange) {
      const session = await mongoose.startSession();

      let activationResult;

      try {
        await session.withTransaction(async () => {
          const currentSubscription = await Subscription.findOne({
            _id: subscription._id,
            organization: organizationId,
          }).session(session);

          if (!currentSubscription) {
            throw createServiceError(
              "Organization subscription was not found",
              404,
              "SUBSCRIPTION_NOT_FOUND",
            );
          }

          const currentPendingChange = currentSubscription.pendingChange;

          if (
            !currentPendingChange ||
            String(currentPendingChange.billingPayment) !==
              String(pendingChange.billingPayment._id) ||
            String(currentPendingChange.plan) !==
              String(pendingChange.plan._id) ||
            currentPendingChange.billingInterval !==
              pendingChange.billingInterval
          ) {
            throw createServiceError(
              "Scheduled plan change details have changed",
              409,
              "PENDING_CHANGE_DETAILS_MISMATCH",
            );
          }

          const effectiveAt = new Date(currentSubscription.currentPeriodEnd);

          if (
            !currentPendingChange.effectiveAt ||
            currentPendingChange.effectiveAt.getTime() !== effectiveAt.getTime()
          ) {
            throw createServiceError(
              "Scheduled plan change period does not match the subscription period",
              409,
              "PENDING_CHANGE_PERIOD_MISMATCH",
            );
          }

          if (effectiveAt > new Date()) {
            throw createServiceError(
              "Scheduled plan change is not due yet",
              409,
              "PENDING_PLAN_CHANGE_NOT_DUE",
            );
          }

          const prepaidPayment = await BillingPayment.findOne({
            _id: currentPendingChange.billingPayment,
            organization: organizationId,
            subscription: currentSubscription._id,
            plan: currentPendingChange.plan,
            paymentType: "plan_change",
            billingInterval: currentPendingChange.billingInterval,
            status: "captured",
          }).session(session);

          if (!prepaidPayment) {
            throw createServiceError(
              "Prepaid plan change payment could not be verified",
              409,
              "PREPAID_PLAN_CHANGE_PAYMENT_NOT_FOUND",
            );
          }

          if (
            !["active", "past_due", "expired"].includes(
              currentSubscription.status,
            )
          ) {
            throw createServiceError(
              "Subscription is not eligible for scheduled plan activation",
              409,
              "SUBSCRIPTION_NOT_ELIGIBLE_FOR_PLAN_CHANGE",
            );
          }

          if (currentSubscription.cancelAtPeriodEnd) {
            throw createServiceError(
              "Subscription cancellation is scheduled",
              409,
              "SUBSCRIPTION_CANCELLATION_SCHEDULED",
            );
          }

          const nextPeriodEnd = calculatePeriodEnd(
            effectiveAt,
            currentPendingChange.billingInterval,
          );

          // Activate using the already captured prepaid payment.
          // Do not create another BillingPayment or Razorpay order.

          // Verify lock ownership atomically with the subscription update.
          const activationTime = new Date();

          const activationUpdate = await Subscription.updateOne(
            {
              _id: currentSubscription._id,
              organization: organizationId,

              status: { $in: ["active", "past_due", "expired"] },
              currentPeriodEnd: currentSubscription.currentPeriodEnd,
              cancelAtPeriodEnd: { $ne: true },

              "pendingChange.plan": currentPendingChange.plan,
              "pendingChange.billingInterval":
                currentPendingChange.billingInterval,
              "pendingChange.billingPayment":
                currentPendingChange.billingPayment,
              "pendingChange.effectiveAt": effectiveAt,

              "billingOperationLock.token": lock.token,
              "billingOperationLock.expiresAt": {
                $gt: activationTime,
              },
            },
            {
              $set: {
                plan: currentPendingChange.plan,
                billingInterval: currentPendingChange.billingInterval,

                status: "active",
                currentPeriodStart: effectiveAt,
                currentPeriodEnd: nextPeriodEnd,
                nextBillingAt: nextPeriodEnd,

                gracePeriodEndsAt: null,
                cancelAtPeriodEnd: false,
                canceledAt: null,

                pendingChange: null,
                lastPaymentAt: prepaidPayment.paidAt || activationTime,
              },
            },
            { session },
          );

          if (activationUpdate.modifiedCount !== 1) {
            throw createServiceError(
              "Subscription state or billing lock changed during plan activation",
              409,
              "BILLING_OPERATION_LOCK_LOST",
            );
          }

          activationResult = {
            payment: {
              id: prepaidPayment._id,
              type: prepaidPayment.paymentType,
              status: prepaidPayment.status,
              amountPaise: prepaidPayment.amountPaise,
              currency: prepaidPayment.currency,
            },

            subscription: {
              id: currentSubscription._id,
              plan: currentPendingChange.plan,
              billingInterval: currentPendingChange.billingInterval,
              status: currentSubscription.status,
              currentPeriodStart: effectiveAt,
              currentPeriodEnd: nextPeriodEnd,
            },

            planChangeActivated: true,
            alreadyPaid: true,
            additionalPaymentRequired: false,
          };
        });
      } finally {
        await session.endSession();
      }

      await heartbeat.assertOwnership();

      return activationResult;
    }

    const selectedPrice = checkoutPlan.prices?.[checkoutBillingInterval];

    if (
      !selectedPrice ||
      !Number.isSafeInteger(selectedPrice.amountPaise) ||
      selectedPrice.amountPaise <= 0
    ) {
      throw createServiceError(
        "Selected plan price is not configured",
        400,
        "PLAN_PRICE_NOT_CONFIGURED",
      );
    }

    const existingPendingPayment = await BillingPayment.findOne({
      organization: organizationId,
      status: {
        $in: [
          "pending",
          "authorized",
          "cancellation_pending",
          "refund_pending",
        ],
      },
    });

    await heartbeat.assertOwnership();

    if (existingPendingPayment) {
      if (
        existingPendingPayment.paymentType === "renewal" &&
        (String(existingPendingPayment.plan) !== String(checkoutPlan._id) ||
          existingPendingPayment.billingInterval !== checkoutBillingInterval)
      ) {
        throw createServiceError(
          "A pending renewal checkout already exists with different billing details. Recover or resolve it before starting another renewal.",
          409,
          "PENDING_RENEWAL_DETAILS_MISMATCH",
        );
      }
      const canRecoverOrder =
        existingPendingPayment.paymentType === "renewal" &&
        existingPendingPayment.status === "pending" &&
        ["creating", "unknown"].includes(
          existingPendingPayment.orderCreationStatus,
        );

      if (canRecoverOrder) {
        const recoveredOrder = await findExistingRazorpayOrder(
          existingPendingPayment,
        );

        if (!recoveredOrder) {
          throw createServiceError(
            "Razorpay order is not yet visible. This payment remains pending and requires reconciliation.",
            503,
            "RAZORPAY_ORDER_RECONCILIATION_PENDING",
          );
        }

        const savedPayment = await saveRazorpayOrder(
          existingPendingPayment,
          recoveredOrder,
        );

        await heartbeat.assertOwnership();

        return buildRenewalCheckout({
          billingPayment: savedPayment,
          razorpayOrder: recoveredOrder,
          plan: checkoutPlan,
          billingInterval: savedPayment.billingInterval,
        });
      }

      throw createServiceError(
        "A payment is already pending for this organization",
        409,
        "CHECKOUT_ALREADY_PENDING",
      );
    }

    let billingPayment;

    try {
      billingPayment = await createLifecycleSafeBillingPayment({
        organizationId,
        payment: {
          organization: organizationId,
          subscription: subscription._id,
          plan: checkoutPlan._id,
          paymentType: "renewal",
          amountPaise: selectedPrice.amountPaise,
          currency: selectedPrice.currency || "INR",
          billingInterval: checkoutBillingInterval,
          status: "pending",
          orderCreationStatus: "creating",
          gateway: "razorpay",
        },
      });
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.subscription === 1) {
        throw createServiceError(
          "A payment is already being created for this subscription. Please recover or resolve it before starting another renewal.",
          409,
          "RENEWAL_ALREADY_PENDING",
        );
      }

      throw error;
    }
    let razorpayOrder;

    try {
      await heartbeat.assertOwnership();

      razorpayOrder = await createRazorpayOrder({
        amountPaise: billingPayment.amountPaise,
        currency: billingPayment.currency,
        receipt: billingPayment._id.toString(),
        notes: {
          billingPaymentId: billingPayment._id.toString(),
          organizationId: organizationId.toString(),
          planCode: checkoutPlan.code,
          billingInterval: checkoutBillingInterval,
          paymentType: "renewal",
        },
      });
    } catch (error) {
      const outcomeUnknown = error.outcomeUnknown === true;

      await BillingPayment.updateOne(
        {
          _id: billingPayment._id,
          status: "pending",
          orderCreationStatus: "creating",
        },
        {
          $set: {
            orderCreationStatus: outcomeUnknown ? "unknown" : "failed",
            ...(outcomeUnknown
              ? {
                  failureReason: "RAZORPAY_ORDER_CREATION_OUTCOME_UNKNOWN",
                }
              : {
                  status: "failed",
                  failureReason: error.code || "PAYMENT_ORDER_CREATION_FAILED",
                }),
          },
        },
      ).catch((saveError) => {
        console.error(
          "Could not update renewal order creation state:",
          saveError.message,
        );
      });

      throw error;
    }

    try {
      await saveRazorpayOrder(billingPayment, razorpayOrder);
    } catch (error) {
      await BillingPayment.updateOne(
        {
          _id: billingPayment._id,
          status: "pending",
        },
        {
          $set: {
            orderCreationStatus: "unknown",
            failureReason:
              "RAZORPAY_ORDER_CREATED_BUT_NOT_CONFIRMED_IN_DATABASE",
          },
        },
      ).catch(() => {});

      throw error;
    }

    await heartbeat.assertOwnership();

    return buildRenewalCheckout({
      billingPayment,
      razorpayOrder,
      plan: checkoutPlan,
      billingInterval: checkoutBillingInterval,
    });
  } finally {
    heartbeat.stop();
    await releaseSubscriptionOperationLock(lock);
  }
}
