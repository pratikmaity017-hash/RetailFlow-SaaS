import mongoose from "mongoose";

import connectDB from "../config/database.js";
import { env } from "../config/env.js";
import SubscriptionPlan from "../models/subscription-plan.model.js";

import {
  createRazorpayPlan,
  fetchRazorpayPlan,
} from "../services/razorpay.service.js";

const PLAN_CODES = ["starter", "pro", "enterprise"];

const INTERVALS = ["monthly", "quarterly", "yearly"];

const RAZORPAY_INTERVAL_CONFIG = {
  monthly: {
    period: "monthly",
    interval: 1,
  },
  quarterly: {
    period: "monthly",
    interval: 3,
  },
  yearly: {
    period: "yearly",
    interval: 1,
  },
};

function assertRazorpayEnvironment() {
  const keyId = env.RAZORPAY_KEY_ID;

  if (typeof keyId !== "string" || !keyId) {
    throw new Error("Razorpay Key ID is not configured.");
  }

  if (keyId.startsWith("rzp_test_")) {
    console.log("Razorpay environment: TEST MODE");
    return;
  }

  if (keyId.startsWith("rzp_live_")) {
    if (process.env.ALLOW_LIVE_RAZORPAY_PLAN_CREATION !== "true") {
      throw new Error(
        "Live Plan creation is disabled. Explicit approval is required.",
      );
    }

    console.log("Razorpay environment: LIVE MODE");
    return;
  }

  throw new Error("Unrecognized Razorpay Key ID environment.");
}

function validatePlan(plan, interval, razorpayPlan) {
  const price = plan.prices?.[interval];
  const expected = RAZORPAY_INTERVAL_CONFIG[interval];

  if (
    !price ||
    !Number.isSafeInteger(price.amountPaise) ||
    price.amountPaise < 100 ||
    price.currency !== "INR"
  ) {
    throw new Error(`Invalid database price: ${plan.code}/${interval}`);
  }

  if (
    razorpayPlan.period !== expected.period ||
    razorpayPlan.interval !== expected.interval ||
    razorpayPlan.item.amount !== price.amountPaise ||
    razorpayPlan.item.currency !== price.currency
  ) {
    throw new Error(`Razorpay Plan mismatch: ${plan.code}/${interval}`);
  }
}

async function setupPlans() {
  console.log("\nRetailFlow Razorpay Plan Setup");
  console.log("--------------------------------");

  assertRazorpayEnvironment();

  await connectDB();

  const plans = await SubscriptionPlan.find({
    code: { $in: PLAN_CODES },
    isActive: true,
  });

  const planMap = new Map(plans.map((plan) => [plan.code, plan]));

  for (const code of PLAN_CODES) {
    if (!planMap.has(code)) {
      throw new Error(`Active subscription plan not found: ${code}`);
    }
  }

  let created = 0;
  let verified = 0;

  for (const code of PLAN_CODES) {
    const plan = planMap.get(code);

    console.log(`\n========== ${plan.name} ==========`);

    for (const interval of INTERVALS) {
      const price = plan.prices?.[interval];
      const config = RAZORPAY_INTERVAL_CONFIG[interval];

      if (!price) {
        throw new Error(`Missing price for ${code}/${interval}`);
      }

      let razorpayPlanId = price.razorpayPlanId;

      if (razorpayPlanId) {
        console.log(`Verifying ${interval} Plan...`);

        const existing = await fetchRazorpayPlan(razorpayPlanId);

        validatePlan(plan, interval, existing);

        verified++;

        console.log(`${interval}: VERIFIED (${razorpayPlanId})`);

        continue;
      }

      console.log(`Creating ${interval} Plan...`);

      const result = await createRazorpayPlan({
        name: `RetailFlow ${plan.name} - ${interval}`,
        description: `RetailFlow ${plan.name} subscription - ${interval}`,
        amountPaise: price.amountPaise,
        currency: price.currency,
        period: config.period,
        interval: config.interval,
        notes: {
          product: "RetailFlow",
          planCode: plan.code,
          billingInterval: interval,
        },
      });

      razorpayPlanId = result.id;

      validatePlan(plan, interval, result);

      // Save each successful Plan ID immediately.
      // A rerun will verify saved IDs instead of recreating them.
      plan.prices[interval].razorpayPlanId = razorpayPlanId;

      try {
        await plan.save();
      } catch (error) {
        console.error(
          "\nIMPORTANT: Razorpay Plan was created but its ID could not be saved.",
        );
        console.error("Plan code:", code);
        console.error("Billing interval:", interval);
        console.error("Created Plan ID:", razorpayPlanId);

        throw error;
      }

      created++;

      console.log(`${interval}: CREATED (${razorpayPlanId})`);
    }
  }

  console.log("\n========== SETUP RESULT ==========");
  console.log(`Plans created: ${created}`);
  console.log(`Plans verified: ${verified}`);
  console.log("Subscription mandates created: 0");
  console.log("Payments created: 0");
  console.log("\nRazorpay Plan setup completed.");
}

setupPlans()
  .catch((error) => {
    console.error("\nRAZORPAY PLAN SETUP FAILED");
    console.error(error.message);

    if (error.outcomeUnknown === true) {
      console.error(
        "The provider outcome is unknown. Do not blindly retry this operation.",
      );
    }

    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
    console.log("\nMongoDB disconnected.");
  });
