import multer from "multer";

const allowedAudioTypes = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
]);

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
  fileFilter(req, file, cb) {
    if (!allowedAudioTypes.has(String(file.mimetype).split(";")[0].trim())) {
      return cb(new Error("Unsupported audio format."));
    }
    cb(null, true);
  },
});

export default function uploadAudio(req, res, next) {
  uploader.single("audio")(req, res, (error) => {
    if (!error) return next();

    const status = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
      ? 413
      : 400;
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "Audio must be smaller than 10 MB."
      : error.message || "Audio upload failed.";

    return res.status(status).json({ message });
  });
}
