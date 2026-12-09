import { randomUUID } from "node:crypto";

import MediaAsset from "../models/media-asset.model.js";
import { deleteStoredObject } from "./r2-storage.service.js";

const CLEANUP_BATCH_SIZE = 50;
const LEASE_MS = 2 * 60 * 1000;
const STAGING_RETENTION_MS = 10 * 60 * 1000;

function retryDelay(attempts) {
  return Math.min(60 * 60 * 1000, 30_000 * 2 ** Math.min(attempts, 7));
}

async function claimAsset(filter) {
  const now = new Date();
  const token = randomUUID();

  const asset = await MediaAsset.findOneAndUpdate(
    {
      ...filter,

      // Do not claim an asset while verification owns an active lease.
      $and: [
        {
          $or: [
            { verificationLeaseUntil: null },
            { verificationLeaseUntil: { $lte: now } },
          ],
        },
        {
          $or: [
            { cleanupLeaseUntil: null },
            { cleanupLeaseUntil: { $lte: now } },
          ],
        },
        {
          $or: [
            { cleanupNextAttemptAt: null },
            { cleanupNextAttemptAt: { $lte: now } },
          ],
        },
      ],
    },
    {
      $set: {
        cleanupLeaseToken: token,
        cleanupLeaseUntil: new Date(now.getTime() + LEASE_MS),
      },
    },
    {
      returnDocument: "after",
      sort: { updatedAt: 1 },
    },
  ).select(
    "_id objectKey stagingObjectKey status cleanupAttempts verificationLeaseUntil",
  );

  return asset ? { asset, token } : null;
}

async function releaseAfterFailure(asset, token, error) {
  const attempts = (asset.cleanupAttempts || 0) + 1;

  await MediaAsset.updateOne(
    {
      _id: asset._id,
      cleanupLeaseToken: token,
    },
    {
      $set: {
        cleanupAttempts: attempts,
        cleanupNextAttemptAt: new Date(Date.now() + retryDelay(attempts)),
        cleanupLastError: String(error.message || "Cleanup failed").slice(
          0,
          500,
        ),
        cleanupLeaseToken: null,
        cleanupLeaseUntil: null,
      },
    },
  );
}

async function cleanupDeletedAsset(asset, token) {
  try {
    if (asset.stagingObjectKey) {
      await deleteStoredObject({
        objectKey: asset.stagingObjectKey,
      });
    }

    if (asset.objectKey) {
      await deleteStoredObject({
        objectKey: asset.objectKey,
      });
    }

    const result = await MediaAsset.deleteOne({
      _id: asset._id,
      status: "deleted",
      cleanupLeaseToken: token,
    });

    return result.deletedCount === 1;
  } catch (error) {
    console.error("Media asset cleanup failed:", {
      mediaAssetId: String(asset._id),
      message: error.message,
    });

    await releaseAfterFailure(asset, token, error);

    return false;
  }
}

export async function cleanupDeletedMediaAssets() {
  let processed = 0;
  let cleaned = 0;
  let failed = 0;

  for (let index = 0; index < CLEANUP_BATCH_SIZE; index += 1) {
    const claimed = await claimAsset({
      status: "deleted",
    });

    if (!claimed) break;

    processed += 1;

    if (await cleanupDeletedAsset(claimed.asset, claimed.token)) {
      cleaned += 1;
    } else {
      failed += 1;
    }
  }

  return {
    processed,
    cleaned,
    failed,
  };
}

export async function cleanupExpiredPendingMediaAssets() {
  const now = new Date();

  const result = await MediaAsset.updateMany(
    {
      status: "pending",
      expiresAt: { $lte: now },

      // An active verification must finish before cleanup can retire it.
      $or: [
        { verificationLeaseUntil: null },
        { verificationLeaseUntil: { $lte: now } },
      ],

      // Do not override an active cleanup lease.
      $and: [
        {
          $or: [
            { cleanupLeaseUntil: null },
            { cleanupLeaseUntil: { $lte: now } },
          ],
        },
      ],
    },
    {
      $set: {
        status: "deleted",
        expiresAt: null,
        verificationLeaseToken: null,
        verificationLeaseUntil: null,
        cleanupNextAttemptAt: now,
      },
    },
  );

  return {
    expired: result.modifiedCount || 0,
  };
}

// Remove staging uploads after the signed upload URL has expired.
// Final attached objects are never modified by this operation.
export async function cleanupOldStagingObjects() {
  let processed = 0;
  let cleaned = 0;
  let failed = 0;

  const cutoff = new Date(Date.now() - STAGING_RETENTION_MS);

  for (let index = 0; index < CLEANUP_BATCH_SIZE; index += 1) {
    const claimed = await claimAsset({
      status: { $in: ["uploaded", "attached"] },
      stagingObjectKey: { $ne: null },
      createdAt: { $lte: cutoff },
    });

    if (!claimed) break;

    processed += 1;

    try {
      if (claimed.asset.stagingObjectKey) {
        await deleteStoredObject({
          objectKey: claimed.asset.stagingObjectKey,
        });
      }

      const result = await MediaAsset.updateOne(
        {
          _id: claimed.asset._id,
          status: { $in: ["uploaded", "attached"] },
          cleanupLeaseToken: claimed.token,
        },
        {
          $set: {
            stagingObjectKey: null,
            cleanupLeaseToken: null,
            cleanupLeaseUntil: null,
            cleanupAttempts: 0,
            cleanupNextAttemptAt: null,
            cleanupLastError: null,
          },
        },
      );

      if (result.modifiedCount === 1) {
        cleaned += 1;
      }
    } catch (error) {
      failed += 1;

      console.error("Staging image cleanup failed:", {
        mediaAssetId: String(claimed.asset._id),
        message: error.message,
      });

      await releaseAfterFailure(claimed.asset, claimed.token, error);
    }
  }

  return {
    processed,
    cleaned,
    failed,
  };
}

export async function runMediaCleanup() {
  const expired = await cleanupExpiredPendingMediaAssets();
  const deleted = await cleanupDeletedMediaAssets();
  const staging = await cleanupOldStagingObjects();

  return {
    expired,
    deleted,
    staging,
  };
}
