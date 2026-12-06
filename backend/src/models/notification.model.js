import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },

    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    type: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    resourceType: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 50,
      default: null,
    },

    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Notification history for a recipient in an organization.
notificationSchema.index({
  organization: 1,
  recipient: 1,
  createdAt: -1,
  _id: -1,
});

// Efficient unread notification count.
notificationSchema.index({
  organization: 1,
  recipient: 1,
  readAt: 1,
});

// Prevent duplicate received-invitation notifications.
notificationSchema.index(
  {
    recipient: 1,
    resourceId: 1,
    type: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      type: "team.invitation_received",
      resourceType: "organization_invitation",
    },
  },
);

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
