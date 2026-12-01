import "dotenv/config";
import { randomUUID } from "node:crypto";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Resource from "../models/Resource.js";
import User from "../models/User.js";
import Message from "../models/Message.js";
import { uploadBuffer, uploadImageDataUri } from "../services/cloudinary.js";

const counters = {
  resources: { migrated: 0, skipped: 0, failed: 0 },
  profileImages: { migrated: 0, skipped: 0, failed: 0 },
  audioMessages: { migrated: 0, skipped: 0, failed: 0 },
};

function getLegacyFilename(value, expectedFolder) {
  if (typeof value !== "string" || !value.includes(expectedFolder)) return null;

  try {
    const pathname = new URL(value, "http://nahj.local").pathname;
    if (!pathname.includes(expectedFolder)) return null;
    return path.basename(pathname);
  } catch {
    return null;
  }
}

async function readLegacyFile(folder, filename) {
  if (!filename) return null;
  const filePath = path.resolve(process.cwd(), "uploads", folder, filename);
  try {
    await access(filePath);
    return {
      buffer: await readFile(filePath),
      filePath,
    };
  } catch {
    return null;
  }
}

async function migrateResources() {
  const resources = await Resource.find({
    "file.url": { $regex: "^/uploads/resources/" },
    "file.cloudinaryPublicId": { $in: [null, ""] },
  });

  for (const resource of resources) {
    try {
      const filename = getLegacyFilename(resource.file.url, "/uploads/resources/");
      const legacy = await readLegacyFile("resources", filename);
      if (!legacy) {
        counters.resources.skipped += 1;
        console.warn(`Skipped missing resource file: ${resource.file.originalName}`);
        continue;
      }

      const extension = path.extname(resource.file.originalName || filename).toLowerCase();
      if (!extension) {
        counters.resources.skipped += 1;
        console.warn(`Skipped resource without extension: ${resource._id}`);
        continue;
      }

      const uploaded = await uploadBuffer(legacy.buffer, {
        resource_type: "raw",
        type: "authenticated",
        public_id: `nahj/resources/${randomUUID()}${extension}`,
        overwrite: false,
      });

      resource.file.url = uploaded.secure_url;
      resource.file.cloudinaryPublicId = uploaded.public_id;
      resource.file.cloudinaryResourceType = "raw";
      resource.file.cloudinaryDeliveryType = "authenticated";
      resource.file.cloudinaryFormat = extension.slice(1);
      await resource.save();
      counters.resources.migrated += 1;
      console.log(`Migrated resource: ${resource.file.originalName}`);
    } catch (error) {
      counters.resources.failed += 1;
      console.error(`Resource ${resource._id} failed:`, error.message);
    }
  }
}

async function migrateProfileImages() {
  const users = await User.find({
    $or: [
      { avatar: /^data:image\// },
      { coverImage: /^data:image\// },
      { avatar: /^\/uploads\/profile\// },
      { coverImage: /^\/uploads\/profile\// },
    ],
  }).select("+avatarPublicId +coverImagePublicId");

  for (const user of users) {
    let changed = false;

    for (const field of ["avatar", "coverImage"]) {
      const value = user[field];
      if (typeof value !== "string" || !value) continue;

      try {
        const publicIdField = field === "avatar" ? "avatarPublicId" : "coverImagePublicId";
        let uploaded;

        if (value.startsWith("data:image/")) {
          uploaded = await uploadImageDataUri(value, {
            folder: `nahj/profile/${field === "avatar" ? "avatars" : "covers"}`,
            public_id: randomUUID(),
            overwrite: false,
          });
        } else {
          const filename = getLegacyFilename(value, "/uploads/profile/");
          const legacy = await readLegacyFile("profile", filename);
          if (!legacy) {
            counters.profileImages.skipped += 1;
            console.warn(`Skipped missing ${field} for user ${user._id}`);
            continue;
          }

          uploaded = await uploadBuffer(legacy.buffer, {
            resource_type: "image",
            type: "upload",
            folder: `nahj/profile/${field === "avatar" ? "avatars" : "covers"}`,
            public_id: randomUUID(),
            overwrite: false,
          });
        }

        user[field] = uploaded.secure_url;
        user[publicIdField] = uploaded.public_id;
        changed = true;
        counters.profileImages.migrated += 1;
        console.log(`Migrated ${field} for user ${user._id}`);
      } catch (error) {
        counters.profileImages.failed += 1;
        console.error(`${field} for user ${user._id} failed:`, error.message);
      }
    }

    if (changed) await user.save();
  }
}

async function migrateAudioMessages() {
  const messages = await Message.find({
    type: "audio",
    "audio.url": { $regex: "/uploads/audio/" },
  });

  for (const message of messages) {
    try {
      const filename = getLegacyFilename(message.audio?.url, "/uploads/audio/");
      const legacy = await readLegacyFile("audio", filename);
      if (!legacy) {
        counters.audioMessages.skipped += 1;
        console.warn(`Skipped missing audio for message ${message._id}`);
        continue;
      }

      const uploaded = await uploadBuffer(legacy.buffer, {
        resource_type: "video",
        type: "upload",
        public_id: `nahj/audio/${randomUUID()}`,
        overwrite: false,
      });

      message.audio.url = uploaded.secure_url;
      await message.save();
      counters.audioMessages.migrated += 1;
      console.log(`Migrated audio message ${message._id}`);
    } catch (error) {
      counters.audioMessages.failed += 1;
      console.error(`Audio message ${message._id} failed:`, error.message);
    }
  }
}

try {
  await connectDB();
  await migrateResources();
  await migrateProfileImages();
  await migrateAudioMessages();

  console.log("\nCloudinary migration summary:");
  console.table(counters);
  console.log("Original local files were not deleted.");
} catch (error) {
  console.error("Migration stopped:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
