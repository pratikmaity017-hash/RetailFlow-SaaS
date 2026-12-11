import { randomUUID } from "node:crypto";

import MediaAsset from "../models/media-asset.model.js";
import Product from "../models/product.model.js";
import ProductVariant from "../models/product-variant.model.js";
import User from "../models/user.model.js";
import { deleteStoredObject } from "./r2-storage.service.js";

const CLEANUP_BATCH_SIZE = 50;
const LEASE_MS = 2 * 60 * 1000;
const CLEANUP_HEARTBEAT_MS = 30 * 1000;
const STAGING_RETENTION_MS = 10 * 60 * 1000;
const UNATTACHED_MEDIA_RETENTION_MS = 24 * 60 * 60 * 1000;

function retryDelay(attempts) {
  return Math.min(60 * 60 * 1000, 30_000 * 2 ** Math.min(attempts, 7));
}

async function claimAsset(filter) {
  const now = new Date();
  const token = randomUUID();

  const asset = await MediaAsset.findOneAndUpdate(
    {
      ...filter,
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
    "_id objectKey verificationObjectKeys stagingObjectKey status cleanupAttempts",
  );

  return asset ? { asset, token } : null;
}

async function renewCleanupLease(assetId, token) {
  const now = new Date();

  const result = await MediaAsset.updateOne(
    {
      _id: assetId,
      cleanupLeaseToken: token,
      cleanupLeaseUntil: { $gt: now },
    },
    {
      $set: {
        cleanupLeaseUntil: new Date(now.getTime() + LEASE_MS),
      },
    },
  );

  return result.modifiedCount === 1;
}

async function releaseAfterFailure(asset, token, error) {
  const attempts = (asset.cleanupAttempts || 0) + 1;

  await MediaAsset.updateOne(
    {
      _id: asset._id,
      cleanupLeaseToken: token,
      cleanupLeaseUntil: { $gt: new Date() },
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

/**
 * Keep the cleanup lease alive while potentially slow B2
 * version deletion is running.
 */
async function withCleanupHeartbeat(asset, token, operation) {
  let leaseLost = false;
  let heartbeatRunning = false;

  const heartbeat = setInterval(async () => {
    if (heartbeatRunning || leaseLost) return;

    heartbeatRunning = true;

    try {
      const renewed = await renewCleanupLease(asset._id, token);

      if (!renewed) {
        leaseLost = true;
      }
    } catch (error) {
      leaseLost = true;

      console.error("Cleanup lease renewal failed:", {
        mediaAssetId: String(asset._id),
        message: error.message,
      });
    } finally {
      heartbeatRunning = false;
    }
  }, CLEANUP_HEARTBEAT_MS);

  heartbeat.unref?.();

  try {
    const result = await operation(() => leaseLost);

    if (leaseLost) {
      throw new Error("Cleanup lease was lost during the operation.");
    }

    return result;
  } finally {
    clearInterval(heartbeat);
  }
}

async function assertAssetIsUnreferenced(assetId) {
  const [user, product, variant] = await Promise.all([
    User.exists({ avatar: assetId }),
    Product.exists({ image: assetId }),
    ProductVariant.exists({ image: assetId }),
  ]);

  if (user || product || variant) {
    throw new Error(
      "Media asset is still referenced by an active profile or product.",
    );
  }
}

async function cleanupDeletedAsset(asset, token) {
  try {
    await withCleanupHeartbeat(asset, token, async (isLeaseLost) => {
      await assertAssetIsUnreferenced(asset._id);
      const objectKeys = new Set([
        asset.objectKey,
        ...(asset.verificationObjectKeys || []),
      ]);

      for (const objectKey of objectKeys) {
        if (!objectKey) continue;

        if (isLeaseLost()) {
          throw new Error("Cleanup lease was lost.");
        }

        await deleteStoredObject({ objectKey });
      }

      if (asset.stagingObjectKey) {
        if (isLeaseLost()) {
          throw new Error("Cleanup lease was lost.");
        }

        await deleteStoredObject({
          objectKey: asset.stagingObjectKey,
        });
      }
    });

    const result = await MediaAsset.deleteOne({
      _id: asset._id,
      status: "deleted",
      cleanupLeaseToken: token,
      cleanupLeaseUntil: { $gt: new Date() },
    });

    if (result.deletedCount === 1) {
      return true;
    }

    // Do not leave a stale lease if the document still exists.
    await MediaAsset.updateOne(
      {
        _id: asset._id,
        status: "deleted",
        cleanupLeaseToken: token,
        cleanupLeaseUntil: { $gt: new Date() },
      },
      {
        $set: {
          cleanupLeaseToken: null,
          cleanupLeaseUntil: null,
        },
      },
    );

    return false;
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

export async function cleanupExpiredUnattachedMediaAssets() {
  const now = new Date();

  const legacyCutoff = new Date(now.getTime() - UNATTACHED_MEDIA_RETENTION_MS);

  const result = await MediaAsset.updateMany(
    {
      $or: [
        {
          status: "pending",
          expiresAt: { $lte: now },
        },
        {
          status: "uploaded",
          $or: [
            {
              expiresAt: { $lte: now },
            },
            {
              expiresAt: null,
              createdAt: { $lte: legacyCutoff },
            },
          ],
        },
      ],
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
      ],
    },
    {
      $set: {
        status: "deleted",
        expiresAt: null,
        verificationLeaseToken: null,
        verificationLeaseUntil: null,
        cleanupLeaseToken: null,
        cleanupLeaseUntil: null,
        cleanupNextAttemptAt: now,
      },
    },
  );

  return {
    expired: result.modifiedCount || 0,
  };
}

/**
 * Remove expired staging uploads and abandoned verification attempts.
 * The currently published objectKey is never deleted here.
 */
export async function cleanupOldStagingObjects() {
  let processed = 0;
  let cleaned = 0;
  let failed = 0;

  const cutoff = new Date(Date.now() - STAGING_RETENTION_MS);

  for (let index = 0; index < CLEANUP_BATCH_SIZE; index += 1) {
    const claimed = await claimAsset({
      status: { $in: ["uploaded", "attached"] },
      $or: [
        {
          stagingObjectKey: { $ne: null },
          createdAt: { $lte: cutoff },
        },
        {
          verificationObjectKeys: { $exists: true, $ne: [] },
        },
      ],
    });

    if (!claimed) break;

    processed += 1;

    const { asset, token } = claimed;

    try {
      await withCleanupHeartbeat(asset, token, async (isLeaseLost) => {
        if (asset.stagingObjectKey) {
          if (isLeaseLost()) {
            throw new Error("Cleanup lease was lost.");
          }

          await deleteStoredObject({
            objectKey: asset.stagingObjectKey,
          });
        }

        const staleAttemptKeys = new Set(
          (asset.verificationObjectKeys || []).filter(
            (key) => key && key !== asset.objectKey,
          ),
        );

        for (const objectKey of staleAttemptKeys) {
          if (isLeaseLost()) {
            throw new Error("Cleanup lease was lost.");
          }

          await deleteStoredObject({ objectKey });
        }
      });

      const result = await MediaAsset.updateOne(
        {
          _id: asset._id,
          status: { $in: ["uploaded", "attached"] },
          cleanupLeaseToken: token,
          cleanupLeaseUntil: { $gt: new Date() },
        },
        {
          $set: {
            stagingObjectKey: null,
            verificationObjectKeys: [],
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
      } else {
        failed += 1;
      }
    } catch (error) {
      failed += 1;

      console.error("Staging image cleanup failed:", {
        mediaAssetId: String(asset._id),
        message: error.message,
      });

      await releaseAfterFailure(asset, token, error);
    }
  }

  return {
    processed,
    cleaned,
    failed,
  };
}

export async function runMediaCleanup() {
  const expired = await cleanupExpiredUnattachedMediaAssets();
  const deleted = await cleanupDeletedMediaAssets();
  const staging = await cleanupOldStagingObjects();

  return {
    expired,
    deleted,
    staging,
  };
}
