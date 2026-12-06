
import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import {
  FileImage,
  ChevronLeft,
  ChevronRight,
  X,
  ZoomIn,
} from "lucide-react";
import api from "../../api/api";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export default function ResourceThumbnail({ resource }) {
  const isPdf = resource.file?.mimeType === "application/pdf";
  const containerRef = useRef(null);

  const hasThumbnail = Boolean(
    resource.thumbnail?.cloudinaryPublicId,
  );

  const previewPath = `/api/resources/${resource._id}/preview`;

  const [visible, setVisible] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [status, setStatus] = useState("idle");

  const [isOpen, setIsOpen] = useState(false);
  const [pdfUrl, setPdfUrl] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);

  // Load only the small thumbnail when the card approaches the viewport.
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
      { rootMargin: "200px 0px" },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [hasThumbnail]);

  // Retrieve the private thumbnail through the authenticated API.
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
        if (controller.signal.aborted) return;

        if (!data.type.startsWith("image/")) {
          throw new Error("Invalid thumbnail response.");
        }

        objectUrl = URL.createObjectURL(data);
        setImageUrl(objectUrl);
        setStatus("ready");
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        console.error("Thumbnail loading failed:", error);
        setStatus("error");
      });

    return () => {
      controller.abort();

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [visible, hasThumbnail, resource._id]);

  // Fetch the original PDF only after the student opens the viewer.
  useEffect(() => {
    if (!isOpen || !isPdf) return;

    const controller = new AbortController();
    let objectUrl;

    setPdfUrl("");
    setPdfLoading(true);
    setPdfError(false);
    setPage(1);

    api
      .get(previewPath, {
        responseType: "blob",
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (controller.signal.aborted) return;

        if (data.type !== "application/pdf") {
          throw new Error("The server did not return a PDF.");
        }

        objectUrl = URL.createObjectURL(data);
        setPdfUrl(objectUrl);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        console.error("PDF preview failed:", error);
        setPdfError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setPdfLoading(false);
        }
      });

    return () => {
      controller.abort();

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [isOpen, isPdf, previewPath]);

  // Keyboard controls.
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setIsOpen(false);

      if (isPdf && event.key === "ArrowRight") {
        setPage((current) => Math.min(current + 1, pageCount || 1));
      }

      if (isPdf && event.key === "ArrowLeft") {
        setPage((current) => Math.max(current - 1, 1));
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isPdf, pageCount]);

  if (!hasThumbnail) return null;

  const canOpen = status === "ready";

  const viewerWidth = Math.min(
    900,
    Math.max(240, window.innerWidth - 40),
  );

  return (
    <>
      <div ref={containerRef} className="mt-4 max-w-[420px]">
        <button
          type="button"
          disabled={!canOpen}
          onClick={() => {
            if (!canOpen) return;
            setPage(1);
            setIsOpen(true);
          }}
          className="group relative flex min-h-36 w-full items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-2 transition-colors hover:border-brand-strong disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong"
          aria-label={`Open preview of ${resource.title}`}
        >
          {status === "ready" ? (
            <img
              src={imageUrl}
              alt={`First page of ${resource.title}`}
              className="max-h-80 w-auto max-w-full object-contain"
            />
          ) : status === "error" ? (
            <span className="flex items-center gap-2 px-4 py-8 text-sm text-ink-3">
              <FileImage size={18} />
              Preview unavailable
            </span>
          ) : (
            <span className="flex items-center gap-2 px-4 py-8 text-sm text-ink-3">
              <FileImage size={18} />
              {status === "loading"
                ? "Loading preview..."
                : "Document preview"}
            </span>
          )}

          {canOpen && (
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-8 text-xs text-white opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              <span>{isPdf ? "PDF document" : "Image preview"}</span>
              <span className="flex items-center gap-1">
                <ZoomIn size={15} />
                View document
              </span>
            </span>
          )}
        </button>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-2 sm:p-6"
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

            <div className="min-h-0 flex-1 overflow-auto bg-black/5 p-2 sm:p-5">
              {isPdf ? (
                pdfLoading ? (
                  <p className="py-16 text-center text-sm text-ink-3">
                    Loading document...
                  </p>
                ) : pdfError ? (
                  <p className="py-16 text-center text-sm text-ink-3">
                    Unable to open this document. Please try again.
                  </p>
                ) : pdfUrl ? (
                  <Document
                    file={pdfUrl}
                    onLoadSuccess={({ numPages }) => {
                      setPageCount(numPages);
                      setPage(1);
                    }}
                    onLoadError={(error) => {
                      console.error("PDF rendering failed:", error);
                      setPdfError(true);
                    }}
                    loading={
                      <p className="py-16 text-center text-sm text-ink-3">
                        Rendering document...
                      </p>
                    }
                  >
                    <Page
                      pageNumber={page}
                      width={viewerWidth}
                      renderTextLayer={false}
                      renderAnnotationLayer={false}
                    />
                  </Document>
                ) : null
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
              <div className="flex shrink-0 items-center justify-between border-t border-line px-3 py-3 sm:px-4">
                <button
                  type="button"
                  disabled={page <= 1 || !pageCount}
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
