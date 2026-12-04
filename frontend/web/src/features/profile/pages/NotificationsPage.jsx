import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Check,
  CheckCheck,
  RefreshCw,
  LoaderCircle,
  CircleAlert,
} from "lucide-react";

import { useNotifications } from "../../notifications/NotificationContext";
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "../../notifications/notificationService";

import "./account-pages.css";

function formatDate(value) {
  if (!value) return "";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function NotificationsPage() {
  const { organizationId, refreshUnreadCount } = useNotifications();

  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async () => {
    if (!organizationId) {
      setNotifications([]);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError("");

      const result = await getNotifications(organizationId, {
        page: 1,
        limit: 50,
        unreadOnly: filter === "unread",
      });

      setNotifications(result?.notifications || []);
    } catch (err) {
      setError(err.message || "Unable to load notifications.");
    } finally {
      setIsLoading(false);
    }
  }, [organizationId, filter]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    function handleNewNotification() {
      loadNotifications();
    }

    window.addEventListener(
      "retailflow:notification-received",
      handleNewNotification,
    );

    return () => {
      window.removeEventListener(
        "retailflow:notification-received",
        handleNewNotification,
      );
    };
  }, [loadNotifications]);

  async function handleMarkRead(notificationId) {
    try {
      setIsUpdating(true);

      await markNotificationRead(organizationId, notificationId);

      await Promise.all([loadNotifications(), refreshUnreadCount()]);
    } catch (err) {
      setError(err.message || "Unable to update notification.");
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleMarkAllRead() {
    try {
      setIsUpdating(true);

      await markAllNotificationsRead(organizationId);

      await Promise.all([loadNotifications(), refreshUnreadCount()]);
    } catch (err) {
      setError(err.message || "Unable to update notifications.");
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <main className="account-page notifications-page">
      <header className="account-page-heading">
        <div>
          <span className="account-eyebrow">WORKSPACE UPDATES</span>
          <h1>Notifications</h1>
          <p>Stay updated with sales and other organization activity.</p>
        </div>

        <button
          type="button"
          className="notifications-mark-all"
          onClick={handleMarkAllRead}
          disabled={isUpdating || notifications.every((item) => item.readAt)}
        >
          <CheckCheck size={16} />
          Mark all as read
        </button>
      </header>

      <div className="notifications-toolbar">
        <div className="notifications-filters">
          <button
            type="button"
            className={filter === "all" ? "active" : ""}
            onClick={() => setFilter("all")}
          >
            All
          </button>

          <button
            type="button"
            className={filter === "unread" ? "active" : ""}
            onClick={() => setFilter("unread")}
          >
            Unread
          </button>
        </div>

        <button
          type="button"
          className="notifications-refresh"
          onClick={loadNotifications}
          disabled={isLoading}
          aria-label="Refresh notifications"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="notifications-error" role="alert">
          <CircleAlert size={17} />
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="notifications-state">
          <LoaderCircle className="notifications-spinner" size={26} />
          <strong>Loading notifications</strong>
        </div>
      ) : !organizationId ? (
        <div className="notifications-state">
          <Bell size={30} />
          <strong>No organization selected</strong>
          <p>Select an organization to view its notifications.</p>
          <Link to="/profile">Go to profile</Link>
        </div>
      ) : notifications.length === 0 ? (
        <div className="notifications-state">
          <Bell size={30} />
          <strong>No notifications yet</strong>
          <p>New workspace activity will appear here automatically.</p>
        </div>
      ) : (
        <section className="notifications-list">
          {notifications.map((item) => (
            <article
              key={item._id}
              className={`notification-item ${item.readAt ? "is-read" : "is-unread"}`}
            >
              <div className="notification-item-icon">
                <Bell size={18} />
              </div>

              <div className="notification-item-content">
                <div className="notification-item-heading">
                  <strong>{item.title}</strong>
                  {!item.readAt && <span className="notification-unread-dot" />}
                </div>

                <p>{item.message}</p>

                <time dateTime={item.createdAt}>
                  {formatDate(item.createdAt)}
                </time>
              </div>

              {!item.readAt && (
                <button
                  type="button"
                  className="notification-read-button"
                  onClick={() => handleMarkRead(item._id)}
                  disabled={isUpdating}
                  title="Mark as read"
                  aria-label="Mark notification as read"
                >
                  <Check size={17} />
                </button>
              )}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
