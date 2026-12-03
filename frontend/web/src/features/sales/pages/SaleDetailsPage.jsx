import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ReceiptText,
  CreditCard,
  RefreshCw,
  Wallet,
  XCircle,
  CalendarDays,
  UserRound,
} from "lucide-react";
import Skeleton from "../../../shared/components/Skeleton";

import {
  getSaleById,
  getSalePayments,
  createSalePayment,
  cancelSale,
} from "../salesService";
import { getUserOrganizations } from "../../organization/organizationService";

import "./sale-details.css";

const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";

const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "other", label: "Other" },
];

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

function formatLabel(value = "") {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback;
}

export default function SaleDetailsPage() {
  const { saleId } = useParams();
  const navigate = useNavigate();

  const [organizationId, setOrganizationId] = useState(
    () => localStorage.getItem(ORGANIZATION_STORAGE_KEY) || "",
  );

  const [userRole, setUserRole] = useState("");
  const [sale, setSale] = useState(null);
  const [items, setItems] = useState([]);
  const [payments, setPayments] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");

  const [showCancelForm, setShowCancelForm] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const loadSale = useCallback(async () => {
    if (!organizationId || !saleId) return;

    try {
      setIsLoading(true);
      setError("");

      const [saleResponse, paymentResponse] = await Promise.all([
        getSaleById(organizationId, saleId),
        getSalePayments(organizationId, saleId),
      ]);

      setSale(saleResponse?.data?.sale || null);
      setItems(saleResponse?.data?.items || []);
      setPayments(paymentResponse?.data?.payments || []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load sale details."));
    } finally {
      setIsLoading(false);
    }
  }, [organizationId, saleId]);

  useEffect(() => {
    let active = true;

    async function loadOrganization() {
      try {
        const response = await getUserOrganizations();
        const organizations = response?.data?.organizations || [];

        if (!active) return;

        const savedId = localStorage.getItem(ORGANIZATION_STORAGE_KEY);

        const selected = organizations.find(
          (item) => item.organization?.id === savedId,
        );

        if (!selected) {
          setError("Please select an active organization from the Sales page.");
          setIsLoading(false);
          return;
        }

        setOrganizationId(savedId);
        setUserRole(selected.role || "");
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err, "Unable to verify organization."));
          setIsLoading(false);
        }
      }
    }

    loadOrganization();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (organizationId) loadSale();
  }, [organizationId, loadSale]);

  async function handlePaymentSubmit(event) {
    event.preventDefault();

    const amount = Number(paymentAmount);
    const balance = Number(sale?.balanceDuePaise || 0) / 100;

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }

    if (amount > balance) {
      setError("Payment cannot exceed the remaining balance.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");
      setSuccess("");

      await createSalePayment(organizationId, saleId, {
        amount,
        method: paymentMethod,
        ...(paymentReference.trim()
          ? { reference: paymentReference.trim() }
          : {}),
        ...(paymentNotes.trim() ? { notes: paymentNotes.trim() } : {}),
      });

      setPaymentAmount("");
      setPaymentMethod("cash");
      setPaymentReference("");
      setPaymentNotes("");

      setSuccess("Payment recorded successfully.");
      await loadSale();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to record payment."));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCancelSale(event) {
    event.preventDefault();

    if (cancelReason.trim().length < 3) {
      setError("Cancellation reason must contain at least 3 characters.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to cancel this sale? Inventory will be restored.",
    );

    if (!confirmed) return;

    try {
      setIsSubmitting(true);
      setError("");
      setSuccess("");

      await cancelSale(organizationId, saleId, cancelReason.trim());

      setShowCancelForm(false);
      setCancelReason("");
      setSuccess("Sale cancelled successfully. Inventory has been restored.");

      await loadSale();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to cancel this sale."));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <main className="sale-details-page">
        <header className="sale-details-header">
          <div>
            <Skeleton width="115px" height="14px" />
            <div style={{ marginTop: 15 }}>
              <Skeleton width="190px" height="30px" />
            </div>
            <div style={{ marginTop: 10 }}>
              <Skeleton width="230px" height="14px" />
            </div>
          </div>
          <Skeleton width="100px" height="39px" />
        </header>

        <section className="sale-overview-grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <article className="sale-overview-card" key={index}>
              <Skeleton width="100px" height="14px" />
              <Skeleton width="130px" height="25px" />
            </article>
          ))}
        </section>

        <section className="sale-details-grid">
          <div className="sale-panel">
            <Skeleton width="180px" height="20px" />
            {Array.from({ length: 5 }).map((_, index) => (
              <div className="sale-loading-row" key={index}>
                <Skeleton width="90px" height="14px" />
                <Skeleton width="110px" height="14px" />
              </div>
            ))}
          </div>

          <div className="sale-panel">
            <Skeleton width="100px" height="20px" />
            {Array.from({ length: 4 }).map((_, index) => (
              <div className="sale-loading-row" key={index}>
                <Skeleton width="150px" height="14px" />
                <Skeleton width="75px" height="14px" />
              </div>
            ))}
          </div>
        </section>

        <div className="sale-panel">
          <Skeleton width="150px" height="20px" />
          {Array.from({ length: 3 }).map((_, index) => (
            <div className="sale-loading-row" key={index}>
              <Skeleton width="120px" height="14px" />
              <Skeleton width="90px" height="14px" />
            </div>
          ))}
        </div>
      </main>
    );
  }

  if (!sale) {
    return (
      <main className="sale-details-page">
        <Link to="/sales" className="sale-back-link">
          <ArrowLeft size={17} /> Back to Sales
        </Link>
        <div className="sale-details-alert error">
          {error || "Sale not found."}
        </div>
      </main>
    );
  }

  const currency = sale.currency || "INR";
  const balance = Number(sale.balanceDuePaise || 0);
  const isCompleted = sale.status === "completed";
  const canCancel =
    ["owner", "manager"].includes(userRole) &&
    isCompleted &&
    Number(sale.amountPaidPaise || 0) === 0;

  return (
    <main className="sale-details-page">
      <header className="sale-details-header">
        <div>
          <Link to="/sales" className="sale-back-link">
            <ArrowLeft size={17} /> Back to Sales
          </Link>

          <p className="sale-details-eyebrow">SALES MANAGEMENT</p>
          <h1>Sale Details</h1>
          <p className="sale-details-id">
            Transaction #{sale._id.slice(-8).toUpperCase()}
          </p>
        </div>

        <button
          type="button"
          className="sale-reload-button"
          onClick={loadSale}
          disabled={isSubmitting}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </header>

      {error && (
        <div className="sale-details-alert error" role="alert">
          {error}
          <button type="button" onClick={() => setError("")}>
            <XCircle size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="sale-details-alert success" role="status">
          {success}
          <button type="button" onClick={() => setSuccess("")}>
            <XCircle size={16} />
          </button>
        </div>
      )}

      <section className="sale-overview-grid">
        <article className="sale-overview-card">
          <span>Total Amount</span>
          <strong>{formatCurrency(sale.totalPaise, currency)}</strong>
        </article>

        <article className="sale-overview-card">
          <span>Amount Paid</span>
          <strong className="sale-paid-value">
            {formatCurrency(sale.amountPaidPaise, currency)}
          </strong>
        </article>

        <article className="sale-overview-card">
          <span>Balance Due</span>
          <strong className="sale-balance-value">
            {formatCurrency(sale.balanceDuePaise, currency)}
          </strong>
        </article>
      </section>

      <section className="sale-details-grid">
        <div className="sale-panel sale-information">
          <div className="sale-panel-heading">
            <ReceiptText size={19} />
            <h2>Transaction Information</h2>
          </div>

          <div className="sale-information-row">
            <span>Sale Status</span>
            <strong className={`sale-detail-badge ${sale.status}`}>
              {formatLabel(sale.status)}
            </strong>
          </div>

          <div className="sale-information-row">
            <span>Payment Status</span>
            <strong className={`sale-detail-badge ${sale.paymentStatus}`}>
              {formatLabel(sale.paymentStatus)}
            </strong>
          </div>

          <div className="sale-information-row">
            <span>
              <CalendarDays size={15} /> Created At
            </span>
            <strong>{formatDate(sale.createdAt)}</strong>
          </div>

          <div className="sale-information-row">
            <span>
              <UserRound size={15} /> Customer
            </span>
            <strong>{sale.customer?.name || "Walk-in Customer"}</strong>
          </div>

          {sale.customer?.phone && (
            <div className="sale-information-row">
              <span>Phone</span>
              <strong>{sale.customer.phone}</strong>
            </div>
          )}

          {sale.notes && (
            <div className="sale-notes">
              <span>Sale Notes</span>
              <p>{sale.notes}</p>
            </div>
          )}

          {sale.status === "cancelled" && (
            <div className="sale-cancellation-info">
              <strong>Cancellation Information</strong>
              <p>{sale.cancellationReason || "No reason provided."}</p>
              <small>{formatDate(sale.cancelledAt)}</small>
            </div>
          )}
        </div>

        <div className="sale-panel sale-items-panel">
          <div className="sale-panel-heading">
            <ReceiptText size={19} />
            <h2>Items ({items.length})</h2>
          </div>

          <div className="sale-items-list">
            {items.map((item) => (
              <article className="sale-item-row" key={item._id}>
                <div className="sale-item-main">
                  <strong>{item.productName}</strong>
                  <span>SKU: {item.sku || "—"}</span>
                  <span>
                    Qty: {Number(item.quantity).toLocaleString("en-IN")}
                    {" × "}
                    {formatCurrency(item.unitPricePaise, currency)}
                  </span>
                </div>

                <strong>{formatCurrency(item.lineTotalPaise, currency)}</strong>
              </article>
            ))}
          </div>

          <div className="sale-total-row">
            <span>Subtotal</span>
            <strong>{formatCurrency(sale.subtotalPaise, currency)}</strong>
          </div>

          <div className="sale-total-row">
            <span>Discount</span>
            <strong>{formatCurrency(sale.discountPaise, currency)}</strong>
          </div>

          <div className="sale-total-row">
            <span>Tax</span>
            <strong>{formatCurrency(sale.taxPaise, currency)}</strong>
          </div>

          <div className="sale-total-row grand-total">
            <span>Total</span>
            <strong>{formatCurrency(sale.totalPaise, currency)}</strong>
          </div>
        </div>
      </section>

      <section className="sale-panel sale-payments-panel">
        <div className="sale-panel-heading">
          <Wallet size={19} />
          <h2>Payment History</h2>
        </div>

        {payments.length === 0 ? (
          <div className="sale-payment-empty">
            No payments have been recorded for this sale.
          </div>
        ) : (
          <div className="sale-payment-table-wrapper">
            <table className="sale-payment-table">
              <thead>
                <tr>
                  <th>Payment ID</th>
                  <th>Date</th>
                  <th>Method</th>
                  <th>Reference</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment._id}>
                    <td>#{payment._id.slice(-8).toUpperCase()}</td>
                    <td>{formatDate(payment.createdAt)}</td>
                    <td>{formatLabel(payment.method)}</td>
                    <td>{payment.reference || "—"}</td>
                    <td>
                      <strong>
                        {formatCurrency(payment.amountPaise, currency)}
                      </strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {isCompleted && balance > 0 && (
        <section className="sale-panel sale-payment-form-panel">
          <div className="sale-panel-heading">
            <CreditCard size={19} />
            <h2>Collect Payment</h2>
          </div>

          <p className="sale-form-description">
            Remaining balance:{" "}
            <strong>{formatCurrency(balance, currency)}</strong>
          </p>

          <form onSubmit={handlePaymentSubmit}>
            <div className="sale-form-grid">
              <label>
                Payment Amount
                <input
                  type="number"
                  min="0.01"
                  max={(balance / 100).toFixed(2)}
                  step="0.01"
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                  placeholder="Enter amount in INR"
                  required
                />
              </label>

              <label>
                Payment Method
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method.value} value={method.value}>
                      {method.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Reference (Optional)
                <input
                  type="text"
                  maxLength="100"
                  value={paymentReference}
                  onChange={(event) => setPaymentReference(event.target.value)}
                  placeholder="Transaction / reference ID"
                />
              </label>

              <label>
                Notes (Optional)
                <input
                  type="text"
                  maxLength="500"
                  value={paymentNotes}
                  onChange={(event) => setPaymentNotes(event.target.value)}
                  placeholder="Payment notes"
                />
              </label>
            </div>

            <button
              type="submit"
              className="sale-primary-button"
              disabled={isSubmitting}
            >
              <Wallet size={17} />
              {isSubmitting ? "Processing..." : "Record Payment"}
            </button>
          </form>
        </section>
      )}

      {sale.paymentStatus === "paid" && (
        <div className="sale-paid-notice">
          <Wallet size={18} />
          This sale has been fully paid.
        </div>
      )}

      {canCancel && (
        <section className="sale-panel sale-cancel-panel">
          <div>
            <h2>Cancel Sale</h2>
            <p>
              Cancelling this sale restores the sold quantities to inventory.
            </p>
          </div>

          {!showCancelForm ? (
            <button
              type="button"
              className="sale-danger-button"
              onClick={() => setShowCancelForm(true)}
            >
              <XCircle size={17} /> Cancel Sale
            </button>
          ) : (
            <form onSubmit={handleCancelSale} className="sale-cancel-form">
              <label>
                Cancellation Reason
                <textarea
                  value={cancelReason}
                  onChange={(event) => setCancelReason(event.target.value)}
                  minLength="3"
                  maxLength="500"
                  rows="3"
                  placeholder="Explain why this sale is being cancelled"
                  required
                />
              </label>

              <div className="sale-cancel-actions">
                <button
                  type="button"
                  className="sale-secondary-button"
                  onClick={() => setShowCancelForm(false)}
                  disabled={isSubmitting}
                >
                  Keep Sale
                </button>

                <button
                  type="submit"
                  className="sale-danger-button"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </main>
  );
}
