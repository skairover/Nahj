
import { v2 as cloudinary } from "cloudinary";

function getClient() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET."
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return cloudinary;
}

export function uploadBuffer(buffer, options = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return Promise.reject(
      new Error("A non-empty file buffer is required.")
    );
  }

  const client = getClient();

  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      options,
      (error, result) => {
        if (error) return reject(error);

        if (!result?.public_id || !result?.secure_url) {
          return reject(
            new Error("Cloudinary returned an incomplete upload result.")
          );
        }

        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

export async function uploadImageDataUri(dataUri, options = {}) {
  if (
    typeof dataUri !== "string" ||
    !/^data:image\/(?:jpeg|png|webp);base64,/i.test(dataUri)
  ) {
    throw new Error(
      "Profile images must be JPG, PNG or WebP data URLs."
    );
  }

  const result = await getClient().uploader.upload(dataUri, {
    resource_type: "image",
    ...options,
  });

  if (!result?.public_id || !result?.secure_url) {
    throw new Error("Cloudinary returned an incomplete image upload result.");
  }

  return result;
}

export async function deleteCloudinaryAsset(
  publicId,
  {
    resourceType = "image",
    deliveryType = "upload",
  } = {}
) {
  if (!publicId) return null;

  return getClient().uploader.destroy(publicId, {
    resource_type: resourceType,
    type: deliveryType,
    invalidate: true,
  });
}

export function getAuthenticatedDownloadUrl({
  publicId,
  format,
  resourceType = "raw",
  deliveryType = "authenticated",
  expiresInSeconds = 300,
  attachment = true,
}) {
  if (!publicId || !format) {
    throw new Error(
      "Cloudinary public ID and file format are required."
    );
  }

  return getClient().utils.private_download_url(publicId, format, {
    resource_type: resourceType,
    type: deliveryType,
    expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
    attachment,
  });
}

export function getCloudinaryClient() {
  return getClient();
}
