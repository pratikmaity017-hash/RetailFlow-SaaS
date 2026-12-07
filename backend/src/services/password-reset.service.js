import mongoose from "mongoose";
import crypto from "node:crypto";

import User from "../models/user.model.js";
import AuthIdentity from "../models/auth-identity.model.js";
import RefreshSession from "../models/refresh-session.model.js";
import PasswordResetToken from "../models/password-reset-token.model.js";

import { sendEmail } from "./email.service.js";
import { createPasswordResetTemplate } from "../templates/password-reset.template.js";
import { hashPassword, comparePassword } from "../utils/password.util.js";
import { createServiceError } from "../utils/service-error.util.js";

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const RESET_GRANT_EXPIRY_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const DAILY_REQUEST_LIMIT = 5;
const MAX_OTP_ATTEMPTS = 5;
const REQUEST_HISTORY_MS = 25 * 60 * 60 * 1000;

const GENERIC_REQUEST_MESSAGE =
  "If an eligible account exists for this email, a password reset code will be sent.";

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function hashResetToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function validatePasswordLength(password) {
  const passwordBytes = Buffer.byteLength(password, "utf8");

  if (passwordBytes > 72) {
    throw createServiceError(
      400,
      "PASSWORD_TOO_LONG",
      "Password cannot exceed 72 bytes",
    );
  }
}

function invalidCodeError() {
  return createServiceError(
    400,
    "PASSWORD_RESET_INVALID_CODE",
    "Invalid or expired verification code",
  );
}

function invalidGrantError() {
  return createServiceError(
    400,
    "PASSWORD_RESET_INVALID_GRANT",
    "Password reset session is invalid or expired. Please start again.",
  );
}

/**
 * Request a password reset OTP.
 *
 * Always returns a generic response to prevent email enumeration.
 */
export async function requestPasswordReset({ email }) {
  const normalizedEmail = normalizeEmail(email);

  const user = await User.findOne({
    email: normalizedEmail,
    status: "active",
    "lifecycle.state": "active",
    emailVerifiedAt: { $ne: null },
  });

  if (!user) {
    return { message: GENERIC_REQUEST_MESSAGE };
  }

  const authIdentity = await AuthIdentity.findOne({
    user: user._id,
    provider: "email",
    providerSubject: normalizedEmail,
    email: normalizedEmail,
    status: "active",
    verifiedAt: { $ne: null },
  });

  // Google-only accounts and accounts without a verified
  // email/password identity cannot use this reset flow.
  if (!authIdentity) {
    return { message: GENERIC_REQUEST_MESSAGE };
  }

  const now = new Date();
  const code = crypto.randomInt(100000, 1000000).toString();
  const codeHash = await hashPassword(code);

  const session = await mongoose.startSession();

  let createdTokenId = null;

  try {
    await session.withTransaction(async () => {
      // Serialize requests for this email identity.
      const claimedIdentity = await AuthIdentity.findOneAndUpdate(
        {
          _id: authIdentity._id,
          status: "active",
          verifiedAt: { $ne: null },
        },
        {
          $inc: { passwordResetRequestVersion: 1 },
        },
        {
          new: true,
          session,
        },
      );

      if (!claimedIdentity) {
        throw createServiceError(
          429,
          "PASSWORD_RESET_REQUEST_UNAVAILABLE",
          "Please try again later.",
        );
      }

      const historySince = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const recentRequests = await PasswordResetToken.countDocuments({
        user: user._id,
        createdAt: { $gte: historySince },
      }).session(session);

      if (recentRequests >= DAILY_REQUEST_LIMIT) {
        throw createServiceError(
          429,
          "PASSWORD_RESET_DAILY_LIMIT",
          "Too many password reset requests. Please try again later.",
        );
      }

      const latestRequest = await PasswordResetToken.findOne({
        user: user._id,
      })
        .sort({ createdAt: -1 })
        .session(session);

      if (
        latestRequest &&
        now.getTime() - latestRequest.createdAt.getTime() < RESEND_COOLDOWN_MS
      ) {
        throw createServiceError(
          429,
          "PASSWORD_RESET_COOLDOWN",
          "Please wait before requesting another verification code.",
        );
      }

      // Invalidate previous unused OTPs and reset grants.
      await PasswordResetToken.updateMany(
        {
          user: user._id,
          consumedAt: null,
          invalidatedAt: null,
        },
        {
          $set: { invalidatedAt: now },
        },
        { session },
      );

      const [resetToken] = await PasswordResetToken.create(
        [
          {
            user: user._id,
            authIdentity: authIdentity._id,
            codeHash,
            attempts: 0,
            otpExpiresAt: new Date(now.getTime() + OTP_EXPIRY_MS),
            expiresAt: new Date(now.getTime() + REQUEST_HISTORY_MS),
          },
        ],
        { session },
      );

      createdTokenId = resetToken._id;
    });
  } finally {
    await session.endSession();
  }

  // Send the email only after the database transaction commits.
  try {
    const template = createPasswordResetTemplate({
      name: user.name,
      code,
    });

    await sendEmail({
      to: normalizedEmail,
      ...template,
    });
  } catch (error) {
    await PasswordResetToken.updateOne(
      {
        _id: createdTokenId,
        consumedAt: null,
      },
      {
        $set: { invalidatedAt: new Date() },
      },
    );

    console.error("Password reset email delivery failed.", {
      code: error.code || "EMAIL_DELIVERY_ERROR",
    });

    // Do not reveal account existence or email delivery details.
  }

  return { message: GENERIC_REQUEST_MESSAGE };
}

