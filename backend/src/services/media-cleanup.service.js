import MediaAsset from "../models/media-asset.model.js";
import { deleteStoredObject } from "./r2-storage.service.js";

const CLEANUP_BATCH_SIZE = 50;

async function cleanupMediaAsset(mediaAsset) {
  try {
    await deleteStoredObject({
      objectKey: mediaAsset.objectKey,
    });

    const result = await MediaAsset.deleteOne({
      _id: mediaAsset._id,
      status: "deleted",
    });

    return result.deletedCount === 1;
  } catch (error) {
    console.error("Media asset cleanup failed:", {
      mediaAssetId: String(mediaAsset._id),
      message: error.message,
    });

    return false;
  }
}

export async function cleanupDeletedMediaAssets() {
  const mediaAssets = await MediaAsset.find({
    status: "deleted",
  })
    .sort({ updatedAt: 1 })
    .limit(CLEANUP_BATCH_SIZE)
    .select("_id objectKey")
    .lean();

  let cleaned = 0;
  let failed = 0;

  for (const mediaAsset of mediaAssets) {
    const success = await cleanupMediaAsset(mediaAsset);

    if (success) cleaned += 1;
    else failed += 1;
  }

  return { processed: mediaAssets.length, cleaned, failed };
}

export async function cleanupExpiredPendingMediaAssets() {
  const now = new Date();

  const expiredAssets = await MediaAsset.find({
    status: "pending",
    expiresAt: { $lte: now },
  })
    .sort({ expiresAt: 1 })
    .limit(CLEANUP_BATCH_SIZE)
    .select("_id")
    .lean();

  let cleaned = 0;
  let failed = 0;
  let claimed = 0;

  for (const asset of expiredAssets) {
    const claimedAsset = await MediaAsset.findOneAndUpdate(
      {
        _id: asset._id,
        status: "pending",
        expiresAt: { $lte: now },
      },
      {
        $set: {
          status: "deleted",
        },
      },
      {
        new: true,
      },
    )
      .select("_id objectKey")
      .lean();

    if (!claimedAsset) continue;

    claimed += 1;

    const success = await cleanupMediaAsset(claimedAsset);

    if (success) cleaned += 1;
    else failed += 1;
  }

  return {
    processed: expiredAssets.length,
    claimed,
    cleaned,
    failed,
  };
}

export async function runMediaCleanup() {
  const deletedResults = await cleanupDeletedMediaAssets();
  const expiredResults = await cleanupExpiredPendingMediaAssets();

  return {
    deleted: deletedResults,
    expired: expiredResults,
  };
}
