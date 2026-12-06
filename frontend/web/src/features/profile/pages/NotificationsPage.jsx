import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Check,
  CheckCheck,
  RefreshCw,
  LoaderCircle,
  CircleAlert,
  Users,
  UserPlus,
  Clock,
  CheckCircle2,
} from "lucide-react";

import { useNotifications } from "../../notifications/NotificationContext";
import {
  getNotifications,
  getInvitationNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  acceptInvitationFromNotification,
} from "../../notifications/notificationService";

import "./account-pages.css";

const INVITATION_TYPE = "team.invitation_received";
const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";

function formatDate(value) {
  if (!value) return "";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getInvitationStatusLabel(status) {
  const labels = {
    pending: "Pending",
    accepted: "Accepted",
    expired: "Expired",
    revoked: "Revoked",
    unavailable: "Unavailable",
  };

  return labels[status] || status || "Unavailable";
}

export default function NotificationsPage() {
  const { organizationId, refreshUnreadCount } = useNotifications();

  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [acceptingInvitationId, setAcceptingInvitationId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadNotifications = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");

      const params = {
        page: 1,
        limit: 50,
        unreadOnly: filter === "unread",
      };

      const requests = [
        getInvitationNotifications(params).then((result) =>
          (result?.notifications || []).map((item) => ({
            ...item,
            notificationCategory: "invitation",
          })),
        ),
      ];

      if (organizationId) {
        requests.push(
          getNotifications(organizationId, params).then((result) =>
            (result?.notifications || []).map((item) => ({
              ...item,
              notificationCategory: "organization",
            })),
          ),
        );
      }

      const results = await Promise.allSettled(requests);

      const invitationResult = results[0];
      const organizationResult = organizationId ? results[1] : null;

      const invitationItems =
        invitationResult.status === "fulfilled" ? invitationResult.value : [];

      const organizationItems =
        organizationResult?.status === "fulfilled"
          ? organizationResult.value
          : [];

      if (
        invitationResult.status === "rejected" &&
        (!organizationResult || organizationResult.status === "rejected")
      ) {
        throw invitationResult.reason;
      }

      if (
        organizationResult?.status === "rejected" &&
        invitationResult.status === "fulfilled"
      ) {
        console.error(
          "Unable to load organization notifications:",
          organizationResult.reason,
        );
      }

      const combined = [...invitationItems, ...organizationItems].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

      setNotifications(combined);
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

  async function handleMarkRead(notification) {
    if (notification.notificationCategory !== "organization") {
      return;
    }

    try {
      setIsUpdating(true);
      setError("");

      await markNotificationRead(organizationId, notification._id);

      await Promise.all([loadNotifications(), refreshUnreadCount()]);
    } catch (err) {
      setError(err.message || "Unable to update notification.");
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleMarkAllRead() {
    if (!organizationId) return;

    try {
      setIsUpdating(true);
      setError("");

      await markAllNotificationsRead(organizationId);

      await Promise.all([loadNotifications(), refreshUnreadCount()]);
    } catch (err) {
      setError(err.message || "Unable to update notifications.");
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleAcceptInvitation(notification) {
    const invitationId = notification.resourceId;

    if (!invitationId || notification.invitationStatus !== "pending") {
      return;
    }

    try {
      setAcceptingInvitationId(invitationId);
      setError("");
      setSuccess("");

      const result = await acceptInvitationFromNotification(invitationId);

      const acceptedOrganizationId = result?.organization?.id;
      const acceptedOrganizationName =
        result?.organization?.name ||
        notification.metadata?.organizationName ||
        "the organization";

      if (!acceptedOrganizationId) {
        throw new Error(
          "Invitation was accepted, but organization details were not returned. Please refresh the page.",
        );
      }

      // Automatically select the newly joined organization.
      localStorage.setItem(ORGANIZATION_STORAGE_KEY, acceptedOrganizationId);

      // Notify other components about the organization change.
      window.dispatchEvent(
        new CustomEvent("retailflow:organization-changed", {
          detail: {
            organizationId: acceptedOrganizationId,
          },
        }),
      );

      // Refresh the organization list in Dashboard.
      window.dispatchEvent(
        new CustomEvent("retailflow:organization-membership-updated", {
          detail: {
            organizationId: acceptedOrganizationId,
          },
        }),
      );

      setSuccess(
        `You have successfully joined ${acceptedOrganizationName}. It is now your active workspace.`,
      );

      await Promise.all([loadNotifications(), refreshUnreadCount()]);
    } catch (err) {
      setError(err.message || "Unable to accept this invitation.");
    } finally {
      setAcceptingInvitationId("");
    }
  }

  const hasUnreadOrganizationNotifications = notifications.some(
    (item) => item.notificationCategory === "organization" && !item.readAt,
  );

  return (
    <main className="account-page notifications-page">
      <header className="account-page-heading">
        <div>
          <span className="account-eyebrow">WORKSPACE UPDATES</span>
          <h1>Notifications</h1>
          <p>Stay updated with organization activity and team invitations.</p>
        </div>

        {organizationId && (
          <button
            type="button"
            className="notifications-mark-all"
            onClick={handleMarkAllRead}
            disabled={isUpdating || !hasUnreadOrganizationNotifications}
          >
            <CheckCheck size={16} />
            Mark workspace as read
          </button>
        )}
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

      {success && (
        <div className="notifications-success" role="status">
          <CheckCircle2 size={17} />
          {success}
        </div>
      )}

      {isLoading ? (
        <div className="notifications-state">
          <LoaderCircle className="notifications-spinner" size={26} />
          <strong>Loading notifications</strong>
        </div>
      ) : notifications.length === 0 ? (
        <div className="notifications-state">
          <Bell size={30} />
          <strong>No notifications yet</strong>
          <p>
            New organization activity and team invitations will appear here.
          </p>
          {!organizationId && <Link to="/profile">Go to profile</Link>}
        </div>
      ) : (
        <section className="notifications-list">
          {notifications.map((item) => {
            const isInvitation =
              item.notificationCategory === "invitation" ||
              item.type === INVITATION_TYPE;

            const invitationId = item.resourceId;
            const invitationStatus = item.invitationStatus;
            const isAccepting = acceptingInvitationId === invitationId;

            return (
              <article
                key={`${item.notificationCategory}-${item._id}`}
                className={`notification-item ${item.readAt ? "is-read" : "is-unread"} ${isInvitation ? "is-invitation" : ""}`}
              >
                <div className="notification-item-icon">
                  {isInvitation ? <UserPlus size={18} /> : <Bell size={18} />}
                </div>

                <div className="notification-item-content">
                  <div className="notification-item-heading">
                    <strong>{item.title}</strong>
                    {!item.readAt && (
                      <span className="notification-unread-dot" />
                    )}
                  </div>

                  <p>{item.message}</p>

                  {isInvitation && (
                    <div className="notification-invitation-details">
                      <div>
                        <Users size={15} />
                        <span>
                          Organization:{" "}
                          <strong>
                            {item.metadata?.organizationName || "Organization"}
                          </strong>
                        </span>
                      </div>

                      <div>
                        <UserPlus size={15} />
                        <span>
                          Invited by:{" "}
                          <strong>
                            {item.metadata?.inviterName || "Team administrator"}
                          </strong>
                        </span>
                      </div>

                      <div>
                        <span>
                          Role:{" "}
                          <strong>{item.metadata?.role || "Member"}</strong>
                        </span>
                      </div>

                      {item.metadata?.expiresAt && (
                        <div>
                          <Clock size={15} />
                          <span>
                            Expires:{" "}
                            <strong>
                              {formatDate(item.metadata.expiresAt)}
                            </strong>
                          </span>
                        </div>
                      )}

                      <div className="notification-invitation-status">
                        Status:{" "}
                        <strong>
                          {getInvitationStatusLabel(invitationStatus)}
                        </strong>
                      </div>

                      {item.canAccept && invitationStatus === "pending" && (
                        <button
                          type="button"
                          className="notification-accept-button"
                          onClick={() => handleAcceptInvitation(item)}
                          disabled={Boolean(acceptingInvitationId)}
                        >
                          {isAccepting ? (
                            <>
                              <LoaderCircle
                                size={16}
                                className="notifications-spinner"
                              />
                              Accepting...
                            </>
                          ) : (
                            <>
                              <Check size={16} />
                              Accept Invitation
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  <time dateTime={item.createdAt}>
                    {formatDate(item.createdAt)}
                  </time>
                </div>

                {!isInvitation && !item.readAt && (
                  <button
                    type="button"
                    className="notification-read-button"
                    onClick={() => handleMarkRead(item)}
                    disabled={isUpdating}
                    title="Mark as read"
                    aria-label="Mark notification as read"
                  >
                    <Check size={17} />
                  </button>
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
