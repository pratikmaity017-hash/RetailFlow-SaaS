import { env } from "../config/env.js";

const RAZORPAY_API_BASE_URL = "https://api.razorpay.com/v1";

function getRazorpayAuthorization() {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    const error = new Error("Razorpay is not configured");
    error.statusCode = 503;
    error.code = "PAYMENT_GATEWAY_NOT_CONFIGURED";
    throw error;
  }

  const credentials = Buffer.from(
    `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`,
  ).toString("base64");

  return `Basic ${credentials}`;
}

export async function createRazorpayOrder({
  amountPaise,
  currency = "INR",
  receipt,
  notes = {},
}) {
  const authorization = getRazorpayAuthorization();

  let response;

  try {
    response = await fetch(`${RAZORPAY_API_BASE_URL}/orders`, {
      method: "POST",
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency,
        receipt,
        notes,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (cause) {
    const error = new Error("Razorpay order creation outcome is unknown");

    error.statusCode = 503;
    error.code = "RAZORPAY_ORDER_CREATION_OUTCOME_UNKNOWN";
    error.outcomeUnknown = true;
    error.cause = cause;

    throw error;
  }

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    console.error("Razorpay order creation failed:", {
      status: response.status,
      code: result?.error?.code,
    });

    const outcomeUnknown = response.status >= 500;

    const error = new Error(
      outcomeUnknown
        ? "Razorpay order creation outcome is unknown"
        : "Unable to create payment order",
    );

    error.statusCode = outcomeUnknown ? 503 : 502;
    error.code = outcomeUnknown
      ? "RAZORPAY_ORDER_CREATION_OUTCOME_UNKNOWN"
      : "PAYMENT_ORDER_CREATION_FAILED";

    error.outcomeUnknown = outcomeUnknown;

    throw error;
  }

  if (
    !result?.id ||
    result.amount !== amountPaise ||
    result.currency !== currency
  ) {
    const error = new Error("Razorpay returned an invalid order response");

    error.statusCode = 502;
    error.code = "RAZORPAY_ORDER_RESPONSE_INVALID";
    error.outcomeUnknown = true;

    throw error;
  }

  return {
    id: result.id,
    amount: result.amount,
    currency: result.currency,
    status: result.status,
  };
}

export async function fetchRazorpayPayment(paymentId) {
  const response = await fetch(
    `${RAZORPAY_API_BASE_URL}/payments/${encodeURIComponent(paymentId)}`,
    {
      method: "GET",
      headers: {
        Authorization: getRazorpayAuthorization(),
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(15000),
    },
  );

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    console.error("Razorpay payment fetch failed:", {
      status: response.status,
      code: result?.error?.code,
    });

    const error = new Error("Unable to verify Razorpay payment");
    error.statusCode = 502;
    error.code = "PAYMENT_VERIFICATION_FAILED";
    throw error;
  }

  return {
    id: result.id,
    orderId: result.order_id,
    amount: result.amount,
    currency: result.currency,
    status: result.status,
    captured: result.captured,
    invoiceId: result.invoice_id || null,
    subscriptionId: result.subscription_id || null,
  };
}

export async function fetchRazorpayOrderPayments(orderId) {
  if (!orderId || typeof orderId !== "string") {
    const error = new Error("Valid Razorpay order ID is required");
    error.statusCode = 400;
    error.code = "INVALID_RAZORPAY_ORDER_ID";
    throw error;
  }

  const response = await fetch(
    `${RAZORPAY_API_BASE_URL}/orders/${encodeURIComponent(orderId)}/payments`,
    {
      method: "GET",
      headers: {
        Authorization: getRazorpayAuthorization(),
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(15000),
    },
  );

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    console.error("Razorpay order payments fetch failed:", {
      status: response.status,
      code: result?.error?.code,
    });

    const error = new Error("Unable to retrieve order payments");
    error.statusCode = 502;
    error.code = "PAYMENT_RECOVERY_FAILED";
    throw error;
  }

  return (result?.items || []).map((payment) => ({
    id: payment.id,
    orderId: payment.order_id,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    captured: payment.captured,
  }));
}

export async function fetchRazorpayOrder(orderId) {
  if (!orderId || typeof orderId !== "string") {
    const error = new Error("Valid Razorpay order ID is required");
    error.statusCode = 400;
    error.code = "INVALID_RAZORPAY_ORDER_ID";
    throw error;
  }

  const response = await fetch(
    `${RAZORPAY_API_BASE_URL}/orders/${encodeURIComponent(orderId)}`,
    {
      method: "GET",
      headers: {
        Authorization: getRazorpayAuthorization(),
      },
      signal: AbortSignal.timeout(15000),
    },
  );

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error("Unable to retrieve Razorpay order");
    error.statusCode = 502;
    error.code = "RAZORPAY_ORDER_FETCH_FAILED";
    throw error;
  }

  return {
    id: result.id,
    receipt: result.receipt,
    notes: result.notes,
    status: result.status,
    attempts: result.attempts,
    amount: result.amount,
    amountPaid: result.amount_paid,
    amountDue: result.amount_due,
    currency: result.currency,
  };
}

export async function createRazorpayRefund({
  paymentId,
  amountPaise,
  currency = "INR",
  idempotencyKey,
  notes = {},
}) {
  if (
    !paymentId ||
    !idempotencyKey ||
    !Number.isSafeInteger(amountPaise) ||
    amountPaise <= 0 ||
    !currency
  ) {
    const error = new Error("Invalid refund request");
    error.statusCode = 400;
    error.code = "INVALID_REFUND_REQUEST";
    throw error;
  }
  const authorization = getRazorpayAuthorization();
  let response;

  try {
    response = await fetch(
      `${RAZORPAY_API_BASE_URL}/payments/${encodeURIComponent(paymentId)}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: authorization,
          "Content-Type": "application/json",
          "X-Refund-Idempotency": idempotencyKey,
        },
        body: JSON.stringify({
          amount: amountPaise,
          notes,
        }),
        signal: AbortSignal.timeout(15000),
      },
    );
  } catch (cause) {
    const error = new Error("Refund creation outcome is unknown", { cause });
    error.statusCode = 503;
    error.code = "PAYMENT_REFUND_OUTCOME_UNKNOWN";
    error.outcomeUnknown = true;
    throw error;
  }

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    console.error("Razorpay refund creation failed:", {
      status: response.status,
      code: result?.error?.code,
    });

    const outcomeUnknown = response.status === 409 || response.status >= 500;

    const error = new Error(
      outcomeUnknown
        ? "Refund creation outcome is unknown. The same idempotent request must be retried."
        : "Unable to create payment refund",
    );

    error.statusCode = outcomeUnknown ? 503 : 502;
    error.code = outcomeUnknown
      ? "PAYMENT_REFUND_OUTCOME_UNKNOWN"
      : "PAYMENT_REFUND_CREATION_FAILED";

    error.outcomeUnknown = outcomeUnknown;
    error.cause = undefined;

    throw error;
  }

  if (
    typeof result?.id !== "string" ||
    typeof result?.currency !== "string" ||
    result.payment_id !== paymentId ||
    !Number.isSafeInteger(result.amount) ||
    !["pending", "processed", "failed"].includes(result.status)
  ) {
    const error = new Error(
      "Razorpay refund response is invalid or incomplete",
    );
    error.statusCode = 502;
    error.code = "PAYMENT_REFUND_RESPONSE_INVALID";
    error.outcomeUnknown = true;
    throw error;
  }

  return {
    id: result.id,
    paymentId: result.payment_id,
    amount: result.amount,
    currency: result.currency,
    status: result.status,
  };
}

export async function fetchRazorpayRefund(refundId) {
  if (!refundId || typeof refundId !== "string") {
    const error = new Error("Valid Razorpay refund ID is required");
    error.statusCode = 400;
    error.code = "INVALID_RAZORPAY_REFUND_ID";
    throw error;
  }

  const response = await fetch(
    `${RAZORPAY_API_BASE_URL}/refunds/${encodeURIComponent(refundId)}`,
    {
      method: "GET",
      headers: {
        Authorization: getRazorpayAuthorization(),
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(15000),
    },
  );

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    console.error("Razorpay refund fetch failed:", {
      status: response.status,
      code: result?.error?.code,
    });

    const error = new Error("Unable to retrieve Razorpay refund");
    error.statusCode = 502;
    error.code = "RAZORPAY_REFUND_FETCH_FAILED";
    throw error;
  }

  if (
    typeof result?.id !== "string" ||
    result.id !== refundId ||
    typeof result?.currency !== "string" ||
    !result?.payment_id ||
    !Number.isSafeInteger(result.amount) ||
    !["pending", "processed", "failed"].includes(result.status)
  ) {
    const error = new Error("Razorpay returned an invalid refund response");
    error.statusCode = 502;
    error.code = "RAZORPAY_REFUND_RESPONSE_INVALID";
    throw error;
  }

  return {
    id: result.id,
    paymentId: result.payment_id,
    amount: result.amount,
    currency: result.currency,
    status: result.status,
  };
}

export async function fetchRazorpayOrdersByReceipt(receipt) {
  if (!receipt || typeof receipt !== "string") {
    const error = new Error("Valid Razorpay receipt is required");
    error.statusCode = 400;
    error.code = "INVALID_RAZORPAY_RECEIPT";
    throw error;
  }

  const response = await fetch(
    `${RAZORPAY_API_BASE_URL}/orders?receipt=${encodeURIComponent(receipt)}&count=100`,
    {
      method: "GET",
      headers: {
        Authorization: getRazorpayAuthorization(),
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(15000),
    },
  );

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error("Unable to search Razorpay orders by receipt");
    error.statusCode = 502;
    error.code = "RAZORPAY_ORDER_SEARCH_FAILED";
    throw error;
  }

  return (result?.items || [])
    .filter((order) => order.receipt === receipt)
    .map((order) => ({
      id: order.id,
      receipt: order.receipt,
      amount: order.amount,
      currency: order.currency,
      status: order.status,
      attempts: order.attempts,
      amountPaid: order.amount_paid,
      amountDue: order.amount_due,
      notes: order.notes,
    }));
}

async function requestRazorpayJson(path, { method = "GET", body } = {}) {
  const isWriteRequest = method !== "GET";
  let response;

  try {
    response = await fetch(`${RAZORPAY_API_BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: getRazorpayAuthorization(),
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15000),
    });
  } catch (cause) {
    const error = new Error(
      isWriteRequest
        ? "Razorpay request outcome is unknown"
        : "Unable to connect to Razorpay",
      { cause },
    );

    error.statusCode = 503;
    error.code = isWriteRequest
      ? "RAZORPAY_REQUEST_OUTCOME_UNKNOWN"
      : "RAZORPAY_CONNECTION_FAILED";
    error.outcomeUnknown = isWriteRequest;

    throw error;
  }

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    const outcomeUnknown =
      isWriteRequest && (response.status === 409 || response.status >= 500);

    console.error("Razorpay API request failed:", {
      path,
      method,
      status: response.status,
      code: result?.error?.code,
    });

    const error = new Error(
      outcomeUnknown
        ? "Razorpay request outcome is unknown"
        : result?.error?.description || "Razorpay API request failed",
    );

    error.statusCode = outcomeUnknown ? 503 : 502;
    error.code = outcomeUnknown
      ? "RAZORPAY_REQUEST_OUTCOME_UNKNOWN"
      : "RAZORPAY_API_REQUEST_FAILED";
    error.outcomeUnknown = outcomeUnknown;

    throw error;
  }

  return result;
}

