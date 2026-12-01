import mongoose from "mongoose";
import Follow from "../models/Follow.js";
import User from "../models/User.js";
import createNotification from "../utils/CreateNotification.js";

const userFields = "name username avatar color university faculty department";

function emitFollowUpdate(req, followerId, followingId, status) {
  const io = req.app.get("io");

  const payload = {
    followerId: String(followerId),
    followingId: String(followingId),
    status,
  };

  io?.to(`user:${followerId}`).emit("follow-updated", payload);
  io?.to(`user:${followingId}`).emit("follow-updated", payload);
}

// Send a follow request
export async function sendFollowRequest(req, res) {
  try {
    const followerId = req.user.userId;
    const followingId = req.params.id;

    if (!mongoose.isValidObjectId(followingId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    if (String(followerId) === String(followingId)) {
      return res.status(400).json({
        message: "You cannot follow yourself",
      });
    }

    const targetExists = await User.exists({ _id: followingId });

    if (!targetExists) {
      return res.status(404).json({ message: "User not found" });
    }

    const existing = await Follow.findOne({
      follower: followerId,
      following: followingId,
    });

    if (existing) {
      if (existing.status === "pending") {
        return res.status(409).json({
          message: "Follow request already sent",
        });
      }

      return res.status(409).json({
        message: "You are already following this user",
      });
    }

    const follow = await Follow.create({
      follower: followerId,
      following: followingId,
      status: "pending",
    });
    emitFollowUpdate(req, followerId, followingId, "pending");

    await createNotification({
      io: req.app.get("io"),
      recipient: followingId,
      sender: followerId,
      type: "follow_request",
      entityType: "follow",
      entityId: follow._id,
      message: "requested to follow you",
      link: `/profile/${followerId}`,
    });

    res.status(201).json({
      message: "Follow request sent",
      status: "pending",
      follow,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "A follow request already exists",
      });
    }

    console.error("Send follow request error:", error);
    res.status(500).json({
      message: "Failed to send follow request",
    });
  }
}

// Cancel a pending request or unfollow an accepted user
export async function removeFollow(req, res) {
  try {
    const followerId = req.user.userId;
    const followingId = req.params.id;

    if (!mongoose.isValidObjectId(followingId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const follow = await Follow.findOneAndDelete({
      follower: followerId,
      following: followingId,
    });
    emitFollowUpdate(req, followerId, followingId, "none");

    if (!follow) {
      return res.status(404).json({
        message: "Follow relationship not found",
      });
    }

    res.json({
      message:
        follow.status === "pending"
          ? "Follow request cancelled"
          : "Unfollowed successfully",
      status: "none",
    });
  } catch (error) {
    console.error("Remove follow error:", error);
    res.status(500).json({
      message: "Failed to remove follow",
    });
  }
}

// Get incoming follow requests
export async function getIncomingFollowRequests(req, res) {
  try {
    const requests = await Follow.find({
      following: req.user.userId,
      status: "pending",
    })
      .populate("follower", userFields)
      .sort({ createdAt: -1 })
      .lean();

    res.json({ requests });
  } catch (error) {
    console.error("Get follow requests error:", error);
    res.status(500).json({
      message: "Failed to retrieve follow requests",
    });
  }
}

// Accept a follow request
export async function acceptFollowRequest(req, res) {
  try {
    const { requestId } = req.params;

    if (!mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({
        message: "Invalid request ID",
      });
    }

    const follow = await Follow.findOneAndUpdate(
      {
        _id: requestId,
        following: req.user.userId,
        status: "pending",
      },
      { $set: { status: "accepted" } },
      { returnDocument: "after" },
    ).populate("follower", userFields);
    emitFollowUpdate(req, follow.follower._id, req.user.userId, "accepted");

    if (!follow) {
      return res.status(404).json({
        message: "Follow request not found or already handled",
      });
    }

    await createNotification({
      io: req.app.get("io"),
      recipient: follow.follower._id,
      sender: req.user.userId,
      type: "follow_accepted",
      entityType: "follow",
      entityId: follow._id,
      message: "accepted your follow request",
      link: `/profile/${req.user.userId}`,
    });

    res.json({
      message: "Follow request accepted",
      follow,
    });
  } catch (error) {
    console.error("Accept follow request error:", error);
    res.status(500).json({
      message: "Failed to accept follow request",
    });
  }
}

// Reject a follow request
export async function rejectFollowRequest(req, res) {
  try {
    const { requestId } = req.params;

    if (!mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({
        message: "Invalid request ID",
      });
    }

    const follow = await Follow.findOneAndDelete({
      _id: requestId,
      following: req.user.userId,
      status: "pending",
    });
    emitFollowUpdate(req, follow.follower, follow.following, "none");

    if (!follow) {
      return res.status(404).json({
        message: "Follow request not found or already handled",
      });
    }

    res.json({
      message: "Follow request rejected",
    });
  } catch (error) {
    console.error("Reject follow request error:", error);
    res.status(500).json({
      message: "Failed to reject follow request",
    });
  }
}

// List a user's followers
export async function getFollowers(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const canView = await canViewFollowLists(req.user.userId, id);

    if (canView === null) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (!canView) {
      return res.status(403).json({
        message: "This user's follow lists are private",
      });
    }

    const follows = await Follow.find({
      following: id,
      status: "accepted",
    })
      .populate("follower", userFields)
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      users: follows.map((item) => item.follower).filter(Boolean),
    });
  } catch (error) {
    console.error("Get followers error:", error);
    res.status(500).json({
      message: "Failed to retrieve followers",
    });
  }
}

// List the users someone follows
export async function getFollowing(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const canView = await canViewFollowLists(req.user.userId, id);

    if (canView === null) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (!canView) {
      return res.status(403).json({
        message: "This user's follow lists are private",
      });
    }

    const follows = await Follow.find({
      follower: id,
      status: "accepted",
    })
      .populate("following", userFields)
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      users: follows.map((item) => item.following).filter(Boolean),
    });
  } catch (error) {
    console.error("Get following error:", error);
    res.status(500).json({
      message: "Failed to retrieve following",
    });
  }
}

export async function removeFollower(req, res) {
  try {
    const followerId = req.params.id;
    const followingId = req.user.userId;

    if (!mongoose.isValidObjectId(followerId)) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    const follow = await Follow.findOneAndDelete({
      follower: followerId,
      following: followingId,
      status: "accepted",
    });

    if (!follow) {
      return res.status(404).json({
        message: "Follower not found",
      });
    }

    emitFollowUpdate(req, followerId, followingId, "none");

    res.json({
      message: "Follower removed successfully",
    });
  } catch (error) {
    console.error("Remove follower error:", error);

    res.status(500).json({
      message: "Failed to remove follower",
    });
  }
}

async function canViewFollowLists(viewerId, profileId) {
  if (String(viewerId) === String(profileId)) {
    return true;
  }

  const user = await User.findById(profileId)
    .select("profileVisibility")
    .lean();

  if (!user) return null;

  if (user.profileVisibility !== "followers") {
    return true;
  }

  return Boolean(
    await Follow.exists({
      follower: viewerId,
      following: profileId,
      status: "accepted",
    }),
  );
}
