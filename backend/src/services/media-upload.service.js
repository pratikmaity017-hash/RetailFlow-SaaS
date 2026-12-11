import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import Product from "../models/product.model.js";
import ProductVariant from "../models/product-variant.model.js";
import MediaAsset from "../models/media-asset.model.js";
import User from "../models/user.model.js";
import { createServiceError } from "../utils/service-error.util.js";

import {
  buildProductImageObjectKey,
  buildVariantImageObjectKey,
  buildUserAvatarObjectKey,
  createStagingObjectKey,
  createVerificationObjectKey,
  createImageUploadUrl,
  processUploadedImage,
  deleteStoredObject,
} from "./r2-storage.service.js";

const PENDING_UPLOAD_TTL_MINUTES = 10;
const VERIFICATION_LEASE_MS = 5 * 60 * 1000;
const VERIFICATION_HEARTBEAT_MS = 60 * 1000;
const UPLOADED_MEDIA_TTL_MS = 24 * 60 * 60 * 1000;

function getUploadedAssetAvailabilityConditions(now = new Date()) {
  const legacyCutoff = new Date(now.getTime() - UPLOADED_MEDIA_TTL_MS);

  return [
    {
      $or: [
        { expiresAt: { $gt: now } },
        {
          expiresAt: null,
          createdAt: { $gt: legacyCutoff },
        },
      ],
    },
    {
      $or: [{ cleanupLeaseUntil: null }, { cleanupLeaseUntil: { $lte: now } }],
    },
  ];
}

const CLEANUP_ELIGIBLE_UPLOAD_ERRORS = new Set([
  "INVALID_UPLOADED_IMAGE_SIZE",
  "IMAGE_SIGNATURE_MISMATCH",
  "IMAGE_FORMAT_MISMATCH",
  "INVALID_IMAGE_DIMENSIONS",
  "INVALID_PROCESSED_IMAGE_SIZE",
  "UPLOADED_FILE_NOT_FOUND",
  "IMAGE_DECODE_FAILED",
]);

async function createPendingMediaUpload({
  organizationId,
  userId,
  productId,
  variantId,
  purpose,
  objectKey,
  mimeType,
  sizeBytes,
}) {
  const stagingObjectKey = createStagingObjectKey({ organizationId });

  const expiresAt = new Date(
    Date.now() + PENDING_UPLOAD_TTL_MINUTES * 60 * 1000,
  );

  const [mediaAsset] = await MediaAsset.create([
    {
      organization: organizationId,
      uploadedBy: userId,
      product: productId,
      variant: variantId,
      purpose,
      objectKey,
      verificationObjectKeys: [],
      stagingObjectKey,
      mimeType,
      sizeBytes,
      status: "pending",
      expiresAt,
    },
  ]);

  try {
    const upload = await createImageUploadUrl({
      objectKey: stagingObjectKey,
      mimeType,
      sizeBytes,
    });

    return {
      mediaAssetId: mediaAsset._id,
      uploadUrl: upload.uploadUrl,
      expiresIn: upload.expiresIn,
      requiredHeaders: upload.requiredHeaders,
    };
  } catch (error) {
    await MediaAsset.deleteOne({
      _id: mediaAsset._id,
      status: "pending",
    });

    throw error;
  }
}

export async function initializeProductImageUpload({
  organizationId,
  productId,
  userId,
  mimeType,
  sizeBytes,
}) {
  const product = await Product.findOne({
    _id: productId,
    organization: organizationId,
  }).select("_id name");

  if (!product) {
    throw createServiceError(
      404,
      "PRODUCT_NOT_FOUND",
      "Product not found in this organization.",
    );
  }

  const objectKey = buildProductImageObjectKey({
    organizationId,
    productName: product.name,
    mimeType,
  });

  return createPendingMediaUpload({
    organizationId,
    userId,
    productId: product._id,
    variantId: null,
    purpose: "product_image",
    objectKey,
    mimeType,
    sizeBytes,
  });
}

