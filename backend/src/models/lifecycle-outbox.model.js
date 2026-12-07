import mongoose from "mongoose";

const lifecycleOutboxSchema = new mongoose.Schema(
  {
    lifecycleToken: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LifecycleToken",
      required: true,
      unique: true,
    },

    encryptedPayload: {
      iv: {
        type: String,
        required: true,
      },
      authTag: {
        type: String,
        required: true,
      },
      ciphertext: {
        type: String,
        required: true,
      },
    },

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

    eventType: {
      type: String,
      enum: [
        "account.deactivated",
        "account.deletion_requested",
        "organization.deactivated",
        "organization.deletion_requested",
      ],
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "processing", "sent", "failed"],
      default: "pending",
      index: true,
    },

    lockedAt: {
      type: Date,
      default: null,
      index: true,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    nextAttemptAt: {
      type: Date,
      default: Date.now,
      index: true,
    },

    sentAt: {
      type: Date,
      default: null,
    },

    lastError: {
      type: String,
      maxlength: 1000,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

lifecycleOutboxSchema.index({
  status: 1,
  nextAttemptAt: 1,
});

const LifecycleOutbox = mongoose.model(
  "LifecycleOutbox",
  lifecycleOutboxSchema,
);

export default LifecycleOutbox;
