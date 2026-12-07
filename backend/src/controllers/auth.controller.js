import {
  registerUser,
  loginUser,
  refreshAccessToken,
  logoutUser,
  logoutAllSessions,
  googleLoginUser,
} from "../services/auth.service.js";

import {
  requestEmailVerification,
  verifyEmailVerificationToken,
} from "../services/email-verification.service.js";

import {
  requestPasswordReset,
  verifyPasswordResetCode,
  completePasswordReset,
} from "../services/password-reset.service.js";

import {
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
  isWebClient,
} from "../utils/auth-cookie.util.js";

export async function register(req, res, next) {
  try {
    const result = await registerUser(req.body);

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const result = await loginUser({
      ...req.body,
      userAgent: req.get("user-agent"),
      ipAddress: req.ip,
    });

    if (isWebClient(req)) {
      setRefreshTokenCookie(res, result.tokens.refreshToken);

      return res.status(200).json({
        success: true,
        message: "Login successful",
        data: {
          ...result,
          tokens: {
            accessToken: result.tokens.accessToken,
          },
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function googleLogin(req, res, next) {
  try {
    const result = await googleLoginUser({
      idToken: req.body.idToken,
      userAgent: req.get("user-agent"),
      ipAddress: req.ip,
    });

    if (isWebClient(req)) {
      setRefreshTokenCookie(res, result.tokens.refreshToken);

      return res.status(200).json({
        success: true,
        message: "Google login successful",
        data: {
          ...result,
          tokens: {
            accessToken: result.tokens.accessToken,
          },
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Google login successful",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const result = await refreshAccessToken(req.body);

    if (isWebClient(req)) {
      setRefreshTokenCookie(res, result.refreshToken);

      return res.status(200).json({
        success: true,
        message: "Token refreshed successfully",
        data: {
          tokens: {
            accessToken: result.accessToken,
          },
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Token refreshed successfully",
      data: { tokens: result },
    });
  } catch (error) {
    next(error);
  }
}

export async function logout(req, res, next) {
  try {
    await logoutUser({
      userId: req.auth.userId,
      sessionId: req.auth.sessionId,
    });

    if (isWebClient(req)) {
      clearRefreshTokenCookie(res);
    }

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    next(error);
  }
}

export async function logoutAll(req, res, next) {
  try {
    const result = await logoutAllSessions({
      userId: req.auth.userId,
    });

    if (isWebClient(req)) {
      clearRefreshTokenCookie(res);
    }

    return res.status(200).json({
      success: true,
      message: "Logged out from all devices successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function sendEmailVerificationController(req, res, next) {
  try {
    await requestEmailVerification({
      userId: req.auth.userId,
    });

    return res.status(202).json({
      success: true,
      message:
        "If your account has an unverified email address, a verification email will be sent.",
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyEmailController(req, res, next) {
  try {
    const result = await verifyEmailVerificationToken({
      token: req.body.token,
    });

    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
}

export async function passwordResetRequestController(req, res, next) {
  try {
    const result = await requestPasswordReset({
      email: req.body.email,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function passwordResetVerifyController(req, res, next) {
  try {
    const result = await verifyPasswordResetCode({
      email: req.body.email,
      code: req.body.code,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function passwordResetCompleteController(req, res, next) {
  try {
    const result = await completePasswordReset({
      resetToken: req.body.resetToken,
      newPassword: req.body.newPassword,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}
