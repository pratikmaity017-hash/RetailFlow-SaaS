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
import Sale from "../models/sale.model.js";
import Purchase from "../models/purchase.model.js";
import Return from "../models/return.model.js";

import EmailVerificationToken from "../models/email-verification-token.model.js";
import PasswordResetToken from "../models/password-reset-token.model.js";
import EmailVerificationRequest from "../models/email-verification-request.model.js";

import LegalHold from "../models/legal-hold.model.js";

import { deleteOrganizationOperationalData } from "../services/organization-data-cleanup.service.js";

const WORKER_INTERVAL_MS = 60 * 1000;
const BATCH_SIZE = 10;

let workerInterval = null;
let activeRun = null;

async function permanentlyAnonymizeAccount() {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const now = new Date();

      const heldUserIds = await LegalHold.distinct("user", {
        scope: "user",
        status: "active",
      }).session(session);

      const candidate = await User.findOne({
        "lifecycle.state": "deletion_pending",
        "lifecycle.scheduledFor": { $lte: now },
        _id: { $nin: heldUserIds },
      })
        .select("_id deletionGuardVersion")
        .sort({ "lifecycle.scheduledFor": 1 })
        .session(session);

      if (!candidate) return;

      const user = await User.findOneAndUpdate(
        {
          _id: candidate._id,
          "lifecycle.state": "deletion_pending",
          "lifecycle.scheduledFor": { $lte: now },
          deletionGuardVersion: candidate.deletionGuardVersion,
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
          $inc: {
            deletionGuardVersion: 1,
          },
        },
        {
          returnDocument: "after",
          session,
        },
      );

      if (!user) return;

      await AuthIdentity.deleteMany({ user: user._id }, { session });

      await RefreshSession.deleteMany({ user: user._id }, { session });

      await EmailVerificationToken.deleteMany({ user: user._id }, { session });

      await PasswordResetToken.deleteMany({ user: user._id }, { session });

      await EmailVerificationRequest.deleteMany(
        { user: user._id },
        { session },
      );

      await LifecycleToken.deleteMany({ user: user._id }, { session });

      await Membership.deleteMany({ user: user._id }, { session });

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

  if (unresolvedRefund) return true;

  // Outstanding customer balances must be resolved first.
  const outstandingSale = await Sale.exists({
    organization: organizationId,
    status: "completed",
    paymentStatus: { $in: ["unpaid", "partially_paid"] },
    balanceDuePaise: { $gt: 0 },
  }).session(session);

  if (outstandingSale) return true;

  // Ordered or partially received purchases may represent
  // outstanding supplier obligations.
  const incompletePurchase = await Purchase.exists({
    organization: organizationId,
    status: { $in: ["ordered", "partially_received"] },
  }).session(session);

  if (incompletePurchase) return true;

  // Pending/approved returns or unresolved return refunds
  // must be processed before organization deletion.
  const unresolvedReturn = await Return.exists({
    organization: organizationId,
    $or: [
      { status: { $in: ["pending", "approved"] } },
      { refundStatus: { $in: ["pending", "failed"] } },
    ],
  }).session(session);

  return Boolean(unresolvedReturn);
}

async function permanentlyAnonymizeOrganization() {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const now = new Date();
      const activeOrganizationHolds = await LegalHold.distinct("organization", {
        status: "active",
        organization: { $ne: null },
      }).session(session);

      const candidates = await Organization.find({
        "lifecycle.state": "deletion_pending",
        "lifecycle.scheduledFor": { $lte: now },
        status: "disabled",
        _id: { $nin: activeOrganizationHolds },
      })
        .select("_id lifecycle ownerGuardVersion")
        .sort({ "lifecycle.scheduledFor": 1 })
        .limit(100)
        .session(session);

      let candidate = null;

      for (const possibleCandidate of candidates) {
        const blocked = await hasOrganizationDeletionBlockers(
          possibleCandidate._id,
          session,
        );

        if (!blocked) {
          candidate = possibleCandidate;
          break;
        }
      }

      if (!candidate) return;

      const organization = await Organization.findOneAndUpdate(
        {
          _id: candidate._id,
          status: "disabled",
          "lifecycle.state": "deletion_pending",
          "lifecycle.scheduledFor": { $lte: now },
          ownerGuardVersion: candidate.ownerGuardVersion,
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

      await deleteOrganizationOperationalData({
        organizationId: organization._id,
        session,
      });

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

  // Permanent deletion remains disabled until the complete
  // legal-retention and business-data cascade is implemented.
  if (process.env.LIFECYCLE_DELETION_ENABLED !== "true") {
    console.warn(
      "Lifecycle deletion worker is disabled. " +
        "Enable it only after the complete deletion safeguards are verified.",
    );

    return stopLifecycleDeletionWorker;
  }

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
