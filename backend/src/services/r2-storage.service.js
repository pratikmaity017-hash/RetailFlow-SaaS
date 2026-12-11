import { randomUUID } from "node:crypto";

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectVersionsCommand,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";

import { env } from "../config/env.js";
import { createServiceError } from "../utils/service-error.util.js";

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;
const UPLOAD_URL_EXPIRES_SECONDS = 300;

const IMAGE_TYPES = {
  "image/jpeg": { extension: "jpg", format: "jpeg" },
  "image/png": { extension: "png", format: "png" },
  "image/webp": { extension: "webp", format: "webp" },
  "image/avif": { extension: "avif", format: "avif" },
};

let s3Client;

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
      maxAttempts: 3,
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

function validateImageSize(sizeBytes) {
  if (
    !Number.isSafeInteger(sizeBytes) ||
    sizeBytes < 1 ||
    sizeBytes > MAX_IMAGE_SIZE_BYTES
  ) {
    throw createServiceError(
      400,
      "INVALID_IMAGE_SIZE",
      "Image size must be between 1 byte and 5 MB.",
    );
  }
}

export function createStagingObjectKey({ organizationId }) {
  return [
    "retailflow",
    "staging",
    String(organizationId),
    `${randomUUID()}.upload`,
  ].join("/");
}

export function buildProductImageObjectKey({
  organizationId,
  productName,
  mimeType,
}) {
  const type = IMAGE_TYPES[mimeType];

  if (!type) {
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
    `${createSafeSlug(productName)}-${randomUUID()}.${type.extension}`,
  ].join("/");
}

export function buildVariantImageObjectKey({
  organizationId,
  productName,
  variantAttributes,
  mimeType,
}) {
  const type = IMAGE_TYPES[mimeType];

  if (!type) {
    throw createServiceError(
      400,
      "UNSUPPORTED_IMAGE_TYPE",
      "Unsupported image format.",
    );
  }

  const variantName =
    variantAttributes && typeof variantAttributes === "object"
      ? Object.entries(variantAttributes)
          .filter(([, value]) =>
            ["string", "number", "boolean"].includes(typeof value),
          )
          .map(([key, value]) => `${key}-${value}`)
          .join("-")
      : "";

  return [
    "retailflow",
    "organizations",
    String(organizationId),
    "products",
    createSafeSlug(productName),
    "variants",
    `${createSafeSlug(variantName || "variant")}-${randomUUID()}.${type.extension}`,
  ].join("/");
}

export function buildUserAvatarObjectKey({ organizationId, userId, mimeType }) {
  const type = IMAGE_TYPES[mimeType];

  if (!type) {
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
    "users",
    String(userId),
    `avatar-${randomUUID()}.${type.extension}`,
  ].join("/");
}

/**
 * Each verification attempt gets a unique final object key.
 * This prevents an expired/stale request from overwriting
 * the object produced by a newer verification attempt.
 */
export function createVerificationObjectKey({ objectKey }) {
  if (
    typeof objectKey !== "string" ||
    !objectKey.startsWith("retailflow/organizations/")
  ) {
    throw createServiceError(
      400,
      "INVALID_OBJECT_KEY",
      "Invalid final object key.",
    );
  }

  const lastSlash = objectKey.lastIndexOf("/");
  const directory = objectKey.slice(0, lastSlash + 1);
  const filename = objectKey.slice(lastSlash + 1);
  const extensionIndex = filename.lastIndexOf(".");

  if (extensionIndex <= 0) {
    throw createServiceError(
      400,
      "INVALID_OBJECT_KEY",
      "Invalid final object key.",
    );
  }

  const name = filename.slice(0, extensionIndex);
  const extension = filename.slice(extensionIndex);

  return `${directory}${name}-verify-${randomUUID()}${extension}`;
}

/**
 * Reads an S3 response stream with a strict memory limit.
 */
async function readStreamWithLimit(body, expectedSizeBytes) {
  const chunks = [];
  let totalBytes = 0;

  try {
    for await (const chunk of body) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);

      totalBytes += buffer.length;

      if (totalBytes > MAX_IMAGE_SIZE_BYTES || totalBytes > expectedSizeBytes) {
        throw createServiceError(
          400,
          "INVALID_UPLOADED_IMAGE_SIZE",
          "Uploaded image exceeds the permitted size.",
        );
      }

      chunks.push(buffer);
    }
  } catch (error) {
    if (body.destroy && !body.destroyed) {
      body.destroy();
    }

    throw error;
  }

  if (totalBytes !== expectedSizeBytes) {
    throw createServiceError(
      400,
      "INVALID_UPLOADED_IMAGE_SIZE",
      "Uploaded image size does not match the declared size.",
    );
  }

  return Buffer.concat(chunks, totalBytes);
}

