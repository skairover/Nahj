import express from "express";
import { randomUUID } from "node:crypto";
import auth from "../middleware/auth.js";
import uploadAudio from "../middleware/uploadAudio.js";
import { uploadBuffer } from "../services/cloudinary.js";
import multer from "multer";

const router = express.Router();
const imageUploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
  fileFilter(req, file, cb) {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ];

    if (!allowed.includes(file.mimetype)) {
      return cb(new Error("Unsupported image format."));
    }

    cb(null, true);
  },
});

const handleImageUpload = (req, res, next) => {
  imageUploader.single("image")(req, res, (error) => {
    if (error) {
      return res.status(
        error.code === "LIMIT_FILE_SIZE" ? 413 : 400,
      ).json({
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Image must be smaller than 10 MB."
            : error.message,
      });
    }

    next();
  });
};
router.post("/image", auth, handleImageUpload, async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({
        message: "Please select an image.",
      });
    }

    const uploaded = await uploadBuffer(req.file.buffer, {
      resource_type: "image",
      type: "upload",
      public_id: `nahj/chat-images/${randomUUID()}`,
      overwrite: false,
    });

    return res.status(201).json({
      success: true,
      url: uploaded.secure_url,
      publicId: uploaded.public_id,
    });
  } catch (error) {
    console.error("Chat image upload error:", error);

    return res.status(502).json({
      message: "Could not upload image. Please try again.",
    });
  }
});

router.post("/audio", auth, uploadAudio, async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ message: "Please select an audio recording." });
    }

    const mimeType = String(req.file.mimetype).split(";")[0].trim().toLowerCase();
    const extensionByMimeType = {
      "audio/webm": "webm",
      "audio/ogg": "ogg",
      "audio/mp4": "mp4",
      "audio/mpeg": "mp3",
      "audio/wav": "wav",
      "audio/x-wav": "wav",
    };
    const extension = extensionByMimeType[mimeType];

    if (!extension) {
      return res.status(400).json({ message: "Unsupported audio format." });
    }

    const uploaded = await uploadBuffer(req.file.buffer, {
      resource_type: "video",
      type: "upload",
      public_id: `nahj/audio/${randomUUID()}`,
      overwrite: false,
    });

    return res.status(201).json({
      success: true,
      url: uploaded.secure_url,
      duration: 0,
      publicId: uploaded.public_id,
    });
  } catch (error) {
    console.error("Audio upload error:", error);
    return res.status(502).json({
      message: "Could not upload audio. Please try again.",
    });
  }
});

export default router;
