import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Bell,
  CheckCheck,
  Trash2,
  LoaderCircle,
  MessageCircle,
  ThumbsUp,
  MessageSquare,
  UserPlus,
  UserCheck,
} from "lucide-react";

import api from "../api/api";
import Avatar from "../components/chat/components/Avatar.jsx";
import PageContainer from "../components/layout/PageContainer";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { SkeletonRows } from "../components/ui/Loading";
import { useNotifications } from "../context/NotificationContext";
import { getSocket } from "../components/chat/services/socket.js";

function getNotificationIcon(type) {
  switch (type) {
    case "question_answer":
      return <MessageSquare size={18} />;
    case "question_like":
    case "answer_like":
      return <ThumbsUp size={18} />;
    case "answer_comment":
      return <MessageCircle size={18} />;
    case "follow_request":
      return <UserPlus size={18} />;

    case "follow_accepted":
      return <UserCheck size={18} />;
    default:
      return <Bell size={18} />;
  }
}

function formatDate(date) {
  const now = new Date();
  const created = new Date(date);

  if (Number.isNaN(created.getTime())) return "";

  const diff = Math.floor((now - created) / 1000);

  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;

  return created.toLocaleDateString();
}

export default function Notifications() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);

  const { unreadCount, setUnreadCount } = useNotifications();
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  useEffect(() => {
    const socket = getSocket();

    const handleNewNotification = (notification) => {
      setNotifications((prev) => {
        if (prev.some((item) => item._id === notification._id)) {
          return prev;
        }

        return [notification, ...prev].slice(0, 50);
      });
    };

    socket.on("new-notification", handleNewNotification);

    return () => {
      socket.off("new-notification", handleNewNotification);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const fetchNotifications = async () => {
      try {
        const { data } = await api.get("/api/notifications");

        if (cancelled) return;

        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      } catch (error) {
        if (!cancelled) {
          toast.error(
            error.response?.data?.message || "Failed to load notifications",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchNotifications();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleNotificationClick = async (notification) => {
    try {
      if (!notification.isRead) {
        await api.patch(`/api/notifications/${notification._id}/read`);

        setNotifications((current) =>
          current.map((item) =>
            item._id === notification._id ? { ...item, isRead: true } : item,
          ),
        );

        setUnreadCount((count) => Math.max(0, count - 1));
      }

      if (notification.link) {
        navigate(notification.link);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to open notification",
      );
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0 || markingAll) return;

    try {
      setMarkingAll(true);

      await api.patch("/api/notifications/read-all");

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          isRead: true,
        })),
      );

      setUnreadCount(0);
      toast.success("All notifications marked as read");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to update notifications",
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDelete = async (e, notificationId) => {
    e.stopPropagation();

    try {
      setDeletingId(notificationId);

      await api.delete(`/api/notifications/${notificationId}`);

      const deleted = notifications.find((item) => item._id === notificationId);

      setNotifications((current) =>
        current.filter((item) => item._id !== notificationId),
      );

      if (deleted && !deleted.isRead) {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to delete notification",
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Notifications"
        description={
          unreadCount > 0
            ? `${unreadCount} unread`
            : "You're all caught up."
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={handleMarkAllAsRead}
            disabled={unreadCount === 0}
            loading={markingAll}
          >
            {!markingAll && <CheckCheck size={16} aria-hidden="true" />}
            Mark all as read
          </Button>
        }
      />

      {loading ? (
        <SkeletonRows count={6} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="When someone answers your question, likes your post or sends a follow request, it will show up here."
        />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {notifications.map((notification) => (
            <li
              key={notification._id}
              className={`group relative flex items-stretch ${
                !notification.isRead ? "bg-brand/5" : ""
              }`}
            >
              <button
                type="button"
                onClick={() => handleNotificationClick(notification)}
                className="flex min-w-0 flex-1 items-start gap-3 px-3 py-4 text-left transition-colors hover:bg-surface sm:px-4"
              >
                <span className="relative shrink-0">
                  <Avatar
                    avatar={notification.sender?.avatar}
                    name={notification.sender?.name || "User"}
                    size={40}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full border-2 border-canvas bg-raised text-brand-strong [&_svg]:h-3 [&_svg]:w-3"
                  >
                    {getNotificationIcon(notification.type)}
                  </span>
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-6 text-ink-2">
                    <span className="font-medium text-ink">
                      {notification.sender?.name || "Someone"}
                    </span>{" "}
                    {notification.message}
                  </span>
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-3">
                    {formatDate(notification.createdAt)}
                    {!notification.isRead && (
                      <span className="inline-flex items-center gap-1.5 font-medium text-brand-strong">
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand" />
                        New
                      </span>
                    )}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={(e) => handleDelete(e, notification._id)}
                disabled={deletingId === notification._id}
                aria-label="Delete notification"
                title="Delete notification"
                className="mr-1 grid h-11 w-11 shrink-0 cursor-pointer place-items-center self-center rounded-md text-ink-3 transition-colors hover:bg-danger/10 hover:text-danger focus-visible:opacity-100 disabled:opacity-40 sm:opacity-0 sm:group-hover:opacity-100"
              >
                {deletingId === notification._id ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <Trash2 size={16} />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
