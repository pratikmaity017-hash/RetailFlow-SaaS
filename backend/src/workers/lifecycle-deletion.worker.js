import mongoose from "mongoose";

import User from "../models/user.model.js";
import Organization from "../models/organization.model.js";
import Membership from "../models/membership.model.js";
import AuthIdentity from "../models/auth-identity.model.js";
import RefreshSession from "../models/refresh-session.model.js";
import LifecycleToken from "../models/lifecycle-token.model.js";
import BillingPayment from "../models/billing-payment.model.js";
import Subscription from "../models/subscription.model.js";
import Refund from "../models/refund.model.js";

const WORKER_INTERVAL_MS = 60 * 1000;
const BATCH_SIZE = 10;

let workerInterval = null;
let activeRun = null;

async function permanentlyAnonymizeAccount() {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const now = new Date();

      const user = await User.findOneAndUpdate(
        {
          "lifecycle.state": "deletion_pending",
          "lifecycle.scheduledFor": { $lte: now },
        },
        {
          $set: {
            status: "disabled",
            "lifecycle.state": "permanently_deleted",
            name: "Deleted account",
            email: `deleted-${new mongoose.Types.ObjectId()}@deleted.invalid`,
            emailVerifiedAt: null,
          },
          $unset: {
            passwordHash: "",
          },
        },
        {
          returnDocument: "after",
          sort: { "lifecycle.scheduledFor": 1 },
          session,
        },
      );

      if (!user) return;

      await AuthIdentity.deleteMany({ user: user._id }, { session });
      await RefreshSession.deleteMany({ user: user._id }, { session });
      await Membership.deleteMany({ user: user._id }, { session });
      await LifecycleToken.deleteMany({ user: user._id }, { session });

      console.log("Account permanently anonymized:", String(user._id));
    });
  } finally {
    await session.endSession();
  }
}

async function hasOrganizationDeletionBlockers(organizationId, session) {
  // Free subscriptions do not block organization deletion.
  // Missing or unknown plan references are treated as blockers for safety.
  const activeSubscriptions = await Subscription.find({
    organization: organizationId,
    status: { $in: ["active", "past_due"] },
  })
    .select("plan")
    .populate("plan", "code")
    .session(session);

  const activePaidSubscription = activeSubscriptions.some(
    (subscription) => !subscription.plan || subscription.plan.code !== "free",
  );

  if (activePaidSubscription) return true;

  const unresolvedBillingPayment = await BillingPayment.exists({
    organization: organizationId,
    $or: [
      {
        status: {
          $in: [
            "pending",
            "authorized",
            "cancellation_pending",
            "refund_pending",
          ],
        },
      },
      { "reconciliation.status": "pending" },
      { "reconciliation.manualReviewRequired": true },
      { refundStatus: { $in: ["pending", "processing", "failed"] } },
      { refundManualReviewRequired: true },
    ],
  }).session(session);

  if (unresolvedBillingPayment) return true;

  const unresolvedRefund = await Refund.exists({
    organization: organizationId,
    status: { $in: ["pending", "failed"] },
  }).session(session);

  return Boolean(unresolvedRefund);
}

async function permanentlyAnonymizeOrganization() {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const now = new Date();

      const candidate = await Organization.findOne({
        "lifecycle.state": "deletion_pending",
        "lifecycle.scheduledFor": { $lte: now },
        status: "disabled",
      })
        .select("_id lifecycle")
        .sort({ "lifecycle.scheduledFor": 1 })
        .session(session);

      if (!candidate) return;

      const blocked = await hasOrganizationDeletionBlockers(
        candidate._id,
        session,
      );

      if (blocked) {
        console.warn(
          "Organization deletion postponed due to unresolved billing:",
          String(candidate._id),
        );
        return;
      }

      const organization = await Organization.findOneAndUpdate(
        {
          _id: candidate._id,
          status: "disabled",
          "lifecycle.state": "deletion_pending",
          "lifecycle.scheduledFor": { $lte: now },
        },
        {
          $set: {
            status: "disabled",
            "lifecycle.state": "permanently_deleted",
            name: "Deleted organization",
            slug: `deleted-${new mongoose.Types.ObjectId()}`,
          },
          $unset: {
            email: "",
            phone: "",
            address: "",
            primaryCategory: "",
            additionalCategories: "",
          },
          $inc: {
            ownerGuardVersion: 1,
          },
        },
        {
          returnDocument: "after",
          session,
        },
      );

      if (!organization) return;

      await Membership.deleteMany(
        { organization: organization._id },
        { session },
      );

      await LifecycleToken.deleteMany(
        { organization: organization._id },
        { session },
      );

      console.log(
        "Organization permanently anonymized:",
        String(organization._id),
      );
    });
  } finally {
    await session.endSession();
  }
}

async function runLifecycleDeletionWorker() {
  if (activeRun) return activeRun;

  activeRun = (async () => {
    try {
      for (let index = 0; index < BATCH_SIZE; index += 1) {
        await permanentlyAnonymizeAccount();
        await permanentlyAnonymizeOrganization();
      }
    } catch (error) {
      console.error("Lifecycle deletion worker error:", error.message);
    } finally {
      activeRun = null;
    }
  })();

  return activeRun;
}

export function startLifecycleDeletionWorker() {
  if (workerInterval) return stopLifecycleDeletionWorker;

  console.log("Lifecycle deletion worker started.");

  void runLifecycleDeletionWorker();

  workerInterval = setInterval(runLifecycleDeletionWorker, WORKER_INTERVAL_MS);

  return stopLifecycleDeletionWorker;
}

export async function stopLifecycleDeletionWorker() {
  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
  }

  if (activeRun) {
    await activeRun;
  }

  console.log("Lifecycle deletion worker stopped.");
}
