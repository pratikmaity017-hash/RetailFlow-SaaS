import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Package,
  UserRound,
  CheckCircle2,
} from "lucide-react";

import Skeleton from "../../../shared/components/Skeleton";

import { createSale } from "../salesService";
import { getProducts, getProductVariants } from "../../products/productService";
import { getVariantInventory } from "../../inventory/inventoryService";
import { getCustomers } from "../../customers/customerService";
import { getUserOrganizations } from "../../organization/organizationService";

import "./create-sale.css";

const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";

function formatCurrency(amount, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback;
}

export default function CreateSalePage() {
  const navigate = useNavigate();

  const [organizationId, setOrganizationId] = useState(
    () => localStorage.getItem(ORGANIZATION_STORAGE_KEY) || "",
  );

  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [notes, setNotes] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPOSData() {
      try {
        setIsLoading(true);
        setError("");

        const organizationResponse = await getUserOrganizations();
        const organizations = organizationResponse?.data?.organizations || [];

        const savedId = localStorage.getItem(ORGANIZATION_STORAGE_KEY);
        const selectedOrganization = organizations.find(
          (item) => item.organization?.id === savedId,
        );

        const activeOrganizationId =
          selectedOrganization?.organization?.id ||
          organizations[0]?.organization?.id;

        if (!activeOrganizationId) {
          throw new Error("No active organization is available.");
        }

        localStorage.setItem(ORGANIZATION_STORAGE_KEY, activeOrganizationId);

        const [productResponse, customerResponse] = await Promise.all([
          getProducts(activeOrganizationId),
          getCustomers(activeOrganizationId, { limit: 100 }),
        ]);

        const availableProducts = (
          productResponse?.data?.products || []
        ).filter((product) => product.status === "active");

        const customerData = customerResponse?.data?.customers || [];

        const variantGroups = await Promise.all(
          availableProducts.map(async (product) => {
            const response = await getProductVariants(
              activeOrganizationId,
              product._id,
            );

            const variants = (response?.data?.variants || []).filter(
              (variant) => variant.status === "active",
            );

            return Promise.all(
              variants.map(async (variant) => {
                let stock = 0;

                try {
                  const inventoryResponse = await getVariantInventory(
                    activeOrganizationId,
                    product._id,
                    variant._id,
                  );
                  stock = Number(inventoryResponse?.data?.quantity ?? 0);
                } catch {
                  stock = 0;
                }

                return {
                  ...variant,
                  productId: product._id,
                  productName: product.name,
                  stock,
                };
              }),
            );
          }),
        );

        if (!active) return;

        setOrganizationId(activeOrganizationId);
        setProducts(variantGroups.flat());
        setCustomers(customerData);
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err, "Unable to load POS data."));
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadPOSData();

    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !query ||
        product.productName?.toLowerCase().includes(query) ||
        product.sku?.toLowerCase().includes(query) ||
        product.barcode?.toLowerCase().includes(query);

      return matchesSearch && product.stock > 0;
    });
  }, [products, search]);

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (total, item) => total + item.sellingPrice * item.quantity,
        0,
      ),
    [cart],
  );

  function addToCart(product) {
    setError("");

    setCart((current) => {
      const existing = current.find((item) => item._id === product._id);

      if (existing) {
        if (existing.quantity + 1 > product.stock) {
          setError(
            `Only ${product.stock} units are available for ${product.productName}.`,
          );
          return current;
        }

        return current.map((item) =>
          item._id === product._id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }

      return [
        ...current,
        {
          ...product,
          quantity: 1,
        },
      ];
    });
  }

  function updateQuantity(variantId, value) {
    const quantity = Number(value);

    if (!Number.isFinite(quantity) || quantity <= 0) return;

    setCart((current) =>
      current.map((item) =>
        item._id === variantId
          ? {
              ...item,
              quantity: Math.min(item.stock, quantity),
            }
          : item,
      ),
    );
  }

  function removeFromCart(variantId) {
    setCart((current) => current.filter((item) => item._id !== variantId));
  }

  async function handleCreateSale(event) {
    event.preventDefault();

    if (!organizationId) {
      setError("Select an organization before creating a sale.");
      return;
    }

    if (cart.length === 0) {
      setError("Add at least one product to the cart.");
      return;
    }

    const invalidItem = cart.find(
      (item) =>
        !Number.isFinite(item.quantity) ||
        item.quantity <= 0 ||
        item.quantity > item.stock,
    );

    if (invalidItem) {
      setError(`Invalid quantity for ${invalidItem.productName}.`);
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");
      setSuccess("");

      const saleData = {
        ...(customerId ? { customerId } : {}),
        items: cart.map((item) => ({
          variantId: item._id,
          quantity: item.quantity,
        })),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      };

      const response = await createSale(organizationId, saleData);
      const createdSale = response?.data?.sale;

      if (!createdSale?._id) {
        throw new Error("Sale was created, but its ID was not returned.");
      }

      setSuccess("Sale created successfully.");
      navigate(`/sales/${createdSale._id}`, {
        state: { successMessage: "Sale created successfully." },
      });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create sale."));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <main className="create-sale-page">
        <header className="create-sale-header">
          <div>
            <Skeleton width="150px" height="12px" />
            <div style={{ marginTop: 12 }}>
              <Skeleton width="190px" height="32px" />
            </div>
            <div style={{ marginTop: 10 }}>
              <Skeleton width="280px" height="16px" />
            </div>
          </div>
          <Skeleton width="130px" height="42px" />
        </header>

        <div className="create-sale-layout">
          <section className="create-sale-products-panel">
            <Skeleton width="120px" height="20px" />
            <div style={{ marginTop: 20 }}>
              <Skeleton width="100%" height="45px" />
            </div>
            <div className="create-sale-loading-grid">
              {Array.from({ length: 6 }).map((_, index) => (
                <div className="create-sale-loading-card" key={index}>
                  <Skeleton width="38px" height="38px" />
                  <div>
                    <Skeleton width="130px" height="14px" />
                    <Skeleton width="85px" height="12px" />
                    <Skeleton width="65px" height="14px" />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <aside className="create-sale-cart-panel">
            <Skeleton width="130px" height="20px" />
            <div style={{ marginTop: 22 }}>
              <Skeleton width="100%" height="42px" />
            </div>
            <div style={{ marginTop: 20 }}>
              <Skeleton width="100%" height="100px" />
            </div>
            <div style={{ marginTop: 20 }}>
              <Skeleton width="100%" height="45px" />
            </div>
          </aside>
        </div>
      </main>
    );
  }

  return (
    <main className="create-sale-page">
      <header className="create-sale-header">
        <div>
          <Link to="/sales" className="create-sale-back">
            <ArrowLeft size={17} /> Back to Sales
          </Link>
          <p className="create-sale-eyebrow">SALES MANAGEMENT</p>
          <h1>Create Sale</h1>
          <p>Choose products, add quantities and create a transaction.</p>
        </div>

        <button
          type="submit"
          form="create-sale-form"
          className="create-sale-submit"
          disabled={isSubmitting || cart.length === 0}
        >
          <CheckCircle2 size={18} />
          {isSubmitting ? "Creating Sale..." : "Create Sale"}
        </button>
      </header>

      {error && (
        <div className="create-sale-alert error" role="alert">
          {error}
          <button type="button" onClick={() => setError("")}>
            Dismiss
          </button>
        </div>
      )}

      {success && (
        <div className="create-sale-alert success" role="status">
          <CheckCircle2 size={17} /> {success}
        </div>
      )}

      <div className="create-sale-layout">
        <section className="create-sale-products-panel">
          <div className="create-sale-panel-heading">
            <div>
              <h2>Products</h2>
              <p>{filteredProducts.length} available variants</p>
            </div>
            <Package size={21} />
          </div>

          <div className="create-sale-search">
            <Search size={18} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search product, SKU or barcode..."
            />
          </div>

          {filteredProducts.length === 0 ? (
            <div className="create-sale-empty">
              <Package size={28} />
              <h3>No products available</h3>
              <p>
                {products.length === 0
                  ? "Add active product variants and stock before creating a sale."
                  : "No matching in-stock variants were found."}
              </p>
            </div>
          ) : (
            <div className="create-sale-product-grid">
              {filteredProducts.map((product) => (
                <article className="create-sale-product-card" key={product._id}>
                  <div className="create-sale-product-icon">
                    <Package size={20} />
                  </div>
                  <div className="create-sale-product-info">
                    <h3>{product.productName}</h3>
                    <span>SKU: {product.sku || "—"}</span>
                    <span className="create-sale-stock">
                      {product.stock} in stock
                    </span>
                    <strong>{formatCurrency(product.sellingPrice)}</strong>
                  </div>
                  <button
                    type="button"
                    className="create-sale-add-button"
                    onClick={() => addToCart(product)}
                    aria-label={`Add ${product.productName}`}
                  >
                    <Plus size={18} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <aside className="create-sale-cart-panel">
          <div className="create-sale-panel-heading">
            <div>
              <h2>Current Sale</h2>
              <p>{cart.length} different items</p>
            </div>
            <ShoppingCart size={21} />
          </div>

          <form id="create-sale-form" onSubmit={handleCreateSale}>
            <label className="create-sale-field">
              <span>
                <UserRound size={15} /> Customer
              </span>
              <select
                value={customerId}
                onChange={(event) => setCustomerId(event.target.value)}
              >
                <option value="">Walk-in Customer</option>
                {customers
                  .filter((customer) => customer.status === "active")
                  .map((customer) => (
                    <option key={customer._id} value={customer._id}>
                      {customer.name}
                      {customer.phone ? ` — ${customer.phone}` : ""}
                    </option>
                  ))}
              </select>
            </label>

            <div className="create-sale-cart-items">
              {cart.length === 0 ? (
                <div className="create-sale-cart-empty">
                  <ShoppingCart size={27} />
                  <p>Your cart is empty</p>
                  <span>Add products to start a sale.</span>
                </div>
              ) : (
                cart.map((item) => (
                  <article className="create-sale-cart-item" key={item._id}>
                    <div className="create-sale-cart-item-info">
                      <strong>{item.productName}</strong>
                      <span>{item.sku || "—"}</span>
                      <b>{formatCurrency(item.sellingPrice)}</b>
                    </div>

                    <div className="create-sale-quantity">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item._id, item.quantity - 1)
                        }
                        disabled={item.quantity <= 1}
                        aria-label="Decrease quantity"
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="number"
                        min="1"
                        max={item.stock}
                        step="0.001"
                        value={item.quantity}
                        onChange={(event) =>
                          updateQuantity(item._id, event.target.value)
                        }
                        aria-label={`${item.productName} quantity`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item._id, item.quantity + 1)
                        }
                        disabled={item.quantity >= item.stock}
                        aria-label="Increase quantity"
                      >
                        <Plus size={14} />
                      </button>
                    </div>

                    <strong className="create-sale-line-total">
                      {formatCurrency(item.sellingPrice * item.quantity)}
                    </strong>

                    <button
                      type="button"
                      className="create-sale-remove"
                      onClick={() => removeFromCart(item._id)}
                      aria-label={`Remove ${item.productName}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </article>
                ))
              )}
            </div>

            <label className="create-sale-field">
              <span>Sale Notes (Optional)</span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                maxLength="1000"
                rows="3"
                placeholder="Add any notes for this sale..."
              />
            </label>

            <div className="create-sale-total">
              <span>Estimated Total</span>
              <strong>{formatCurrency(subtotal)}</strong>
            </div>

            <p className="create-sale-price-note">
              Final prices and totals are calculated by the server.
            </p>

            <button
              type="submit"
              className="create-sale-submit"
              disabled={isSubmitting || cart.length === 0}
            >
              <CheckCircle2 size={18} />
              {isSubmitting ? "Creating Sale..." : "Create Sale"}
            </button>
          </form>
        </aside>
      </div>
    </main>
  );
}