export async function initializeVariantImageUpload({
  organizationId,
  productId,
  variantId,
  userId,
  mimeType,
  sizeBytes,
}) {
  const product = await Product.findOne({
    _id: productId,
    organization: organizationId,
  }).select("_id name");

  if (!product) {
    throw createServiceError(
      404,
      "PRODUCT_NOT_FOUND",
      "Product not found in this organization.",
    );
  }

  const variant = await ProductVariant.findOne({
    _id: variantId,
    product: product._id,
    organization: organizationId,
  }).select("_id attributes sku");

  if (!variant) {
    throw createServiceError(
      404,
      "VARIANT_NOT_FOUND",
      "Product variant not found.",
    );
  }

  const objectKey = buildVariantImageObjectKey({
    organizationId,
    productName: product.name,
    variantAttributes: {
      ...variant.attributes,
      sku: variant.sku,
    },
    mimeType,
  });

  return createPendingMediaUpload({
    organizationId,
    userId,
    productId: product._id,
    variantId: variant._id,
    purpose: "variant_image",
    objectKey,
    mimeType,
    sizeBytes,
  });
}

async function claimPendingAsset({ organizationId, mediaAssetId, userId }) {
  const now = new Date();
  const verificationLeaseToken = randomUUID();

  const mediaAsset = await MediaAsset.findOneAndUpdate(
    {
      _id: mediaAssetId,
      organization: organizationId,
      uploadedBy: userId,
      status: "pending",
      expiresAt: { $gt: now },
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
        verificationLeaseToken,
        verificationLeaseUntil: new Date(now.getTime() + VERIFICATION_LEASE_MS),
      },
    },
    {
      returnDocument: "after",
    },
  );

  if (!mediaAsset) {
    return null;
  }

  return {
    mediaAsset,
    verificationLeaseToken,
  };
}

async function renewVerificationLease({
  mediaAssetId,
  verificationLeaseToken,
}) {
  const now = new Date();

  const result = await MediaAsset.updateOne(
    {
      _id: mediaAssetId,
      status: "pending",
      verificationLeaseToken,
      verificationLeaseUntil: { $gt: now },
    },
    {
      $set: {
        verificationLeaseUntil: new Date(now.getTime() + VERIFICATION_LEASE_MS),
      },
    },
  );

  return result.modifiedCount === 1;
}

async function releaseVerificationLease({
  mediaAssetId,
  verificationLeaseToken,
}) {
  await MediaAsset.updateOne(
    {
      _id: mediaAssetId,
      status: "pending",
      verificationLeaseToken,
      verificationLeaseUntil: { $gt: new Date() },
    },
    {
      $set: {
        verificationLeaseToken: null,
        verificationLeaseUntil: null,
      },
    },
  );
}

async function markVerificationAssetDeleted({
  mediaAssetId,
  verificationLeaseToken,
}) {
  return MediaAsset.updateOne(
    {
      _id: mediaAssetId,
      status: "pending",
      verificationLeaseToken,
      verificationLeaseUntil: { $gt: new Date() },
    },
    {
      $set: {
        status: "deleted",
        expiresAt: null,
        verificationLeaseToken: null,
        verificationLeaseUntil: null,
        cleanupNextAttemptAt: new Date(),
      },
    },
  );
}

async function removeAttemptKeyFromTracking({
  mediaAssetId,
  attemptObjectKey,
}) {
  await MediaAsset.updateOne(
    { _id: mediaAssetId },
    {
      $pull: {
        verificationObjectKeys: attemptObjectKey,
      },
    },
  );
}

async function deleteFailedAttemptObject({ mediaAssetId, attemptObjectKey }) {
  try {
    await deleteStoredObject({
      objectKey: attemptObjectKey,
    });

    await removeAttemptKeyFromTracking({
      mediaAssetId,
      attemptObjectKey,
    });
  } catch (error) {
    // Keep the key tracked. The cleanup worker can retry later.
    console.error("Verification attempt object cleanup failed:", {
      mediaAssetId: String(mediaAssetId),
      message: error.message,
    });
  }
}

