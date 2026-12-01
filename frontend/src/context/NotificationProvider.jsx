import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../api/api";
import { getSocket } from "../components/chat/services/socket.js";
import { NotificationContext } from "./NotificationContext";

export default function NotificationProvider({ children }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      setUnreadCount(0);
      return;
    }

    let active = true;

    const fetchUnreadCount = async () => {
      try {
        const { data } = await api.get("/api/notifications/unread-count");

        if (active) {
          setUnreadCount(data.unreadCount || 0);
        }
      } catch (error) {
        console.error("Failed to fetch unread notifications:", error);
      }
    };

    const socket = getSocket();

    const handleNewNotification = () => {
      fetchUnreadCount();
    };

    fetchUnreadCount();
    socket.on("new-notification", handleNewNotification);

    return () => {
      active = false;
      socket.off("new-notification", handleNewNotification);
    };
  }, [location.pathname]);

  return (
    <NotificationContext.Provider value={{ unreadCount, setUnreadCount }}>
      {children}
    </NotificationContext.Provider>
  );
}
