import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must contain at least 2 characters"],
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    
    avatar: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MediaAsset",
      default: null,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
      unique: true,
      maxlength: 254,
    },

    passwordHash: {
      type: String,
      select: false,
      default: undefined,
    },
    status: {
      type: String,
      enum: ["active", "disabled"],
      default: "active",
    },

    deletionGuardVersion: {
      type: Number,
      default: 0,
      min: 0,
    },

    lifecycle: {
      state: {
        type: String,
        enum: [
          "active",
          "deactivated",
          "deletion_pending",
          "permanently_deleted",
        ],
        default: "active",
      },
      requestedAt: {
        type: Date,
        default: null,
      },
      scheduledFor: {
        type: Date,
        default: null,
      },
      deactivatedAt: {
        type: Date,
        default: null,
      },
      restoredAt: {
        type: Date,
        default: null,
      },
    },

    emailVerifiedAt: {
      type: Date,
      default: null,
    },

    welcomeEmailEligible: {
      type: Boolean,
      default: false,
    },

    welcomeEmailStatus: {
      type: String,
      enum: ["not_eligible", "pending", "sending", "sent", "failed"],
      default: "not_eligible",
    },

    welcomeEmailAttemptedAt: {
      type: Date,
      default: null,
    },

    welcomeEmailSentAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

const User = mongoose.model("User", userSchema);

export default User;
