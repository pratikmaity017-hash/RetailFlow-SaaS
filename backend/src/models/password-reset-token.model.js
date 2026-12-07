import mongoose from "mongoose";

const passwordResetTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    authIdentity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AuthIdentity",
      required: true,
    },

    // Bcrypt hash of the six-digit OTP.
    codeHash: {
      type: String,
      required: true,
      select: false,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    otpExpiresAt: {
      type: Date,
      required: true,
    },

    // Created only after successful OTP verification.
    resetTokenHash: {
      type: String,
      default: null,
      select: false,
    },

    resetTokenExpiresAt: {
      type: Date,
      default: null,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    consumedAt: {
      type: Date,
      default: null,
    },

    invalidatedAt: {
      type: Date,
      default: null,
    },

    // Retain request history long enough for daily rate limits.
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

passwordResetTokenSchema.index(
  { user: 1, createdAt: -1 },
  { name: "password_reset_user_history" },
);

passwordResetTokenSchema.index(
  { resetTokenHash: 1 },
  {
    sparse: true,
    name: "password_reset_grant_lookup",
  },
);

passwordResetTokenSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: "password_reset_ttl" },
);

const PasswordResetToken = mongoose.model(
  "PasswordResetToken",
  passwordResetTokenSchema,
);

export default PasswordResetToken;
