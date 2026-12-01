
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Phone,
  Video,
  Paintbrush,
  MoreVertical,
  ChevronDown,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import Avatar from "./Avatar";

function formatLastSeen(value) {
  if (!value) return "Offline";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Offline";

  const difference = Math.max(0, Date.now() - date.getTime());

  const minutes = Math.floor(difference / 60000);
  const hours = Math.floor(difference / 3600000);

  if (minutes < 1) return "Last seen just now";

  if (minutes < 60) {
    return `Last seen ${minutes}m ago`;
  }

  if (hours < 24) {
    return `Last seen ${hours}h ago`;
  }

  return `Last seen ${date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
  })}`;
}

export default function ChatHeader({
  theme,
  selectedConv,
  typing,
  setMobileView,
  currentUserId,
  onStartCall,
  onOpenWallpaper,
}) {
  const navigate = useNavigate();

  const [activeMenu, setActiveMenu] = useState(null);
  const actionsRef = useRef(null);

  const otherUser = selectedConv?.participants?.find(
    (p) => String(p._id) !== String(currentUserId),
  );

  // Close menus when clicking outside or pressing Escape.
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (!actionsRef.current?.contains(event.target)) {
        setActiveMenu(null);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setActiveMenu(null);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const startCall = (type) => {
    if (!otherUser?._id) return;

    setActiveMenu(null);
    onStartCall?.(type, otherUser);
  };

  const openWallpaper = () => {
    setActiveMenu(null);
    onOpenWallpaper?.();
  };

  return (
    <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface px-5 py-3">
      {/* User information */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={() => {
            setMobileView("list");
            navigate("/chats");
          }}
          className="md-hide flex h-8 w-8 items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface hover:text-ink"
          aria-label="Back to conversations"
          style={{ display: "none" }}
          data-mobile-back
        >
          <ArrowLeft size={16} />
        </button>

        <Avatar
          name={otherUser?.name}
          avatar={otherUser?.avatar}
          color={otherUser?.color || "#2563EB"}
          online={otherUser?.isOnline}
          theme={theme}
          size={42}
        />

        <div className="flex min-w-0 flex-col justify-center">
          <span className="truncate text-sm font-semibold leading-5 text-ink">
            {otherUser?.name || "Unknown user"}
          </span>

          <span
            className={`text-xs leading-4 ${
              typing
                ? "text-brand"
                : otherUser?.isOnline
                  ? "text-brand"
                  : "text-ink-3"
            }`}
          >
            {typing
              ? "Writing a message..."
              : otherUser?.isOnline
                ? "Online"
                : formatLastSeen(otherUser?.lastSeen)}
          </span>
        </div>
      </div>

      {/* Header actions */}
      <div ref={actionsRef} className="flex shrink-0 items-center gap-1">

        {/* Unified call button */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setActiveMenu((prev) =>
                prev === "call" ? null : "call",
              )
            }
            disabled={!otherUser?._id}
            aria-label="Call options"
            aria-haspopup="menu"
            aria-expanded={activeMenu === "call"}
            className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-ink-2 transition-colors hover:bg-raised hover:text-ink disabled:opacity-40"
          >
            <Phone size={16} />
            <ChevronDown
              size={13}
              className={`transition-transform ${
                activeMenu === "call" ? "rotate-180" : ""
              }`}
            />
          </button>

          {activeMenu === "call" && (
            <div
              role="menu"
              className="absolute right-0 top-[calc(100%+10px)] z-50 w-44 overflow-hidden rounded-md border border-line-strong bg-raised p-1.5 shadow-overlay"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => startCall("audio")}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-ink transition-colors hover:bg-raised"
              >
                <Phone size={16} className="text-brand" />
                Voice call
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => startCall("video")}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-ink transition-colors hover:bg-raised"
              >
                <Video size={17} className="text-brand" />
                Video call
              </button>
            </div>
          )}
        </div>

        {/* More options */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setActiveMenu((prev) =>
                prev === "options" ? null : "options",
              )
            }
            aria-label="More options"
            aria-haspopup="menu"
            aria-expanded={activeMenu === "options"}
            className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
              activeMenu === "options"
                ? "bg-raised text-ink"
                : "text-ink-2 hover:bg-surface hover:text-ink"
            }`}
          >
            <MoreVertical size={18} />
          </button>

          {activeMenu === "options" && (
            <div
              role="menu"
              className="absolute right-0 top-[calc(100%+10px)] z-50 w-48 overflow-hidden rounded-md border border-line-strong bg-raised shadow-overlay"
            >
              <button
                type="button"
                role="menuitem"
                onClick={openWallpaper}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-ink transition-colors hover:bg-raised"
              >
                <Paintbrush size={18}  />
                Set Wallpaper
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
