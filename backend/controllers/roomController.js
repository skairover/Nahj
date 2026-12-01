
import mongoose from "mongoose";
import Room from "../models/Room.js";
import RoomMember from "../models/RoomMember.js";
import createNotification from "../utils/CreateNotification.js";
import RoomPost from "../models/RoomPost.js";
import RoomPostComment from "../models/RoomPostComment.js";


const creatorFields = "name username avatar color university";
async function notifyRoomManagers(req, room, senderId) {
  try {
    const managers = await RoomMember.find({
      room: room._id,
      status: "active",
      role: { $in: ["owner", "admin"] },
    })
      .select("user")
      .lean();

    // Include the room creator even if their membership
    // record is unexpectedly missing.
    const recipients = new Set([
      String(room.createdBy),
      ...managers.map((manager) => String(manager.user)),
    ]);

    await Promise.all(
      [...recipients]
        .filter((recipient) => recipient !== String(senderId))
        .map((recipient) =>
          createNotification({
            io: req.app.get("io"),
            recipient,
            sender: senderId,
            type: "room_join_request",
            entityType: "room",
            entityId: room._id,
            message: `requested to join ${room.name}`,
            link: "/rooms",
          })
        )
    );
  } catch (error) {
    console.error("Notify room managers error:", error);
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// CREATE ROOM
export async function createRoom(req, res) {
  let room;

  try {
    const {
      name,
      description,
      subject,
      university,
      visibility = "public",
      coverImage,
    } = req.body;

    if (typeof name !== "string" || name.trim().length < 3) {
      return res.status(400).json({
        message: "Room name must contain at least 3 characters",
      });
    }

    if (name.trim().length > 60) {
      return res.status(400).json({
        message: "Room name cannot exceed 60 characters",
      });
    }

    if (!["public", "private"].includes(visibility)) {
      return res.status(400).json({
        message: "Invalid room visibility",
      });
    }

    room = await Room.create({
      name: name.trim(),
      description:
        typeof description === "string" ? description.trim() : "",
      subject: typeof subject === "string" ? subject.trim() : "",
      university: typeof university === "string" ? university.trim() : "",
      visibility,
      coverImage:
        typeof coverImage === "string" ? coverImage : "",
      createdBy: req.user.userId,
      memberCount: 1,
    });

    // The creator automatically becomes the room owner.
    await RoomMember.create({
      room: room._id,
      user: req.user.userId,
      role: "owner",
      status: "active",
      joinedAt: new Date(),
    });

    await room.populate("createdBy", creatorFields);

    res.status(201).json({
      message: "Room created successfully",
      room,
      membership: {
        role: "owner",
        status: "active",
      },
    });
  } catch (error) {
    // Roll back the room if owner membership creation fails.
    if (room?._id) {
      await Room.findByIdAndDelete(room._id).catch(() => {});
    }

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Room membership already exists",
      });
    }

    console.error("Create room error:", error);

    res.status(500).json({
      message: "Failed to create room",
    });
  }
}

