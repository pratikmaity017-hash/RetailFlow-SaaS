import mongoose from "mongoose";

import connectDB from "../config/database.js";
import SubscriptionPlan from "../models/subscription-plan.model.js";

const CORE_FEATURES = {
  product_management: true,
  inventory_management: true,
  sales_management: true,
  customer_management: true,
  supplier_management: true,
  purchase_management: true,
  sales_reports: true,
  returns_management: true,
};

const ADVANCED_FEATURES = {
  advanced_analytics: true,
  warehouse_management: true,
  product_exchange: true,
  advanced_inventory_reports: true,
};

const plans = [
  {
    code: "free",
    name: "Free",
    description: "Essential retail management for small businesses.",
    prices: {
      monthly: null,
      quarterly: null,
      yearly: null,
    },
    entitlements: {
      features: {
        ...CORE_FEATURES,
        advanced_analytics: false,
        warehouse_management: false,
        product_exchange: false,
        advanced_inventory_reports: false,
      },
      limits: {
        products: 100,
        staff: 2,
        suppliers: 10,
        customers: 100,
      },
    },
    isActive: true,
    sortOrder: 1,
  },
  {
    code: "starter",
    name: "Starter",
    description: "More capacity for growing retail businesses.",
    prices: {
      monthly: { amountPaise: 4900, currency: "INR" },
      quarterly: { amountPaise: 13900, currency: "INR" },
      yearly: { amountPaise: 49900, currency: "INR" },
    },
    entitlements: {
      features: {
        ...CORE_FEATURES,
        advanced_analytics: false,
        warehouse_management: false,
        product_exchange: false,
        advanced_inventory_reports: false,
      },
      limits: {
        products: 500,
        staff: 5,
        suppliers: 50,
        customers: 500,
      },
    },
    isActive: true,
    sortOrder: 2,
  },
  {
    code: "pro",
    name: "Pro",
    description: "Advanced insights and management for growing operations.",
    prices: {
      monthly: { amountPaise: 9900, currency: "INR" },
      quarterly: { amountPaise: 27900, currency: "INR" },
      yearly: { amountPaise: 99900, currency: "INR" },
    },
    entitlements: {
      features: {
        ...CORE_FEATURES,
        ...ADVANCED_FEATURES,
        warehouse_management: false,
      },
      limits: {
        products: 2000,
        staff: 15,
        suppliers: 200,
        customers: 5000,
      },
    },
    isActive: true,
    sortOrder: 3,
  },
  {
    code: "enterprise",
    name: "Enterprise",
    description: "Comprehensive retail management for large businesses.",
    prices: {
      monthly: { amountPaise: 14900, currency: "INR" },
      quarterly: { amountPaise: 41900, currency: "INR" },
      yearly: { amountPaise: 149900, currency: "INR" },
    },
    entitlements: {
      features: {
        ...CORE_FEATURES,
        ...ADVANCED_FEATURES,
      },
      limits: {
        products: 10000,
        staff: 100,
        suppliers: 1000,
        customers: 50000,
      },
    },
    isActive: true,
    sortOrder: 4,
  },
];

function preserveMatchingRazorpayPlanIds(plan, existingPlan) {
  if (!existingPlan?.prices) return plan;

  for (const interval of ["monthly", "quarterly", "yearly"]) {
    const newPrice = plan.prices[interval];
    const oldPrice = existingPlan.prices[interval];

    if (
      newPrice &&
      oldPrice &&
      newPrice.amountPaise === oldPrice.amountPaise &&
      newPrice.currency === oldPrice.currency &&
      typeof oldPrice.razorpayPlanId === "string" &&
      oldPrice.razorpayPlanId.length > 0
    ) {
      newPrice.razorpayPlanId = oldPrice.razorpayPlanId;
    }
  }

  return plan;
}

async function seedSubscriptionPlans() {
  console.log("\nSubscription Plan Seed Started");

  await connectDB();

  const existingPlans = await SubscriptionPlan.find({
    code: { $in: plans.map((plan) => plan.code) },
  })
    .select("code prices")
    .lean();

  const existingPlanMap = new Map(
    existingPlans.map((plan) => [plan.code, plan]),
  );

  const operations = plans.map((plan) => {
    const safePlan = preserveMatchingRazorpayPlanIds(
      structuredClone(plan),
      existingPlanMap.get(plan.code),
    );

    return {
      updateOne: {
        filter: { code: safePlan.code },
        update: { $set: safePlan },
        upsert: true,
      },
    };
  });

  const result = await SubscriptionPlan.bulkWrite(operations);

  console.log("\n---------- SEED RESULT ----------");
  console.log(`Catalog plans: ${plans.length}`);
  console.log(`Inserted: ${result.upsertedCount}`);
  console.log(`Updated: ${result.modifiedCount}`);
  console.log("Existing pro_test plan was not modified.");
  console.log("Existing test subscriptions and payments were not deleted.");
  console.log("\nSubscription Plan Seed Completed.");
}

seedSubscriptionPlans()
  .catch((error) => {
    console.error("\nSEED ERROR:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    console.log("MongoDB disconnected.");
  });
