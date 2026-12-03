import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  ReceiptText,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Wallet,
  CircleDollarSign,
} from "lucide-react";

import { getSales } from "../salesService";
import { getUserOrganizations } from "../../organization/organizationService";

import Skeleton from "../../../shared/components/Skeleton";
import "./sales-list.css";

const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";
const PAGE_SIZE = 20;

const EMPTY_PAGINATION = {
  currentPage: 1,
  pageSize: PAGE_SIZE,
  totalSales: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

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

export default function SalesListPage() {
  const navigate = useNavigate();

  const [organizations, setOrganizations] = useState([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");

  const [sales, setSales] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");

  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);

  const [isLoading, setIsLoading] = useState(true);
  const [isSalesLoading, setIsSalesLoading] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const selectedOrganization = organizations.find(
    (item) => item.organization.id === selectedOrganizationId,
  );

  const userRole = selectedOrganization?.role;

  // Load the user's organizations.
  useEffect(() => {
    let isMounted = true;

    async function loadOrganizations() {
      try {
        const response = await getUserOrganizations();
        const availableOrganizations = response?.data?.organizations || [];

        if (!isMounted) return;

        setOrganizations(availableOrganizations);

        if (availableOrganizations.length === 0) {
          setSelectedOrganizationId("");
          localStorage.removeItem(ORGANIZATION_STORAGE_KEY);
          return;
        }

        const savedId = localStorage.getItem(ORGANIZATION_STORAGE_KEY);

        const savedOrganizationExists = availableOrganizations.some(
          (item) => item.organization.id === savedId,
        );

        const organizationId = savedOrganizationExists
          ? savedId
          : availableOrganizations[0].organization.id;

        setSelectedOrganizationId(organizationId);

        localStorage.setItem(ORGANIZATION_STORAGE_KEY, organizationId);
      } catch (err) {
        if (isMounted) {
          setError(err.message || "Unable to load organizations.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadOrganizations();

    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch sales for the selected organization.
  useEffect(() => {
    if (!selectedOrganizationId) return undefined;

    let isMounted = true;

    async function loadSales() {
      try {
        setIsSalesLoading(true);
        setError("");

        const params = {
          page: currentPage,
          limit: PAGE_SIZE,
        };

        if (statusFilter !== "all") {
          params.status = statusFilter;
        }

        if (paymentFilter !== "all") {
          params.paymentStatus = paymentFilter;
        }

        const response = await getSales(selectedOrganizationId, params);

        if (!isMounted) return;

        setSales(response?.data?.sales || []);
        setPagination(response?.data?.pagination || EMPTY_PAGINATION);
      } catch (err) {
        if (isMounted) {
          setSales([]);
          setPagination(EMPTY_PAGINATION);
          setError(err.message || "Unable to load sales.");
        }
      } finally {
        if (isMounted) {
          setIsSalesLoading(false);
        }
      }
    }

    loadSales();

    return () => {
      isMounted = false;
    };
  }, [
    selectedOrganizationId,
    currentPage,
    statusFilter,
    paymentFilter,
    refreshKey,
  ]);

  function handleOrganizationChange(event) {
    const organizationId = event.target.value;

    setSelectedOrganizationId(organizationId);
    setCurrentPage(1);
    setSales([]);
    setPagination(EMPTY_PAGINATION);
    setError("");

    if (organizationId) {
      localStorage.setItem(ORGANIZATION_STORAGE_KEY, organizationId);
    } else {
      localStorage.removeItem(ORGANIZATION_STORAGE_KEY);
    }
  }

  function handleStatusChange(event) {
    setStatusFilter(event.target.value);
    setCurrentPage(1);
  }

  function handlePaymentChange(event) {
    setPaymentFilter(event.target.value);
    setCurrentPage(1);
  }

  function refreshSales() {
    setRefreshKey((previous) => previous + 1);
  }

  if (isLoading) {
    return (
      <main className="sales-page sales-loading-page">
        <header className="sales-page-header">
          <div>
            <Skeleton width="150px" height="12px" />
            <Skeleton width="190px" height="32px" />
            <Skeleton width="280px" height="16px" />
          </div>
        </header>

        <section className="sales-summary-grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <div className="sales-summary-card" key={index}>
              <Skeleton width="120px" height="14px" />
              <Skeleton width="75px" height="28px" />
            </div>
          ))}
        </section>

        <section className="sales-list-card">
          {Array.from({ length: 5 }).map((_, index) => (
            <div className="sales-skeleton-row" key={index}>
              <Skeleton width="20%" height="16px" />
              <Skeleton width="17%" height="16px" />
              <Skeleton width="15%" height="16px" />
              <Skeleton width="12%" height="16px" />
            </div>
          ))}
        </section>
      </main>
    );
  }

  return (
    <main className="sales-page">
      <header className="sales-page-header">
        <div>
          <p className="sales-eyebrow">SALES MANAGEMENT</p>
          <h1>Sales</h1>
          <p className="sales-subtitle">
            Monitor transactions, payment status and sales history.
          </p>
          <Link to="/sales/new" className="sales-create-button">
            + Create New Sale
          </Link>

          {selectedOrganization && (
            <div className="sales-context-info">
              <p>
                Organization:{" "}
                <strong>{selectedOrganization.organization.name}</strong>
              </p>

              <p>
                Your Role: <strong>{formatLabel(userRole)}</strong>
              </p>
            </div>
          )}
        </div>
      </header>

      {organizations.length > 1 && (
        <section className="sales-organization">
          <label htmlFor="sales-organization">Select organization</label>

          <select
            id="sales-organization"
            value={selectedOrganizationId}
            onChange={handleOrganizationChange}
          >
            {organizations.map((item) => (
              <option key={item.organization.id} value={item.organization.id}>
                {item.organization.name}
              </option>
            ))}
          </select>
        </section>
      )}

      {organizations.length === 0 && (
        <div className="sales-alert">
          No active organization is available for your account.
        </div>
      )}

      {error && (
        <div className="sales-alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={refreshSales}>
            Retry
          </button>
        </div>
      )}

      {selectedOrganizationId && (
        <>
          <section className="sales-summary-grid">
            <article className="sales-summary-card">
              <div className="sales-summary-icon blue">
                <ReceiptText size={20} />
              </div>
              <div>
                <span>Total Sales</span>
                <strong>{pagination.totalSales.toLocaleString("en-IN")}</strong>
              </div>
            </article>

            <article className="sales-summary-card">
              <div className="sales-summary-icon violet">
                <ShoppingBag size={20} />
              </div>
              <div>
                <span>Records Displayed</span>
                <strong>{sales.length}</strong>
              </div>
            </article>

            <article className="sales-summary-card">
              <div className="sales-summary-icon green">
                <Wallet size={20} />
              </div>
              <div>
                <span>Current Page</span>
                <strong>
                  {pagination.currentPage} /{" "}
                  {Math.max(1, pagination.totalPages)}
                </strong>
              </div>
            </article>
          </section>

          <section className="sales-list-card">
            <div className="sales-list-toolbar">
              <div>
                <h2>All Sales</h2>
                <p>
                  {pagination.totalSales.toLocaleString("en-IN")} matching
                  transactions
                </p>
              </div>

              <div className="sales-filters">
                <select
                  value={statusFilter}
                  onChange={handleStatusChange}
                  aria-label="Filter by sale status"
                >
                  <option value="all">All Sale Statuses</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                <select
                  value={paymentFilter}
                  onChange={handlePaymentChange}
                  aria-label="Filter by payment status"
                >
                  <option value="all">All Payment Statuses</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="partially_paid">Partially Paid</option>
                  <option value="paid">Paid</option>
                </select>

                <button
                  type="button"
                  className="sales-refresh-button"
                  onClick={refreshSales}
                  disabled={isSalesLoading}
                  aria-label="Refresh sales"
                  title="Refresh sales"
                >
                  <RefreshCw
                    size={17}
                    className={isSalesLoading ? "sales-spin" : ""}
                  />
                </button>
              </div>
            </div>

            {isSalesLoading ? (
              <div className="sales-table-skeleton">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div className="sales-skeleton-row" key={index}>
                    <Skeleton width="18%" height="16px" />
                    <Skeleton width="16%" height="16px" />
                    <Skeleton width="14%" height="16px" />
                    <Skeleton width="12%" height="16px" />
                    <Skeleton width="12%" height="16px" />
                  </div>
                ))}
              </div>
            ) : sales.length === 0 ? (
              <div className="sales-empty-state">
                <div className="sales-empty-icon">
                  <CircleDollarSign size={25} />
                </div>

                <h3>
                  {pagination.totalSales === 0
                    ? "No sales yet"
                    : "No sales found"}
                </h3>

                <p>
                  {pagination.totalSales === 0
                    ? "Your transactions will appear here when sales are created."
                    : "Try changing the sale or payment status filters."}
                </p>
              </div>
            ) : (
              <>
                <div className="sales-table-wrapper">
                  <table className="sales-table">
                    <thead>
                      <tr>
                        <th>Sale ID</th>
                        <th>Customer</th>
                        <th>Date</th>
                        <th>Total</th>
                        <th>Paid</th>
                        <th>Balance</th>
                        <th>Payment Status</th>
                        <th>Sale Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {sales.map((sale) => (
                        <tr
                          key={sale._id}
                          className="sales-table-row"
                          onClick={() => navigate(`/sales/${sale._id}`)}
                          tabIndex={0}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              navigate(`/sales/${sale._id}`);
                            }
                          }}
                        >
                          <td>
                            <strong className="sales-id">
                              #{sale._id.slice(-8).toUpperCase()}
                            </strong>
                            <small>{sale._id}</small>
                          </td>

                          <td>
                            <strong>
                              {sale.customer?.name || "Walk-in Customer"}
                            </strong>
                            {sale.customer?.phone && (
                              <small>{sale.customer.phone}</small>
                            )}
                          </td>

                          <td>{formatDate(sale.createdAt)}</td>

                          <td>
                            <strong>
                              {formatCurrency(sale.totalPaise, sale.currency)}
                            </strong>
                          </td>

                          <td>
                            {formatCurrency(
                              sale.amountPaidPaise,
                              sale.currency,
                            )}
                          </td>

                          <td>
                            {formatCurrency(
                              sale.balanceDuePaise,
                              sale.currency,
                            )}
                          </td>

                          <td>
                            <span
                              className={`sales-status-badge payment-${sale.paymentStatus}`}
                            >
                              {formatLabel(sale.paymentStatus)}
                            </span>
                          </td>

                          <td>
                            <span
                              className={`sales-status-badge sale-${sale.status}`}
                            >
                              {formatLabel(sale.status)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="sales-pagination">
                  <span>
                    Showing {sales.length} of {pagination.totalSales} sales
                  </span>

                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((page) => Math.max(1, page - 1))
                      }
                      disabled={!pagination.hasPreviousPage || isSalesLoading}
                    >
                      <ChevronLeft size={16} />
                      Previous
                    </button>

                    <span>
                      Page {pagination.currentPage} of{" "}
                      {Math.max(1, pagination.totalPages)}
                    </span>

                    <button
                      type="button"
                      onClick={() => setCurrentPage((page) => page + 1)}
                      disabled={!pagination.hasNextPage || isSalesLoading}
                    >
                      Next
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}
