
import multer from "multer";
import path from "node:path";

const allowedFiles = {
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ".ppt": ["application/vnd.ms-powerpoint"],
  ".pptx": [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  ".xls": ["application/vnd.ms-excel"],
  ".xlsx": [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".png": ["image/png"],
  ".webp": ["image/webp"],
};

const uploader = multer({
  storage: multer.memoryStorage(),
  defParamCharset: "utf8",
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 2,
  },
  fileFilter(req, file, cb) {
    const extension = path.extname(file.originalname).toLowerCase();
    const acceptedMimeTypes = allowedFiles[extension];

    if (!acceptedMimeTypes || !acceptedMimeTypes.includes(file.mimetype)) {
      return cb(
        new Error(
          "Unsupported file type. Upload a PDF, Word, PowerPoint, Excel, JPG, PNG or WebP file.",
        ),
      );
    }

    cb(null, true);
  },
});

export default function uploadResource(req, res, next) {
  uploader.fields([
    { name: "file", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 },
  ])(req, res, (error) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        const message =
          error.code === "LIMIT_FILE_SIZE"
            ? "The maximum file size is 20 MB"
            : error.message;

        return res.status(status).json({ message });
      }

      return res.status(400).json({
        message: error.message || "File upload failed",
      });
    }

    req.file = req.files?.file?.[0] || null;
    req.thumbnailFile = req.files?.thumbnail?.[0] || null;

    next();
  });
}
