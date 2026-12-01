import Avatar from "./Avatar";
import { useNavigate } from "react-router-dom";

function getId(value) {
  return String(value?._id || value || "");
}

function getLastMessagePreview(message, currentUserId) {
  if (!message) return "No messages yet";

  if (message.deleted) return "This message was deleted";

  let preview = message.text?.trim() || message.content?.trim();

  if (!preview) {
    switch (message.type) {
      case "image":
        preview = "Photo";
        break;

      case "audio":
        preview = "Voice message";
        break;

      case "file":
        preview = "Attachment";
        break;

      default:
        preview = message.image
          ? "Photo"
          : message.audio?.url
            ? "Voice message"
            : message.file?.name || "Attachment";
    }
  }

  const senderId = getId(message.sender);

  if (senderId && senderId === String(currentUserId)) {
    preview = `You: ${preview}`;
  }

  return preview;
}

export default function ConversationItem({
  conv,
  active,
  onClick,
  theme,
  currentUserId,
}) {
  const navigate = useNavigate();

  const otherUser = conv.participants?.find(
    (participant) => getId(participant) !== String(currentUserId),
  );

  const lastMessage = conv.lastMessage;

  const messageDate = lastMessage?.createdAt
    ? new Date(lastMessage.createdAt)
    : null;

  const lastMessageTime =
    messageDate && !Number.isNaN(messageDate.getTime())
      ? messageDate.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

  const unreadCount = Math.max(
    0,
    Number(conv.unreadCount ?? conv.unread ?? 0) || 0,
  );

  const preview = getLastMessagePreview(lastMessage, currentUserId);

  return (
    <div
      className={`flex w-full items-center gap-3 rounded-md px-3.5 py-2.5 transition-colors ${
        active ? "bg-raised" : "bg-transparent hover:bg-surface"
      }`}
    >
      {/* Profile navigation */}
      <button
        type="button"
        onClick={() => {
          if (otherUser?._id) {
            navigate(`/profile/${otherUser._id}`);
          }
        }}
        aria-label={`View ${otherUser?.name || "user"} profile`}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
<Avatar
  name={otherUser?.name || "Unknown"}
  avatar={otherUser?.avatar}
  color={otherUser?.color || "#2563EB"}
  online={otherUser?.isOnline}
  theme={theme}
  size={44}
/>

        <span className="truncate text-sm font-medium text-ink">
          {otherUser?.name || "Unknown"}
        </span>
      </button>

      {/* Conversation navigation */}
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? "true" : undefined}
        className="flex min-w-0 flex-[1.3] flex-col items-end gap-1 text-right"
      >
        <span className="shrink-0 text-xs text-ink-3">
          {lastMessageTime}
        </span>

        <div className="flex w-full items-center justify-end gap-2">
          <span
            className={`max-w-full truncate text-sm ${
              unreadCount > 0
                ? "font-medium text-ink"
                : "font-normal text-ink-2"
            }`}
          >
            {preview}
          </span>

          {unreadCount > 0 && (
            <span className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-semibold text-brand-ink">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </div>
      </button>
    </div>
  );
}