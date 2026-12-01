import { useRef, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen } from "lucide-react";
import formatDateLabel from "../utils/formatDate";
import MessageBubble from "./MessageBubble";
import TypingIndicator from "./TypingIndicator";

/**
 * DateSeparator
 * Marks a change of day in the conversation. GitHub-style hairline
 * divider with a small, quiet label centered between two rules.
 */
function DateSeparator({ label }) {
  return (
    <div
      role="separator"
      aria-label={label}
      className="my-6 flex items-center gap-3"
    >
      <div className="h-px flex-1 bg-raised" />
      <span className="text-xs font-medium text-ink-3">
        {label}
      </span>
      <div className="h-px flex-1 bg-raised" />
    </div>
  );
}

function NewMessagesDivider() {
  return (
    <div
      role="separator"
      aria-label="New activity below"
      className="my-5 flex items-center gap-3"
    >
      <div className="h-px flex-1 bg-brand/25" />
      <span className="text-xs font-semibold text-brand">
        New activity
      </span>
      <div className="h-px flex-1 bg-brand/25" />
    </div>
  );
}

function SkeletonShimmer({ className = "", style = {} }) {
  return (
    <motion.div
      aria-hidden="true"
      className={className}
      style={{
        backgroundImage:
          "linear-gradient(90deg, #18231E 0%, #1D2B23 45%, #24372C 50%, #1D2B23 55%, #18231E 100%)",
        backgroundSize: "200% 100%",
        backgroundPosition: "100% 0%",
        ...style,
      }}
      animate={{
        backgroundPosition: ["100% 0%", "-100% 0%"],
      }}
      transition={{
        duration: 2.8,
        ease: "linear",
        repeat: Infinity,
      }}
    />
  );
}

function MessageSkeleton({ align = "start", width = 180, height = 40 }) {
  const isEnd = align === "end";

  return (
    <div
      className={`flex ${isEnd ? "justify-end" : "justify-start"}`}
      aria-hidden="true"
    >
      <SkeletonShimmer
        className={`rounded-md border border-line ${
          isEnd ? "rounded-br-md" : "rounded-bl-md"
        }`}
        style={{
          width,
          height,
        }}
      />
    </div>
  );
}

function EmptyConversation() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-8 py-16 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-md border border-line bg-surface">
        <BookOpen size={18} className="text-ink-3" />
      </div>
      <h3 className="text-base font-medium text-ink">
        Start the conversation
      </h3>
      <p className="max-w-[260px] text-sm leading-relaxed text-ink-3">
        Share notes, ask questions, or begin discussing this course.
      </p>
    </div>
  );
}

export default function MessageList({
  messages,
  typing,
  loadingConv,
  loadingOlder,
  unreadSnapshot,

  loadOlderMessages,

  setReplyingTo,
  reactToMessage,
  editMessage,
  deleteMessage,
  currentUserId,
  theme,
  wallpaper,
}) {
  const listEndRef = useRef(null);
  const scrollBoxRef = useRef(null);

  useEffect(() => {
    if (!loadingOlder) {
      listEndRef.current?.scrollIntoView({
        behavior: "smooth",
      });
    }
  }, [messages, typing, loadingOlder]);

  const messageList = messages || [];

  const dividerAt =
    unreadSnapshot > 0 ? messageList.length - unreadSnapshot : -1;

  const rendered = [];
  let lastDate = null;

  messageList.forEach((m, idx) => {
    const dateLabel = formatDateLabel(m.createdAt);

    if (dateLabel !== lastDate) {
      rendered.push({
        type: "date",
        key: `date-${idx}`,
        label: dateLabel,
      });

      lastDate = dateLabel;
    }

    if (idx === dividerAt) {
      rendered.push({
        type: "divider",
        key: `divider-${idx}`,
      });
    }

    rendered.push({
      type: "msg",
      key: m._id,
      msg: m,
      isLatestMessage: idx === messageList.length - 1,
    });
  });

  const onScroll = (e) => {
    if (e.target.scrollTop < 40 && !loadingOlder) {
      loadOlderMessages();
    }
  };

  const isEmpty = !loadingConv && (messages || []).length === 0;
  const wallpaperStyle =
    wallpaper?.type === "image"
      ? {
          backgroundImage: `url("${wallpaper.value}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }
      : wallpaper?.type === "gradient"
        ? {
            backgroundImage: wallpaper.value,
          }
        : wallpaper?.type === "solid"
          ? {
              backgroundColor: wallpaper.value,
            }
          : {};

  return (
    <div
      className="relative flex-1 overflow-hidden bg-canvas"
      style={wallpaperStyle}
    >
      {wallpaper?.type === "image" && (
        <div className="pointer-events-none absolute inset-0 z-0 bg-canvas/40" />
      )}{" "}

      <div
        ref={scrollBoxRef}
        onScroll={onScroll}
        role="log"
        aria-label="Conversation messages"
        tabIndex={0}
        className="scrollbar-thin relative z-[1] h-full overflow-y-auto bg-transparent px-5 pb-2 pt-[18px] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        {loadingConv && messages.length === 0 ? (
          <div className="flex flex-col gap-3">
            <MessageSkeleton align="start" width={175} />
            <MessageSkeleton align="end" width={135} />
            <MessageSkeleton align="start" width={215} height={52} />
            <MessageSkeleton align="end" width={185} />
            <MessageSkeleton align="start" width={125} />
            <MessageSkeleton align="end" width={155} height={48} />
            <MessageSkeleton align="end" width={185} />
            <MessageSkeleton align="start" width={125} />
            <MessageSkeleton align="end" width={155} height={48} />
          </div>
        ) : isEmpty ? (
          <EmptyConversation />
        ) : (
          <>
            {loadingOlder && (
              <div className="flex justify-center pb-4 pt-2">
                <div className="h-6 w-[120px] animate-pulse rounded-full border border-line bg-raised" />
              </div>
            )}

            {rendered.map((item) => {
              if (item.type === "date") {
                return <DateSeparator key={item.key} label={item.label} />;
              }

              if (item.type === "divider") {
                return <NewMessagesDivider key={item.key} />;
              }

              return (
                <MessageBubble
                  key={item.key}
                  msg={item.msg}
                  mine={
                    String(item.msg.sender?._id || item.msg.sender) ===
                    String(currentUserId)
                  }
                  isLatestMessage={item.isLatestMessage}
                  theme={theme}
                  onReact={reactToMessage}
                  onReply={setReplyingTo}
                  onEdit={editMessage}
                  onDelete={deleteMessage}
                  currentUserId={currentUserId}
                />
              );
            })}

            <AnimatePresence>
              {typing && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  className="mt-3 px-1"
                >
                  <TypingIndicator theme={theme} />
                </motion.div>
              )}
            </AnimatePresence>

            <div ref={listEndRef} />
          </>
        )}
      </div>
    </div>
  );
}
