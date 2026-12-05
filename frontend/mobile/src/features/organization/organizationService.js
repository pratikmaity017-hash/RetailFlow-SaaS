import { apiRequest } from "../../services/api/apiClient";

export async function getUserOrganizations() {
  return apiRequest("/organizations", {
    method: "GET",
  });
}

export async function getOrganizationContext(organizationId) {
  if (!organizationId) {
    throw new Error("Organization ID is required.");
  }

  return apiRequest(
    `/organizations/${encodeURIComponent(organizationId)}/context`,
    {
      method: "GET",
    },
  );
}
