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

  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method || "GET",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(options.clientType ? { "X-Client-Type": options.clientType } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      ...(options.body !== undefined
        ? { body: JSON.stringify(options.body) }
        : {}),
    });
  } catch {
    throw new Error("Unable to connect to the server.");
  }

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

// Registration
export async function registerRequest({ name, email, password }) {
  const result = await request("/auth/register", {
    method: "POST",
    body: { name, email, password },
  });

  return result.data;
}

// Email/password login
export async function loginRequest(email, password) {
  const result = await request("/auth/login", {
    method: "POST",
    body: { email, password },
  });

  return result.data;
}

// Google login and signup
export async function googleLoginRequest(idToken) {
  const result = await request("/auth/google", {
    method: "POST",
    body: { idToken },
  });

  return result.data;
}

// Current authenticated user
export async function getCurrentUser(accessToken) {
  const result = await request("/auth/me", {
    token: accessToken,
  });

  return result.data;
}

// Refresh session
export async function refreshRequest(refreshToken) {
  const result = await request("/auth/refresh", {
    method: "POST",
    body: { refreshToken },
  });

  return result.data.tokens;
}

// Logout
export async function logoutRequest(accessToken) {
  return request("/auth/logout", {
    method: "POST",
    token: accessToken,
  });
}

// Send verification email
export async function sendEmailVerificationRequest(accessToken) {
  return request("/auth/email-verification/send", {
    method: "POST",
    body: {},
    token: accessToken,
  });
}

// Verify email using the link token
export async function verifyEmailRequest(token) {
  return request("/auth/email-verification/verify", {
    method: "POST",
    body: { token },
  });
}

// Request a password reset OTP by email.
export async function requestPasswordReset(email) {
  return request("/auth/password-reset/request", {
    method: "POST",
    body: { email },
  });
}

// Verify the password reset OTP.
export async function verifyPasswordReset(email, code) {
  return request("/auth/password-reset/verify", {
    method: "POST",
    body: { email, code },
  });
}

// Complete password reset using the verified reset token.
export async function completePasswordReset(resetToken, newPassword) {
  return request("/auth/password-reset/complete", {
    method: "POST",
    body: { resetToken, newPassword },
  });
}
