
import mongoose from "mongoose";

const roomPostCommentSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },

    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RoomPost",
      required: true,
    },

    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
  },
  { timestamps: true }
);

roomPostCommentSchema.index({ post: 1, createdAt: 1 });

const RoomPostComment =
  mongoose.models.RoomPostComment ||
  mongoose.model("RoomPostComment", roomPostCommentSchema);

export default RoomPostComment;
