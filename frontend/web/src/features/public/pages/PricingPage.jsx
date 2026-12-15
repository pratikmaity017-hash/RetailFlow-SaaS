import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  X,
  ArrowRight,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import apiClient from "../../../services/api/apiClient";
import { useAuth } from "../../auth/useAuth";
import { PublicLayout } from "./PublicPages";
import "./pricing-page.css";

const FEATURE_LABELS = {
  product_management: "Product Management",
  inventory_management: "Inventory Management",
  sales_management: "Sales Management",
  customer_management: "Customer Management",
  supplier_management: "Supplier Management",
  purchase_management: "Purchase Management",
  sales_reports: "Basic Sales Reports",
  returns_management: "Returns Management",
  advanced_analytics: "Advanced Analytics",
  advanced_inventory_reports: "Advanced Inventory Reports",
  product_exchange: "Product Exchange",
  warehouse_management: "Warehouse Management",
};

const LIMIT_LABELS = {
  products: "Products",
  staff: "Staff Members",
  suppliers: "Suppliers",
  customers: "Customers",
};

const INITIAL_FEATURE_COUNT = 4;

function formatPrice(amountPaise, currency = "INR") {
  if (typeof amountPaise !== "number") return "Not configured";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amountPaise / 100);
}

function formatLimit(value) {
  if (value === null || value === undefined) return "—";
  return Number(value).toLocaleString("en-IN");
}

