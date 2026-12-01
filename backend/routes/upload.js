import express from "express";
import { randomUUID } from "node:crypto";
import auth from "../middleware/auth.js";
import uploadAudio from "../middleware/uploadAudio.js";
import { uploadBuffer } from "../services/cloudinary.js";

const router = express.Router();

// Voice recordings are uploaded to Cloudinary's video resource type.
// Cloudinary uses the video resource type for audio files.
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