function validateRazorpayPlanResponse(plan, expected) {
  if (
    typeof plan?.id !== "string" ||
    !plan.id.startsWith("plan_") ||
    plan.period !== expected.period ||
    plan.interval !== expected.interval ||
    plan.item?.amount !== expected.amountPaise ||
    plan.item?.currency !== expected.currency
  ) {
    const error = new Error("Razorpay returned an invalid Plan response");
    error.statusCode = 502;
    error.code = "RAZORPAY_PLAN_RESPONSE_INVALID";
    error.outcomeUnknown = true;
    throw error;
  }
}

export async function createRazorpayPlan({
  name,
  description = "",
  amountPaise,
  currency = "INR",
  period,
  interval = 1,
  notes = {},
}) {
  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.trim().length > 100 ||
    !Number.isSafeInteger(amountPaise) ||
    amountPaise < 100 ||
    currency !== "INR" ||
    !["monthly", "yearly"].includes(period) ||
    !Number.isSafeInteger(interval) ||
    interval < 1 ||
    !notes ||
    typeof notes !== "object" ||
    Array.isArray(notes) ||
    Object.keys(notes).length > 15
  ) {
    const error = new Error("Invalid Razorpay Plan details");
    error.statusCode = 400;
    error.code = "INVALID_RAZORPAY_PLAN_DETAILS";
    throw error;
  }

  const expected = {
    amountPaise,
    currency,
    period,
    interval,
  };

  const result = await requestRazorpayJson("/plans", {
    method: "POST",
    body: {
      period,
      interval,
      item: {
        name: name.trim(),
        amount: amountPaise,
        currency,
        ...(description ? { description: description.trim() } : {}),
      },
      notes,
    },
  });

  validateRazorpayPlanResponse(result, expected);

  return {
    id: result.id,
    period: result.period,
    interval: result.interval,
    item: {
      name: result.item.name,
      amount: result.item.amount,
      currency: result.item.currency,
    },
  };
}

