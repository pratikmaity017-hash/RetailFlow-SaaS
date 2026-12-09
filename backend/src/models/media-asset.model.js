import mongoose from "mongoose";

const mediaAssetSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    purpose: {
      type: String,
      enum: [
        "product_image",
        "variant_image",
        "organization_logo",
        "user_avatar",
      ],
      required: true,
    },

    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },

    variant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProductVariant",
      default: null,
    },

    objectKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    // Tracks abandoned verification-attempt objects.
    // The currently published objectKey is not stored here.
    verificationObjectKeys: {
      type: [String],
      default: [],
    },

    stagingObjectKey: {
      type: String,
      default: null,
      trim: true,
    },

    mimeType: {
      type: String,
      enum: ["image/jpeg", "image/png", "image/webp", "image/avif"],
      required: true,
    },

    sizeBytes: {
      type: Number,
      required: true,
      min: 1,
      max: 5 * 1024 * 1024,
    },

    width: {
      type: Number,
      default: null,
      min: 1,
    },

    height: {
      type: Number,
      default: null,
      min: 1,
    },

    status: {
      type: String,
      enum: ["pending", "uploaded", "attached", "deleted"],
      default: "pending",
      index: true,
    },

    etag: {
      type: String,
      default: null,
    },

    expiresAt: {
      type: Date,
      default: null,
    },

    // Verification lease.
    verificationLeaseToken: {
      type: String,
      default: null,
    },

    verificationLeaseUntil: {
      type: Date,
      default: null,
    },

    // Cleanup lease.
    cleanupLeaseToken: {
      type: String,
      default: null,
    },

    cleanupLeaseUntil: {
      type: Date,
      default: null,
    },

    cleanupAttempts: {
      type: Number,
      default: 0,
    },

    cleanupNextAttemptAt: {
      type: Date,
      default: null,
    },

    cleanupLastError: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

mediaAssetSchema.index({
  organization: 1,
  purpose: 1,
  status: 1,
});

mediaAssetSchema.index({
  organization: 1,
  product: 1,
  variant: 1,
});

mediaAssetSchema.index({
  status: 1,
  cleanupNextAttemptAt: 1,
  cleanupLeaseUntil: 1,
});

mediaAssetSchema.index({
  status: 1,
  verificationLeaseUntil: 1,
  expiresAt: 1,
});

mediaAssetSchema.index({
  status: 1,
  verificationObjectKeys: 1,
  cleanupLeaseUntil: 1,
});

const MediaAsset = mongoose.model("MediaAsset", mediaAssetSchema);

export default MediaAsset;
