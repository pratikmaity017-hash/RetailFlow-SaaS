import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../features/auth/useAuth";
import { useNotifications } from "../features/notifications/NotificationContext";

import "./global-header.css";

function HeaderIcon({ name }) {
  if (name === "bell") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M5 21a7 7 0 0 1 14 0" />
    </svg>
  );
}

export default function GlobalHeader() {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();

  const displayName = user?.name?.trim() || "Account";
  const email = user?.email || "";

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  return (
    <header className="global-header">
      <div className="global-header-left">
        <span className="global-header-eyebrow">WORKSPACE</span>
        <span className="global-header-title">RetailFlow</span>
      </div>

      <div className="global-header-actions">
        <NavLink
          to="/notifications"
          className={({ isActive }) =>
            `global-header-icon-button ${isActive ? "active" : ""}`
          }
          aria-label={`Notifications, ${unreadCount} unread`}
          title="Notifications"
        >
          <HeaderIcon name="bell" />

          {unreadCount > 0 && (
            <span className="global-header-notification-badge">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </NavLink>

        <Link
          to="/profile"
          className="global-header-profile"
          aria-label="Open profile"
          title="Profile"
        >
          <span className="global-header-avatar">{initials || "A"}</span>

          <span className="global-header-user-info">
            <strong>{displayName}</strong>
            <small>{email}</small>
          </span>

          <span className="global-header-profile-arrow">⌄</span>
        </Link>
      </div>
    </header>
  );
}
