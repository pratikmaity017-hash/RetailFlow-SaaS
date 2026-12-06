import { Router } from "express";

import { authenticate } from "../middlewares/authenticate.middleware.js";
import { requireEmailVerified } from "../middlewares/require-email-verified.middleware.js";

import {
  getInvitationNotificationsController,
  acceptInvitationFromNotificationController,
} from "../controllers/invitation-notification.controller.js";

const router = Router();

router.use(authenticate);
router.use(requireEmailVerified);

router.get("/", getInvitationNotificationsController);

router.post(
  "/:invitationId/accept",
  acceptInvitationFromNotificationController,
);

export default router;
