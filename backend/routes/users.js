
import express from "express";
import auth from "../middleware/auth.js";

import {

  searchUsers,
  getMyProfile,
  updateMyProfile,
  getUserProfile,
  addMyModule,
  removeMyModule,
} from "../controllers/userController.js";

import {
  sendFollowRequest,
  removeFollow,
  removeFollower,
  getIncomingFollowRequests,
  acceptFollowRequest,
  rejectFollowRequest,
  getFollowers,
  getFollowing,
} from "../controllers/followController.js";

const router = express.Router();

// User search
router.get("/search", auth, searchUsers);

// Current user
router.get("/me", auth, getMyProfile);
router.patch("/me", auth, updateMyProfile);

// Selected academic modules
router.post("/me/modules/:moduleId", auth, addMyModule);
router.delete("/me/modules/:moduleId", auth, removeMyModule);

// Follow requests
router.get("/follow-requests/incoming", auth, getIncomingFollowRequests);
router.patch(
  "/follow-requests/:requestId/accept",
  auth,
  acceptFollowRequest
);
router.patch(
  "/follow-requests/:requestId/reject",
  auth,
  rejectFollowRequest
);

// Following and followers
router.post("/:id/follow", auth, sendFollowRequest);
router.delete("/:id/follow", auth, removeFollow);
router.get("/:id/followers", auth, getFollowers);
router.get("/:id/following", auth, getFollowing);
router.delete("/followers/:id", auth, removeFollower);
// Public profile
router.get("/:id", auth, getUserProfile);

export default router;
