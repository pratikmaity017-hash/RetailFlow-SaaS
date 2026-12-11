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
router.post(
  "/:productId/media/upload",
  ...imageUploadAccess,
  validate(initializeImageUploadSchema),
  initializeProductImageUploadController,
);

// Initialize Product Variant image upload.
router.post(
  "/:productId/variants/:variantId/media/upload",
  ...imageUploadAccess,
  validate(initializeImageUploadSchema),
  initializeVariantImageUploadController,
);

// Verify uploaded Product or Variant image.
router.post(
  "/media/:mediaAssetId/verify",
  ...imageUploadAccess,
  verifyImageUploadController,
);

// Attach uploaded image to Product.
router.post(
  "/:productId/media/:mediaAssetId/attach",
  ...imageUploadAccess,
  attachProductImageController,
);

// Attach uploaded image to Product Variant.
router.post(
  "/:productId/variants/:variantId/media/:mediaAssetId/attach",
  ...imageUploadAccess,
  attachVariantImageController,
);

export default router;
