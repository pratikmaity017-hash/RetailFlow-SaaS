import mongoose from "mongoose";
import Product from "../models/product.model.js";
import ProductVariant from "../models/product-variant.model.js";
import MediaAsset from "../models/media-asset.model.js";

import { createServiceError } from "../utils/service-error.util.js";

import {
  buildProductImageObjectKey,
  buildVariantImageObjectKey,
  createImageUploadUrl,
  getUploadedObjectMetadata,
  deleteStoredObject,
} from "./r2-storage.service.js";

const PENDING_UPLOAD_TTL_MINUTES = 10;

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
      mimeType,
      sizeBytes,
      status: "pending",
      expiresAt,
    },
  ]);

  try {
    const upload = await createImageUploadUrl({
      objectKey,
      mimeType,
      sizeBytes,
    });

    return {
      mediaAssetId: mediaAsset._id,
      uploadUrl: upload.uploadUrl,
      objectKey: upload.objectKey,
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

async function cleanupFailedImageUpload({
  mediaAsset,
  organizationId,
  userId,
}) {
  let claimedAsset;

  try {
    claimedAsset = await MediaAsset.findOneAndUpdate(
      {
        _id: mediaAsset._id,
        organization: organizationId,
        uploadedBy: userId,
        status: "pending",
      },
      {
        $set: {
          status: "deleted",
          expiresAt: null,
        },
      },
      {
        new: true,
      },
    )
      .select("_id objectKey")
      .lean();
  } catch (error) {
    console.error("Failed to claim invalid MediaAsset for cleanup:", {
      mediaAssetId: String(mediaAsset._id),
      message: error.message,
    });

    return;
  }

  if (!claimedAsset) {
    return;
  }

  try {
    await deleteStoredObject({
      objectKey: claimedAsset.objectKey,
    });

    await MediaAsset.deleteOne({
      _id: claimedAsset._id,
      status: "deleted",
    });
  } catch (error) {
    console.error("Failed to clean up invalid uploaded image:", {
      mediaAssetId: String(claimedAsset._id),
      message: error.message,
    });
  }
}

const CLEANUP_ELIGIBLE_UPLOAD_ERRORS = new Set([
  "INVALID_UPLOADED_IMAGE_SIZE",
  "UNSUPPORTED_UPLOADED_IMAGE_TYPE",
  "IMAGE_SIGNATURE_UNAVAILABLE",
  "IMAGE_SIGNATURE_MISMATCH",
  "UPLOADED_IMAGE_METADATA_MISMATCH",
  "UPLOADED_FILE_NOT_FOUND",
]);

export async function verifyImageUpload({
  organizationId,
  mediaAssetId,
  userId,
}) {
  const mediaAsset = await MediaAsset.findOne({
    _id: mediaAssetId,
    organization: organizationId,
    uploadedBy: userId,
    status: "pending",
    expiresAt: { $gt: new Date() },
  });

  if (!mediaAsset) {
    throw createServiceError(
      404,
      "PENDING_UPLOAD_NOT_FOUND",
      "Valid pending image upload was not found.",
    );
  }

  let metadata;

  try {
    metadata = await getUploadedObjectMetadata({
      objectKey: mediaAsset.objectKey,
    });

    if (
      metadata.sizeBytes !== mediaAsset.sizeBytes ||
      metadata.mimeType !== mediaAsset.mimeType
    ) {
      throw createServiceError(
        400,
        "UPLOADED_IMAGE_METADATA_MISMATCH",
        "Uploaded image metadata does not match the expected file.",
      );
    }
  } catch (error) {
    if (CLEANUP_ELIGIBLE_UPLOAD_ERRORS.has(error.code)) {
      await cleanupFailedImageUpload({
        mediaAsset,
        organizationId,
        userId,
      });
    }

    throw error;
  }

  const result = await MediaAsset.updateOne(
    {
      _id: mediaAsset._id,
      organization: organizationId,
      uploadedBy: userId,
      status: "pending",
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        status: "uploaded",
        etag: metadata.etag,
      },
    },
  );

  if (result.modifiedCount !== 1) {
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
  };
}

async function deleteOldMediaAsset(mediaAsset) {
  if (!mediaAsset) return;

  try {
    await deleteStoredObject({
      objectKey: mediaAsset.objectKey,
    });

    await MediaAsset.deleteOne({
      _id: mediaAsset._id,
      status: "deleted",
    });
  } catch (error) {
    console.error("Old image cleanup failed:", {
      mediaAssetId: String(mediaAsset._id),
      error: error.message,
    });
  }
}

export async function attachProductImage({
  organizationId,
  productId,
  mediaAssetId,
}) {
  const session = await mongoose.startSession();

  try {
    let attachedMediaAsset;
    let oldMediaAsset = null;

    await session.withTransaction(async () => {
      const product = await Product.findOne({
        _id: productId,
        organization: organizationId,
      }).session(session);

      if (!product) {
        throw createServiceError(
          404,
          "PRODUCT_NOT_FOUND",
          "Product not found in this organization.",
        );
      }

      const mediaAsset = await MediaAsset.findOne({
        _id: mediaAssetId,
        organization: organizationId,
        product: product._id,
        variant: null,
        purpose: "product_image",
        status: "uploaded",
      }).session(session);

      if (!mediaAsset) {
        throw createServiceError(
          404,
          "UPLOADED_PRODUCT_IMAGE_NOT_FOUND",
          "Valid uploaded product image was not found.",
        );
      }

      if (product.image) {
        oldMediaAsset = await MediaAsset.findOne({
          _id: product.image,
          organization: organizationId,
          status: "attached",
        }).session(session);
      }

      product.image = mediaAsset._id;
      await product.save({ session });

      const result = await MediaAsset.updateOne(
        {
          _id: mediaAsset._id,
          organization: organizationId,
          status: "uploaded",
        },
        {
          $set: {
            status: "attached",
            expiresAt: null,
          },
        },
        { session },
      );

      if (result.modifiedCount !== 1) {
        throw createServiceError(
          409,
          "MEDIA_ATTACHMENT_CONFLICT",
          "Product image could not be attached. Please try again.",
        );
      }

      if (oldMediaAsset) {
        await MediaAsset.updateOne(
          {
            _id: oldMediaAsset._id,
            status: "attached",
          },
          {
            $set: {
              status: "deleted",
            },
          },
          { session },
        );
      }

      attachedMediaAsset = mediaAsset._id;
    });

    if (oldMediaAsset) {
      await deleteOldMediaAsset(oldMediaAsset);
    }

    return {
      productId,
      mediaAssetId: attachedMediaAsset,
      status: "attached",
    };
  } finally {
    await session.endSession();
  }
}

export async function attachVariantImage({
  organizationId,
  productId,
  variantId,
  mediaAssetId,
}) {
  const session = await mongoose.startSession();

  try {
    let attachedMediaAsset;
    let oldMediaAsset = null;

    await session.withTransaction(async () => {
      const product = await Product.findOne({
        _id: productId,
        organization: organizationId,
      })
        .select("_id")
        .session(session);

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
      }).session(session);

      if (!variant) {
        throw createServiceError(
          404,
          "VARIANT_NOT_FOUND",
          "Product variant not found.",
        );
      }

      const mediaAsset = await MediaAsset.findOne({
        _id: mediaAssetId,
        organization: organizationId,
        product: product._id,
        variant: variant._id,
        purpose: "variant_image",
        status: "uploaded",
      }).session(session);

      if (!mediaAsset) {
        throw createServiceError(
          404,
          "UPLOADED_VARIANT_IMAGE_NOT_FOUND",
          "Valid uploaded variant image was not found.",
        );
      }

      if (variant.image) {
        oldMediaAsset = await MediaAsset.findOne({
          _id: variant.image,
          organization: organizationId,
          status: "attached",
        }).session(session);
      }

      variant.image = mediaAsset._id;
      await variant.save({ session });

      const result = await MediaAsset.updateOne(
        {
          _id: mediaAsset._id,
          organization: organizationId,
          status: "uploaded",
        },
        {
          $set: {
            status: "attached",
            expiresAt: null,
          },
        },
        { session },
      );

      if (result.modifiedCount !== 1) {
        throw createServiceError(
          409,
          "MEDIA_ATTACHMENT_CONFLICT",
          "Variant image could not be attached. Please try again.",
        );
      }

      if (oldMediaAsset) {
        await MediaAsset.updateOne(
          {
            _id: oldMediaAsset._id,
            status: "attached",
          },
          {
            $set: {
              status: "deleted",
            },
          },
          { session },
        );
      }

      attachedMediaAsset = mediaAsset._id;
    });

    if (oldMediaAsset) {
      await deleteOldMediaAsset(oldMediaAsset);
    }

    return {
      productId,
      variantId,
      mediaAssetId: attachedMediaAsset,
      status: "attached",
    };
  } finally {
    await session.endSession();
  }
}
