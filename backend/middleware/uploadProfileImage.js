import multer from "multer";
import { randomUUID } from "node:crypto";
import { putR2Object } from "../config/r2.js";

const allowedTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(req, file, cb) {
    if (!allowedTypes[file.mimetype]) {
      return cb(new Error("Only JPG, PNG and WebP images are allowed."));
    }
    cb(null, true);
  },
});

// Use this middleware for multipart profile-image routes. The current profile
// editor sends compressed data URLs and is handled in userController.js.
export default function uploadProfileImage(req, res, next) {
  uploader.single("image")(req, res, async (error) => {
    if (error) {
      return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Image must be smaller than 5 MB."
            : error.message,
      });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Please select an image." });
    }

    try {
      const extension = allowedTypes[req.file.mimetype];
      const key = `profile/${req.user.userId}/${randomUUID()}${extension}`;
      const uploaded = await putR2Object({
        key,
        buffer: req.file.buffer,
        contentType: req.file.mimetype,
      });

      req.file.key = uploaded.key;
      req.file.url = uploaded.url;
      req.file.buffer = undefined;
      next();
    } catch (uploadError) {
      console.error("R2 profile image upload error:", uploadError);
      return res.status(502).json({
        message: "Could not store the profile image. Please try again.",
      });
    }
  });
}
