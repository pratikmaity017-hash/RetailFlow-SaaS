import { Router } from "express";

import { authenticate } from "../middlewares/authenticate.middleware.js";
import { requireEmailVerified } from "../middlewares/require-email-verified.middleware.js";
import { requireOrganization } from "../middlewares/organization.middleware.js";
import { requireFeature } from "../middlewares/feature-entitlement.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
import {
  validate,
  validateParams,
} from "../middlewares/validate.middleware.js";

import {
  initializeImageUploadSchema,
  mediaAssetIdParamSchema,
} from "../validators/media-upload.validator.js";

import {
  initializeProductImageUploadController,
  initializeVariantImageUploadController,
  verifyImageUploadController,
  attachProductImageController,
  attachVariantImageController,
} from "../controllers/media-upload.controller.js";

const router = Router({ mergeParams: true });

const imageUploadAccess = [
  authenticate,
  requireEmailVerified,
  requireOrganization,
  requireFeature("product_management"),
  authorize("owner", "manager"),
];

// Initialize Product primary image upload.
// Product upload
router.post(
  "/:productId/media/upload",
  ...imageUploadAccess,
  validateParams(mediaAssetIdParamSchema, "productId"),
  validate(initializeImageUploadSchema),
  initializeProductImageUploadController,
);

// Variant upload
router.post(
  "/:productId/variants/:variantId/media/upload",
  ...imageUploadAccess,
  validateParams(mediaAssetIdParamSchema, "productId"),
  validateParams(mediaAssetIdParamSchema, "variantId"),
  validate(initializeImageUploadSchema),
  initializeVariantImageUploadController,
);

// Verify image
router.post(
  "/media/:mediaAssetId/verify",
  ...imageUploadAccess,
  validateParams(mediaAssetIdParamSchema, "mediaAssetId"),
  verifyImageUploadController,
);

// Attach Product image
router.post(
  "/:productId/media/:mediaAssetId/attach",
  ...imageUploadAccess,
  validateParams(mediaAssetIdParamSchema, "productId"),
  validateParams(mediaAssetIdParamSchema, "mediaAssetId"),
  attachProductImageController,
);

// Attach Variant image
router.post(
  "/:productId/variants/:variantId/media/:mediaAssetId/attach",
  ...imageUploadAccess,
  validateParams(mediaAssetIdParamSchema, "productId"),
  validateParams(mediaAssetIdParamSchema, "variantId"),
  validateParams(mediaAssetIdParamSchema, "mediaAssetId"),
  attachVariantImageController,
);

export default router;
