import jwt from "jsonwebtoken";
import User from "./models/User.js";
import Conversation from "./models/Conversation.js";
import mongoose from "mongoose";

// userId -> Set of connected socket IDs
const userSockets = new Map();

// Serialize presence updates for each user to avoid conflicting DB writes.
const presenceQueues = new Map();

function queuePresenceUpdate(io, userId) {
  const previous = presenceQueues.get(userId) || Promise.resolve();

  const update = previous
    .catch(() => {})
    .then(async () => {
      const isOnline = (userSockets.get(userId)?.size || 0) > 0;

      const user = await User.findById(userId).select("isOnline lastSeen");

      if (!user || user.isOnline === isOnline) return;

      const lastSeen = isOnline ? user.lastSeen : new Date();

      await User.updateOne(
        { _id: userId },
        {
          $set: {
            isOnline,
            lastSeen,
          },
        },
      );

      // Find everyone who shares a conversation with this user.
      const conversations = await Conversation.find({
        participants: userId,
      })
        .select("participants")
        .lean();

      const recipients = new Set([userId]);

      conversations.forEach((conversation) => {
        conversation.participants.forEach((participantId) => {
          const id = String(participantId);

          if (id !== userId) {
            recipients.add(id);
          }
        });
      });

      const payload = {
        userId,
        isOnline,
        lastSeen,
      };

      // Notify all connected devices of each relevant user.
      recipients.forEach((recipientId) => {
        io.to(`user:${recipientId}`).emit("user-presence-updated", payload);
      });
    });

  presenceQueues.set(userId, update);

  update
    .catch((err) => {
      console.error("Presence update error:", err);
    })
    .finally(() => {
      if (presenceQueues.get(userId) === update) {
        presenceQueues.delete(userId);
      }
    });
}
const activeCalls = new Map();
const activeCallByUser = new Map();

function removeActiveCall(call) {
  activeCalls.delete(call.callId);

  if (activeCallByUser.get(call.callerId) === call.callId) {
    activeCallByUser.delete(call.callerId);
  }

  if (activeCallByUser.get(call.calleeId) === call.callId) {
    activeCallByUser.delete(call.calleeId);
  }
}