export async function verifyImageUpload({
  organizationId,
  mediaAssetId,
  userId,
}) {
  const claimed = await claimPendingAsset({
    organizationId,
    mediaAssetId,
    userId,
  });

  if (!claimed) {
    throw createServiceError(
      404,
      "PENDING_UPLOAD_NOT_FOUND",
      "Valid pending image upload was not found or is already being verified.",
    );
  }

  const { mediaAsset, verificationLeaseToken } = claimed;

  let attemptObjectKey;

  try {
    attemptObjectKey = createVerificationObjectKey({
      objectKey: mediaAsset.objectKey,
    });
  } catch (error) {
    await releaseVerificationLease({
      mediaAssetId: mediaAsset._id,
      verificationLeaseToken,
    });

    throw error;
  }

  // Track the attempt key before any storage write can happen.
  const trackingResult = await MediaAsset.updateOne(
    {
      _id: mediaAsset._id,
      status: "pending",
      verificationLeaseToken,
      verificationLeaseUntil: { $gt: new Date() },
    },
    {
      $addToSet: {
        verificationObjectKeys: attemptObjectKey,
      },
    },
  );

  if (trackingResult.modifiedCount !== 1) {
    await releaseVerificationLease({
      mediaAssetId: mediaAsset._id,
      verificationLeaseToken,
    });

    throw createServiceError(
      409,
      "UPLOAD_VERIFICATION_CONFLICT",
      "Image upload verification could not be started. Please try again.",
    );
  }

  let leaseLost = false;
  let heartbeatRunning = false;
  let heartbeatPromise = Promise.resolve();

  const heartbeat = setInterval(() => {
    if (heartbeatRunning || leaseLost) return;

    heartbeatRunning = true;

    heartbeatPromise = (async () => {
      try {
        const renewed = await renewVerificationLease({
          mediaAssetId: mediaAsset._id,
          verificationLeaseToken,
        });

        if (!renewed) {
          leaseLost = true;
        }
      } catch (error) {
        leaseLost = true;

        console.error("Verification lease renewal failed:", {
          mediaAssetId: String(mediaAsset._id),
          message: error.message,
        });
      } finally {
        heartbeatRunning = false;
      }
    })();
  }, VERIFICATION_HEARTBEAT_MS);

  heartbeat.unref?.();

  async function stopVerificationHeartbeat() {
    clearInterval(heartbeat);
    await heartbeatPromise;
  }

  let metadata;

  try {
    metadata = await processUploadedImage({
      stagingObjectKey: mediaAsset.stagingObjectKey,
      finalObjectKey: attemptObjectKey,
      expectedMimeType: mediaAsset.mimeType,
      expectedSizeBytes: mediaAsset.sizeBytes,
    });
  } catch (error) {
    await stopVerificationHeartbeat();

    if (CLEANUP_ELIGIBLE_UPLOAD_ERRORS.has(error.code)) {
      await markVerificationAssetDeleted({
        mediaAssetId: mediaAsset._id,
        verificationLeaseToken,
      });
    } else {
      await releaseVerificationLease({
        mediaAssetId: mediaAsset._id,
        verificationLeaseToken,
      });
    }

    throw error;
  }

  await stopVerificationHeartbeat();
  if (leaseLost) {
    await deleteFailedAttemptObject({
      mediaAssetId: mediaAsset._id,
      attemptObjectKey,
    });

    throw createServiceError(
      409,
      "UPLOAD_VERIFICATION_CONFLICT",
      "Image verification lease expired. Please try again.",
    );
  }

  const result = await MediaAsset.updateOne(
    {
      _id: mediaAsset._id,
      organization: organizationId,
      uploadedBy: userId,
      status: "pending",
      verificationLeaseToken,
      verificationLeaseUntil: { $gt: new Date() },
    },
    {
      $set: {
        status: "uploaded",
        objectKey: attemptObjectKey,
        sizeBytes: metadata.sizeBytes,
        mimeType: metadata.mimeType,
        etag: metadata.etag,
        width: metadata.width,
        height: metadata.height,
        expiresAt: new Date(Date.now() + UPLOADED_MEDIA_TTL_MS),
        verificationLeaseToken: null,
        verificationLeaseUntil: null,
      },
      $pull: {
        verificationObjectKeys: attemptObjectKey,
      },
    },
  );

  if (result.modifiedCount !== 1) {
    await deleteFailedAttemptObject({
      mediaAssetId: mediaAsset._id,
      attemptObjectKey,
    });

    await markVerificationAssetDeleted({
      mediaAssetId: mediaAsset._id,
      verificationLeaseToken,
    });

    throw createServiceError(
      409,
      "UPLOAD_VERIFICATION_CONFLICT",
      "Image upload could not be verified. Please try again.",
    );
  }

  return {
    mediaAssetId: mediaAsset._id,
    status: "uploaded",
    sizeBytes: metadata.sizeBytes,
    mimeType: metadata.mimeType,
    width: metadata.width,
    height: metadata.height,
  };
}

