import { apiRequest } from "../../services/api/apiClient";

function getProductPath(organizationId, productId = "") {
  if (!organizationId) {
    throw new Error("Organization ID is required.");
  }

  const base = `/organizations/${encodeURIComponent(organizationId)}/products`;

  return productId ? `${base}/${encodeURIComponent(productId)}` : base;
}

function getVariantPath(organizationId, productId, variantId = "") {
  if (!productId) {
    throw new Error("Product ID is required.");
  }

  const base = `${getProductPath(organizationId, productId)}/variants`;

  return variantId ? `${base}/${encodeURIComponent(variantId)}` : base;
}

export async function getProducts(organizationId) {
  return apiRequest(getProductPath(organizationId), {
    method: "GET",
  });
}

export async function createProduct(organizationId, productData) {
  return apiRequest(getProductPath(organizationId), {
    method: "POST",
    body: JSON.stringify(productData),
  });
}

export async function updateProduct(organizationId, productId, productData) {
  return apiRequest(getProductPath(organizationId, productId), {
    method: "PUT",
    body: JSON.stringify(productData),
  });
}

export async function deactivateProduct(organizationId, productId) {
  return apiRequest(getProductPath(organizationId, productId), {
    method: "DELETE",
  });
}

export async function getProductVariants(organizationId, productId) {
  return apiRequest(getVariantPath(organizationId, productId), {
    method: "GET",
  });
}

export async function createProductVariant(
  organizationId,
  productId,
  variantData,
) {
  return apiRequest(getVariantPath(organizationId, productId), {
    method: "POST",
    body: JSON.stringify(variantData),
  });
}

export async function updateProductVariant(
  organizationId,
  productId,
  variantId,
  variantData,
) {
  return apiRequest(getVariantPath(organizationId, productId, variantId), {
    method: "PUT",
    body: JSON.stringify(variantData),
  });
}

export async function deactivateProductVariant(
  organizationId,
  productId,
  variantId,
) {
  return apiRequest(
    `${getVariantPath(organizationId, productId, variantId)}/deactivate`,
    {
      method: "PATCH",
    },
  );
}
