import React, { useCallback, useEffect, useMemo, useState } from "react";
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
import { useLocalSearchParams, useRouter } from "expo-router";

import AppScreen from "../../../components/layout/AppScreen";
import AppHeader from "../../../components/layout/AppHeader";
import AppCard from "../../../components/ui/AppCard";
import AppButton from "../../../components/ui/AppButton";
import {
  PremiumConfirmDialog,
  PremiumToast,
} from "../../../components/ui/PremiumActionFeedback";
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

// Keeps product list data when navigating between product screens.
const productListCache = new Map();

function updateCachedProduct(organizationId, productId, changes) {
  if (!organizationId || !productListCache.has(organizationId)) return;

  const cachedProducts = productListCache.get(organizationId);

  productListCache.set(
    organizationId,
    cachedProducts.map((product) =>
      product._id === productId ? { ...product, ...changes } : product,
    ),
  );
}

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

function money(value) {
  return `₹${Number(value || 0).toFixed(2)}`;
}

function useScreenStyles() {
  const { colors, isDark } = useAppTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        screen: { flex: 1 },
        content: { padding: 18, paddingBottom: 36, gap: 16 },
        hero: {
          padding: 20,
          borderRadius: 25,
          backgroundColor: colors.glassSurface || colors.surface,
          borderWidth: 1,
          borderColor: colors.glassBorder || colors.border,
          gap: 9,
          overflow: "hidden",
        },
        eyebrow: {
          color: colors.primary,
          fontSize: 10,
          fontWeight: "900",
          letterSpacing: 2,
        },
        heroTitle: {
          color: colors.textPrimary || colors.text,
          fontSize: 25,
          fontWeight: "900",
        },
        subtitle: {
          color: colors.textSecondary,
          fontSize: 13,
          lineHeight: 20,
        },
        heading: {
          color: colors.textPrimary || colors.text,
          fontSize: 19,
          fontWeight: "800",
        },
        body: {
          color: colors.textPrimary || colors.text,
          fontSize: 14,
          lineHeight: 21,
        },
        muted: {
          color: colors.textSecondary,
          fontSize: 12,
          lineHeight: 18,
        },
        label: {
          color: colors.textSecondary,
          fontSize: 11,
          fontWeight: "800",
          marginBottom: 7,
          textTransform: "uppercase",
          letterSpacing: 0.7,
        },
        input: {
          minHeight: 49,
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: 12,
          color: colors.textPrimary || colors.text,
          backgroundColor: colors.inputBackground || colors.surface,
          borderWidth: 1,
          borderColor: colors.glassBorder || colors.border,
          fontSize: 14,
        },
        multiline: { minHeight: 100, textAlignVertical: "top" },
        field: { gap: 5, marginBottom: 14 },
        row: { flexDirection: "row", alignItems: "center", gap: 10 },
        spread: {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        },
        chip: {
          paddingHorizontal: 11,
          paddingVertical: 7,
          borderRadius: 30,
          backgroundColor: colors.primary + "18",
        },
        chipText: { color: colors.primary, fontSize: 11, fontWeight: "800" },
        divider: {
          height: 1,
          backgroundColor: colors.glassBorder || colors.border,
          marginVertical: 13,
        },
        statBox: {
          flex: 1,
          padding: 13,
          borderRadius: 16,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.glassBorder || colors.border,
        },
        statValue: {
          color: colors.textPrimary || colors.text,
          fontSize: 21,
          fontWeight: "900",
        },
        statLabel: { color: colors.textSecondary, fontSize: 10, marginTop: 4 },
        statusActive: { color: colors.success || "#16A36A", fontWeight: "800" },
        statusInactive: {
          color: colors.danger || "#E05252",
          fontWeight: "800",
        },
        search: {
          borderWidth: 1,
          borderColor: colors.glassBorder || colors.border,
          borderRadius: 15,
          paddingHorizontal: 14,
          paddingVertical: 12,
          color: colors.textPrimary || colors.text,
          backgroundColor: colors.glassSurface || colors.surface,
        },
        modalOverlay: {
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "rgba(0,0,0,0.62)",
        },
        modalCard: {
          maxHeight: "92%",
          padding: 20,
          paddingBottom: 30,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          backgroundColor: colors.background,
          borderWidth: 1,
          borderColor: colors.glassBorder || colors.border,
        },
        modalTitle: {
          color: colors.textPrimary || colors.text,
          fontSize: 21,
          fontWeight: "900",
        },
        attributeCard: {
          padding: 13,
          borderRadius: 17,
          backgroundColor: colors.glassSurface || colors.surface,
          borderWidth: 1,
          borderColor: colors.glassBorder || colors.border,
          gap: 10,
          marginBottom: 10,
        },
        typeButton: {
          flex: 1,
          padding: 9,
          alignItems: "center",
          borderRadius: 10,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.glassBorder || colors.border,
        },
        typeSelected: {
          backgroundColor: colors.primary + "22",
          borderColor: colors.primary,
        },
        typeText: {
          color: colors.textSecondary,
          fontSize: 11,
          fontWeight: "800",
        },
        typeTextSelected: { color: colors.primary },
        empty: {
          padding: 24,
          alignItems: "center",
          gap: 8,
        },
        actionRow: { flexDirection: "row", gap: 10 },
        action: { flex: 1 },
      }),
    [colors, isDark],
  );

  return { colors, styles };
}

