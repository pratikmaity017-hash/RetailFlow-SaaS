import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Search,
  Package,
  Plus,
  Minus,
  Trash2,
  Truck,
  CheckCircle2,
  FileText,
} from "lucide-react";

import Skeleton from "../../../shared/components/Skeleton";
import {
  createPurchase,
  orderPurchase,
  receivePurchase,
  cancelPurchase,
} from "../purchaseService";
import { getProducts, getProductVariants } from "../../products/productService";
import { getSuppliers } from "../../suppliers/supplierService";
import { getUserOrganizations } from "../../organization/organizationService";

import "./create-purchase.css";

const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback;
}

function toPaise(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount) || amount < 0) return 0;

  return Math.round(amount * 100);
}

export default function CreatePurchasePage() {
  const [organizationId, setOrganizationId] = useState(
    () => localStorage.getItem(ORGANIZATION_STORAGE_KEY) || "",
  );

  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [cart, setCart] = useState([]);

  const [search, setSearch] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(() =>
    new Date().toLocaleDateString("en-CA"),
  );
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [notes, setNotes] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdPurchaseId, setCreatedPurchaseId] = useState("");
  const [isOrdering, setIsOrdering] = useState(false);
  const [purchaseItems, setPurchaseItems] = useState([]);
  const [isReceiving, setIsReceiving] = useState(false);
  const [purchaseStatus, setPurchaseStatus] = useState("draft");
  const [receiveQuantities, setReceiveQuantities] = useState({});
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPurchaseData() {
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

        const [productResponse, supplierResponse] = await Promise.all([
          getProducts(activeOrganizationId),
          getSuppliers(activeOrganizationId, { limit: 100 }),
        ]);

        const availableProducts = (
          productResponse?.data?.products || []
        ).filter((product) => product.status === "active");

        const supplierData = (supplierResponse?.data?.suppliers || []).filter(
          (supplier) => supplier.status === "active",
        );

        const variantGroups = await Promise.all(
          availableProducts.map(async (product) => {
            const response = await getProductVariants(
              activeOrganizationId,
              product._id,
            );

            const variants = (response?.data?.variants || []).filter(
              (variant) => variant.status === "active",
            );

            return variants.map((variant) => ({
              ...variant,
              productId: product._id,
              productName: product.name,
            }));
          }),
        );

        if (!active) return;

        setOrganizationId(activeOrganizationId);
        setProducts(variantGroups.flat());
        setSuppliers(supplierData);
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err, "Unable to load purchase data."));
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadPurchaseData();

    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      return (
        !query ||
        product.productName?.toLowerCase().includes(query) ||
        product.sku?.toLowerCase().includes(query) ||
        product.barcode?.toLowerCase().includes(query)
      );
    });
  }, [products, search]);

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (total, item) => total + item.quantity * Number(item.unitCost || 0),
        0,
      ),
    [cart],
  );

  const discountTotal = useMemo(
    () => cart.reduce((total, item) => total + Number(item.discount || 0), 0),
    [cart],
  );

  const taxTotal = useMemo(
    () => cart.reduce((total, item) => total + Number(item.tax || 0), 0),
    [cart],
  );

  const grandTotal = Math.max(0, subtotal - discountTotal + taxTotal);

  function addToCart(product) {
    setError("");
    setSuccess("");

    setCart((current) => {
      const existing = current.find((item) => item._id === product._id);

      if (existing) {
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
          unitCost: Number(product.costPrice || 0),
          discount: 0,
          tax: 0,
        },
      ];
    });
  }

  function updateCartItem(variantId, field, value) {
    setError("");
    setSuccess("");

    setCart((current) =>
      current.map((item) => {
        if (item._id !== variantId) return item;

        const number = Number(value);

        if (!Number.isFinite(number) || number < 0) return item;

        if (field === "quantity" && number === 0) return item;

        return { ...item, [field]: number };
      }),
    );
  }

  function removeFromCart(variantId) {
    setCart((current) => current.filter((item) => item._id !== variantId));
  }

  async function handleCreatePurchase(event) {
    event.preventDefault();

    if (!organizationId) {
      setError("Select an organization before creating a purchase.");
      return;
    }

    if (!supplierId) {
      setError("Please select a supplier.");
      return;
    }

    if (cart.length === 0) {
      setError("Add at least one product to the purchase.");
      return;
    }

    if (!purchaseDate) {
      setError("Please select a purchase date.");
      return;
    }

    const invalidItem = cart.find((item) => {
      return (
        !Number.isFinite(item.quantity) ||
        item.quantity <= 0 ||
        Number(item.quantity.toFixed(3)) !== item.quantity ||
        !Number.isFinite(item.unitCost) ||
        item.unitCost < 0 ||
        !Number.isFinite(item.discount) ||
        item.discount < 0 ||
        !Number.isFinite(item.tax) ||
        item.tax < 0 ||
        toPaise(item.discount) >
          Math.round(item.quantity * toPaise(item.unitCost))
      );
    });

    if (invalidItem) {
      setError(
        `Please check the quantity or amounts for ${invalidItem.productName}.`,
      );
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");
      setSuccess("");

      const purchaseData = {
        supplierId,
        purchaseDate,
        items: cart.map((item) => ({
          productId: item.productId,
          variantId: item._id,
          quantity: item.quantity,
          unitCostPaise: toPaise(item.unitCost),
          discountPaise: toPaise(item.discount),
          taxPaise: toPaise(item.tax),
        })),
        ...(invoiceNumber.trim()
          ? { supplierInvoiceNumber: invoiceNumber.trim() }
          : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      };

      const response = await createPurchase(organizationId, purchaseData);

      const createdPurchase = response?.data?.purchase;

      const createdItems = response?.data?.items || [];

      if (!createdPurchase?._id) {
        throw new Error("Purchase was created, but its ID was not returned.");
      }
      setPurchaseItems(createdItems);
      setPurchaseStatus("draft");

      setReceiveQuantities(
        Object.fromEntries(
          createdItems.map((item) => [
            item._id,
            Number((item.orderedQuantity - item.receivedQuantity).toFixed(3)),
          ]),
        ),
      );

      setCreatedPurchaseId(createdPurchase._id);
      setSuccess(
        `Purchase created successfully. Reference: ${createdPurchase._id}`,
      );
      setCart([]);
      setSupplierId("");
      setInvoiceNumber("");
      setNotes("");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create purchase."));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleMarkAsOrdered() {
    if (!organizationId || !createdPurchaseId) return;

    try {
      setIsOrdering(true);
      setError("");

      const response = await orderPurchase(organizationId, createdPurchaseId);

      setSuccess(
        response?.message || "Purchase marked as ordered successfully.",
      );

      setPurchaseStatus("ordered");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to order purchase."));
    } finally {
      setIsOrdering(false);
    }
  }

  async function handleReceivePurchase() {
    if (!organizationId || !createdPurchaseId) return;

    const receivingItems = purchaseItems
      .map((item) => ({
        purchaseItemId: item._id,
        quantity: Number(receiveQuantities[item._id] || 0),
      }))
      .filter((item) => item.quantity > 0);

    if (!receivingItems.length) {
      setError("Enter a receiving quantity for at least one item.");
      return;
    }

    const invalidItem = receivingItems.find((receivingItem) => {
      const purchaseItem = purchaseItems.find(
        (item) => item._id === receivingItem.purchaseItemId,
      );

      const remaining = Number(
        (purchaseItem.orderedQuantity - purchaseItem.receivedQuantity).toFixed(
          3,
        ),
      );

      return (
        receivingItem.quantity < 0.001 ||
        Number(receivingItem.quantity.toFixed(3)) !== receivingItem.quantity ||
        receivingItem.quantity > remaining
      );
    });

    if (invalidItem) {
      setError(
        "Receiving quantity is invalid or exceeds the pending quantity.",
      );
      return;
    }

    try {
      setIsReceiving(true);
      setError("");

      const response = await receivePurchase(
        organizationId,
        createdPurchaseId,
        receivingItems,
      );

      const updatedItems = response?.data?.items || [];
      const updatedPurchase = response?.data?.purchase;

      setPurchaseItems(updatedItems);
      setPurchaseStatus(updatedPurchase?.status || "partially_received");

      setReceiveQuantities(
        Object.fromEntries(
          updatedItems.map((item) => [
            item._id,
            Number((item.orderedQuantity - item.receivedQuantity).toFixed(3)),
          ]),
        ),
      );

      setSuccess(
        response?.message ||
          "Purchase items received successfully. Inventory updated.",
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to receive purchase items."));
    } finally {
      setIsReceiving(false);
    }
  }

  async function handleCancelPurchase() {
    if (!organizationId || !createdPurchaseId) return;

    if (!cancellationReason.trim()) {
      setError("Please provide a cancellation reason.");
      return;
    }

    try {
      setIsCancelling(true);
      setError("");

      const response = await cancelPurchase(
        organizationId,
        createdPurchaseId,
        cancellationReason.trim(),
      );

      setPurchaseStatus("cancelled");
      setSuccess(response?.message || "Purchase cancelled successfully.");
      setCancellationReason("");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to cancel purchase."));
    } finally {
      setIsCancelling(false);
    }
  }

  if (isLoading) {
    return (
      <main className="create-purchase-page">
        <header className="create-purchase-header">
          <div>
            <Skeleton width="150px" height="12px" />
            <div style={{ marginTop: 12 }}>
              <Skeleton width="210px" height="32px" />
            </div>
            <div style={{ marginTop: 10 }}>
              <Skeleton width="280px" height="16px" />
            </div>
          </div>
          <Skeleton width="150px" height="42px" />
        </header>

        <div className="create-purchase-layout">
          <section className="create-purchase-products-panel">
            <Skeleton width="120px" height="20px" />
            <div style={{ marginTop: 20 }}>
              <Skeleton width="100%" height="45px" />
            </div>
            <div className="create-purchase-loading-grid">
              {Array.from({ length: 6 }).map((_, index) => (
                <div className="create-purchase-loading-card" key={index}>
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

          <aside className="create-purchase-cart-panel">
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
    <main className="create-purchase-page">
      <header className="create-purchase-header">
        <div>
          <Link to="/products" className="create-purchase-back">
            <ArrowLeft size={17} /> Back to Products
          </Link>
          <p className="create-purchase-eyebrow">PURCHASE MANAGEMENT</p>
          <h1>Create Purchase</h1>
          <p>Select a supplier, add products and record purchase costs.</p>
        </div>

        <button
          type="submit"
          form="create-purchase-form"
          className="create-purchase-submit"
          disabled={isSubmitting || cart.length === 0}
        >
          <CheckCircle2 size={18} />
          {isSubmitting ? "Creating Purchase..." : "Create Purchase"}
        </button>
      </header>

      {error && (
        <div className="create-purchase-alert error" role="alert">
          {error}
          <button type="button" onClick={() => setError("")}>
            Dismiss
          </button>
        </div>
      )}

      {success && (
        <div className="create-purchase-alert success" role="status">
          <CheckCircle2 size={17} /> {success}
        </div>
      )}

      {createdPurchaseId && purchaseStatus === "draft" && (
        <div className="create-purchase-alert success">
          <div>
            <strong>Draft Purchase Created</strong>
            <p>Reference: {createdPurchaseId}</p>
          </div>

          <button
            type="button"
            onClick={handleMarkAsOrdered}
            disabled={isOrdering}
          >
            {isOrdering ? "Processing..." : "Mark as Ordered"}
          </button>
        </div>
      )}

      {createdPurchaseId && ["draft", "ordered"].includes(purchaseStatus) && (
        <div className="create-purchase-alert error">
          <div>
            <strong>Cancel Purchase</strong>
            <p>This action cannot be undone.</p>

            <input
              type="text"
              value={cancellationReason}
              onChange={(event) => setCancellationReason(event.target.value)}
              maxLength={500}
              placeholder="Enter cancellation reason..."
            />
          </div>

          <button
            type="button"
            onClick={handleCancelPurchase}
            disabled={isCancelling || !cancellationReason.trim()}
          >
            {isCancelling ? "Cancelling..." : "Cancel Purchase"}
          </button>
        </div>
      )}

      {createdPurchaseId &&
        ["ordered", "partially_received"].includes(purchaseStatus) && (
          <div className="create-purchase-alert success">
            <div>
              <strong>Receive Purchase</strong>
              <p>Enter the quantity received for each pending item.</p>

              {purchaseItems.map((item) => {
                const remaining = Number(
                  (item.orderedQuantity - item.receivedQuantity).toFixed(3),
                );

                if (remaining <= 0) return null;

                return (
                  <div key={item._id} style={{ marginTop: "14px" }}>
                    <label>
                      {item.productName || item.name || "Purchase Item"}
                      {" — "}
                      Remaining: {remaining}
                    </label>

                    <input
                      type="number"
                      min="0"
                      max={remaining}
                      step="0.001"
                      value={receiveQuantities[item._id] ?? remaining}
                      onChange={(event) =>
                        setReceiveQuantities((previous) => ({
                          ...previous,
                          [item._id]: event.target.value,
                        }))
                      }
                    />
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleReceivePurchase}
              disabled={isReceiving}
            >
              {isReceiving ? "Receiving..." : "Receive Items"}
            </button>
          </div>
        )}

      <div className="create-purchase-layout">
        <section className="create-purchase-products-panel">
          <div className="create-purchase-panel-heading">
            <div>
              <h2>Products</h2>
              <p>{filteredProducts.length} available variants</p>
            </div>
            <Package size={21} />
          </div>

          <div className="create-purchase-search">
            <Search size={18} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search product, SKU or barcode..."
            />
          </div>

          {filteredProducts.length === 0 ? (
            <div className="create-purchase-empty">
              <Package size={28} />
              <h3>No products found</h3>
              <p>
                {products.length === 0
                  ? "Add active products and variants before creating a purchase."
                  : "No matching product variants were found."}
              </p>
            </div>
          ) : (
            <div className="create-purchase-product-grid">
              {filteredProducts.map((product) => (
                <article
                  className="create-purchase-product-card"
                  key={product._id}
                >
                  <div className="create-purchase-product-icon">
                    <Package size={20} />
                  </div>

                  <div className="create-purchase-product-info">
                    <h3>{product.productName}</h3>
                    <span>SKU: {product.sku || "—"}</span>
                    <strong>Cost: {formatCurrency(product.costPrice)}</strong>
                  </div>

                  <button
                    type="button"
                    className="create-purchase-add-button"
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

        <aside className="create-purchase-cart-panel">
          <div className="create-purchase-panel-heading">
            <div>
              <h2>Purchase Details</h2>
              <p>{cart.length} different items</p>
            </div>
            <Truck size={21} />
          </div>

          <form id="create-purchase-form" onSubmit={handleCreatePurchase}>
            <label className="create-purchase-field">
              <span>
                <Truck size={15} /> Supplier
              </span>
              <select
                value={supplierId}
                onChange={(event) => setSupplierId(event.target.value)}
                required
              >
                <option value="">Select supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier._id} value={supplier._id}>
                    {supplier.name}
                    {supplier.phone ? ` — ${supplier.phone}` : ""}
                  </option>
                ))}
              </select>
              {suppliers.length === 0 && (
                <small>No active suppliers available.</small>
              )}
            </label>

            <label className="create-purchase-field">
              <span>Purchase Date</span>
              <input
                type="date"
                value={purchaseDate}
                onChange={(event) => setPurchaseDate(event.target.value)}
                required
              />
            </label>

            <label className="create-purchase-field">
              <span>
                <FileText size={15} /> Supplier Invoice Number (Optional)
              </span>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(event) => setInvoiceNumber(event.target.value)}
                maxLength={100}
                placeholder="Enter supplier invoice number"
              />
            </label>

            <div className="create-purchase-cart-items">
              {cart.length === 0 ? (
                <div className="create-purchase-cart-empty">
                  <Package size={27} />
                  <p>Your purchase is empty</p>
                  <span>Add products to start a purchase.</span>
                </div>
              ) : (
                cart.map((item) => (
                  <article className="create-purchase-cart-item" key={item._id}>
                    <div className="create-purchase-cart-item-info">
                      <strong>{item.productName}</strong>
                      <span>{item.sku || "—"}</span>
                    </div>

                    <button
                      type="button"
                      className="create-purchase-remove"
                      onClick={() => removeFromCart(item._id)}
                      aria-label={`Remove ${item.productName}`}
                    >
                      <Trash2 size={16} />
                    </button>

                    <div className="create-purchase-item-fields">
                      <label>
                        <span>Quantity</span>
                        <div className="create-purchase-quantity">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartItem(
                                item._id,
                                "quantity",
                                item.quantity - 1,
                              )
                            }
                            disabled={item.quantity <= 0.001}
                            aria-label="Decrease quantity"
                          >
                            <Minus size={13} />
                          </button>
                          <input
                            type="number"
                            min="0.001"
                            step="0.001"
                            value={item.quantity}
                            onChange={(event) =>
                              updateCartItem(
                                item._id,
                                "quantity",
                                event.target.value,
                              )
                            }
                            aria-label={`${item.productName} quantity`}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateCartItem(
                                item._id,
                                "quantity",
                                item.quantity + 1,
                              )
                            }
                            aria-label="Increase quantity"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </label>

                      <label>
                        <span>Unit Cost (₹)</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitCost}
                          onChange={(event) =>
                            updateCartItem(
                              item._id,
                              "unitCost",
                              event.target.value,
                            )
                          }
                        />
                      </label>

                      <label>
                        <span>Discount (₹)</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.discount}
                          onChange={(event) =>
                            updateCartItem(
                              item._id,
                              "discount",
                              event.target.value,
                            )
                          }
                        />
                      </label>

                      <label>
                        <span>Tax (₹)</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.tax}
                          onChange={(event) =>
                            updateCartItem(item._id, "tax", event.target.value)
                          }
                        />
                      </label>
                    </div>

                    <strong className="create-purchase-line-total">
                      {formatCurrency(
                        item.quantity * item.unitCost -
                          item.discount +
                          item.tax,
                      )}
                    </strong>
                  </article>
                ))
              )}
            </div>

            <label className="create-purchase-field">
              <span>Purchase Notes (Optional)</span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="Add notes for this purchase..."
              />
            </label>

            <div className="create-purchase-summary">
              <div>
                <span>Subtotal</span>
                <strong>{formatCurrency(subtotal)}</strong>
              </div>
              <div>
                <span>Discount</span>
                <strong>- {formatCurrency(discountTotal)}</strong>
              </div>
              <div>
                <span>Tax</span>
                <strong>{formatCurrency(taxTotal)}</strong>
              </div>
            </div>

            <div className="create-purchase-total">
              <span>Estimated Total</span>
              <strong>{formatCurrency(grandTotal)}</strong>
            </div>

            <p className="create-purchase-price-note">
              Purchase amounts are submitted in paise. This purchase will be
              created with Draft status.
            </p>

            <button
              type="submit"
              className="create-purchase-submit"
              disabled={isSubmitting || cart.length === 0}
            >
              <CheckCircle2 size={18} />
              {isSubmitting ? "Creating Purchase..." : "Create Purchase"}
            </button>
          </form>
        </aside>
      </div>
    </main>
  );
}
