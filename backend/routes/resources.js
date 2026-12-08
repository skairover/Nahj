import express from "express";
import auth from "../middleware/auth.js";
import uploadResource from "../middleware/uploadResource.js";

import {
  createResource,
  downloadResource,
  getResourceById,
  getResources,
  likeResource,
  unlikeResource,
  previewResource,
  getResourceThumbnail,
  deleteResource,
} from "../controllers/resourceController.js";

import {
  getBookmarkedResources,
  addBookmark,
  removeBookmark,
} from "../controllers/bookmarkController.js";

const router = express.Router();

// Resource library
router.get("/", auth, getResources);
router.post("/", auth, uploadResource, createResource);
router.delete("/:id", auth, deleteResource);

// Bookmarks
router.get("/bookmarks", auth, getBookmarkedResources);
router.post("/:id/bookmark", auth, addBookmark);
router.delete("/:id/bookmark", auth, removeBookmark);

router.get("/:id/preview", auth, previewResource);
router.get("/:id/thumbnail", auth, getResourceThumbnail);

// Individual resource and download
router.get("/:id/download", auth, downloadResource);
router.get("/:id", auth, getResourceById);

// Likes
router.post("/:id/like", auth, likeResource);
router.delete("/:id/like", auth, unlikeResource);

export default router;
