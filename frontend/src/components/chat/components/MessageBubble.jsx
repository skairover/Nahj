import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import formatTime from "../utils/formatTime";
import {
  CheckCheck,
  Check,
  Smile,
  Reply,
  MoreVertical,
  Pencil,
  Trash2,
  FileText,
  ExternalLink,
} from "lucide-react";
import AudioPlayer from "./AudioPlayer";
import EmojiPicker from "emoji-picker-react";

export default function MessageBubble({
  msg,
  mine,

  onReact,
  onReply,
  onEdit,
  onDelete,

  isLatestMessage,
  currentUserId,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(msg.text || "");
  const [menuOpen, setMenuOpen] = useState(false);
  const [showReactionBar, setShowReactionBar] = useState(false);
  const pickerRef = useRef(null);
  const actionRef = useRef(null);
  const [isMultiline, setIsMultiline] = useState(false);
  const textContentRef = useRef(null);

  const fileUrl =
    typeof msg.file === "string"
      ? msg.file
      : msg.file?.url || msg.fileUrl || msg.attachment?.url;

  const fileName =
    msg.file?.name || msg.file?.originalName || msg.fileName || "Attached file";

  const fileType = msg.file?.type || msg.file?.mimeType || "";

  // Close menus when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      const clickedInsideMenu = actionRef.current?.contains(event.target);

      const clickedInsidePicker = pickerRef.current?.contains(event.target);

      if (!clickedInsideMenu && !clickedInsidePicker) {
        setMenuOpen(false);
        setShowReactionBar(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
    };
  }, []);

  useEffect(() => {
    const element = textContentRef.current;

    if (!element) {
      setIsMultiline(false);
      return;
    }

    const measureLines = () => {
      const range = document.createRange();
      range.selectNodeContents(element);

      const rects = Array.from(range.getClientRects()).filter(
        (rect) => rect.width > 0 && rect.height > 0,
      );

      // Multiple rectangles on the same horizontal line count as one line.
      const linePositions = new Set(rects.map((rect) => Math.round(rect.top)));

      setIsMultiline(linePositions.size > 1);
    };

    measureLines();

    const observer = new ResizeObserver(measureLines);
    observer.observe(element);

    return () => observer.disconnect();
  }, [msg.text]);

  const saveEdit = async () => {
    const newText = draft.trim();

    if (!newText) return;

    const success = await onEdit(msg._id, newText);

    if (success) {
      setEditing(false);
    }
  };
  const isSeen = (msg.seenBy || []).length > 0;
  const isDelivered = (msg.deliveredTo || []).length > 0;

  const messageStatus = isSeen ? "seen" : isDelivered ? "delivered" : "sent";
  const metaParts = [formatTime(msg.time)];

  const reactionGroups = (msg.reactions || []).reduce((groups, reaction) => {
    const emoji = typeof reaction === "string" ? reaction : reaction.emoji;

    const userId =
      typeof reaction.user === "string" ? reaction.user : reaction.user?._id;

    if (!emoji) return groups;

    let group = groups.find((item) => item.emoji === emoji);

    if (!group) {
      group = {
        emoji,
        count: 0,
        mine: false,
      };

      groups.push(group);
    }

    group.count += 1;

    if (userId && String(userId) === String(currentUserId)) {
      group.mine = true;
    }

    return groups;
  }, []);

  const hasMedia = Boolean(msg.image || msg.audio?.url || fileUrl);

  return (
    <div
      className={`flex items-end gap-2 ${
        mine ? "flex-row-reverse" : "flex-row"
      } `}
    >
      <div
        className={`flex max-w-[70%] flex-col ${
          mine ? "items-end" : "items-start"
        }`}
      >
        {/* Reply preview */}
        {msg.replyTo && (
          <div className="mb-1.5 max-w-full overflow-hidden rounded-md border-l-2 border-brand/50 bg-surface px-3 py-2">
            <div className="mb-0.5 text-xs font-medium text-brand">
              {msg.replyTo.sender?.name || "Original message"}
            </div>

            <div className="line-clamp-2 text-sm text-ink-2">
              {msg.replyTo.text?.trim() ||
                (msg.replyTo.deleted
                  ? "This message was deleted"
                  : msg.replyTo.image
                    ? "Photo"
                    : msg.replyTo.audio?.url
                      ? "Voice message"
                      : msg.replyTo.file?.name || "Attachment")}
            </div>
          </div>
        )}

        <div
          className={`flex items-center gap-2 ${
            mine ? "flex-row" : "flex-row-reverse"
          }`}
        >
          {/* Three-dot options button */}
          <div ref={actionRef} className="relative shrink-0">
            <button
              type="button"
              aria-label="Message options"
              aria-expanded={menuOpen || showReactionBar}
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setShowReactionBar(false);
              }}
              className="flex h-8 w-7 items-center justify-center rounded-md text-ink-3"
            >
              <MoreVertical size={18} />
            </button>

            {/* Options menu */}
            {menuOpen && (
              <div
                role="menu"
                className={`absolute ${mine ? "right-0" : "left-0"} ${
                  isLatestMessage
                    ? "bottom-[calc(100%+4px)]"
                    : "top-[calc(100%+4px)]"
                } z-30 min-w-38.75 overflow-hidden rounded-md border border-line-strong bg-raised p-1 `}
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onReply({
                      ...msg,
                      replySenderName: mine
                        ? "yourself"
                        : msg.sender?.name || "Unknown",
                    });

                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-ink"
                >
                  <Reply size={14} className="text-ink-2" />
                  Reply
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowReactionBar(true);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-ink"
                >
                  <Smile size={14} className="text-ink-2" />
                  React
                </button>

                {mine && (
                  <>
                    <div className="my-1 border-t border-line-strong" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setEditing(true);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-ink"
                    >
                      <Pencil size={14} className="text-ink-2" />
                      Edit message
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onDelete(msg._id);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-warning"
                    >
                      <Trash2 size={14} />
                      Delete message
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Reaction picker */}
            {showReactionBar &&
              createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 pointer-events-none">
                  <div
                    ref={pickerRef}
                    className="pointer-events-auto max-w-full overflow-hidden rounded-md border border-line-strong shadow-overlay"
                  >
                    <EmojiPicker
                      onEmojiClick={(emojiData) => {
                        onReact(msg._id, emojiData.emoji);
                        setShowReactionBar(false);
                      }}
                      theme="dark"
                      width="min(320px, calc(100vw - 24px))"
                      height="min(400px, calc(100vh - 24px))"
                      previewConfig={{
                        showPreview: false,
                      }}
                      lazyLoadEmojis
                    />
                  </div>
                </div>,
                document.body,
              )}
          </div>

          {/* Message content */}
          {editing ? (
            <div className="flex min-w-60 flex-col gap-2">
              <textarea
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={2}
                className="resize-none rounded-md border border-brand/30 bg-raised px-4 py-3 text-sm text-ink outline-none focus:border-brand"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(msg.text || "");
                    setEditing(false);
                  }}
                  className="rounded-full bg-surface px-3.5 py-1.5 text-sm font-medium text-ink-2"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={saveEdit}
                  disabled={!draft.trim()}
                  className="rounded-full bg-brand px-3.5 py-1.5 text-sm font-medium text-brand-ink"
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`relative flex w-fit max-w-80 items-end gap-2 overflow-hidden ${
                isMultiline || hasMedia ? "rounded-md" : "rounded-full"
              } text-sm leading-normal ${hasMedia ? "" : "px-4 py-2.5"} ${
                mine
                  ? "border-transparent bg-brand text-brand-ink"
                  : "border-line bg-raised text-ink"
              }`}
            >
              {/* LEFT SECTION: Message content */}
              <div
                className={`min-w-0 flex-auto ${
                  mine ? (hasMedia ? "pr-5.5" : "pr-6") : ""
                }`}
              >
                {msg.image && (
                  <div className="relative overflow-hidden rounded-md">
                    <img
                      src={msg.image}
                      alt="Attachment"
                      width={220}
                      height={220}
                      className="block max-h-80 max-w-full object-cover"
                    />

                    {msg.uploadStatus === "uploading" && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <div className="relative h-12 w-12">
                          <svg viewBox="0 0 40 40" className="h-full w-full">
                            <circle
                              cx="20"
                              cy="20"
                              r="16"
                              fill="none"
                              stroke="rgba(255,255,255,0.3)"
                              strokeWidth="3"
                            />

                            <circle
                              cx="20"
                              cy="20"
                              r="16"
                              fill="none"
                              stroke="white"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeDasharray={100.53}
                              strokeDashoffset={
                                100.53 * (1 - (msg.uploadProgress || 0) / 100)
                              }
                              transform="rotate(-90 20 20)"
                              className="transition-all duration-200"
                            />
                          </svg>

                          <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-white">
                            {msg.uploadProgress || 0}%
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {msg.audio?.url && (
                  <div className="flex items-center gap-2 px-5 py-1">
                    <AudioPlayer src={msg.audio.url} />
                  </div>
                )}

                {fileUrl && (
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className=" flex max-w-72 items-center gap-3 rounded-md p-3 text-inherit"
                  >
                    <FileText size={25} className="shrink-0 opacity-80" />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{fileName}</p>
                      <p className="text-xs opacity-60">
                        {fileType || "Attachment"}
                      </p>
                    </div>

                    <ExternalLink size={15} className="shrink-0 opacity-60" />
                  </a>
                )}

                {msg.text && <div ref={textContentRef}>{msg.text}</div>}
              </div>

              {/* RIGHT SECTION: Message status */}
              {mine && !editing && msg.uploadStatus !== "uploading" && (
                <div
                  className={`absolute flex shrink-0 items-center ${
                    hasMedia ? "right-0 bottom-0.5" : "right-4 bottom-3"
                  }`}
                >
                  {messageStatus === "seen" ? (
                    <CheckCheck size={14} className="text-surface" />
                  ) : messageStatus === "delivered" ? (
                    <CheckCheck size={14} className="text-surface/60" />
                  ) : (
                    <Check size={14} className="text-surface/50" />
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Reactions */}
        {reactionGroups.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {reactionGroups.map((reaction) => (
              <button
                key={reaction.emoji}
                type="button"
                onClick={() => onReact(msg._id, reaction.emoji)}
                title={
                  reaction.mine
                    ? "Remove your reaction"
                    : "React with " + reaction.emoji
                }
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm transition-colors ${
                  reaction.mine
                    ? "border-brand/50 bg-brand/15 text-ink"
                    : "border-line-strong bg-surface text-ink-2"
                }`}
              >
                <span>{reaction.emoji}</span>

                {reaction.count > 1 && (
                  <span className="text-xs">{reaction.count}</span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Message timestamp */}
        <div className="mt-1 px-1">
          <span className="font-mono text-xs text-ink-3">
            {metaParts.join(" · ")}
          </span>
        </div>
      </div>
    </div>
  );
}
