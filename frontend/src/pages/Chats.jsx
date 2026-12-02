import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, ArrowLeft, MessageCircle } from "lucide-react";
import MessageList from "../components/chat/components/MessageList";
import useChat from "../components/chat/hooks/useChat";
import MessageComposer from "../components/chat/components/MessageComposer";
import ConversationItem from "../components/chat/components/ConversationItem";
import ChatHeader from "../components/chat/components/ChatHeader";
import Avatar from "../components/chat/components/Avatar";
import { useParams, useNavigate } from "react-router-dom";
import useCall from "../components/chat/hooks/useCall";
import CallOverlay from "../components/chat/components/CallOverlay";
import WallpaperPicker from "../components/chat/components/WallpaperPicker";

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');`;

const NAHJ_THEME = {
  appBg: "#09110E",
  surface: "#111A17",
  surfaceAlt: "#18231E",
  border: "rgba(255, 255, 255, 0.06)",

  textPrimary: "#F7F7F5",
  textSecondary: "#A2ACA6",
  textTertiary: "#7C8781",

  accent: "#3FAF72",
  accentSoft: "rgba(63, 175, 114, 0.14)",

  bubbleReceived: "#18231E",
  bubbleReceivedText: "#F7F7F5",

  online: "#3FAF72",
  danger: "#E6584F",

  overlay: "rgba(0, 0, 0, 0.65)",
};

