import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import AppScreen from "../../../components/layout/AppScreen";
import AppHeader from "../../../components/layout/AppHeader";
import AppCard from "../../../components/ui/AppCard";
import AppButton from "../../../components/ui/AppButton";

import { useAppTheme } from "../../../theme/ThemeProvider";
import { getSelectedOrganizationId } from "../../organization/organizationStorage";

import {
  getProducts,
  createProduct,
  updateProduct,
  deactivateProduct,
  getProductVariants,
  createProductVariant,
  updateProductVariant,
  deactivateProductVariant,
} from "../productService";

const FILTERS = [
  { label: "All", value: "all" },
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
];

const EMPTY_PRODUCT = {
  name: "",
  description: "",
  category: "",
  brand: "",
};

const EMPTY_VARIANT = {
  sku: "",
  barcode: "",
  costPrice: "",
  sellingPrice: "",
  attributes: [],
};

export default function ProductsScreen() {
  const { colors, isDark } = useAppTheme();

  const [organizationId, setOrganizationId] = useState("");
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedProductId, setSelectedProductId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [productModalVisible, setProductModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [savingProduct, setSavingProduct] = useState(false);

  const [variantModalVisible, setVariantModalVisible] = useState(false);
  const [variantProduct, setVariantProduct] = useState(null);
  const [editingVariant, setEditingVariant] = useState(null);
  const [variantForm, setVariantForm] = useState(EMPTY_VARIANT);
  const [savingVariant, setSavingVariant] = useState(false);

  const [variants, setVariants] = useState([]);
  const [loadingVariants, setLoadingVariants] = useState(false);
  const [variantsProductId, setVariantsProductId] = useState(null);

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const loadProducts = useCallback(async (id, isRefresh = false) => {
    if (!id) {
      setError(
        "No organization selected. Please select an organization first.",
      );
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await getProducts(id);
      setProducts(response?.data?.products || []);
    } catch (err) {
      setError(err.message || "Unable to load products.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      try {
        const id = await getSelectedOrganizationId();

        if (!mounted) return;

        setOrganizationId(id || "");

        if (id) {
          await loadProducts(id);
        } else {
          setLoading(false);
          setError(
            "No organization selected. Please select an organization first.",
          );
        }
      } catch (err) {
        if (mounted) {
          setLoading(false);
          setError(err.message || "Unable to load organization.");
        }
      }
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, [loadProducts]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesFilter = filter === "all" || product.status === filter;

      const matchesSearch =
        !query ||
        product.name?.toLowerCase().includes(query) ||
        product.brand?.toLowerCase().includes(query) ||
        product.category?.toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [products, search, filter]);

  const activeCount = products.filter(
    (product) => product.status === "active",
  ).length;

  const inactiveCount = products.filter(
    (product) => product.status === "inactive",
  ).length;

  const handleRefresh = () => {
    loadProducts(organizationId, true);
  };

  function openCreateProduct() {
    setEditingProduct(null);
    setProductForm(EMPTY_PRODUCT);
    setProductModalVisible(true);
  }

  function openEditProduct(product) {
    setEditingProduct(product);
    setProductForm({
      name: product.name || "",
      description: product.description || "",
      category: product.category || "",
      brand: product.brand || "",
    });
    setProductModalVisible(true);
  }

  function updateProductField(field, value) {
    setProductForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSaveProduct() {
    const name = productForm.name.trim();

    if (name.length < 2) {
      Alert.alert("Invalid product name", "Enter at least 2 characters.");
      return;
    }

    const payload = {
      name,
      description: productForm.description.trim(),
      category: productForm.category.trim(),
      brand: productForm.brand.trim(),
    };

    try {
      setSavingProduct(true);

      if (editingProduct) {
        await updateProduct(organizationId, editingProduct._id, payload);
      } else {
        await createProduct(organizationId, payload);
      }

      setProductModalVisible(false);
      setEditingProduct(null);
      setProductForm(EMPTY_PRODUCT);

      await loadProducts(organizationId);

      Alert.alert(
        "Success",
        editingProduct
          ? "Product updated successfully."
          : "Product created successfully.",
      );
    } catch (err) {
      Alert.alert("Unable to save product", err.message);
    } finally {
      setSavingProduct(false);
    }
  }

  function confirmDeactivateProduct(product) {
    Alert.alert(
      "Deactivate product?",
      `"${product.name}" will become inactive. This action is available to the organization owner.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Deactivate",
          style: "destructive",
          onPress: async () => {
            try {
              await deactivateProduct(organizationId, product._id);
              await loadProducts(organizationId);
              setSelectedProductId(null);
              Alert.alert("Success", "Product deactivated.");
            } catch (err) {
              Alert.alert("Unable to deactivate", err.message);
            }
          },
        },
      ],
    );
  }

  async function handleActivateProduct(product) {
    try {
      await updateProduct(organizationId, product._id, {
        status: "active",
      });

      await loadProducts(organizationId);

      Alert.alert("Success", "Product activated successfully.");
    } catch (err) {
      Alert.alert("Unable to activate product", err.message);
    }
  }

  async function openVariants(product) {
    setVariantProduct(product);
    setVariantsProductId(product._id);
    setVariants([]);
    setLoadingVariants(true);

    try {
      const response = await getProductVariants(organizationId, product._id);

      setVariants(response?.data?.variants || []);
    } catch (err) {
      Alert.alert("Unable to load variants", err.message);
    } finally {
      setLoadingVariants(false);
    }
  }

  function openCreateVariant(product) {
    setVariantProduct(product);
    setEditingVariant(null);
    setVariantForm(EMPTY_VARIANT);
    setVariantModalVisible(true);
  }

  function openEditVariant(variant) {
    setEditingVariant(variant);

    setVariantForm({
      sku: variant.sku || "",
      barcode: variant.barcode || "",
      costPrice: String(variant.costPrice ?? ""),
      sellingPrice: String(variant.sellingPrice ?? ""),
      attributes: Object.entries(variant.attributes || {}).map(
        ([key, value]) => ({
          key,
          value: String(value),
          type:
            typeof value === "boolean"
              ? "boolean"
              : typeof value === "number"
                ? "number"
                : "text",
        }),
      ),
    });

    setVariantModalVisible(true);
  }

  function updateVariantField(field, value) {
    setVariantForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function addAttribute() {
    setVariantForm((current) => ({
      ...current,
      attributes: [...current.attributes, { key: "", value: "", type: "text" }],
    }));
  }

  function updateAttribute(index, field, value) {
    setVariantForm((current) => ({
      ...current,
      attributes: current.attributes.map((item, i) =>
        i === index
          ? {
              ...item,
              [field]: value,
              ...(field === "type" && value === "boolean"
                ? { value: "true" }
                : {}),
            }
          : item,
      ),
    }));
  }

  function removeAttribute(index) {
    setVariantForm((current) => ({
      ...current,
      attributes: current.attributes.filter((_, i) => i !== index),
    }));
  }

  async function handleSaveVariant() {
    const sku = variantForm.sku.trim();
    const costPrice = Number(variantForm.costPrice);
    const sellingPrice = Number(variantForm.sellingPrice);

    if (!sku) {
      Alert.alert("SKU required", "Enter a unique SKU for this variant.");
      return;
    }

    if (
      variantForm.costPrice.trim() === "" ||
      variantForm.sellingPrice.trim() === "" ||
      !Number.isFinite(costPrice) ||
      !Number.isFinite(sellingPrice) ||
      costPrice < 0 ||
      sellingPrice < 0
    ) {
      Alert.alert(
        "Invalid price",
        "Enter valid non-negative cost and selling prices.",
      );
      return;
    }

    const attributes = {};

    for (const item of variantForm.attributes) {
      const key = item.key.trim();

      if (!key) {
        Alert.alert("Invalid attribute", "Every attribute needs a name.");
        return;
      }

      if (Object.prototype.hasOwnProperty.call(attributes, key)) {
        Alert.alert(
          "Duplicate attribute",
          `Attribute "${key}" already exists.`,
        );
        return;
      }

      if (item.type === "number") {
        const numberValue = Number(item.value);

        if (item.value.trim() === "" || !Number.isFinite(numberValue)) {
          Alert.alert("Invalid number", `Enter a valid number for ${key}.`);
          return;
        }

        attributes[key] = numberValue;
      } else if (item.type === "boolean") {
        attributes[key] = item.value === "true";
      } else {
        attributes[key] = item.value;
      }
    }

    const payload = {
      sku,
      barcode: variantForm.barcode.trim() || undefined,
      costPrice,
      sellingPrice,
      attributes,
    };

    try {
      setSavingVariant(true);

      if (editingVariant) {
        await updateProductVariant(
          organizationId,
          variantProduct._id,
          editingVariant._id,
          payload,
        );
      } else {
        await createProductVariant(organizationId, variantProduct._id, payload);
      }

      setVariantModalVisible(false);
      setEditingVariant(null);
      setVariantForm(EMPTY_VARIANT);

      await openVariants(variantProduct);

      Alert.alert(
        "Success",
        editingVariant
          ? "Variant updated successfully."
          : "Variant created successfully.",
      );
    } catch (err) {
      Alert.alert("Unable to save variant", err.message);
    } finally {
      setSavingVariant(false);
    }
  }

  function confirmDeactivateVariant(variant) {
    Alert.alert(
      "Deactivate variant?",
      `SKU: ${variant.sku}. This action is available to the organization owner.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Deactivate",
          style: "destructive",
          onPress: async () => {
            try {
              await deactivateProductVariant(
                organizationId,
                variantProduct._id,
                variant._id,
              );

              await openVariants(variantProduct);
              Alert.alert("Success", "Variant deactivated.");
            } catch (err) {
              Alert.alert("Unable to deactivate", err.message);
            }
          },
        },
      ],
    );
  }

  const renderInput = (label, value, onChangeText, options = {}) => (
    <View style={styles.formField}>
      <Text style={styles.formLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={options.placeholder || `Enter ${label.toLowerCase()}`}
        placeholderTextColor={colors.textSecondary}
        style={[styles.formInput, options.multiline && styles.multilineInput]}
        multiline={options.multiline}
        numberOfLines={options.numberOfLines || 1}
        keyboardType={options.keyboardType || "default"}
        autoCapitalize={options.autoCapitalize || "sentences"}
        autoCorrect={options.autoCorrect}
      />
    </View>
  );

  return (
    <AppScreen padding={0} style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={styles.content}
      >
        <AppHeader
          title="Products"
          subtitle="Your organization's product catalogue"
        />

        <View style={styles.hero}>
          <View style={styles.heroGlow} />
          <Text style={styles.eyebrow}>PRODUCT MANAGEMENT</Text>
          <Text style={styles.heroTitle}>Catalogue overview</Text>
          <Text style={styles.heroSubtitle}>
            Manage products, pricing variants and catalogue information.
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{products.length}</Text>
              <Text style={styles.statLabel}>Total products</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.stat}>
              <Text style={styles.statValue}>{activeCount}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.stat}>
              <Text style={styles.statValue}>{inactiveCount}</Text>
              <Text style={styles.statLabel}>Inactive</Text>
            </View>
          </View>
        </View>

        <AppButton title="+  Add New Product" onPress={openCreateProduct} />

        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, brand or category..."
            placeholderTextColor={colors.textSecondary}
            style={styles.searchInput}
            returnKeyType="search"
            autoCapitalize="none"
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.filterRow}>
          {FILTERS.map((item) => {
            const selected = filter === item.value;

            return (
              <Pressable
                key={item.value}
                onPress={() => setFilter(item.value)}
                style={[
                  styles.filterChip,
                  selected && styles.filterChipSelected,
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    selected && styles.filterTextSelected,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Product catalogue</Text>
          <Text style={styles.resultCount}>
            {filteredProducts.length} results
          </Text>
        </View>

        {loading ? (
          <AppCard style={styles.stateCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading your products...</Text>
          </AppCard>
        ) : error ? (
          <AppCard style={styles.stateCard}>
            <Text style={styles.stateIcon}>!</Text>
            <Text style={styles.stateTitle}>Couldn't load products</Text>
            <Text style={styles.stateText}>{error}</Text>
            <AppButton
              title="Try Again"
              onPress={() => loadProducts(organizationId)}
            />
          </AppCard>
        ) : filteredProducts.length === 0 ? (
          <AppCard style={styles.stateCard}>
            <Text style={styles.stateIcon}>◇</Text>
            <Text style={styles.stateTitle}>
              {products.length === 0
                ? "Your catalogue is empty"
                : "No matching products"}
            </Text>
            <Text style={styles.stateText}>
              {products.length === 0
                ? "Create your first product to get started."
                : "Try another search term or change the status filter."}
            </Text>

            {products.length === 0 ? (
              <AppButton
                title="Create First Product"
                onPress={openCreateProduct}
              />
            ) : (
              <AppButton
                title="Clear filters"
                variant="outline"
                onPress={() => {
                  setSearch("");
                  setFilter("all");
                }}
              />
            )}
          </AppCard>
        ) : (
          <View style={styles.productList}>
            {filteredProducts.map((product) => {
              const expanded = selectedProductId === product._id;
              const active = product.status === "active";

              return (
                <View key={product._id}>
                  <Pressable
                    onPress={() =>
                      setSelectedProductId(expanded ? null : product._id)
                    }
                  >
                    <AppCard style={styles.productCard}>
                      <View style={styles.productTop}>
                        <View style={styles.productIdentity}>
                          <View style={styles.productIcon}>
                            <Text style={styles.productIconText}>
                              {product.name?.trim()?.charAt(0)?.toUpperCase() ||
                                "P"}
                            </Text>
                          </View>

                          <View style={styles.productInfo}>
                            <Text style={styles.productName} numberOfLines={2}>
                              {product.name}
                            </Text>
                            <Text style={styles.productMeta} numberOfLines={1}>
                              {product.brand || "No brand specified"}
                            </Text>
                          </View>
                        </View>

                        <View
                          style={[
                            styles.statusBadge,
                            active ? styles.activeBadge : styles.inactiveBadge,
                          ]}
                        >
                          <View
                            style={[
                              styles.statusDot,
                              {
                                backgroundColor: active
                                  ? colors.success
                                  : colors.danger,
                              },
                            ]}
                          />
                          <Text
                            style={[
                              styles.statusText,
                              {
                                color: active ? colors.success : colors.danger,
                              },
                            ]}
                          >
                            {active ? "Active" : "Inactive"}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.productBottom}>
                        <Text style={styles.categoryText}>
                          {product.category || "Uncategorized"}
                        </Text>
                        <Text style={styles.expandText}>
                          {expanded ? "Show less  ↑" : "Details  ↓"}
                        </Text>
                      </View>

                      {expanded && (
                        <View style={styles.details}>
                          <View style={styles.detailDivider} />

                          <Text style={styles.detailLabel}>Description</Text>
                          <Text style={styles.detailValue}>
                            {product.description || "No description available."}
                          </Text>

                          <Text style={styles.detailLabel}>Product ID</Text>
                          <Text style={styles.detailValue} selectable>
                            {product._id}
                          </Text>

                          {product.createdAt && (
                            <>
                              <Text style={styles.detailLabel}>Created</Text>
                              <Text style={styles.detailValue}>
                                {new Date(
                                  product.createdAt,
                                ).toLocaleDateString()}
                              </Text>
                            </>
                          )}

                          <View style={styles.actionRow}>
                            <View style={styles.actionButton}>
                              <AppButton
                                title="Edit Product"
                                variant="outline"
                                onPress={() => openEditProduct(product)}
                              />
                            </View>

                            {active && (
                              <View style={styles.actionButton}>
                                <AppButton
                                  title="Variants"
                                  onPress={() => openVariants(product)}
                                />
                              </View>
                            )}
                          </View>

                          <View style={styles.secondaryAction}>
                            {active ? (
                              <AppButton
                                title="Deactivate Product"
                                variant="outline"
                                onPress={() =>
                                  confirmDeactivateProduct(product)
                                }
                              />
                            ) : (
                              <AppButton
                                title="Activate Product"
                                onPress={() => handleActivateProduct(product)}
                              />
                            )}
                          </View>
                        </View>
                      )}
                    </AppCard>
                  </Pressable>

                  {variantsProductId === product._id && (
                    <AppCard style={styles.variantPanel}>
                      <View style={styles.variantHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.variantTitle}>
                            Product variants
                          </Text>
                          <Text style={styles.variantSubtitle}>
                            {product.name}
                          </Text>
                        </View>

                        <Pressable
                          onPress={() => {
                            setVariantsProductId(null);
                            setVariants([]);
                          }}
                        >
                          <Text style={styles.closeText}>Close</Text>
                        </Pressable>
                      </View>

                      <AppButton
                        title="+  Add Variant"
                        onPress={() => openCreateVariant(product)}
                        disabled={product.status !== "active"}
                      />

                      {loadingVariants ? (
                        <ActivityIndicator
                          color={colors.primary}
                          style={{ marginTop: 18 }}
                        />
                      ) : variants.length === 0 ? (
                        <Text style={styles.emptyVariantText}>
                          No variants added yet.
                        </Text>
                      ) : (
                        <View style={styles.variantList}>
                          {variants.map((variant) => (
                            <View key={variant._id} style={styles.variantItem}>
                              <View style={styles.variantItemTop}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.variantSku}>
                                    {variant.sku}
                                  </Text>
                                  <Text style={styles.variantMeta}>
                                    {variant.barcode || "No barcode"}
                                  </Text>
                                </View>

                                <Text
                                  style={[
                                    styles.variantStatus,
                                    {
                                      color:
                                        variant.status === "active"
                                          ? colors.success
                                          : colors.danger,
                                    },
                                  ]}
                                >
                                  {variant.status}
                                </Text>
                              </View>

                              <View style={styles.priceRow}>
                                <View style={styles.priceItem}>
                                  <Text style={styles.detailLabel}>
                                    Cost price
                                  </Text>
                                  <Text style={styles.priceValue}>
                                    ₹{Number(variant.costPrice).toFixed(2)}
                                  </Text>
                                </View>

                                <View style={styles.priceItem}>
                                  <Text style={styles.detailLabel}>
                                    Selling price
                                  </Text>
                                  <Text style={styles.priceValue}>
                                    ₹{Number(variant.sellingPrice).toFixed(2)}
                                  </Text>
                                </View>
                              </View>

                              {variant.status === "active" && (
                                <View style={styles.actionRow}>
                                  <View style={styles.actionButton}>
                                    <AppButton
                                      title="Edit Variant"
                                      variant="outline"
                                      onPress={() => openEditVariant(variant)}
                                    />
                                  </View>

                                  <View style={styles.actionButton}>
                                    <AppButton
                                      title="Deactivate"
                                      variant="outline"
                                      onPress={() =>
                                        confirmDeactivateVariant(variant)
                                      }
                                    />
                                  </View>
                                </View>
                              )}
                            </View>
                          ))}
                        </View>
                      )}
                    </AppCard>
                  )}
                </View>
              );
            })}
          </View>
        )}

        <Text style={styles.footerNote}>
          Product information is loaded from your selected organization.
        </Text>
      </ScrollView>

      {/* Product create / edit modal */}
      <Modal
        visible={productModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setProductModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalCard}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    {editingProduct ? "Edit product" : "Create product"}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    Add your catalogue information
                  </Text>
                </View>

                <Pressable onPress={() => setProductModalVisible(false)}>
                  <Text style={styles.closeText}>Close</Text>
                </Pressable>
              </View>

              {renderInput(
                "Product name *",
                productForm.name,
                (value) => updateProductField("name", value),
                { placeholder: "e.g. Premium Cotton Shirt" },
              )}

              {renderInput(
                "Brand",
                productForm.brand,
                (value) => updateProductField("brand", value),
                { placeholder: "e.g. RetailFlow" },
              )}

              {renderInput(
                "Category",
                productForm.category,
                (value) => updateProductField("category", value),
                { placeholder: "e.g. Apparel" },
              )}

              {renderInput(
                "Description",
                productForm.description,
                (value) => updateProductField("description", value),
                {
                  multiline: true,
                  numberOfLines: 4,
                  placeholder: "Describe this product...",
                },
              )}

              <Text style={styles.formHint}>
                Prices and SKU are managed separately through product variants.
              </Text>

              <AppButton
                title={editingProduct ? "Save Changes" : "Create Product"}
                onPress={handleSaveProduct}
                loading={savingProduct}
                disabled={savingProduct}
              />

              <View style={{ height: 12 }} />

              <AppButton
                title="Cancel"
                variant="outline"
                onPress={() => setProductModalVisible(false)}
                disabled={savingProduct}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Variant create / edit modal */}
      <Modal
        visible={variantModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setVariantModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalCard}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    {editingVariant ? "Edit variant" : "Create variant"}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {variantProduct?.name || "Product"}
                  </Text>
                </View>

                <Pressable onPress={() => setVariantModalVisible(false)}>
                  <Text style={styles.closeText}>Close</Text>
                </Pressable>
              </View>

              {renderInput(
                "SKU *",
                variantForm.sku,
                (value) => updateVariantField("sku", value),
                {
                  placeholder: "e.g. SHIRT-BLK-M",
                  autoCapitalize: "characters",
                },
              )}

              {renderInput(
                "Barcode",
                variantForm.barcode,
                (value) => updateVariantField("barcode", value),
                {
                  placeholder: "Optional barcode",
                  autoCapitalize: "none",
                },
              )}

              {renderInput(
                "Cost price (₹) *",
                variantForm.costPrice,
                (value) => updateVariantField("costPrice", value),
                {
                  keyboardType: "decimal-pad",
                  placeholder: "0.00",
                },
              )}

              {renderInput(
                "Selling price (₹) *",
                variantForm.sellingPrice,
                (value) => updateVariantField("sellingPrice", value),
                {
                  keyboardType: "decimal-pad",
                  placeholder: "0.00",
                },
              )}

              <View style={styles.attributeSection}>
                <View style={styles.attributeHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.attributeTitle}>
                      Variant Attributes
                    </Text>
                    <Text style={styles.attributeSubtitle}>
                      Add size, colour, weight and other properties
                    </Text>
                  </View>

                  <Pressable
                    onPress={addAttribute}
                    style={styles.addAttributeButton}
                  >
                    <Text style={styles.addAttributeText}>+ Add</Text>
                  </Pressable>
                </View>

                {variantForm.attributes.map((item, index) => (
                  <View key={index} style={styles.attributeCard}>
                    <View style={styles.attributeCardHeader}>
                      <Text style={styles.attributeNumber}>
                        ATTRIBUTE {index + 1}
                      </Text>

                      <Pressable onPress={() => removeAttribute(index)}>
                        <Text style={styles.removeAttributeText}>Remove</Text>
                      </Pressable>
                    </View>

                    <TextInput
                      value={item.key}
                      onChangeText={(value) =>
                        updateAttribute(index, "key", value)
                      }
                      placeholder="Attribute name (e.g. Size)"
                      placeholderTextColor={colors.textSecondary}
                      style={styles.formInput}
                      autoCapitalize="words"
                    />

                    <View style={styles.attributeTypes}>
                      {["text", "number", "boolean"].map((type) => (
                        <Pressable
                          key={type}
                          onPress={() => updateAttribute(index, "type", type)}
                          style={[
                            styles.attributeType,
                            item.type === type && styles.attributeTypeSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.attributeTypeText,
                              item.type === type &&
                                styles.attributeTypeTextSelected,
                            ]}
                          >
                            {type === "text"
                              ? "Text"
                              : type === "number"
                                ? "Number"
                                : "Yes / No"}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    {item.type === "boolean" ? (
                      <View style={styles.booleanRow}>
                        <Pressable
                          onPress={() =>
                            updateAttribute(index, "value", "true")
                          }
                          style={[
                            styles.booleanOption,
                            item.value === "true" && styles.booleanSelected,
                          ]}
                        >
                          <Text style={styles.booleanText}>Yes</Text>
                        </Pressable>

                        <Pressable
                          onPress={() =>
                            updateAttribute(index, "value", "false")
                          }
                          style={[
                            styles.booleanOption,
                            item.value === "false" && styles.booleanSelected,
                          ]}
                        >
                          <Text style={styles.booleanText}>No</Text>
                        </Pressable>
                      </View>
                    ) : (
                      <TextInput
                        value={item.value}
                        onChangeText={(value) =>
                          updateAttribute(index, "value", value)
                        }
                        placeholder="Attribute value"
                        placeholderTextColor={colors.textSecondary}
                        keyboardType={
                          item.type === "number" ? "decimal-pad" : "default"
                        }
                        style={styles.formInput}
                      />
                    )}
                  </View>
                ))}

                {variantForm.attributes.length === 0 && (
                  <Text style={styles.attributeEmpty}>
                    No attributes added. Tap + Add to create one.
                  </Text>
                )}
              </View>

              <Text style={styles.formHint}>
                Example attributes: {"{"}"Size":"M","Color":"Black"{"}"}
              </Text>

              <AppButton
                title={editingVariant ? "Save Variant" : "Create Variant"}
                onPress={handleSaveVariant}
                loading={savingVariant}
                disabled={savingVariant}
              />

              <View style={{ height: 12 }} />

              <AppButton
                title="Cancel"
                variant="outline"
                onPress={() => setVariantModalVisible(false)}
                disabled={savingVariant}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </AppScreen>
  );
}

function createStyles(colors, isDark) {
  return StyleSheet.create({
    screen: {
      backgroundColor: colors.background,
    },
    content: {
      padding: 20,
      paddingTop: 28,
      paddingBottom: 40,
    },
    hero: {
      overflow: "hidden",
      position: "relative",
      padding: 20,
      borderRadius: 24,
      backgroundColor: isDark ? "#202B4A" : "#E9EDFF",
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 16,
    },
    heroGlow: {
      position: "absolute",
      width: 150,
      height: 150,
      borderRadius: 100,
      right: -45,
      top: -65,
      backgroundColor: colors.primary,
      opacity: 0.12,
    },
    eyebrow: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.7,
    },
    heroTitle: {
      color: colors.textPrimary || colors.text,
      fontSize: 23,
      fontWeight: "800",
      marginTop: 9,
    },
    heroSubtitle: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 19,
      marginTop: 5,
    },
    statsRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 23,
    },
    stat: {
      flex: 1,
      gap: 4,
    },
    statValue: {
      color: colors.textPrimary || colors.text,
      fontSize: 22,
      fontWeight: "800",
    },
    statLabel: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: "600",
    },
    statDivider: {
      height: 35,
      width: 1,
      backgroundColor: colors.border,
      marginHorizontal: 10,
    },
    searchContainer: {
      minHeight: 52,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.glassSurface || colors.surface,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      marginTop: 18,
      marginBottom: 14,
    },
    searchIcon: {
      color: colors.primary,
      fontSize: 25,
      marginRight: 10,
    },
    searchInput: {
      flex: 1,
      color: colors.textPrimary || colors.text,
      fontSize: 13,
      paddingVertical: 12,
    },
    clearText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: "700",
      paddingLeft: 8,
    },
    filterRow: {
      flexDirection: "row",
      gap: 9,
      marginBottom: 23,
    },
    filterChip: {
      borderRadius: 30,
      paddingHorizontal: 17,
      paddingVertical: 9,
      backgroundColor: colors.surfaceSecondary || colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterChipSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: "700",
    },
    filterTextSelected: {
      color: "#FFFFFF",
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 13,
    },
    sectionTitle: {
      color: colors.textPrimary || colors.text,
      fontSize: 17,
      fontWeight: "800",
    },
    resultCount: {
      color: colors.textSecondary,
      fontSize: 11,
    },
    productList: {
      gap: 12,
    },
    productCard: {
      padding: 16,
      backgroundColor: colors.glassSurface || colors.surface,
      borderColor: colors.glassBorder || colors.border,
    },
    productTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    productIdentity: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    productIcon: {
      width: 43,
      height: 43,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primarySoft || colors.surfaceSecondary,
    },
    productIconText: {
      color: colors.primary,
      fontSize: 19,
      fontWeight: "800",
    },
    productInfo: {
      flex: 1,
      gap: 4,
    },
    productName: {
      color: colors.textPrimary || colors.text,
      fontSize: 14,
      fontWeight: "800",
    },
    productMeta: {
      color: colors.textSecondary,
      fontSize: 11,
    },
    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderRadius: 20,
      paddingHorizontal: 9,
      paddingVertical: 6,
    },
    activeBadge: {
      backgroundColor: colors.success + "18",
    },
    inactiveBadge: {
      backgroundColor: colors.danger + "18",
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 5,
    },
    statusText: {
      fontSize: 10,
      fontWeight: "800",
    },
    productBottom: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 15,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    categoryText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: "600",
    },
    expandText: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: "800",
    },
    details: {
      marginTop: 13,
      gap: 7,
    },
    detailDivider: {
      height: 1,
      backgroundColor: colors.border,
      marginBottom: 5,
    },
    detailLabel: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: "700",
      marginTop: 5,
    },
    detailValue: {
      color: colors.textPrimary || colors.text,
      fontSize: 12,
      lineHeight: 19,
    },
    actionRow: {
      flexDirection: "row",
      gap: 9,
      marginTop: 13,
    },
    actionButton: {
      flex: 1,
    },
    secondaryAction: {
      marginTop: 10,
    },
    variantPanel: {
      marginTop: 9,
      padding: 15,
      backgroundColor: colors.glassSurface || colors.surface,
      borderColor: colors.glassBorder || colors.border,
    },
    variantHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 14,
    },
    variantTitle: {
      color: colors.textPrimary || colors.text,
      fontSize: 15,
      fontWeight: "800",
    },
    variantSubtitle: {
      color: colors.textSecondary,
      fontSize: 11,
      marginTop: 3,
    },
    closeText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: "800",
      padding: 6,
    },
    emptyVariantText: {
      color: colors.textSecondary,
      fontSize: 12,
      textAlign: "center",
      marginTop: 18,
      marginBottom: 5,
    },
    variantList: {
      gap: 12,
      marginTop: 15,
    },
    variantItem: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 15,
      padding: 13,
      backgroundColor: colors.surfaceSecondary || colors.surface,
    },
    variantItemTop: {
      flexDirection: "row",
      alignItems: "center",
    },
    variantSku: {
      color: colors.textPrimary || colors.text,
      fontSize: 13,
      fontWeight: "800",
    },
    variantMeta: {
      color: colors.textSecondary,
      fontSize: 10,
      marginTop: 4,
    },
    variantStatus: {
      fontSize: 10,
      fontWeight: "800",
      textTransform: "capitalize",
    },
    priceRow: {
      flexDirection: "row",
      gap: 20,
      marginTop: 12,
      marginBottom: 8,
    },
    priceItem: {
      flex: 1,
    },
    priceValue: {
      color: colors.textPrimary || colors.text,
      fontSize: 14,
      fontWeight: "800",
      marginTop: 3,
    },
    stateCard: {
      alignItems: "center",
      gap: 12,
      paddingVertical: 28,
    },
    stateIcon: {
      color: colors.primary,
      fontSize: 34,
      fontWeight: "800",
    },
    stateTitle: {
      color: colors.textPrimary || colors.text,
      fontSize: 16,
      fontWeight: "800",
      textAlign: "center",
    },
    stateText: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 19,
      textAlign: "center",
    },
    footerNote: {
      color: colors.textSecondary,
      fontSize: 10,
      textAlign: "center",
      marginTop: 22,
    },
    modalOverlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.58)",
    },
    modalCard: {
      maxHeight: "90%",
      paddingHorizontal: 20,
      paddingTop: 22,
      paddingBottom: Platform.OS === "ios" ? 32 : 22,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.glassBorder || colors.border,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 20,
    },
    modalTitle: {
      color: colors.textPrimary || colors.text,
      fontSize: 20,
      fontWeight: "800",
    },
    modalSubtitle: {
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 4,
    },
    formField: {
      marginBottom: 15,
    },
    formLabel: {
      color: colors.textPrimary || colors.text,
      fontSize: 12,
      fontWeight: "700",
      marginBottom: 7,
    },
    formInput: {
      minHeight: 48,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.glassSurface || colors.surface,
      paddingHorizontal: 13,
      paddingVertical: 11,
      color: colors.textPrimary || colors.text,
      fontSize: 13,
    },
    multilineInput: {
      minHeight: 95,
      textAlignVertical: "top",
    },
    formHint: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 17,
      marginBottom: 16,
    },
    attributeSection: {
      marginBottom: 18,
      padding: 14,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.glassSurface || colors.surface,
    },
    attributeHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 14,
    },
    attributeTitle: {
      color: colors.textPrimary || colors.text,
      fontSize: 14,
      fontWeight: "800",
    },
    attributeSubtitle: {
      color: colors.textSecondary,
      fontSize: 10,
      marginTop: 4,
    },
    addAttributeButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderRadius: 12,
    },
    addAttributeText: {
      color: "#FFFFFF",
      fontSize: 11,
      fontWeight: "800",
    },
    attributeCard: {
      padding: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 10,
      gap: 10,
    },
    attributeCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    attributeNumber: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1,
    },
    removeAttributeText: {
      color: colors.danger,
      fontSize: 11,
      fontWeight: "700",
    },
    attributeTypes: {
      flexDirection: "row",
      gap: 7,
    },
    attributeType: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: 10,
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary || colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    attributeTypeSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    attributeTypeText: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: "700",
    },
    attributeTypeTextSelected: {
      color: "#FFFFFF",
    },
    booleanRow: {
      flexDirection: "row",
      gap: 9,
    },
    booleanOption: {
      flex: 1,
      padding: 12,
      borderRadius: 10,
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary || colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    booleanSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    booleanText: {
      color: colors.textPrimary || colors.text,
      fontSize: 12,
      fontWeight: "700",
    },
    attributeEmpty: {
      color: colors.textSecondary,
      fontSize: 11,
      textAlign: "center",
      paddingVertical: 15,
    },
  });
}
