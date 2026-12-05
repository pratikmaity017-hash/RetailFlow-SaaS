const configuredUrl = (process.env.EXPO_PUBLIC_API_URL || "")
  .trim()
  .replace(/\/+$/, "");

if (!configuredUrl) {
  console.warn("EXPO_PUBLIC_API_URL is not configured.");
}

const API_BASE = configuredUrl.endsWith("/api")
  ? configuredUrl
  : `${configuredUrl}/api`;

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  if (!configuredUrl) {
    throw new Error("API URL is not configured.");
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method || "GET",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new ApiError("Unable to read server response.", response.status);
  }

  if (!response.ok || result.success === false) {
    throw new ApiError(
      result.error?.message || result.message || "Something went wrong.",
      response.status,
      result.error?.code || result.code,
    );
  }

  return result;
}

export async function loginRequest(email, password) {
  const result = await request("/auth/login", {
    method: "POST",
    body: { email, password },
  });

  return result.data;
}

export async function getCurrentUser(accessToken) {
  const result = await request("/auth/me", {
    token: accessToken,
  });

  return result.data;
}

export async function refreshRequest(refreshToken) {
  const result = await request("/auth/refresh", {
    method: "POST",
    body: { refreshToken },
  });

  return result.data.tokens;
}

export async function logoutRequest(accessToken) {
  return request("/auth/logout", {
    method: "POST",
    token: accessToken,
  });
}

export async function googleLoginRequest(idToken) {
  const result = await request("/auth/google", {
    method: "POST",
    body: { idToken },
  });

  return result.data;
}
