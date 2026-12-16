import mongoose from "mongoose";
import { access } from "fs/promises";
import path from "path";
import { Readable } from "node:stream";
import Resource from "../models/Resource.js";
import User from "../models/User.js";
import Bookmark from "../models/Bookmark.js";
import { randomUUID } from "node:crypto";
import {
  deleteCloudinaryAsset,
  getAuthenticatedDownloadUrl,
  uploadBuffer,
} from "../services/cloudinary.js";
import resolveOrCreateModule from "../utils/resolveOrCreateModule.js";

const resourceTypes = new Set([
  "summary",
  "exam",
  "lecture",
  "exercise",
  "project",
  "other",
]);

const authorFields = "name username avatar color university faculty department";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function cleanText(value, maxLength = 150) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function parseTags(value) {
  const values = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];

  return [
    ...new Set(
      values.map((tag) => cleanText(tag, 30).toLowerCase()).filter(Boolean),
    ),
  ].slice(0, 10);
}

// GET /api/resources
export async function getResources(req, res) {
  try {
    const {
      q = "",
      type,
      module,
      moduleId,
      moduleIds,
      university,
      faculty,
      department,
      semester,
      sort = "newest",
    } = req.query;

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      40,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 12),
    );
    const filter = {};
    const requestedModuleIds = moduleIds
      ? String(moduleIds)
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
      : [];

    if (requestedModuleIds.length > 0) {
      if (
        moduleId ||
        requestedModuleIds.length > 30 ||
        requestedModuleIds.some((id) => !mongoose.isValidObjectId(id))
      ) {
        return res.status(400).json({
          message: "Invalid module IDs",
        });
      }

      filter.moduleId = { $in: requestedModuleIds };
    } else if (moduleId) {
      if (!mongoose.isValidObjectId(moduleId)) {
        return res.status(400).json({
          message: "Invalid module ID",
        });
      }

      filter.moduleId = moduleId;
    }

    if (type) {
      const normalizedType = String(type).trim().toLowerCase();
      if (!resourceTypes.has(normalizedType)) {
        return res.status(400).json({ message: "Invalid resource type" });
      }
      filter.type = normalizedType;
    }

    for (const [field, value] of Object.entries({
      module,
      university,
      faculty,
      department,
      semester,
    })) {
      const normalizedValue = cleanText(value, 150);
      if (normalizedValue) {
        filter[field] = { $regex: escapeRegex(normalizedValue), $options: "i" };
      }
    }

    const search = cleanText(q, 100);
    if (search) {
      const expression = { $regex: escapeRegex(search), $options: "i" };
      filter.$or = [
        { title: expression },
        { description: expression },
        { module: expression },
        { tags: expression },
      ];
    }

    const sortOptions = {
      newest: { createdAt: -1 },
      downloads: { downloads: -1, createdAt: -1 },
    };

    const sortOrder = sortOptions[sort] || sortOptions.newest;
    const [resources, total] = await Promise.all([
      Resource.find(filter)
        .populate("author", authorFields)
        .sort(sortOrder)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Resource.countDocuments(filter),
    ]);
    const bookmarkedIds = await Bookmark.distinct("resource", {
      user: req.user.userId,
      resource: {
        $in: resources.map((resource) => resource._id),
      },
    });

    const bookmarkedSet = new Set(bookmarkedIds.map((id) => String(id)));

    const resourcesWithBookmarkStatus = resources.map((resource) => {
      const { likes = [], ...resourceData } = resource;

      return {
        ...resourceData,
        likesCount: likes.length,
        isLiked: likes.some(
          (userId) => String(userId) === String(req.user.userId),
        ),
        isBookmarked: bookmarkedSet.has(String(resource._id)),
      };
    });

    return res.json({
      resources: resourcesWithBookmarkStatus,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get resources error:", error);
    return res.status(500).json({ message: "Failed to retrieve resources" });
  }
}

// GET /api/resources/:id
export async function getResourceById(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid resource ID" });
    }

    const resource = await Resource.findById(id)
      .populate("author", authorFields)
      .lean();

    if (!resource) {
      return res.status(404).json({ message: "Resource not found" });
    }
    const isBookmarked = await Bookmark.exists({
      user: req.user.userId,
      resource: id,
    });

    const { likes = [], ...resourceData } = resource;

    return res.json({
      resource: {
        ...resourceData,
        likesCount: likes.length,
        isLiked: likes.some(
          (userId) => String(userId) === String(req.user.userId),
        ),
        isBookmarked: Boolean(isBookmarked),
      },
    });
  } catch (error) {
    console.error("Get resource error:", error);
    return res.status(500).json({ message: "Failed to retrieve resource" });
  }
}

const previewableMimeTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export async function previewResource(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid resource ID",
      });
    }

    const resource = await Resource.findById(id).select("file");

    if (!resource) {
      return res.status(404).json({
        message: "Resource not found",
      });
    }

    const file = resource.file;
    const mimeType = String(file?.mimeType || "").toLowerCase();

    if (!previewableMimeTypes.has(mimeType)) {
      return res.status(415).json({
        message: "Preview is not supported for this file type.",
      });
    }

    if (!file.cloudinaryPublicId || !file.cloudinaryFormat) {
      return res.status(404).json({
        message: "Preview is unavailable for this resource.",
      });
    }

    const previewUrl = getAuthenticatedDownloadUrl({
      publicId: file.cloudinaryPublicId,
      format: file.cloudinaryFormat,
      resourceType: file.cloudinaryResourceType || "raw",
      deliveryType: file.cloudinaryDeliveryType || "authenticated",
      expiresInSeconds: 300,
      attachment: false,
    });

    // Forward PDF.js byte-range requests to Cloudinary.
    const upstream = await fetch(previewUrl, {
      headers: req.headers.range ? { Range: req.headers.range } : {},
    });

    if (!upstream.ok || !upstream.body) {
      console.error("Cloudinary preview failed:", upstream.status);

      return res.status(502).json({
        message: "The file provider could not deliver this preview.",
      });
    }

    res.status(upstream.status);
    res.setHeader("Content-Type", mimeType);
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Access-Control-Expose-Headers",
      "Accept-Ranges, Content-Length, Content-Range",
    );

    for (const header of ["content-length", "content-range", "accept-ranges"]) {
      const value = upstream.headers.get(header);

      if (value) {
        res.setHeader(
          header.replace(
            /(^|-)(\w)/g,
            (_, separator, char) => separator + char.toUpperCase(),
          ),
          value,
        );
      }
    }

    const stream = Readable.fromWeb(upstream.body);

    stream.on("error", (error) => {
      console.error("Preview stream error:", error);

      if (res.headersSent) {
        res.destroy(error);
      } else {
        res.status(502).end();
      }
    });

    return stream.pipe(res);
  } catch (error) {
    console.error("Resource preview error:", error);

    return res.status(500).json({
      message: "Unable to preview this resource.",
    });
  }
}

export async function getResourceThumbnail(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid resource ID" });
    }

    const resource = await Resource.findById(id).select("thumbnail");

    if (!resource?.thumbnail?.cloudinaryPublicId) {
      return res.status(404).json({
        message: "Thumbnail not available",
      });
    }

    const thumbnail = resource.thumbnail;

    const thumbnailUrl = getAuthenticatedDownloadUrl({
      publicId: thumbnail.cloudinaryPublicId,
      format: thumbnail.cloudinaryFormat || "png",
      resourceType: thumbnail.cloudinaryResourceType || "image",
      deliveryType: thumbnail.cloudinaryDeliveryType || "authenticated",
      expiresInSeconds: 120,
      attachment: false,
    });

    const upstream = await fetch(thumbnailUrl);

    if (!upstream.ok || !upstream.body) {
      console.error("Cloudinary thumbnail failed:", upstream.status);

      return res.status(502).json({
        message: "Could not retrieve thumbnail",
      });
    }

    res.setHeader("Content-Type", "image/png");
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    const contentLength = upstream.headers.get("content-length");
    if (contentLength) {
      res.setHeader("Content-Length", contentLength);
    }

    return Readable.fromWeb(upstream.body).pipe(res);
  } catch (error) {
    console.error("Get resource thumbnail error:", error);

    return res.status(500).json({
      message: "Unable to retrieve thumbnail",
    });
  }
}

