import Message from "../models/Message.js";
import Conversation from "../models/Conversation.js";
import mongoose from "mongoose";

export async function getMessages(req, res) {
  try {
    const { conversationId } = req.params;

    if (!mongoose.isValidObjectId(conversationId)) {
      return res.status(400).json({
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user.userId,
    }).select("_id");

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const messages = await Message.find({
      conversation: conversationId,
    })
      .populate("sender", "name email")
      .populate({
        path: "replyTo",
        select: "text sender type image audio file deleted",
        populate: {
          path: "sender",
          select: "name",
        },
      })
      .sort({ createdAt: 1 });

    return res.json(messages);
  } catch (err) {
    console.error("Get messages error:", err);

    return res.status(500).json({
      message: "Failed to load messages",
    });
  }
}

export async function sendMessage(req, res) {
  try {
    const {
      conversationId,
      type = "text",
      text = "",
      image = null,
      audio = null,
      file = null,
      replyTo = null,
    } = req.body;

    const hasText = typeof text === "string" && text.trim().length > 0;
    const hasImage = Boolean(image);
    const hasAudio = Boolean(audio?.url);

    const fileData =
      typeof file === "string"
        ? { url: file, name: "Attached file", type: "" }
        : file?.url
          ? {
              url: file.url,
              name: file.name || file.originalName || "Attached file",
              type: file.type || file.mimeType || "",
              size: file.size || null,
            }
          : null;

    const hasFile = Boolean(fileData?.url);

    // Reject completely empty messages
    if (!hasText && !hasImage && !hasAudio && !hasFile) {
      return res.status(400).json({
        message: "Message cannot be empty",
      });
    }

    // Infer message type for attachment-only messages
    let messageType = type;

    if (!hasText) {
      if (hasAudio) messageType = "audio";
      else if (hasImage) messageType = "image";
      else if (hasFile) messageType = "file";
    }

    // Validate attachments
    if (messageType === "image" && !hasImage) {
      return res.status(400).json({
        message: "Image is required",
      });
    }

    if (messageType === "audio" && !hasAudio) {
      return res.status(400).json({
        message: "Audio is required",
      });
    }

    if (messageType === "file" && !hasFile) {
      return res.status(400).json({
        message: "File is required",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user.userId,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    // Save message
    const message = await Message.create({
      conversation: conversationId,
      sender: req.user.userId,
      type: messageType,
      text,
      image,
      audio,
      file,
      replyTo: replyTo || null,
    });

    await Conversation.findByIdAndUpdate(conversationId, {
      lastMessage: message._id,
    });

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name email")
      .populate({
        path: "replyTo",
        select: "text sender type image audio file deleted",
        populate: {
          path: "sender",
          select: "name",
        },
      });

    const io = req.app.get("io");

    conversation.participants.forEach((userId) => {
      io.to(`user:${userId}`).emit("receive-message", populatedMessage);
      io.to(`user:${userId}`).emit("conversation-updated", populatedMessage);
    });

    res.status(201).json(populatedMessage);
  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
  // Validate the original message being replied to.
  let replyMessageId = null;

  if (replyTo) {
    const originalMessage = await Message.findOne({
      _id: replyTo,
      conversation: conversationId,
    });

    if (!originalMessage) {
      return res.status(400).json({
        message: "Original message not found in this conversation",
      });
    }

    replyMessageId = originalMessage._id;
  }
}
export async function deleteMessage(req, res) {
  try {
    const { id } = req.params;

    const message = await Message.findById(id);

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    if (String(message.sender) !== String(req.user.userId)) {
      return res.status(403).json({
        message: "Not authorized",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: req.user.userId,
    });
    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const wasLastMessage =
      String(conversation.lastMessage) === String(message._id);

    // Preserve information needed by the frontend before deletion.
    const deletedMessage = {
      _id: message._id,
      conversation: message.conversation,
      sender: message.sender,
      seenBy: message.seenBy || [],
      wasLastMessage,
    };

    await Message.findByIdAndDelete(id);

    let latestMessage = null;

    if (wasLastMessage) {
      latestMessage = await Message.findOne({
        conversation: conversation._id,
      })
        .sort({ createdAt: -1 })
        .populate("sender", "name email");

      await Conversation.updateOne(
        { _id: conversation._id },
        {
          $set: {
            lastMessage: latestMessage?._id || null,
          },
        },
      );
    }

    const payload = {
      ...deletedMessage,
      lastMessage: wasLastMessage ? latestMessage : undefined,
    };

    const io = req.app.get("io");

    conversation.participants.forEach((userId) => {
      io.to(`user:${userId}`).emit("message-deleted", payload);
    });

    res.json({
      success: true,
      _id: message._id,
    });
  } catch (err) {
    console.error("Delete message error:", err);

    res.status(500).json({
      message: err.message,
    });
  }
}
export async function reactToMessage(req, res) {
  try {
    const { id } = req.params;
    const { emoji } = req.body;
    const userId = req.user.userId;

    if (typeof emoji !== "string" || !emoji.trim()) {
      return res.status(400).json({
        message: "A valid emoji is required",
      });
    }

    const message = await Message.findById(id);

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findById(message.conversation);

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    // Only conversation participants can react.
    const isParticipant = conversation.participants.some(
      (participant) => participant.toString() === userId,
    );

    if (!isParticipant) {
      return res.status(403).json({
        message: "Not authorized",
      });
    }

    // Find this user's existing reaction.
    const existingIndex = message.reactions.findIndex(
      (reaction) => reaction.user.toString() === userId,
    );

    if (existingIndex !== -1) {
      const existingReaction = message.reactions[existingIndex];

      if (existingReaction.emoji === emoji) {
        // Clicking the same emoji removes the reaction.
        message.reactions.splice(existingIndex, 1);
      } else {
        // Clicking another emoji changes the reaction.
        existingReaction.emoji = emoji;
      }
    } else {
      // Add a new reaction.
      message.reactions.push({
        user: userId,
        emoji,
      });
    }

    await message.save();

    const payload = {
      messageId: message._id.toString(),
      conversationId: message.conversation.toString(),
      reactions: message.reactions,
    };

    // Synchronize reactions with everyone in the conversation.
    const io = req.app.get("io");

    conversation.participants.forEach((participant) => {
      io.to(`user:${participant.toString()}`).emit(
        "message-reaction-updated",
        payload,
      );
    });

    res.json(payload);
  } catch (err) {
    console.error("React to message error:", err);

    res.status(500).json({
      message: err.message,
    });
  }
}
export async function updateMessage(req, res) {
  try {
    const { id } = req.params;
    const { text } = req.body;

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        message: "Message text cannot be empty",
      });
    }

    const message = await Message.findById(id);

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: req.user.userId,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    // Only the original sender can edit the message.
    if (message.sender.toString() !== req.user.userId) {
      return res.status(403).json({
        message: "Not authorized to edit this message",
      });
    }

    if (message.deleted) {
      return res.status(400).json({
        message: "Cannot edit a deleted message",
      });
    }

    message.text = text.trim();
    message.edited = true;

    await message.save();

    // Return the updated message with its references populated.
    const updatedMessage = await Message.findById(id)
      .populate("sender", "name email")
      .populate({
        path: "replyTo",
        select: "text sender type image audio file deleted",
        populate: {
          path: "sender",
          select: "name",
        },
      });

    const io = req.app.get("io");

    if (io && conversation) {
      conversation.participants.forEach((userId) => {
        io.to(`user:${userId}`).emit("message-edited", updatedMessage);
      });
    }

    res.json(updatedMessage);
  } catch (err) {
    console.error("Update message error:", err);

    res.status(500).json({
      message: err.message,
    });
  }
}
export async function markMessagesSeen(req, res) {
  try {
    const { conversationId } = req.params;
    const userId = req.user.userId;

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    // Only participants can mark messages as seen.
    const isParticipant = conversation.participants.some(
      (participant) => participant.toString() === userId,
    );

    if (!isParticipant) {
      return res.status(403).json({
        message: "Not authorized",
      });
    }

    // Find incoming messages that this user has not seen yet.
    const unseenMessages = await Message.find({
      conversation: conversationId,
      sender: { $ne: userId },
      seenBy: { $ne: userId },
    }).select("_id");

    const messageIds = unseenMessages.map((message) => message._id);

    if (messageIds.length > 0) {
      await Message.updateMany(
        { _id: { $in: messageIds } },
        { $addToSet: { seenBy: userId } },
      );

      const io = req.app.get("io");

      const payload = {
        conversationId,
        messageIds: messageIds.map((id) => id.toString()),
        userId,
      };

      // Notify the other participants so their message status updates.
      conversation.participants.forEach((participant) => {
        if (participant.toString() !== userId) {
          io.to(`user:${participant.toString()}`).emit(
            "messages-seen",
            payload,
          );
        }
      });
    }

    res.json({
      success: true,
      conversationId,
      messageIds: messageIds.map((id) => id.toString()),
      userId,
    });
  } catch (err) {
    console.error("Mark messages seen error:", err);

    res.status(500).json({
      message: err.message,
    });
  }
}
