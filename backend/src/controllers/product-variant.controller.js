import {
  createProductVariant,
  getProductVariants,
  getProductVariantById,
  updateProductVariant,
  deactivateProductVariant,
} from "../services/product-variant.service.js";

import {
  addMediaImageUrl,
  addMediaImageUrls,
} from "../utils/media-image.util.js";

export async function createProductVariantController(req, res, next) {
  try {
    const variant = await createProductVariant({
      organizationId: req.organization.id,
      userId: req.auth.userId,
      variantData: {
        ...req.body,
        productId: req.params.productId,
      },
    });

    const variantWithImage = await addMediaImageUrl(
      variant,
      req.organization.id,
    );

    return res.status(201).json({
      success: true,
      message: "Product variant created successfully",
      data: {
        variant: variantWithImage,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getProductVariantsController(req, res, next) {
  try {
    const variants = await getProductVariants({
      organizationId: req.organization.id,
      productId: req.params.productId,
    });

    const variantsWithImages = await addMediaImageUrls(
      variants,
      req.organization.id,
    );

    return res.status(200).json({
      success: true,
      message: "Product variants retrieved successfully",
      data: {
        variants: variantsWithImages,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getProductVariantByIdController(req, res, next) {
  try {
    const variant = await getProductVariantById({
      organizationId: req.organization.id,
      productId: req.params.productId,
      variantId: req.params.variantId,
    });

    const variantWithImage = await addMediaImageUrl(
      variant,
      req.organization.id,
    );

    return res.status(200).json({
      success: true,
      message: "Product variant retrieved successfully",
      data: {
        variant: variantWithImage,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateProductVariantController(req, res, next) {
  try {
    const variant = await updateProductVariant({
      organizationId: req.organization.id,
      productId: req.params.productId,
      variantId: req.params.variantId,
      userId: req.auth.userId,
      variantData: req.body,
    });

    const variantWithImage = await addMediaImageUrl(
      variant,
      req.organization.id,
    );

    return res.status(200).json({
      success: true,
      message: "Product variant updated successfully",
      data: {
        variant: variantWithImage,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deactivateProductVariantController(req, res, next) {
  try {
    const variant = await deactivateProductVariant({
      organizationId: req.organization.id,
      productId: req.params.productId,
      variantId: req.params.variantId,
      userId: req.auth.userId,
    });

    const variantWithImage = await addMediaImageUrl(
      variant,
      req.organization.id,
    );

    return res.status(200).json({
      success: true,
      message: "Product variant deactivated successfully",
      data: {
        variant: variantWithImage,
      },
    });
  } catch (error) {
    return next(error);
  }
}