export async function fetchRazorpayPlan(planId) {
  if (typeof planId !== "string" || !/^plan_[A-Za-z0-9]+$/.test(planId)) {
    const error = new Error("Valid Razorpay Plan ID is required");
    error.statusCode = 400;
    error.code = "INVALID_RAZORPAY_PLAN_ID";
    throw error;
  }

  const result = await requestRazorpayJson(
    `/plans/${encodeURIComponent(planId)}`,
  );

  if (result?.id !== planId || !result?.item) {
    const error = new Error("Razorpay returned an invalid Plan");
    error.statusCode = 502;
    error.code = "RAZORPAY_PLAN_RESPONSE_INVALID";
    throw error;
  }

  return {
    id: result.id,
    period: result.period,
    interval: result.interval,
    item: {
      name: result.item.name,
      amount: result.item.amount,
      currency: result.item.currency,
    },
  };
}

export async function createRazorpaySubscription({
  planId,
  period,
  totalCount,
  startAt,
  expireBy,
  customerNotify = true,
  notes = {},
}) {
  if (
    typeof planId !== "string" ||
    !/^plan_[A-Za-z0-9]+$/.test(planId) ||
    !["monthly", "quarterly", "yearly"].includes(period) ||
    !Number.isSafeInteger(totalCount) ||
    totalCount < 1 ||
    totalCount >
      (period === "monthly" ? 1200 : period === "quarterly" ? 400 : 100) ||
    (startAt !== undefined &&
      (!Number.isSafeInteger(startAt) ||
        startAt <= Math.floor(Date.now() / 1000))) ||
    (expireBy !== undefined &&
      (!Number.isSafeInteger(expireBy) ||
        expireBy <= Math.floor(Date.now() / 1000))) ||
    typeof customerNotify !== "boolean" ||
    !notes ||
    typeof notes !== "object" ||
    Array.isArray(notes) ||
    Object.keys(notes).length > 15
  ) {
    const error = new Error("Invalid Razorpay Subscription details");
    error.statusCode = 400;
    error.code = "INVALID_RAZORPAY_SUBSCRIPTION_DETAILS";
    throw error;
  }

  const body = {
    plan_id: planId,
    total_count: totalCount,
    quantity: 1,
    customer_notify: customerNotify,
    notes,
  };

  if (startAt !== undefined) {
    body.start_at = startAt;
  }

  if (expireBy !== undefined) {
    body.expire_by = expireBy;
  }

  const result = await requestRazorpayJson("/subscriptions", {
    method: "POST",
    body,
  });

  const validStatuses = [
    "created",
    "authenticated",
    "active",
    "pending",
    "halted",
    "cancelled",
    "completed",
    "expired",
  ];

  if (
    typeof result?.id !== "string" ||
    !result.id.startsWith("sub_") ||
    result.plan_id !== planId ||
    !validStatuses.includes(result.status) ||
    typeof result.short_url !== "string"
  ) {
    const error = new Error(
      "Razorpay returned an invalid Subscription response",
    );
    error.statusCode = 502;
    error.code = "RAZORPAY_SUBSCRIPTION_RESPONSE_INVALID";
    error.outcomeUnknown = true;
    throw error;
  }

  return {
    id: result.id,
    planId: result.plan_id,
    status: result.status,
    shortUrl: result.short_url,
    customerId: result.customer_id || null,
    startAt: result.start_at || null,
    chargeAt: result.charge_at || null,
    currentStart: result.current_start || null,
    currentEnd: result.current_end || null,
    totalCount: result.total_count,
    paidCount: result.paid_count,
    remainingCount: result.remaining_count,
  };
}

