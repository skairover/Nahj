import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";

export async function createConversation(req, res) {
  try {
    const { recipientId } = req.body;
    const currentUser = req.user.userId;

    if (!recipientId) {
      return res.status(400).json({
        message: "Recipient ID is required",
      });
    }

    let conversation = await Conversation.findOne({
      participants: {
        $all: [currentUser, recipientId],
      },
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [currentUser, recipientId],
      });
    }

    res.status(200).json(conversation);

  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
}
export async function getConversations(req, res) {
  try {
    const userId = req.user.userId;

    const conversations = await Conversation.find({
      participants: userId,
    })
      .populate("participants", "name email username avatar color isOnline lastSeen")
      .populate({
        path: "lastMessage",
        select: "text type image audio file sender createdAt deleted",
        populate: {
          path: "sender",
          select: "name",
        },
      })
      .sort({ updatedAt: -1 });

    const results = await Promise.all(
      conversations.map(async (conversation) => {
        const unreadCount = await Message.countDocuments({
          conversation: conversation._id,
          sender: { $ne: userId },
          seenBy: { $ne: userId },
        });

        return {
          ...conversation.toObject(),
          unreadCount,
        };
      }),
    );

    res.json(results);
  } catch (err) {
    console.error("Load conversations error:", err);

    res.status(500).json({
      message: err.message,
    });
  }
}