import mongoose from "mongoose";
import {
  getUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getUnreadNotificationCount,
} from "../services/notification.service.js";

export async function getNotificationsController(req, res, next) {
  try {
    const result = await getUserNotifications({
      organizationId: req.organization.id,
      userId: req.auth.userId,
      page: req.query.page,
      limit: req.query.limit,
      unreadOnly: req.query.unreadOnly === "true",
    });

    return res.status(200).json({
      success: true,
      message: "Notifications retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getUnreadCountController(req, res, next) {
  try {
    const unreadCount = await getUnreadNotificationCount({
      organizationId: req.organization.id,
      userId: req.auth.userId,
    });

    return res.status(200).json({
      success: true,
      data: { unreadCount },
    });
  } catch (error) {
    return next(error);
  }
}

export async function markNotificationReadController(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.notificationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID",
      });
    }

    const notification = await markNotificationRead({
      organizationId: req.organization.id,
      userId: req.auth.userId,
      notificationId: req.params.notificationId,
    });

    return res.status(200).json({
      success: true,
      message: "Notification marked as read",
      data: { notification },
    });
  } catch (error) {
    return next(error);
  }
}

export async function markAllNotificationsReadController(req, res, next) {
  try {
    const result = await markAllNotificationsRead({
      organizationId: req.organization.id,
      userId: req.auth.userId,
    });

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}