export async function fetchRazorpaySubscription(subscriptionId) {
  if (
    typeof subscriptionId !== "string" ||
    !/^sub_[A-Za-z0-9]+$/.test(subscriptionId)
  ) {
    const error = new Error("Valid Razorpay Subscription ID is required");
    error.statusCode = 400;
    error.code = "INVALID_RAZORPAY_SUBSCRIPTION_ID";
    throw error;
  }

  const result = await requestRazorpayJson(
    `/subscriptions/${encodeURIComponent(subscriptionId)}`,
  );

  if (result?.id !== subscriptionId || !result?.plan_id) {
    const error = new Error("Razorpay returned an invalid Subscription");
    error.statusCode = 502;
    error.code = "RAZORPAY_SUBSCRIPTION_RESPONSE_INVALID";
    throw error;
  }

  return {
    id: result.id,
    planId: result.plan_id,
    notes: result.notes && typeof result.notes === "object" ? result.notes : {},
    customerId: result.customer_id || null,
    status: result.status,
    startAt: result.start_at || null,
    chargeAt: result.charge_at || null,
    currentStart: result.current_start || null,
    currentEnd: result.current_end || null,
    endedAt: result.ended_at || null,
    totalCount: result.total_count,
    paidCount: result.paid_count,
    remainingCount: result.remaining_count,
    shortUrl: result.short_url || null,
    hasScheduledChanges: result.has_scheduled_changes ?? null,
    changeScheduledAt: result.change_scheduled_at || null,
  };
}

