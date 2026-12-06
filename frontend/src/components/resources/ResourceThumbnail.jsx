
import { useEffect, useRef, useState } from "react";
import { FileImage } from "lucide-react";
import api from "../../api/api";

export default function ResourceThumbnail({ resource }) {
  const containerRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [status, setStatus] = useState("idle");

  const hasThumbnail = Boolean(
    resource.thumbnail?.cloudinaryPublicId
  );

  useEffect(() => {
    if (!hasThumbnail) return;

    const element = containerRef.current;
    if (!element) return;

    if (!("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px 0px" }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [hasThumbnail]);

  useEffect(() => {
    if (!visible || !hasThumbnail) return;

    const controller = new AbortController();
    let objectUrl;

    setStatus("loading");

    api
      .get(`/api/resources/${resource._id}/thumbnail`, {
        responseType: "blob",
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!data.type.startsWith("image/")) {
          throw new Error("Invalid thumbnail response.");
        }

        objectUrl = URL.createObjectURL(data);
        setImageUrl(objectUrl);
        setStatus("ready");
      })
      .catch((error) => {
        if (error.code === "ERR_CANCELED") return;

        console.error("Thumbnail loading failed:", error);
        setStatus("error");
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [visible, hasThumbnail, resource._id]);

  if (!hasThumbnail) return null;

  return (
    <div
      ref={containerRef}
      className="mt-4 flex max-w-[420px] justify-start"
    >
      <div className="flex min-h-36 w-full items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-2">
        {status === "ready" ? (
          <img
            src={imageUrl}
            alt={`First-page preview of ${resource.title}`}
            className="max-h-[320px] w-auto max-w-full object-contain"
          />
        ) : status === "error" ? (
          <div className="flex items-center gap-2 px-4 py-8 text-sm text-ink-3">
            <FileImage size={18} />
            Preview unavailable
          </div>
        ) : (
          <div className="flex items-center gap-2 px-4 py-8 text-sm text-ink-3">
            <FileImage size={18} />
            {status === "loading" ? "Loading preview..." : "Document preview"}
          </div>
        )}
      </div>
    </div>
  );
}