/**
 * Verify OTP and issue a short-lived reset grant.
 */
export async function verifyPasswordResetCode({ email, code }) {
  const normalizedEmail = normalizeEmail(email);
  const now = new Date();

  const user = await User.findOne({
    email: normalizedEmail,
    status: "active",
    "lifecycle.state": "active",
    emailVerifiedAt: { $ne: null },
  });

  if (!user) {
    throw invalidCodeError();
  }

  const authIdentity = await AuthIdentity.findOne({
    user: user._id,
    provider: "email",
    providerSubject: normalizedEmail,
    status: "active",
    verifiedAt: { $ne: null },
  });

  if (!authIdentity) {
    throw invalidCodeError();
  }

  const resetRecord = await PasswordResetToken.findOne({
    user: user._id,
    authIdentity: authIdentity._id,
    consumedAt: null,
    invalidatedAt: null,
    verifiedAt: null,
    otpExpiresAt: { $gt: now },
    attempts: { $lt: MAX_OTP_ATTEMPTS },
  }).select("+codeHash");

  if (!resetRecord) {
    throw invalidCodeError();
  }

  const isValidCode = await comparePassword(code, resetRecord.codeHash);

  if (!isValidCode) {
    const nextAttempts = resetRecord.attempts + 1;

    await PasswordResetToken.updateOne(
      {
        _id: resetRecord._id,
        attempts: resetRecord.attempts,
        verifiedAt: null,
        consumedAt: null,
        invalidatedAt: null,
        otpExpiresAt: { $gt: now },
      },
      {
        $inc: { attempts: 1 },
        ...(nextAttempts >= MAX_OTP_ATTEMPTS
          ? { $set: { invalidatedAt: now } }
          : {}),
      },
    );

    throw invalidCodeError();
  }

  const resetGrant = crypto.randomBytes(32).toString("base64url");
  const resetTokenHash = hashResetToken(resetGrant);

  const result = await PasswordResetToken.updateOne(
    {
      _id: resetRecord._id,
      attempts: resetRecord.attempts,
      verifiedAt: null,
      consumedAt: null,
      invalidatedAt: null,
      otpExpiresAt: { $gt: now },
    },
    {
      $set: {
        verifiedAt: now,
        resetTokenHash,
        resetTokenExpiresAt: new Date(now.getTime() + RESET_GRANT_EXPIRY_MS),
      },
    },
  );

  if (result.modifiedCount !== 1) {
    throw invalidCodeError();
  }

  return {
    resetToken: resetGrant,
    expiresIn: RESET_GRANT_EXPIRY_MS / 1000,
  };
}

/**
 * Complete password reset using the verified reset grant.
 */
export async function completePasswordReset({ resetToken, newPassword }) {
  validatePasswordLength(newPassword);

  const resetTokenHash = hashResetToken(resetToken);
  const now = new Date();

  const newPasswordHash = await hashPassword(newPassword);

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const resetRecord = await PasswordResetToken.findOne({
        resetTokenHash,
        verifiedAt: { $ne: null },
        consumedAt: null,
        invalidatedAt: null,
        resetTokenExpiresAt: { $gt: now },
      })
        .select("+resetTokenHash")
        .session(session);

      if (!resetRecord) {
        throw invalidGrantError();
      }

      const user = await User.findOne({
        _id: resetRecord.user,
        status: "active",
        "lifecycle.state": "active",
      }).session(session);

      if (!user) {
        throw invalidGrantError();
      }

      const authIdentity = await AuthIdentity.findOne({
        _id: resetRecord.authIdentity,
        user: user._id,
        provider: "email",
        status: "active",
        verifiedAt: { $ne: null },
      }).session(session);

      if (!authIdentity) {
        throw invalidGrantError();
      }

      // Claim the grant exactly once.
      const claimedGrant = await PasswordResetToken.updateOne(
        {
          _id: resetRecord._id,
          resetTokenHash,
          verifiedAt: { $ne: null },
          consumedAt: null,
          invalidatedAt: null,
          resetTokenExpiresAt: { $gt: now },
        },
        {
          $set: { consumedAt: now },
        },
        { session },
      );

      if (claimedGrant.modifiedCount !== 1) {
        throw invalidGrantError();
      }

      // Keep both password hashes synchronized.
      const userUpdate = await User.updateOne(
        {
          _id: user._id,
          status: "active",
          "lifecycle.state": "active",
        },
        {
          $set: { passwordHash: newPasswordHash },
        },
        { session },
      );

      if (userUpdate.modifiedCount !== 1) {
        throw invalidGrantError();
      }

      const identityUpdate = await AuthIdentity.updateOne(
        {
          _id: authIdentity._id,
          user: user._id,
          provider: "email",
          status: "active",
        },
        {
          $set: { passwordHash: newPasswordHash },
        },
        { session },
      );

      if (identityUpdate.modifiedCount !== 1) {
        throw invalidGrantError();
      }

      // Revoke every refresh session belonging to this user.
      await RefreshSession.updateMany(
        {
          user: user._id,
          revokedAt: null,
        },
        {
          $set: { revokedAt: now },
        },
        { session },
      );

      // Invalidate any other outstanding reset requests.
      await PasswordResetToken.updateMany(
        {
          user: user._id,
          _id: { $ne: resetRecord._id },
          consumedAt: null,
          invalidatedAt: null,
        },
        {
          $set: { invalidatedAt: now },
        },
        { session },
      );
    });
  } finally {
    await session.endSession();
  }

  return {
    message:
      "Password reset successfully. Please sign in with your new password.",
  };
}