export async function cancelRazorpaySubscription({
  subscriptionId,
  cancelAtCycleEnd = true,
}) {
  if (
    typeof subscriptionId !== "string" ||
    !/^sub_[A-Za-z0-9]+$/.test(subscriptionId) ||
    typeof cancelAtCycleEnd !== "boolean"
  ) {
    const error = new Error(
      "Invalid Razorpay Subscription cancellation request",
    );
    error.statusCode = 400;
    error.code = "INVALID_RAZORPAY_SUBSCRIPTION_CANCELLATION";
    throw error;
  }

  const result = await requestRazorpayJson(
    `/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
    {
      method: "POST",
      body: {
        cancel_at_cycle_end: cancelAtCycleEnd,
      },
    },
  );

  const validStatuses = [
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

  if (result?.id !== subscriptionId || !validStatuses.includes(result.status)) {
    const error = new Error(
      "Razorpay returned an invalid Subscription cancellation response",
    );
    error.statusCode = 502;
    error.code = "RAZORPAY_SUBSCRIPTION_CANCELLATION_RESPONSE_INVALID";
    error.outcomeUnknown = true;
    throw error;
  }

  return {
    id: result.id,
    planId: result.plan_id,
    status: result.status,
    currentStart: result.current_start || null,
    currentEnd: result.current_end || null,
    endedAt: result.ended_at || null,
    chargeAt: result.charge_at || null,
    hasScheduledChanges: result.has_scheduled_changes ?? null,
    changeScheduledAt: result.change_scheduled_at || null,
  };
}
