import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Settings as SettingsIcon,
  Save,
  RefreshCw,
  MapPin,
  Globe,
  Clock,
  ShieldCheck,
} from "lucide-react";

import { getUserOrganizations } from "../organizationService";

import {
  getOrganizationProfile,
  updateOrganizationProfile,
  getOrganizationSettings,
  updateOrganizationSettings,
} from "../organizationSettingsService";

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

export default function SettingsPage() {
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

  const selectedOrganization = organizations.find(
    (item) => item.organization.id === selectedOrganizationId,
  );

  const userRole = selectedOrganization?.role || "";

  const canEdit = ["owner", "manager"].includes(userRole);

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
        }
      }
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    loadOrganizationData();
  }, [loadOrganizationData]);

  function handleOrganizationChange(event) {
    const organizationId = event.target.value;

    setSelectedOrganizationId(organizationId);

    localStorage.setItem(ORGANIZATION_STORAGE_KEY, organizationId);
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

    if (!canEdit) return;

    setError("");
    setSuccess("");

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

    if (!canEdit) return;

    setError("");
    setSuccess("");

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

  if (isLoading) {
    return (
      <main className="settings-page">
        <div className="settings-loading">
          <RefreshCw size={23} className="settings-spin" />
          <p>Loading organization settings...</p>
        </div>
      </main>
    );
  }

  if (organizations.length === 0) {
    return (
      <main className="settings-page">
        <div className="settings-empty">
          <Building2 size={32} />
          <h2>No organization found</h2>
          <p>Create or join an organization to manage its settings.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="settings-page">
      <header className="settings-header">
        <div>
          <span className="settings-eyebrow">WORKSPACE CONFIGURATION</span>
          <h1>Organization Settings</h1>
          <p>Manage your organization profile and regional preferences.</p>
        </div>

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
      </header>

      <section className="settings-context">
        <div className="settings-context-icon">
          <Building2 size={21} />
        </div>

        <div>
          <strong>{selectedOrganization?.organization.name}</strong>
          <span>Your role: {userRole.replaceAll("_", " ")}</span>
        </div>

        <div className="settings-context-status">
          <ShieldCheck size={16} />
          Organization verified
        </div>
      </section>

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
          <button
            type="button"
            className={activeTab === "profile" ? "active" : ""}
            onClick={() => {
              setActiveTab("profile");
              setError("");
              setSuccess("");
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
              setError("");
              setSuccess("");
            }}
          >
            <SettingsIcon size={18} />
            <span>Preferences</span>
          </button>
        </aside>

        <section className="settings-content">
          {activeTab === "profile" ? (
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
          ) : (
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
        </section>
      </div>
    </main>
  );
}
