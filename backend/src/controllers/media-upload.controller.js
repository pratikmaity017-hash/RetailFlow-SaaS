import {
  initializeProductImageUpload,
  initializeVariantImageUpload,
  verifyImageUpload,
  attachProductImage,
  attachVariantImage,
  initializeUserAvatarUpload,
  attachUserAvatar,
  removeUserAvatar,
} from "../services/media-upload.service.js";

export async function initializeProductImageUploadController(req, res, next) {
  try {
    const upload = await initializeProductImageUpload({
      organizationId: req.organization.id,
      productId: req.params.productId,
      userId: req.auth.userId,
      mimeType: req.body.mimeType,
      sizeBytes: req.body.sizeBytes,
    });

    return res.status(201).json({
      success: true,
      message: "Product image upload initialized successfully",
      data: { upload },
    });
  } catch (error) {
    return next(error);
  }
}

export async function initializeVariantImageUploadController(req, res, next) {
  try {
    const upload = await initializeVariantImageUpload({
      organizationId: req.organization.id,
      productId: req.params.productId,
      variantId: req.params.variantId,
      userId: req.auth.userId,
      mimeType: req.body.mimeType,
      sizeBytes: req.body.sizeBytes,
    });

    return res.status(201).json({
      success: true,
      message: "Variant image upload initialized successfully",
      data: { upload },
    });
  } catch (error) {
    return next(error);
  }
}

export async function verifyImageUploadController(req, res, next) {
  try {
    const result = await verifyImageUpload({
      organizationId: req.organization.id,
      mediaAssetId: req.params.mediaAssetId,
      userId: req.auth.userId,
    });

    return res.status(200).json({
      success: true,
      message: "Image upload verified successfully",
      data: { mediaAsset: result },
    });
  } catch (error) {
    return next(error);
  }
}

export async function attachProductImageController(req, res, next) {
  try {
    const result = await attachProductImage({
      organizationId: req.organization.id,
      productId: req.params.productId,
      mediaAssetId: req.params.mediaAssetId,
    });

    return res.status(200).json({
      success: true,
      message: "Product image attached successfully",
      data: { mediaAsset: result },
    });
  } catch (error) {
    return next(error);
  }
}

export async function attachVariantImageController(req, res, next) {
  try {
    const result = await attachVariantImage({
      organizationId: req.organization.id,
      productId: req.params.productId,
      variantId: req.params.variantId,
      mediaAssetId: req.params.mediaAssetId,
    });

    return res.status(200).json({
      success: true,
      message: "Variant image attached successfully",
      data: { mediaAsset: result },
    });
  } catch (error) {
    return next(error);
  }
}

export async function initializeUserAvatarUploadController(req, res, next) {
  try {
    const upload = await initializeUserAvatarUpload({
      organizationId: req.organization.id,
      userId: req.auth.userId,
      mimeType: req.body.mimeType,
      sizeBytes: req.body.sizeBytes,
    });

    return res.status(201).json({
      success: true,
      message: "Profile photo upload initialized successfully",
      data: { upload },
    });
  } catch (error) {
    return next(error);
  }
}

export async function attachUserAvatarController(req, res, next) {
  try {
    const result = await attachUserAvatar({
      organizationId: req.organization.id,
      userId: req.auth.userId,
      mediaAssetId: req.params.mediaAssetId,
    });

    return res.status(200).json({
      success: true,
      message: "Profile photo updated successfully",
      data: { avatar: result },
    });
  } catch (error) {
    return next(error);
  }
}

export async function removeUserAvatarController(req, res, next) {
  try {
    const result = await removeUserAvatar({
      userId: req.auth.userId,
    });

    return res.status(200).json({
      success: true,
      message: "Profile photo removed successfully",
      data: { avatar: result },
    });
  } catch (error) {
    return next(error);
  }
}
