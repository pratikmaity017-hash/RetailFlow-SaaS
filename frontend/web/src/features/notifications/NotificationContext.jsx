import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { io } from "socket.io-client";

import { useAuth } from "../auth/useAuth";
import { getAccessToken } from "../../services/api/tokenStorage";
import {
  getUnreadCount,
  getInvitationNotifications,
} from "./notificationService";

const NotificationContext = createContext(null);

const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";
const INVITATION_NOTIFICATION_TYPE = "team.invitation_received";

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();

  const [organizationId, setOrganizationId] = useState(
    () => localStorage.getItem(ORGANIZATION_STORAGE_KEY) || "",
  );

  const [unreadCount, setUnreadCount] = useState(0);
  const [isConnected, setIsConnected] = useState(false);

  const refreshUnreadCount = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }

    const countRequests = [];

    if (organizationId) {
      countRequests.push(
        getUnreadCount(organizationId).catch((error) => {
          console.error(
            "Unable to load organization notification count:",
            error,
          );
          return 0;
        }),
      );
    } else {
      countRequests.push(Promise.resolve(0));
    }

    countRequests.push(
      getInvitationNotifications({ limit: 1 })
        .then((result) => result?.unreadCount ?? 0)
        .catch((error) => {
          console.error("Unable to load invitation notification count:", error);
          return 0;
        }),
    );

    const [organizationCount, invitationCount] =
      await Promise.all(countRequests);

    setUnreadCount(organizationCount + invitationCount);
  }, [organizationId, isAuthenticated]);

  useEffect(() => {
    function handleOrganizationChange() {
      setOrganizationId(localStorage.getItem(ORGANIZATION_STORAGE_KEY) || "");
    }

    window.addEventListener(
      "retailflow:organization-changed",
      handleOrganizationChange,
    );

    window.addEventListener("storage", handleOrganizationChange);

    return () => {
      window.removeEventListener(
        "retailflow:organization-changed",
        handleOrganizationChange,
      );
      window.removeEventListener("storage", handleOrganizationChange);
    };
  }, []);

  useEffect(() => {
    refreshUnreadCount();
  }, [refreshUnreadCount]);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setUnreadCount(0);
      setIsConnected(false);
      return;
    }

    const token = getAccessToken();

    if (!token) return;

    const baseURL = (import.meta.env.VITE_API_URL || "")
      .trim()
      .replace(/\/+$/, "");

    if (!baseURL) return;

    const socket = io(baseURL, {
      auth: { token },
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socket.on("connect", () => {
      setIsConnected(true);
    });

    socket.on("disconnect", () => {
      setIsConnected(false);
    });

    socket.on("notification:new", (notification) => {
      const currentOrganizationId =
        localStorage.getItem(ORGANIZATION_STORAGE_KEY) || "";

      const isInvitation = notification.type === INVITATION_NOTIFICATION_TYPE;

      // Invitation notifications are user-scoped.
      // They must not be filtered by the selected organization.
      if (
        !isInvitation &&
        notification.organizationId !== currentOrganizationId
      ) {
        return;
      }

      setUnreadCount((count) => count + 1);

      window.dispatchEvent(
        new CustomEvent("retailflow:notification-received", {
          detail: notification,
        }),
      );
    });

    return () => {
      socket.disconnect();
      setIsConnected(false);
    };
  }, [isAuthenticated, user]);

  const value = {
    organizationId,
    unreadCount,
    isConnected,
    setUnreadCount,
    refreshUnreadCount,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotifications must be used within NotificationProvider",
    );
  }

  return context;
}
