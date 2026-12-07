import mongoose from "mongoose";

const lifecycleTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
      index: true,
    },

    tokenHash: {
      type: String,
      required: true,
      unique: true,
      match: /^[a-f0-9]{64}$/,
      select: false,
    },

    purpose: {
      type: String,
      enum: [
        "account_restore",
        "account_deletion_cancel",
        "organization_restore",
        "organization_deletion_cancel",
      ],
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    consumedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: true,
  },
);

lifecycleTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const LifecycleToken = mongoose.model("LifecycleToken", lifecycleTokenSchema);

export default LifecycleToken;