function Field({ label, value, onChangeText, styles, colors, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, props.multiline && styles.multiline]}
        {...props}
      />
    </View>
  );
}

function ProductFormModal({
  visible,
  product,
  onClose,
  onSaved,
  organizationId,
}) {
  const { colors, styles } = useScreenStyles();
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(
      product
        ? {
            name: product.name || "",
            description: product.description || "",
            category: product.category || "",
            brand: product.brand || "",
          }
        : EMPTY_PRODUCT,
    );
  }, [product, visible]);

  const change = (key, value) => setForm((old) => ({ ...old, [key]: value }));

  async function save() {
    const name = form.name.trim();

    if (name.length < 2) {
      Alert.alert("Invalid product name", "Enter at least 2 characters.");
      return;
    }

    const payload = {
      name,
      description: form.description.trim(),
      category: form.category.trim(),
      brand: form.brand.trim(),
    };

    try {
      setSaving(true);

      if (product) {
        await updateProduct(organizationId, product._id, payload);
      } else {
        await createProduct(organizationId, payload);
      }

      onClose();
      await onSaved();
      Alert.alert("Success", product ? "Product updated." : "Product created.");
    } catch (error) {
      Alert.alert("Unable to save product", error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.modalCard}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <View style={styles.spread}>
              <View>
                <Text style={styles.modalTitle}>
                  {product ? "Edit Product" : "Create Product"}
                </Text>
                <Text style={styles.muted}>Catalogue information</Text>
              </View>
              <Pressable onPress={onClose}>
                <Text style={{ color: colors.primary, fontWeight: "800" }}>
                  Close
                </Text>
              </Pressable>
            </View>

            <View style={{ height: 20 }} />
            <Field
              label="Product name *"
              value={form.name}
              onChangeText={(v) => change("name", v)}
              styles={styles}
              colors={colors}
              placeholder="e.g. Premium Cotton Shirt"
            />
            <Field
              label="Brand"
              value={form.brand}
              onChangeText={(v) => change("brand", v)}
              styles={styles}
              colors={colors}
              placeholder="Brand name"
            />
            <Field
              label="Category"
              value={form.category}
              onChangeText={(v) => change("category", v)}
              styles={styles}
              colors={colors}
              placeholder="e.g. Apparel"
            />
            <Field
              label="Description"
              value={form.description}
              onChangeText={(v) => change("description", v)}
              styles={styles}
              colors={colors}
              multiline
              numberOfLines={4}
              placeholder="Describe this product..."
            />

            <Text style={styles.muted}>
              SKU and pricing are managed separately through product variants.
            </Text>
            <View style={{ height: 16 }} />
            <AppButton
              title={product ? "Save Changes" : "Create Product"}
              onPress={save}
              loading={saving}
              disabled={saving}
            />
            <View style={{ height: 10 }} />
            <AppButton
              title="Cancel"
              variant="outline"
              onPress={onClose}
              disabled={saving}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function VariantFormModal({
  visible,
  product,
  variant,
  organizationId,
  onClose,
  onSaved,
}) {
  const { colors, styles } = useScreenStyles();
  const [form, setForm] = useState(EMPTY_VARIANT);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;

    setForm(
      variant
        ? {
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
          }
        : EMPTY_VARIANT,
    );
  }, [variant, visible]);

  const change = (key, value) => setForm((old) => ({ ...old, [key]: value }));

  function updateAttribute(index, key, value) {
    setForm((old) => ({
      ...old,
      attributes: old.attributes.map((item, i) =>
        i === index
          ? {
              ...item,
              [key]: value,
              ...(key === "type" && value === "boolean"
                ? { value: "true" }
                : {}),
            }
          : item,
      ),
    }));
  }

  async function save() {
    const sku = form.sku.trim();
    const costPrice = Number(form.costPrice);
    const sellingPrice = Number(form.sellingPrice);

    if (!sku) {
      Alert.alert("SKU required", "Enter a unique SKU.");
      return;
    }

    if (
      form.costPrice.trim() === "" ||
      form.sellingPrice.trim() === "" ||
      !Number.isFinite(costPrice) ||
      !Number.isFinite(sellingPrice) ||
      costPrice < 0 ||
      sellingPrice < 0
    ) {
      Alert.alert("Invalid price", "Enter valid non-negative prices.");
      return;
    }

    const attributes = {};

    for (const item of form.attributes) {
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
        const value = Number(item.value);
        if (item.value.trim() === "" || !Number.isFinite(value)) {
          Alert.alert("Invalid number", `Enter a valid number for ${key}.`);
          return;
        }
        attributes[key] = value;
      } else if (item.type === "boolean") {
        attributes[key] = item.value === "true";
      } else {
        attributes[key] = item.value;
      }
    }

    const payload = {
      sku,
      barcode: form.barcode.trim() || undefined,
      costPrice,
      sellingPrice,
      attributes,
    };

    try {
      setSaving(true);

      if (variant) {
        await updateProductVariant(
          organizationId,
          product._id,
          variant._id,
          payload,
        );
      } else {
        await createProductVariant(organizationId, product._id, payload);
      }

      onClose();
      await onSaved();
      Alert.alert("Success", variant ? "Variant updated." : "Variant created.");
    } catch (error) {
      Alert.alert("Unable to save variant", error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.modalCard}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <View style={styles.spread}>
              <View>
                <Text style={styles.modalTitle}>
                  {variant ? "Edit Variant" : "New Variant"}
                </Text>
                <Text style={styles.muted}>{product?.name}</Text>
              </View>
              <Pressable onPress={onClose}>
                <Text style={{ color: colors.primary, fontWeight: "800" }}>
                  Close
                </Text>
              </Pressable>
            </View>

            <View style={{ height: 20 }} />
            <Field
              label="SKU *"
              value={form.sku}
              onChangeText={(v) => change("sku", v)}
              styles={styles}
              colors={colors}
              placeholder="e.g. SHIRT-BLK-M"
              autoCapitalize="characters"
            />
            <Field
              label="Barcode"
              value={form.barcode}
              onChangeText={(v) => change("barcode", v)}
              styles={styles}
              colors={colors}
              placeholder="Optional barcode"
              autoCapitalize="none"
            />
            <Field
              label="Cost price (₹) *"
              value={form.costPrice}
              onChangeText={(v) => change("costPrice", v)}
              styles={styles}
              colors={colors}
              keyboardType="decimal-pad"
              placeholder="0.00"
            />
            <Field
              label="Selling price (₹) *"
              value={form.sellingPrice}
              onChangeText={(v) => change("sellingPrice", v)}
              styles={styles}
              colors={colors}
              keyboardType="decimal-pad"
              placeholder="0.00"
            />

            <View style={styles.divider} />
            <View style={styles.spread}>
              <View>
                <Text style={styles.heading}>Variant Attributes</Text>
                <Text style={styles.muted}>Size, colour, weight, etc.</Text>
              </View>
              <Pressable
                onPress={() =>
                  change("attributes", [
                    ...form.attributes,
                    { key: "", value: "", type: "text" },
                  ])
                }
              >
                <Text style={{ color: colors.primary, fontWeight: "900" }}>
                  + Add
                </Text>
              </Pressable>
            </View>

            {form.attributes.map((item, index) => (
              <View key={index} style={styles.attributeCard}>
                <View style={styles.spread}>
                  <Text style={styles.label}>ATTRIBUTE {index + 1}</Text>
                  <Pressable
                    onPress={() =>
                      change(
                        "attributes",
                        form.attributes.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <Text
                      style={{
                        color: colors.danger || "#E05252",
                        fontWeight: "800",
                      }}
                    >
                      Remove
                    </Text>
                  </Pressable>
                </View>

                <TextInput
                  value={item.key}
                  onChangeText={(v) => updateAttribute(index, "key", v)}
                  placeholder="Attribute name (e.g. Size)"
                  placeholderTextColor={colors.textSecondary}
                  style={styles.input}
                />

                <View style={styles.row}>
                  {["text", "number", "boolean"].map((type) => (
                    <Pressable
                      key={type}
                      onPress={() => updateAttribute(index, "type", type)}
                      style={[
                        styles.typeButton,
                        item.type === type && styles.typeSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.typeText,
                          item.type === type && styles.typeTextSelected,
                        ]}
                      >
                        {type === "boolean" ? "Yes / No" : type}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                {item.type === "boolean" ? (
                  <View style={styles.row}>
                    {["true", "false"].map((value) => (
                      <Pressable
                        key={value}
                        onPress={() => updateAttribute(index, "value", value)}
                        style={[
                          styles.typeButton,
                          item.value === value && styles.typeSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.typeText,
                            item.value === value && styles.typeTextSelected,
                          ]}
                        >
                          {value === "true" ? "Yes" : "No"}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : (
                  <TextInput
                    value={item.value}
                    onChangeText={(v) => updateAttribute(index, "value", v)}
                    placeholder="Attribute value"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType={
                      item.type === "number" ? "decimal-pad" : "default"
                    }
                    style={styles.input}
                  />
                )}
              </View>
            ))}

            {form.attributes.length === 0 && (
              <Text style={styles.muted}>No attributes added yet.</Text>
            )}

            <View style={{ height: 18 }} />
            <AppButton
              title={variant ? "Save Variant" : "Create Variant"}
              onPress={save}
              loading={saving}
              disabled={saving}
            />
            <View style={{ height: 10 }} />
            <AppButton
              title="Cancel"
              variant="outline"
              onPress={onClose}
              disabled={saving}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ---------------- PRODUCTS LIST ---------------- */

export function ProductsListScreen() {
  const router = useRouter();
  const { colors, styles } = useScreenStyles();

  const [organizationId, setOrganizationId] = useState("");
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const [actionDialog, setActionDialog] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (type, title, message) => {
    setToast({ type, title, message, id: Date.now() });
  };

  const load = useCallback(async (id, refresh = false) => {
    if (!id) {
      setLoading(false);
      return;
    }

    // Use cached products when returning from another screen.
    if (!refresh && productListCache.has(id)) {
      setProducts(productListCache.get(id));
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const response = await getProducts(id);
      const list = response?.data?.products || [];

      productListCache.set(id, list);
      setProducts(list);
    } catch (error) {
      Alert.alert("Unable to load products", error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        const id = await getSelectedOrganizationId();
        if (!mounted) return;
        setOrganizationId(id || "");
        if (id) await load(id);
        else setLoading(false);
      } catch (error) {
        if (mounted) {
          setLoading(false);
          Alert.alert("Organization error", error.message);
        }
      }
    }

    init();
    return () => {
      mounted = false;
    };
  }, [load]);

  const filtered = products.filter((product) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      product.name?.toLowerCase().includes(q) ||
      product.brand?.toLowerCase().includes(q) ||
      product.category?.toLowerCase().includes(q);

    return matchesSearch && (filter === "all" || product.status === filter);
  });

  const active = products.filter((p) => p.status === "active").length;
  const inactive = products.filter((p) => p.status === "inactive").length;

  return (
    <AppScreen padding={0} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(organizationId, true)}
            tintColor={colors.primary}
          />
        }
      >
        <AppHeader
          title="Products"
          subtitle="Your organization's product catalogue"
        />

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>PRODUCT MANAGEMENT</Text>
          <Text style={styles.heroTitle}>Catalogue overview</Text>
          <Text style={styles.subtitle}>
            Manage products, pricing variants and catalogue information.
          </Text>
          <View style={[styles.row, { marginTop: 12 }]}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{products.length}</Text>
              <Text style={styles.statLabel}>TOTAL</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{active}</Text>
              <Text style={styles.statLabel}>ACTIVE</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{inactive}</Text>
              <Text style={styles.statLabel}>INACTIVE</Text>
            </View>
          </View>
        </View>

        <AppButton
          title="+  Add New Product"
          onPress={() => setModalVisible(true)}
        />

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, brand or category..."
          placeholderTextColor={colors.textSecondary}
          style={styles.search}
        />

        <View style={styles.row}>
          {["all", "active", "inactive"].map((item) => (
            <Pressable
              key={item}
              onPress={() => setFilter(item)}
              style={[
                styles.chip,
                filter === item && { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  filter === item && { color: "#FFFFFF" },
                ]}
              >
                {item.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator color={colors.primary} size="large" />
        ) : filtered.length === 0 ? (
          <AppCard>
            <View style={styles.empty}>
              <Text style={styles.heading}>No products found</Text>
              <Text style={styles.muted}>
                Add a product or change your search filters.
              </Text>
            </View>
          </AppCard>
        ) : (
          filtered.map((product) => (
            <Pressable
              key={product._id}
              onPress={() => router.push(`/products/${product._id}`)}
            >
              <AppCard>
                <View style={styles.spread}>
                  <View style={{ flex: 1, gap: 5 }}>
                    <Text style={styles.heading}>{product.name}</Text>
                    <Text style={styles.muted}>
                      {product.brand || "No brand"} ·{" "}
                      {product.category || "Uncategorized"}
                    </Text>
                  </View>
                  <Text
                    style={
                      product.status === "active"
                        ? styles.statusActive
                        : styles.statusInactive
                    }
                  >
                    {product.status === "active" ? "ACTIVE" : "INACTIVE"}
                  </Text>
                </View>
                {!!product.description && (
                  <Text
                    style={[styles.subtitle, { marginTop: 12 }]}
                    numberOfLines={2}
                  >
                    {product.description}
                  </Text>
                )}
                <View style={styles.divider} />
                <View style={styles.spread}>
                  <Text style={styles.muted}>Open product details</Text>
                  <Text style={{ color: colors.primary, fontWeight: "900" }}>
                    View Details ›
                  </Text>
                </View>
              </AppCard>
            </Pressable>
          ))
        )}
      </ScrollView>

      <ProductFormModal
        visible={modalVisible}
        organizationId={organizationId}
        onClose={() => setModalVisible(false)}
        onSaved={() => load(organizationId)}
      />
    </AppScreen>
  );
}

/* ---------------- PRODUCT DETAILS ---------------- */

export function ProductDetailsScreen() {
  const router = useRouter();
  const { productId } = useLocalSearchParams();
  const { colors, styles } = useScreenStyles();

  const [organizationId, setOrganizationId] = useState("");
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editVisible, setEditVisible] = useState(false);
  const [actionDialog, setActionDialog] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (type, title, message) => {
    setToast({ type, title, message, id: Date.now() });
  };

  const load = useCallback(
    async (orgId) => {
      try {
        setLoading(true);
        const response = await getProducts(orgId);
        const list = response?.data?.products || [];
        const found = list.find((item) => item._id === productId);
        setProduct(found || null);
      } catch (error) {
        Alert.alert("Unable to load product", error.message);
      } finally {
        setLoading(false);
      }
    },
    [productId],
  );

  useEffect(() => {
    let mounted = true;

    async function init() {
      const id = await getSelectedOrganizationId();
      if (!mounted) return;
      setOrganizationId(id || "");
      if (id) await load(id);
      else setLoading(false);
    }

    init().catch((error) => {
      setLoading(false);
      Alert.alert("Unable to load product", error.message);
    });

    return () => {
      mounted = false;
    };
  }, [load]);

  function toggleStatus() {
    const isActive = product.status === "active";

    setActionDialog({
      title: isActive ? "Deactivate Product?" : "Activate Product?",
      message: isActive
        ? `Are you sure you want to deactivate ${product.name}?`
        : `Are you sure you want to activate ${product.name}?`,
      confirmLabel: isActive ? "Deactivate" : "Activate",
      danger: isActive,
      nextStatus: isActive ? "inactive" : "active",
    });
  }

  async function confirmProductAction() {
    if (!actionDialog || actionLoading) return;

    const nextStatus = actionDialog.nextStatus;

    try {
      setActionLoading(true);

      if (nextStatus === "inactive") {
        await deactivateProduct(organizationId, product._id);
      } else {
        await updateProduct(organizationId, product._id, {
          status: "active",
        });
      }

      setProduct((current) => ({
        ...current,
        status: nextStatus,
      }));

      updateCachedProduct(organizationId, product._id, {
        status: nextStatus,
      });

      setActionDialog(null);

      showToast(
        "success",
        "Product Updated",
        `Product ${nextStatus} successfully.`,
      );
    } catch (error) {
      setActionDialog(null);
      showToast("error", "Action Failed", error.message);
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <AppScreen>
        <ActivityIndicator size="large" color={colors.primary} />
      </AppScreen>
    );
  }

  if (!product) {
    return (
      <AppScreen>
        <AppButton
          title="‹  Back to Products"
          variant="outline"
          onPress={() => router.back()}
        />
        <View style={styles.empty}>
          <Text style={styles.heading}>Product not found</Text>
          <Text style={styles.muted}>
            This product may have been removed or is unavailable.
          </Text>
        </View>
      </AppScreen>
    );
  }

  return (
    <AppScreen padding={0} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <AppButton
          title="‹  Back to Products"
          variant="outline"
          onPress={() => router.back()}
        />

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>PRODUCT DETAILS</Text>
          <Text style={styles.heroTitle}>{product.name}</Text>
          <Text style={styles.subtitle}>
            {product.brand || "No brand"} ·{" "}
            {product.category || "Uncategorized"}
          </Text>
          <View style={[styles.row, { marginTop: 8 }]}>
            <View style={styles.chip}>
              <Text style={styles.chipText}>
                {product.status?.toUpperCase()}
              </Text>
            </View>
          </View>
        </View>

        <AppCard>
          <Text style={styles.heading}>Product information</Text>
          <View style={styles.divider} />
          <Text style={styles.label}>Description</Text>
          <Text style={styles.body}>
            {product.description || "No description available."}
          </Text>
          <View style={styles.divider} />
          <Text style={styles.label}>Product ID</Text>
          <Text selectable style={styles.muted}>
            {product._id}
          </Text>
          {product.createdAt && (
            <>
              <View style={styles.divider} />
              <Text style={styles.label}>Created</Text>
              <Text style={styles.body}>
                {new Date(product.createdAt).toLocaleDateString()}
              </Text>
            </>
          )}
        </AppCard>

        <AppButton
          title="View Product Variants  →"
          onPress={() => router.push(`/products/${product._id}/variants`)}
        />
        <AppButton
          title="Edit Product"
          variant="outline"
          onPress={() => setEditVisible(true)}
        />
        {product.status === "active" ? (
          <AppButton
            title="Deactivate Product"
            variant="outline"
            onPress={toggleStatus}
          />
        ) : (
          <AppButton title="Activate Product" onPress={toggleStatus} />
        )}
      </ScrollView>

      <PremiumConfirmDialog
        visible={!!actionDialog}
        title={actionDialog?.title}
        message={actionDialog?.message}
        confirmLabel={actionDialog?.confirmLabel}
        danger={actionDialog?.danger}
        loading={actionLoading}
        onCancel={() => {
          if (!actionLoading) setActionDialog(null);
        }}
        onConfirm={confirmProductAction}
      />

      <PremiumToast
        key={toast?.id}
        visible={!!toast}
        type={toast?.type}
        title={toast?.title}
        message={toast?.message}
        onHide={() => setToast(null)}
      />

      <ProductFormModal
        visible={editVisible}
        product={product}
        organizationId={organizationId}
        onClose={() => setEditVisible(false)}
        onSaved={() => load(organizationId)}
      />
    </AppScreen>
  );
}

/* ---------------- PRODUCT VARIANTS ---------------- */

export function ProductVariantsScreen() {
  const router = useRouter();
  const { productId } = useLocalSearchParams();
  const { colors, styles } = useScreenStyles();

  const [organizationId, setOrganizationId] = useState("");
  const [product, setProduct] = useState(null);
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingVariant, setEditingVariant] = useState(null);
  const [actionDialog, setActionDialog] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (type, title, message) => {
    setToast({ type, title, message, id: Date.now() });
  };

  const load = useCallback(
    async (orgId) => {
      try {
        setLoading(true);

        const [productsResponse, variantsResponse] = await Promise.all([
          getProducts(orgId),
          getProductVariants(orgId, productId),
        ]);

        const productList = productsResponse?.data?.products || [];
        setProduct(productList.find((item) => item._id === productId) || null);
        setVariants(variantsResponse?.data?.variants || []);
      } catch (error) {
        Alert.alert("Unable to load variants", error.message);
      } finally {
        setLoading(false);
      }
    },
    [productId],
  );

  useEffect(() => {
    let mounted = true;

    async function init() {
      const id = await getSelectedOrganizationId();
      if (!mounted) return;
      setOrganizationId(id || "");
      if (id) await load(id);
      else setLoading(false);
    }

    init().catch((error) => {
      setLoading(false);
      Alert.alert("Unable to load variants", error.message);
    });

    return () => {
      mounted = false;
    };
  }, [load]);

  function toggleVariant(variant) {
    const isActive = variant.status === "active";

    setActionDialog({
      title: isActive ? "Deactivate Variant?" : "Activate Variant?",
      message: isActive
        ? `Are you sure you want to deactivate SKU ${variant.sku}?`
        : `Are you sure you want to activate SKU ${variant.sku}?`,
      confirmLabel: isActive ? "Deactivate" : "Activate",
      danger: isActive,
      variant,
      nextStatus: isActive ? "inactive" : "active",
    });
  }

  async function confirmVariantAction() {
    if (!actionDialog?.variant || actionLoading) return;

    const variant = actionDialog.variant;
    const nextStatus = actionDialog.nextStatus;

    try {
      setActionLoading(true);

      if (nextStatus === "inactive") {
        await deactivateProductVariant(organizationId, productId, variant._id);
      } else {
        await updateProductVariant(organizationId, productId, variant._id, {
          status: "active",
        });
      }

      setVariants((current) =>
        current.map((item) =>
          item._id === variant._id ? { ...item, status: nextStatus } : item,
        ),
      );

      setActionDialog(null);

      showToast(
        "success",
        "Variant Updated",
        `Variant ${nextStatus} successfully.`,
      );
    } catch (error) {
      setActionDialog(null);
      showToast("error", "Action Failed", error.message);
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <AppScreen>
        <ActivityIndicator size="large" color={colors.primary} />
      </AppScreen>
    );
  }

  if (!product) {
    return (
      <AppScreen>
        <AppButton
          title="‹  Back"
          variant="outline"
          onPress={() => router.back()}
        />
        <Text style={styles.heading}>Product not found</Text>
      </AppScreen>
    );
  }

  return (
    <AppScreen padding={0} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <AppButton
          title="‹  Back to Product"
          variant="outline"
          onPress={() => router.back()}
        />

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>PRODUCT VARIANTS</Text>
          <Text style={styles.heroTitle}>{product.name}</Text>
          <Text style={styles.subtitle}>
            Manage SKUs, barcodes, prices and attributes.
          </Text>
          <View style={[styles.row, { marginTop: 10 }]}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{variants.length}</Text>
              <Text style={styles.statLabel}>TOTAL VARIANTS</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>
                {variants.filter((v) => v.status === "active").length}
              </Text>
              <Text style={styles.statLabel}>ACTIVE</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>
                {variants.filter((v) => v.status === "inactive").length}
              </Text>
              <Text style={styles.statLabel}>INACTIVE</Text>
            </View>
          </View>
        </View>

        <AppButton
          title="+  Add Variant"
          onPress={() => {
            setEditingVariant(null);
            setModalVisible(true);
          }}
          disabled={product.status !== "active"}
        />

        {variants.length === 0 ? (
          <AppCard>
            <View style={styles.empty}>
              <Text style={styles.heading}>No variants yet</Text>
              <Text style={styles.muted}>
                Add the first variant for this product.
              </Text>
            </View>
          </AppCard>
        ) : (
          variants.map((variant) => (
            <AppCard key={variant._id}>
              <View style={styles.spread}>
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={styles.heading}>{variant.sku}</Text>
                  <Text style={styles.muted}>
                    {variant.barcode || "No barcode"}
                  </Text>
                </View>
                <Text
                  style={
                    variant.status === "active"
                      ? styles.statusActive
                      : styles.statusInactive
                  }
                >
                  {variant.status?.toUpperCase()}
                </Text>
              </View>

              <View style={styles.divider} />
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Cost price</Text>
                  <Text style={styles.heading}>{money(variant.costPrice)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Selling price</Text>
                  <Text style={styles.heading}>
                    {money(variant.sellingPrice)}
                  </Text>
                </View>
              </View>

              {Object.keys(variant.attributes || {}).length > 0 && (
                <>
                  <View style={styles.divider} />
                  <Text style={styles.label}>Attributes</Text>
                  <View style={styles.row}>
                    {Object.entries(variant.attributes).map(([key, value]) => (
                      <View key={key} style={styles.chip}>
                        <Text style={styles.chipText}>
                          {key}: {String(value)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </>
              )}

              <View style={styles.divider} />
              <View style={styles.actionRow}>
                <View style={styles.action}>
                  <AppButton
                    title="Edit"
                    variant="outline"
                    onPress={() => {
                      setEditingVariant(variant);
                      setModalVisible(true);
                    }}
                  />
                </View>
                <View style={styles.action}>
                  {variant.status === "active" ? (
                    <AppButton
                      title="Deactivate"
                      variant="outline"
                      onPress={() => toggleVariant(variant)}
                    />
                  ) : (
                    <AppButton
                      title="Activate"
                      onPress={() => toggleVariant(variant)}
                    />
                  )}
                </View>
              </View>
            </AppCard>
          ))
        )}
      </ScrollView>

      <PremiumConfirmDialog
        visible={!!actionDialog}
        title={actionDialog?.title}
        message={actionDialog?.message}
        confirmLabel={actionDialog?.confirmLabel}
        danger={actionDialog?.danger}
        loading={actionLoading}
        onCancel={() => {
          if (!actionLoading) setActionDialog(null);
        }}
        onConfirm={confirmVariantAction}
      />

      <PremiumToast
        key={toast?.id}
        visible={!!toast}
        type={toast?.type}
        title={toast?.title}
        message={toast?.message}
        onHide={() => setToast(null)}
      />

      <VariantFormModal
        visible={modalVisible}
        product={product}
        variant={editingVariant}
        organizationId={organizationId}
        onClose={() => setModalVisible(false)}
        onSaved={() => load(organizationId)}
      />
    </AppScreen>
  );
}
