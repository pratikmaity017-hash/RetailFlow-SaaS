import MediaAsset from "../models/media-asset.model.js";
import { env } from "../config/env.js";

function getImageKitBaseUrl() {
  return env.IMAGEKIT_URL_ENDPOINT?.replace(/\/+$/, "") || null;
}

function buildImageUrl(baseUrl, objectKey) {
  return `${baseUrl}/${objectKey}`;
}

export async function addMediaImageUrl(document, organizationId) {
  if (!document) return document;

  const data =
    typeof document.toObject === "function"
      ? document.toObject()
      : { ...document };

  data.imageUrl = null;

  const baseUrl = getImageKitBaseUrl();

  if (!data.image || !organizationId || !baseUrl) {
    return data;
  }

  const asset = await MediaAsset.findOne({
    _id: data.image,
    organization: organizationId,
    status: "attached",
  })
    .select("objectKey")
    .lean();

  if (asset?.objectKey) {
    data.imageUrl = buildImageUrl(baseUrl, asset.objectKey);
  }

  return data;
}

export async function addMediaImageUrls(documents, organizationId) {
  if (!documents?.length) return [];

  const plainDocuments = documents.map((document) =>
    typeof document.toObject === "function"
      ? document.toObject()
      : { ...document },
  );

  const baseUrl = getImageKitBaseUrl();

  if (!baseUrl || !organizationId) {
    return plainDocuments.map((document) => ({
      ...document,
      imageUrl: null,
    }));
  }

  const imageIds = plainDocuments
    .map((document) => document.image)
    .filter(Boolean);

  const assets = imageIds.length
    ? await MediaAsset.find({
        _id: { $in: imageIds },
        organization: organizationId,
        status: "attached",
      })
        .select("_id objectKey")
        .lean()
    : [];

  const urlById = new Map(
    assets.map((asset) => [
      String(asset._id),
      buildImageUrl(baseUrl, asset.objectKey),
    ]),
  );

  return plainDocuments.map((document) => ({
    ...document,
    imageUrl: document.image
      ? urlById.get(String(document.image)) || null
      : null,
  }));
}

export async function addUserAvatarUrl(user) {
  if (!user) return user;

  const data =
    typeof user.toObject === "function" ? user.toObject() : { ...user };

  data.photoUrl = null;

  if (!data.avatar) {
    return data;
  }

  const baseUrl = getImageKitBaseUrl();

  if (!baseUrl) {
    return data;
  }

  const asset = await MediaAsset.findOne({
    _id: data.avatar,
    uploadedBy: data._id,
    purpose: "user_avatar",
    status: "attached",
  })
    .select("objectKey")
    .lean();

  if (asset?.objectKey) {
    data.photoUrl = buildImageUrl(baseUrl, asset.objectKey);
  }

  return data;
}