// UPDATE ROOM SETTINGS
export async function updateRoom(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid room ID" });
    }

    const room = await Room.findById(id);

    if (!room) {
      return res.status(404).json({ message: "Room not found" });
    }

    const isOwner = await RoomMember.exists({
      room: id,
      user: req.user.userId,
      role: "owner",
      status: "active",
    });

    if (!isOwner) {
      return res.status(403).json({
        message: "Only the room owner can update settings",
      });
    }

    const {
      name,
      description,
      subject,
      university,
      visibility,
      coverImage,
    } = req.body;

    const updates = {};

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 3 ||
        name.trim().length > 60
      ) {
        return res.status(400).json({
          message: "Room name must contain 3 to 60 characters",
        });
      }
      updates.name = name.trim();
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({
          message: "Invalid description",
        });
      }
      updates.description = description.trim();
    }

    if (subject !== undefined) {
      if (typeof subject !== "string") {
        return res.status(400).json({ message: "Invalid subject" });
      }
      updates.subject = subject.trim();
    }

    if (university !== undefined) {
      if (typeof university !== "string") {
        return res.status(400).json({ message: "Invalid university" });
      }
      updates.university = university.trim();
    }

    if (visibility !== undefined) {
      if (!["public", "private"].includes(visibility)) {
        return res.status(400).json({
          message: "Invalid room visibility",
        });
      }
      updates.visibility = visibility;
    }

    if (coverImage !== undefined) {
      if (typeof coverImage !== "string") {
        return res.status(400).json({
          message: "Invalid cover image",
        });
      }
      updates.coverImage = coverImage;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No changes provided",
      });
    }

    Object.assign(room, updates);
    await room.save();
    await room.populate("createdBy", creatorFields);

    return res.json({
      message: "Room updated successfully",
      room,
    });
  } catch (error) {
    console.error("Update room error:", error);

    return res.status(500).json({
      message: "Failed to update room",
    });
  }
}
// DISCOVER PUBLIC ROOMS
export async function getRooms(req, res) {
  try {
    const { q = "", subject, university } = req.query;

    const filters = {
      visibility: "public",
    };

    if (typeof q === "string" && q.trim()) {
      const search = new RegExp(escapeRegex(q.trim().slice(0, 80)), "i");

      filters.$or = [
        { name: search },
        { description: search },
        { subject: search },
        { university: search },
      ];
    }

    if (typeof subject === "string" && subject.trim()) {
      filters.subject = new RegExp(
        `^${escapeRegex(subject.trim())}$`,
        "i"
      );
    }

    if (typeof university === "string" && university.trim()) {
      filters.university = new RegExp(
        `^${escapeRegex(university.trim())}$`,
        "i"
      );
    }

    const rooms = await Room.find(filters)
      .populate("createdBy", creatorFields)
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    // Include the current user's membership state in each room.
    const memberships = await RoomMember.find({
      user: req.user.userId,
      room: { $in: rooms.map((room) => room._id) },
    })
      .select("room role status")
      .lean();

    const membershipMap = new Map(
      memberships.map((membership) => [
        String(membership.room),
        {
          role: membership.role,
          status: membership.status,
        },
      ])
    );

    const results = rooms.map((room) => ({
      ...room,
      membership: membershipMap.get(String(room._id)) || null,
    }));

    res.json({ rooms: results });
  } catch (error) {
    console.error("Get rooms error:", error);

    res.status(500).json({
      message: "Failed to retrieve rooms",
    });
  }
}

// GET ROOM DETAILS

export async function getRoomById(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid room ID",
      });
    }

    const room = await Room.findById(id)
      .populate("createdBy", creatorFields)
      .lean();

    if (!room) {
      return res.status(404).json({
        message: "Room not found",
      });
    }

    const membership = await RoomMember.findOne({
      room: id,
      user: req.user.userId,
    })
      .select("role status")
      .lean();

    // Private rooms are accessible only to approved members.
    if (
      room.visibility === "private" &&
      (!membership || membership.status !== "active")
    ) {
      return res.status(403).json({
        message: "You must be an approved member to access this room",
        membership: membership
          ? {
              role: membership.role,
              status: membership.status,
            }
          : null,
      });
    }

    res.json({
      room,
      membership: membership || null,
    });
  } catch (error) {
    console.error("Get room error:", error);

    res.status(500).json({
      message: "Failed to retrieve room",
    });
  }
}


// JOIN A ROOM OR REQUEST ACCESS
export async function joinRoom(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid room ID",
      });
    }

    const room = await Room.findById(id);

    if (!room) {
      return res.status(404).json({
        message: "Room not found",
      });
    }

    const existingMembership = await RoomMember.findOne({
      room: id,
      user: req.user.userId,
    });

    if (existingMembership) {
      return res.status(409).json({
        message:
          existingMembership.status === "pending"
            ? "Your request is already pending"
            : "You are already a member of this room",
        membership: {
          role: existingMembership.role,
          status: existingMembership.status,
        },
      });
    }

    const isPublic = room.visibility === "public";

    const membership = await RoomMember.create({
      room: room._id,
      user: req.user.userId,
      role: "member",
      status: isPublic ? "active" : "pending",
      joinedAt: isPublic ? new Date() : null,
    });
    if (!isPublic) {
  await notifyRoomManagers(req, room, req.user.userId);
}

    // Only active members increase the room's member count.
    if (isPublic) {
      await Room.updateOne(
        { _id: room._id },
        { $inc: { memberCount: 1 } }
      );
    }

    res.status(201).json({
      message: isPublic
        ? "You joined the room successfully"
        : "Your join request has been sent",
      membership: {
        _id: membership._id,
        role: membership.role,
        status: membership.status,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You already have a membership or request for this room",
      });
    }

    console.error("Join room error:", error);

    res.status(500).json({
      message: "Failed to join room",
    });
  }
}

