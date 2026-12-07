import { Router } from "express";

import { authenticate } from "../middlewares/authenticate.middleware.js";
import { requireEmailVerified } from "../middlewares/require-email-verified.middleware.js";
import {
  validate,
  validateParams,
} from "../middlewares/validate.middleware.js";
import { createRateLimiter } from "../middlewares/rate-limit.middleware.js";

import {
  deactivateAccountController,
  requestAccountDeletionController,
  deactivateOrganizationController,
  requestOrganizationDeletionController,
  recoverLifecycleResourceController,
} from "../controllers/lifecycle.controller.js";

import {
  lifecycleRecoverySchema,
  lifecycleReauthenticationSchema,
  lifecycleOrganizationParamsSchema,
} from "../validators/lifecycle.validator.js";

const router = Router();

const recoveryRateLimit = createRateLimiter({
  name: "lifecycle-recovery",
  limit: 5,
  windowMs: 15 * 60 * 1000,
});

const lifecycleActionRateLimit = createRateLimiter({
  name: "lifecycle-action",
  limit: 5,
  windowMs: 15 * 60 * 1000,
});

router.post(
  "/recover",
  recoveryRateLimit,
  validate(lifecycleRecoverySchema),
  recoverLifecycleResourceController,
);

router.post(
  "/account/deactivate",
  authenticate,
  requireEmailVerified,
  lifecycleActionRateLimit,
  validate(lifecycleReauthenticationSchema),
  deactivateAccountController,
);

router.post(
  "/account/deletion",
  authenticate,
  requireEmailVerified,
  lifecycleActionRateLimit,
  validate(lifecycleReauthenticationSchema),
  requestAccountDeletionController,
);

router.post(
  "/organizations/:organizationId/deactivate",
  authenticate,
  requireEmailVerified,
  lifecycleActionRateLimit,
  validateParams(lifecycleOrganizationParamsSchema),
  validate(lifecycleReauthenticationSchema),
  deactivateOrganizationController,
);

router.post(
  "/organizations/:organizationId/deletion",
  authenticate,
  requireEmailVerified,
  lifecycleActionRateLimit,
  validateParams(lifecycleOrganizationParamsSchema),
  validate(lifecycleReauthenticationSchema),
  requestOrganizationDeletionController,
);

export default router;
