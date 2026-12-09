import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deactivateProduct,
} from "../services/product.service.js";

import {
  addMediaImageUrl,
  addMediaImageUrls,
} from "../utils/media-image.util.js";

export async function createProductController(req, res, next) {
  try {
    const product = await createProduct({
      organizationId: req.organization.id,
      userId: req.auth.userId,
      productData: req.body,
    });

    const productWithImage = await addMediaImageUrl(
      product,
      req.organization.id,
    );

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: {
        product: productWithImage,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getProductsController(req, res, next) {
  try {
    const products = await getProducts({
      organizationId: req.organization.id,
      role: req.membership.role,
    });

    const productsWithImages = await addMediaImageUrls(
      products,
      req.organization.id,
    );

    return res.status(200).json({
      success: true,
      message: "Products retrieved successfully",
      data: {
        products: productsWithImages,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getProductByIdController(req, res, next) {
  try {
    const product = await getProductById({
      organizationId: req.organization.id,
      productId: req.params.productId,
    });

    const productWithImage = await addMediaImageUrl(
      product,
      req.organization.id,
    );

    return res.status(200).json({
      success: true,
      message: "Product retrieved successfully",
      data: {
        product: productWithImage,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateProductController(req, res, next) {
  try {
    const product = await updateProduct({
      organizationId: req.organization.id,
      productId: req.params.productId,
      userId: req.auth.userId,
      productData: req.body,
    });

    const productWithImage = await addMediaImageUrl(
      product,
      req.organization.id,
    );

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: {
        product: productWithImage,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deactivateProductController(req, res, next) {
  try {
    const product = await deactivateProduct({
      organizationId: req.organization.id,
      productId: req.params.productId,
      userId: req.auth.userId,
    });

    const productWithImage = await addMediaImageUrl(
      product,
      req.organization.id,
    );

    return res.status(200).json({
      success: true,
      message: "Product deactivated successfully",
      data: {
        product: productWithImage,
      },
    });
  } catch (error) {
    return next(error);
  }
}
