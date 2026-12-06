
import { useEffect, useMemo, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { ChevronLeft, ChevronRight, Eye, X } from "lucide-react";
import api from "../../api/api";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export default function ResourcePreview({ resource }) {
  const mimeType = resource.file?.mimeType || "";
  const isPdf = mimeType === "application/pdf";
  const isImage = ["image/jpeg", "image/png", "image/webp"].includes(mimeType);

  const previewPath = `/api/resources/${resource._id}/preview`;
  const containerRef = useRef(null);

  const [shouldLoad, setShouldLoad] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [imageLoading, setImageLoading] = useState(false);
  const [error, setError] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);

  const token = localStorage.getItem("token");

  const previewUrl = `${(api.defaults.baseURL || "").replace(/\/$/, "")}${previewPath}`;

  const pdfFile = useMemo(
    () => ({
      url: previewUrl,
      httpHeaders: token ? { Authorization: `Bearer ${token}` } : {},
    }),
    [previewUrl, token],
  );

  // Load the preview only when the card approaches the viewport.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    if (!("IntersectionObserver" in window)) {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px 0px" },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Images need an authenticated request because their preview endpoint
  // is protected by the user's JWT.
  useEffect(() => {
    if (!shouldLoad || !isImage) return;

    let cancelled = false;
    let objectUrl;

    setImageLoading(true);

    api
      .get(previewPath, { responseType: "blob" })
      .then(({ data }) => {
        if (cancelled) return;

        objectUrl = URL.createObjectURL(data);
        setImageUrl(objectUrl);
      })
      .catch((err) => {
        console.error("Image preview failed:", err);
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setImageLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [shouldLoad, isImage, previewPath]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setIsOpen(false);
      if (event.key === "ArrowRight") {
        setPage((current) => Math.min(current + 1, pageCount || 1));
      }
      if (event.key === "ArrowLeft") {
        setPage((current) => Math.max(current - 1, 1));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, pageCount]);

  if (!isPdf && !isImage) return null;

  const openPreview = () => {
    if (error) return;
    setPage(1);
    setIsOpen(true);
  };

  const previewLoading = isPdf && !error && !shouldLoad;
  const viewerWidth = Math.max(
    280,
    Math.min(1000, window.innerWidth - 48),
  );

  return (
    <>
      <div ref={containerRef} className="mt-4">
        <div
          role="button"
          tabIndex={0}
          onClick={openPreview}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openPreview();
            }
          }}
          aria-label={`Preview ${resource.file?.originalName || resource.title}`}
          className="group relative flex min-h-32 w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-2 transition-colors hover:border-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong"
        >
          {error ? (
            <p className="px-4 py-8 text-sm text-ink-3">
              Preview unavailable. You can still download this file.
            </p>
          ) : isPdf ? (
            shouldLoad ? (
              <Document
                file={pdfFile}
                loading={
                  <p className="py-10 text-sm text-ink-3">
                    Loading preview...
                  </p>
                }
                error={
                  <p className="py-10 text-sm text-ink-3">
                    Unable to preview this PDF.
                  </p>
                }
                onLoadSuccess={({ numPages }) => {
                  setPageCount(numPages);
                  setError(false);
                }}
                onLoadError={() => setError(true)}
              >
                <Page
                  pageNumber={1}
                  width={360}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  className="max-w-full"
                />
              </Document>
            ) : (
              <p className="py-10 text-sm text-ink-3">
                PDF preview
              </p>
            )
          ) : imageLoading ? (
            <p className="py-10 text-sm text-ink-3">
              Loading image...
            </p>
          ) : imageUrl ? (
            <img
              src={imageUrl}
              alt={`Preview of ${resource.title}`}
              loading="lazy"
              className="max-h-64 w-full object-contain"
            />
          ) : (
            <p className="py-10 text-sm text-ink-3">
              Image preview
            </p>
          )}

          {!error && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/75 to-transparent px-3 pb-3 pt-8 text-xs text-white opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              <span>{isPdf ? "PDF · Page 1" : "Image preview"}</span>
              <span className="flex items-center gap-1">
                <Eye size={14} />
                View preview
              </span>
            </div>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview of ${resource.title}`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsOpen(false);
            }
          }}
        >
          <div className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {resource.file?.originalName || resource.title}
                </p>
                <p className="text-xs text-ink-3">
                  {isPdf
                    ? `Page ${page} of ${pageCount || "..."}`
                    : "Image preview"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close preview"
                className="shrink-0 rounded-lg p-2 text-ink-2 hover:bg-surface-2"
              >
                <X size={20} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-auto bg-black/5 p-3 sm:p-5">
              {isPdf ? (
                <Document
                  file={pdfFile}
                  onLoadSuccess={({ numPages }) => setPageCount(numPages)}
                  onLoadError={() => setError(true)}
                  loading={
                    <p className="py-12 text-center text-sm text-ink-3">
                      Loading document...
                    </p>
                  }
                >
                  <Page
                    pageNumber={page}
                    width={viewerWidth}
                    renderTextLayer
                    renderAnnotationLayer
                  />
                </Document>
              ) : (
                <div className="flex min-h-full items-center justify-center">
                  <img
                    src={imageUrl}
                    alt={resource.title}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              )}
            </div>

            {isPdf && (
              <div className="flex shrink-0 items-center justify-between border-t border-line px-4 py-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-ink-2 hover:bg-surface-2 disabled:opacity-30"
                >
                  <ChevronLeft size={17} />
                  Previous
                </button>

                <span className="text-xs tabular-nums text-ink-3">
                  {page} / {pageCount || "..."}
                </span>

                <button
                  type="button"
                  disabled={!pageCount || page >= pageCount}
                  onClick={() => setPage((current) => current + 1)}
                  className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-ink-2 hover:bg-surface-2 disabled:opacity-30"
                >
                  Next
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
