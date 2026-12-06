import Notification from "../models/notification.model.js";
import OrganizationInvitation from "../models/organization-invitation.model.js";

import { acceptOrganizationInvitationById } from "./organization-invitation-acceptance.service.js";

export async function getInvitationNotifications({
  userId,
  page = 1,
  limit = 20,
  unreadOnly = false,
}) {
  const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 20));

  const filter = {
    recipient: userId,
    type: "team.invitation_received",
    resourceType: "organization_invitation",
  };

  if (unreadOnly) {
    filter.readAt = null;
  }

  const skip = (currentPage - 1) * pageSize;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(pageSize)
      .lean(),

    Notification.countDocuments(filter),

    Notification.countDocuments({
      recipient: userId,
      type: "team.invitation_received",
      resourceType: "organization_invitation",
      readAt: null,
    }),
  ]);

  const invitationIds = notifications
    .map((notification) => notification.resourceId)
    .filter(Boolean);

  const invitations = await OrganizationInvitation.find({
    _id: { $in: invitationIds },
  })
    .select("_id status expiresAt")
    .lean();

  const invitationMap = new Map(
    invitations.map((invitation) => [invitation._id.toString(), invitation]),
  );

  const now = new Date();

  const items = notifications.map((notification) => {
    const invitation = notification.resourceId
      ? invitationMap.get(notification.resourceId.toString())
      : null;

    const invitationStatus = !invitation
      ? "unavailable"
      : invitation.status === "pending" && invitation.expiresAt <= now
        ? "expired"
        : invitation.status;

    return {
      ...notification,
      invitationStatus,
      canAccept: invitationStatus === "pending",
    };
  });

  return {
    notifications: items,
    unreadCount,
    pagination: {
      currentPage,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function acceptInvitationFromNotification({
  userId,
  invitationId,
}) {
  const notification = await Notification.findOne({
    recipient: userId,
    resourceId: invitationId,
    type: "team.invitation_received",
    resourceType: "organization_invitation",
  });

  if (!notification) {
    const error = new Error("Invitation notification not found");
    error.statusCode = 404;
    error.code = "INVITATION_NOTIFICATION_NOT_FOUND";
    throw error;
  }

  const result = await acceptOrganizationInvitationById({
    userId,
    invitationId,
  });

  if (!notification.readAt) {
    try {
      notification.readAt = new Date();
      await notification.save();
    } catch (error) {
      console.error(
        "Invitation notification read update failed:",
        error.message,
      );
    }
  }

  return result;
}
