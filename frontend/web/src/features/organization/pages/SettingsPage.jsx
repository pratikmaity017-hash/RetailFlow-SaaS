import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import {
  Building2,
  Settings as SettingsIcon,
  Save,
  RefreshCw,
  MapPin,
  Globe,
  Clock,
  ShieldCheck,
  UserRound,
  ShieldAlert,
  AlertTriangle,
  X,
  LockKeyhole,
  Trash2,
  Power,
  KeyRound,
  CheckCircle2,
} from "lucide-react";

import { useAuth } from "../../auth/useAuth";
import { getUserOrganizations } from "../organizationService";
import {
  getOrganizationProfile,
  updateOrganizationProfile,
  getOrganizationSettings,
  updateOrganizationSettings,
} from "../organizationSettingsService";
import { submitLifecycleAction } from "../../lifecycle/lifecycleService";

import "./settings.css";

const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";

const DEFAULT_PROFILE = {
  name: "",
  email: "",
  phone: "",
  address: {
    street: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
  },
};

const DEFAULT_SETTINGS = {
  locale: "en-IN",
  timezone: "Asia/Kolkata",
  dateFormat: "DD/MM/YYYY",
  timeFormat: "12h",
};

const TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Dhaka",
  "Asia/Karachi",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
];

const LIFECYCLE_ACTIONS = {
  account: {
    deactivate: {
      title: "Deactivate your account?",
      description:
        "Your account access will be suspended. You will not be able to use RetailFlow until the account is recovered.",
      button: "Deactivate Account",
    },
    deletion: {
      title: "Request account deletion?",
      description:
        "Your account will enter a deletion-pending state. Permanent deletion is scheduled after the 30-day recovery period, subject to applicable retention requirements.",
      button: "Request Account Deletion",
    },
  },
  organization: {
    deactivate: {
      title: "Deactivate this organization?",
      description:
        "Organization access will be suspended for its members. This does not automatically cancel billing or subscriptions.",
      button: "Deactivate Organization",
    },
    deletion: {
      title: "Request organization deletion?",
      description:
        "This organization will enter a deletion-pending state. Permanent deletion is scheduled after the 30-day recovery period, subject to applicable retention requirements.",
      button: "Request Organization Deletion",
    },
  },
};