export default function Chats() {
  const API_URL = import.meta.env.VITE_API_URL;
  const { id } = useParams();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    const query = search.trim();

    if (!query) return;

    const controller = new AbortController();

    const timeout = setTimeout(async () => {
      setSearchResults([]);

      try {
        const token = localStorage.getItem("token");

        const res = await fetch(
          `${API_URL}/api/users/search?q=${encodeURIComponent(query)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          },
        );

        if (!res.ok) throw new Error("Search failed");

        const data = await res.json();
        setSearchResults(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("User search failed:", error);
          setSearchResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [search, API_URL]);

const onImagePicked = async (file) => {
  if (!file) return;

  const readAsDataURL = (imageFile) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (event) => resolve(event.target.result);
      reader.onerror = () => reject(new Error("Image reading failed"));

      reader.readAsDataURL(imageFile);
    });

  try {
    // Keep small images and animated GIFs unchanged.
    if (file.size <= 300 * 1024 || file.type === "image/gif") {
      setPendingImage(await readAsDataURL(file));
      return;
    }

    const bitmap = await createImageBitmap(file);

    const MAX_DIMENSION = 1600;
    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );

    const canvas = document.createElement("canvas");

    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);

    const context = canvas.getContext("2d");

    if (!context) throw new Error("Canvas unavailable");

    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const compressedBlob = await new Promise((resolve) => {
      canvas.toBlob(resolve, "image/webp", 0.82);
    });

    if (!compressedBlob) {
      throw new Error("Image compression failed");
    }

    const finalFile =
      compressedBlob.size < file.size ? compressedBlob : file;

    setPendingImage(await readAsDataURL(finalFile));
  } catch (error) {
    console.error("Image compression error:", error);

    // Fall back to the original image if compression isn't supported.
    try {
      setPendingImage(await readAsDataURL(file));
    } catch (readError) {
      console.error("Image selection failed:", readError);
    }
  }
};

  const onDrop = (e) => {
    e.preventDefault();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];

    if (!file) return;

    if (file.type.startsWith("image/")) {
      onImagePicked(file);
    } else {
      onFilePicked(file);
    }
  };

  const {
    draft,
    setDraft,

    mobileView,
    setMobileView,

    conversations,
    selectedConv,
    selectedId,
    messages,

    typing,
    replyingTo,
    loadingConv,
    unreadSnapshot,
    pendingImage,
    setPendingImage,
    pendingAudio,
    setPendingAudio,
    pendingFile,
    setPendingFile,

    openConversation,
    closeConversation,
    sendMessage,
    editMessage,
    deleteMessage,
    reactToMessage,
    loadOlderMessages,
    setReplyingTo,
    currentUserId,
    loadingOlder,
    loadConversations,
  } = useChat();
  const [wallpaper, setWallpaper] = useState(null);
  const [showWallpaperPicker, setShowWallpaperPicker] = useState(false);

  // Load the wallpaper belonging to the selected conversation.
useEffect(() => {
  let nextWallpaper = null;

  if (selectedId) {
    const key = `nahj:chat-wallpaper:${selectedId}`;

    try {
      const saved = localStorage.getItem(key);
      nextWallpaper = saved ? JSON.parse(saved) : null;
    } catch (error) {
      console.error("Could not load chat wallpaper:", error);
    }
  }

  const timeout = setTimeout(() => {
    setWallpaper(nextWallpaper);
  }, 0);

  return () => clearTimeout(timeout);
}, [selectedId]);

  // Save or reset the selected conversation's wallpaper.
  const changeWallpaper = (nextWallpaper) => {
    if (!selectedId) return;

    const key = `nahj:chat-wallpaper:${selectedId}`;

    try {
      if (nextWallpaper) {
        localStorage.setItem(key, JSON.stringify(nextWallpaper));
      } else {
        localStorage.removeItem(key);
      }

      setWallpaper(nextWallpaper);
      setShowWallpaperPicker(false);
    } catch (error) {
      console.error("Could not save chat wallpaper:", error);
      alert("Could not save the wallpaper. Your browser storage may be full.");
    }
  };

  const {
    call,
    localStream,
    remoteStream,
    callError,
    startCall,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
  } = useCall();

  const onFilePicked = (file) => {
    if (!file) return;

    const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8 MB

    if (file.size > MAX_FILE_SIZE) {
      alert("File size must be less than 8 MB.");
      return;
    }

    const reader = new FileReader();

    reader.onload = (event) => {
      if (typeof event.target.result !== "string") return;

      setPendingFile({
        url: event.target.result,
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
      });
    };

    reader.onerror = () => {
      alert("Failed to read the selected file.");
    };

    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (id) {
      openConversation(id);
    } else {
      closeConversation();
    }
  }, [id, openConversation, closeConversation]);

  const filteredConvs = useMemo(() => {
    if (!currentUserId) return conversations;

    return conversations.filter((c) => {
      const otherUser = c.participants.find((p) => p._id !== currentUserId);

      return (otherUser?.name || "")
        .toLowerCase()
        .includes(search.trim().toLowerCase());
    });
  }, [conversations, search, currentUserId]);
  async function startConversation(userId) {
    const token = localStorage.getItem("token");

    const res = await fetch(`${API_URL}/api/conversations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        recipientId: userId,
      }),
    });

    const conversation = await res.json();
    if (!res.ok || !conversation?._id) {
      throw new Error(conversation.message || "Failed to create conversation");
    }

    await loadConversations();

    navigate(`/chat/${conversation._id}`);
    setSearch("");
    setSearchResults([]);
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-canvas font-sans text-ink">
      <style>{`
        ${FONT_IMPORT}
        * { box-sizing: border-box; }
        ::selection { background: ${NAHJ_THEME.accentSoft}; }
        .scrollbar-thin::-webkit-scrollbar { width: 6px; }
        .scrollbar-thin::-webkit-scrollbar-thumb { background: ${NAHJ_THEME.border}; border-radius: 999px; }
        textarea:focus, input:focus { outline: none; }
        @media (prefers-reduced-motion: reduce) {
          * { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; }
        }
        /* Avatar's online indicator still relies on this pulse */
        .online-pulse { box-shadow: 0 0 0 0 rgba(63,175,114,0.5); animation: pulse 2.2s infinite; }
        @keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(63,175,114,0.45);} 70% { box-shadow: 0 0 0 6px rgba(63,175,114,0);} 100% { box-shadow: 0 0 0 0 rgba(63,175,114,0);} }
      `}</style>

      {/* ---------------- SIDEBAR ---------------- */}
      <div
        className={`scrollbar-thin flex w-full min-w-[320px] flex-col border-r border-line bg-surface md:max-w-95 ${
          mobileView === "chat" ? "hidden" : "flex"
        }`}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 pb-4 pt-6">
          <button
            type="button"
            onClick={() => navigate("/")}
            aria-label="Back to Home"
            className="-ml-2 grid h-11 w-11 place-items-center rounded-md text-ink-2 transition-colors hover:bg-raised hover:text-ink lg:hidden"
          >
            <ArrowLeft size={22} />
          </button>
          <h1 className="text-lg font-semibold tracking-tight text-ink">
            Messages
          </h1>
        </div>

        {/* Search */}
        <div className="px-4 pb-4">
          <div className="flex h-10 items-center gap-2.5 rounded-md border border-line bg-raised px-3 transition-colors focus-within:border-brand/30">
            <Search size={15} className="shrink-0 text-ink-3" />

            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchLoading(Boolean(e.target.value.trim()));
              }}
              placeholder="Search"
              aria-label="Search conversations and people"
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
            />

            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSearchLoading(false);
                }}
                aria-label="Clear search"
                className="text-ink-3 transition-colors hover:text-ink"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Conversation list / Search results */}
        <div className="scrollbar-thin flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-3">
          {search.trim() ? (
            searchLoading ? (
              <div className="px-4 py-8 text-center text-sm text-ink-3">
                Searching...
              </div>
            ) : searchResults.length > 0 ? (
              searchResults.map((user) => (
                <div
                  key={user._id}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 transition-colors hover:bg-surface"
                >
                  {/* Open student profile */}
                  <button
                    type="button"
                    onClick={() => navigate(`/profile/${user._id}`)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <Avatar
                      name={user.name}
                      avatar={user.avatar}
                      color={user.color || "#2563EB"}
                      online={user.isOnline}
                      theme={NAHJ_THEME}
                      size={40}
                    />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">
                        {user.name}
                      </p>

                      <p className="mt-0.5 truncate text-xs text-ink-3">
                        {user.username
                          ? `@${user.username}`
                          : user.isOnline
                            ? "Online"
                            : "View profile"}
                      </p>
                    </div>
                  </button>

                  {/* Start conversation */}
                  <button
                    type="button"
                    title={`Message ${user.name}`}
                    aria-label={`Message ${user.name}`}
                    onClick={() => startConversation(user._id)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-brand/10 hover:text-brand"
                  >
                    <MessageCircle size={17} />
                  </button>
                </div>
              ))
            ) : (
              <p className="px-4 py-8 text-center text-sm text-ink-3">
                No people found
              </p>
            )
          ) : filteredConvs.length > 0 ? (
            filteredConvs.map((c) => (
              <ConversationItem
                key={c._id}
                conv={c}
                active={c._id === selectedId}
                onClick={() => navigate(`/chat/${c._id}`)}
                theme={NAHJ_THEME}
                currentUserId={currentUserId}
              />
            ))
          ) : (
            <div className="px-5 py-12 text-center">
              <p className="text-sm text-ink-2">No conversations yet</p>
              <p className="mt-1 text-xs text-ink-3">
                Search for someone to start chatting.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ---------------- CHAT AREA ---------------- */}
      <div
        className={`relative min-w-0 flex-1 flex-col ${
          mobileView === "list" ? "hidden" : "flex"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          if (selectedConv) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
      >
        {selectedConv && (
          <>
            <ChatHeader
              selectedConv={selectedConv}
              currentUserId={currentUserId}
              typing={typing}
              theme={NAHJ_THEME}
              setMobileView={setMobileView}
              onStartCall={(type, user) =>
                startCall({
                  conversationId: selectedId,
                  recipient: user,
                  type,
                })
              }
              onOpenWallpaper={() => setShowWallpaperPicker(true)}
            />

            <MessageList
              messages={messages}
              typing={typing}
              loadingConv={loadingConv}
              loadOlderMessages={loadOlderMessages}
              loadingOlder={loadingOlder}
              reactToMessage={reactToMessage}
              editMessage={editMessage}
              deleteMessage={deleteMessage}
              setReplyingTo={setReplyingTo}
              unreadSnapshot={unreadSnapshot}
              currentUserId={currentUserId}
              theme={NAHJ_THEME}
              wallpaper={wallpaper}
            />

            <AnimatePresence>
              {dragActive && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-20 flex items-center justify-center bg-canvas"
                >
                  <div className="rounded-md border-2 border-dashed border-brand/50 bg-surface px-10 py-7 font-medium text-ink">
                    Drop a file to send
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <MessageComposer
              draft={draft}
              setDraft={setDraft}
              sendMessage={sendMessage}
              replyingTo={replyingTo}
              setReplyingTo={setReplyingTo}
              theme={NAHJ_THEME}
              setPendingImage={setPendingImage}
              pendingAudio={pendingAudio}
              setPendingAudio={setPendingAudio}
              pendingFile={pendingFile}
              setpendingFile={setPendingFile}
              onFilePicked={onFilePicked}
              selectedConv={selectedConv}
              pendingImage={pendingImage}
              showEmoji={showEmoji}
              setShowEmoji={setShowEmoji}
              setDragActive={setDragActive}
              onImagePicked={onImagePicked}
            />
          </>
        )}
      </div>
      <CallOverlay
        call={call}
        localStream={localStream}
        remoteStream={remoteStream}
        callError={callError}
        onAccept={acceptCall}
        onDecline={declineCall}
        onEnd={endCall}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
      />
      {showWallpaperPicker && selectedId && (
        <WallpaperPicker
          wallpaper={wallpaper}
          onSelect={changeWallpaper}
          onReset={() => changeWallpaper(null)}
          onClose={() => setShowWallpaperPicker(false)}
        />
      )}

      {/* responsive helper: show mobile back button only under 768px */}
      <style>{`
        @media (max-width: 767px) {
          [data-mobile-back] { display: flex !important; }
        }
      `}</style>
    </div>
  );
}
