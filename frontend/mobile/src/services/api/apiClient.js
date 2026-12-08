import { refreshRequest } from "../authService";
import { getSession, saveSession } from "../authStorage";

const configuredUrl = (process.env.EXPO_PUBLIC_API_URL || "")
  .trim()
  .replace(/\/+$/, "");

const API_BASE_URL = configuredUrl
  ? configuredUrl.endsWith("/api")
    ? configuredUrl
    : `${configuredUrl}/api`
  : "";

let refreshPromise = null;

function createApiError(data, status) {
  const error = new Error(
    data?.error?.message || data?.message || "Something went wrong.",
  );

  error.status = status;
  error.code = data?.error?.code || data?.code || "REQUEST_FAILED";

  return error;
}

async function performRequest(url, options, accessToken) {
  const headers = {
    Accept: "application/json",
    ...options.headers,
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  } else {
    delete headers.Authorization;
  }

  if (options.body !== undefined && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  let response;

  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new Error("Unable to connect to the server.");
  }

  const data =
    response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw createApiError(data, response.status);
  }

  return data;
}

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const storedSession = await getSession();

      if (!storedSession?.refreshToken) {
        throw createApiError(
          {
            message: "Your session has expired. Please log in again.",
            code: "REFRESH_TOKEN_MISSING",
          },
          401,
        );
      }

      const tokens = await refreshRequest(storedSession.refreshToken);

      if (!tokens?.accessToken || !tokens?.refreshToken) {
        throw new Error("Unable to refresh your session.");
      }

      const updatedSession = {
        ...storedSession,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };

      await saveSession(updatedSession);

      return updatedSession;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL) {
    throw new Error("API_BASE_URL is not configured.");
  }

  const cleanPath = String(path || "")
    .replace(/^\/+/, "")
    .replace(/^api\/+/i, "");

  const url = `${API_BASE_URL}/${cleanPath}`;

  const session = await getSession();

  let responseData;

  try {
    responseData = await performRequest(url, options, session?.accessToken);
  } catch (error) {
    if (error.status !== 401 || !session?.refreshToken) {
      throw error;
    }

    const refreshedSession = await refreshSession();

    // Retry the original request only once.
    responseData = await performRequest(
      url,
      options,
      refreshedSession.accessToken,
    );
  }

  return responseData;
}
