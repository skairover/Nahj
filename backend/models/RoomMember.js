
import mongoose from "mongoose";

const roomMemberSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    role: {
      type: String,
      enum: ["owner", "admin", "member"],
      default: "member",
    },

    status: {
      type: String,
      enum: ["active", "pending"],
      default: "active",
    },

    joinedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate membership or duplicate requests.
roomMemberSchema.index(
  { room: 1, user: 1 },
  { unique: true }
);

roomMemberSchema.index({ user: 1, status: 1 });
roomMemberSchema.index({ room: 1, status: 1, createdAt: -1 });

const RoomMember =
  mongoose.models.RoomMember ||
  mongoose.model("RoomMember", roomMemberSchema);

export default RoomMember;
