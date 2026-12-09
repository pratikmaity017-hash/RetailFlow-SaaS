export const dashboardCache = {
  organizations: null,
  selectedOrganizationId: "",
  organizationContexts: new Map(),
  productsByOrganization: new Map(),
};

export function clearDashboardCache() {
  dashboardCache.organizations = null;
  dashboardCache.selectedOrganizationId = "";
  dashboardCache.organizationContexts.clear();
  dashboardCache.productsByOrganization.clear();
}
