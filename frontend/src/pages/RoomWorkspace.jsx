import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Users,
  LockKeyhole,
  Globe,
  BookOpen,
  GraduationCap,
  Check,
  X,
  UserMinus,
  LogOut,
  LoaderCircle,
  Settings,
  MessageCircle,
  Send,
  Megaphone,
  Trash2,
  Pencil,
  Clock3,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import api from "../api/api";
import Avatar from "../components/chat/components/Avatar.jsx";
import { getSocket } from "../components/chat/services/socket.js";

const getId = (value) => String(value?._id ?? value ?? "");

const formatPostDate = (value) => {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const time = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);

  if (isToday) return `Today at ${time}`;

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
};

export default function RoomWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [membership, setMembership] = useState(null);
  const [members, setMembers] = useState([]);
  const [requests, setRequests] = useState([]);

  const [loadedRoomId, setLoadedRoomId] = useState(null);
  const loading = loadedRoomId !== id;
  const [actionLoading, setActionLoading] = useState(null);

  const [pendingAccess, setPendingAccess] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [posts, setPosts] = useState([]);
  const [postsLoadedFor, setPostsLoadedFor] = useState(null);
  const postsLoading = membership?.status === "active" && postsLoadedFor !== id;

  const [postType, setPostType] = useState("discussion");
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [creatingPost, setCreatingPost] = useState(false);

  const [commentsByPost, setCommentsByPost] = useState({});
  const [expandedPostId, setExpandedPostId] = useState(null);
  const [commentsLoading, setCommentsLoading] = useState(null);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [submittingComment, setSubmittingComment] = useState(null);

  const [currentUserId, setCurrentUserId] = useState(null);
  const [postFilter, setPostFilter] = useState("all");
  const [mobileWorkspaceTab, setMobileWorkspaceTab] = useState("activity");

  const [editingPost, setEditingPost] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [showRoomSettings, setShowRoomSettings] = useState(false);
  const [savingRoomSettings, setSavingRoomSettings] = useState(false);
  const [deletingRoom, setDeletingRoom] = useState(false);
  const [showDeleteRoomConfirmation, setShowDeleteRoomConfirmation] =
    useState(false);
  const [deleteRoomConfirmation, setDeleteRoomConfirmation] = useState("");
  const [roomSettingsForm, setRoomSettingsForm] = useState({
    name: "",
    description: "",
    subject: "",
    university: "",
    visibility: "public",
    coverImage: "",
  });

  const isManager =
    membership?.status === "active" &&
    ["owner", "admin"].includes(membership.role);
  const isOwner = membership?.role === "owner";

  useEffect(() => {
    let cancelled = false;

    const fetchRoom = async () => {
      try {
        const { data } = await api.get(`/api/rooms/${id}`);

        const isManagerMember =
          data.membership?.status === "active" &&
          ["owner", "admin"].includes(data.membership.role);

        const [membersResponse, requestsResponse] = await Promise.all([
          api.get(`/api/rooms/${id}/members`),
          isManagerMember
            ? api.get(`/api/rooms/${id}/requests`)
            : Promise.resolve({ data: { requests: [] } }),
        ]);

        if (cancelled) return;

        setRoom(data.room);
        setMembership(data.membership);
        setMembers(membersResponse.data.members || []);
        setRequests(requestsResponse.data.requests || []);
        setPendingAccess(false);
        setAccessDenied(false);
      } catch (error) {
        if (cancelled) return;

        console.error("Load room error:", error);
        const requestStatus = error.response?.data?.membership?.status;

        setRoom(null);
        setMembership(null);
        setMembers([]);
        setRequests([]);

        if (error.response?.status === 403) {
          setPendingAccess(requestStatus === "pending");
          setAccessDenied(requestStatus !== "pending");
        } else if (error.response?.status === 404) {
          toast.error("Room not found");
          navigate("/rooms");
        } else {
          toast.error(error.response?.data?.message || "Failed to load room");
        }
      } finally {
        if (!cancelled) setLoadedRoomId(id);
      }
    };

    fetchRoom();

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  useEffect(() => {
    const socket = getSocket();

    const handleMembershipRemoved = ({ roomId } = {}) => {
      if (String(roomId) !== String(id)) return;
      toast.error("Your room membership has been removed");
      navigate("/rooms");
    };

    socket.on("room-membership-removed", handleMembershipRemoved);

    return () => {
      socket.off("room-membership-removed", handleMembershipRemoved);
    };
  }, [id, navigate]);

  useEffect(() => {
    if (loadedRoomId !== id || membership?.status !== "active") {
      return undefined;
    }

    let cancelled = false;

    const fetchPosts = async () => {
      try {
        const { data } = await api.get(`/api/rooms/${id}/posts`);
        if (!cancelled) setPosts(data.posts || []);
      } catch (error) {
        if (!cancelled) {
          toast.error(
            error.response?.data?.message || "Failed to load discussions",
          );
        }
      } finally {
        if (!cancelled) setPostsLoadedFor(id);
      }
    };

    fetchPosts();

    return () => {
      cancelled = true;
    };
  }, [id, loadedRoomId, membership?.status]);

  useEffect(() => {
    if (membership?.status !== "active") return undefined;

    const socket = getSocket();

    const handlePostCreated = ({ roomId, post }) => {
      if (String(roomId) !== String(id) || !post) return;

      setPosts((current) => {
        const exists = current.some((item) => item._id === post._id);
        const updated = exists
          ? current.map((item) => (item._id === post._id ? post : item))
          : [post, ...current];

        return updated.sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
        );
      });
    };

    const handlePostUpdated = ({ roomId, post }) => {
      if (String(roomId) !== String(id) || !post) return;
      setPosts((current) =>
        current.map((item) => (item._id === post._id ? post : item)),
      );
    };

    const handlePostDeleted = ({ roomId, postId }) => {
      if (String(roomId) !== String(id)) return;

      setPosts((current) => current.filter((item) => item._id !== postId));
      setCommentsByPost((current) => {
        const updated = { ...current };
        delete updated[postId];
        return updated;
      });
      setExpandedPostId((current) => (current === postId ? null : current));
    };

    const handleCommentCreated = ({ roomId, postId, comment }) => {
      if (String(roomId) !== String(id) || !comment) return;

      setCommentsByPost((current) => {
        if (!Object.hasOwn(current, postId)) return current;
        const existing = current[postId];
        if (existing.some((item) => item._id === comment._id)) return current;

        return {
          ...current,
          [postId]: [...existing, comment],
        };
      });

      setPosts((current) =>
        current.map((post) =>
          post._id === postId
            ? { ...post, commentCount: (post.commentCount || 0) + 1 }
            : post,
        ),
      );
    };

    const handleCommentDeleted = ({ roomId, postId, commentId }) => {
      if (String(roomId) !== String(id)) return;

      setCommentsByPost((current) => {
        if (!Object.hasOwn(current, postId)) return current;
        return {
          ...current,
          [postId]: current[postId].filter(
            (comment) => comment._id !== commentId,
          ),
        };
      });

      setPosts((current) =>
        current.map((post) =>
          post._id === postId
            ? {
                ...post,
                commentCount: Math.max(0, (post.commentCount || 0) - 1),
              }
            : post,
        ),
      );
    };

    socket.on("room-post-created", handlePostCreated);
    socket.on("room-post-updated", handlePostUpdated);
    socket.on("room-post-deleted", handlePostDeleted);
    socket.on("room-comment-created", handleCommentCreated);
    socket.on("room-comment-deleted", handleCommentDeleted);

    return () => {
      socket.off("room-post-created", handlePostCreated);
      socket.off("room-post-updated", handlePostUpdated);
      socket.off("room-post-deleted", handlePostDeleted);
      socket.off("room-comment-created", handleCommentCreated);
      socket.off("room-comment-deleted", handleCommentDeleted);
    };
  }, [id, membership?.status]);

  useEffect(() => {
    api
      .get("/api/users/me")
      .then(({ data }) => setCurrentUserId(String(data.user._id)))
      .catch((error) => console.error("Get current user error:", error));
  }, []);

  useEffect(() => {
    if (!editingPost) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !savingEdit) setEditingPost(null);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editingPost, savingEdit]);

  useEffect(() => {
    if (!showRoomSettings) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !savingRoomSettings && !deletingRoom) {
        if (showDeleteRoomConfirmation) {
          setShowDeleteRoomConfirmation(false);
          setDeleteRoomConfirmation("");
        } else {
          setShowRoomSettings(false);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    showRoomSettings,
    savingRoomSettings,
    deletingRoom,
    showDeleteRoomConfirmation,
  ]);

  const openRoomSettings = () => {
    setShowDeleteRoomConfirmation(false);
    setDeleteRoomConfirmation("");
    setRoomSettingsForm({
      name: room.name || "",
      description: room.description || "",
      subject: room.subject || "",
      university: room.university || "",
      visibility: room.visibility || "public",
      coverImage: room.coverImage || "",
    });
    setShowRoomSettings(true);
  };

  const handleSaveRoomSettings = async (event) => {
    event.preventDefault();

    if (savingRoomSettings) return;

    const name = roomSettingsForm.name.trim();
    if (name.length < 3 || name.length > 60) {
      toast.error("Room name must contain 3 to 60 characters");
      return;
    }

    try {
      setSavingRoomSettings(true);
      const { data } = await api.patch(`/api/rooms/${id}`, {
        name,
        description: roomSettingsForm.description.trim(),
        subject: roomSettingsForm.subject.trim(),
        university: roomSettingsForm.university.trim(),
        visibility: roomSettingsForm.visibility,
        coverImage: roomSettingsForm.coverImage.trim(),
      });

      setRoom(data.room);
      setShowRoomSettings(false);
      toast.success("Room settings updated");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to update room settings",
      );
    } finally {
      setSavingRoomSettings(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (deletingRoom) return;

    const expectedName = room?.name?.trim() || "";
    if (
      !expectedName ||
      deleteRoomConfirmation.trim() !== expectedName
    ) {
      return;
    }

    try {
      setDeletingRoom(true);
      await api.delete(`/api/rooms/${id}`);
      toast.success("Room deleted successfully");
      setShowRoomSettings(false);
      navigate("/rooms", { replace: true });
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to delete room",
      );
    } finally {
      setDeletingRoom(false);
    }
  };

  const refreshMembers = async () => {
    const { data } = await api.get(`/api/rooms/${id}/members`);
    setMembers(data.members || []);
  };

  const handleJoin = async () => {
    try {
      setActionLoading("join");
      const { data } = await api.post(`/api/rooms/${id}/join`);
      setMembership(data.membership);

      if (data.membership.status === "active") {
        setRoom((current) => ({
          ...current,
          memberCount: (current.memberCount || 0) + 1,
        }));
        await refreshMembers();
        toast.success("You joined the room");
      } else {
        setPendingAccess(true);
        toast.success("Your request has been sent");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to join room");
    } finally {
      setActionLoading(null);
    }
  };

  const handleLeave = async () => {
    if (!window.confirm("Are you sure you want to leave this room?")) return;

    try {
      setActionLoading("leave");
      await api.delete(`/api/rooms/${id}/leave`);
      toast.success("You left the room");
      navigate("/rooms");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to leave room");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemoveMember = async (member) => {
    const userName = member.user?.name || "this member";
    if (!window.confirm(`Remove ${userName} from this room?`)) return;

    try {
      setActionLoading(member._id);
      await api.delete(`/api/rooms/${id}/members/${member._id}`);
      setMembers((current) =>
        current.filter((item) => item._id !== member._id),
      );
      setRoom((current) => ({
        ...current,
        memberCount: Math.max(0, (current.memberCount || 0) - 1),
      }));
      toast.success(`${userName} removed from the room`);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to remove member");
    } finally {
      setActionLoading(null);
    }
  };

  const handleJoinRequest = async (request, action) => {
    try {
      setActionLoading(request._id);
      await api.patch(`/api/rooms/${id}/requests/${request._id}/${action}`);
      setRequests((current) =>
        current.filter((item) => item._id !== request._id),
      );

      if (action === "approve") {
        setRoom((current) => ({
          ...current,
          memberCount: (current.memberCount || 0) + 1,
        }));
        await refreshMembers();
        toast.success("Join request approved");
      } else {
        toast.success("Join request rejected");
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to process join request",
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleCreatePost = async (event) => {
    event.preventDefault();
    if (!postBody.trim() || creatingPost) return;

    try {
      setCreatingPost(true);
      const { data } = await api.post(`/api/rooms/${id}/posts`, {
        type: postType,
        title: postTitle.trim(),
        body: postBody.trim(),
      });

      setPosts((current) => {
        if (current.some((post) => post._id === data.post._id)) return current;
        return [data.post, ...current];
      });
      setPostTitle("");
      setPostBody("");
      toast.success(
        postType === "announcement"
          ? "Announcement published"
          : "Discussion posted",
      );
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to publish post");
    } finally {
      setCreatingPost(false);
    }
  };

  const openEditPost = (post) => {
    setEditingPost(post);
    setEditTitle(post.title || "");
    setEditBody(post.body || "");
  };

  const handleUpdatePost = async (event) => {
    event.preventDefault();
    if (!editingPost || !editBody.trim() || savingEdit) return;

    try {
      setSavingEdit(true);
      const { data } = await api.patch(
        `/api/rooms/${id}/posts/${editingPost._id}`,
        {
          title: editTitle.trim(),
          body: editBody.trim(),
        },
      );

      setPosts((current) =>
        current.map((post) =>
          post._id === data.post._id ? data.post : post,
        ),
      );
      setEditingPost(null);
      toast.success("Post updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update post");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleComments = async (postId) => {
    if (expandedPostId === postId) {
      setExpandedPostId(null);
      return;
    }

    setExpandedPostId(postId);
    if (commentsByPost[postId]) return;

    try {
      setCommentsLoading(postId);
      const { data } = await api.get(
        `/api/rooms/${id}/posts/${postId}/comments`,
      );
      setCommentsByPost((current) => ({
        ...current,
        [postId]: data.comments || [],
      }));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load comments");
    } finally {
      setCommentsLoading(null);
    }
  };

  const handleAddComment = async (event, postId) => {
    event.preventDefault();
    const body = (commentDrafts[postId] || "").trim();
    if (!body || submittingComment) return;

    try {
      setSubmittingComment(postId);
      await api.post(`/api/rooms/${id}/posts/${postId}/comments`, { body });
      setCommentDrafts((current) => ({
        ...current,
        [postId]: "",
      }));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to add comment");
    } finally {
      setSubmittingComment(null);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm("Delete this post and its comments?")) return;

    try {
      await api.delete(`/api/rooms/${id}/posts/${postId}`);
      setPosts((current) => current.filter((post) => post._id !== postId));
      setExpandedPostId((current) => (current === postId ? null : current));
      toast.success("Post deleted");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete post");
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      await api.delete(
        `/api/rooms/${id}/posts/${postId}/comments/${commentId}`,
      );
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete comment");
    }
  };

  const filteredPosts = posts.filter((post) =>
    postFilter === "all" ? true : post.type === postFilter,
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-brand-strong">
        <LoaderCircle size={30} className="animate-spin" />
      </div>
    );
  }

  if (pendingAccess || accessDenied) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center text-ink">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-md border border-line-strong bg-surface text-ink-2">
          <LockKeyhole size={27} />
        </div>
        <p className="text-xs font-semibold text-brand-strong">
          Study room
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">
          {pendingAccess ? "Request awaiting approval" : "Private room"}
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-6 text-ink-2">
          {pendingAccess
            ? "Your request has been sent. You will be able to join the discussion once a room manager approves it."
            : "This room is private. You need an approved membership to view its discussions and members."}
        </p>
        <button
          type="button"
          onClick={() => navigate("/rooms")}
          className="mt-7 inline-flex items-center gap-2 rounded-md border border-line-strong bg-raised px-4 py-3 text-sm font-medium text-ink transition hover:border-brand-strong/30 hover:bg-brand/10"
        >
          <ArrowLeft size={16} />
          Back to Study Rooms
        </button>
      </div>
    );
  }

  if (!room) return null;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto flex min-h-screen max-w-[1660px]">
        <main className="min-h-screen min-w-0 flex-1 border-x border-line pb-28 lg:pb-10">
          <header className="sticky top-14 lg:top-0 z-30 border-b border-line bg-canvas ">
            <div className="mx-auto flex h-[68px] max-w-[1280px] items-center gap-3 px-4 sm:px-6 lg:px-8">
              <button
                type="button"
                onClick={() => navigate("/rooms")}
                aria-label="Back to Study Rooms"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-ink-2 transition hover:bg-raised hover:text-ink"
              >
                <ArrowLeft size={19} />
              </button>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-ink-3">
                  Nahj · Study rooms
                </p>
                <h1 className="truncate text-sm font-semibold text-ink sm:text-base">
                  {room.name}
                </h1>
              </div>

              {membership?.status === "active" && (
                <span className="hidden items-center gap-1.5 rounded-full border border-brand-strong/15 bg-brand/7 px-3 py-1.5 text-xs font-medium capitalize text-brand-strong sm:inline-flex">
                  {membership.role === "owner" || membership.role === "admin" ? (
                    <ShieldCheck size={13} />
                  ) : (
                    <Check size={13} />
                  )}
                  {membership.role}
                </span>
              )}

              {isOwner && (
                <button
                  type="button"
                  onClick={openRoomSettings}
                  aria-label="Room settings"
                  title="Room settings"
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-ink-2 transition hover:border-brand-strong/25 hover:bg-brand/7 hover:text-brand-strong"
                >
                  <Settings size={16} />
                  <span className="hidden text-xs font-medium sm:inline">Settings</span>
                </button>
              )}

              {membership?.status === "active" && !isOwner && (
                <button
                  type="button"
                  onClick={handleLeave}
                  disabled={Boolean(actionLoading)}
                  className="hidden items-center gap-2 rounded-md border border-line-strong px-3 py-2 text-xs font-medium text-ink-2 transition hover:border-danger/25 hover:bg-danger/7 hover:text-danger disabled:opacity-40 sm:inline-flex"
                >
                  {actionLoading === "leave" ? (
                    <LoaderCircle size={14} className="animate-spin" />
                  ) : (
                    <LogOut size={14} />
                  )}
                  Leave room
                </button>
              )}
            </div>
          </header>

          <div className="mx-auto w-full max-w-[1280px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
            {/* Room overview */}
            <section className="relative border-b border-line pb-8">
              {room.coverImage && (
                <img
                  src={room.coverImage}
                  alt=""
                  className="mb-6 h-36 w-full rounded-md border border-line object-cover sm:h-48"
                />
              )}
              <div className="relative">
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
                  <span className="inline-flex items-center gap-1.5">
                    {room.visibility === "private" ? (
                      <LockKeyhole size={13} aria-hidden="true" />
                    ) : (
                      <Globe size={13} aria-hidden="true" />
                    )}
                    {room.visibility === "private" ? "Private room" : "Public room"}
                  </span>
                  {room.subject && <span className="font-medium text-ink-2">{room.subject}</span>}
                </p>

                <div className="mt-3 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0 max-w-2xl">
                    <h2 className="break-words font-serif text-3xl font-medium leading-tight text-ink sm:text-4xl">
                      {room.name}
                    </h2>
                    <p className="mt-3 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-ink-2 sm:text-base">
                      {room.description || "A shared space to study, ask questions, and exchange ideas."}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs text-ink-2">
                      {room.university && (
                        <span className="inline-flex items-center gap-2">
                          <GraduationCap size={15} className="text-ink-3" />
                          <span className="max-w-[230px] truncate">{room.university}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-2">
                        <Users size={14} className="text-ink-3" />
                        {room.memberCount ?? members.length} members
                      </span>
                      {room.createdBy && (
                        <span className="inline-flex items-center gap-2">
                          <span className="text-ink-3">Created by</span>
                          <span className="font-medium text-ink-2">
                            {room.createdBy.name || "Student"}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:min-w-[150px] sm:items-end">
                    {membership?.status === "active" ? (
                      <div className="flex w-full items-center gap-2 sm:hidden">
                        {!isOwner && (
                          <button
                            type="button"
                            onClick={handleLeave}
                            disabled={Boolean(actionLoading)}
                            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md border border-line-strong bg-black/15 px-4 text-xs font-medium text-ink-2 transition hover:border-danger/25 hover:text-danger disabled:opacity-40"
                          >
                            {actionLoading === "leave" ? (
                              <LoaderCircle size={14} className="animate-spin" />
                            ) : (
                              <LogOut size={14} />
                            )}
                            Leave room
                          </button>
                        )}
                        <span className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md border border-brand-strong/15 bg-brand/8 px-4 text-xs font-medium capitalize text-brand-strong">
                          <Check size={14} />
                          {membership.role}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleJoin}
                        disabled={Boolean(actionLoading)}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-brand px-5 text-sm font-semibold text-brand-ink transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                      >
                        {actionLoading === "join" ? (
                          <LoaderCircle size={16} className="animate-spin" />
                        ) : (
                          <Users size={16} />
                        )}
                        Join room
                      </button>
                    )}
                    {membership?.status === "pending" && (
                      <p className="text-center text-xs text-warning sm:text-right">
                        Your request is awaiting approval
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {membership?.status !== "active" ? (
              <section className="mt-6 rounded-md border border-line-strong bg-surface px-5 py-14 text-center sm:py-16">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-md border border-line-strong bg-surface text-ink-2">
                  <LockKeyhole size={23} />
                </div>
                <h3 className="mt-5 text-lg font-semibold text-ink">
                  {membership?.status === "pending"
                    ? "Your membership is pending"
                    : "Join the room to take part"}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-2">
                  {membership?.status === "pending"
                    ? "Once a room manager approves your request, discussions, announcements, and member activity will appear here."
                    : "Join this study room to access its discussions, ask questions, share useful resources, and meet other members."}
                </p>
              </section>
            ) : (
              <>
                {/* Mobile workspace switcher */}
                <div className="mt-6 grid grid-cols-2 gap-1 rounded-md border border-line-strong bg-surface p-1 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileWorkspaceTab("activity")}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-md px-3 text-xs font-semibold transition ${
                      mobileWorkspaceTab === "activity"
                        ? "bg-raised text-brand-strong "
                        : "text-ink-3 hover:text-ink"
                    }`}
                  >
                    <MessageCircle size={15} />
                    Activity
                    <span className="rounded-full bg-black/20 px-1.5 py-0.5 text-xs">
                      {posts.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileWorkspaceTab("people")}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-md px-3 text-xs font-semibold transition ${
                      mobileWorkspaceTab === "people"
                        ? "bg-raised text-brand-strong "
                        : "text-ink-3 hover:text-ink"
                    }`}
                  >
                    <Users size={15} />
                    People
                    <span className="rounded-full bg-black/20 px-1.5 py-0.5 text-xs">
                      {members.length}
                    </span>
                    {isManager && requests.length > 0 && (
                      <span className="h-1.5 w-1.5 rounded-full bg-warning" />
                    )}
                  </button>
                </div>

                <div className="mt-5 grid grid-cols-1 items-start gap-6 lg:mt-7 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_350px]">
                  {/* Activity column */}
                  <div
                    className={`min-w-0 space-y-5 ${
                      mobileWorkspaceTab === "activity" ? "block" : "hidden"
                    } lg:block`}
                  >
                    {/* Post composer */}
                    <section className="overflow-hidden rounded-md border border-line-strong bg-surface ">
                      <div className="border-b border-line px-5 py-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-brand-strong/10 bg-brand/7 text-brand-strong">
                            <Sparkles size={17} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-semibold text-ink">
                              Start a conversation
                            </h3>
                            <p className="mt-0.5 text-xs text-ink-3">
                              Share a question, an idea, or a useful update.
                            </p>
                          </div>
                          {isManager && (
                            <div className="hidden rounded-full border border-line-strong bg-black/10 p-1 sm:flex">
                              <button
                                type="button"
                                onClick={() => setPostType("discussion")}
                                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                                  postType === "discussion"
                                    ? "bg-raised text-brand-strong"
                                    : "text-ink-3 hover:text-ink"
                                }`}
                              >
                                Discussion
                              </button>
                              <button
                                type="button"
                                onClick={() => setPostType("announcement")}
                                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                                  postType === "announcement"
                                    ? "bg-warning/15 text-warning"
                                    : "text-ink-3 hover:text-ink"
                                }`}
                              >
                                Announcement
                              </button>
                            </div>
                          )}
                        </div>

                        {isManager && (
                          <div className="mt-4 flex rounded-md border border-line-strong bg-black/10 p-1 sm:hidden">
                            <button
                              type="button"
                              onClick={() => setPostType("discussion")}
                              className={`flex-1 rounded-md py-2 text-xs font-medium transition ${
                                postType === "discussion"
                                  ? "bg-raised text-brand-strong"
                                  : "text-ink-3"
                              }`}
                            >
                              Discussion
                            </button>
                            <button
                              type="button"
                              onClick={() => setPostType("announcement")}
                              className={`flex-1 rounded-md py-2 text-xs font-medium transition ${
                                postType === "announcement"
                                  ? "bg-warning/15 text-warning"
                                  : "text-ink-3"
                              }`}
                            >
                              Announcement
                            </button>
                          </div>
                        )}
                      </div>

                      <form onSubmit={handleCreatePost} className="p-4 sm:p-6">
                        {postType === "announcement" && isManager && (
                          <input
                            value={postTitle}
                            onChange={(event) => setPostTitle(event.target.value)}
                            maxLength={150}
                            placeholder="Announcement title (optional)"
                            className="mb-3 min-h-11 w-full rounded-md border border-line-strong bg-canvas px-4 text-sm text-ink outline-none transition placeholder:text-ink-3 focus:border-warning/40 focus:ring-2 focus:ring-warning/7"
                          />
                        )}
                        <textarea
                          value={postBody}
                          onChange={(event) => setPostBody(event.target.value)}
                          rows={4}
                          maxLength={5000}
                          required
                          placeholder={
                            postType === "announcement"
                              ? "Write an update for everyone in this room..."
                              : "What are you working on or curious about?"
                          }
                          className="min-h-[118px] w-full resize-y rounded-md border border-line-strong bg-canvas px-4 py-3.5 text-sm leading-6 text-ink outline-none transition placeholder:text-ink-3 focus:border-brand-strong/40 focus:ring-2 focus:ring-brand-strong/6"
                        />
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                          <span className="text-xs tabular-nums text-ink-3">
                            {postBody.length.toLocaleString()}/5,000
                          </span>
                          <button
                            type="submit"
                            disabled={creatingPost || !postBody.trim()}
                            className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              postType === "announcement"
                                ? "bg-warning text-brand-ink hover:bg-warning"
                                : "bg-brand text-brand-ink hover:bg-brand-strong"
                            }`}
                          >
                            {creatingPost ? (
                              <LoaderCircle size={15} className="animate-spin" />
                            ) : postType === "announcement" ? (
                              <Megaphone size={15} />
                            ) : (
                              <Send size={15} />
                            )}
                            {creatingPost
                              ? "Publishing"
                              : postType === "announcement"
                                ? "Publish update"
                                : "Share with room"}
                          </button>
                        </div>
                      </form>
                    </section>

                    {/* Activity heading and filters */}
                    <section className="space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                          <h3 className="mt-1 text-xl font-semibold tracking-tight text-ink">
                            Room activity
                          </h3>
                        </div>
                        <div className="flex max-w-full gap-1 overflow-x-auto rounded-md border border-line-strong bg-surface p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                          {[
                            { value: "all", label: "All posts" },
                            { value: "discussion", label: "Discussions" },
                            { value: "announcement", label: "Updates" },
                          ].map((filter) => (
                            <button
                              key={filter.value}
                              type="button"
                              onClick={() => setPostFilter(filter.value)}
                              className={`shrink-0 rounded-md px-3 py-2.5 text-xs font-medium transition ${
                                postFilter === filter.value
                                  ? "bg-raised text-brand-strong "
                                  : "text-ink-3 hover:text-ink"
                              }`}
                            >
                              {filter.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {postsLoading ? (
                        <div className="flex min-h-48 items-center justify-center rounded-md border border-line bg-surface">
                          <LoaderCircle size={24} className="animate-spin text-brand-strong" />
                        </div>
                      ) : filteredPosts.length === 0 ? (
                        <div className="rounded-md border border-dashed border-line-strong bg-surface px-5 py-14 text-center sm:py-16">
                          <div className="mx-auto grid h-14 w-14 place-items-center rounded-md border border-line-strong bg-surface text-ink-3">
                            {posts.length === 0 ? (
                              <MessageCircle size={23} />
                            ) : (
                              <BookOpen size={23} />
                            )}
                          </div>
                          <h4 className="mt-5 text-sm font-semibold text-ink">
                            {posts.length === 0
                              ? "The first post is yours to make"
                              : "Nothing in this category yet"}
                          </h4>
                          <p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-ink-3">
                            {posts.length === 0
                              ? "Start with a question, share what you are learning, or post something that could help another member."
                              : "Choose another filter to see the rest of the room activity."}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {filteredPosts.map((post) => {
                            const authorId = getId(post.author);
                            const isPostAuthor =
                              Boolean(currentUserId) &&
                              authorId === String(currentUserId);
                            const canEditPost =
                              isManager ||
                              (post.type === "discussion" && isPostAuthor);
                            // The API allows an author to delete their own announcement too.
                            const canDeletePost = isManager || isPostAuthor;
                            const comments = commentsByPost[post._id] || [];
                            const commentsOpen = expandedPostId === post._id;
                            return (
                              <article
                                key={post._id}
                                className={`overflow-hidden rounded-md border bg-surface transition-colors ${
                                  post.type === "announcement"
                                    ? "border-warning/15"
                                    : "border-line hover:border-line-strong"
                                }`}
                              >
                                {post.type === "announcement" && (
                                  <div className="flex items-center gap-2 border-b border-warning/10 bg-warning/6 px-5 py-2.5 text-xs font-semibold text-warning sm:px-6">
                                    <Megaphone size={13} />
                                    Room announcement
                                  </div>
                                )}

                                <div className="p-4 sm:p-5 sm:px-6">
                                  <div className="flex items-start gap-3">
                                    <Avatar
                                      avatar={post.author?.avatar}
                                      name={post.author?.name || "Student"}
                                    />

                                    <div className="min-w-0 flex-1 pt-0.5">
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <p className="max-w-full truncate text-sm font-semibold text-ink">
                                          {post.author?.name || "Student"}
                                        </p>
                                        {post.author?.username && (
                                          <span className="truncate text-xs text-ink-3">
                                            @{post.author.username}
                                          </span>
                                        )}
                                      </div>
                                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
                                        <span className="inline-flex items-center gap-1">
                                          <Clock3 size={11} />
                                          {formatPostDate(post.createdAt)}
                                        </span>
                                        {post.author?.university && (
                                          <>
                                            <span className="text-ink-3">·</span>
                                            <span className="max-w-[180px] truncate">
                                              {post.author.university}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-1">
                                      {post.type !== "announcement" && (
                                        <span className="hidden items-center gap-1.5 rounded-full border border-brand-strong/10 bg-brand/6 px-2.5 py-1 text-xs font-medium text-ink-3 sm:inline-flex">
                                          <MessageCircle size={11} />
                                          Discussion
                                        </span>
                                      )}
                                      {canEditPost && (
                                        <button
                                          type="button"
                                          onClick={() => openEditPost(post)}
                                          title="Edit post"
                                          aria-label="Edit post"
                                          className="grid h-9 w-9 place-items-center rounded-md text-ink-3 transition hover:bg-raised hover:text-brand-strong"
                                        >
                                          <Pencil size={15} />
                                        </button>
                                      )}
                                      {canDeletePost && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeletePost(post._id)}
                                          title="Delete post"
                                          aria-label="Delete post"
                                          className="grid h-9 w-9 place-items-center rounded-md text-ink-3 transition hover:bg-danger/8 hover:text-danger"
                                        >
                                          <Trash2 size={15} />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {post.title && (
                                    <h4 className="mt-5 text-base font-semibold leading-6 text-ink sm:text-base">
                                      {post.title}
                                    </h4>
                                  )}
                                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-[1.85] text-ink-2 sm:text-sm">
                                    {post.body}
                                  </p>

                                  <div className="mt-5 flex items-center justify-between border-t border-line pt-3">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleComments(post._id)}
                                      aria-expanded={commentsOpen}
                                      className={`inline-flex min-h-9 items-center gap-2 rounded-md px-2.5 text-xs font-medium transition ${
                                        commentsOpen
                                          ? "bg-brand/8 text-brand-strong"
                                          : "text-ink-3 hover:bg-surface hover:text-ink"
                                      }`}
                                    >
                                      <MessageCircle size={15} />
                                      {post.commentCount || 0} comments
                                    </button>
                                    <span className="text-xs text-ink-3">
                                      {post.type === "announcement" ? "Official update" : "Room discussion"}
                                    </span>
                                  </div>
                                </div>

                                {commentsOpen && (
                                  <div className="border-t border-line bg-surface px-4 py-4 sm:px-6 sm:py-5">
                                    {commentsLoading === post._id ? (
                                      <div className="flex justify-center py-6">
                                        <LoaderCircle size={20} className="animate-spin text-brand-strong" />
                                      </div>
                                    ) : comments.length === 0 ? (
                                      <p className="py-4 text-center text-xs text-ink-3">
                                        No comments yet. Add the first reply.
                                      </p>
                                    ) : (
                                      <div className="space-y-4">
                                        {comments.map((comment) => {
                                          const commentAuthorId = getId(comment.author);
                                          const canDeleteComment =
                                            isManager ||
                                            (Boolean(currentUserId) &&
                                              commentAuthorId === String(currentUserId));

                                          return (
                                            <div
                                              key={comment._id}
                                              className="flex items-start gap-2.5 sm:gap-3"
                                            >
                                              <Avatar
                                                avatar={comment.author?.avatar}
                                                name={comment.author?.name || "Student"}
                                              />
                                              <div className="min-w-0 flex-1 rounded-md border border-line bg-surface px-3.5 py-3 sm:px-4">
                                                <div className="flex items-start justify-between gap-3">
                                                  <div className="min-w-0">
                                                    <p className="truncate text-xs font-semibold text-ink">
                                                      {comment.author?.name || "Student"}
                                                    </p>
                                                    <p className="mt-0.5 text-xs text-ink-3">
                                                      {formatPostDate(comment.createdAt)}
                                                    </p>
                                                  </div>
                                                  {canDeleteComment && (
                                                    <button
                                                      type="button"
                                                      onClick={() => handleDeleteComment(post._id, comment._id)}
                                                      title="Delete comment"
                                                      aria-label="Delete comment"
                                                      className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-ink-3 transition hover:bg-danger/8 hover:text-danger"
                                                    >
                                                      <Trash2 size={13} />
                                                    </button>
                                                  )}
                                                </div>
                                                <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-6 text-ink-2">
                                                  {comment.body}
                                                </p>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}

                                    <form
                                      onSubmit={(event) => handleAddComment(event, post._id)}
                                      className="mt-4 flex items-center gap-2"
                                    >
                                      <input
                                        value={commentDrafts[post._id] || ""}
                                        onChange={(event) =>
                                          setCommentDrafts((current) => ({
                                            ...current,
                                            [post._id]: event.target.value,
                                          }))
                                        }
                                        maxLength={2000}
                                        placeholder="Write a thoughtful reply..."
                                        className="min-h-11 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-3.5 text-xs text-ink outline-none transition placeholder:text-ink-3 focus:border-brand-strong/35 sm:px-4"
                                      />
                                      <button
                                        type="submit"
                                        disabled={
                                          submittingComment === post._id ||
                                          !(commentDrafts[post._id] || "").trim()
                                        }
                                        aria-label="Send comment"
                                        className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-brand text-brand-ink transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-35"
                                      >
                                        {submittingComment === post._id ? (
                                          <LoaderCircle size={16} className="animate-spin" />
                                        ) : (
                                          <Send size={15} />
                                        )}
                                      </button>
                                    </form>
                                  </div>
                                )}
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>

                  {/* People column */}
                  <aside
                    className={`min-w-0 space-y-5 ${
                      mobileWorkspaceTab === "people" ? "block" : "hidden"
                    } lg:block`}
                  >
                    {isManager && requests.length > 0 && (
                      <section className="overflow-hidden rounded-md border border-warning/15 bg-surface">
                        <div className="flex items-center justify-between border-b border-warning/10 px-5 py-4">
                          <div>
                            <p className="text-xs font-semibold text-warning/75">
                              Needs attention
                            </p>
                            <h3 className="mt-1 text-sm font-semibold text-ink">
                              Join requests
                            </h3>
                          </div>
                          <span className="grid h-8 min-w-8 place-items-center rounded-full bg-warning/10 px-2 text-xs font-semibold text-warning">
                            {requests.length}
                          </span>
                        </div>

                        <div className="divide-y divide-line">
                          {requests.map((request) => (
                            <div key={request._id} className="p-4 sm:p-5">
                              <div className="flex items-center gap-3">
                                <Avatar
                                  avatar={request.user?.avatar}
                                  name={request.user?.name || "Student"}
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-semibold text-ink">
                                    {request.user?.name || "Student"}
                                  </p>
                                  <p className="mt-0.5 truncate text-xs text-ink-3">
                                    {request.user?.university || "Student"}
                                  </p>
                                </div>
                              </div>
                              <div className="mt-3 grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleJoinRequest(request, "approve")}
                                  disabled={Boolean(actionLoading)}
                                  className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-brand/12 px-2 text-xs font-semibold text-brand-strong transition hover:bg-brand/20 disabled:opacity-40"
                                >
                                  {actionLoading === request._id ? (
                                    <LoaderCircle size={13} className="animate-spin" />
                                  ) : (
                                    <Check size={13} />
                                  )}
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleJoinRequest(request, "reject")}
                                  disabled={Boolean(actionLoading)}
                                  className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-raised px-2 text-xs font-medium text-ink-2 transition hover:bg-danger/9 hover:text-danger disabled:opacity-40"
                                >
                                  <X size={13} />
                                  Decline
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    <section className="overflow-hidden rounded-md border border-line-strong bg-surface">
                      <div className="flex items-center justify-between border-b border-line px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="grid h-9 w-9 place-items-center rounded-md bg-brand/7 text-brand-strong">
                            <Users size={16} />
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-ink">People</h3>
                            <p className="mt-0.5 text-xs text-ink-3">
                              Members of this room
                            </p>
                          </div>
                        </div>
                        <span className="rounded-full border border-line-strong bg-black/10 px-2.5 py-1 text-xs font-medium tabular-nums text-ink-2">
                          {members.length}
                        </span>
                      </div>

                      {members.length === 0 ? (
                        <p className="px-5 py-10 text-center text-xs text-ink-3">
                          No members found.
                        </p>
                      ) : (
                        <div className="max-h-[560px] divide-y divide-line overflow-y-auto">
                          {members.map((member) => {
                            const canRemove = isOwner
                              ? member.role !== "owner"
                              : membership?.role === "admin" &&
                                member.role === "member";
                            const memberUserId = getId(member.user);

                            return (
                              <div
                                key={member._id}
                                className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-surface"
                              >
                                <button
                                  type="button"
                                  onClick={() => navigate(`/profile/${memberUserId}`)}
                                  className="shrink-0 rounded-full outline-none ring-brand-strong/30 transition focus-visible:ring-2"
                                  aria-label={`Open ${member.user?.name || "member"}'s profile`}
                                >
                                  <Avatar
                                    avatar={member.user?.avatar}
                                    name={member.user?.name || "Student"}
                                  />
                                </button>
                                <div className="min-w-0 flex-1">
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/profile/${memberUserId}`)}
                                    className="block max-w-full truncate text-left text-xs font-semibold text-ink transition hover:text-brand-strong"
                                  >
                                    {member.user?.name || "Student"}
                                  </button>
                                  <p className="mt-1 flex items-center gap-1.5 text-xs capitalize text-ink-3">
                                    {member.role === "owner" && (
                                      <ShieldCheck size={11} className="text-warning/80" />
                                    )}
                                    {member.role}
                                  </p>
                                </div>
                                {canRemove && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveMember(member)}
                                    disabled={Boolean(actionLoading)}
                                    title="Remove member"
                                    aria-label={`Remove ${member.user?.name || "member"}`}
                                    className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-ink-3 transition hover:bg-danger/8 hover:text-danger disabled:opacity-40"
                                  >
                                    {actionLoading === member._id ? (
                                      <LoaderCircle size={14} className="animate-spin" />
                                    ) : (
                                      <UserMinus size={15} />
                                    )}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {isManager && (
                      <div className="flex items-start gap-3 rounded-md border border-line bg-surface p-4">
                        <Settings size={16} className="mt-0.5 shrink-0 text-brand-strong/75" />
                        <p className="text-xs leading-5 text-ink-3">
                          You can review membership requests and manage who has access to this room.
                        </p>
                      </div>
                    )}
                  </aside>
                </div>
              </>
            )}
          </div>
        </main>

      </div>

      {/* Owner-only room settings dialog */}
      {showRoomSettings && isOwner && (
        <div
          className="fixed inset-0 z-[75] flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !savingRoomSettings &&
              !deletingRoom
            ) {
              setShowRoomSettings(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="room-settings-title"
            className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-md border border-line-strong bg-surface sm:max-w-[680px] sm:rounded-md"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4 sm:px-6">
              <div>
                <p className="text-xs font-semibold text-brand-strong/75">
                  Room administration
                </p>
                <h2
                  id="room-settings-title"
                  className="mt-1 text-base font-semibold text-ink"
                >
                  Room settings
                </h2>
                <p className="mt-1 text-xs text-ink-3">
                  Update the information members see about this room.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRoomSettings(false)}
                disabled={savingRoomSettings || deletingRoom}
                aria-label="Close room settings"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-ink-3 transition hover:bg-raised hover:text-ink disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSaveRoomSettings}
              className="min-h-0 flex-1 overflow-y-auto"
            >
              <div className="space-y-5 p-5 sm:p-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="room-settings-name"
                      className="mb-2 block text-xs font-medium text-ink-2"
                    >
                      Room name
                    </label>
                    <input
                      id="room-settings-name"
                      value={roomSettingsForm.name}
                      onChange={(event) =>
                        setRoomSettingsForm((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                      minLength={3}
                      maxLength={60}
                      required
                      className="min-h-11 w-full rounded-md border border-line-strong bg-canvas px-4 text-sm text-ink outline-none transition placeholder:text-ink-3 focus:border-brand-strong/40 focus:ring-2 focus:ring-brand-strong/6"
                    />
                    <p className="mt-1.5 text-right text-xs tabular-nums text-ink-3">
                      {roomSettingsForm.name.length}/60
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="room-settings-description"
                      className="mb-2 block text-xs font-medium text-ink-2"
                    >
                      Description
                    </label>
                    <textarea
                      id="room-settings-description"
                      value={roomSettingsForm.description}
                      onChange={(event) =>
                        setRoomSettingsForm((current) => ({
                          ...current,
                          description: event.target.value,
                        }))
                      }
                      rows={4}
                      maxLength={500}
                      className="min-h-[108px] w-full resize-y rounded-md border border-line-strong bg-canvas px-4 py-3 text-sm leading-6 text-ink outline-none transition placeholder:text-ink-3 focus:border-brand-strong/40 focus:ring-2 focus:ring-brand-strong/6"
                      placeholder="What is this room for?"
                    />
                    <p className="mt-1.5 text-right text-xs tabular-nums text-ink-3">
                      {roomSettingsForm.description.length}/500
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="room-settings-subject"
                      className="mb-2 block text-xs font-medium text-ink-2"
                    >
                      Subject
                    </label>
                    <input
                      id="room-settings-subject"
                      value={roomSettingsForm.subject}
                      onChange={(event) =>
                        setRoomSettingsForm((current) => ({
                          ...current,
                          subject: event.target.value,
                        }))
                      }
                      maxLength={100}
                      className="min-h-11 w-full rounded-md border border-line-strong bg-canvas px-4 text-sm text-ink outline-none transition focus:border-brand-strong/40"
                      placeholder="e.g. Mathematics"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="room-settings-university"
                      className="mb-2 block text-xs font-medium text-ink-2"
                    >
                      University
                    </label>
                    <input
                      id="room-settings-university"
                      value={roomSettingsForm.university}
                      onChange={(event) =>
                        setRoomSettingsForm((current) => ({
                          ...current,
                          university: event.target.value,
                        }))
                      }
                      maxLength={150}
                      className="min-h-11 w-full rounded-md border border-line-strong bg-canvas px-4 text-sm text-ink outline-none transition focus:border-brand-strong/40"
                      placeholder="e.g. University of Blida 1"
                    />
                  </div>
                </div>

                <fieldset>
                  <legend className="mb-2 block text-xs font-medium text-ink-2">
                    Room visibility
                  </legend>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() =>
                        setRoomSettingsForm((current) => ({
                          ...current,
                          visibility: "public",
                        }))
                      }
                      aria-pressed={roomSettingsForm.visibility === "public"}
                      className={`flex min-h-[76px] items-start gap-3 rounded-md border p-3 text-left transition ${
                        roomSettingsForm.visibility === "public"
                          ? "border-brand-strong/35 bg-brand/7"
                          : "border-line-strong bg-canvas hover:border-line-strong"
                      }`}
                    >
                      <Globe
                        size={17}
                        className={
                          roomSettingsForm.visibility === "public"
                            ? "mt-0.5 text-brand-strong"
                            : "mt-0.5 text-ink-3"
                        }
                      />
                      <span>
                        <span className="block text-xs font-semibold text-ink">
                          Public
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-ink-3">
                          Anyone can discover and request to join.
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRoomSettingsForm((current) => ({
                          ...current,
                          visibility: "private",
                        }))
                      }
                      aria-pressed={roomSettingsForm.visibility === "private"}
                      className={`flex min-h-[76px] items-start gap-3 rounded-md border p-3 text-left transition ${
                        roomSettingsForm.visibility === "private"
                          ? "border-brand-strong/35 bg-brand/7"
                          : "border-line-strong bg-canvas hover:border-line-strong"
                      }`}
                    >
                      <LockKeyhole
                        size={17}
                        className={
                          roomSettingsForm.visibility === "private"
                            ? "mt-0.5 text-brand-strong"
                            : "mt-0.5 text-ink-3"
                        }
                      />
                      <span>
                        <span className="block text-xs font-semibold text-ink">
                          Private
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-ink-3">
                          Only approved members can access the room.
                        </span>
                      </span>
                    </button>
                  </div>
                  {roomSettingsForm.visibility !== room.visibility && (
                    <p className="mt-2 text-xs leading-5 text-warning/80">
                      Changing visibility affects who can discover or access this room.
                    </p>
                  )}
                </fieldset>

                <div>
                  <label
                    htmlFor="room-settings-cover"
                    className="mb-2 block text-xs font-medium text-ink-2"
                  >
                    Cover image URL
                  </label>
                  <input
                    id="room-settings-cover"
                    type="text"
                    value={roomSettingsForm.coverImage}
                    onChange={(event) =>
                      setRoomSettingsForm((current) => ({
                        ...current,
                        coverImage: event.target.value,
                      }))
                    }
                    className="min-h-11 w-full rounded-md border border-line-strong bg-canvas px-4 text-sm text-ink outline-none transition placeholder:text-ink-3 focus:border-brand-strong/40"
                    placeholder="https://example.com/cover.jpg"
                    autoComplete="url"
                  />
                  <p className="mt-1.5 text-xs leading-5 text-ink-3">
                    Paste a direct image link. Leave empty to use the default room background.
                  </p>
                  {roomSettingsForm.coverImage.trim() && (
                    <div className="relative mt-3 h-28 overflow-hidden rounded-md border border-line-strong bg-canvas sm:h-36">
                      <img
                        src={roomSettingsForm.coverImage.trim()}
                        alt="Room cover preview"
                        className="h-full w-full object-cover"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>

              <section className="mx-5 mb-5 rounded-md border border-danger/20 bg-danger/4 p-4 sm:mx-6 sm:mb-6 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-danger/15 bg-danger/8 text-danger">
                      <Trash2 size={16} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-danger">
                        Delete this room
                      </h3>
                      <p className="mt-1 text-xs leading-5 text-ink-2">
                        Permanently delete this room, its discussions, comments,
                        and memberships. This action cannot be undone.
                      </p>
                    </div>
                  </div>

                  {!showDeleteRoomConfirmation && (
                    <button
                      type="button"
                      onClick={() => setShowDeleteRoomConfirmation(true)}
                      disabled={savingRoomSettings || deletingRoom}
                      className="min-h-10 shrink-0 rounded-md border border-danger/25 px-3.5 text-xs font-semibold text-danger transition hover:border-danger/45 hover:bg-danger/8 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Delete room
                    </button>
                  )}
                </div>

                {showDeleteRoomConfirmation && (
                  <div className="mt-4 border-t border-danger/10 pt-4">
                    <p className="text-xs leading-5 text-ink-2">
                      To confirm, type{" "}
                      <span className="font-semibold text-ink">
                        {room.name}
                      </span>{" "}
                      below.
                    </p>
                    <input
                      type="text"
                      value={deleteRoomConfirmation}
                      onChange={(event) =>
                        setDeleteRoomConfirmation(event.target.value)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.preventDefault();
                      }}
                      disabled={deletingRoom}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={room.name}
                      aria-label="Type the room name to confirm deletion"
                      className="mt-3 min-h-11 w-full rounded-md border border-danger/20 bg-canvas px-4 text-sm text-ink outline-none transition placeholder:text-ink-3 focus:border-danger/50 focus:ring-2 focus:ring-danger/6 disabled:opacity-50"
                    />
                    <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setShowDeleteRoomConfirmation(false);
                          setDeleteRoomConfirmation("");
                        }}
                        disabled={deletingRoom}
                        className="min-h-10 rounded-md border border-line-strong px-4 text-xs font-medium text-ink-2 transition hover:bg-surface hover:text-ink disabled:opacity-40"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteRoom}
                        disabled={
                          deletingRoom ||
                          deleteRoomConfirmation.trim() !== room.name.trim()
                        }
                        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-danger px-4 text-xs font-semibold text-ink transition hover:bg-danger disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {deletingRoom ? (
                          <LoaderCircle size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                        {deletingRoom ? "Deleting room" : "Permanently delete"}
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-line bg-surface px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  onClick={() => setShowRoomSettings(false)}
                  disabled={savingRoomSettings || deletingRoom}
                  className="min-h-11 rounded-md border border-line-strong px-4 text-xs font-medium text-ink-2 transition hover:bg-surface hover:text-ink disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    savingRoomSettings ||
                    deletingRoom ||
                    showDeleteRoomConfirmation ||
                    roomSettingsForm.name.trim().length < 3
                  }
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-brand px-5 text-xs font-semibold text-brand-ink transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {savingRoomSettings ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <Check size={15} />
                  )}
                  {savingRoomSettings ? "Saving settings" : "Save settings"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Edit post dialog */}
      {editingPost && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingEdit) {
              setEditingPost(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-room-post-title"
            className="max-h-[92dvh] w-full overflow-y-auto rounded-t-md border border-line-strong bg-surface sm:max-w-[600px] sm:rounded-md"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
              <div>
                <p className="text-xs font-semibold text-brand-strong/75">
                  Room activity
                </p>
                <h2 id="edit-room-post-title" className="mt-1 text-base font-semibold text-ink">
                  Edit post
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                disabled={savingEdit}
                aria-label="Close edit dialog"
                className="grid h-9 w-9 place-items-center rounded-md text-ink-3 transition hover:bg-raised hover:text-ink disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdatePost} className="space-y-4 p-5 sm:p-6">
              <div>
                <label htmlFor="edit-post-title" className="mb-2 block text-xs font-medium text-ink-2">
                  Title <span className="font-normal text-ink-3">(optional)</span>
                </label>
                <input
                  id="edit-post-title"
                  value={editTitle}
                  onChange={(event) => setEditTitle(event.target.value)}
                  maxLength={150}
                  placeholder="Give your post a title"
                  className="min-h-11 w-full rounded-md border border-line-strong bg-canvas px-4 text-sm text-ink outline-none transition placeholder:text-ink-3 focus:border-brand-strong/40 focus:ring-2 focus:ring-brand-strong/6"
                />
                <p className="mt-1.5 text-right text-xs tabular-nums text-ink-3">
                  {editTitle.length}/150
                </p>
              </div>

              <div>
                <label htmlFor="edit-post-body" className="mb-2 block text-xs font-medium text-ink-2">
                  Content
                </label>
                <textarea
                  id="edit-post-body"
                  value={editBody}
                  onChange={(event) => setEditBody(event.target.value)}
                  rows={7}
                  maxLength={5000}
                  required
                  className="min-h-[170px] w-full resize-y rounded-md border border-line-strong bg-canvas px-4 py-3 text-sm leading-6 text-ink outline-none transition focus:border-brand-strong/40 focus:ring-2 focus:ring-brand-strong/6"
                />
                <p className="mt-1.5 text-right text-xs tabular-nums text-ink-3">
                  {editBody.length.toLocaleString()}/5,000
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  disabled={savingEdit}
                  className="min-h-11 rounded-md border border-line-strong px-4 text-xs font-medium text-ink-2 transition hover:bg-surface hover:text-ink disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || !editBody.trim()}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-brand px-5 text-xs font-semibold text-brand-ink transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {savingEdit ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <Check size={15} />
                  )}
                  {savingEdit ? "Saving changes" : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
