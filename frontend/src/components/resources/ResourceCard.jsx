import { useState } from "react";
import toast from "react-hot-toast";
import api from "../../api/api";
import {
  BookOpen,
  Download,
  FileArchive,
  FileImage,
  FileText,
  Presentation,
  Bookmark,
  BookmarkCheck,
  Heart,
  Trash2,
} from "lucide-react";
import Avatar from "../chat/components/Avatar";
import Button from "../ui/Button";
import Tag from "../ui/Tag";
import ResourceThumbnail from "./ResourceThumbnail";

const typeLabels = {
  summary: "Summary",
  exam: "Past exam",
  lecture: "Lecture",
  exercise: "Exercise",
  project: "Project",
  other: "Other",
};

function FileTypeIcon({ mimeType = "" }) {
  if (mimeType.startsWith("image/")) return <FileImage size={18} />;
  if (mimeType.includes("presentation")) return <Presentation size={18} />;
  if (mimeType.includes("spreadsheet") || mimeType.includes("excel")) {
    return <FileArchive size={18} />;
  }
  if (mimeType.includes("pdf") || mimeType.includes("word")) {
    return <FileText size={18} />;
  }
  return <BookOpen size={18} />;
}

function formatFileSize(bytes = 0) {
  if (!bytes) return "File";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently uploaded";
  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ResourceCard({
  resource,
  currentUserId,
  onBookmarkChange,
  showLike = true,
  onDeleted,
}) {
  const author = resource.author || {};
    const isOwner =
    Boolean(currentUserId) && String(currentUserId) === String(author._id);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(
    Boolean(resource.isBookmarked),
  );
  const [isBookmarking, setIsBookmarking] = useState(false);
  const [isLiked, setIsLiked] = useState(Boolean(resource.isLiked));
  const [likesCount, setLikesCount] = useState(resource.likesCount || 0);
  const [isLiking, setIsLiking] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
  

  const handleBookmarkToggle = async () => {
    if (isBookmarking) return;

    setIsBookmarking(true);

    const nextState = !isBookmarked;

    try {
      if (nextState) {
        await api.post(`/api/resources/${resource._id}/bookmark`);
      } else {
        await api.delete(`/api/resources/${resource._id}/bookmark`);
      }

      setIsBookmarked(nextState);

      onBookmarkChange?.(resource._id, nextState);

      toast.success(
        nextState
          ? "Resource saved to bookmarks"
          : "Resource removed from bookmarks",
      );
    } catch (error) {
      console.error("Bookmark error:", error.response?.data || error);

      toast.error(error.response?.data?.message || "Unable to update bookmark");
    } finally {
      setIsBookmarking(false);
    }
  };

  const handleLikeToggle = async () => {
    if (isLiking) return;

    setIsLiking(true);

    const nextState = !isLiked;

    try {
      const { data } = nextState
        ? await api.post(`/api/resources/${resource._id}/like`)
        : await api.delete(`/api/resources/${resource._id}/like`);

      setIsLiked(data.isLiked);
      setLikesCount(data.likesCount);
    } catch (error) {
      console.error("Like error:", error.response?.data || error);

      toast.error(error.response?.data?.message || "Unable to update like");
    } finally {
      setIsLiking(false);
    }
  };

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);

    try {
      const { data } = await api.get(
        `/api/resources/${resource._id}/download`,
        {
          responseType: "blob",
        },
      );
      const objectUrl = window.URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = resource.file?.originalName || "nahj-resource";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      console.error("Resource download error:", error);
      if (error.code !== "ERR_NETWORK") {
        toast.error(
          error.response?.data?.message || "Unable to download this resource",
        );
      }
    } finally {
      setIsDownloading(false);
    }
  };

    const handleDelete = async () => {
      const confirmed = window.confirm(
        "Delete this resource? This cannot be undone.",
      );
  
      if (!confirmed || isDeleting) return;
  
      setIsDeleting(true);
  
      try {
        await api.delete(`/api/resources/${resource._id}`);
  
        onDeleted?.(resource._id);
  
        toast.success("Resource deleted successfully");
      } catch (error) {
        console.error("Delete resource error:", error);
  
        toast.error(error.response?.data?.message || "Unable to delete resource");
      } finally {
        setIsDeleting(false);
      }
    };
  

  const meta = [
    resource.module,
    resource.professor,
    resource.semester,
    resource.examYear ? String(resource.examYear) : null,
  ].filter(Boolean);

  return (
    <article className="py-5 sm:py-6">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-3">
            <Tag>{typeLabels[resource.type] || "Resource"}</Tag>
            {meta.map((item, index) => (
              <span
                key={`${item}-${index}`}
                className={index === 0 ? "font-medium text-ink-2" : undefined}
              >
                {item}
              </span>
            ))}
          </div>

          <h3 className="mt-2 break-words text-lg font-semibold leading-snug text-ink">
            {resource.title}
          </h3>

          {resource.description && (
            <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-ink-2">
              {resource.description}
            </p>
          )}

          <ResourceThumbnail resource={resource} />

          {resource.tags?.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-ink-3">
              {resource.tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </p>
          )}

          <p className="mt-3 flex min-w-0 items-center gap-2 text-xs text-ink-3">
            <FileTypeIcon mimeType={resource.file?.mimeType} />
            <span className="min-w-0 truncate font-mono">
              {resource.file?.originalName || "Attached file"}
            </span>
            <span className="shrink-0 font-mono">
              {formatFileSize(resource.file?.size)}
            </span>
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar
                name={author.name || "Nahj student"}
                avatar={author.avatar}
                size={24}
              />
              <p className="min-w-0 truncate text-xs text-ink-3">
                <span className="font-medium text-ink-2">
                  {author.name || "Nahj student"}
                </span>{" "}
                shared on {formatDate(resource.createdAt)}
              </p>
            </div>

            <div className="flex items-center gap-1">
                      {isOwner && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={handleDelete}
                            loading={isDeleting}
                            aria-label="Delete question"
                            className="hover:text-danger"
                          >
                            {!isDeleting && <Trash2 size={16} />}
                          </Button>
                      )}
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleBookmarkToggle}
                loading={isBookmarking}
                aria-pressed={isBookmarked}
                aria-label={
                  isBookmarked ? "Remove from saved" : "Save for later"
                }
                className={isBookmarked ? "text-brand-strong" : undefined}
              >
                {!isBookmarking &&
                  (isBookmarked ? (
                    <BookmarkCheck size={18} />
                  ) : (
                    <Bookmark size={18} />
                  ))}
              </Button>

              {showLike && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLikeToggle}
                  loading={isLiking}
                  aria-pressed={isLiked}
                  aria-label={`${isLiked ? "Unlike" : "Like"}, ${likesCount} likes`}
                  className={isLiked ? "text-brand-strong" : undefined}
                >
                  {!isLiking && (
                    <Heart
                      size={16}
                      className={isLiked ? "fill-current" : undefined}
                      aria-hidden="true"
                    />
                  )}
                  <span className="tabular-nums">{likesCount}</span>
                </Button>
              )}

              <Button
                variant="secondary"
                size="sm"
                onClick={handleDownload}
                loading={isDownloading}
                className="ml-1"
              >
                {!isDownloading && <Download size={16} aria-hidden="true" />}
                {isDownloading ? "Downloading" : "Download"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