// POST /api/resources
export async function createResource(req, res) {
  let uploadedAsset = null;
  let uploadedThumbnail = null;

  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ message: "Please attach a file" });
    }

    const title = cleanText(req.body.title, 120);
    const module = cleanText(req.body.module, 100);
    const type = cleanText(req.body.type, 30).toLowerCase();

    if (!title || !module || !resourceTypes.has(type)) {
      return res.status(400).json({
        message: "Title, module and a valid resource type are required",
      });
    }

    const author = await User.findById(req.user.userId).select(
      "university faculty department academicYear",
    );

    if (!author) {
      return res.status(404).json({ message: "User not found" });
    }

    const originalName = path.basename(req.file.originalname);
    const extension = path.extname(originalName).toLowerCase();

    if (!extension) {
      return res
        .status(400)
        .json({ message: "The uploaded file has no extension" });
    }

    const requestedAcademicYear = req.body.academicYear
      ? Number(req.body.academicYear)
      : author.academicYear;

    const examYear = req.body.examYear ? Number(req.body.examYear) : undefined;

    const university =
      cleanText(req.body.university, 150) || author.university || "";

    const faculty = cleanText(req.body.faculty, 150) || author.faculty || "";

    const department =
      cleanText(req.body.department, 150) || author.department || "";

    const semester = cleanText(req.body.semester, 20);
    const program = cleanText(req.body.program, 150);

    uploadedAsset = await uploadBuffer(req.file.buffer, {
      resource_type: "raw",
      type: "authenticated",
      public_id: `nahj/resources/${randomUUID()}${extension}`,
      overwrite: false,
    });
    if (
      req.thumbnailFile?.buffer &&
      req.thumbnailFile.mimetype === "image/png" &&
      req.thumbnailFile.size <= 3 * 1024 * 1024
    ) {
      try {
        uploadedThumbnail = await uploadBuffer(req.thumbnailFile.buffer, {
          resource_type: "image",
          type: "authenticated",
          public_id: `nahj/resource-thumbnails/${randomUUID()}`,
          overwrite: false,
        });
      } catch (thumbnailError) {
        console.error("Thumbnail upload failed:", thumbnailError);
      }
    }
    const resolvedModule = await resolveOrCreateModule({
      name: module,
      university,
      faculty,
      department,
      program,
      academicYear: requestedAcademicYear,
      semester,
      createdBy: author._id,
    });

    const resource = await Resource.create({
      title,
      description: cleanText(req.body.description, 1000),
      type,
      module,
      moduleId: resolvedModule?._id || null,
      professor: cleanText(req.body.professor, 100),
      university,
      faculty,
      department,
      semester,
      academicYear: requestedAcademicYear,
      examYear,
      tags: parseTags(req.body.tags),
      file: {
        url: uploadedAsset.secure_url,
        cloudinaryPublicId: uploadedAsset.public_id,
        cloudinaryResourceType: "raw",
        cloudinaryDeliveryType: "authenticated",
        cloudinaryFormat: extension.slice(1),
        originalName,
        mimeType: req.file.mimetype,
        size: req.file.size,
      },
      thumbnail: uploadedThumbnail
        ? {
            cloudinaryPublicId: uploadedThumbnail.public_id,
            cloudinaryResourceType: "image",
            cloudinaryDeliveryType: "authenticated",
            cloudinaryFormat: uploadedThumbnail.format || "png",
            mimeType: "image/png",
            size: req.thumbnailFile.size,
          }
        : null,
      author: author._id,
    });

    await resource.populate("author", authorFields);

    return res.status(201).json({
      message: "Resource uploaded successfully",
      resource,
    });
  } catch (error) {
    if (uploadedThumbnail?.public_id) {
      try {
        await deleteCloudinaryAsset(uploadedThumbnail.public_id, {
          resourceType: "image",
          deliveryType: "authenticated",
        });
      } catch (cleanupError) {
        console.error(
          "Could not clean up failed thumbnail:",
          cleanupError.message,
        );
      }
    }
    if (uploadedAsset?.public_id) {
      try {
        await deleteCloudinaryAsset(uploadedAsset.public_id, {
          resourceType: "raw",
          deliveryType: "authenticated",
        });
      } catch (cleanupError) {
        console.error(
          "Could not clean up failed resource upload:",
          cleanupError.message,
        );
      }
    }

    console.error("Create resource error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ message: error.message });
    }

    return res.status(502).json({
      message: "Failed to upload resource. Please try again.",
    });
  }
}