// GET ROOMS THE CURRENT USER HAS JOINED OR REQUESTED
export async function getMyRooms(req, res) {
  try {
    const memberships = await RoomMember.find({
      user: req.user.userId,
    })
      .populate({
        path: "room",
        populate: {
          path: "createdBy",
          select: creatorFields,
        },
      })
      .sort({ updatedAt: -1 })
      .lean();

    const rooms = memberships
      .filter((item) => item.room)
      .map((item) => ({
        ...item.room,
        membership: {
          _id: item._id,
          role: item.role,
          status: item.status,
        },
      }));

    res.json({ rooms });
  } catch (error) {
    console.error("Get my rooms error:", error);

    res.status(500).json({
      message: "Failed to retrieve your rooms",
    });
  }
}


export async function getRoomJoinRequests(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid room ID",
      });
    }

    const room = await Room.findById(id).select("_id");

    if (!room) {
      return res.status(404).json({
        message: "Room not found",
      });
    }

    const manager = await RoomMember.exists({
      room: id,
      user: req.user.userId,
      status: "active",
      role: { $in: ["owner", "admin"] },
    });

    if (!manager) {
      return res.status(403).json({
        message: "Only room owners and admins can manage requests",
      });
    }

    const requests = await RoomMember.find({
      room: id,
      status: "pending",
      role: "member",
    })
      .populate("user", creatorFields)
      .sort({ createdAt: -1 })
      .lean();

    res.json({ requests });
  } catch (error) {
    console.error("Get room join requests error:", error);

    res.status(500).json({
      message: "Failed to retrieve join requests",
    });
  }
}


export async function approveRoomJoinRequest(req, res) {
  try {
    const { id, requestId } = req.params;

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(requestId)
    ) {
      return res.status(400).json({
        message: "Invalid room or request ID",
      });
    }

    const room = await Room.findById(id);

    if (!room) {
      return res.status(404).json({
        message: "Room not found",
      });
    }

    const manager = await RoomMember.exists({
      room: id,
      user: req.user.userId,
      status: "active",
      role: { $in: ["owner", "admin"] },
    });

    if (!manager) {
      return res.status(403).json({
        message: "Only room owners and admins can approve requests",
      });
    }

    const membership = await RoomMember.findOneAndUpdate(
      {
        _id: requestId,
        room: id,
        status: "pending",
        role: "member",
      },
      {
        $set: {
          status: "active",
          joinedAt: new Date(),
        },
      },
      {
        returnDocument: "after",
      }
    ).populate("user", creatorFields);

    if (!membership) {
      return res.status(404).json({
        message: "Join request not found or already handled",
      });
    }

    await Room.updateOne(
      { _id: id },
      { $inc: { memberCount: 1 } }
    );

    await createNotification({
      io: req.app.get("io"),
      recipient: membership.user._id,
      sender: req.user.userId,
      type: "room_join_accepted",
      entityType: "room",
      entityId: room._id,
      message: `approved your request to join ${room.name}`,
      link: "/rooms",
    });

    res.json({
      message: "Join request approved",
      membership,
    });
  } catch (error) {
    console.error("Approve room request error:", error);

    res.status(500).json({
      message: "Failed to approve join request",
    });
  }
}


export async function rejectRoomJoinRequest(req, res) {
  try {
    const { id, requestId } = req.params;

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(requestId)
    ) {
      return res.status(400).json({
        message: "Invalid room or request ID",
      });
    }

    const manager = await RoomMember.exists({
      room: id,
      user: req.user.userId,
      status: "active",
      role: { $in: ["owner", "admin"] },
    });

    if (!manager) {
      return res.status(403).json({
        message: "Only room owners and admins can reject requests",
      });
    }

    const request = await RoomMember.findOneAndDelete({
      _id: requestId,
      room: id,
      status: "pending",
      role: "member",
    });

    if (!request) {
      return res.status(404).json({
        message: "Join request not found or already handled",
      });
    }

    res.json({
      message: "Join request rejected",
    });
  } catch (error) {
    console.error("Reject room request error:", error);

    res.status(500).json({
      message: "Failed to reject join request",
    });
  }
}


