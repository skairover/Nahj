import mongoose from "mongoose";
import Bookmark from "../models/Bookmark.js";
import Resource from "../models/Resource.js";

const authorFields =
  "name username avatar color university faculty department";

// GET /api/resources/bookmarks
export async function getBookmarkedResources(req, res) {
  try {
    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      40,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 12)
    );

    const filter = { user: req.user.userId };

    const [bookmarks, total] = await Promise.all([
      Bookmark.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({
          path: "resource",
          populate: {
            path: "author",
            select: authorFields,
          },
        })
        .lean(),

      Bookmark.countDocuments(filter),
    ]);

    const resources = bookmarks
      .filter((bookmark) => bookmark.resource)
      .map((bookmark) => ({
        ...bookmark.resource,
        isBookmarked: true,
        bookmarkedAt: bookmark.createdAt,
      }));

    return res.json({
      resources,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get bookmarks error:", error);

    return res.status(500).json({
      message: "Failed to retrieve bookmarks",
    });
  }
}

// POST /api/resources/:id/bookmark
export async function addBookmark(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid resource ID",
      });
    }

    const resourceExists = await Resource.exists({ _id: id });

    if (!resourceExists) {
      return res.status(404).json({
        message: "Resource not found",
      });
    }

    const filter = {
      user: req.user.userId,
      resource: id,
    };

    try {
      await Bookmark.updateOne(
        filter,
        { $setOnInsert: filter },
        { upsert: true }
      );
    } catch (error) {
      // A simultaneous request may create the bookmark first.
      if (error.code !== 11000) throw error;
    }

    return res.json({
      message: "Resource bookmarked successfully",
      isBookmarked: true,
    });
  } catch (error) {
    console.error("Add bookmark error:", error);

    return res.status(500).json({
      message: "Failed to bookmark resource",
    });
  }
}

// DELETE /api/resources/:id/bookmark
export async function removeBookmark(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid resource ID",
      });
    }

    await Bookmark.deleteOne({
      user: req.user.userId,
      resource: id,
    });

    return res.json({
      message: "Bookmark removed successfully",
      isBookmarked: false,
    });
  } catch (error) {
    console.error("Remove bookmark error:", error);

    return res.status(500).json({
      message: "Failed to remove bookmark",
    });
  }
}