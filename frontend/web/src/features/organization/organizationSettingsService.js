import apiClient from "../../services/api/apiClient";

import { getAccessToken } from "../../services/api/tokenStorage";

function getHeaders() {
  const token = getAccessToken();

  if (!token) {
    throw new Error("Authentication required. Please sign in again.");
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

function getUrl(organizationId, resource) {
  if (!organizationId) {
    throw new Error("Organization ID is required.");
  }

  return `/api/organizations/${encodeURIComponent(organizationId)}/${resource}`;
}

export async function getOrganizationProfile(organizationId) {
  const response = await apiClient.get(getUrl(organizationId, "profile"), {
    headers: getHeaders(),
  });

  return response.data?.data?.organization;
}

export async function updateOrganizationProfile(organizationId, payload) {
  const response = await apiClient.patch(
    getUrl(organizationId, "profile"),
    payload,
    { headers: getHeaders() },
  );

  return response.data?.data?.organization;
}

export async function getOrganizationSettings(organizationId) {
  const response = await apiClient.get(getUrl(organizationId, "settings"), {
    headers: getHeaders(),
  });

  return response.data?.data?.settings;
}

export async function updateOrganizationSettings(organizationId, payload) {
  const response = await apiClient.patch(
    getUrl(organizationId, "settings"),
    payload,
    { headers: getHeaders() },
  );

  return response.data?.data?.settings;
}
