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

function getSalesUrl(organizationId) {
  if (!organizationId) {
    throw new Error("Organization ID is required.");
  }

  return `/api/organizations/${encodeURIComponent(organizationId)}/sales`;
}

export async function getSales(organizationId, params = {}) {
  const response = await apiClient.get(getSalesUrl(organizationId), {
    headers: getAuthHeaders(),
    params,
  });

  return response.data;
}

export async function getSaleById(organizationId, saleId) {
  if (!saleId) {
    throw new Error("Sale ID is required.");
  }

  const response = await apiClient.get(
    `${getSalesUrl(organizationId)}/${encodeURIComponent(saleId)}`,
    { headers: getAuthHeaders() },
  );

  return response.data;
}

export async function createSale(organizationId, saleData) {
  const response = await apiClient.post(getSalesUrl(organizationId), saleData, {
    headers: getAuthHeaders(),
  });

  return response.data;
}

export async function cancelSale(organizationId, saleId, reason) {
  if (!saleId) {
    throw new Error("Sale ID is required.");
  }

  const response = await apiClient.patch(
    `${getSalesUrl(organizationId)}/${encodeURIComponent(saleId)}/cancel`,
    { reason },
    { headers: getAuthHeaders() },
  );

  return response.data;
}

export async function getSalePayments(organizationId, saleId) {
  const response = await apiClient.get(
    `${getSalesUrl(organizationId)}/${encodeURIComponent(saleId)}/payments`,
    { headers: getAuthHeaders() },
  );

  return response.data;
}

export async function createSalePayment(organizationId, saleId, paymentData) {
  const response = await apiClient.post(
    `${getSalesUrl(organizationId)}/${encodeURIComponent(saleId)}/payments`,
    paymentData,
    { headers: getAuthHeaders() },
  );

  return response.data;
}
