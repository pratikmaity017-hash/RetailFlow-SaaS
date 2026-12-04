import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  RefreshCw,
  ShoppingCart,
  Package,
  Wallet,
  Truck,
  CalendarDays,
  User,
  FileText,
  Clock,
  Ban,
  CheckCircle2,
} from "lucide-react";

import { getPurchaseById } from "../purchaseService";
import { getUserOrganizations } from "../../organization/organizationService";
import Skeleton from "../../../shared/components/Skeleton";
import "./purchase-details.css";

const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";

function formatCurrency(amountPaise, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amountPaise ?? 0) / 100);
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatPurchaseDate(purchaseDate, createdAt) {
  if (!purchaseDate) return "—";

  const date = new Date(purchaseDate);
  const time = new Date(createdAt || purchaseDate);

  if (Number.isNaN(date.getTime())) return "—";

  const dateText = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);

  const timeText = new Intl.DateTimeFormat("en-IN", {
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(time);

  return `${dateText}, ${timeText}`;
}

function formatLabel(value = "") {
  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function PurchaseDetailsPage() {
  const { purchaseId } = useParams();

  const [organizationId, setOrganizationId] = useState("");
  const [purchase, setPurchase] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadPurchase(activeOrganizationId) {
    try {
      setIsLoading(true);
      setError("");

      const response = await getPurchaseById(activeOrganizationId, purchaseId);

      const result = response?.data?.purchase || response?.purchase;

      const items = response?.data?.items || response?.items || [];

      if (!result) {
        throw new Error("Purchase details were not found.");
      }

      setPurchase({
        ...result,
        items,
      });
    } catch (err) {
      setError(err.message || "Unable to load purchase details.");
      setPurchase(null);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        const response = await getUserOrganizations();
        const organizations = response?.data?.organizations || [];

        if (!active) return;

        const savedId = localStorage.getItem(ORGANIZATION_STORAGE_KEY);

        const exists = organizations.some(
          (item) => item.organization.id === savedId,
        );

        const activeId = exists
          ? savedId
          : organizations[0]?.organization?.id || "";

        if (!activeId) {
          setError("No active organization is available.");
          setIsLoading(false);
          return;
        }

        setOrganizationId(activeId);
        await loadPurchase(activeId);
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to initialize purchase details.");
          setIsLoading(false);
        }
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, [purchaseId]);

  if (isLoading) {
    return (
      <main className="purchase-details-page">
        <Skeleton width="180px" height="32px" />
        <Skeleton width="280px" height="18px" />
        <Skeleton width="100%" height="220px" />
        <Skeleton width="100%" height="300px" />
      </main>
    );
  }

  if (error || !purchase) {
    return (
      <main className="purchase-details-page">
        <Link to="/purchases" className="purchase-details-back">
          <ArrowLeft size={17} /> Back to Purchases
        </Link>

        <div className="purchase-details-error">
          <ShoppingCart size={30} />
          <h2>Purchase Details Unavailable</h2>
          <p>{error || "The requested purchase could not be found."}</p>

          <button
            type="button"
            onClick={() => organizationId && loadPurchase(organizationId)}
          >
            <RefreshCw size={16} /> Try Again
          </button>
        </div>
      </main>
    );
  }

  const items = purchase.items || [];
  const currency = purchase.currency || "INR";

  const supplierName = purchase.supplierName || purchase.supplier?.name || "—";

  const subtotalPaise = Number(purchase.subtotalPaise ?? 0);
  const discountPaise = Number(purchase.discountPaise ?? 0);
  const taxPaise = Number(purchase.taxPaise ?? 0);
  const totalPaise = Number(purchase.totalPaise ?? 0);

  const reference =
    purchase.reference || purchase.purchaseNumber || purchase._id;

  const lifecycle = [
    {
      label: "Purchase Created",
      date: purchase.createdAt,
      icon: FileText,
      visible: true,
    },
    {
      label: "Purchase Ordered",
      date: purchase.orderedAt,
      icon: Truck,
      visible: Boolean(purchase.orderedAt),
    },
    {
      label: "Purchase Received",
      date: purchase.receivedAt,
      icon: CheckCircle2,
      visible: Boolean(purchase.receivedAt),
    },
    {
      label: "Purchase Cancelled",
      date: purchase.cancelledAt,
      icon: Ban,
      visible: Boolean(purchase.cancelledAt),
    },
  ].filter((event) => event.visible);

  return (
    <main className="purchase-details-page">
      <div className="purchase-details-topbar">
        <Link to="/purchases" className="purchase-details-back">
          <ArrowLeft size={17} /> Back to Purchases
        </Link>

        <button
          type="button"
          className="purchase-details-refresh"
          onClick={() => loadPurchase(organizationId)}
          disabled={isLoading}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <header className="purchase-details-header">
        <div>
          <p className="purchase-details-eyebrow">PURCHASE MANAGEMENT</p>
          <h1>Purchase Details</h1>
          <p className="purchase-details-reference">
            Reference: <strong>{reference}</strong>
          </p>
        </div>

        <span
          className={`purchase-status-badge purchase-status-${purchase.status}`}
        >
          {formatLabel(purchase.status)}
        </span>
      </header>

      <section className="purchase-details-summary">
        <article>
          <div className="purchase-details-icon blue">
            <Wallet size={20} />
          </div>
          <div>
            <span>Total Amount</span>
            <strong>{formatCurrency(totalPaise, currency)}</strong>
          </div>
        </article>

        <article>
          <div className="purchase-details-icon violet">
            <Package size={20} />
          </div>
          <div>
            <span>Total Items</span>
            <strong>{items.length}</strong>
          </div>
        </article>

        <article>
          <div className="purchase-details-icon green">
            <CalendarDays size={20} />
          </div>
          <div>
            <span>Purchase Date</span>
            <strong>
              {formatPurchaseDate(purchase.purchaseDate, purchase.createdAt)}
            </strong>
          </div>
        </article>
      </section>

      <div className="purchase-details-grid">
        <section className="purchase-details-card">
          <div className="purchase-details-card-heading">
            <Truck size={19} />
            <h2>Supplier Information</h2>
          </div>

          <div className="purchase-details-info">
            <div>
              <span>Supplier Name</span>
              <strong>{supplierName}</strong>
            </div>
            <div>
              <span>Supplier ID</span>
              <strong>
                {typeof purchase.supplier === "string"
                  ? purchase.supplier
                  : purchase.supplier?._id || "—"}
              </strong>
            </div>
            <div>
              <span>Supplier Invoice Number</span>
              <strong>{purchase.supplierInvoiceNumber || "—"}</strong>
            </div>
          </div>
        </section>

        <section className="purchase-details-card">
          <div className="purchase-details-card-heading">
            <FileText size={19} />
            <h2>Purchase Information</h2>
          </div>

          <div className="purchase-details-info">
            <div>
              <span>Purchase ID</span>
              <strong>{purchase._id || "—"}</strong>
            </div>
            <div>
              <span>Created By</span>
              <strong>{purchase.createdBy?.name || "—"}</strong>
            </div>
            <div>
              <span>Created At</span>
              <strong>{formatDate(purchase.createdAt)}</strong>
            </div>
            <div>
              <span>Last Updated</span>
              <strong>{formatDate(purchase.updatedAt)}</strong>
            </div>
          </div>
        </section>
      </div>

      <section className="purchase-details-card purchase-details-items-card">
        <div className="purchase-details-card-heading">
          <Package size={19} />
          <h2>Purchase Items</h2>
          <span>{items.length} items</span>
        </div>

        {items.length === 0 ? (
          <div className="purchase-details-no-items">
            No purchase items available.
          </div>
        ) : (
          <div className="purchase-details-table-wrapper">
            <table className="purchase-details-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Ordered Qty</th>
                  <th>Received Qty</th>
                  <th>Unit Cost</th>
                  <th>Line Total</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item, index) => (
                  <tr key={item._id || index}>
                    <td>
                      <strong>
                        {item.productName ||
                          item.product?.name ||
                          "Unknown Product"}
                      </strong>
                    </td>
                    <td>{item.sku || "—"}</td>
                    <td>{Number(item.orderedQuantity ?? 0)}</td>
                    <td>{Number(item.receivedQuantity ?? 0)}</td>
                    <td>{formatCurrency(item.unitCostPaise, currency)}</td>
                    <td>
                      <strong>
                        {formatCurrency(item.lineTotalPaise, currency)}
                      </strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="purchase-details-grid purchase-details-lower-grid">
        <section className="purchase-details-card">
          <div className="purchase-details-card-heading">
            <Clock size={19} />
            <h2>Purchase Lifecycle</h2>
          </div>

          <div className="purchase-lifecycle">
            {lifecycle.map((event) => {
              const Icon = event.icon;

              return (
                <div className="purchase-lifecycle-item" key={event.label}>
                  <div className="purchase-lifecycle-icon">
                    <Icon size={17} />
                  </div>
                  <div>
                    <strong>{event.label}</strong>
                    <span>{formatDate(event.date)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="purchase-details-card">
          <div className="purchase-details-card-heading">
            <Wallet size={19} />
            <h2>Financial Breakdown</h2>
          </div>

          <div className="purchase-details-financials">
            <div>
              <span>Subtotal</span>
              <strong>{formatCurrency(subtotalPaise, currency)}</strong>
            </div>
            <div>
              <span>Discount</span>
              <strong>{formatCurrency(discountPaise, currency)}</strong>
            </div>
            <div>
              <span>Tax</span>
              <strong>{formatCurrency(taxPaise, currency)}</strong>
            </div>
            <div className="purchase-details-grand-total">
              <span>Grand Total</span>
              <strong>{formatCurrency(totalPaise, currency)}</strong>
            </div>
          </div>
        </section>
      </div>

      {purchase.status === "cancelled" && (
        <section className="purchase-details-card purchase-cancellation-card">
          <div className="purchase-details-card-heading">
            <Ban size={19} />
            <h2>Cancellation Information</h2>
          </div>

          <div className="purchase-details-info">
            <div>
              <span>Cancelled At</span>
              <strong>{formatDate(purchase.cancelledAt)}</strong>
            </div>
            <div>
              <span>Cancelled By</span>
              <strong>{purchase.cancelledBy?.name || "—"}</strong>
            </div>
            <div>
              <span>Cancellation Reason</span>
              <strong>
                {purchase.cancellationReason || "No reason provided"}
              </strong>
            </div>
          </div>
        </section>
      )}

      {purchase.notes && (
        <section className="purchase-details-card purchase-details-notes">
          <div className="purchase-details-card-heading">
            <FileText size={19} />
            <h2>Purchase Notes</h2>
          </div>
          <p>{purchase.notes}</p>
        </section>
      )}

      <section className="purchase-details-card purchase-details-footer">
        <div>
          <User size={18} />
          <span>Created by: {purchase.createdBy?.name || "—"}</span>
        </div>
        <span>Purchase status: {formatLabel(purchase.status)}</span>
      </section>
    </main>
  );
}
