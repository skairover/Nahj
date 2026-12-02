import { useRef, useEffect, useState } from "react";
import {
  Paperclip,
  ImageIcon,
  Smile,
  Send,
  X,
  LoaderCircle,
} from "lucide-react";
import { motion } from "framer-motion";
import { createPortal } from "react-dom";
import VoiceRecorder from "./VoiceRecorder";
import EmojiPicker from "emoji-picker-react";

export default function MessageComposer({
  draft,
  setDraft,
  sendMessage,

  replyingTo,
  setReplyingTo,

  pendingImage,
  setPendingImage,

  pendingAudio,
  setPendingAudio,

  showEmoji,
  setShowEmoji,
  onImagePicked,

  pendingFile,
  setPendingFile,
  onFilePicked,
}) {
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const textareaRef = useRef(null);
  const emojiAreaRef = useRef(null);
  const emojiButtonRef = useRef(null);
  const emojiPickerRef = useRef(null);

  const [emojiPosition, setEmojiPosition] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const sendingRef = useRef(false);
  const calculateEmojiPosition = () => {
    const button = emojiButtonRef.current;
    if (!button) return null;

    const rect = button.getBoundingClientRect();

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const width = Math.min(320, viewportWidth - 24);
    const height = Math.min(360, viewportHeight - 24);

    const left = Math.max(
      12,
      Math.min(rect.right - width, viewportWidth - width - 12),
    );

    let top = rect.top - height - 12;

    // Open below if there isn't enough room above.
    if (top < 12) {
      top = rect.bottom + 12;
    }

    // Keep inside the viewport.
    top = Math.min(top, viewportHeight - height - 12);
    top = Math.max(12, top);

    return { top, left, width, height };
  };

  const selectionRef = useRef({
    start: draft.length,
    end: draft.length,
  });

  const canSend =
    draft.trim().length > 0 ||
    !!pendingImage ||
    !!pendingAudio ||
    !!pendingFile;

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";

    const maxHeight = 120;
    const nextHeight = Math.min(textarea.scrollHeight, maxHeight);

    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY =
      textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [draft]);

  useEffect(() => {
    if (!showEmoji) return;

    const updatePosition = () => {
      const position = calculateEmojiPosition();

      if (position) {
        setEmojiPosition(position);
      }
    };

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    const handleOutsideClick = (event) => {
      if (
        !emojiAreaRef.current?.contains(event.target) &&
        !emojiPickerRef.current?.contains(event.target)
      ) {
        setShowEmoji(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setShowEmoji(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);

      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showEmoji, setShowEmoji]);

  const updateSelection = (element) => {
    selectionRef.current = {
      start: element.selectionStart,
      end: element.selectionEnd,
    };
  };

  // Insert emoji at the actual cursor position.
  const handleEmojiClick = (emojiData) => {
    const textarea = textareaRef.current;
    const currentText = textarea?.value ?? draft;

    const start = Math.min(selectionRef.current.start, currentText.length);

    const end = Math.min(selectionRef.current.end, currentText.length);

    const emoji = emojiData.emoji;

    const nextDraft =
      currentText.slice(0, start) + emoji + currentText.slice(end);

    const nextCursor = start + emoji.length;

    setDraft(nextDraft);
    setShowEmoji(false);

    requestAnimationFrame(() => {
      if (!textareaRef.current) return;

      textareaRef.current.focus();

      textareaRef.current.setSelectionRange(nextCursor, nextCursor);

      selectionRef.current = {
        start: nextCursor,
        end: nextCursor,
      };
    });
  };

  const handleSend = async () => {
    if (sendingRef.current || !canSend) return;

    sendingRef.current = true;
    setIsSending(true);

    try {
      await sendMessage({
        type: pendingAudio
          ? "audio"
          : pendingImage && !draft.trim()
            ? "image"
            : pendingFile && !draft.trim()
              ? "file"
              : "text",
        text: draft,
        image: pendingImage,
        audio: pendingAudio,
        file: pendingFile,
        replyTo: replyingTo?._id || null,
      });
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className=" shrink-0 border-t border-line bg-surface px-5 pb-4 pt-3">
      {replyingTo && (
        <div className="mb-2 flex items-center justify-between gap-3 rounded-md border border-line bg-raised px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="mb-0.5 text-xs font-medium text-brand">
              Replying to{" "}
              {replyingTo.replySenderName ||
                replyingTo.sender?.name ||
                "Unknown"}
            </p>

            <p className="truncate text-xs text-ink-2">
              {replyingTo.text?.trim() ||
                (replyingTo.image
                  ? "Photo"
                  : replyingTo.audio?.url
                    ? "Voice message"
                    : replyingTo.file?.name || "Attachment")}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setReplyingTo(null)}
            aria-label="Cancel reply"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-surface hover:text-ink"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {pendingImage && (
        <div className="relative mb-2 inline-block">
          <div className="overflow-hidden rounded-md border border-line">
            <img
              src={pendingImage}
              alt="Selected upload preview"
              width={64}
              height={64}
              className="block object-cover"
            />
          </div>
          <button
            onClick={() => setPendingImage(null)}
            aria-label="Remove image"
            className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-canvas transition-transform "
          >
            <X size={12} />
          </button>
        </div>
      )}
      {pendingAudio && (
        <div className="relative mb-2 inline-flex items-center gap-2 rounded-md border border-line bg-raised p-2">
          <audio controls src={pendingAudio.url} className="h-8" />

          <button
            onClick={() => setPendingAudio(null)}
            aria-label="Remove audio"
            className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-canvas"
          >
            <X size={12} />
          </button>
        </div>
      )}
      {pendingFile && (
        <div className="relative mb-2 inline-flex items-center gap-3 rounded-md border border-line bg-raised p-3">
          <Paperclip size={22} className="text-ink-2" />

          <div className="min-w-0">
            <p className="max-w-52 truncate text-sm text-ink">
              {pendingFile.name}
            </p>
            <p className="text-xs text-ink-3">{pendingFile.type || "File"}</p>
          </div>

          <button
            type="button"
            onClick={() => setPendingFile(null)}
            aria-label="Remove file"
            className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-canvas"
          >
            <X size={12} />
          </button>
        </div>
      )}

      <div className="flex gap-2">
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              updateSelection(event.target);
            }}
            onSelect={(event) => updateSelection(event.target)}
            onClick={(event) => updateSelection(event.target)}
            onKeyUp={(event) => updateSelection(event.target)}
            onKeyDown={handleKeyDown}
            placeholder="Write a message…"
            aria-label="Message input"
            rows={1}
            className="max-h-30 min-h-10 w-full resize-none overflow-hidden rounded-md border border-transparent bg-raised px-4 py-2.5 pr-12 font-sans text-sm leading-[1.4] text-ink outline-none placeholder:text-ink-3 focus:border-brand/40"
          />
          <div ref={emojiAreaRef} className="absolute bottom-1 right-1">
            <button
              ref={emojiButtonRef}
              type="button"
              aria-label="Add emoji"
              aria-expanded={showEmoji}
              aria-haspopup="dialog"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (showEmoji) {
                  setShowEmoji(false);
                  return;
                }

                const position = calculateEmojiPosition();

                if (position) {
                  setEmojiPosition(position);
                  setShowEmoji(true);
                }
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                showEmoji
                  ? "text-brand"
                  : "text-ink-3 hover:bg-raised hover:text-ink"
              }`}
            >
              <Smile size={19} />
            </button>

            {showEmoji &&
              emojiPosition &&
              createPortal(
                <motion.div
                  ref={emojiPickerRef}
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.15 }}
                  style={{
                    position: "fixed",
                    top: emojiPosition.top,
                    left: emojiPosition.left,
                    zIndex: 99999,
                  }}
                  className="overflow-hidden rounded-md border border-line-strong shadow-overlay"
                >
                  <EmojiPicker
                    onEmojiClick={handleEmojiClick}
                    colorScheme="dark"
                    emojiStyle="native"
                    width={emojiPosition.width}
                    height={emojiPosition.height}
                    lazyLoadEmojis
                    autoFocusSearch={false}
                    previewConfig={{
                      showPreview: false,
                    }}
                  />
                </motion.div>,
                document.body,
              )}
          </div>
        </div>

        {!canSend ? (
          <div className="relative flex items-center gap-1">
            <button
              aria-label="Add attachment"
              onClick={() => fileInputRef.current?.click()}
              className=" flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-surface hover:text-ink"
            >
              <Paperclip size={19} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];

                if (file) onFilePicked(file);

                e.target.value = "";
              }}
            />

            <VoiceRecorder
              onRecorded={(audio) => {
                setPendingAudio(audio);
              }}
            />

            <button
              aria-label="Add image"
              onClick={() => imageInputRef.current?.click()}
              className=" flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-surface hover:text-ink"
            >
              <ImageIcon size={19} />
            </button>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => onImagePicked(e.target.files?.[0])}
            />
          </div>
        ) : (
          <button
            type="button"
            aria-label={isSending ? "Sending message" : "Send message"}
            onClick={handleSend}
            disabled={isSending || !canSend}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand text-brand-ink transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:bg-raised disabled:text-ink-3"
          >
            {isSending ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Send size={17} />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