export default function socketHandler(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error("Unauthorized"));
      }

      const user = jwt.verify(token, process.env.JWT_SECRET);

      socket.user = user;

      next();
    } catch (err) {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const userId = String(socket.user.userId);

    // Personal notification room.
    socket.join(`user:${userId}`);

    // Register this connection.
    let connections = userSockets.get(userId);

    if (!connections) {
      connections = new Set();
      userSockets.set(userId, connections);
    }

    const wasOffline = connections.size === 0;

    connections.add(socket.id);

    // Only update presence when the first connection opens.
    if (wasOffline) {
      queuePresenceUpdate(io, userId);
    }
socket.data.activeConversationId = null;

socket.on("join-conversation", async (conversationId, ack = () => {}) => {
  const id = String(conversationId || "");

  if (!mongoose.isValidObjectId(id)) {
    return ack({ ok: false, message: "Invalid conversation ID" });
  }

  try {
    const conversation = await Conversation.exists({
      _id: id,
      participants: userId,
    });

    if (!conversation) {
      return ack({ ok: false, message: "Not authorized" });
    }

    // Leave the previously active conversation room.
    const previousId = socket.data.activeConversationId;

    if (previousId && previousId !== id) {
      socket.leave(previousId);
    }

    socket.join(id);
    socket.data.activeConversationId = id;

    ack({ ok: true });
  } catch (error) {
    console.error("Join conversation error:", error);
    ack({ ok: false, message: "Could not join conversation" });
  }
});

socket.on("typing", ({ conversationId } = {}) => {
  const id = String(conversationId || "");

  if (!id || id !== socket.data.activeConversationId) return;

  socket.to(id).emit("user-typing", {
    conversationId: id,
    userId,
  });
});

socket.on("stop-typing", ({ conversationId } = {}) => {
  const id = String(conversationId || "");

  if (!id || id !== socket.data.activeConversationId) return;

  socket.to(id).emit("user-stopped-typing", {
    conversationId: id,
    userId,
  });
});

    socket.on("join-voice-room", ({ roomId }) => {
      console.log(`User ${userId} joined voice room ${roomId}`);
    });

    socket.on("disconnect", () => {
      const connections = userSockets.get(userId);

      if (!connections) return;

      connections.delete(socket.id);

      // Only go offline when the last connection closes.
      if (connections.size === 0) {
        userSockets.delete(userId);
        queuePresenceUpdate(io, userId);
      }
      // End calls belonging to this particular socket connection.
      for (const activeCall of activeCalls.values()) {
        if (activeCall.callerSocketId === socket.id) {
          const target = activeCall.calleeSocketId
            ? io.to(activeCall.calleeSocketId)
            : io.to(`user:${activeCall.calleeId}`);

          target.emit("call:ended", {
            callId: activeCall.callId,
            reason: "disconnected",
          });

          removeActiveCall(activeCall);
          break;
        }

        if (activeCall.calleeSocketId === socket.id) {
          io.to(activeCall.callerSocketId).emit("call:ended", {
            callId: activeCall.callId,
            reason: "disconnected",
          });

          removeActiveCall(activeCall);
          break;
        }
      }
    });
    // Start a call.
    socket.on("call:offer", async (data = {}, ack = () => {}) => {
      try {
        const { callId, conversationId, toUserId, type, offer } = data;

        const callerId = String(socket.user.userId);
        const calleeId = String(toUserId || "");

        if (
          !callId ||
          !conversationId ||
          !calleeId ||
          callerId === calleeId ||
          !["audio", "video"].includes(type) ||
          !offer
        ) {
          return ack({
            ok: false,
            message: "Invalid call request.",
          });
        }

        if (activeCallByUser.has(callerId) || activeCallByUser.has(calleeId)) {
          return ack({
            ok: false,
            message: "One of the users is already in a call.",
          });
        }

        const conversation = await Conversation.findById(conversationId)
          .select("participants")
          .lean();

        if (!conversation) {
          return ack({
            ok: false,
            message: "Conversation not found.",
          });
        }

        const participants = conversation.participants.map(String);

        if (
          participants.length !== 2 ||
          !participants.includes(callerId) ||
          !participants.includes(calleeId)
        ) {
          return ack({
            ok: false,
            message: "You are not authorized to call this user.",
          });
        }

        const recipientRoom = io.sockets.adapter.rooms.get(`user:${calleeId}`);

        if (!recipientRoom || recipientRoom.size === 0) {
          return ack({
            ok: false,
            message: "This user is currently unavailable.",
          });
        }

        const caller = await User.findById(callerId)
          .select("name color avatar")
          .lean();

        if (!caller) {
          return ack({
            ok: false,
            message: "Caller not found.",
          });
        }

        const activeCall = {
          callId,
          conversationId: String(conversationId),
          callerId,
          calleeId,
          callerSocketId: socket.id,
          calleeSocketId: null,
          type,
        };

        activeCalls.set(callId, activeCall);
        activeCallByUser.set(callerId, callId);
        activeCallByUser.set(calleeId, callId);

        io.to(`user:${calleeId}`).emit("call:incoming", {
          callId,
          conversationId: String(conversationId),
          type,
          offer,
          caller,
        });

        ack({ ok: true });
      } catch (error) {
        console.error("Call offer error:", error);

        ack({
          ok: false,
          message: "Could not start the call.",
        });
      }
    });

    // Recipient accepts the call.
    socket.on("call:answer", ({ callId, answer } = {}, ack = () => {}) => {
      const activeCall = activeCalls.get(String(callId));
      const userId = String(socket.user.userId);

      if (!activeCall || activeCall.calleeId !== userId || !answer) {
        return ack({
          ok: false,
          message: "Call is no longer available.",
        });
      }

      if (
        activeCall.calleeSocketId &&
        activeCall.calleeSocketId !== socket.id
      ) {
        return ack({
          ok: false,
          message: "This call was already answered on another device.",
        });
      }

      activeCall.calleeSocketId = socket.id;

      io.to(activeCall.callerSocketId).emit("call:answered", {
        callId,
        answer,
      });

      // Close the incoming-call screen on the recipient's other tabs.
      socket.to(`user:${userId}`).emit("call:accepted-elsewhere", {
        callId,
      });

      ack({ ok: true });
    });

    // Recipient declines.
    socket.on("call:decline", ({ callId } = {}) => {
      const activeCall = activeCalls.get(String(callId));
      const userId = String(socket.user.userId);

      if (!activeCall || activeCall.calleeId !== userId) return;

      io.to(activeCall.callerSocketId).emit("call:declined", {
        callId,
      });

      socket.to(`user:${userId}`).emit("call:cancelled", {
        callId,
      });

      removeActiveCall(activeCall);
    });

    // Caller cancels an unanswered call.
    socket.on("call:cancel", ({ callId } = {}) => {
      const activeCall = activeCalls.get(String(callId));
      const userId = String(socket.user.userId);

      if (!activeCall || activeCall.callerId !== userId) return;

      io.to(`user:${activeCall.calleeId}`).emit("call:cancelled", {
        callId,
      });

      removeActiveCall(activeCall);
    });

    // Exchange WebRTC ICE candidates.
    socket.on("call:ice-candidate", ({ callId, candidate } = {}) => {
      const activeCall = activeCalls.get(String(callId));
      const userId = String(socket.user.userId);

      if (!activeCall || !candidate) return;

      if (activeCall.callerSocketId === socket.id) {
        const target = activeCall.calleeSocketId
          ? io.to(activeCall.calleeSocketId)
          : io.to(`user:${activeCall.calleeId}`);
          console.log("[CALL SERVER] Forwarding ICE candidate.");

        target.emit("call:ice-candidate", {
          callId,
          candidate,
        });

        return;
      }

      if (
        userId === activeCall.calleeId &&
        (!activeCall.calleeSocketId || activeCall.calleeSocketId === socket.id)
      ) {
        // The callee may send ICE candidates just before the answer event.
        activeCall.calleeSocketId = socket.id;

        io.to(activeCall.callerSocketId).emit("call:ice-candidate", {
          callId,
          candidate,
        });
      }
    });

    // End an accepted call.
    socket.on("call:end", ({ callId } = {}) => {
      const activeCall = activeCalls.get(String(callId));

      if (!activeCall) return;

      const userId = String(socket.user.userId);

      if (
        activeCall.callerId === userId &&
        activeCall.callerSocketId === socket.id
      ) {
        const target = activeCall.calleeSocketId
          ? io.to(activeCall.calleeSocketId)
          : io.to(`user:${activeCall.calleeId}`);

        target.emit("call:ended", { callId });
      } else if (
        activeCall.calleeId === userId &&
        activeCall.calleeSocketId === socket.id
      ) {
        io.to(activeCall.callerSocketId).emit("call:ended", {
          callId,
        });
      } else {
        return;
      }

      removeActiveCall(activeCall);
    });
  });
}
