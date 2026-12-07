import mongoose from "mongoose";

import Organization from "../models/organization.model.js";
import BillingPayment from "../models/billing-payment.model.js";

export async function createLifecycleSafeBillingPayment({
  organizationId,
  payment,
}) {
  const session = await mongoose.startSession();

  let billingPayment;

  try {
    await session.withTransaction(async () => {
      const organizationLock = await Organization.updateOne(
        {
          _id: organizationId,
          status: "active",
          "lifecycle.state": "active",
        },
        {
          $inc: { ownerGuardVersion: 1 },
        },
        { session },
      );

      if (organizationLock.matchedCount !== 1) {
        const error = new Error(
          "Billing is unavailable because this organization is inactive or undergoing deletion.",
        );

        error.statusCode = 409;
        error.code = "ORGANIZATION_LIFECYCLE_RESTRICTED";

        throw error;
      }

      [billingPayment] = await BillingPayment.create([payment], { session });
    });
  } finally {
    await session.endSession();
  }

  return billingPayment;
}