function getLifecycleError(error) {
  return (
    error.response?.data?.error?.message ||
    error.response?.data?.message ||
    error.message ||
    "Unable to complete this request."
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [organizations, setOrganizations] = useState([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");

  const [activeTab, setActiveTab] = useState("profile");

  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [lifecycleModal, setLifecycleModal] = useState(null);
  const [reauthMethod, setReauthMethod] = useState("password");
  const [password, setPassword] = useState("");
  const [isSubmittingLifecycle, setIsSubmittingLifecycle] = useState(false);
  const [lifecycleError, setLifecycleError] = useState("");

  const selectedOrganization = organizations.find(
    (item) => item.organization.id === selectedOrganizationId,
  );

  const userRole = selectedOrganization?.role || "";
  const canEdit = ["owner", "manager"].includes(userRole);
  const isOrganizationOwner = userRole === "owner";

  const accountEmail = user?.email || "";

  const loadOrganizationData = useCallback(async () => {
    if (!selectedOrganizationId) return;

    try {
      setIsLoading(true);
      setError("");
      setSuccess("");

      const [profileData, settingsData] = await Promise.all([
        getOrganizationProfile(selectedOrganizationId),
        getOrganizationSettings(selectedOrganizationId),
      ]);

      setProfile({
        ...DEFAULT_PROFILE,
        ...profileData,
        address: {
          ...DEFAULT_PROFILE.address,
          ...(profileData?.address || {}),
        },
      });

      setSettings({
        ...DEFAULT_SETTINGS,
        ...(settingsData || {}),
      });
    } catch (err) {
      setError(err.message || "Unable to load organization settings.");
    } finally {
      setIsLoading(false);
    }
  }, [selectedOrganizationId]);

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      try {
        const response = await getUserOrganizations();

        if (!mounted) return;

        const availableOrganizations = response?.data?.organizations || [];

        setOrganizations(availableOrganizations);

        if (availableOrganizations.length === 0) {
          setActiveTab("account");
          setIsLoading(false);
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
        if (mounted) {
          setError(err.message || "Unable to load organizations.");
          setIsLoading(false);
          setActiveTab("account");
        }
      }
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (selectedOrganizationId) {
      loadOrganizationData();
    }
  }, [loadOrganizationData, selectedOrganizationId]);

  function clearAlerts() {
    setError("");
    setSuccess("");
  }

  function handleOrganizationChange(event) {
    const organizationId = event.target.value;

    setSelectedOrganizationId(organizationId);
    localStorage.setItem(ORGANIZATION_STORAGE_KEY, organizationId);
    clearAlerts();
  }

  function handleProfileChange(event) {
    const { name, value } = event.target;

    if (name.startsWith("address.")) {
      const field = name.split(".")[1];

      setProfile((previous) => ({
        ...previous,
        address: {
          ...previous.address,
          [field]: value,
        },
      }));

      return;
    }

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleSettingsChange(event) {
    const { name, value } = event.target;

    setSettings((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleProfileSave(event) {
    event.preventDefault();

    if (!canEdit || !selectedOrganizationId) return;

    clearAlerts();

    try {
      setIsSavingProfile(true);

      const payload = {
        name: profile.name.trim(),
        email: profile.email.trim(),
        phone: profile.phone.trim(),
        address: Object.fromEntries(
          Object.entries(profile.address).map(([key, value]) => [
            key,
            value.trim(),
          ]),
        ),
      };

      const updated = await updateOrganizationProfile(
        selectedOrganizationId,
        payload,
      );

      setProfile((previous) => ({
        ...previous,
        ...updated,
        address: {
          ...previous.address,
          ...(updated?.address || {}),
        },
      }));

      setSuccess("Organization profile updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update organization profile.");
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleSettingsSave(event) {
    event.preventDefault();

    if (!canEdit || !selectedOrganizationId) return;

    clearAlerts();

    try {
      setIsSavingSettings(true);

      const updated = await updateOrganizationSettings(
        selectedOrganizationId,
        settings,
      );

      setSettings({
        ...DEFAULT_SETTINGS,
        ...updated,
      });

      setSuccess("Organization preferences updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update organization preferences.");
    } finally {
      setIsSavingSettings(false);
    }
  }

  function openLifecycleModal(resourceType, action) {
    if (
      resourceType === "organization" &&
      (!selectedOrganizationId || !isOrganizationOwner)
    ) {
      return;
    }

    setLifecycleModal({ resourceType, action });
    setReauthMethod("password");
    setPassword("");
    setLifecycleError("");
    clearAlerts();
  }

  function closeLifecycleModal() {
    if (isSubmittingLifecycle) return;

    setLifecycleModal(null);
    setPassword("");
    setLifecycleError("");
  }

  async function submitLifecycle(resourceType, action, reauthentication) {
    if (isSubmittingLifecycle) return;

    setLifecycleError("");

    try {
      setIsSubmittingLifecycle(true);

      await submitLifecycleAction({
        resourceType,
        action,
        organizationId:
          resourceType === "organization" ? selectedOrganizationId : undefined,
        reauthentication,
      });

      setLifecycleModal(null);
      setPassword("");

      if (resourceType === "account") {
        try {
          await logout();
        } finally {
          navigate("/login", {
            replace: true,
            state: {
              message:
                action === "deletion"
                  ? "Your account deletion request has been submitted."
                  : "Your account has been deactivated.",
            },
          });
        }

        return;
      }

      setSuccess(
        action === "deletion"
          ? "Organization deletion request submitted successfully."
          : "Organization deactivated successfully.",
      );

      setIsLoading(true);

      try {
        const response = await getUserOrganizations();
        const updatedOrganizations = response?.data?.organizations || [];

        setOrganizations(updatedOrganizations);

        const stillAvailable = updatedOrganizations.some(
          (item) => item.organization.id === selectedOrganizationId,
        );

        if (!stillAvailable) {
          const nextOrganization = updatedOrganizations[0];

          if (nextOrganization) {
            const nextId = nextOrganization.organization.id;
            setSelectedOrganizationId(nextId);
            localStorage.setItem(ORGANIZATION_STORAGE_KEY, nextId);
          } else {
            setSelectedOrganizationId("");
            localStorage.removeItem(ORGANIZATION_STORAGE_KEY);
            setActiveTab("account");
          }
        }
      } catch {
        // The lifecycle request has already succeeded.
        // Keep the success message and let the user refresh if needed.
      } finally {
        setIsLoading(false);
      }
    } catch (err) {
      setLifecycleError(getLifecycleError(err));
    } finally {
      setIsSubmittingLifecycle(false);
    }
  }

  function handlePasswordLifecycleSubmit(event) {
    event.preventDefault();

    if (!password.trim() || !lifecycleModal) {
      setLifecycleError("Enter your password to continue.");
      return;
    }

    submitLifecycle(lifecycleModal.resourceType, lifecycleModal.action, {
      method: "password",
      password,
    });
  }

  function handleGoogleLifecycleSuccess(credentialResponse) {
    const idToken = credentialResponse?.credential;

    if (!idToken || !lifecycleModal) {
      setLifecycleError("Google authentication failed. Please try again.");
      return;
    }

    submitLifecycle(lifecycleModal.resourceType, lifecycleModal.action, {
      method: "google",
      idToken,
    });
  }

  const currentLifecycleDetails = lifecycleModal
    ? LIFECYCLE_ACTIONS[lifecycleModal.resourceType][lifecycleModal.action]
    : null;

  if (isLoading) {
    return (
      <main className="settings-page">
        <div className="settings-loading">
          <RefreshCw size={23} className="settings-spin" />
          <p>Loading settings...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="settings-page">
      <header className="settings-header">
        <div>
          <span className="settings-eyebrow">
            ACCOUNT & WORKSPACE CONFIGURATION
          </span>
          <h1>Settings</h1>
          <p>Manage your workspace, preferences and account security.</p>
        </div>

        {organizations.length > 0 && (
          <div className="settings-org-selector">
            <Building2 size={18} />

            <select
              value={selectedOrganizationId}
              onChange={handleOrganizationChange}
              aria-label="Select organization"
            >
              {organizations.map((item) => (
                <option key={item.organization.id} value={item.organization.id}>
                  {item.organization.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      {selectedOrganization && (
        <section className="settings-context">
          <div className="settings-context-icon">
            <Building2 size={21} />
          </div>

          <div>
            <strong>{selectedOrganization.organization.name}</strong>
            <span>Your role: {userRole.replaceAll("_", " ")}</span>
          </div>

          <div className="settings-context-status">
            <ShieldCheck size={16} />
            Organization selected
          </div>
        </section>
      )}

      {error && (
        <div className="settings-alert error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="settings-alert success" role="status">
          {success}
        </div>
      )}

      <div className="settings-layout">
        <aside className="settings-navigation">
          {organizations.length > 0 && (
            <>
              <button
                type="button"
                className={activeTab === "profile" ? "active" : ""}
                onClick={() => {
                  setActiveTab("profile");
                  clearAlerts();
                }}
              >
                <Building2 size={18} />
                <span>Organization Profile</span>
              </button>

              <button
                type="button"
                className={activeTab === "preferences" ? "active" : ""}
                onClick={() => {
                  setActiveTab("preferences");
                  clearAlerts();
                }}
              >
                <SettingsIcon size={18} />
                <span>Preferences</span>
              </button>
            </>
          )}

          <button
            type="button"
            className={activeTab === "account" ? "active" : ""}
            onClick={() => {
              setActiveTab("account");
              clearAlerts();
            }}
          >
            <UserRound size={18} />
            <span>Account & Security</span>
          </button>
        </aside>

        <section className="settings-content">
          {activeTab === "profile" && selectedOrganization && (
            <form onSubmit={handleProfileSave}>
              <div className="settings-section-heading">
                <div className="settings-heading-icon">
                  <Building2 size={20} />
                </div>

                <div>
                  <h2>Organization Profile</h2>
                  <p>Business identity and contact information.</p>
                </div>
              </div>

              <div className="settings-form-grid">
                <div className="settings-field full">
                  <label htmlFor="organization-name">Organization Name</label>
                  <input
                    id="organization-name"
                    name="name"
                    value={profile.name}
                    onChange={handleProfileChange}
                    minLength={2}
                    maxLength={150}
                    required
                    disabled={!canEdit}
                  />
                </div>

                <div className="settings-field">
                  <label htmlFor="organization-email">Business Email</label>
                  <input
                    id="organization-email"
                    type="email"
                    name="email"
                    value={profile.email}
                    onChange={handleProfileChange}
                    maxLength={254}
                    disabled={!canEdit}
                  />
                </div>

                <div className="settings-field">
                  <label htmlFor="organization-phone">Phone Number</label>
                  <input
                    id="organization-phone"
                    type="tel"
                    name="phone"
                    value={profile.phone}
                    onChange={handleProfileChange}
                    maxLength={20}
                    disabled={!canEdit}
                  />
                </div>
              </div>

              <div className="settings-divider" />

              <div className="settings-section-heading">
                <div className="settings-heading-icon">
                  <MapPin size={20} />
                </div>

                <div>
                  <h2>Business Address</h2>
                  <p>Your organization's registered business address.</p>
                </div>
              </div>

              <div className="settings-form-grid">
                <div className="settings-field full">
                  <label htmlFor="address-street">Street Address</label>
                  <input
                    id="address-street"
                    name="address.street"
                    value={profile.address.street}
                    onChange={handleProfileChange}
                    maxLength={150}
                    disabled={!canEdit}
                  />
                </div>

                <div className="settings-field">
                  <label htmlFor="address-city">City</label>
                  <input
                    id="address-city"
                    name="address.city"
                    value={profile.address.city}
                    onChange={handleProfileChange}
                    maxLength={100}
                    disabled={!canEdit}
                  />
                </div>

                <div className="settings-field">
                  <label htmlFor="address-state">State</label>
                  <input
                    id="address-state"
                    name="address.state"
                    value={profile.address.state}
                    onChange={handleProfileChange}
                    maxLength={100}
                    disabled={!canEdit}
                  />
                </div>

                <div className="settings-field">
                  <label htmlFor="address-postal">Postal Code</label>
                  <input
                    id="address-postal"
                    name="address.postalCode"
                    value={profile.address.postalCode}
                    onChange={handleProfileChange}
                    maxLength={20}
                    disabled={!canEdit}
                  />
                </div>

                <div className="settings-field">
                  <label htmlFor="address-country">Country</label>
                  <input
                    id="address-country"
                    name="address.country"
                    value={profile.address.country}
                    onChange={handleProfileChange}
                    maxLength={100}
                    disabled={!canEdit}
                  />
                </div>
              </div>

              {!canEdit && (
                <p className="settings-permission-note">
                  You have read-only access to organization settings.
                </p>
              )}

              {canEdit && (
                <div className="settings-actions">
                  <button
                    type="submit"
                    className="settings-save-button"
                    disabled={isSavingProfile}
                  >
                    <Save size={17} />
                    {isSavingProfile ? "Saving..." : "Save Profile"}
                  </button>
                </div>
              )}
            </form>
          )}

          {activeTab === "preferences" && selectedOrganization && (
            <form onSubmit={handleSettingsSave}>
              <div className="settings-section-heading">
                <div className="settings-heading-icon">
                  <Globe size={20} />
                </div>

                <div>
                  <h2>Regional Preferences</h2>
                  <p>Configure how dates and times are displayed.</p>
                </div>
              </div>

              <div className="settings-form-grid">
                <div className="settings-field full">
                  <label htmlFor="settings-locale">Language & Locale</label>
                  <select
                    id="settings-locale"
                    name="locale"
                    value={settings.locale}
                    onChange={handleSettingsChange}
                    disabled={!canEdit}
                  >
                    <option value="en-IN">English (India)</option>
                  </select>
                  <small>
                    Additional languages can be introduced when supported.
                  </small>
                </div>

                <div className="settings-field full">
                  <label htmlFor="settings-timezone">
                    <Clock size={15} />
                    Timezone
                  </label>
                  <select
                    id="settings-timezone"
                    name="timezone"
                    value={settings.timezone}
                    onChange={handleSettingsChange}
                    disabled={!canEdit}
                  >
                    {!TIMEZONES.includes(settings.timezone) && (
                      <option value={settings.timezone}>
                        {settings.timezone}
                      </option>
                    )}

                    {TIMEZONES.map((timezone) => (
                      <option key={timezone} value={timezone}>
                        {timezone.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="settings-field">
                  <label htmlFor="settings-date-format">Date Format</label>
                  <select
                    id="settings-date-format"
                    name="dateFormat"
                    value={settings.dateFormat}
                    onChange={handleSettingsChange}
                    disabled={!canEdit}
                  >
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </div>

                <div className="settings-field">
                  <label htmlFor="settings-time-format">Time Format</label>
                  <select
                    id="settings-time-format"
                    name="timeFormat"
                    value={settings.timeFormat}
                    onChange={handleSettingsChange}
                    disabled={!canEdit}
                  >
                    <option value="12h">12-hour (AM/PM)</option>
                    <option value="24h">24-hour</option>
                  </select>
                </div>
              </div>

              {!canEdit && (
                <p className="settings-permission-note">
                  You have read-only access to organization settings.
                </p>
              )}

              {canEdit && (
                <div className="settings-actions">
                  <button
                    type="submit"
                    className="settings-save-button"
                    disabled={isSavingSettings}
                  >
                    <Save size={17} />
                    {isSavingSettings ? "Saving..." : "Save Preferences"}
                  </button>
                </div>
              )}
            </form>
          )}

          {activeTab === "account" && (
            <div className="settings-account-panel">
              <div className="settings-section-heading">
                <div className="settings-heading-icon">
                  <ShieldAlert size={20} />
                </div>

                <div>
                  <h2>Account & Security</h2>
                  <p>Manage access to your RetailFlow account.</p>
                </div>
              </div>

              <section className="settings-account-identity">
                <div className="settings-account-identity-icon">
                  <UserRound size={22} />
                </div>
                <div>
                  <strong>{accountEmail || "Signed-in account"}</strong>
                  <span>Current authenticated account</span>
                </div>
                <CheckCircle2 size={19} className="settings-account-check" />
              </section>

              <div className="settings-divider" />

              <div className="settings-lifecycle-intro">
                <h3>Account lifecycle</h3>
                <p>
                  These actions affect your RetailFlow account.
                  Re-authentication is required before a request can be
                  submitted.
                </p>
              </div>

              <div className="settings-lifecycle-list">
                <article className="settings-lifecycle-card">
                  <div className="settings-lifecycle-icon">
                    <Power size={19} />
                  </div>
                  <div className="settings-lifecycle-copy">
                    <h4>Deactivate Account</h4>
                    <p>
                      Temporarily suspend access to your account. You can
                      recover it within the recovery period.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="settings-lifecycle-button"
                    onClick={() => openLifecycleModal("account", "deactivate")}
                  >
                    Deactivate
                  </button>
                </article>

                <article className="settings-lifecycle-card danger">
                  <div className="settings-lifecycle-icon">
                    <Trash2 size={19} />
                  </div>
                  <div className="settings-lifecycle-copy">
                    <h4>Request Account Deletion</h4>
                    <p>
                      Schedule your account for deletion after the 30-day
                      recovery period, subject to required data retention.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="settings-lifecycle-button danger"
                    onClick={() => openLifecycleModal("account", "deletion")}
                  >
                    Request Deletion
                  </button>
                </article>
              </div>

              {organizations.length > 0 && (
                <>
                  <div className="settings-divider" />

                  <div className="settings-lifecycle-intro">
                    <h3>Organization lifecycle</h3>
                    <p>
                      These actions affect the selected organization and its
                      members. Only the organization owner can manage them.
                    </p>
                  </div>

                  {isOrganizationOwner ? (
                    <div className="settings-lifecycle-list">
                      <article className="settings-lifecycle-card">
                        <div className="settings-lifecycle-icon">
                          <Power size={19} />
                        </div>
                        <div className="settings-lifecycle-copy">
                          <h4>Deactivate Organization</h4>
                          <p>
                            Suspend access for this organization's members.
                            Billing is not automatically cancelled.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="settings-lifecycle-button"
                          onClick={() =>
                            openLifecycleModal("organization", "deactivate")
                          }
                        >
                          Deactivate
                        </button>
                      </article>

                      <article className="settings-lifecycle-card danger">
                        <div className="settings-lifecycle-icon">
                          <Trash2 size={19} />
                        </div>
                        <div className="settings-lifecycle-copy">
                          <h4>Request Organization Deletion</h4>
                          <p>
                            Schedule this organization for deletion after the
                            30-day recovery period.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="settings-lifecycle-button danger"
                          onClick={() =>
                            openLifecycleModal("organization", "deletion")
                          }
                        >
                          Request Deletion
                        </button>
                      </article>
                    </div>
                  ) : (
                    <p className="settings-permission-note">
                      Only the owner of the selected organization can manage its
                      lifecycle.
                    </p>
                  )}
                </>
              )}

              <div className="settings-recovery-notice">
                <ShieldCheck size={19} />
                <div>
                  <strong>30-day recovery period</strong>
                  <p>
                    Deactivation and deletion requests are not immediate
                    permanent deletion. Eligible resources can be recovered
                    during the 30-day recovery period. Certain financial and
                    legal records may need to be retained as required by law.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab !== "account" &&
            !selectedOrganization &&
            organizations.length === 0 && (
              <div className="settings-empty">
                <Building2 size={32} />
                <h2>No organization found</h2>
                <p>
                  You can still manage your account security and lifecycle
                  settings from the Account & Security tab.
                </p>
              </div>
            )}
        </section>
      </div>

      {lifecycleModal && currentLifecycleDetails && (
        <div
          className="settings-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeLifecycleModal();
            }
          }}
        >
          <section
            className="settings-lifecycle-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="lifecycle-modal-title"
          >
            <div className="settings-modal-header">
              <div className="settings-modal-heading-icon">
                <AlertTriangle size={21} />
              </div>

              <button
                type="button"
                className="settings-modal-close"
                onClick={closeLifecycleModal}
                disabled={isSubmittingLifecycle}
                aria-label="Close confirmation"
              >
                <X size={19} />
              </button>
            </div>

            <h2 id="lifecycle-modal-title">{currentLifecycleDetails.title}</h2>

            <p className="settings-modal-description">
              {currentLifecycleDetails.description}
            </p>

            <div className="settings-modal-warning">
              <ShieldAlert size={18} />
              <p>
                You will have a <strong>30-day recovery period</strong>.
                Permanent deletion will not happen immediately. Applicable legal
                and financial retention obligations still apply.
              </p>
            </div>

            <div className="settings-modal-resource">
              <span>
                {lifecycleModal.resourceType === "account"
                  ? "Account"
                  : "Organization"}
              </span>
              <strong>
                {lifecycleModal.resourceType === "account"
                  ? accountEmail || "Your account"
                  : selectedOrganization?.organization.name ||
                    "Selected organization"}
              </strong>
            </div>

            <div className="settings-modal-reauth">
              <h3>
                <LockKeyhole size={16} />
                Verify your identity
              </h3>
              <p>Re-authenticate before confirming this sensitive action.</p>

              <div className="settings-reauth-options">
                <button
                  type="button"
                  className={reauthMethod === "password" ? "active" : ""}
                  onClick={() => {
                    setReauthMethod("password");
                    setLifecycleError("");
                  }}
                  disabled={isSubmittingLifecycle}
                >
                  <KeyRound size={15} />
                  Password
                </button>

                <button
                  type="button"
                  className={reauthMethod === "google" ? "active" : ""}
                  onClick={() => {
                    setReauthMethod("google");
                    setLifecycleError("");
                  }}
                  disabled={isSubmittingLifecycle}
                >
                  <Globe size={15} />
                  Google
                </button>
              </div>

              {reauthMethod === "password" ? (
                <form
                  className="settings-reauth-form"
                  onSubmit={handlePasswordLifecycleSubmit}
                >
                  <label htmlFor="lifecycle-password">
                    Current account password
                  </label>
                  <input
                    id="lifecycle-password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                    disabled={isSubmittingLifecycle}
                    placeholder="Enter your password"
                  />

                  <button
                    type="submit"
                    className="settings-lifecycle-confirm"
                    disabled={isSubmittingLifecycle || !password.trim()}
                  >
                    {isSubmittingLifecycle
                      ? "Verifying..."
                      : currentLifecycleDetails.button}
                  </button>
                </form>
              ) : (
                <div className="settings-google-reauth">
                  <p>Continue with Google to verify your identity.</p>
                  <GoogleLogin
                    onSuccess={handleGoogleLifecycleSuccess}
                    onError={() =>
                      setLifecycleError(
                        "Google authentication failed. Please try again.",
                      )
                    }
                    text="continue_with"
                    shape="rectangular"
                    theme="outline"
                    size="large"
                  />
                  {isSubmittingLifecycle && (
                    <p className="settings-lifecycle-processing">
                      Verifying identity and submitting request...
                    </p>
                  )}
                </div>
              )}

              {lifecycleError && (
                <div className="settings-alert error" role="alert">
                  {lifecycleError}
                </div>
              )}
            </div>

            <p className="settings-modal-final-note">
              This action cannot be submitted without successful
              re-authentication.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
