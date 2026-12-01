import mongoose from "mongoose";

const bookmarkSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    resource: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resource",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// A student can bookmark a resource only once.
bookmarkSchema.index(
  { user: 1, resource: 1 },
  { unique: true }
);

// Retrieve a student's bookmarks in chronological order.
bookmarkSchema.index({ user: 1, createdAt: -1 });

export default mongoose.models.Bookmark ||
  mongoose.model("Bookmark", bookmarkSchema);