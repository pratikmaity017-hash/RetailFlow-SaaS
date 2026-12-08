import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";

import AppScreen from "../../../components/layout/AppScreen";
import AppCard from "../../../components/ui/AppCard";
import AppButton from "../../../components/ui/AppButton";

import { useAuth } from "../../../context/AuthContext";
import { useAppTheme } from "../../../theme/ThemeProvider";

import {
  getUserOrganizations,
  getOrganizationContext,
} from "../../organization/organizationService";

import {
  getSelectedOrganizationId,
  saveSelectedOrganizationId,
  clearSelectedOrganizationId,
} from "../../organization/organizationStorage";

import { getProducts } from "../../products/productService";

import theme from "../../../theme";

// Keeps dashboard data while navigating between screens.
const dashboardCache = {
  organizations: null,
  selectedOrganizationId: "",
  organizationContexts: new Map(),
  productsByOrganization: new Map(),
};

const getProductId = (product) => product?._id || product?.id;

const getProductName = (product) =>
  product?.name || product?.title || "Unnamed Product";

const getRoleLabel = (role = "") =>
  role.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function DashboardScreen() {
  const router = useRouter();
  const { logout } = useAuth();
  const { colors, isDark } = useAppTheme();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [organizations, setOrganizations] = useState([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");

  const [organizationContext, setOrganizationContext] = useState(null);
  const [products, setProducts] = useState([]);

  const [isOrganizationsLoading, setIsOrganizationsLoading] = useState(true);
  const [isProductsLoading, setIsProductsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [organizationError, setOrganizationError] = useState("");
  const [contextError, setContextError] = useState("");
  const [productsError, setProductsError] = useState("");

  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  // Load organizations and restore the previously selected organization.
  useEffect(() => {
    let isMounted = true;

    if (dashboardCache.organizations !== null && loadAttempt === 0) {
      setOrganizations(dashboardCache.organizations);
      setSelectedOrganizationId(dashboardCache.selectedOrganizationId);
      setOrganizationError("");
      setIsOrganizationsLoading(false);
      return;
    }

    async function loadOrganizations() {
      try {
        setOrganizationError("");

        const [response, savedOrganizationId] = await Promise.all([
          getUserOrganizations(),
          getSelectedOrganizationId(),
        ]);

        const availableOrganizations = response?.data?.organizations || [];

        if (!isMounted) return;

        setOrganizations(availableOrganizations);
        dashboardCache.organizations = availableOrganizations;

        const savedOrganizationExists = availableOrganizations.some(
          (item) => item.organization.id === savedOrganizationId,
        );

        let nextOrganizationId = "";

        if (savedOrganizationExists) {
          nextOrganizationId = savedOrganizationId;
        } else if (availableOrganizations.length === 1) {
          nextOrganizationId = availableOrganizations[0].organization.id;
        }

        setSelectedOrganizationId(nextOrganizationId);
        dashboardCache.selectedOrganizationId = nextOrganizationId;

        if (nextOrganizationId) {
          await saveSelectedOrganizationId(nextOrganizationId);
        } else {
          await clearSelectedOrganizationId();
        }
      } catch (error) {
        if (isMounted) {
          setOrganizationError(
            error.message || "Unable to load organizations.",
          );
        }
      } finally {
        if (isMounted) {
          setIsOrganizationsLoading(false);
        }
      }
    }

    loadOrganizations();

    return () => {
      isMounted = false;
    };
  }, [loadAttempt]);

  // Load organization access context.
  useEffect(() => {
    if (!selectedOrganizationId) {
      setOrganizationContext(null);
      return;
    }

    let isMounted = true;

    if (dashboardCache.organizationContexts.has(selectedOrganizationId)) {
      setOrganizationContext(
        dashboardCache.organizationContexts.get(selectedOrganizationId),
      );
      setContextError("");
      return;
    }

    async function loadOrganizationContext() {
      try {
        setContextError("");
        setOrganizationContext(null);

        const response = await getOrganizationContext(selectedOrganizationId);

        const context = response?.data || null;

        if (isMounted) {
          dashboardCache.organizationContexts.set(
            selectedOrganizationId,
            context,
          );
          setOrganizationContext(context);
        }
      } catch (error) {
        if (isMounted) {
          setOrganizationContext(null);
          setContextError(
            error.message || "Unable to load organization details.",
          );
        }
      }
    }

    loadOrganizationContext();

    return () => {
      isMounted = false;
    };
  }, [selectedOrganizationId]);

  // Load real products for the selected organization.
  const loadProducts = useCallback(
    async (organizationId, isRefresh = false) => {
      if (!organizationId) {
        setProducts([]);
        setIsProductsLoading(false);

        if (isRefresh) {
          setRefreshing(false);
        }

        return;
      }

      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setIsProductsLoading(true);
        }

        setProductsError("");

        const response = await getProducts(organizationId);
        const productList = response?.data?.products || [];

        dashboardCache.productsByOrganization.set(organizationId, productList);

        setProducts(productList);
        setProductsError("");
      } catch (error) {
        setProductsError(error.message || "Unable to load products.");
      } finally {
        setIsProductsLoading(false);

        // A normal product load must not stop dashboard pull-to-refresh.
        if (isRefresh) {
          setRefreshing(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (!selectedOrganizationId) {
      setProducts([]);
      setProductsError("");
      setIsProductsLoading(false);
      return;
    }

    const cachedProducts = dashboardCache.productsByOrganization.get(
      selectedOrganizationId,
    );

    if (cachedProducts !== undefined) {
      setProducts(cachedProducts);
      setProductsError("");
      setIsProductsLoading(false);
      return;
    }

    setProducts([]);
    setProductsError("");

    loadProducts(selectedOrganizationId);
  }, [selectedOrganizationId, loadProducts]);

  // Premium dashboard refresh.
  const handleRefresh = useCallback(async () => {
    if (refreshing) return;

    setRefreshing(true);

    try {
      setOrganizationError("");

      // Fetch the latest organization list.
      const organizationResponse = await getUserOrganizations();

      const availableOrganizations =
        organizationResponse?.data?.organizations || [];

      const selectedStillExists = availableOrganizations.some(
        (item) => item.organization.id === selectedOrganizationId,
      );

      const nextOrganizationId = selectedStillExists
        ? selectedOrganizationId
        : availableOrganizations.length === 1
          ? availableOrganizations[0].organization.id
          : "";

      setOrganizations(availableOrganizations);

      dashboardCache.organizations = availableOrganizations;
      dashboardCache.selectedOrganizationId = nextOrganizationId;

      setSelectedOrganizationId(nextOrganizationId);

      if (nextOrganizationId) {
        await saveSelectedOrganizationId(nextOrganizationId);
      } else {
        await clearSelectedOrganizationId();

        setOrganizationContext(null);
        setProducts([]);

        setContextError("");
        setProductsError("");
        setOrganizationError("");

        return;
      }

      // Refresh organization context and products together.
      const [contextResult, productsResult] = await Promise.allSettled([
        getOrganizationContext(nextOrganizationId),
        getProducts(nextOrganizationId),
      ]);

      if (contextResult.status === "fulfilled") {
        const context = contextResult.value?.data || null;

        dashboardCache.organizationContexts.set(nextOrganizationId, context);

        setOrganizationContext(context);
        setContextError("");
      } else {
        setContextError(
          contextResult.reason?.message ||
            "Unable to refresh organization details.",
        );
      }

      if (productsResult.status === "fulfilled") {
        const productList = productsResult.value?.data?.products || [];

        dashboardCache.productsByOrganization.set(
          nextOrganizationId,
          productList,
        );

        setProducts(productList);
        setProductsError("");
      } else {
        setProductsError(
          productsResult.reason?.message || "Unable to refresh products.",
        );
      }

      setOrganizationError("");
    } catch (error) {
      setOrganizationError(error.message || "Unable to refresh dashboard.");
    } finally {
      setRefreshing(false);
    }
  }, [selectedOrganizationId, refreshing]);

  const handleOrganizationSelect = async (organizationId) => {
    if (organizationId === selectedOrganizationId) return;

    setSelectedOrganizationId(organizationId);

    dashboardCache.selectedOrganizationId = organizationId;

    setOrganizationContext(null);
    setProducts([]);

    setContextError("");
    setProductsError("");

    try {
      await saveSelectedOrganizationId(organizationId);
    } catch (error) {
      console.warn("Unable to save selected organization:", error.message);
    }
  };

  const handleRetryOrganizations = () => {
    setOrganizationError("");
    setIsOrganizationsLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            setLoggingOut(true);
            await logout();
          } finally {
            setLoggingOut(false);
          }
        },
      },
    ]);
  };

  const selectedOrganization = organizations.find(
    (item) => item.organization.id === selectedOrganizationId,
  );

  const userRole = organizationContext?.membership?.role;

  const isContextReady =
    organizationContext?.organization?.id === selectedOrganizationId;

  const activeProducts = products.filter(
    (product) => product.status === "active",
  );

  const inactiveProducts = products.filter(
    (product) => product.status === "inactive",
  );

  const isSalesStaff = userRole === "sales_staff";
  const displayedProducts = products.slice(0, 4);

  const organizationName =
    organizationContext?.organization?.name ||
    selectedOrganization?.organization?.name ||
    "Your Business";

  return (
    <AppScreen padding={0}>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {/* Premium Welcome Header */}
        <View style={styles.hero}>
          <View style={styles.heroGlow} />

          <View style={styles.heroTop}>
            <View style={styles.brandRow}>
              <View style={styles.brandIcon}>
                <Text style={styles.brandIconText}>R</Text>
              </View>

              <View>
                <Text style={styles.brandName}>RETAILFLOW</Text>
                <Text style={styles.brandCaption}>BUSINESS MANAGEMENT</Text>
              </View>
            </View>

            <Pressable
              style={styles.refreshButton}
              onPress={handleRefresh}
              disabled={refreshing}
              accessibilityRole="button"
              accessibilityLabel="Refresh dashboard"
            >
              {refreshing ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.refreshButtonText}>↻</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.logoutButton}
              onPress={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? (
                <ActivityIndicator color={colors.onPrimary || "#FFFFFF"} />
              ) : (
                <Text style={styles.logoutButtonText}>↗</Text>
              )}
            </Pressable>
          </View>

          <Text style={styles.welcomeLabel}>WELCOME BACK</Text>
          <Text style={styles.heroTitle}>Your business,</Text>
          <Text style={styles.heroTitleAccent}>in focus.</Text>

          <View style={styles.heroDivider} />

          <View style={styles.heroBottom}>
            <View style={styles.heroOrganization}>
              <Text style={styles.heroOrganizationLabel}>
                CURRENT ORGANIZATION
              </Text>

              <Text style={styles.heroOrganizationName} numberOfLines={1}>
                {organizationName}
              </Text>
            </View>

            <View style={styles.onlineIndicator}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>Connected</Text>
            </View>
          </View>
        </View>

        {/* Organization Section */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionEyebrow}>WORKSPACE</Text>
            <Text style={styles.sectionTitle}>Your Organization</Text>
          </View>

          <View style={styles.sectionIcon}>
            <Text style={styles.sectionIconText}>⌂</Text>
          </View>
        </View>

        {isOrganizationsLoading ? (
          <AppCard style={styles.stateCard}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.mutedText}>Loading your organizations...</Text>
          </AppCard>
        ) : organizationError ? (
          <AppCard style={styles.stateCard}>
            <Text style={styles.errorText}>{organizationError}</Text>
            <AppButton title="Try Again" onPress={handleRetryOrganizations} />
          </AppCard>
        ) : organizations.length === 0 ? (
          <AppCard style={styles.stateCard}>
            <Text style={styles.emptyIcon}>⌂</Text>
            <Text style={styles.cardTitle}>No organization found</Text>
            <Text style={styles.mutedText}>
              No active organization is available for your account.
            </Text>
          </AppCard>
        ) : (
          <View style={styles.organizationSection}>
            {organizations.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.organizationScroll}
              >
                {organizations.map((item) => {
                  const isSelected =
                    item.organization.id === selectedOrganizationId;

                  return (
                    <Pressable
                      key={item.organization.id}
                      onPress={() =>
                        handleOrganizationSelect(item.organization.id)
                      }
                      style={[
                        styles.organizationChip,
                        isSelected && styles.organizationChipSelected,
                      ]}
                    >
                      <View
                        style={[
                          styles.organizationChipDot,
                          isSelected && styles.organizationChipDotSelected,
                        ]}
                      />

                      <View style={styles.organizationChipContent}>
                        <Text
                          style={[
                            styles.organizationChipName,
                            isSelected && styles.organizationChipNameSelected,
                          ]}
                          numberOfLines={1}
                        >
                          {item.organization.name}
                        </Text>

                        <Text
                          style={[
                            styles.organizationChipRole,
                            isSelected && styles.organizationChipRoleSelected,
                          ]}
                        >
                          {getRoleLabel(item.role)}
                        </Text>
                      </View>

                      {isSelected && (
                        <Text style={styles.selectedCheck}>✓</Text>
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <AppCard style={styles.organizationCard}>
                <View style={styles.organizationAvatar}>
                  <Text style={styles.organizationAvatarText}>
                    {organizationName.charAt(0).toUpperCase()}
                  </Text>
                </View>

                <View style={styles.organizationDetails}>
                  <Text style={styles.organizationCardName}>
                    {organizationName}
                  </Text>

                  <Text style={styles.organizationCardRole}>
                    {getRoleLabel(organizations[0]?.role)}
                  </Text>
                </View>

                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedBadgeText}>✓</Text>
                </View>
              </AppCard>
            )}

            <AppCard style={styles.accessCard}>
              <View style={styles.accessIcon}>
                <Text style={styles.accessIconText}>
                  {isContextReady ? "✓" : "◈"}
                </Text>
              </View>

              <View style={styles.accessDetails}>
                <Text style={styles.accessTitle}>
                  {isContextReady
                    ? "Organization verified"
                    : "Verifying access"}
                </Text>

                <Text style={styles.accessSubtitle}>
                  {isContextReady
                    ? `Your role: ${getRoleLabel(userRole)}`
                    : contextError || "Checking your organization access..."}
                </Text>
              </View>

              {!isContextReady && !contextError && (
                <ActivityIndicator color={colors.primary} />
              )}
            </AppCard>
          </View>
        )}

        {/* Business Overview */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionEyebrow}>AT A GLANCE</Text>
            <Text style={styles.sectionTitle}>Business Overview</Text>
          </View>

          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE DATA</Text>
          </View>
        </View>

        {!selectedOrganizationId ? (
          <AppCard style={styles.stateCard}>
            <Text style={styles.mutedText}>
              Select an organization to view your business overview.
            </Text>
          </AppCard>
        ) : isProductsLoading && products.length === 0 ? (
          <AppCard style={styles.stateCard}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.mutedText}>Loading business overview...</Text>
          </AppCard>
        ) : productsError ? (
          <AppCard style={styles.stateCard}>
            <Text style={styles.errorText}>{productsError}</Text>
            <AppButton
              title="Retry"
              variant="outline"
              onPress={() => loadProducts(selectedOrganizationId)}
            />
          </AppCard>
        ) : (
          <View style={styles.statsGrid}>
            <View style={styles.statMain}>
              <View style={styles.statTop}>
                <Text style={styles.statLabel}>TOTAL PRODUCTS</Text>

                <View style={styles.statIconPrimary}>
                  <Text style={styles.statIconText}>▦</Text>
                </View>
              </View>

              <Text style={styles.statMainValue}>
                {isProductsLoading ? "—" : products.length}
              </Text>

              <Text style={styles.statFootnote}>Products in your catalog</Text>
            </View>

            <View style={styles.statSmallRow}>
              <View style={styles.statSmall}>
                <View style={styles.statSmallHeader}>
                  <View style={styles.activeIndicator} />
                  <Text style={styles.statSmallLabel}>ACTIVE</Text>
                </View>

                <Text style={styles.statSmallValue}>
                  {isProductsLoading ? "—" : activeProducts.length}
                </Text>

                <Text style={styles.statSmallFootnote}>Available products</Text>
              </View>

              {!isSalesStaff && (
                <View style={styles.statSmall}>
                  <View style={styles.statSmallHeader}>
                    <View style={styles.inactiveIndicator} />
                    <Text style={styles.statSmallLabel}>INACTIVE</Text>
                  </View>

                  <Text style={styles.statSmallValue}>
                    {isProductsLoading ? "—" : inactiveProducts.length}
                  </Text>

                  <Text style={styles.statSmallFootnote}>
                    Disabled products
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Products Preview */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionEyebrow}>YOUR CATALOG</Text>
            <Text style={styles.sectionTitle}>Products</Text>
          </View>

          <Pressable
            onPress={() => router.push("/products")}
            style={styles.viewAllButton}
          >
            <Text style={styles.viewAllText}>View All</Text>
            <Text style={styles.viewAllArrow}>→</Text>
          </Pressable>
        </View>

        {!selectedOrganizationId ? (
          <AppCard style={styles.stateCard}>
            <Text style={styles.mutedText}>
              Select an organization to view products.
            </Text>
          </AppCard>
        ) : isProductsLoading && products.length === 0 ? (
          <AppCard style={styles.stateCard}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.mutedText}>Loading products...</Text>
          </AppCard>
        ) : productsError ? (
          <AppCard style={styles.stateCard}>
            <Text style={styles.errorText}>{productsError}</Text>
          </AppCard>
        ) : products.length === 0 ? (
          <AppCard style={styles.emptyProductsCard}>
            <View style={styles.emptyProductsIcon}>
              <Text style={styles.emptyIcon}>▦</Text>
            </View>

            <Text style={styles.cardTitle}>Your catalog is empty</Text>

            <Text style={styles.mutedText}>
              Your products will appear here once they are added.
            </Text>
          </AppCard>
        ) : (
          <View style={styles.productList}>
            {displayedProducts.map((product, index) => {
              const productId = getProductId(product);
              const isActive = product.status === "active";
              const productName = getProductName(product);

              return (
                <Pressable
                  key={productId || `${productName}-${index}`}
                  onPress={() => {
                    if (productId) {
                      router.push(`/products/${productId}`);
                    }
                  }}
                  style={({ pressed }) => [
                    styles.productPressable,
                    pressed && styles.productPressed,
                  ]}
                  disabled={!productId}
                >
                  <View style={styles.productCard}>
                    <View style={styles.productIcon}>
                      <Text style={styles.productIconText}>
                        {productName.charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.productDetails}>
                      <Text style={styles.productName} numberOfLines={1}>
                        {productName}
                      </Text>

                      <Text style={styles.productMeta} numberOfLines={1}>
                        {[product.brand, product.category]
                          .filter(Boolean)
                          .join(" • ") || "Product"}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.productStatus,
                        isActive
                          ? styles.productStatusActive
                          : styles.productStatusInactive,
                      ]}
                    >
                      <View
                        style={[
                          styles.productStatusDot,
                          isActive
                            ? styles.productStatusDotActive
                            : styles.productStatusDotInactive,
                        ]}
                      />

                      <Text
                        style={[
                          styles.productStatusText,
                          isActive
                            ? styles.productStatusTextActive
                            : styles.productStatusTextInactive,
                        ]}
                      >
                        {isActive ? "Active" : "Inactive"}
                      </Text>
                    </View>

                    <Text style={styles.productArrow}>›</Text>
                  </View>
                </Pressable>
              );
            })}

            {products.length > 4 && (
              <Pressable
                onPress={() => router.push("/products")}
                style={styles.moreProductsButton}
              >
                <Text style={styles.moreProductsText}>
                  + {products.length - 4} more products
                </Text>

                <Text style={styles.moreProductsArrow}>→</Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Bottom Footer */}
        <View style={styles.footer}>
          <View style={styles.footerLine} />
          <Text style={styles.footerBrand}>RETAILFLOW</Text>
          <Text style={styles.footerCaption}>
            Smarter operations. Better business.
          </Text>
        </View>
      </ScrollView>
    </AppScreen>
  );
}

function createStyles(colors, isDark) {
  const textPrimary = colors.textPrimary || colors.text || "#17152B";
  const textSecondary = colors.textSecondary || "#77748B";
  const surface = colors.glassSurface || colors.surface || "#FFFFFF";
  const border = colors.glassBorder || colors.border || "#E8E5F2";
  const primary = colors.primary || "#7964E8";
  const primarySoft = colors.primarySoft || (isDark ? "#30294F" : "#F0EDFF");
  const success = colors.success || "#16A879";
  const danger = colors.danger || "#E45C70";

  return StyleSheet.create({
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xl,
      paddingBottom: theme.spacing.xxxl * 2,
    },

    hero: {
      overflow: "hidden",
      borderRadius: 28,
      padding: theme.spacing.xl,
      marginBottom: theme.spacing.xxl,
      backgroundColor: isDark ? "#211B3A" : "#30245D",
      borderWidth: 1,
      borderColor: isDark ? "#514477" : "#55418A",
    },

    heroGlow: {
      position: "absolute",
      width: 220,
      height: 220,
      borderRadius: 110,
      backgroundColor: "#8069D8",
      opacity: isDark ? 0.17 : 0.23,
      top: -120,
      right: -65,
    },

    heroTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing.xxl,
    },

    brandRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },

    brandIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.17)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.25)",
    },

    brandIconText: {
      color: "#FFFFFF",
      fontSize: 23,
      fontWeight: "900",
    },

    brandName: {
      color: "#FFFFFF",
      fontSize: 13,
      fontWeight: "900",
      letterSpacing: 2,
    },

    brandCaption: {
      color: "rgba(255,255,255,0.65)",
      fontSize: 8,
      letterSpacing: 1.3,
      marginTop: 3,
    },

    refreshButton: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: "rgba(255,255,255,0.14)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.22)",
      alignItems: "center",
      justifyContent: "center",
    },

    refreshButtonText: {
      color: "#FFFFFF",
      fontSize: 25,
      lineHeight: 29,
      fontWeight: "700",
    },

    logoutButton: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: "rgba(255,255,255,0.14)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.22)",
      alignItems: "center",
      justifyContent: "center",
    },

    logoutButtonText: {
      color: "#FFFFFF",
      fontSize: 22,
      fontWeight: "700",
    },

    welcomeLabel: {
      color: "#BDB1F8",
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 2.2,
      marginBottom: theme.spacing.sm,
    },

    heroTitle: {
      color: "#FFFFFF",
      fontSize: 32,
      lineHeight: 38,
      fontWeight: "800",
      letterSpacing: -1,
    },

    heroTitleAccent: {
      color: "#BDB1FF",
      fontSize: 32,
      lineHeight: 38,
      fontWeight: "800",
      letterSpacing: -1,
    },

    heroDivider: {
      height: 1,
      backgroundColor: "rgba(255,255,255,0.18)",
      marginVertical: theme.spacing.xl,
    },

    heroBottom: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: theme.spacing.sm,
    },

    heroOrganization: {
      flex: 1,
    },

    heroOrganizationLabel: {
      color: "rgba(255,255,255,0.60)",
      fontSize: 8,
      fontWeight: "700",
      letterSpacing: 1.2,
      marginBottom: 5,
    },

    heroOrganizationName: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "700",
    },

    onlineIndicator: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "rgba(255,255,255,0.12)",
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },

    onlineDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: "#5CE0AC",
    },

    onlineText: {
      color: "#FFFFFF",
      fontSize: 9,
      fontWeight: "700",
    },

    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: theme.spacing.lg,
      marginBottom: theme.spacing.md,
    },

    sectionEyebrow: {
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1.6,
      color: primary,
      marginBottom: 5,
    },

    sectionTitle: {
      color: textPrimary,
      fontSize: 21,
      fontWeight: "800",
      letterSpacing: -0.5,
    },

    sectionIcon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      backgroundColor: primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },

    sectionIconText: {
      color: primary,
      fontSize: 21,
      fontWeight: "700",
    },

    organizationSection: {
      gap: theme.spacing.md,
    },

    organizationScroll: {
      gap: theme.spacing.sm,
      paddingVertical: 2,
    },

    organizationChip: {
      minWidth: 175,
      maxWidth: 230,
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      padding: 12,
      borderRadius: 17,
      backgroundColor: surface,
      borderWidth: 1,
      borderColor: border,
    },

    organizationChipSelected: {
      backgroundColor: primarySoft,
      borderColor: primary,
    },

    organizationChipDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: colors.textSecondary || "#999",
    },

    organizationChipDotSelected: {
      backgroundColor: primary,
    },

    organizationChipContent: {
      flex: 1,
    },

    organizationChipName: {
      color: textPrimary,
      fontSize: 12,
      fontWeight: "700",
    },

    organizationChipNameSelected: {
      color: primary,
    },

    organizationChipRole: {
      color: textSecondary,
      fontSize: 10,
      marginTop: 4,
    },

    organizationChipRoleSelected: {
      color: primary,
    },

    selectedCheck: {
      color: primary,
      fontWeight: "900",
    },

    organizationCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      backgroundColor: surface,
      borderWidth: 1,
      borderColor: border,
    },

    organizationAvatar: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },

    organizationAvatarText: {
      color: primary,
      fontSize: 22,
      fontWeight: "900",
    },

    organizationDetails: {
      flex: 1,
    },

    organizationCardName: {
      color: textPrimary,
      fontSize: 15,
      fontWeight: "800",
    },

    organizationCardRole: {
      color: textSecondary,
      fontSize: 11,
      marginTop: 5,
    },

    verifiedBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: isDark ? "#163F35" : "#E2F8EF",
      alignItems: "center",
      justifyContent: "center",
    },

    verifiedBadgeText: {
      color: success,
      fontWeight: "900",
    },

    accessCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      backgroundColor: isDark ? "#192F2C" : "#EDF9F4",
      borderWidth: 1,
      borderColor: isDark ? "#31564C" : "#D5EFE4",
    },

    accessIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: isDark ? "#244B40" : "#D7F2E6",
      alignItems: "center",
      justifyContent: "center",
    },

    accessIconText: {
      color: success,
      fontSize: 17,
      fontWeight: "900",
    },

    accessDetails: {
      flex: 1,
    },

    accessTitle: {
      color: textPrimary,
      fontSize: 12,
      fontWeight: "800",
    },

    accessSubtitle: {
      color: textSecondary,
      fontSize: 10,
      marginTop: 4,
    },

    liveBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 20,
      backgroundColor: isDark ? "#19382F" : "#E6F8F0",
    },

    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: success,
    },

    liveText: {
      color: success,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 0.7,
    },

    statsGrid: {
      gap: theme.spacing.md,
    },

    statMain: {
      padding: theme.spacing.xl,
      borderRadius: 23,
      backgroundColor: isDark ? "#292044" : "#F0EDFF",
      borderWidth: 1,
      borderColor: isDark ? "#4B3D70" : "#E1DAFF",
    },

    statTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },

    statLabel: {
      color: textSecondary,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.2,
    },

    statIconPrimary: {
      width: 38,
      height: 38,
      borderRadius: 13,
      backgroundColor: isDark ? "#493B70" : "#DED7FF",
      alignItems: "center",
      justifyContent: "center",
    },

    statIconText: {
      color: primary,
      fontSize: 21,
      fontWeight: "800",
    },

    statMainValue: {
      color: textPrimary,
      fontSize: 43,
      fontWeight: "900",
      letterSpacing: -1.5,
      marginTop: theme.spacing.md,
    },

    statFootnote: {
      color: textSecondary,
      fontSize: 11,
      marginTop: 3,
    },

    statSmallRow: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },

    statSmall: {
      flex: 1,
      padding: theme.spacing.lg,
      borderRadius: 21,
      backgroundColor: surface,
      borderWidth: 1,
      borderColor: border,
    },

    statSmallHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },

    activeIndicator: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: success,
    },

    inactiveIndicator: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: danger,
    },

    statSmallLabel: {
      color: textSecondary,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 0.8,
    },

    statSmallValue: {
      color: textPrimary,
      fontSize: 30,
      fontWeight: "900",
      marginTop: theme.spacing.md,
    },

    statSmallFootnote: {
      color: textSecondary,
      fontSize: 9,
      marginTop: 4,
    },

    viewAllButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderRadius: 13,
      backgroundColor: primarySoft,
    },

    viewAllText: {
      color: primary,
      fontSize: 12,
      fontWeight: "800",
    },

    viewAllArrow: {
      color: primary,
      fontSize: 17,
      fontWeight: "800",
    },

    productList: {
      gap: theme.spacing.sm,
    },

    productPressable: {
      borderRadius: 19,
    },

    productPressed: {
      opacity: 0.75,
      transform: [{ scale: 0.985 }],
    },

    productCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: 19,
      backgroundColor: surface,
      borderWidth: 1,
      borderColor: border,
    },

    productIcon: {
      width: 44,
      height: 44,
      borderRadius: 15,
      backgroundColor: primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },

    productIconText: {
      color: primary,
      fontSize: 19,
      fontWeight: "900",
    },

    productDetails: {
      flex: 1,
      minWidth: 0,
    },

    productName: {
      color: textPrimary,
      fontSize: 13,
      fontWeight: "800",
    },

    productMeta: {
      color: textSecondary,
      fontSize: 10,
      marginTop: 5,
    },

    productStatus: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderRadius: 20,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },

    productStatusActive: {
      backgroundColor: isDark ? "#173A30" : "#E4F8EF",
    },

    productStatusInactive: {
      backgroundColor: isDark ? "#422832" : "#FCECEF",
    },

    productStatusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },

    productStatusDotActive: {
      backgroundColor: success,
    },

    productStatusDotInactive: {
      backgroundColor: danger,
    },

    productStatusText: {
      fontSize: 9,
      fontWeight: "800",
    },

    productStatusTextActive: {
      color: success,
    },

    productStatusTextInactive: {
      color: danger,
    },

    productArrow: {
      color: textSecondary,
      fontSize: 24,
      marginLeft: 1,
    },

    moreProductsButton: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
      paddingVertical: theme.spacing.md,
      borderRadius: 15,
      backgroundColor: primarySoft,
    },

    moreProductsText: {
      color: primary,
      fontSize: 11,
      fontWeight: "800",
    },

    moreProductsArrow: {
      color: primary,
      fontSize: 16,
      fontWeight: "900",
    },

    stateCard: {
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.xxl,
      backgroundColor: surface,
      borderWidth: 1,
      borderColor: border,
    },

    emptyProductsCard: {
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xxl,
      backgroundColor: surface,
      borderWidth: 1,
      borderColor: border,
    },

    emptyProductsIcon: {
      width: 60,
      height: 60,
      borderRadius: 20,
      backgroundColor: primarySoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: theme.spacing.sm,
    },

    emptyIcon: {
      fontSize: 27,
      color: primary,
      fontWeight: "800",
    },

    cardTitle: {
      color: textPrimary,
      fontSize: 15,
      fontWeight: "800",
    },

    mutedText: {
      color: textSecondary,
      fontSize: 12,
      lineHeight: 19,
      textAlign: "center",
    },

    errorText: {
      color: danger,
      fontSize: 12,
      lineHeight: 19,
      textAlign: "center",
    },

    footer: {
      alignItems: "center",
      marginTop: theme.spacing.xxxl,
      gap: 6,
    },

    footerLine: {
      width: 45,
      height: 3,
      borderRadius: 2,
      backgroundColor: primary,
      opacity: 0.6,
      marginBottom: theme.spacing.sm,
    },

    footerBrand: {
      color: textSecondary,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 2,
    },

    footerCaption: {
      color: textSecondary,
      fontSize: 10,
    },
  });
}
