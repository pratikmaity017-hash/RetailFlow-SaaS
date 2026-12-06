import Membership from "../models/membership.model.js";
import Notification from "../models/notification.model.js";
import { emitToUser } from "../realtime/socket.js";

export async function createInvitationReceivedNotification({
  organizationId,
  recipientId,
  actorId,
  invitationId,
  organizationName,
  inviterName,
  role,
  expiresAt,
}) {
  let notification;

  try {
    notification = await Notification.create({
      organization: organizationId,
      recipient: recipientId,
      actor: actorId,
      type: "team.invitation_received",
      title: "You're invited to join a team",
      message: `${inviterName} invited you to join ${organizationName} as ${role}.`,
      resourceType: "organization_invitation",
      resourceId: invitationId,
      metadata: {
        organizationName,
        inviterName,
        role,
        expiresAt,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return null;
    }

    throw error;
  }

  emitToUser(recipientId.toString(), "notification:new", {
    id: notification._id.toString(),
    organizationId: organizationId.toString(),
    type: notification.type,
    title: notification.title,
    message: notification.message,
    resourceType: notification.resourceType,
    resourceId: notification.resourceId.toString(),
    metadata: notification.metadata,
    readAt: notification.readAt,
    createdAt: notification.createdAt,
  });

  return notification;
}

export async function notifyOrganizationMembers({
  organizationId,
  actorId,
  type,
  title,
  message,
  resourceType = null,
  resourceId = null,
  metadata = {},
}) {
  const memberFilter = {
    organization: organizationId,
    status: "active",
  };

  const members = await Membership.find(memberFilter).select("user");

  if (!members.length) return [];

  const documents = members.map((member) => ({
    organization: organizationId,
    recipient: member.user,
    actor: actorId,
    type,
    title,
    message,
    resourceType,
    resourceId,
    metadata,
  }));

  const notifications = await Notification.insertMany(documents);

  for (const notification of notifications) {
    emitToUser(notification.recipient.toString(), "notification:new", {
      id: notification._id.toString(),
      organizationId: notification.organization.toString(),
      type: notification.type,
      title: notification.title,
      message: notification.message,
      resourceType: notification.resourceType,
      resourceId: notification.resourceId?.toString() ?? null,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    });
  }

  return notifications;
}

export async function getUserNotifications({
  organizationId,
  userId,
  page = 1,
  limit = 20,
  unreadOnly = false,
}) {
  const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 20));

  const filter = {
    organization: organizationId,
    recipient: userId,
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
      organization: organizationId,
      recipient: userId,
      readAt: null,
    }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: {
      currentPage,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function markNotificationRead({
  organizationId,
  userId,
  notificationId,
}) {
  const notification = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      organization: organizationId,
      recipient: userId,
      readAt: null,
    },
    {
      $set: { readAt: new Date() },
    },
    { new: true },
  );

  if (notification) return notification;

  const existing = await Notification.findOne({
    _id: notificationId,
    organization: organizationId,
    recipient: userId,
  });

  if (!existing) {
    const error = new Error("Notification not found");
    error.statusCode = 404;
    error.code = "NOTIFICATION_NOT_FOUND";
    throw error;
  }

  return existing;
}

export async function markAllNotificationsRead({ organizationId, userId }) {
  const result = await Notification.updateMany(
    {
      organization: organizationId,
      recipient: userId,
      readAt: null,
    },
    {
      $set: { readAt: new Date() },
    },
  );

  return { modifiedCount: result.modifiedCount };
}

export async function getUnreadNotificationCount({ organizationId, userId }) {
  return Notification.countDocuments({
    organization: organizationId,
    recipient: userId,
    readAt: null,
  });
}
