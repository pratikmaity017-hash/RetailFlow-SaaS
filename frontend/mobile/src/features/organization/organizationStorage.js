import * as SecureStore from "expo-secure-store";

const SELECTED_ORGANIZATION_KEY = "retailflow_selected_organization_id";

export async function getSelectedOrganizationId() {
  return SecureStore.getItemAsync(SELECTED_ORGANIZATION_KEY);
}

export async function saveSelectedOrganizationId(organizationId) {
  if (!organizationId) {
    throw new Error("Organization ID is required.");
  }

  await SecureStore.setItemAsync(SELECTED_ORGANIZATION_KEY, organizationId);
}

export async function clearSelectedOrganizationId() {
  await SecureStore.deleteItemAsync(SELECTED_ORGANIZATION_KEY);
}
