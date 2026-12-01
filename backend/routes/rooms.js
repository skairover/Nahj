import express from "express";
import auth from "../middleware/auth.js";

import {
  createRoom,
  getRooms,
  getRoomById,
  joinRoom,
  getMyRooms,
  getRoomJoinRequests,
  approveRoomJoinRequest,
  rejectRoomJoinRequest,
  getRoomMembers,
  leaveRoom,
  removeRoomMember,
  updateRoom,
  deleteRoom,
} from "../controllers/roomController.js";
import {
  getRoomPosts,
  createRoomPost,
  updateRoomPost,
  deleteRoomPost,
  getRoomPostComments,
  createRoomPostComment,
  deleteRoomPostComment,
} from "../controllers/roomPostController.js";

const router = express.Router();

router.get("/", auth, getRooms);

router.post("/", auth, createRoom);
router.patch("/:id", auth, updateRoom);

router.delete("/:id", auth, deleteRoom);

router.get("/mine", auth, getMyRooms);

router.get("/:id/requests", auth, getRoomJoinRequests);

router.patch("/:id/requests/:requestId/approve", auth, approveRoomJoinRequest);

router.patch("/:id/requests/:requestId/reject", auth, rejectRoomJoinRequest);
router.get("/:id/members", auth, getRoomMembers);
router.delete("/:id/leave", auth, leaveRoom);
router.delete("/:id/members/:memberId", auth, removeRoomMember);

router.get("/:id", auth, getRoomById);
router.post("/:id/join", auth, joinRoom);

// Room discussions and announcements
router.get("/:id/posts", auth, getRoomPosts);
router.post("/:id/posts", auth, createRoomPost);

router.patch("/:id/posts/:postId", auth, updateRoomPost);

router.delete("/:id/posts/:postId", auth, deleteRoomPost);

// Room post comments
router.get("/:id/posts/:postId/comments", auth, getRoomPostComments);

router.post("/:id/posts/:postId/comments", auth, createRoomPostComment);

router.delete(
  "/:id/posts/:postId/comments/:commentId",
  auth,
  deleteRoomPostComment,
);

export default router;