export default function PricingPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [plans, setPlans] = useState([]);
  const [selectedPlanCode, setSelectedPlanCode] = useState(null);
  const [interval, setInterval] = useState("monthly");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedPlans, setExpandedPlans] = useState({});

  async function loadPlans() {
    try {
      setLoading(true);
      setError("");

      const response = await apiClient.get("/api/public/subscription-plans");
      const availablePlans = response.data?.data?.plans || [];

      setPlans(availablePlans);

      if (availablePlans.length > 0) {
        // Popular Choice remains the initial selected plan.
        const popularPlan = availablePlans[2] || availablePlans[0];
        setSelectedPlanCode(popularPlan.code);
      }
    } catch (err) {
      setError(
        err.message || "Unable to load pricing plans. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPlans();
  }, []);

  const selectedIndex = plans.findIndex(
    (plan) => plan.code === selectedPlanCode,
  );

  const visiblePlans = useMemo(() => {
    if (!plans.length || selectedIndex < 0) return [];

    const total = plans.length;

    const previousIndex = (selectedIndex - 1 + total) % total;
    const nextIndex = (selectedIndex + 1) % total;

    return [
      ...(total > 1 ? [{ plan: plans[previousIndex], position: "left" }] : []),
      { plan: plans[selectedIndex], position: "center" },
      ...(total > 2 ? [{ plan: plans[nextIndex], position: "right" }] : []),
    ];
  }, [plans, selectedIndex]);

  const comparisonFeatures = useMemo(() => {
    const keys = new Set();

    plans.forEach((plan) => {
      Object.keys(plan.entitlements?.features || {}).forEach((key) => {
        if (FEATURE_LABELS[key]) keys.add(key);
      });
    });

    return [...keys];
  }, [plans]);

  const comparisonLimits = useMemo(() => {
    const keys = new Set();

    plans.forEach((plan) => {
      Object.keys(plan.entitlements?.limits || {}).forEach((key) => {
        if (LIMIT_LABELS[key]) keys.add(key);
      });
    });

    return [...keys];
  }, [plans]);

  function getPlanPrice(plan) {
    if (plan.code === "free") return null;
    return plan.prices?.[interval];
  }

  function getPlanAction() {
    if (authLoading) return "/login";
    if (isAuthenticated) return "/subscription";
    return "/register";
  }

  function togglePlanFeatures(planCode) {
    setExpandedPlans((previous) => ({
      ...previous,
      [planCode]: !previous[planCode],
    }));
  }

  function selectPlan(planCode) {
    setSelectedPlanCode(planCode);
  }

  function navigatePlan(direction) {
    if (plans.length < 2 || selectedIndex < 0) return;

    const nextIndex = (selectedIndex + direction + plans.length) % plans.length;

    setSelectedPlanCode(plans[nextIndex].code);
  }

  return (
    <PublicLayout>
      <main className="pricing-page">
        <section className="pricing-hero">
          <span className="pricing-eyebrow">
            <Sparkles size={15} />
            SIMPLE AND TRANSPARENT PRICING
          </span>

          <h1>
            Choose your
            <span> RetailFlow plan.</span>
          </h1>

          <p>
            Start with the essentials and choose a plan that supports your
            retail business as it grows.
          </p>

          <div className="pricing-billing-switch">
            <button
              type="button"
              className={interval === "monthly" ? "active" : ""}
              onClick={() => setInterval("monthly")}
            >
              Monthly
            </button>

            <button
              type="button"
              className={interval === "yearly" ? "active" : ""}
              onClick={() => setInterval("yearly")}
            >
              Yearly
              <span>Annual billing</span>
            </button>
          </div>
        </section>

        <section className="pricing-grace-banner">
          <div className="pricing-grace-banner__icon">7</div>

          <div>
            <span>EXTRA TIME TO RENEW</span>
            <h2>7-Day Grace Period</h2>

            <p>
              Your paid features stay available for up to 7 extra days after
              subscription expiry. Renew within this period and keep your
              business running without interruption.
            </p>

            <small>
              If you don't renew before the grace period ends, your subscription
              moves to the Free plan.
            </small>
          </div>
        </section>

        {loading ? (
          <div className="pricing-message">Loading available plans...</div>
        ) : error ? (
          <div className="pricing-message pricing-error">
            {error}
            <button type="button" onClick={loadPlans}>
              Retry
            </button>
          </div>
        ) : plans.length === 0 ? (
          <div className="pricing-message">
            No subscription plans are currently available.
          </div>
        ) : (
          <>
            <section className="pricing-carousel">
              <button
                type="button"
                className="pricing-carousel-arrow pricing-carousel-arrow-left"
                onClick={() => navigatePlan(-1)}
                aria-label="Show previous plan"
                disabled={plans.length < 2}
              >
                <ChevronLeft size={27} />
              </button>

              <div className="pricing-grid">
                {visiblePlans.map(({ plan, position }) => {
                  const isFree = plan.code === "free";
                  const price = getPlanPrice(plan);
                  const isSelected = position === "center";
                  const isPopular = plan.code === plans[2]?.code;

                  const hasPrice =
                    isFree ||
                    (typeof price?.amountPaise === "number" &&
                      price.amountPaise > 0);

                  const features = Object.entries(
                    plan.entitlements?.features || {},
                  ).filter(([key, enabled]) => enabled && FEATURE_LABELS[key]);

                  const limits = Object.entries(
                    plan.entitlements?.limits || {},
                  ).filter(([key]) => LIMIT_LABELS[key]);

                  const isExpanded = Boolean(expandedPlans[plan.code]);

                  return (
                    <article
                      key={plan.id || plan.code}
                      className={`pricing-card pricing-card-${position} ${
                        isSelected
                          ? "pricing-card-selected"
                          : "pricing-card-unselected"
                      }`}
                      onClick={() => selectPlan(plan.code)}
                    >
                      {isPopular && (
                        <span className="pricing-popular">POPULAR CHOICE</span>
                      )}

                      {isSelected && (
                        <span className="pricing-selected-indicator">
                          <Sparkles size={13} />
                          SELECTED PLAN
                        </span>
                      )}

                      <span className="pricing-plan-code">
                        {plan.code.replaceAll("_", " ").toUpperCase()}
                      </span>

                      <h2>{plan.name}</h2>

                      <p className="pricing-description">{plan.description}</p>

                      <div className="pricing-price">
                        <strong>
                          {isFree
                            ? "Free"
                            : formatPrice(price?.amountPaise, price?.currency)}
                        </strong>

                        {!isFree && (
                          <span>
                            / {interval === "monthly" ? "month" : "year"}
                          </span>
                        )}
                      </div>

                      <p className="pricing-billing-note">
                        {isFree
                          ? "No subscription payment"
                          : interval === "monthly"
                            ? "Billed monthly"
                            : "Billed annually"}
                      </p>

                      <div className="pricing-card-divider" />

                      <h3>What's included</h3>

                      <div className="pricing-features-box">
                        <ul
                          className={`pricing-feature-list ${
                            isExpanded ? "expanded" : ""
                          }`}
                        >
                          {features.map(([key]) => (
                            <li key={key}>
                              <Check size={16} />
                              <span>{FEATURE_LABELS[key]}</span>
                            </li>
                          ))}
                        </ul>

                        {features.length > INITIAL_FEATURE_COUNT && (
                          <button
                            type="button"
                            className="pricing-more-btn"
                            onClick={(event) => {
                              event.stopPropagation();
                              togglePlanFeatures(plan.code);
                            }}
                          >
                            {isExpanded ? (
                              <>
                                Show less
                                <ChevronUp size={15} />
                              </>
                            ) : (
                              <>
                                More features
                                <ChevronDown size={15} />
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <h3 className="pricing-limits-heading">Usage limits</h3>

                      <ul className="pricing-limit-list">
                        {limits.map(([key, value]) => (
                          <li key={key}>
                            <span>{LIMIT_LABELS[key]}</span>
                            <strong>{formatLimit(value)}</strong>
                          </li>
                        ))}
                      </ul>

                      {!hasPrice ? (
                        <button
                          type="button"
                          className="pricing-action"
                          disabled
                          onClick={(event) => event.stopPropagation()}
                        >
                          Price unavailable
                        </button>
                      ) : (
                        <Link
                          to={getPlanAction()}
                          className={`pricing-action ${
                            isSelected ? "pricing-action-primary" : ""
                          }`}
                          onClick={(event) => event.stopPropagation()}
                        >
                          {isAuthenticated
                            ? "Manage subscription"
                            : isFree
                              ? "Get started free"
                              : "Get started"}

                          <ArrowRight size={17} />
                        </Link>
                      )}
                    </article>
                  );
                })}
              </div>

              <button
                type="button"
                className="pricing-carousel-arrow pricing-carousel-arrow-right"
                onClick={() => navigatePlan(1)}
                aria-label="Show next plan"
                disabled={plans.length < 2}
              >
                <ChevronRight size={27} />
              </button>
            </section>

            <section className="pricing-comparison">
              <div className="pricing-section-heading">
                <span className="pricing-eyebrow">PLAN COMPARISON</span>
                <h2>Compare all plans</h2>
                <p>See the available features and usage limits side by side.</p>
              </div>

              <div className="pricing-table-wrap">
                <table className="pricing-table">
                  <thead>
                    <tr>
                      <th>Features</th>
                      {plans.map((plan) => (
                        <th key={plan.code}>{plan.name}</th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {comparisonFeatures.map((feature) => (
                      <tr key={feature}>
                        <td>{FEATURE_LABELS[feature]}</td>

                        {plans.map((plan) => {
                          const enabled =
                            plan.entitlements?.features?.[feature] === true;

                          return (
                            <td key={plan.code}>
                              {enabled ? (
                                <Check className="pricing-check" size={18} />
                              ) : (
                                <X className="pricing-cross" size={17} />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}

                    {comparisonLimits.map((limit) => (
                      <tr key={limit}>
                        <td>{LIMIT_LABELS[limit]}</td>

                        {plans.map((plan) => (
                          <td key={plan.code}>
                            {formatLimit(plan.entitlements?.limits?.[limit])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="pricing-bottom-cta">
              <span className="pricing-eyebrow">READY TO GET STARTED?</span>

              <h2>Bring your retail operations together.</h2>

              <p>
                Create your RetailFlow account and choose the right plan for
                your business.
              </p>

              <Link
                to={isAuthenticated ? "/subscription" : "/register"}
                className="pricing-action pricing-action-primary"
              >
                {isAuthenticated
                  ? "Manage subscription"
                  : "Create your account"}

                <ArrowRight size={17} />
              </Link>
            </section>
          </>
        )}
      </main>
    </PublicLayout>
  );
}