export async function getRoomMembers(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid room ID" });
    }

    const room = await Room.findById(id)
      .select("visibility")
      .lean();

    if (!room) {
      return res.status(404).json({ message: "Room not found" });
    }

    const currentMembership = await RoomMember.findOne({
      room: id,
      user: req.user.userId,
      status: "active",
    });

    if (room.visibility === "private" && !currentMembership) {
      return res.status(403).json({
        message: "You must be a member to view this room",
      });
    }

    const members = await RoomMember.find({
      room: id,
      status: "active",
    })
      .populate("user", creatorFields)
      .sort({ createdAt: 1 })
      .lean();

    res.json({
      members: members
        .filter((member) => member.user)
        .map((member) => ({
          _id: member._id,
          role: member.role,
          joinedAt: member.joinedAt,
          user: member.user,
        })),
    });
  } catch (error) {
    console.error("Get room members error:", error);

    res.status(500).json({
      message: "Failed to retrieve room members",
    });
  }
}


export async function leaveRoom(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid room ID" });
    }

    const membership = await RoomMember.findOne({
      room: id,
      user: req.user.userId,
      status: "active",
    });

    if (!membership) {
      return res.status(404).json({
        message: "You are not an active member of this room",
      });
    }

    if (membership.role === "owner") {
      return res.status(400).json({
        message: "The room owner cannot leave. Transfer ownership or delete the room.",
      });
    }

    await RoomMember.findByIdAndDelete(membership._id);

    await Room.updateOne(
      { _id: id },
      { $inc: { memberCount: -1 } }
    );

    req.app.get("io")?.to(`user:${req.user.userId}`).emit(
      "room-membership-removed",
      { roomId: String(id) }
    );

    res.json({
      message: "You left the room successfully",
    });
  } catch (error) {
    console.error("Leave room error:", error);

    res.status(500).json({
      message: "Failed to leave room",
    });
  }
}


export async function removeRoomMember(req, res) {
  try {
    const { id, memberId } = req.params;

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(memberId)
    ) {
      return res.status(400).json({
        message: "Invalid room or member ID",
      });
    }

    const manager = await RoomMember.findOne({
      room: id,
      user: req.user.userId,
      status: "active",
      role: { $in: ["owner", "admin"] },
    }).select("role");

    if (!manager) {
      return res.status(403).json({
        message: "Only room owners and admins can remove members",
      });
    }

    const target = await RoomMember.findOne({
      _id: memberId,
      room: id,
      status: "active",
    });

    if (!target) {
      return res.status(404).json({
        message: "Member not found",
      });
    }

    if (
      target.role === "owner" ||
      (manager.role === "admin" && target.role !== "member")
    ) {
      return res.status(403).json({
        message: "You cannot remove this member",
      });
    }

    await RoomMember.findByIdAndDelete(target._id);

    await Room.updateOne(
      { _id: id },
      { $inc: { memberCount: -1 } }
    );

    req.app.get("io")?.to(`user:${target.user}`).emit(
      "room-membership-removed",
      { roomId: String(id) }
    );

    res.json({
      message: "Member removed successfully",
    });
  } catch (error) {
    console.error("Remove room member error:", error);

    res.status(500).json({
      message: "Failed to remove member",
    });
  }
}

// DELETE ROOM
export async function deleteRoom(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid room ID",
      });
    }

    const room = await Room.findById(id).select("_id name");

    if (!room) {
      return res.status(404).json({
        message: "Room not found",
      });
    }

    // Only the active room owner can delete it.
    const isOwner = await RoomMember.exists({
      room: id,
      user: req.user.userId,
      role: "owner",
      status: "active",
    });

    if (!isOwner) {
      return res.status(403).json({
        message: "Only the room owner can delete this room",
      });
    }

    // Remove all data belonging to this room.
    await Promise.all([
      RoomPostComment.deleteMany({ room: id }),
      RoomPost.deleteMany({ room: id }),
      RoomMember.deleteMany({ room: id }),
    ]);

    await Room.deleteOne({ _id: id });

    res.json({
      message: "Room deleted successfully",
      roomId: id,
    });
  } catch (error) {
    console.error("Delete room error:", error);

    res.status(500).json({
      message: "Failed to delete room",
    });
  }
}
