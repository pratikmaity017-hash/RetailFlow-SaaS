import apiClient from "../../services/api/apiClient";
import { getAccessToken } from "../../services/api/tokenStorage";

function getHeaders() {
  const token = getAccessToken();

  if (!token) {
    throw new Error("Authentication required");
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

function getBasePath(organizationId) {
  if (!organizationId) {
    throw new Error("Organization ID is required");
  }

  return `/api/organizations/${encodeURIComponent(organizationId)}/notifications`;
}

export async function getNotifications(organizationId, params = {}) {
  const response = await apiClient.get(getBasePath(organizationId), {
    params,
    headers: getHeaders(),
  });

  return response.data?.data;
}

export async function getUnreadCount(organizationId) {
  const response = await apiClient.get(
    `${getBasePath(organizationId)}/unread-count`,
    { headers: getHeaders() },
  );

  return response.data?.data?.unreadCount ?? 0;
}

export async function markNotificationRead(organizationId, notificationId) {
  const response = await apiClient.patch(
    `${getBasePath(organizationId)}/${notificationId}/read`,
    {},
    { headers: getHeaders() },
  );

  return response.data?.data?.notification;
}

export async function markAllNotificationsRead(organizationId) {
  const response = await apiClient.patch(
    `${getBasePath(organizationId)}/read-all`,
    {},
    { headers: getHeaders() },
  );

  return response.data?.data;
}
