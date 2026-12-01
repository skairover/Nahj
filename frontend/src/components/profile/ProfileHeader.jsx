import {
  BookOpen,
  Check,
  Clock,
  Globe,
  GraduationCap,
  MapPin,
  MessageCircle,
  Pencil,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import Avatar from "../chat/components/Avatar";
import Button from "../ui/Button";

function Detail({ icon: Icon, children }) {
  return (
    <li className="flex min-w-0 items-center gap-2 text-sm text-ink-2">
      <Icon size={16} strokeWidth={1.8} aria-hidden="true" className="shrink-0 text-ink-3" />
      <span className="min-w-0 truncate">{children}</span>
    </li>
  );
}

function followLabel(profile, followLoading) {
  if (followLoading) return "Please wait";
  if (profile.followStatus === "accepted") return "Following";
  if (profile.followStatus === "pending") return "Requested";
  if (profile.isFollowedBy) return "Follow back";
  return "Follow";
}

/**
 * Identity block for a student's profile. Everything shown here comes from
 * the user record: cover, avatar, name, bio, study details and follow counts.
 */
export default function ProfileHeader({
  profile,
  isOwnProfile,
  followLoading,
  onFollow,
  onAcceptFollowRequest,
  onRejectFollowRequest,
  onEdit,
  onMessage,
  onShowFollowers,
  onShowFollowing,
}) {
  const studyDetails = [profile.university, profile.faculty, profile.department]
    .filter(Boolean)
    .join(", ");
  const website = profile.website
    ? profile.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")
    : "";
  const websiteHref = profile.website
    ? /^https?:\/\//i.test(profile.website)
      ? profile.website
      : `https://${profile.website}`
    : "";

  return (
    <header className="">
      {profile.coverImage && (
        <img
          src={profile.coverImage}
          alt=""
          className="mb-6 h-32 w-full object-cover sm:h-48"
        />
      )}

      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar name={profile.name || "Student"} avatar={profile.avatar} size={88} />

          <div className="min-w-0">
            <h1 className="break-words font-serif text-3xl font-medium leading-tight text-ink">
              {profile.name}
            </h1>
            {profile.username && <p className="mt-1 text-sm text-ink-3">@{profile.username}</p>}

            {!profile.privacyRestricted && profile.bio && (
              <p className="mt-4 max-w-xl whitespace-pre-wrap text-base leading-7 text-ink-2">
                {profile.bio}
              </p>
            )}

            {!profile.privacyRestricted && (
              <ul className="mt-4 flex flex-col gap-2">
                {studyDetails && <Detail icon={GraduationCap}>{studyDetails}</Detail>}
                {profile.academicYear && (
                  <Detail icon={BookOpen}>Year {profile.academicYear}</Detail>
                )}
                {profile.location && <Detail icon={MapPin}>{profile.location}</Detail>}
                {website && (
                  <Detail icon={Globe}>
                    <a
                      href={websiteHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-4 hover:text-ink"
                    >
                      {website}
                    </a>
                  </Detail>
                )}
              </ul>
            )}

            <p className="mt-5 flex items-center gap-6 text-sm text-ink-2">
              <button
                type="button"
                onClick={onShowFollowers}
                className="-my-2 rounded-sm py-2 transition-colors hover:text-ink"
              >
                <strong className="font-semibold tabular-nums text-ink">
                  {profile.followerCount ?? 0}
                </strong>{" "}
                followers
              </button>
              <button
                type="button"
                onClick={onShowFollowing}
                className="-my-2 rounded-sm py-2 transition-colors hover:text-ink"
              >
                <strong className="font-semibold tabular-nums text-ink">
                  {profile.followingCount ?? 0}
                </strong>{" "}
                following
              </button>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          {isOwnProfile ? (
            <Button variant="secondary" onClick={onEdit}>
              <Pencil size={16} aria-hidden="true" />
              Edit profile
            </Button>
          ) : (
            <>
              {profile.incomingFollowRequestId ? (
                <>
                  <Button variant="primary" onClick={onAcceptFollowRequest} disabled={followLoading}>
                    <Check size={16} aria-hidden="true" />
                    Accept
                  </Button>
                  <Button variant="secondary" onClick={onRejectFollowRequest} disabled={followLoading}>
                    <X size={16} aria-hidden="true" />
                    Reject
                  </Button>
                </>
              ) : (
                <Button
                  variant={profile.followStatus === "none" || !profile.followStatus ? "primary" : "secondary"}
                  onClick={onFollow}
                  disabled={followLoading}
                >
                  {profile.followStatus === "accepted" ? (
                    <UserCheck size={16} aria-hidden="true" />
                  ) : profile.followStatus === "pending" ? (
                    <Clock size={16} aria-hidden="true" />
                  ) : (
                    <UserPlus size={16} aria-hidden="true" />
                  )}
                  {followLabel(profile, followLoading)}
                </Button>
              )}
              <Button variant="secondary" onClick={onMessage}>
                <MessageCircle size={16} aria-hidden="true" />
                Message
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
