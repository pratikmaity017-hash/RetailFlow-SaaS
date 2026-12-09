import { randomUUID } from "node:crypto";

import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { fileTypeFromBuffer } from "file-type";

import { env } from "../config/env.js";
import { createServiceError } from "../utils/service-error.util.js";

const UPLOAD_URL_EXPIRES_SECONDS = 300;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const SIGNATURE_CHECK_BYTES = 4106;

const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

let s3Client = null;

function getS3Client() {
  if (!env.B2_CONFIGURED) {
    throw createServiceError(
      503,
      "B2_NOT_CONFIGURED",
      "Backblaze B2 storage is not configured.",
    );
  }

  if (!s3Client) {
    s3Client = new S3Client({
      region: env.B2_REGION,
      endpoint: env.B2_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.B2_ACCESS_KEY_ID,
        secretAccessKey: env.B2_SECRET_ACCESS_KEY,
      },
    });
  }

  return s3Client;
}

function createSafeSlug(value) {
  const slug = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

  return slug || "image";
}

export function buildProductImageObjectKey({
  organizationId,
  productName,
  mimeType,
}) {
  const extension = IMAGE_TYPES[mimeType];

  if (!extension) {
    throw createServiceError(
      400,
      "UNSUPPORTED_IMAGE_TYPE",
      "Unsupported image format.",
    );
  }

  return [
    "retailflow",
    "organizations",
    String(organizationId),
    "products",
    `${createSafeSlug(productName)}-${randomUUID()}.${extension}`,
  ].join("/");
}

export function buildVariantImageObjectKey({
  organizationId,
  productName,
  variantAttributes,
  mimeType,
}) {
  const extension = IMAGE_TYPES[mimeType];

  if (!extension) {
    throw createServiceError(
      400,
      "UNSUPPORTED_IMAGE_TYPE",
      "Unsupported image format.",
    );
  }

  const variantName =
    variantAttributes &&
    typeof variantAttributes === "object" &&
    !Array.isArray(variantAttributes)
      ? Object.entries(variantAttributes)
          .filter(([, value]) =>
            ["string", "number", "boolean"].includes(typeof value),
          )
          .map(([key, value]) => `${key}-${value}`)
          .join("-")
      : "";

  const productSlug = createSafeSlug(productName);
  const variantSlug = createSafeSlug(variantName || "variant");

  return [
    "retailflow",
    "organizations",
    String(organizationId),
    "products",
    productSlug,
    "variants",
    `${variantSlug}-${randomUUID()}.${extension}`,
  ].join("/");
}

export async function createImageUploadUrl({ objectKey, mimeType, sizeBytes }) {
  if (!objectKey || typeof objectKey !== "string") {
    throw createServiceError(
      400,
      "INVALID_OBJECT_KEY",
      "A valid server-generated object key is required.",
    );
  }

  if (!IMAGE_TYPES[mimeType]) {
    throw createServiceError(
      400,
      "UNSUPPORTED_IMAGE_TYPE",
      "Only JPEG, PNG, WebP and AVIF images are allowed.",
    );
  }

  if (
    !Number.isInteger(sizeBytes) ||
    sizeBytes < 1 ||
    sizeBytes > MAX_IMAGE_SIZE_BYTES
  ) {
    throw createServiceError(
      400,
      "INVALID_IMAGE_SIZE",
      "Image size must be between 1 byte and 5 MB.",
    );
  }

  const client = getS3Client();

  const command = new PutObjectCommand({
    Bucket: env.B2_BUCKET_NAME,
    Key: objectKey,
    ContentType: mimeType,
    ContentLength: sizeBytes,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: UPLOAD_URL_EXPIRES_SECONDS,
  });

  return {
    objectKey,
    uploadUrl,
    expiresIn: UPLOAD_URL_EXPIRES_SECONDS,
    requiredHeaders: {
      "Content-Type": mimeType,
    },
  };
}

export async function testStorageConnection() {
  const client = getS3Client();

  await client.send(
    new PutObjectCommand({
      Bucket: env.B2_BUCKET_NAME,
      Key: "retailflow/connection-test.txt",
      Body: "RetailFlow Backblaze B2 connection test",
      ContentType: "text/plain",
    }),
  );

  return true;
}

export async function getUploadedObjectMetadata({ objectKey }) {
  if (!objectKey || typeof objectKey !== "string") {
    throw createServiceError(
      400,
      "INVALID_OBJECT_KEY",
      "A valid object key is required.",
    );
  }

  const client = getS3Client();

  try {
    const result = await client.send(
      new HeadObjectCommand({
        Bucket: env.B2_BUCKET_NAME,
        Key: objectKey,
      }),
    );

    const sizeBytes = result.ContentLength;
    const declaredMimeType = result.ContentType;

    if (
      !Number.isInteger(sizeBytes) ||
      sizeBytes < 1 ||
      sizeBytes > MAX_IMAGE_SIZE_BYTES
    ) {
      throw createServiceError(
        400,
        "INVALID_UPLOADED_IMAGE_SIZE",
        "Uploaded image must be between 1 byte and 5 MB.",
      );
    }

    if (!IMAGE_TYPES[declaredMimeType]) {
      throw createServiceError(
        400,
        "UNSUPPORTED_UPLOADED_IMAGE_TYPE",
        "Uploaded file has an unsupported image format.",
      );
    }

    // Read only the initial bytes required for image signature detection.
    const signatureResult = await client.send(
      new GetObjectCommand({
        Bucket: env.B2_BUCKET_NAME,
        Key: objectKey,
        Range: `bytes=0-${SIGNATURE_CHECK_BYTES - 1}`,
      }),
    );

    if (!signatureResult.Body) {
      throw createServiceError(
        400,
        "IMAGE_SIGNATURE_UNAVAILABLE",
        "Uploaded image could not be inspected.",
      );
    }

    const signatureBuffer = Buffer.from(
      await signatureResult.Body.transformToByteArray(),
    );

    const detectedType = await fileTypeFromBuffer(signatureBuffer);

    if (
      !detectedType ||
      !IMAGE_TYPES[detectedType.mime] ||
      detectedType.mime !== declaredMimeType
    ) {
      throw createServiceError(
        400,
        "IMAGE_SIGNATURE_MISMATCH",
        "The uploaded file content does not match its declared image format.",
      );
    }

    return {
      sizeBytes,
      mimeType: detectedType.mime,
      etag: result.ETag || null,
    };
  } catch (error) {
    if (
      error.name === "NotFound" ||
      error.name === "NoSuchKey" ||
      error.$metadata?.httpStatusCode === 404
    ) {
      throw createServiceError(
        404,
        "UPLOADED_FILE_NOT_FOUND",
        "Uploaded image was not found in storage.",
      );
    }

    throw error;
  }
}

export async function deleteStoredObject({ objectKey }) {
  if (!objectKey || typeof objectKey !== "string") {
    throw createServiceError(
      400,
      "INVALID_OBJECT_KEY",
      "A valid object key is required.",
    );
  }

  const client = getS3Client();

  await client.send(
    new DeleteObjectCommand({
      Bucket: env.B2_BUCKET_NAME,
      Key: objectKey,
    }),
  );

  return true;
}
