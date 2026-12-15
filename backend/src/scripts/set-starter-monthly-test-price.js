import mongoose from "mongoose";

import connectDB from "../config/database.js";
import SubscriptionPlan from "../models/subscription-plan.model.js";

const RESTORE = process.argv.includes("--restore");

const CURRENT_AMOUNT = RESTORE ? 100 : 4900;
const TARGET_AMOUNT = RESTORE ? 4900 : 100;

async function updateStarterMonthlyPrice() {
  console.log("\nStarter Monthly Price Update");

  await connectDB();

  const plan = await SubscriptionPlan.findOne({ code: "starter" });

  if (!plan) {
    throw new Error("Starter subscription plan was not found.");
  }

  const currentAmount = plan.prices?.monthly?.amountPaise;

  if (currentAmount === TARGET_AMOUNT) {
    console.log("Price is already set to the requested amount.");
    return;
  }

  if (currentAmount !== CURRENT_AMOUNT) {
    throw new Error(
      `Unexpected current price: ${currentAmount} paise. No changes made.`,
    );
  }

  const result = await SubscriptionPlan.updateOne(
    {
      _id: plan._id,
      "prices.monthly.amountPaise": CURRENT_AMOUNT,
    },
    {
      $set: {
        "prices.monthly.amountPaise": TARGET_AMOUNT,
      },
    },
  );

  if (result.modifiedCount !== 1) {
    throw new Error("Price update was not confirmed.");
  }

  const updatedPlan = await SubscriptionPlan.findOne({
    code: "starter",
  }).lean();

  console.log("\nUpdated Starter pricing:");
  console.log("Monthly:", updatedPlan.prices.monthly.amountPaise / 100);
  console.log("Quarterly:", updatedPlan.prices.quarterly.amountPaise / 100);
  console.log("Yearly:", updatedPlan.prices.yearly.amountPaise / 100);

  console.log("\nPrice update completed.");
}

updateStarterMonthlyPrice()
  .catch((error) => {
    console.error("\nPRICE UPDATE ERROR:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    console.log("MongoDB disconnected.");
  });
