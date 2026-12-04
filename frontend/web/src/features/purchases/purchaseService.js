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

function getPurchasesUrl(organizationId) {
  if (!organizationId) {
    throw new Error("Organization ID is required.");
  }

  return `/api/organizations/${encodeURIComponent(organizationId)}/purchases`;
}

export async function createPurchase(organizationId, purchaseData) {
  const response = await apiClient.post(
    getPurchasesUrl(organizationId),
    purchaseData,
    { headers: getAuthHeaders() },
  );

  return response.data;
}

export async function orderPurchase(organizationId, purchaseId) {
  const response = await apiClient.patch(
    `${getPurchasesUrl(organizationId)}/${encodeURIComponent(purchaseId)}/order`,
    {},
    { headers: getAuthHeaders() },
  );

  return response.data;
}

export async function receivePurchase(organizationId, purchaseId, items) {
  const response = await apiClient.patch(
    `${getPurchasesUrl(organizationId)}/${encodeURIComponent(purchaseId)}/receive`,
    { items },
    { headers: getAuthHeaders() },
  );

  return response.data;
}

export async function cancelPurchase(
  organizationId,
  purchaseId,
  cancellationReason,
) {
  const response = await apiClient.patch(
    `${getPurchasesUrl(organizationId)}/${encodeURIComponent(purchaseId)}/cancel`,
    { cancellationReason },
    { headers: getAuthHeaders() },
  );

  return response.data;
}

export async function getPurchases(organizationId, params = {}) {
  const response = await apiClient.get(getPurchasesUrl(organizationId), {
    headers: getAuthHeaders(),
    params,
  });

  return response.data;
}

export async function getPurchaseById(organizationId, purchaseId) {
  if (!purchaseId) {
    throw new Error("Purchase ID is required.");
  }

  const response = await apiClient.get(
    `${getPurchasesUrl(organizationId)}/${encodeURIComponent(purchaseId)}`,
    { headers: getAuthHeaders() },
  );

  return response.data;
}