async function attachImageTransaction({
  organizationId,
  productId,
  variantId = null,
  mediaAssetId,
}) {
  const session = await mongoose.startSession();
  let attachedId = null;

  try {
    await session.withTransaction(async () => {
      attachedId = null;

      const product = await Product.findOne({
        _id: productId,
        organization: organizationId,
      }).session(session);

      if (!product) {
        throw createServiceError(
          404,
          "PRODUCT_NOT_FOUND",
          "Product not found.",
        );
      }

      let target;
      let purpose;
      let previousImageId;

      if (variantId) {
        target = await ProductVariant.findOne({
          _id: variantId,
          product: product._id,
          organization: organizationId,
        }).session(session);

        if (!target) {
          throw createServiceError(
            404,
            "VARIANT_NOT_FOUND",
            "Product variant not found.",
          );
        }

        purpose = "variant_image";
      } else {
        target = product;
        purpose = "product_image";
      }

      previousImageId = target.image || null;

      const newAsset = await MediaAsset.findOne({
        _id: mediaAssetId,
        organization: organizationId,
        product: product._id,
        variant: variantId || null,
        purpose,
        status: "uploaded",
        $and: getUploadedAssetAvailabilityConditions(),
      }).session(session);

      if (!newAsset) {
        throw createServiceError(
          404,
          "UPLOADED_IMAGE_NOT_FOUND",
          "Valid uploaded image was not found.",
        );
      }

      let oldAsset = null;

      if (previousImageId) {
        oldAsset = await MediaAsset.findOne({
          _id: previousImageId,
          organization: organizationId,
          product: product._id,
          variant: variantId || null,
          purpose,
          status: "attached",
        }).session(session);

        if (!oldAsset) {
          throw createServiceError(
            409,
            "EXISTING_IMAGE_REFERENCE_INVALID",
            "The current image reference is inconsistent. Image was not replaced.",
          );
        }
      }

      target.image = newAsset._id;
      await target.save({ session });

      const attachedResult = await MediaAsset.updateOne(
        {
          _id: newAsset._id,
          organization: organizationId,
          status: "uploaded",
          $and: getUploadedAssetAvailabilityConditions(),
        },
        {
          $set: {
            status: "attached",
            expiresAt: null,
          },
        },
        { session },
      );

      if (attachedResult.modifiedCount !== 1) {
        throw createServiceError(
          409,
          "MEDIA_ATTACHMENT_CONFLICT",
          "Image could not be attached.",
        );
      }

      if (oldAsset) {
        const oldResult = await MediaAsset.updateOne(
          {
            _id: oldAsset._id,
            organization: organizationId,
            product: product._id,
            variant: variantId || null,
            purpose,
            status: "attached",
          },
          {
            $set: {
              status: "deleted",
              cleanupNextAttemptAt: new Date(),
            },
          },
          { session },
        );

        if (oldResult.modifiedCount !== 1) {
          throw createServiceError(
            409,
            "OLD_IMAGE_CLEANUP_CONFLICT",
            "Previous image could not be safely retired.",
          );
        }
      }

      attachedId = newAsset._id;
    });

    return attachedId;
  } finally {
    await session.endSession();
  }
}

export async function attachProductImage({
  organizationId,
  productId,
  mediaAssetId,
}) {
  const attachedMediaAssetId = await attachImageTransaction({
    organizationId,
    productId,
    mediaAssetId,
  });

  return {
    productId,
    mediaAssetId: attachedMediaAssetId,
    status: "attached",
  };
}

export async function attachVariantImage({
  organizationId,
  productId,
  variantId,
  mediaAssetId,
}) {
  const attachedMediaAssetId = await attachImageTransaction({
    organizationId,
    productId,
    variantId,
    mediaAssetId,
  });

  return {
    productId,
    variantId,
    mediaAssetId: attachedMediaAssetId,
    status: "attached",
  };
}

