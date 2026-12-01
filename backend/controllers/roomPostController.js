
import mongoose from "mongoose";
import Room from "../models/Room.js";
import RoomMember from "../models/RoomMember.js";
import RoomPost from "../models/RoomPost.js";
import RoomPostComment from "../models/RoomPostComment.js";

const authorFields = "name username avatar color university";

const isManager = (membership) =>
  ["owner", "admin"].includes(membership?.role);

// Check that the room exists and the user is an active member.
async function getActiveMembership(roomId, userId) {
  const room = await Room.findById(roomId)
    .select("_id")
    .lean();

  if (!room) {
    return { error: "Room not found", status: 404 };
  }

  const membership = await RoomMember.findOne({
    room: roomId,
    user: userId,
    status: "active",
  });

  if (!membership) {
    return {
      error: "You must be an active member to access this content",
      status: 403,
    };
  }

  return { membership };
}

// Broadcast events to all active members' personal socket rooms.
// This reuses your existing authenticated Socket.IO connections.
async function emitRoomEvent(req, roomId, event, payload = {}) {
  try {
    const io = req.app.get("io");

    if (!io) return;

    const memberships = await RoomMember.find({
      room: roomId,
      status: "active",
    })
      .select("user")
      .lean();

    const recipients = new Set(
      memberships.map((member) => String(member.user))
    );

    for (const userId of recipients) {
      io.to(`user:${userId}`).emit(event, {
        roomId: String(roomId),
        ...payload,
      });
    }
  } catch (error) {
    console.error(`Room event ${event} error:`, error);
  }
}

// GET ROOM POSTS
export async function getRoomPosts(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid room ID" });
    }

    const access = await getActiveMembership(id, req.user.userId);

    if (access.error) {
      return res.status(access.status).json({
        message: access.error,
      });
    }

    const parsedPage = Number.parseInt(req.query.page, 10);
    const page = Number.isFinite(parsedPage)
      ? Math.max(1, parsedPage)
      : 1;

    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(50, Math.max(1, parsedLimit))
      : 20;

    const filter = { room: id };

    if (["discussion", "announcement"].includes(req.query.type)) {
      filter.type = req.query.type;
    }

    const [posts, total] = await Promise.all([
      RoomPost.find(filter)
        .populate("author", authorFields)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      RoomPost.countDocuments(filter),
    ]);

    res.json({
      posts,
      total,
      page,
      hasMore: page * limit < total,
    });
  } catch (error) {
    console.error("Get room posts error:", error);

    res.status(500).json({
      message: "Failed to retrieve room posts",
    });
  }
}

// CREATE DISCUSSION OR ANNOUNCEMENT
export async function createRoomPost(req, res) {
  try {
    const { id } = req.params;
    const { title = "", body, type = "discussion" } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid room ID" });
    }

    const access = await getActiveMembership(id, req.user.userId);

    if (access.error) {
      return res.status(access.status).json({
        message: access.error,
      });
    }

    if (!["discussion", "announcement"].includes(type)) {
      return res.status(400).json({
        message: "Invalid post type",
      });
    }

    if (typeof body !== "string" || !body.trim()) {
      return res.status(400).json({
        message: "Post content is required",
      });
    }

    if (body.trim().length > 5000) {
      return res.status(400).json({
        message: "Post content cannot exceed 5000 characters",
      });
    }

    if (typeof title !== "string" || title.trim().length > 150) {
      return res.status(400).json({
        message: "Post title cannot exceed 150 characters",
      });
    }

    if (type === "announcement" && !isManager(access.membership)) {
      return res.status(403).json({
        message: "Only room owners and admins can publish announcements",
      });
    }

    const post = await RoomPost.create({
      room: id,
      author: req.user.userId,
      type,
      title: title.trim(),
      body: body.trim(),
    });

    await post.populate("author", authorFields);

    emitRoomEvent(req, id, "room-post-created", {
      post,
    });

    res.status(201).json({
      message:
        type === "announcement"
          ? "Announcement published"
          : "Discussion created",
      post,
    });
  } catch (error) {
    console.error("Create room post error:", error);

    res.status(500).json({
      message: "Failed to create room post",
    });
  }
}

// EDIT A POST
export async function updateRoomPost(req, res) {
  try {
    const { id, postId } = req.params;
    const { title, body } = req.body;

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(postId)
    ) {
      return res.status(400).json({
        message: "Invalid room or post ID",
      });
    }

    const access = await getActiveMembership(id, req.user.userId);

    if (access.error) {
      return res.status(access.status).json({
        message: access.error,
      });
    }

    const post = await RoomPost.findOne({
      _id: postId,
      room: id,
    });

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const isAuthor =
      String(post.author) === String(req.user.userId);

    const manager = isManager(access.membership);

    if (!isAuthor && !manager) {
      return res.status(403).json({
        message: "You cannot edit this post",
      });
    }

    if (post.type === "announcement" && !manager) {
      return res.status(403).json({
        message: "Only room owners and admins can edit announcements",
      });
    }

    const updates = {};

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim().length > 150) {
        return res.status(400).json({
          message: "Title cannot exceed 150 characters",
        });
      }

      updates.title = title.trim();
    }

    if (body !== undefined) {
      if (
        typeof body !== "string" ||
        !body.trim() ||
        body.trim().length > 5000
      ) {
        return res.status(400).json({
          message: "Post content must contain 1 to 5000 characters",
        });
      }

      updates.body = body.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid changes provided",
      });
    }

    Object.assign(post, updates);
    await post.save();
    await post.populate("author", authorFields);

    emitRoomEvent(req, id, "room-post-updated", {
      post,
    });

    res.json({
      message: "Post updated successfully",
      post,
    });
  } catch (error) {
    console.error("Update room post error:", error);

    res.status(500).json({
      message: "Failed to update post",
    });
  }
}

