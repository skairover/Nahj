
import mongoose from "mongoose";

const roomPostSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
      index: true,
    },

    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    type: {
      type: String,
      enum: ["discussion", "announcement"],
      default: "discussion",
      required: true,
    },

    title: {
      type: String,
      trim: true,
      default: "",
      maxlength: 150,
    },

    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },

    commentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

roomPostSchema.index({ room: 1, type: 1, createdAt: -1 });

const RoomPost =
  mongoose.models.RoomPost ||
  mongoose.model("RoomPost", roomPostSchema);

export default RoomPost;
