
import mongoose from "mongoose";

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 60,
    },

    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },

    subject: {
      type: String,
      trim: true,
      default: "",
      maxlength: 80,
    },

    university: {
      type: String,
      trim: true,
      default: "",
    },

    coverImage: {
      type: String,
      default: "",
    },

    visibility: {
      type: String,
      enum: ["public", "private"],
      default: "public",
      required: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    memberCount: {
      type: Number,
      default: 1,
      min: 0,
    },
  },
  { timestamps: true }
);

roomSchema.index({ visibility: 1, createdAt: -1 });
roomSchema.index({ university: 1, subject: 1 });

const Room =
  mongoose.models.Room || mongoose.model("Room", roomSchema);

export default Room;
