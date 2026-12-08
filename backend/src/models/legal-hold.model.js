import mongoose from "mongoose";

const RECORD_TYPES = [
  "customer",
  "supplier",
  "sale",
  "sale_item",
  "payment",
  "purchase",
  "purchase_item",
  "return",
  "return_item",
  "refund",
  "billing_payment",
  "subscription",
  "audit_log",
  "webhook_event",
  "lifecycle_event",
];

const legalHoldSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
      index: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    scope: {
      type: String,
      enum: ["organization", "record_type", "record", "user"],
      required: true,
    },

    recordType: {
      type: String,
      enum: RECORD_TYPES,
      default: null,
    },

    recordId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    legalReference: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    status: {
      type: String,
      enum: ["active", "released"],
      default: "active",
      required: true,
      index: true,
    },

    placedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    placedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    releasedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    releasedAt: {
      type: Date,
      default: null,
    },

    releaseReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

legalHoldSchema.pre("validate", function () {
  if (this.scope === "user") {
    if (!this.user) {
      this.invalidate("user", "User is required for an account legal hold.");
    }

    this.organization = null;
    this.recordType = null;
    this.recordId = null;
  }

  if (this.scope === "organization") {
    if (!this.organization) {
      this.invalidate(
        "organization",
        "Organization is required for this legal hold.",
      );
    }

    this.user = null;
    this.recordType = null;
    this.recordId = null;
  }

  if (this.scope === "record_type") {
    if (!this.organization || !this.recordType) {
      this.invalidate(
        "recordType",
        "Organization and record type are required.",
      );
    }

    this.user = null;
    this.recordId = null;
  }

  if (this.scope === "record") {
    if (!this.organization || !this.recordType || !this.recordId) {
      this.invalidate(
        "recordId",
        "Organization, record type and record ID are required.",
      );
    }

    this.user = null;
  }

  if (this.status === "active") {
    this.releasedBy = null;
    this.releasedAt = null;
    this.releaseReason = null;
  }

  if (this.status === "released" && !this.releasedAt) {
    this.invalidate(
      "releasedAt",
      "Release date is required for a released legal hold.",
    );
  }
});

legalHoldSchema.index({
  organization: 1,
  status: 1,
  scope: 1,
  recordType: 1,
  recordId: 1,
});

legalHoldSchema.index({
  user: 1,
  status: 1,
  scope: 1,
});

legalHoldSchema.index({
  organization: 1,
  placedAt: -1,
});

const LegalHold = mongoose.model("LegalHold", legalHoldSchema);

export default LegalHold;