export async function initializeUserAvatarUpload({
  organizationId,
  userId,
  mimeType,
  sizeBytes,
}) {
  const user = await User.findById(userId).select("_id");

  if (!user) {
    throw createServiceError(404, "USER_NOT_FOUND", "User not found.");
  }

  const objectKey = buildUserAvatarObjectKey({
    organizationId,
    userId,
    mimeType,
  });

  return createPendingMediaUpload({
    organizationId,
    userId,
    productId: null,
    variantId: null,
    purpose: "user_avatar",
    objectKey,
    mimeType,
    sizeBytes,
  });
}

export async function attachUserAvatar({
  organizationId,
  userId,
  mediaAssetId,
}) {
  const session = await mongoose.startSession();

  let attachedId = null;

  try {
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);

      if (!user) {
        throw createServiceError(404, "USER_NOT_FOUND", "User not found.");
      }

      const newAsset = await MediaAsset.findOne({
        _id: mediaAssetId,
        organization: organizationId,
        uploadedBy: userId,
        purpose: "user_avatar",
        status: "uploaded",
        $and: getUploadedAssetAvailabilityConditions(),
      }).session(session);

      if (!newAsset) {
        throw createServiceError(
          404,
          "UPLOADED_AVATAR_NOT_FOUND",
          "Valid uploaded profile photo was not found.",
        );
      }

      let oldAsset = null;

      if (user.avatar) {
        oldAsset = await MediaAsset.findOne({
          _id: user.avatar,
          uploadedBy: userId,
          purpose: "user_avatar",
          status: "attached",
        }).session(session);

        if (!oldAsset) {
          throw createServiceError(
            409,
            "EXISTING_AVATAR_REFERENCE_INVALID",
            "Current profile photo reference is inconsistent.",
          );
        }
      }

      user.avatar = newAsset._id;
      await user.save({ session });

      const attachResult = await MediaAsset.updateOne(
        {
          _id: newAsset._id,
          organization: organizationId,
          uploadedBy: userId,
          purpose: "user_avatar",
          status: "uploaded",
          $and: getUploadedAssetAvailabilityConditions(),
        },
        {
          $set: {
            status: "attached",
            expiresAt: null,
          },
        },
        { session },
      );

      if (attachResult.modifiedCount !== 1) {
        throw createServiceError(
          409,
          "AVATAR_ATTACHMENT_CONFLICT",
          "Profile photo could not be attached.",
        );
      }

      if (oldAsset) {
        const oldResult = await MediaAsset.updateOne(
          {
            _id: oldAsset._id,
            uploadedBy: userId,
            purpose: "user_avatar",
            status: "attached",
          },
          {
            $set: {
              status: "deleted",
              cleanupNextAttemptAt: new Date(),
            },
          },
          { session },
        );

        if (oldResult.modifiedCount !== 1) {
          throw createServiceError(
            409,
            "OLD_AVATAR_CLEANUP_CONFLICT",
            "Previous profile photo could not be safely retired.",
          );
        }
      }

      attachedId = newAsset._id;
    });

    return {
      userId,
      mediaAssetId: attachedId,
      status: "attached",
    };
  } finally {
    await session.endSession();
  }
}

export async function removeUserAvatar({ userId }) {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);

      if (!user) {
        throw createServiceError(404, "USER_NOT_FOUND", "User not found.");
      }

      if (!user.avatar) {
        return;
      }

      const oldAsset = await MediaAsset.findOne({
        _id: user.avatar,
        uploadedBy: userId,
        purpose: "user_avatar",
        status: "attached",
      }).session(session);

      if (!oldAsset) {
        throw createServiceError(
          409,
          "AVATAR_REFERENCE_INVALID",
          "Profile photo reference is inconsistent.",
        );
      }

      user.avatar = null;
      await user.save({ session });

      const result = await MediaAsset.updateOne(
        {
          _id: oldAsset._id,
          uploadedBy: userId,
          purpose: "user_avatar",
          status: "attached",
        },
        {
          $set: {
            status: "deleted",
            cleanupNextAttemptAt: new Date(),
          },
        },
        { session },
      );

      if (result.modifiedCount !== 1) {
        throw createServiceError(
          409,
          "AVATAR_REMOVAL_CONFLICT",
          "Profile photo could not be removed.",
        );
      }
    });
  } finally {
    await session.endSession();
  }

  return {
    userId,
    photoRemoved: true,
  };
}
