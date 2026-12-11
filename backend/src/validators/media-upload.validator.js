import { z } from "zod";

export const initializeImageUploadSchema = z
  .object({
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/avif"]),

    sizeBytes: z
      .number()
      .int()
      .min(1, "Image cannot be empty")
      .max(5 * 1024 * 1024, "Image cannot exceed 5 MB"),
  })
  .strict();

export const mediaAssetIdParamSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid media asset ID");
