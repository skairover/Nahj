
import { useRef, useState } from "react";
import { X, Check, ImagePlus, RotateCcw } from "lucide-react";

const WALLPAPERS = [
  {
    name: "Default",
    type: "solid",
    value: "#09110E",
  },
  {
    name: "Charcoal",
    type: "solid",
    value: "#121817",
  },
  {
    name: "Forest",
    type: "solid",
    value: "#10251A",
  },
  {
    name: "Slate",
    type: "solid",
    value: "#17212B",
  },
  {
    name: "Deep green",
    type: "gradient",
    value: "linear-gradient(135deg, #09110E 0%, #183B2A 100%)",
  },
  {
    name: "Emerald",
    type: "gradient",
    value: "linear-gradient(135deg, #10251A 0%, #24543A 100%)",
  },
  {
    name: "Midnight",
    type: "gradient",
    value: "linear-gradient(135deg, #10151D 0%, #26364B 100%)",
  },
  {
    name: "Earth",
    type: "gradient",
    value: "linear-gradient(135deg, #211D18 0%, #44352A 100%)",
  },
];

function sameWallpaper(a, b) {
  return a?.type === b.type && a?.value === b.value;
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => reject(new Error("Could not read the image."));

    reader.onload = () => {
      const image = new Image();

      image.onerror = () => reject(new Error("Invalid image file."));

      image.onload = () => {
        const maxDimension = 1440;
        const scale = Math.min(
          1,
          maxDimension / Math.max(image.width, image.height),
        );

        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);

        const context = canvas.getContext("2d");

        if (!context) {
          reject(new Error("Image compression is unavailable."));
          return;
        }

        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        // JPEG compression keeps custom wallpapers small enough for local storage.
        const compressed = canvas.toDataURL("image/jpeg", 0.72);

        if (compressed.length > 2_500_000) {
          reject(
            new Error("This image is still too large. Choose a smaller image."),
          );
          return;
        }

        resolve(compressed);
      };

      image.src = reader.result;
    };

    reader.readAsDataURL(file);
  });
}

export default function WallpaperPicker({
  wallpaper,
  onSelect,
  onReset,
  onClose,
}) {
  const fileInputRef = useRef(null);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);

  const chooseImage = async (event) => {
    const file = event.target.files?.[0];

    // Allow choosing the same file again later.
    event.target.value = "";

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select an image.");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setError("Image must be smaller than 8 MB.");
      return;
    }

    setError("");
    setProcessing(true);

    try {
      const value = await compressImage(file);

      onSelect({
        type: "image",
        value,
      });
    } catch (err) {
      setError(err.message || "Could not use this image.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/65 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallpaper-title"
        className="w-full max-w-md overflow-hidden rounded-md border border-line-strong bg-surface shadow-overlay"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2
              id="wallpaper-title"
              className="text-base font-semibold text-ink"
            >
              Chat wallpaper
            </h2>
            <p className="mt-1 text-xs text-ink-3">
              Customize the background of this conversation
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallpaper picker"
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-raised hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        {/* Presets */}
        <div className="p-5">
          <p className="mb-3 text-xs font-semibold text-ink-3">
            Presets
          </p>

          <div className="grid grid-cols-4 gap-3">
            {WALLPAPERS.map((option) => {
              const selected = sameWallpaper(wallpaper, option);

              return (
                <button
                  key={option.name}
                  type="button"
                  onClick={() => onSelect(option)}
                  title={option.name}
                  aria-label={`Use ${option.name} wallpaper`}
                  aria-pressed={selected}
                  className={`group relative aspect-square overflow-hidden rounded-md border-2 transition-all ${
                    selected
                      ? "border-brand"
                      : "border-line hover:border-field"
                  }`}
                  style={{
                    background:
                      option.type === "solid"
                        ? option.value
                        : option.value,
                  }}
                >
                  {selected && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/15">
                      <Check size={19} className="text-ink " />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Custom image */}
          <p className="mb-3 mt-6 text-xs font-semibold text-ink-3">
            Custom
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={chooseImage}
            className="hidden"
          />

          <button
            type="button"
            disabled={processing}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center gap-3 rounded-md border border-line-strong bg-raised p-3.5 text-left transition-colors hover:border-brand/30 hover:bg-raised disabled:opacity-50"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-brand/10 text-brand">
              <ImagePlus size={19} />
            </div>

            <div className="flex-1">
              <p className="text-sm font-medium text-ink">
                {processing ? "Preparing image..." : "Choose an image"}
              </p>
              <p className="mt-0.5 text-xs text-ink-3">
                JPG, PNG, WebP · Maximum 8 MB
              </p>
            </div>
          </button>

          {wallpaper?.type === "image" && (
            <div className="mt-3 flex items-center gap-2 text-xs text-brand">
              <Check size={14} />
              Custom wallpaper is active
            </div>
          )}

          {error && (
            <p role="alert" className="mt-3 text-xs text-warning">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-line px-5 py-4">
          <button
            type="button"
            onClick={onReset}
            disabled={!wallpaper}
            className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-ink-2 transition-colors hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
          >
            <RotateCcw size={14} />
            Reset wallpaper
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-brand px-4 py-2 text-xs font-semibold text-brand-ink transition-colors hover:bg-brand-strong"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