export async function createImageUploadUrl({ objectKey, mimeType, sizeBytes }) {
  if (
    !objectKey ||
    typeof objectKey !== "string" ||
    !objectKey.startsWith("retailflow/staging/")
  ) {
    throw createServiceError(
      400,
      "INVALID_OBJECT_KEY",
      "Invalid staging object key.",
    );
  }

  if (!IMAGE_TYPES[mimeType]) {
    throw createServiceError(
      400,
      "UNSUPPORTED_IMAGE_TYPE",
      "Unsupported image format.",
    );
  }

  validateImageSize(sizeBytes);

  const command = new PutObjectCommand({
    Bucket: env.B2_BUCKET_NAME,
    Key: objectKey,
    ContentType: mimeType,
    ContentLength: sizeBytes,
  });

  const uploadUrl = await getSignedUrl(getS3Client(), command, {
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

export async function processUploadedImage({
  stagingObjectKey,
  finalObjectKey,
  expectedMimeType,
  expectedSizeBytes,
}) {
  const client = getS3Client();
  const expectedType = IMAGE_TYPES[expectedMimeType];

  if (!expectedType) {
    throw createServiceError(
      400,
      "UNSUPPORTED_IMAGE_TYPE",
      "Unsupported image format.",
    );
  }

  validateImageSize(expectedSizeBytes);

  if (
    typeof stagingObjectKey !== "string" ||
    !stagingObjectKey.startsWith("retailflow/staging/")
  ) {
    throw createServiceError(
      400,
      "INVALID_OBJECT_KEY",
      "Invalid staging object key.",
    );
  }

  if (
    typeof finalObjectKey !== "string" ||
    !finalObjectKey.startsWith("retailflow/organizations/")
  ) {
    throw createServiceError(
      400,
      "INVALID_OBJECT_KEY",
      "Invalid final object key.",
    );
  }

  let response;

  try {
    response = await client.send(
      new GetObjectCommand({
        Bucket: env.B2_BUCKET_NAME,
        Key: stagingObjectKey,
      }),
    );
  } catch (error) {
    if (
      error.name === "NoSuchKey" ||
      error.name === "NotFound" ||
      error.$metadata?.httpStatusCode === 404
    ) {
      throw createServiceError(
        404,
        "UPLOADED_FILE_NOT_FOUND",
        "Uploaded image was not found.",
      );
    }

    throw error;
  }

  if (!response.Body) {
    throw createServiceError(
      400,
      "IMAGE_CONTENT_UNAVAILABLE",
      "Uploaded image content is unavailable.",
    );
  }

  if (
    Number.isFinite(response.ContentLength) &&
    response.ContentLength !== expectedSizeBytes
  ) {
    response.Body.destroy?.();

    throw createServiceError(
      400,
      "INVALID_UPLOADED_IMAGE_SIZE",
      "Uploaded image size does not match the declared size.",
    );
  }

  const input = await readStreamWithLimit(response.Body, expectedSizeBytes);

  const detected = await fileTypeFromBuffer(input);

  if (
    !detected ||
    detected.mime !== expectedMimeType ||
    !IMAGE_TYPES[detected.mime]
  ) {
    throw createServiceError(
      400,
      "IMAGE_SIGNATURE_MISMATCH",
      "File content does not match the declared image type.",
    );
  }

  let metadata;

  try {
    metadata = await sharp(input, {
      limitInputPixels: MAX_IMAGE_PIXELS,
      animated: false,
      failOn: "error",
    }).metadata();
  } catch {
    throw createServiceError(
      400,
      "IMAGE_DECODE_FAILED",
      "Image is corrupted or cannot be safely decoded.",
    );
  }

  if (metadata.format !== expectedType.format) {
    throw createServiceError(
      400,
      "IMAGE_FORMAT_MISMATCH",
      "Decoded image format does not match the declared format.",
    );
  }

  if (
    !metadata.width ||
    !metadata.height ||
    metadata.width * metadata.height > MAX_IMAGE_PIXELS ||
    (metadata.pages && metadata.pages > 1)
  ) {
    throw createServiceError(
      400,
      "INVALID_IMAGE_DIMENSIONS",
      "Animated or oversized images are not allowed.",
    );
  }

  let output;

  try {
    let pipeline = sharp(input, {
      limitInputPixels: MAX_IMAGE_PIXELS,
      animated: false,
      failOn: "error",
    }).rotate();

    if (expectedType.format === "jpeg") {
      pipeline = pipeline.jpeg({
        quality: 88,
        mozjpeg: true,
      });
    } else if (expectedType.format === "png") {
      pipeline = pipeline.png({
        compressionLevel: 9,
      });
    } else if (expectedType.format === "webp") {
      pipeline = pipeline.webp({
        quality: 88,
      });
    } else if (expectedType.format === "avif") {
      pipeline = pipeline.avif({
        quality: 75,
      });
    }

    output = await pipeline.toBuffer({
      resolveWithObject: true,
    });
  } catch {
    throw createServiceError(
      400,
      "IMAGE_PROCESSING_FAILED",
      "Image could not be safely processed.",
    );
  }

  if (!output.data?.length || output.data.length > MAX_IMAGE_SIZE_BYTES) {
    throw createServiceError(
      400,
      "INVALID_PROCESSED_IMAGE_SIZE",
      "Processed image exceeds the 5 MB limit.",
    );
  }

  const result = await client.send(
    new PutObjectCommand({
      Bucket: env.B2_BUCKET_NAME,
      Key: finalObjectKey,
      Body: output.data,
      ContentLength: output.data.length,
      ContentType: expectedMimeType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return {
    sizeBytes: output.data.length,
    mimeType: expectedMimeType,
    etag: result.ETag || null,
    width: output.info.width,
    height: output.info.height,
  };
}

/**
 * Deletes every version and delete marker belonging to one exact key.
 *
 * Important: collect a complete listing before deleting. Then restart
 * listing from the beginning. This avoids advancing pagination markers
 * while the version list itself is changing.
 */

export async function deleteStoredObject({ objectKey }) {
  const isAllowedPrefix =
    typeof objectKey === "string" &&
    (objectKey.startsWith("retailflow/staging/") ||
      objectKey.startsWith("retailflow/organizations/"));

  const hasUnsafePath =
    typeof objectKey !== "string" ||
    objectKey.length === 0 ||
    objectKey.length > 1024 ||
    objectKey.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(objectKey) ||
    objectKey
      .split("/")
      .some((segment) => !segment || segment === "." || segment === "..");

  if (!isAllowedPrefix || hasUnsafePath) {
    throw createServiceError(
      400,
      "INVALID_OBJECT_KEY",
      "Invalid or unauthorized storage object key.",
    );
  }

  const client = getS3Client();

  for (let pass = 0; pass < 100; pass += 1) {
    const entries = [];
    let keyMarker;
    let versionIdMarker;

    do {
      const page = await client.send(
        new ListObjectVersionsCommand({
          Bucket: env.B2_BUCKET_NAME,
          Prefix: objectKey,
          KeyMarker: keyMarker,
          VersionIdMarker: versionIdMarker,
          MaxKeys: 1000,
        }),
      );

      entries.push(
        ...(page.Versions || []).filter(
          (entry) => entry.Key === objectKey && entry.VersionId,
        ),
        ...(page.DeleteMarkers || []).filter(
          (entry) => entry.Key === objectKey && entry.VersionId,
        ),
      );

      if (page.IsTruncated) {
        if (!page.NextKeyMarker && !page.NextVersionIdMarker) {
          throw new Error(
            "B2 returned a truncated version listing without pagination markers.",
          );
        }

        keyMarker = page.NextKeyMarker;
        versionIdMarker = page.NextVersionIdMarker;
      } else {
        keyMarker = undefined;
        versionIdMarker = undefined;
      }
    } while (keyMarker || versionIdMarker);

    if (entries.length === 0) {
      return true;
    }

    for (const entry of entries) {
      await client.send(
        new DeleteObjectCommand({
          Bucket: env.B2_BUCKET_NAME,
          Key: objectKey,
          VersionId: entry.VersionId,
        }),
      );
    }
  }

  throw new Error(
    `Could not completely delete all versions for object key: ${objectKey}`,
  );
}
