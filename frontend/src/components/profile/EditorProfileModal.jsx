import { useRef, useState } from "react";
import { Camera, Globe, LockKeyhole } from "lucide-react";
import Avatar from "../chat/components/Avatar";
import Button from "../ui/Button";
import Field, { Input as FieldInput, Select, } from "../ui/Field";
import Modal from "../ui/Modal";

function compressImage(file, maxWidth, maxHeight) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const ratio = Math.min(
        1,
        maxWidth / image.width,
        maxHeight / image.height,
      );

      const width = Math.round(image.width * ratio);
      const height = Math.round(image.height * ratio);

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("Could not process image."));
        return;
      }

      context.drawImage(image, 0, 0, width, height);

      const result = canvas.toDataURL("image/webp", 0.75);

      // Keep each compressed image below 1.5 MB.
      const base64 = result.split(",")[1] || "";
      const size = Math.ceil(base64.length * 3 / 4);

      if (size > 1.5 * 1024 * 1024) {
        reject(new Error("Image is too large after compression."));
        return;
      }

      resolve(result);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not load image."));
    };

    image.src = objectUrl;
  });
}

export default function EditProfileModal({ profile, onClose, onSave }) {
const [form, setForm] = useState({
  ...profile,
  profileVisibility: profile.profileVisibility || "public",
});const [errors, setErrors] = useState({});
const [saving, setSaving] = useState(false);

const [avatarPreview, setAvatarPreview] = useState(profile.avatar || "");
const [coverPreview, setCoverPreview] = useState(profile.coverImage || "");

const avatarInputRef = useRef(null);
const coverInputRef = useRef(null);

const update = (key) => (e) =>
  setForm((prev) => ({
    ...prev,
    [key]: e.target.value,
  }));

const selectImage = (type) => async (e) => {
  const file = e.target.files?.[0];

  e.target.value = "";

  if (!file) return;

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (!allowedTypes.includes(file.type)) {
    setErrors((prev) => ({
      ...prev,
      image: "Only JPG, PNG and WebP images are allowed.",
    }));
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    setErrors((prev) => ({
      ...prev,
      image: "Original image must be smaller than 10 MB.",
    }));
    return;
  }

  try {
    const isAvatar = type === "avatar";

    const compressedImage = await compressImage(
      file,
      isAvatar ? 512 : 1600,
      isAvatar ? 512 : 700,
    );

    const field = isAvatar ? "avatar" : "coverImage";

    setForm((prev) => ({
      ...prev,
      [field]: compressedImage,
    }));

    if (isAvatar) {
      setAvatarPreview(compressedImage);
    } else {
      setCoverPreview(compressedImage);
    }

    setErrors((prev) => ({
      ...prev,
      image: "",
    }));
  } catch (err) {
    setErrors((prev) => ({
      ...prev,
      image: err.message || "Image processing failed.",
    }));
  }
};

const save = async () => {
  const nextErrors = {};

  if (!form.name.trim()) {
    nextErrors.name = "Name is required.";
  }

  if (!form.username.trim()) {
    nextErrors.username = "Username is required.";
  }

  setErrors(nextErrors);

  if (Object.keys(nextErrors).length > 0) return;

  try {
    setSaving(true);

    const success = await onSave(form);

    if (!success) {
      setSaving(false);
    }
  } catch (err) {
    console.error("Profile save error:", err);
    setSaving(false);
  }
};

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Edit profile"
      description="Update your public information."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} loading={saving}>
            {saving ? "Saving" : "Save changes"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[200px_minmax(0,1fr)]">
          {/* Image controls */}
          <div className="flex flex-col items-center gap-5">
            {/* Avatar preview */}
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt="Avatar preview"
                className="h-32 w-32 rounded-full border border-line-strong object-cover"
              />
            ) : (
              <Avatar name={form.name || "Student"} size={128} />
            )}

            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-surface px-4 py-3 text-sm text-ink-2 transition hover:border-brand-strong/30 hover:bg-raised"
            >
              <Camera size={15} />
              Change Avatar
            </button>

            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={selectImage("avatar")}
            />

            {/* Cover preview */}
            <div className="h-24 w-full overflow-hidden rounded-md border border-line-strong   ">
              {coverPreview && (
                <img
                  src={coverPreview}
                  alt="Cover preview"
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-surface px-4 py-3 text-sm text-ink-2 transition hover:border-brand-strong/30 hover:bg-raised"
            >
              <Camera size={15} />
              Change Cover
            </button>

            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={selectImage("cover")}
            />

            {errors.image && (
              <p className="text-center text-xs text-danger">{errors.image}</p>
            )}
          </div>

          {/* Form fields */}
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Input
                label="Name"
                value={form.name}
                onChange={update("name")}
                error={errors.name}
              />

              <Input
                label="Username"
                value={form.username}
                onChange={update("username")}
                error={errors.username}
              />

              <Input
                label="University"
                value={form.university}
                onChange={update("university")}
              />

              <Input
                label="Faculty"
                value={form.faculty}
                onChange={update("faculty")}
              />

              <Input
                label="Department"
                value={form.department}
                onChange={update("department")}
              />
              <Input
  label="Academic program"
  value={form.program}
  onChange={update("program")}
/>

<Field label="Academic year">
  <Select
    value={form.academicYear ?? ""}
    onChange={update("academicYear")}
  >
    <option value="">Select year</option>
    {[1, 2, 3, 4, 5].map((year) => (
      <option key={year} value={String(year)}>
        Year {year}
      </option>
    ))}
  </Select>
</Field>

<Field label="Current semester">
  <Select
    value={form.semester ?? ""}
    onChange={update("semester")}
  >
    <option value="">Select semester</option>
    {Array.from({ length: 10 }, (_, index) => (
      <option key={index + 1} value={`S${index + 1}`}>
        Semester {index + 1}
      </option>
    ))}
  </Select>
</Field>

              <Input
                label="Location"
                value={form.location}
                onChange={update("location")}
              />

              <div className="sm:col-span-2">
                <Input
                  label="Website"
                  value={form.website}
                  onChange={update("website")}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-2 block text-sm text-ink-2">Bio</label>
                <div className="sm:col-span-2">
  <label className="mb-3 block text-sm text-ink-2">
    Profile visibility
  </label>

  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
    {/* Public */}
    <button
      type="button"
      onClick={() =>
        setForm((prev) => ({
          ...prev,
          profileVisibility: "public",
        }))
      }
      className={`flex items-start gap-3 rounded-md border p-4 text-left transition ${
        form.profileVisibility === "public"
          ? "border-brand-strong/50 bg-brand/10"
          : "border-line-strong bg-surface hover:bg-raised"
      }`}
    >
      <Globe
        size={20}
        className={
          form.profileVisibility === "public"
            ? "text-brand-strong"
            : "text-ink-3"
        }
      />

      <div>
        <p className="text-sm font-medium text-ink">
          Public
        </p>
        <p className="mt-1 text-xs leading-5 text-ink-3">
          Any student can view your full profile.
        </p>
      </div>
    </button>

    {/* Followers only */}
    <button
      type="button"
      onClick={() =>
        setForm((prev) => ({
          ...prev,
          profileVisibility: "followers",
        }))
      }
      className={`flex items-start gap-3 rounded-md border p-4 text-left transition ${
        form.profileVisibility === "followers"
          ? "border-brand-strong/50 bg-brand/10"
          : "border-line-strong bg-surface hover:bg-raised"
      }`}
    >
      <LockKeyhole
        size={20}
        className={
          form.profileVisibility === "followers"
            ? "text-brand-strong"
            : "text-ink-3"
        }
      />

      <div>
        <p className="text-sm font-medium text-ink">
          Followers only
        </p>
        <p className="mt-1 text-xs leading-5 text-ink-3">
          Only approved followers can view your full profile.
        </p>
      </div>
    </button>
  </div>
</div>

                <textarea
                  rows={4}
                  value={form.bio || ""}
                  onChange={update("bio")}
                  className="w-full resize-none rounded-md border border-line-strong bg-surface px-4 py-3 text-ink outline-none transition focus:border-brand-strong/40"
                />
              </div>
            </div>
          </div>
      </div>
    </Modal>
  );
}

function Input({ label, value, onChange, error }) {
  return (
    <Field label={label} error={error}>
      <FieldInput value={value ?? ""} onChange={onChange} />
    </Field>
  );
}
