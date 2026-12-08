import mongoose from "mongoose";

import User from "../models/user.model.js";
import Organization from "../models/organization.model.js";
import LegalHold from "../models/legal-hold.model.js";

const SUPPORTED_SCOPES = ["user", "organization", "record_type"];

function assertObjectId(value, fieldName) {
  if (!mongoose.isValidObjectId(value)) {
    throw new Error(`Valid ${fieldName} is required.`);
  }
}

function assertText(value, fieldName, maxLength) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${fieldName} is required.`);
  }

  if (value.trim().length > maxLength) {
    throw new Error(`${fieldName} cannot exceed ${maxLength} characters.`);
  }
}

async function incrementDeletionGuard({
  scope,
  targetId,
  session,
  allowPermanentlyDeleted = false,
}) {
  const isUser = scope === "user";
  const Model = isUser ? User : Organization;

  const filter = { _id: targetId };

  if (!allowPermanentlyDeleted) {
    filter["lifecycle.state"] = { $ne: "permanently_deleted" };
  }

  const result = await Model.updateOne(
    filter,
    {
      $inc: {
        [isUser ? "deletionGuardVersion" : "ownerGuardVersion"]: 1,
      },
    },
    { session },
  );

  if (result.matchedCount !== 1) {
    throw new Error(
      `${isUser ? "User" : "Organization"} does not exist or is permanently deleted.`,
    );
  }
}

/**
 * Creates a legal hold and updates the corresponding deletion guard
 * in the same MongoDB transaction.
 *
 * This service must only be called by a properly authorized,
 * trusted server-side workflow.
 */
export async function placeLegalHold({
  scope,
  userId,
  organizationId,
  recordType,
  reason,
  legalReference = null,
  placedBy,
}) {
  if (!SUPPORTED_SCOPES.includes(scope)) {
    throw new Error("Unsupported legal hold scope.");
  }

  assertObjectId(placedBy, "placedBy user ID");
  assertText(reason, "Legal hold reason", 2000);

  if (legalReference !== null) {
    assertText(legalReference, "Legal reference", 500);
  }

  if (scope === "user") {
    assertObjectId(userId, "user ID");
  } else {
    assertObjectId(organizationId, "organization ID");
  }

  if (scope === "record_type") {
    assertText(recordType, "Record type", 100);
  }

  const session = await mongoose.startSession();
  let createdHold = null;

  try {
    await session.withTransaction(async () => {
      const targetScope = scope === "user" ? "user" : "organization";
      const targetId = scope === "user" ? userId : organizationId;

      await incrementDeletionGuard({
        scope: targetScope,
        targetId,
        session,
      });

      const holds = await LegalHold.create(
        [
          {
            scope,
            user: scope === "user" ? userId : null,
            organization: scope === "user" ? null : organizationId,
            recordType: scope === "record_type" ? recordType : null,
            reason: reason.trim(),
            legalReference: legalReference?.trim() || null,
            placedBy,
            status: "active",
          },
        ],
        { session },
      );

      createdHold = holds[0];
    });

    return createdHold;
  } finally {
    await session.endSession();
  }
}

/**
 * Releases an active legal hold and updates the corresponding
 * deletion guard in the same transaction.
 */
export async function releaseLegalHold({
  legalHoldId,
  releasedBy,
  releaseReason,
}) {
  assertObjectId(legalHoldId, "legal hold ID");
  assertObjectId(releasedBy, "releasedBy user ID");
  assertText(releaseReason, "Release reason", 1000);

  const session = await mongoose.startSession();
  let releasedHold = null;

  try {
    await session.withTransaction(async () => {
      const hold = await LegalHold.findOne({
        _id: legalHoldId,
        status: "active",
      }).session(session);

      if (!hold) {
        throw new Error("Active legal hold not found.");
      }

      const targetScope = hold.scope === "user" ? "user" : "organization";
      const targetId = hold.scope === "user" ? hold.user : hold.organization;

      await incrementDeletionGuard({
        scope: targetScope,
        targetId,
        session,
        allowPermanentlyDeleted: true,
      });

      const now = new Date();

      const result = await LegalHold.findOneAndUpdate(
        {
          _id: hold._id,
          status: "active",
        },
        {
          $set: {
            status: "released",
            releasedBy,
            releasedAt: now,
            releaseReason: releaseReason.trim(),
          },
        },
        {
          new: true,
          runValidators: true,
          session,
        },
      );

      if (!result) {
        throw new Error("Legal hold could not be released.");
      }

      releasedHold = result;
    });

    return releasedHold;
  } finally {
    await session.endSession();
  }
}
