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
    try {
      const { data } = await api.get("/api/notifications/unread-count");
      setUnreadCount(Number(data.unreadCount) || 0);
    } catch (error) {
      console.error("Notification count error:", error);
    }
  }, []);

  const refreshUnreadMessages = useCallback(async () => {
    try {
      const { data } = await api.get("/api/conversations");

      const total = (Array.isArray(data) ? data : []).reduce(
        (sum, conversation) =>
          sum + (Number(conversation.unreadCount) || 0),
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
      console.error(error);
      refreshUnreadCount();
    }
  }, [refreshUnreadCount]);

  const markAllMessagesRead = useCallback(async () => {
    setUnreadMessagesCount(0);

    try {
      const { data } = await api.get("/api/conversations");

      const unreadConversations = data.filter(
        (conversation) => Number(conversation.unreadCount) > 0,
      );

      await Promise.all(
        unreadConversations.map((conversation) =>
          api.patch(
            `/api/messages/conversation/${conversation._id}/seen`,
          ),
        ),
      );

      await refreshUnreadMessages();
    } catch (error) {
      console.error("Mark messages read error:", error);
      await refreshUnreadMessages();
    }
  }, [refreshUnreadMessages]);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      setUnreadCount(0);
      setUnreadMessagesCount(0);
      return;
    }

    refreshUnreadCount();
    refreshUnreadMessages();
  }, [location.pathname, refreshUnreadCount, refreshUnreadMessages]);

  useEffect(() => {
    const socket = getSocket();
    let refreshTimer;

    const scheduleRefresh = () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(refreshUnreadMessages, 100);
    };

    const handleIncomingMessage = (message) => {
      const conversationId =
        typeof message.conversation === "string"
          ? message.conversation
          : message.conversation?._id;

      const activeConversationId =
        location.pathname.match(/^\/chat\/([^/]+)/)?.[1];

      if (conversationId && conversationId === activeConversationId) {
        return;
      }

      scheduleRefresh();
    };

    socket.on("connect", scheduleRefresh);
    socket.on("receive-message", handleIncomingMessage);
    socket.on("conversation-updated", handleIncomingMessage);
    socket.on("messages-seen", scheduleRefresh);
    socket.on("message-deleted", scheduleRefresh);

    if (socket.connected) scheduleRefresh();

    return () => {
      clearTimeout(refreshTimer);
      socket.off("connect", scheduleRefresh);
      socket.off("receive-message", handleIncomingMessage);
      socket.off("conversation-updated", handleIncomingMessage);
      socket.off("messages-seen", scheduleRefresh);
      socket.off("message-deleted", scheduleRefresh);
    };
  }, [location.pathname, refreshUnreadMessages]);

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