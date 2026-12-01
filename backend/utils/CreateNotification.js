
import Notification from "../models/Notification.js";

const createNotification = async ({
  io,
  recipient,
  sender,
  type,
  entityType,
  entityId,
  message,
  link,
}) => {
  try {
    if (!recipient || !entityId) return null;

    if (sender && recipient.toString() === sender.toString()) {
      return null;
    }

    const notification = await Notification.create({
      recipient,
      sender: sender || null,
      type,
      entityType,
      entityId,
      message,
      link,
    });

    await notification.populate("sender", "name username avatar");

    // Send the notification to all connected devices of the recipient.
    if (io) {
      io.to(`user:${recipient}`).emit("new-notification", notification);
    }

    return notification;
  } catch (error) {
    console.error("Create notification error:", error);
    return null;
  }
};

export default createNotification;
