import mongoose from "mongoose";

const retentionPolicySchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    recordType: {
      type: String,
      enum: [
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
      ],
      required: true,
    },

    jurisdiction: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 100,
    },

    retentionPeriodDays: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: "Retention period must be a positive integer.",
      },
    },

    retentionBasis: {
      type: String,
      enum: [
        "created_at",
        "closed_at",
        "payment_settled_at",
        "financial_year_end",
        "period_end",
      ],
      required: true,
    },

    legalBasis: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    legalReference: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    approvedAt: {
      type: Date,
      required: true,
    },

    effectiveFrom: {
      type: Date,
      required: true,
    },

    effectiveUntil: {
      type: Date,
      default: null,
    },

    active: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

retentionPolicySchema.index(
  {
    organization: 1,
    recordType: 1,
    jurisdiction: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      active: true,
    },
    name: "unique_active_retention_policy",
  },
);

retentionPolicySchema.index({
  organization: 1,
  active: 1,
  effectiveFrom: 1,
});

const RetentionPolicy = mongoose.model(
  "RetentionPolicy",
  retentionPolicySchema,
);

export default RetentionPolicy;
