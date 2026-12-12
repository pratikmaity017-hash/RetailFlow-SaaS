import mongoose from "mongoose";

const consentSchema = new mongoose.Schema(
  {
    accepted: {
      type: Boolean,
      required: true,
      default: false,
    },

    acceptedAt: {
      type: Date,
      default: null,
    },

    planCode: {
      type: String,
      trim: true,
      maxlength: 50,
      default: null,
    },

    amountPaise: {
      type: Number,
      min: 1,
      default: null,
    },

    currency: {
      type: String,
      uppercase: true,
      trim: true,
      default: "INR",
      enum: ["INR"],
    },

    billingInterval: {
      type: String,
      enum: ["monthly", "quarterly", "yearly"],
      default: null,
    },

    termsVersion: {
      type: String,
      trim: true,
      maxlength: 50,
      default: null,
    },
  },
  {
    _id: false,
  },
);

const subscriptionMandateSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    subscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subscription",
      required: true,
      index: true,
    },

    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SubscriptionPlan",
      required: true,
    },

    gateway: {
      type: String,
      enum: ["razorpay"],
      default: "razorpay",
      required: true,
    },

    razorpayPlanId: {
      type: String,
      trim: true,
      required: true,
    },

    razorpaySubscriptionId: {
      type: String,
      trim: true,
      default: null,
    },

    paymentMethod: {
      type: String,
      enum: ["upi", "emandate", "card", null],
      default: null,
    },

    billingInterval: {
      type: String,
      enum: ["monthly", "quarterly", "yearly"],
      required: true,
    },

    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: "Mandate amount must be a safe integer in paise",
      },
    },

    currency: {
      type: String,
      uppercase: true,
      trim: true,
      default: "INR",
      enum: ["INR"],
    },

    status: {
      type: String,
      enum: [
        "created",
        "authorization_pending",
        "authenticated",
        "active",
        "pending",
        "halted",
        "paused",
        "revoked",
        "cancelled",
        "completed",
        "expired",
        "failed",
      ],
      default: "created",
      required: true,
      index: true,
    },

    isCurrent: {
      type: Boolean,
      default: true,
      required: true,
    },

    cancellationStatus: {
      type: String,
      enum: [
        "none",
        "requested",
        "scheduled",
        "unknown",
        "confirmed",
        "failed",
      ],
      default: "none",
      required: true,
      index: true,
    },

    cancellationRequestedAt: {
      type: Date,
      default: null,
    },

    cancellationConfirmedAt: {
      type: Date,
      default: null,
    },

    cancellationEffectiveAt: {
      type: Date,
      default: null,
    },

    cancellationFailureReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    totalCount: {
      type: Number,
      min: 1,
      default: null,
    },

    paidCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    remainingCount: {
      type: Number,
      min: 0,
      default: null,
    },

    startAt: {
      type: Date,
      default: null,
    },

    chargeAt: {
      type: Date,
      default: null,
    },

    currentStart: {
      type: Date,
      default: null,
    },

    currentEnd: {
      type: Date,
      default: null,
    },

    expireBy: {
      type: Date,
      default: null,
    },

    endedAt: {
      type: Date,
      default: null,
    },

    shortUrl: {
      type: String,
      trim: true,
      default: null,
    },

    consent: {
      type: consentSchema,
      required: true,
    },

    lastWebhookEventId: {
      type: String,
      trim: true,
      default: null,
    },

    lastWebhookEventAt: {
      type: Date,
      default: null,
    },

    lastSyncedAt: {
      type: Date,
      default: null,
    },

    failureReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

subscriptionMandateSchema.index(
  { razorpaySubscriptionId: 1 },
  {
    unique: true,
    sparse: true,
  },
);

subscriptionMandateSchema.index(
  { subscription: 1 },
  {
    unique: true,
    partialFilterExpression: {
      isCurrent: true,
    },
    name: "uniq_current_mandate_per_subscription",
  },
);

subscriptionMandateSchema.index({
  organization: 1,
  createdAt: -1,
});

subscriptionMandateSchema.index({
  status: 1,
  chargeAt: 1,
});

const SubscriptionMandate = mongoose.model(
  "SubscriptionMandate",
  subscriptionMandateSchema,
);

export default SubscriptionMandate;