// DELETE A POST
export async function deleteRoomPost(req, res) {
  try {
    const { id, postId } = req.params;

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(postId)
    ) {
      return res.status(400).json({
        message: "Invalid room or post ID",
      });
    }

    const access = await getActiveMembership(id, req.user.userId);

    if (access.error) {
      return res.status(access.status).json({
        message: access.error,
      });
    }

    const post = await RoomPost.findOne({
      _id: postId,
      room: id,
    });

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const isAuthor =
      String(post.author) === String(req.user.userId);

    const manager = isManager(access.membership);

    if (!isAuthor && !manager) {
      return res.status(403).json({
        message: "You cannot delete this post",
      });
    }

    await Promise.all([
      RoomPost.findByIdAndDelete(postId),
      RoomPostComment.deleteMany({
        room: id,
        post: postId,
      }),
    ]);

    emitRoomEvent(req, id, "room-post-deleted", {
      postId: String(postId),
    });

    res.json({
      message: "Post deleted successfully",
    });
  } catch (error) {
    console.error("Delete room post error:", error);

    res.status(500).json({
      message: "Failed to delete post",
    });
  }
}

// GET COMMENTS FOR A POST
export async function getRoomPostComments(req, res) {
  try {
    const { id, postId } = req.params;

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(postId)
    ) {
      return res.status(400).json({
        message: "Invalid room or post ID",
      });
    }

    const access = await getActiveMembership(id, req.user.userId);

    if (access.error) {
      return res.status(access.status).json({
        message: access.error,
      });
    }

    const postExists = await RoomPost.exists({
      _id: postId,
      room: id,
    });

    if (!postExists) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const comments = await RoomPostComment.find({
      room: id,
      post: postId,
    })
      .populate("author", authorFields)
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    res.json({ comments });
  } catch (error) {
    console.error("Get room post comments error:", error);

    res.status(500).json({
      message: "Failed to retrieve comments",
    });
  }
}

// CREATE COMMENT
export async function createRoomPostComment(req, res) {
  try {
    const { id, postId } = req.params;
    const { body } = req.body;

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(postId)
    ) {
      return res.status(400).json({
        message: "Invalid room or post ID",
      });
    }

    const access = await getActiveMembership(id, req.user.userId);

    if (access.error) {
      return res.status(access.status).json({
        message: access.error,
      });
    }

    if (typeof body !== "string" || !body.trim()) {
      return res.status(400).json({
        message: "Comment cannot be empty",
      });
    }

    if (body.trim().length > 2000) {
      return res.status(400).json({
        message: "Comment cannot exceed 2000 characters",
      });
    }

    const post = await RoomPost.findOne({
      _id: postId,
      room: id,
    });

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const comment = await RoomPostComment.create({
      room: id,
      post: postId,
      author: req.user.userId,
      body: body.trim(),
    });

    await RoomPost.updateOne(
      { _id: postId, room: id },
      { $inc: { commentCount: 1 } }
    );

    await comment.populate("author", authorFields);

    emitRoomEvent(req, id, "room-comment-created", {
      postId: String(postId),
      comment,
    });

    res.status(201).json({
      message: "Comment added successfully",
      comment,
    });
  } catch (error) {
    console.error("Create room comment error:", error);

    res.status(500).json({
      message: "Failed to add comment",
    });
  }
}

// DELETE COMMENT
export async function deleteRoomPostComment(req, res) {
  try {
    const { id, postId, commentId } = req.params;

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(postId) ||
      !mongoose.isValidObjectId(commentId)
    ) {
      return res.status(400).json({
        message: "Invalid room, post, or comment ID",
      });
    }

    const access = await getActiveMembership(id, req.user.userId);

    if (access.error) {
      return res.status(access.status).json({
        message: access.error,
      });
    }

    const comment = await RoomPostComment.findOne({
      _id: commentId,
      room: id,
      post: postId,
    });

    if (!comment) {
      return res.status(404).json({
        message: "Comment not found",
      });
    }

    const isAuthor =
      String(comment.author) === String(req.user.userId);

    if (!isAuthor && !isManager(access.membership)) {
      return res.status(403).json({
        message: "You cannot delete this comment",
      });
    }

    await RoomPostComment.findByIdAndDelete(commentId);

    await RoomPost.updateOne(
      {
        _id: postId,
        room: id,
        commentCount: { $gt: 0 },
      },
      { $inc: { commentCount: -1 } }
    );

    emitRoomEvent(req, id, "room-comment-deleted", {
      postId: String(postId),
      commentId: String(commentId),
    });

    res.json({
      message: "Comment deleted successfully",
    });
  } catch (error) {
    console.error("Delete room comment error:", error);

    res.status(500).json({
      message: "Failed to delete comment",
    });
  }
}
