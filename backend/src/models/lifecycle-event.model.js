import mongoose from "mongoose";

const lifecycleEventSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
      index: true,
    },

    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    eventType: {
      type: String,
      enum: [
        "account.deactivated",
        "account.deletion_requested",
        "account.deletion_cancelled",
        "account.restored",
        "organization.deactivated",
        "organization.deletion_requested",
        "organization.deletion_cancelled",
        "organization.restored",
      ],
      required: true,
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    ipAddress: {
      type: String,
      trim: true,
      maxlength: 45,
    },

    userAgent: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  },
);

lifecycleEventSchema.index({ user: 1, createdAt: -1 });
lifecycleEventSchema.index({ organization: 1, createdAt: -1 });

const LifecycleEvent = mongoose.model("LifecycleEvent", lifecycleEventSchema);

export default LifecycleEvent;
