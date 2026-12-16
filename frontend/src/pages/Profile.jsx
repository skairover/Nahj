import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Bookmark, LockKeyhole, LogOut } from "lucide-react";
import EditProfileModal from "../components/profile/EditorProfileModal";
import ProfileHeader from "../components/profile/ProfileHeader";
import PageContainer from "../components/layout/PageContainer";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import Modal from "../components/ui/Modal";
import { Spinner } from "../components/ui/Loading";
import { useCurrentUser } from "../context/CurrentUserContext";
import api from "../api/api";
import toast from "react-hot-toast";
import { getSocket } from "../components/chat/services/socket.js";
import Avatar from "../components/chat/components/Avatar.jsx";
import AcademicModules from "../components/profile/AcademicModules";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

function getAbsoluteImageUrl(url) {
  if (!url) return "";

  // Base64 images are already complete image sources.
  if (/^(https?:\/\/|data:image\/)/i.test(url)) {
    return url;
  }

  // Preserve compatibility with previously uploaded local files.
  return `${API_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

export default function Profile() {
  const { id } = useParams();
  const { setUser: setShellUser } = useCurrentUser();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);

  const [followLoading, setFollowLoading] = useState(false);
  const [isOwnProfile, setIsOwnProfile] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [followListType, setFollowListType] = useState(null);
  const [followList, setFollowList] = useState([]);
  const [followListLoading, setFollowListLoading] = useState(false);
  const [removingFollowerId, setRemovingFollowerId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const fetchProfile = async () => {
      setProfileLoading(true);
      setProfile(null);

      try {
        // Identify the authenticated user.
        const meResponse = await api.get("/api/users/me");
        const me = meResponse.data.user;

        // Determine whether this is the owner's profile.
        const viewingOwnProfile = !id || String(id) === String(me._id);

        // Fetch the selected profile.
        const targetUser = viewingOwnProfile
          ? me
          : (await api.get(`/api/users/${id}`)).data.user;

        if (cancelled) return;

        setIsOwnProfile(viewingOwnProfile);

        if (viewingOwnProfile) {
          setProfile({
            ...targetUser,
            username: targetUser.username || "",
            avatar: getAbsoluteImageUrl(targetUser.avatar),
            coverImage: getAbsoluteImageUrl(targetUser.coverImage),
          });
        } else {
          setProfile({
            ...targetUser,
            username: targetUser.username || "",
            avatar: getAbsoluteImageUrl(targetUser.avatar),
            coverImage: getAbsoluteImageUrl(targetUser.coverImage),
          });
        }
      } catch (err) {
        console.error("Profile fetch error:", err);

        if (!cancelled) {
          toast.error(err.response?.data?.message || "Failed to load profile");
        }
      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    };

    fetchProfile();

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!followListType || !profile?._id) return;

    let cancelled = false;

    const fetchFollowList = async () => {
      try {
        setFollowListLoading(true);
        setFollowList([]);

        const { data } = await api.get(
          `/api/users/${profile._id}/${followListType}`,
        );

        if (!cancelled) {
          setFollowList(data.users || []);
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(error.response?.data?.message || "Failed to load users");
        }
      } finally {
        if (!cancelled) {
          setFollowListLoading(false);
        }
      }
    };

    fetchFollowList();

    return () => {
      cancelled = true;
    };
  }, [followListType, profile?._id]);

  useEffect(() => {
    if (!profile?._id) return;

    const socket = getSocket();

    const handleFollowUpdated = async (event) => {
      const relatedUsers = [
        String(event.followerId),
        String(event.followingId),
      ];

      // Only refresh when this relationship involves the
      // profile currently being viewed.
      if (!relatedUsers.includes(String(profile._id))) return;

      try {
        const response = isOwnProfile
          ? await api.get("/api/users/me")
          : await api.get(`/api/users/${profile._id}`);

        const updatedUser = response.data.user;

        setProfile((current) => ({
          ...current,
          ...updatedUser,
          avatar: getAbsoluteImageUrl(updatedUser.avatar),
          coverImage: getAbsoluteImageUrl(updatedUser.coverImage),
        }));
      } catch (error) {
        console.error("Refresh follow status error:", error);
      }
    };

    socket.on("follow-updated", handleFollowUpdated);

    return () => {
      socket.off("follow-updated", handleFollowUpdated);
    };
  }, [profile?._id, isOwnProfile]);

  const handleMessage = async () => {
    if (!profile?._id) return;

    try {
      const res = await api.post("/api/conversations", {
        recipientId: profile._id,
      });

      const conversation = res.data.conversation || res.data;

      if (!conversation?._id) {
        throw new Error("Invalid conversation response");
      }

      navigate(`/chat/${conversation._id}`);
    } catch (err) {
      console.error("Start conversation error:", err);

      toast.error(
        err.response?.data?.message || "Could not start conversation",
      );
    }
  };
  const handleFollow = async () => {
    if (!profile?._id || isOwnProfile || followLoading) return;

    const currentStatus = profile.followStatus || "none";

    try {
      setFollowLoading(true);

      if (currentStatus === "none") {
        await api.post(`/api/users/${profile._id}/follow`);

        setProfile((current) => ({
          ...current,
          followStatus: "pending",
        }));

        toast.success("Follow request sent");
      } else {
        await api.delete(`/api/users/${profile._id}/follow`);

        setProfile((current) => ({
          ...current,
          followStatus: "none",
          followerCount:
            currentStatus === "accepted"
              ? Math.max(0, (current.followerCount || 0) - 1)
              : current.followerCount,
        }));

        toast.success(
          currentStatus === "pending"
            ? "Follow request cancelled"
            : "Unfollowed successfully",
        );
      }
    } catch (err) {
      console.error("Follow action error:", err);

      toast.error(
        err.response?.data?.message || "Failed to update follow status",
      );
    } finally {
      setFollowLoading(false);
    }
  };

  const handleAcceptFollowRequest = async () => {
    const requestId = profile?.incomingFollowRequestId;

    if (!requestId || followLoading) return;

    try {
      setFollowLoading(true);

      await api.patch(`/api/users/follow-requests/${requestId}/accept`);

      setProfile((current) => ({
        ...current,
        incomingFollowRequestId: null,
        isFollowedBy: true,
        followerCount: (current.followerCount || 0) + 1,
      }));

      toast.success("Follow request accepted");
    } catch (err) {
      console.error("Accept follow request error:", err);

      toast.error(
        err.response?.data?.message || "Failed to accept follow request",
      );
    } finally {
      setFollowLoading(false);
    }
  };

  const handleRejectFollowRequest = async () => {
    const requestId = profile?.incomingFollowRequestId;

    if (!requestId || followLoading) return;

    try {
      setFollowLoading(true);

      await api.patch(`/api/users/follow-requests/${requestId}/reject`);

      setProfile((current) => ({
        ...current,
        incomingFollowRequestId: null,
      }));

      toast.success("Follow request rejected");
    } catch (err) {
      console.error("Reject follow request error:", err);

      toast.error(
        err.response?.data?.message || "Failed to reject follow request",
      );
    } finally {
      setFollowLoading(false);
    }
  };
  const handleProfileSave = async (updatedProfile) => {
    try {
      const fields = [
        "name",
        "username",
        "bio",
        "university",
        "faculty",
        "department",
        "program",
        "location",
        "website",
        "academicYear",
        "semester",
        "avatar",
        "coverImage",
        "profileVisibility",
      ];

      const payload = Object.fromEntries(
        fields
          .filter((field) => updatedProfile[field] !== undefined)
          .map((field) => [field, updatedProfile[field]]),
      );

      const res = await api.patch("/api/users/me", payload);

      const savedUser = res.data.user;

      setProfile((current) => ({
        ...current,
        ...savedUser,
        avatar: getAbsoluteImageUrl(savedUser.avatar),
        coverImage: getAbsoluteImageUrl(savedUser.coverImage),
      }));
      setShellUser((current) =>
        current ? { ...current, ...savedUser } : current,
      );

      setModalOpen(false);
      toast.success("Profile updated successfully");

      return true;
    } catch (err) {
      console.error("Profile update error:", err.response?.data || err);

      toast.error(err.response?.data?.message || "Failed to update profile");

      return false;
    }
  };
  const handleSelectedModulesChange = (selectedModules) => {
  setProfile((current) => ({
    ...current,
    selectedModules,
  }));

  setShellUser((current) =>
    current ? { ...current, selectedModules } : current
  );
};

  const handleRemoveFollower = async (personId) => {
    if (!isOwnProfile || removingFollowerId) return;

    try {
      setRemovingFollowerId(personId);

      await api.delete(`/api/users/followers/${personId}`);

      setFollowList((current) =>
        current.filter((person) => person._id !== personId),
      );

      setProfile((current) => ({
        ...current,
        followerCount: Math.max(0, (current.followerCount || 0) - 1),
      }));

      toast.success("Follower removed");
    } catch (err) {
      console.error("Remove follower error:", err);

      toast.error(err.response?.data?.message || "Failed to remove follower");
    } finally {
      setRemovingFollowerId(null);
    }
  };

  if (profileLoading) {
    return (
      <div className="grid min-h-[60dvh] place-items-center">
        <Spinner size={22} label="Loading profile" />
      </div>
    );
  }

  if (!profile) {
    return (
      <PageContainer width="narrow">
        <EmptyState
          title="Profile not found"
          description="This student may have changed their username or left Nahj."
          action={
            <Button as={Link} to="/">
              Go to Home
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer width="narrow">
      <ProfileHeader
        profile={profile}
        isOwnProfile={isOwnProfile}
        followLoading={followLoading}
        onFollow={handleFollow}
        onAcceptFollowRequest={handleAcceptFollowRequest}
        onRejectFollowRequest={handleRejectFollowRequest}
        onEdit={() => setModalOpen(true)}
        onMessage={handleMessage}
        onShowFollowers={() => setFollowListType("followers")}
        onShowFollowing={() => setFollowListType("following")}
      />
      {isOwnProfile && !profile.privacyRestricted && (
  <AcademicModules
    profile={profile}
    onChange={handleSelectedModulesChange}
    onEdit={() => setModalOpen(true)}
  />
)}

      {profile.privacyRestricted && (
        <EmptyState
          icon={LockKeyhole}
          title="This account is private"
          description="Follow this student to see their profile information."
          className="mt-8 border-t border-line"
        />
      )}

      {isOwnProfile && (
        <nav aria-label="Your shortcuts" className="mt-10 border-t border-line">
          <ul className="divide-y divide-line">
            <li>
              <Link
                to="/bookmarks"
                className="flex h-14 items-center gap-3 text-sm font-medium text-ink-2 transition-colors hover:text-ink"
              >
                <Bookmark
                  size={18}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="text-ink-3"
                />
                Saved resources
              </Link>
            </li>
            <li className="lg:hidden">
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem("token");
                  localStorage.removeItem("selectedConversationId");
                  window.location.assign("/login");
                }}
                className="flex h-14 w-full items-center gap-3 text-sm font-medium text-ink-2 transition-colors hover:text-danger"
              >
                <LogOut
                  size={18}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="text-ink-3"
                />
                Sign out
              </button>
            </li>
          </ul>
        </nav>
      )}

      {modalOpen && isOwnProfile && (
        <EditProfileModal
          profile={profile}
          onClose={() => setModalOpen(false)}
          onSave={handleProfileSave}
        />
      )}

      <Modal
        open={Boolean(followListType)}
        onClose={() => setFollowListType(null)}
        title={followListType === "followers" ? "Followers" : "Following"}
        description={
          followListLoading
            ? undefined
            : `${followList.length} ${followList.length === 1 ? "student" : "students"}`
        }
        size="sm"
      >
        {followListLoading ? (
          <div className="grid place-items-center py-12">
            <Spinner size={22} />
          </div>
        ) : followList.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-3">
            {followListType === "followers"
              ? "No followers yet."
              : "Not following anyone yet."}
          </p>
        ) : (
          <ul className="-mx-2 divide-y divide-line">
            {followList.map((person) => (
              <li key={person._id} className="flex items-center gap-2 py-1">
                <button
                  type="button"
                  onClick={() => {
                    setFollowListType(null);
                    navigate(`/profile/${person._id}`);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-raised"
                >
                  <Avatar
                    avatar={getAbsoluteImageUrl(person.avatar)}
                    name={person.name || "User"}
                    size={36}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">
                      {person.name}
                    </span>
                    <span className="block truncate text-xs text-ink-3">
                      {person.username ? `@${person.username}` : "Student"}
                    </span>
                  </span>
                </button>
                {isOwnProfile && followListType === "followers" && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleRemoveFollower(person._id)}
                    disabled={Boolean(removingFollowerId)}
                    loading={removingFollowerId === person._id}
                  >
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </PageContainer>
  );
}
