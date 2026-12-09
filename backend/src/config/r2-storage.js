import { S3Client } from "@aws-sdk/client-s3";
import { env } from "./env.js";
import { createServiceError } from "../utils/service-error.util.js";

let r2Client = null;

export function getR2Client() {
  const {
    R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_BUCKET_NAME,
  } = env;

  if (
    !R2_ACCOUNT_ID ||
    !R2_ACCESS_KEY_ID ||
    !R2_SECRET_ACCESS_KEY ||
    !R2_BUCKET_NAME
  ) {
    throw createServiceError(
      503,
      "MEDIA_STORAGE_NOT_CONFIGURED",
      "Media storage is not configured",
    );
  }

  if (!r2Client) {
    r2Client = new S3Client({
      region: "auto",
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      forcePathStyle: true,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
      },
    });
  }

  return r2Client;
}

export function getR2BucketName() {
  if (!env.R2_BUCKET_NAME) {
    throw createServiceError(
      503,
      "MEDIA_STORAGE_NOT_CONFIGURED",
      "Media storage is not configured",
    );
  }

  return env.R2_BUCKET_NAME;
}
