import { useEffect, useState, useCallback } from "react";
import { useLocation } from "react-router-dom";
import api from "../api/api";
import { getSocket } from "../components/chat/services/socket.js";
import { NotificationContext } from "./NotificationContext";

export default function NotificationProvider({ children }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const location = useLocation();

  const refreshUnreadCount = useCallback(async () => {
    if (!localStorage.getItem("token")) {
      setUnreadCount(0);
      return;
    }

    try {
      const { data } = await api.get("/api/notifications/unread-count");
      setUnreadCount(Number(data.unreadCount) || 0);
    } catch (error) {
      console.error("Notification count error:", error);
    }
  }, []);

  const refreshUnreadMessages = useCallback(async () => {
    if (!localStorage.getItem("token")) {
      setUnreadMessagesCount(0);
      return;
    }

    try {
      const { data } = await api.get("/api/conversations");
      const conversations = Array.isArray(data) ? data : [];

      const total = conversations.reduce(
        (sum, conversation) =>
          sum +
          Math.max(
            0,
            Number(conversation.unreadCount ?? conversation.unread ?? 0) || 0,
          ),
        0,
      );

      setUnreadMessagesCount(total);
    } catch (error) {
      console.error("Message count error:", error);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setUnreadCount(0);

    try {
      await api.patch("/api/notifications/read-all");
    } catch (error) {
      console.error("Mark notifications as read error:", error);
      await refreshUnreadCount();
    }
  }, [refreshUnreadCount]);

  const markAllMessagesRead = useCallback(async () => {
    setUnreadMessagesCount(0);

    try {
      const { data } = await api.get("/api/conversations");
      const conversations = Array.isArray(data) ? data : [];

      const unreadConversations = conversations.filter(
        (conversation) =>
          Number(conversation.unreadCount ?? conversation.unread ?? 0) > 0,
      );

      await Promise.all(
        unreadConversations.map((conversation) =>
          api.patch(`/api/messages/conversation/${conversation._id}/seen`),
        ),
      );
    } catch (error) {
      console.error("Mark messages as read error:", error);
    } finally {
      await refreshUnreadMessages();
    }
  }, [refreshUnreadMessages]);

  useEffect(() => {
    refreshUnreadCount();
    refreshUnreadMessages();
  }, [location.pathname, refreshUnreadCount, refreshUnreadMessages]);

  useEffect(() => {
    const socket = getSocket();

    const handleNotification = () => refreshUnreadCount();
    const handleMessages = () => refreshUnreadMessages();

    socket.on("new-notification", handleNotification);
    socket.on("conversation-updated", handleMessages);
    socket.on("messages-seen", handleMessages);
    socket.on("message-deleted", handleMessages);

    return () => {
      socket.off("new-notification", handleNotification);
      socket.off("conversation-updated", handleMessages);
      socket.off("messages-seen", handleMessages);
      socket.off("message-deleted", handleMessages);
    };
  }, [refreshUnreadCount, refreshUnreadMessages]);

  return (
    <NotificationContext.Provider
      value={{
        unreadCount,
        setUnreadCount,
        unreadMessagesCount,
        markAllNotificationsRead,
        markAllMessagesRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}
