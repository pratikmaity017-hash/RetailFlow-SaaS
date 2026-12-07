import apiClient from "../../services/api/apiClient";

// Register a new user account.
export async function registerUser(userData) {
  const response = await apiClient.post("/api/auth/register", userData);
  return response.data;
}

// Login an existing user.
export async function loginUser(credentials) {
  const response = await apiClient.post("/api/auth/login", credentials);
  return response.data;
}

// Refresh the access token using the HttpOnly refresh cookie.
export async function refreshUserSession() {
  const response = await apiClient.post("/api/auth/refresh", {});

  return response.data;
}

// Get the currently authenticated user's session.
export async function getCurrentUser(accessToken) {
  const response = await apiClient.get("/api/auth/me", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  return response.data;
}

// Send an email verification email to the authenticated user.
// Send an email verification email to the authenticated user.
export async function sendEmailVerification(accessToken) {
  const response = await apiClient.post(
    "/api/auth/email-verification/send",
    {},
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  return response.data;
}

// Verify an email address using the verification token.
export async function verifyEmail(token) {
  const response = await apiClient.post("/api/auth/email-verification/verify", {
    token,
  });

  return response.data;
}

// Logout the current session.
export async function logoutUser(accessToken) {
  const response = await apiClient.post(
    "/api/auth/logout",
    {},
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  return response.data;
}

export async function googleLogin(idToken) {
  const response = await apiClient.post("/api/auth/google", {
    idToken,
  });

  return response.data;
}

// Request a password reset OTP by email.
export async function requestPasswordReset(email) {
  const response = await apiClient.post("/api/auth/password-reset/request", {
    email,
  });

  return response.data;
}

// Verify the password reset OTP.
export async function verifyPasswordReset(email, code) {
  const response = await apiClient.post("/api/auth/password-reset/verify", {
    email,
    code,
  });

  return response.data;
}

// Complete password reset using the verified reset token.
export async function completePasswordReset(resetToken, newPassword) {
  const response = await apiClient.post("/api/auth/password-reset/complete", {
    resetToken,
    newPassword,
  });

  return response.data;
}
