import { apiRequest } from "../../services/api/apiClient";

export async function getProducts(organizationId) {
  if (!organizationId) {
    throw new Error("Organization ID is required.");
  }

  return apiRequest(
    `/organizations/${encodeURIComponent(organizationId)}/products`,
    {
      method: "GET",
    },
  );
}
