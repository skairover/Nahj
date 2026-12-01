import "dotenv/config";
import { randomUUID } from "node:crypto";
import {
  deleteCloudinaryAsset,
  uploadImageDataUri,
} from "../services/cloudinary.js";

const samplePng =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jF8sAAAAASUVORK5CYII=";
const publicId = `cloudinary-check-${randomUUID()}`;

try {
  const uploaded = await uploadImageDataUri(samplePng, {
    folder: "nahj/system-checks",
    public_id: publicId,
    overwrite: false,
  });

  console.log("Cloudinary upload succeeded.");
  console.log(`Test asset: ${uploaded.public_id}`);

  const deleted = await deleteCloudinaryAsset(uploaded.public_id, {
    resourceType: "image",
    deliveryType: "upload",
  });

  if (deleted?.result !== "ok" && deleted?.result !== "not found") {
    throw new Error(`Cloudinary cleanup returned: ${deleted?.result || "unknown result"}`);
  }

  console.log("Cloudinary cleanup succeeded.");
  console.log("Your Cloudinary credentials and upload permissions are working.");
} catch (error) {
  console.error("Cloudinary test failed:", error.message);
  process.exitCode = 1;
}
