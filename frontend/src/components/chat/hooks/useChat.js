import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { getSocket } from "../services/socket";
import api from "../../../api/api";
export default function useChat() {
  const API_URL = import.meta.env.VITE_API_URL;
  const [draft, setDraft] = useState("");
  const [pendingImage, setPendingImage] = useState(null);
  const [pendingAudio, setPendingAudio] = useState(null);
  const [mobileView, setMobileView] = useState("list");
  const [conversations, setConversations] = useState([]);
  const [messagesByConv, setMessagesByConv] = useState({});
  const [loadingConv, setLoadingConv] = useState(false);
  const [typing, setTyping] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [unreadSnapshot, setUnreadSnapshot] = useState(0);
  const [pendingFile, setPendingFile] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const openRequestRef = useRef(0);
  const selectedIdRef = useRef(null);
  const currentUserIdRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const typingIndicatorTimeoutRef = useRef(null);
  const typingConversationRef = useRef(null);
  const processedUpdatesRef = useRef(new Set());

  const [currentUserId, setCurrentUserId] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      setCurrentUserId(payload.userId);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    selectedIdRef.current = selectedId;
    currentUserIdRef.current = currentUserId;
  }, [selectedId, currentUserId]);
  const markConversationSeen = useCallback(
    async (conversationId) => {
      try {
        const token = localStorage.getItem("token");

        if (!token || !conversationId) return;

        const res = await fetch(
          `${API_URL}/api/messages/conversation/${conversationId}/seen`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || "Failed to mark messages as seen");
        }
        setConversations((prev) =>
          prev.map((conv) =>
            String(conv._id) === String(conversationId)
              ? {
                  ...conv,
                  unreadCount: 0,
                }
              : conv,
          ),
        );

        if (data.messageIds?.length > 0) {
          const seenIds = new Set(data.messageIds);

          setMessagesByConv((prev) => ({
            ...prev,
            [conversationId]: (prev[conversationId] || []).map((message) =>
              seenIds.has(message._id)
                ? {
                    ...message,
                    seenBy: [...(message.seenBy || []), data.userId],
                  }
                : message,
            ),
          }));
        }
      } catch (err) {
        console.error("Mark conversation as seen error:", err);
      }
    },
    [API_URL],
  );

  useEffect(() => {
    const socket = getSocket();

    const setupSocket = () => {
      socket.on("user-typing", ({ conversationId, userId }) => {
        if (
          String(userId) === String(currentUserIdRef.current) ||
          String(conversationId) !== String(selectedIdRef.current)
        ) {
          return;
        }

        setTyping(true);
      });

      socket.on("user-stopped-typing", ({ conversationId, userId }) => {
        if (
          String(userId) === String(currentUserIdRef.current) ||
          String(conversationId) !== String(selectedIdRef.current)
        ) {
          return;
        }

        setTyping(false);
      });

      socket.on("receive-message", (message) => {
        const conversationId =
          typeof message.conversation === "string"
            ? message.conversation
            : message.conversation?._id || message.conversationId;

        if (!conversationId || !message._id) return;

        setMessagesByConv((prev) => {
          const currentMessages = prev[conversationId] || [];

          if (currentMessages.some((m) => m._id === message._id)) {
            return prev;
          }

          return {
            ...prev,
            [conversationId]: [...currentMessages, message],
          };
        });
        const senderId =
          typeof message.sender === "string"
            ? message.sender
            : message.sender?._id;

        if (
          selectedIdRef.current === conversationId &&
          String(senderId) !== String(currentUserIdRef.current)
        ) {
          markConversationSeen(conversationId);
        }
      });
      socket.on("conversation-updated", (message) => {
        console.log("[Nahj] Conversation updated:", message);
        const conversationId =
          typeof message.conversation === "string"
            ? message.conversation
            : message.conversation?._id;

        const messageId = String(message?._id || "");

        if (!conversationId || !messageId) return;

        // Prevent processing the same message more than once.
        if (processedUpdatesRef.current.has(messageId)) return;

        processedUpdatesRef.current.add(messageId);

        // Prevent the Set from growing indefinitely.
        if (processedUpdatesRef.current.size > 500) {
          const oldestId = processedUpdatesRef.current.values().next().value;
          processedUpdatesRef.current.delete(oldestId);
        }

        const senderId =
          typeof message.sender === "string"
            ? message.sender
            : message.sender?._id;

        const currentId = currentUserIdRef.current;

        const isIncoming =
          Boolean(senderId && currentId) &&
          String(senderId) !== String(currentId);

        const isCurrentlyOpen =
          String(selectedIdRef.current) === String(conversationId);

        setConversations((prev) =>
          prev.map((conv) =>
            String(conv._id) === String(conversationId)
              ? {
                  ...conv,
                  lastMessage: message,
                  updatedAt: message.createdAt || new Date(),
                  unreadCount:
                    isIncoming && !isCurrentlyOpen
                      ? (Number(conv.unreadCount) || 0) + 1
                      : Number(conv.unreadCount) || 0,
                }
              : conv,
          ),
        );
      });
      socket.on("message-deleted", (message) => {
        setMessagesByConv((prev) => ({
          ...prev,
          [message.conversation]: (prev[message.conversation] || []).filter(
            (m) => m._id !== message._id,
          ),
        }));
      });
      socket.on("message-reaction-updated", (data) => {
        const { messageId, conversationId, reactions } = data;

        setMessagesByConv((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] || []).map((message) =>
            message._id === messageId ? { ...message, reactions } : message,
          ),
        }));
      });
      socket.on("message-deleted", (data) => {
        const messageId = String(data._id);

        const conversationId =
          typeof data.conversation === "string"
            ? data.conversation
            : data.conversation?._id;

        if (!conversationId || !messageId) return;

        // Remove the deleted message from the chat.
        setMessagesByConv((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] || []).filter(
            (message) => String(message._id) !== messageId,
          ),
        }));

        const senderId = String(data.sender?._id || data.sender || "");
        const currentId = String(currentUserIdRef.current || "");

        const wasSeen = (data.seenBy || []).some(
          (user) => String(user?._id || user) === currentId,
        );

        // Only decrement when the deleted message was unread by this user.
        const wasUnread = senderId !== currentId && !wasSeen;

        setConversations((prev) =>
          prev.map((conv) => {
            if (String(conv._id) !== String(conversationId)) {
              return conv;
            }

            const lastMessageId = String(
              conv.lastMessage?._id || conv.lastMessage || "",
            );

            const isDeletedLastMessage =
              data.wasLastMessage ?? lastMessageId === messageId;

            return {
              ...conv,

              lastMessage: isDeletedLastMessage
                ? data.lastMessage || null
                : conv.lastMessage,

              unreadCount: wasUnread
                ? Math.max(0, (Number(conv.unreadCount) || 0) - 1)
                : Number(conv.unreadCount) || 0,
            };
          }),
        );
      });
      socket.on("messages-seen", (data) => {
        const { conversationId, messageIds, userId } = data;

        const seenIds = new Set(messageIds);

        setMessagesByConv((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] || []).map((message) => {
            if (!seenIds.has(message._id)) return message;

            const alreadySeen = (message.seenBy || []).some(
              (id) => String(id?._id || id) === String(userId),
            );

            if (alreadySeen) return message;

            return {
              ...message,
              seenBy: [...(message.seenBy || []), userId],
            };
          }),
        }));
        if (String(userId) === String(currentUserIdRef.current)) {
          setConversations((prev) =>
            prev.map((conversation) =>
              String(conversation._id) === String(conversationId)
                ? { ...conversation, unreadCount: 0 }
                : conversation,
            ),
          );
        }
      });
      socket.on("user-presence-updated", (data) => {
        const { userId, isOnline, lastSeen } = data;

        if (!userId) return;

        setConversations((prev) =>
          prev.map((conversation) => ({
            ...conversation,
            participants: (conversation.participants || []).map(
              (participant) => {
                const participantId =
                  typeof participant === "string"
                    ? participant
                    : participant?._id;

                if (String(participantId) !== String(userId)) {
                  return participant;
                }

                return {
                  ...participant,
                  isOnline,
                  lastSeen,
                };
              },
            ),
          })),
        );
      });
    };

    setupSocket();
    return () => {
      socket?.off("receive-message");
      socket?.off("conversation-updated");
      socket?.off("message-deleted");
      socket?.off("message-edited");
      socket?.off("message-reaction-updated");
      socket?.off("messages-seen");
      socket?.off("user-presence-updated");
      socket?.off("user-typing");
      socket?.off("user-stopped-typing");
    };
  }, [markConversationSeen]);

  // Notify the other participant when the current user is typing.
  useEffect(() => {
    const socket = getSocket();
    const hasDraft = Boolean(draft.trim());
    const previousConversation = typingConversationRef.current;

    // Stop the indicator in the previous conversation.
    if (
      previousConversation &&
      (previousConversation !== selectedId || !hasDraft)
    ) {
      socket.emit("stop-typing", {
        conversationId: previousConversation,
      });

      typingConversationRef.current = null;
    }

    // Start the indicator when the input first contains text.
    if (
      selectedId &&
      hasDraft &&
      typingConversationRef.current !== selectedId
    ) {
      socket.emit("typing", {
        conversationId: selectedId,
      });

      typingConversationRef.current = selectedId;
    }
  }, [draft, selectedId]);

  // Clean up typing when leaving the chat component.
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      if (typingIndicatorTimeoutRef.current) {
        clearTimeout(typingIndicatorTimeoutRef.current);
      }

      const conversationId = typingConversationRef.current;

      if (conversationId) {
        getSocket().emit("stop-typing", {
          conversationId,
        });
      }
    };
  }, []);

  const selectedConv = useMemo(
    () => conversations.find((c) => c._id === selectedId),
    [conversations, selectedId],
  );
  const messages = useMemo(
    () => messagesByConv[selectedId] || [],
    [messagesByConv, selectedId],
  );

  const loadConversations = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Authentication token not found");
      }

      const res = await fetch(`${API_URL}/api/conversations`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to load conversations");
      }

      if (!Array.isArray(data)) {
        throw new Error("Invalid conversations response");
      }

      setConversations(data);

      return data;
    } catch (err) {
      console.error("Load conversations error:", err);
      return null;
    }
  }, [API_URL]);

  const openConversation = useCallback(
    async (id) => {
      if (!id) return;

      const requestId = ++openRequestRef.current;

      setSelectedId(id);
      setTyping(false);
      clearTimeout(typingIndicatorTimeoutRef.current);
      localStorage.setItem("selectedConversationId", id);

      setMobileView("chat");
      setLoadingConv(true);
      setReplyingTo(null);
      setDraft("");
      setPendingImage(null);
      setPendingAudio(null);
      setPendingFile(null);

      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Authentication token not found");
        }

        const res = await fetch(`${API_URL}/api/messages/${id}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || "Failed to load messages");
        }

        if (!Array.isArray(data)) {
          throw new Error("Invalid messages response");
        }

        // Merge fetched messages with messages received through Socket.IO.
        // This prevents incoming messages from being overwritten.
        setMessagesByConv((prev) => {
          const existing = prev[id] || [];
          const merged = new Map();

          [...data, ...existing].forEach((message) => {
            if (message?._id) {
              merged.set(message._id, message);
            }
          });

          const sortedMessages = [...merged.values()].sort(
            (a, b) =>
              new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
          );

          return {
            ...prev,
            [id]: sortedMessages,
          };
        });

        // Only join if this is still the currently requested conversation.
        try {
          const socket = await getSocket();

          if (requestId === openRequestRef.current) {
            socket.emit("join-conversation", id);
          }
        } catch (socketError) {
          console.error("Socket connection error:", socketError);
        }
        if (requestId === openRequestRef.current) {
          await markConversationSeen(id);
        }
      } catch (err) {
        console.error("Open conversation error:", err);
      } finally {
        // An older request must not stop the loading state of a newer one.
        if (requestId === openRequestRef.current) {
          setLoadingConv(false);
        }
      }
    },
    [API_URL, markConversationSeen],
  );

  useEffect(() => {
    let cancelled = false;

    const initializeChat = async () => {
      await loadConversations();

      if (cancelled) return;
    };

    initializeChat();

    return () => {
      cancelled = true;
      openRequestRef.current += 1;
    };
  }, [loadConversations]);

  const sendMessage = async ({
  type = "text",
  text = "",
  image = null,
  audio = null,
  file = null,
  replyTo = null,
} = {}) => {
  const conversationId = selectedId;

  const imageFile =
    image && typeof image === "object" ? image.file : null;

  const imagePreview = imageFile ? image.preview : image;

  if (!conversationId || (!text.trim() && !image && !audio && !file)) {
    return false;
  }

  const tempId = imageFile
    ? `upload-${Date.now()}-${Math.random().toString(36).slice(2)}`
    : null;

  const updateUpload = (progress) => {
    if (!tempId) return;

    setMessagesByConv((prev) => ({
      ...prev,
      [conversationId]: (prev[conversationId] || []).map((message) =>
        message._id === tempId
          ? { ...message, uploadProgress: progress }
          : message,
      ),
    }));
  };

  if (imageFile) {
    const now = new Date();

    const optimisticMessage = {
      _id: tempId,
      conversation: conversationId,
      sender: currentUserId,
      type,
      text,
      image: imagePreview,
      time: now,
      createdAt: now.toISOString(),
      seenBy: [],
      reactions: [],
      uploadStatus: "uploading",
      uploadProgress: 0,
    };

    setMessagesByConv((prev) => ({
      ...prev,
      [conversationId]: [
        ...(prev[conversationId] || []),
        optimisticMessage,
      ],
    }));

    // Clear the composer immediately.
    setPendingImage(null);
    setDraft("");
    setReplyingTo(null);
  }

  try {
    const token = localStorage.getItem("token");
    let finalImage = imagePreview;

    if (imageFile) {
      const formData = new FormData();
      formData.append("image", imageFile, imageFile.name);

      const { data: upload } = await api.post(
        "/api/upload/image",
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          onUploadProgress: (event) => {
            if (!event.total) return;

            const progress = Math.min(
              95,
              Math.max(1, Math.round((event.loaded / event.total) * 95)),
            );

            updateUpload(progress);
          },
        },
      );

      if (!upload?.url) {
        throw new Error("Image upload returned no URL");
      }

      finalImage = upload.url;
      updateUpload(98);
    }

    const res = await fetch(`${API_URL}/api/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        conversationId,
        type,
        text,
        image: finalImage,
        audio: audio
          ? { url: audio.url, duration: audio.duration }
          : null,
        file: file
          ? {
              url: file.url,
              name: file.name,
              type: file.type,
              size: file.size,
            }
          : null,
        replyTo: replyTo || null,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || "Failed to send message");
    }

    const sentMessage = data.message || data.newMessage || data.data || data;

    if (sentMessage?._id) {
      setMessagesByConv((prev) => {
        const current = prev[conversationId] || [];

        return {
          ...prev,
          [conversationId]: [
            ...current.filter(
              (message) =>
                message._id !== tempId &&
                message._id !== sentMessage._id,
            ),
            sentMessage,
          ],
        };
      });

      setConversations((prev) =>
        prev.map((conv) =>
          conv._id === conversationId
            ? {
                ...conv,
                lastMessage: sentMessage,
                updatedAt: sentMessage.createdAt || new Date(),
              }
            : conv,
        ),
      );
    }

    setDraft("");
    setPendingImage(null);
    setPendingAudio(null);
    setPendingFile(null);
    setReplyingTo(null);

    return true;
  } catch (error) {
    console.error("Send message error:", error);

    if (tempId) {
      setMessagesByConv((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] || []).filter(
          (message) => message._id !== tempId,
        ),
      }));

      // Restore the image so the user can retry.
      setPendingImage(image);
      setDraft(text);
    }

    return false;
  }
};

  const editMessage = async (msgId, newText) => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Authentication token not found");
      }

      const res = await fetch(`${API_URL}/api/messages/${msgId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: newText,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to edit message");
      }

      const updatedMessage = data.message || data.data || data;

      const conversationId =
        typeof updatedMessage.conversation === "string"
          ? updatedMessage.conversation
          : updatedMessage.conversation?._id || selectedId;

      setMessagesByConv((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] || []).map((message) =>
          message._id === msgId ? updatedMessage : message,
        ),
      }));

      setConversations((prev) =>
        prev.map((conv) =>
          conv._id === conversationId &&
          (conv.lastMessage?._id === msgId || conv.lastMessage === msgId)
            ? { ...conv, lastMessage: updatedMessage }
            : conv,
        ),
      );

      return true;
    } catch (err) {
      console.error("Edit message error:", err);
      return false;
    }
  };

  const deleteMessage = async (msgId) => {
    try {
      const token = localStorage.getItem("token");

      await fetch(`${API_URL}/api/messages/${msgId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (err) {
      console.error(err);
    }
  };

  const reactToMessage = async (msgId, emoji) => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Authentication token not found");
      }

      const conversationId =
        Object.keys(messagesByConv).find((id) =>
          messagesByConv[id]?.some((message) => message._id === msgId),
        ) || selectedId;

      const res = await fetch(`${API_URL}/api/messages/${msgId}/reactions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ emoji }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to react to message");
      }

      const targetConversationId = data.conversationId || conversationId;

      setMessagesByConv((prev) => ({
        ...prev,
        [targetConversationId]: (prev[targetConversationId] || []).map(
          (message) =>
            message._id === msgId
              ? { ...message, reactions: data.reactions }
              : message,
        ),
      }));
    } catch (err) {
      console.error("React to message error:", err);
    }
  };

  const loadOlderMessages = () => {};
  const closeConversation = useCallback(() => {
    setSelectedId(null);
    setMobileView("list");
    setReplyingTo(null);
    setDraft("");
    setTyping(false);

    localStorage.removeItem("selectedConversationId");
  }, []);

  return {
    mobileView,
    setMobileView,
    currentUserId,

    conversations,
    selectedConv,
    selectedId,
    messages,

    draft,
    setDraft,

    pendingImage,
    setPendingImage,

    pendingAudio,
    setPendingAudio,

    pendingFile,
    setPendingFile,

    typing,
    replyingTo,
    loadingConv,
    loadingOlder,
    unreadSnapshot,

    openConversation,
    sendMessage,
    editMessage,
    deleteMessage,
    reactToMessage,
    loadOlderMessages,
    loadConversations,
    setReplyingTo,
    closeConversation,
  };
}
