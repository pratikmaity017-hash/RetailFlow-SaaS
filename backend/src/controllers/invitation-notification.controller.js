import mongoose from "mongoose";

import {
  getInvitationNotifications,
  acceptInvitationFromNotification,
} from "../services/invitation-notification.service.js";

export async function getInvitationNotificationsController(req, res, next) {
  try {
    const result = await getInvitationNotifications({
      userId: req.auth.userId,
      page: req.query.page,
      limit: req.query.limit,
      unreadOnly: req.query.unreadOnly === "true",
    });

    return res.status(200).json({
      success: true,
      message: "Invitation notifications retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function acceptInvitationFromNotificationController(
  req,
  res,
  next,
) {
  try {
    const { invitationId } = req.params;

    if (!mongoose.isValidObjectId(invitationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invitation ID",
      });
    }

    const result = await acceptInvitationFromNotification({
      userId: req.auth.userId,
      invitationId,
    });

    return res.status(200).json({
      success: true,
      message: "Organization invitation accepted successfully",
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}