// GET /api/resources/:id/download
export async function downloadResource(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid resource ID" });
    }

    const resource = await Resource.findById(id).select("file downloads");

    if (!resource) {
      return res.status(404).json({ message: "Resource not found" });
    }

    if (!resource.file?.url) {
      return res.status(404).json({
        message: "Resource file information is missing",
      });
    }

    // New Cloudinary resources are private and downloaded through a short-lived
    // signed URL generated only after the authenticated API route is reached.
    if (resource.file.cloudinaryPublicId) {
      const downloadUrl = getAuthenticatedDownloadUrl({
        publicId: resource.file.cloudinaryPublicId,
        format: resource.file.cloudinaryFormat,
        resourceType: resource.file.cloudinaryResourceType || "raw",
        deliveryType: resource.file.cloudinaryDeliveryType || "authenticated",
        expiresInSeconds: 300,
      });

      const upstream = await fetch(downloadUrl);
      if (!upstream.ok || !upstream.body) {
        console.error("Cloudinary resource download failed:", upstream.status);
        return res.status(502).json({
          message: "The file provider could not deliver this resource.",
        });
      }

      resource.downloads += 1;
      await resource.save();

      res.setHeader(
        "Content-Type",
        resource.file.mimeType || "application/octet-stream",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename*=UTF-8''${encodeURIComponent(resource.file.originalName || "nahj-resource")}`,
      );
      const contentLength = upstream.headers.get("content-length");
      if (contentLength) res.setHeader("Content-Length", contentLength);

      const downloadStream = Readable.fromWeb(upstream.body);
      downloadStream.on("error", (streamError) => {
        console.error("Resource download stream error:", streamError);
        if (!res.headersSent) {
          res
            .status(502)
            .json({ message: "The resource download was interrupted." });
        } else {
          res.destroy(streamError);
        }
      });
      return downloadStream.pipe(res);
    }

    // Backward compatibility for files uploaded before Cloudinary migration.
    const filename = path.basename(resource.file.url.split("?")[0]);
    const filePath = path.resolve(
      process.cwd(),
      "uploads",
      "resources",
      filename,
    );

    try {
      await access(filePath);
    } catch {
      return res.status(404).json({
        message:
          "The resource file is unavailable. It may need to be migrated.",
      });
    }

    resource.downloads += 1;
    await resource.save();
    return res.download(filePath, resource.file.originalName);
  } catch (error) {
    console.error("Download resource error:", error);
    return res.status(500).json({
      message: "Failed to download resource",
    });
  }
}

// POST /api/resources/:id/like
export async function likeResource(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid resource ID",
      });
    }

    const resource = await Resource.findByIdAndUpdate(
      id,
      {
        $addToSet: {
          likes: req.user.userId,
        },
      },
      {
        returnDocument: "after",
      },
    ).select("likes");

    if (!resource) {
      return res.status(404).json({
        message: "Resource not found",
      });
    }

    return res.json({
      message: "Resource liked successfully",
      isLiked: true,
      likesCount: resource.likes.length,
    });
  } catch (error) {
    console.error("Like resource error:", error);

    return res.status(500).json({
      message: "Failed to like resource",
    });
  }
}

// DELETE /api/resources/:id/like
export async function unlikeResource(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid resource ID",
      });
    }

    const resource = await Resource.findByIdAndUpdate(
      id,
      {
        $pull: {
          likes: req.user.userId,
        },
      },
      {
        returnDocument: "after",
      },
    ).select("likes");

    if (!resource) {
      return res.status(404).json({
        message: "Resource not found",
      });
    }

    return res.json({
      message: "Like removed successfully",
      isLiked: false,
      likesCount: resource.likes.length,
    });
  } catch (error) {
    console.error("Unlike resource error:", error);

    return res.status(500).json({
      message: "Failed to remove like",
    });
  }
}

export async function deleteResource(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid resource ID",
      });
    }

    const resource = await Resource.findById(id);

    if (!resource) {
      return res.status(404).json({
        message: "Resource not found",
      });
    }

    if (String(resource.author) !== String(req.user.userId)) {
      return res.status(403).json({
        message: "You cannot delete this resource",
      });
    }

    await resource.deleteOne();

    return res.json({
      message: "Resource deleted successfully",
    });
  } catch (error) {
    console.error("Delete resource error:", error);

    return res.status(500).json({
      message: "Failed to delete resuorce",
    });
  }
}
