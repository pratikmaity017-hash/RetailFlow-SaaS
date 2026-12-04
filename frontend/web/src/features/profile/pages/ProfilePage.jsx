import { useEffect, useState } from "react";
import {
  UserRound,
  Mail,
  Building2,
  Phone,
  MapPin,
  ShieldCheck,
  BriefcaseBusiness,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
  ChevronDown,
} from "lucide-react";

import { useAuth } from "../../auth/useAuth";
import { getUserOrganizations } from "../../organization/organizationService";
import { getOrganizationProfile } from "../../organization/organizationSettingsService";
import "./account-pages.css";

const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";

function Detail({ icon: Icon, label, value }) {
  return (
    <div className="profile-info-row">
      <div className="profile-info-icon">
        <Icon size={17} strokeWidth={1.8} />
      </div>
      <div className="profile-info-content">
        <span>{label}</span>
        <strong>{value || "Not available"}</strong>
      </div>
    </div>
  );
}

function SectionHeader({ icon: Icon, eyebrow, title, description }) {
  return (
    <div className="profile-section-header">
      <div className="profile-section-icon">
        <Icon size={19} strokeWidth={1.8} />
      </div>
      <div className="profile-section-title">
        <span>{eyebrow}</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user } = useAuth();

  const [organizations, setOrganizations] = useState([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");
  const [isOrganizationsLoading, setIsOrganizationsLoading] = useState(true);

  const [organization, setOrganization] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [organizationError, setOrganizationError] = useState("");

  const name = user?.name || "Not available";
  const email = user?.email || "Not available";

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  const selectedOrganization = organizations.find(
    (item) => item.organization.id === selectedOrganizationId,
  );

  // Load only organizations accessible to the authenticated user.
  useEffect(() => {
    let active = true;

    async function loadOrganizations() {
      try {
        setIsOrganizationsLoading(true);
        setOrganizationError("");

        const response = await getUserOrganizations();
        if (!active) return;

        const availableOrganizations = response?.data?.organizations || [];

        setOrganizations(availableOrganizations);

        const savedId = localStorage.getItem(ORGANIZATION_STORAGE_KEY);

        const savedOrganizationExists = availableOrganizations.some(
          (item) => item.organization.id === savedId,
        );

        const organizationId = savedOrganizationExists
          ? savedId
          : availableOrganizations[0]?.organization.id || "";

        setSelectedOrganizationId(organizationId);

        if (organizationId) {
          localStorage.setItem(ORGANIZATION_STORAGE_KEY, organizationId);
        } else {
          localStorage.removeItem(ORGANIZATION_STORAGE_KEY);
        }
      } catch (err) {
        if (active) {
          setOrganizationError(
            err.response?.data?.message ||
              err.message ||
              "Unable to load your organizations.",
          );
        }
      } finally {
        if (active) setIsOrganizationsLoading(false);
      }
    }

    loadOrganizations();

    return () => {
      active = false;
    };
  }, []);

  // Reload business information whenever the selected organization changes.
  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!selectedOrganizationId) {
        setOrganization(null);
        setIsLoading(false);
        setError("");
        return;
      }

      try {
        setIsLoading(true);
        setError("");
        setOrganization(null);

        const result = await getOrganizationProfile(selectedOrganizationId);

        if (active) setOrganization(result || null);
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Unable to load business information.",
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [selectedOrganizationId]);

  function handleOrganizationChange(event) {
    const organizationId = event.target.value;

    const isAccessible = organizations.some(
      (item) => item.organization.id === organizationId,
    );

    if (!isAccessible) return;

    localStorage.setItem(ORGANIZATION_STORAGE_KEY, organizationId);
    window.dispatchEvent(new Event("retailflow:organization-changed"));

    setSelectedOrganizationId(organizationId);
  }

  async function handleRetry() {
    if (!selectedOrganizationId) return;

    try {
      setIsLoading(true);
      setError("");

      const result = await getOrganizationProfile(selectedOrganizationId);

      setOrganization(result || null);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load business information.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  const address = organization?.address || {};

  const formattedAddress =
    typeof address === "string"
      ? address
      : [
          address.street,
          address.city,
          address.state,
          address.postalCode,
          address.country,
        ]
          .filter(Boolean)
          .join(", ");

  return (
    <main className="account-page">
      <header className="account-page-heading">
        <div>
          <div className="account-breadcrumb">
            <span>Workspace</span>
            <span className="account-breadcrumb-separator">/</span>
            <strong>My Profile</strong>
          </div>

          <h1>Account overview</h1>
          <p>Manage and review your personal and business identity.</p>
        </div>

        <div className="account-header-status">
          <span className="account-status-dot" />
          Account information
        </div>
      </header>

      <div className="profile-layout">
        <aside className="profile-sidebar">
          <section className="profile-identity-panel">
            <div className="profile-avatar-wrap">
              <div className="profile-avatar">{initials || "A"}</div>
              <span className="profile-avatar-status" />
            </div>

            <h2>{name}</h2>
            <p className="profile-sidebar-email">{email}</p>

            <div className="profile-account-badge">
              <ShieldCheck size={14} />
              Authenticated account
            </div>

            <div className="profile-sidebar-divider" />

            <div className="profile-org-switcher">
              <label htmlFor="profile-organization-select">
                <Building2 size={15} />
                CURRENT ORGANIZATION
              </label>

              <div className="profile-org-select-wrap">
                <select
                  id="profile-organization-select"
                  value={selectedOrganizationId}
                  onChange={handleOrganizationChange}
                  disabled={
                    isOrganizationsLoading || organizations.length === 0
                  }
                  aria-label="Switch organization"
                >
                  {isOrganizationsLoading ? (
                    <option value="">Loading organizations...</option>
                  ) : organizations.length === 0 ? (
                    <option value="">No organization available</option>
                  ) : (
                    organizations.map((item) => (
                      <option
                        key={item.organization.id}
                        value={item.organization.id}
                      >
                        {item.organization.name}
                      </option>
                    ))
                  )}
                </select>

                <ChevronDown size={16} className="profile-org-select-icon" />
              </div>

              {selectedOrganization && (
                <div className="profile-org-role">
                  <ShieldCheck size={13} />
                  Your role:{" "}
                  {selectedOrganization.role?.replaceAll("_", " ") || "Member"}
                </div>
              )}

              {organizationError && (
                <p className="profile-org-error" role="alert">
                  {organizationError}
                </p>
              )}
            </div>

            <div className="profile-sidebar-divider" />

            <span className="profile-sidebar-label">ACCOUNT NAVIGATION</span>

            <nav className="profile-navigation">
              <a
                href="#personal-information"
                className="profile-nav-item active"
              >
                <UserRound size={17} />
                <span>Personal information</span>
              </a>

              <a href="#business-information" className="profile-nav-item">
                <Building2 size={17} />
                <span>Business information</span>
              </a>
            </nav>
          </section>

          <section className="profile-sidebar-help">
            <div className="profile-help-icon">
              <BriefcaseBusiness size={18} />
            </div>
            <h3>Business details</h3>
            <p>
              Your business information is managed through your organization's
              settings.
            </p>
          </section>
        </aside>

        <div className="profile-content">
          <section className="profile-section-panel" id="personal-information">
            <SectionHeader
              icon={UserRound}
              eyebrow="PERSONAL ACCOUNT"
              title="Personal information"
              description="Your identity associated with your RetailFlow account."
            />

            <div className="profile-section-divider" />

            <div className="profile-information-list">
              <Detail icon={UserRound} label="Full name" value={name} />
              <Detail icon={Mail} label="Email address" value={email} />
            </div>

            <div className="profile-section-footer">
              <ShieldCheck size={15} />
              <span>
                This information comes from your authenticated account.
              </span>
            </div>
          </section>

          <section
            className="profile-section-panel business-profile-panel"
            id="business-information"
          >
            <SectionHeader
              icon={Building2}
              eyebrow="ORGANIZATION PROFILE"
              title="Business information"
              description="Contact and address information saved in organization settings."
            />

            <div className="profile-section-divider" />

            {isLoading || isOrganizationsLoading ? (
              <div className="profile-state">
                <LoaderCircle className="profile-loader" size={25} />
                <strong>Loading business information</strong>
                <span>
                  Fetching the selected organization's saved details...
                </span>
              </div>
            ) : error ? (
              <div className="profile-error-state" role="alert">
                <div className="profile-error-icon">
                  <AlertCircle size={20} />
                </div>

                <div className="profile-error-content">
                  <strong>Unable to load business information</strong>
                  <p>{error}</p>

                  <button
                    type="button"
                    className="profile-retry-button"
                    onClick={handleRetry}
                  >
                    <RefreshCw size={14} />
                    Try again
                  </button>
                </div>
              </div>
            ) : !selectedOrganizationId ? (
              <div className="profile-state">
                <Building2 size={25} />
                <strong>No organization selected</strong>
                <span>
                  Select an organization to view its business details.
                </span>
              </div>
            ) : (
              <div className="profile-information-list">
                <Detail
                  icon={Building2}
                  label="Business name"
                  value={organization?.name}
                />
                <Detail
                  icon={Mail}
                  label="Business email"
                  value={organization?.email}
                />
                <Detail
                  icon={Phone}
                  label="Phone number"
                  value={organization?.phone}
                />
                <Detail
                  icon={MapPin}
                  label="Business address"
                  value={formattedAddress}
                />
              </div>
            )}

            <div className="profile-section-footer business-footer">
              <Building2 size={15} />
              <span>
                These details are synced from your selected organization's saved
                Settings.
              </span>
            </div>
          </section>

          <div className="profile-bottom-note">
            <ShieldCheck size={17} />
            <p>
              Your account and organization information are displayed separately
              to keep personal identity and business identity distinct.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
