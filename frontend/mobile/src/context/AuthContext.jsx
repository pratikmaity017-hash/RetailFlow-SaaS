import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  loginRequest,
  googleLoginRequest,
  getCurrentUser,
  refreshRequest,
  logoutRequest,
  ApiError,
} from "../services/authService";
import { getGoogleIdToken } from "../services/googleSignInService";

import { saveSession, getSession, clearSession } from "../services/authStorage";
import { clearDashboardCache } from "../features/dashboard/dashboardCache";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading");

  const restoreSession = useCallback(async () => {
    try {
      const stored = await getSession();

      if (!stored?.refreshToken || !stored?.accessToken) {
        setStatus("unauthenticated");
        return;
      }

      try {
        const currentUser = await getCurrentUser(stored.accessToken);

        const updated = { ...stored, user: currentUser };

        await saveSession(updated);
        setUser(currentUser);
        setStatus("authenticated");
        return;
      } catch (error) {
        if (error.status !== 401) {
          if (stored.user) {
            setUser(stored.user);
            setStatus("authenticated");
            return;
          }

          throw error;
        }
      }

      const tokens = await refreshRequest(stored.refreshToken);

      const refreshedSession = {
        ...stored,
        ...tokens,
      };

      await saveSession(refreshedSession);

      const currentUser = await getCurrentUser(tokens.accessToken);

      const updated = {
        ...refreshedSession,
        user: currentUser,
      };

      await saveSession(updated);
      setUser(currentUser);
      setStatus("authenticated");
    } catch (error) {
      if (error instanceof ApiError && [401, 403].includes(error.status)) {
        await clearSession();
        setUser(null);
        setStatus("unauthenticated");
        return;
      }

      const stored = await getSession();

      if (stored?.user && stored?.refreshToken) {
        setUser(stored.user);
        setStatus("authenticated");
      } else {
        setStatus("unauthenticated");
      }
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const login = useCallback(async (email, password) => {
    const data = await loginRequest(email, password);

    const session = {
      accessToken: data.tokens.accessToken,
      refreshToken: data.tokens.refreshToken,
      user: data.user,
    };
    clearDashboardCache();
    await saveSession(session);

    setUser(data.user);
    setStatus("authenticated");

    return {
      ...data.user,
      isNewUser: data.isNewUser === true,
    };
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const idToken = await getGoogleIdToken();

    // User Google sign-in cancel করলে session তৈরি হবে না।
    if (!idToken) {
      return null;
    }

    const data = await googleLoginRequest(idToken);

    const session = {
      accessToken: data.tokens.accessToken,
      refreshToken: data.tokens.refreshToken,
      user: data.user,
    };
    clearDashboardCache();

    await saveSession(session);

    setUser(data.user);
    setStatus("authenticated");

    return {
      ...data.user,
      isNewUser: data.isNewUser === true,
    };
  }, []);

  const logout = useCallback(async () => {
    const stored = await getSession();

    try {
      if (stored?.accessToken) {
        await logoutRequest(stored.accessToken);
      }
    } finally {
      clearDashboardCache();
      await clearSession();
      setUser(null);
      setStatus("unauthenticated");
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === "authenticated",
      isLoading: status === "loading",
      login,
      loginWithGoogle,
      logout,
    }),
    [user, status, login, loginWithGoogle, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
