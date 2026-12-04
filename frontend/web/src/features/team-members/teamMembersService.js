import apiClient from "../../services/api/apiClient";
import { getAccessToken } from "../../services/api/tokenStorage";

function getAuthHeaders() {
  const accessToken = getAccessToken();

  if (!accessToken) {
    throw new Error("Authentication required. Please sign in again.");
  }

  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

function getOrganizationUrl(organizationId) {
  if (!organizationId) {
    throw new Error("Organization ID is required.");
  }

  return `/api/organizations/${encodeURIComponent(organizationId)}`;
}

export async function getOrganizationMembers(organizationId) {
  const response = await apiClient.get(
    `${getOrganizationUrl(organizationId)}/members`,
    { headers: getAuthHeaders() },
  );

  return response.data;
}

export async function inviteOrganizationMember(
  organizationId,
  { email, role },
) {
  const response = await apiClient.post(
    `${getOrganizationUrl(organizationId)}/invitations`,
    { email, role },
    { headers: getAuthHeaders() },
  );

  return response.data;
}

export async function updateMemberRole(organizationId, membershipId, role) {
  const response = await apiClient.patch(
    `${getOrganizationUrl(organizationId)}/members/${encodeURIComponent(
      membershipId,
    )}/role`,
    { role },
    { headers: getAuthHeaders() },
  );

  return response.data;
}

export async function updateMemberStatus(organizationId, membershipId, status) {
  const response = await apiClient.patch(
    `${getOrganizationUrl(organizationId)}/members/${encodeURIComponent(
      membershipId,
    )}/status`,
    { status },
    { headers: getAuthHeaders() },
  );

  return response.data;
}
