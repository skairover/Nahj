import express from "express";
import {
  getNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from "../controllers/notificationController.js";

import auth from "../middleware/auth.js";

const router = express.Router();

router.get("/", auth, getNotifications);
router.get("/unread-count", auth, getUnreadCount);

router.patch("/read-all", auth, markAllNotificationsAsRead);
router.patch("/:id/read", auth, markNotificationAsRead);

router.delete("/:id", auth, deleteNotification);

export default router;