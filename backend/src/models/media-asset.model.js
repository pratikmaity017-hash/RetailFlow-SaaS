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

const MediaAsset = mongoose.model("MediaAsset", mediaAssetSchema);

export default MediaAsset;
