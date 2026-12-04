import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Package,
  Wallet,
  Search,
} from "lucide-react";

import { getPurchases } from "../purchaseService";
import { getUserOrganizations } from "../../organization/organizationService";

import Skeleton from "../../../shared/components/Skeleton";
import "./purchase-list.css";

const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";
const PAGE_SIZE = 8;

const EMPTY_PAGINATION = {
  currentPage: 1,
  pageSize: PAGE_SIZE,
  totalPurchases: 0,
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
    timeZone: "Asia/Kolkata",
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
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function PurchaseListPage() {
  const navigate = useNavigate();

  const [organizations, setOrganizations] = useState([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");

  const [purchases, setPurchases] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);
  const [totalPurchaseCount, setTotalPurchaseCount] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isPurchasesLoading, setIsPurchasesLoading] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const selectedOrganization = organizations.find(
    (item) => item.organization.id === selectedOrganizationId,
  );

  const userRole = selectedOrganization?.role;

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

  useEffect(() => {
    if (!selectedOrganizationId) return undefined;

    let isMounted = true;

    async function loadPurchases() {
      try {
        setIsPurchasesLoading(true);
        setError("");

        const params = {
          page: currentPage,
          limit: PAGE_SIZE,
        };

        if (statusFilter !== "all") {
          params.status = statusFilter;
        }

        if (searchQuery) {
          params.search = searchQuery;
        }

        const response = await getPurchases(selectedOrganizationId, params);

        if (!isMounted) return;

        setPurchases(response?.data?.purchases || []);
        setPagination(response?.data?.pagination || EMPTY_PAGINATION);
      } catch (err) {
        if (isMounted) {
          setPurchases([]);
          setPagination(EMPTY_PAGINATION);
          setError(err.message || "Unable to load purchases.");
        }
      } finally {
        if (isMounted) {
          setIsPurchasesLoading(false);
        }
      }
    }

    loadPurchases();

    return () => {
      isMounted = false;
    };
  }, [
    selectedOrganizationId,
    currentPage,
    statusFilter,
    searchQuery,
    refreshKey,
  ]);

  useEffect(() => {
    if (!selectedOrganizationId) {
      setTotalPurchaseCount(0);
      return undefined;
    }

    let isMounted = true;

    async function loadTotalPurchaseCount() {
      try {
        const response = await getPurchases(selectedOrganizationId, {
          page: 1,
          limit: 1,
        });

        if (isMounted) {
          setTotalPurchaseCount(
            Number(response?.data?.pagination?.totalPurchases ?? 0),
          );
        }
      } catch {
        if (isMounted) {
          setTotalPurchaseCount(0);
        }
      }
    }

    loadTotalPurchaseCount();

    return () => {
      isMounted = false;
    };
  }, [selectedOrganizationId, refreshKey]);

  function handleOrganizationChange(event) {
    const organizationId = event.target.value;

    setSelectedOrganizationId(organizationId);
    setCurrentPage(1);
    setPurchases([]);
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

  function handleSearch(event) {
    event.preventDefault();
    setSearchQuery(search.trim());
    setCurrentPage(1);
  }

  function handleClearFilters() {
    setSearch("");
    setSearchQuery("");
    setStatusFilter("all");
    setCurrentPage(1);
    setError("");
  }

  function refreshPurchases() {
    setRefreshKey((previous) => previous + 1);
  }

  if (isLoading) {
    return (
      <main className="purchase-page purchase-loading-page">
        <header className="purchase-page-header">
          <div>
            <Skeleton width="150px" height="12px" />
            <Skeleton width="190px" height="32px" />
            <Skeleton width="280px" height="16px" />
          </div>
        </header>

        <section className="purchase-summary-grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <div className="purchase-summary-card" key={index}>
              <Skeleton width="120px" height="14px" />
              <Skeleton width="75px" height="28px" />
            </div>
          ))}
        </section>

        <section className="purchase-list-card">
          {Array.from({ length: 5 }).map((_, index) => (
            <div className="purchase-skeleton-row" key={index}>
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
    <main className="purchase-page">
      <header className="purchase-page-header">
        <div>
          <p className="purchase-eyebrow">PURCHASE MANAGEMENT</p>
          <h1>Purchases</h1>
          <p className="purchase-subtitle">
            Manage supplier purchases, track receiving and monitor purchase
            history.
          </p>

          {selectedOrganization && (
            <div className="purchase-context-info">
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

        <Link to="/purchases/new" className="purchase-create-button">
          + Create New Purchase
        </Link>
      </header>

      {organizations.length > 1 && (
        <section className="purchase-organization">
          <label htmlFor="purchase-organization">Select organization</label>

          <select
            id="purchase-organization"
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
        <div className="purchase-alert">
          No active organization is available for your account.
        </div>
      )}

      {error && (
        <div className="purchase-alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={refreshPurchases}>
            Retry
          </button>
        </div>
      )}

      {selectedOrganizationId && (
        <>
          <section className="purchase-summary-grid">
            <article className="purchase-summary-card">
              <div className="purchase-summary-icon blue">
                <ShoppingCart size={20} />
              </div>
              <div>
                <span>Total Purchases</span>
                <strong>{totalPurchaseCount.toLocaleString("en-IN")}</strong>
              </div>
            </article>

            <article className="purchase-summary-card">
              <div className="purchase-summary-icon violet">
                <Package size={20} />
              </div>
              <div>
                <span>Records Displayed</span>
                <strong>{purchases.length}</strong>
              </div>
            </article>

            <article className="purchase-summary-card">
              <div className="purchase-summary-icon green">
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

          <section className="purchase-list-card">
            <div className="purchase-list-toolbar">
              <div>
                <h2>All Purchases</h2>
                <p>
                  {totalPurchaseCount.toLocaleString("en-IN")} matching
                  purchases
                </p>
              </div>

              <div className="purchase-filters">
                <form onSubmit={handleSearch} className="purchase-search">
                  <Search size={17} />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search supplier, invoice or ID"
                    aria-label="Search purchases"
                  />
                  <button type="submit">Search</button>
                </form>

                <select
                  value={statusFilter}
                  onChange={handleStatusChange}
                  aria-label="Filter by purchase status"
                >
                  <option value="all">All Purchase Statuses</option>
                  <option value="draft">Draft</option>
                  <option value="ordered">Ordered</option>
                  <option value="partially_received">Partially Received</option>
                  <option value="received">Received</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                {(search || searchQuery || statusFilter !== "all") && (
                  <button
                    type="button"
                    className="purchase-clear-button"
                    onClick={handleClearFilters}
                    disabled={isPurchasesLoading}
                  >
                    Clear Filters
                  </button>
                )}

                <button
                  type="button"
                  className="purchase-refresh-button"
                  onClick={refreshPurchases}
                  disabled={isPurchasesLoading}
                  aria-label="Refresh purchases"
                  title="Refresh purchases"
                >
                  <RefreshCw
                    size={17}
                    className={isPurchasesLoading ? "purchase-spin" : ""}
                  />
                </button>
              </div>
            </div>

            {isPurchasesLoading ? (
              <div className="purchase-table-skeleton">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div className="purchase-skeleton-row" key={index}>
                    <Skeleton width="18%" height="16px" />
                    <Skeleton width="16%" height="16px" />
                    <Skeleton width="14%" height="16px" />
                    <Skeleton width="12%" height="16px" />
                  </div>
                ))}
              </div>
            ) : purchases.length === 0 ? (
              <div className="purchase-empty-state">
                <div className="purchase-empty-icon">
                  <ShoppingCart size={25} />
                </div>

                <h3>
                  {totalPurchaseCount === 0
                    ? "No purchases yet"
                    : "No purchases found"}
                </h3>

                <p>
                  {totalPurchaseCount === 0
                    ? "Your supplier purchases will appear here when purchases are created."
                    : "Try changing the search or purchase status filter."}
                </p>

                <Link to="/purchases/new" className="purchase-empty-button">
                  Create Your First Purchase
                </Link>
              </div>
            ) : (
              <>
                <div className="purchase-table-wrapper">
                  <table className="purchase-table">
                    <thead>
                      <tr>
                        <th>Purchase ID</th>
                        <th>Supplier</th>
                        <th>Purchase Date</th>
                        <th>Total Amount</th>
                        <th>Created By</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {purchases.map((purchase) => (
                        <tr
                          key={purchase._id}
                          className="purchase-table-row"
                          onClick={() => navigate(`/purchases/${purchase._id}`)}
                          tabIndex={0}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              navigate(`/purchases/${purchase._id}`);
                            }
                          }}
                        >
                          <td>
                            <strong className="purchase-id">
                              #{purchase._id.slice(-8).toUpperCase()}
                            </strong>
                            <small>{purchase._id}</small>
                          </td>

                          <td>
                            <strong>
                              {purchase.supplier?.name ||
                                purchase.supplierName ||
                                "Unknown Supplier"}
                            </strong>
                            {purchase.supplier?.phone && (
                              <small>{purchase.supplier.phone}</small>
                            )}
                          </td>

                          <td>
                            {formatPurchaseDate(
                              purchase.purchaseDate,
                              purchase.createdAt,
                            )}
                          </td>

                          <td>
                            <strong>
                              {formatCurrency(
                                purchase.totalPaise,
                                purchase.currency,
                              )}
                            </strong>
                          </td>

                          <td>{purchase.createdBy?.name || "—"}</td>

                          <td>
                            <span
                              className={`purchase-status-badge purchase-status-${purchase.status}`}
                            >
                              {formatLabel(purchase.status)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="purchase-pagination">
                  <span>
                    Showing {purchases.length} of {pagination.totalPurchases}{" "}
                    purchases
                  </span>

                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((page) => Math.max(1, page - 1))
                      }
                      disabled={
                        !pagination.hasPreviousPage || isPurchasesLoading
                      }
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
                      disabled={!pagination.hasNextPage || isPurchasesLoading}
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
