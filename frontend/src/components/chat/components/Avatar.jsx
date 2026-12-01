import { useEffect, useState } from "react";

const API_ORIGIN = (
  import.meta.env.VITE_API_URL || ""
).replace(/\/+$/, "");

function resolveImageUrl(url) {
  if (!url) return "";

  if (/^(https?:\/\/|data:image\/|blob:)/i.test(url)) {
    return url;
  }

  return `${API_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

export default function Avatar({
  name,
  // eslint-disable-next-line no-unused-vars
  color, // kept so existing callers still compile; initials use one calm tone now
  avatar,
  src,
  size = 44,
  online,
  theme,
}) {
  const [imageFailed, setImageFailed] = useState(false);

  const imageUrl = resolveImageUrl(avatar || src);

  useEffect(() => {
    setImageFailed(false);
  }, [imageUrl]);

  function initials(name = "") {
    return String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  }

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        flexShrink: 0,
      }}
    >
      {/* Avatar image or initials */}
      <div
        className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border border-line-strong bg-raised text-ink-2"
        style={{
          fontWeight: 600,
          fontSize: Math.max(11, size * 0.38),
        }}
      >
        {imageUrl && !imageFailed ? (
          <img
            src={imageUrl}
            alt={name || "User avatar"}
            className="h-full w-full object-cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          initials(name)
        )}
      </div>

      {/* Online indicator */}
      {online && (
        <span
          aria-label="Online"
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            width: size * 0.28,
            height: size * 0.28,
            borderRadius: "50%",
            background: theme?.online || "#3FAF72",
            border: `2px solid ${theme?.surface || "#111A17"}`,
          }}
          
        />
      )}
    </div>
  );
}