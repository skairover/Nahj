import { useEffect, useState } from "react";
import { FileUp, FileText } from "lucide-react";
import toast from "react-hot-toast";
import api from "../../api/api";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { fieldClass } from "../ui/Field";
import { pdfjs } from "react-pdf";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ACCEPTED_FILES =
  ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.webp";

const emptyForm = {
  title: "",
  description: "",
  type: "summary",
  module: "",
  professor: "",
  university: "",
  faculty: "",
  department: "",
  semester: "",
  academicYear: "",
  examYear: "",
  tags: "",
  program:""
};

async function createResourceThumbnail(file) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) return null;

  try {
    if (file.type === "application/pdf") {
const loadingTask = pdfjs.getDocument({
  data: await file.arrayBuffer(),
});

const pdf = await loadingTask.promise;

      try {
        const page = await pdf.getPage(1);
        const originalViewport = page.getViewport({ scale: 1 });

        const scale = Math.min(1, 640 / originalViewport.width);
        const viewport = page.getViewport({ scale });

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        await page.render({
          canvasContext: context,
          viewport,
        }).promise;
      } finally {
        
  await loadingTask.destroy();
      }
    } else if (file.type.startsWith("image/")) {
      const image = await createImageBitmap(file);

      const scale = Math.min(
        1,
        640 / image.width,
        900 / image.height,
      );

      canvas.width = Math.ceil(image.width * scale);
      canvas.height = Math.ceil(image.height * scale);

      context.drawImage(
        image,
        0,
        0,
        canvas.width,
        canvas.height,
      );

      image.close();
    } else {
      return null;
    }

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error("Could not generate thumbnail."));
      }, "image/png");
    });

    return new File([blob], "resource-preview.png", {
      type: "image/png",
    });
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function formatFileSize(bytes) {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ResourceUploadModal({
  isOpen,
  onClose,
  onUploaded,
  initialType,
    selectedModule = null,
}) {
  const [form, setForm] = useState(() => ({
    ...emptyForm,
    type: initialType || "summary",
  }));
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

useEffect(() => {
  if (!isOpen) return undefined;

  let cancelled = false;

  if (selectedModule) {
    setForm((current) => ({
      ...current,
      module: selectedModule.name || "",
      university: selectedModule.university || "",
      faculty: selectedModule.faculty || "",
      department: selectedModule.department || "",
      program: selectedModule.program || "",
      semester: selectedModule.semester || "",
      academicYear: selectedModule.academicYear
        ? String(selectedModule.academicYear)
        : "",
    }));

    return () => {
      cancelled = true;
    };
  }

  api
    .get("/api/users/me")
    .then(({ data }) => {
      if (cancelled) return;

      const user = data.user || {};

      setForm((current) => ({
        ...current,
        university: user.university || "",
        faculty: user.faculty || "",
        department: user.department || "",
        academicYear: user.academicYear
          ? String(user.academicYear)
          : "",
      }));
    })
    .catch(() => {
    });

  return () => {
    cancelled = true;
  };
}, [isOpen, initialType, selectedModule?._id]);

  if (!isOpen) return null;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0] || null;
    if (!selectedFile) {
      setFile(null);
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      toast.error("The maximum file size is 20 MB");
      event.target.value = "";
      setFile(null);
      return;
    }

    setFile(selectedFile);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!file) {
      toast.error("Choose a file to upload");
      return;
    }

    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      if (value !== "") payload.append(key, value);
    });
    payload.append("file", file);

setIsUploading(true);

try {
  let thumbnail = null;

  try {
    thumbnail = await createResourceThumbnail(file);
  } catch (thumbnailError) {
    console.warn("Thumbnail generation failed:", thumbnailError);
  }

  if (thumbnail) {
    payload.append("thumbnail", thumbnail);
  }

  const { data } = await api.post("/api/resources", payload);
      toast.success("Resource uploaded successfully");
      onUploaded?.(data.resource);
      onClose();
    } catch (error) {
      console.error("Resource upload error:", error.response?.data || error);
      toast.error(
        error.response?.data?.message || "Unable to upload this resource",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const inputClass = `mt-2 h-11 sm:h-10 ${fieldClass}`;
  const labelClass = "text-sm font-medium text-ink";

  const handleClose = () => {
    if (!isUploading) onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      title="Upload a resource"
      description="Share useful material with your university community."
      footer={
        <>
          <Button variant="ghost" onClick={handleClose} disabled={isUploading}>
            Cancel
          </Button>
          <Button type="submit" form="upload-resource-form" variant="primary" loading={isUploading}>
            {isUploading ? "Uploading" : "Upload resource"}
          </Button>
        </>
      }
    >
      <form id="upload-resource-form" onSubmit={handleSubmit} className="flex flex-col gap-5 pt-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Resource type <span className="text-brand-strong">*</span>
              <select
                name="type"
                value={form.type}
                onChange={handleChange}
                required
                className={inputClass}
              >
                <option value="summary">Summary</option>
                <option value="exam">Past exam</option>
                <option value="lecture">Lecture</option>
                <option value="exercise">Exercise</option>
                <option value="project">Project</option>
                <option value="other">Other</option>
              </select>
            </label>

            <label className={labelClass}>
              Module / course <span className="text-brand-strong">*</span>
              <input
                name="module"
                value={form.module}
                onChange={handleChange}
                required
                maxLength={100}
                  readOnly={Boolean(selectedModule)}
                placeholder="e.g. Urban Sociology"
                className={inputClass}
              />
            </label>
          </div>

          <label className={labelClass}>
            Title <span className="text-brand-strong">*</span>
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              required
              maxLength={120}
              placeholder="Give your resource a clear title"
              className={inputClass}
            />
          </label>

          <label className={labelClass}>
            Description
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={3}
              maxLength={1000}
              placeholder="What does this resource cover?"
              className="mt-2 w-full resize-y rounded-md border border-line-strong bg-surface px-3 py-3 text-sm leading-6 text-ink outline-none transition placeholder:text-ink-3 focus:border-brand-strong/30 focus:ring-2 focus:ring-brand-strong/10"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Professor <span className="text-xs font-normal text-ink-3">(optional)</span>
              <input
                name="professor"
                value={form.professor}
                onChange={handleChange}
                maxLength={100}
                placeholder="Professor's name"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              Semester
              <select
                name="semester"
                disabled={Boolean(selectedModule)}
                value={form.semester}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="">Select semester</option>
                {Array.from({ length: 10 }, (_, index) => `S${index + 1}`).map(
                  (semester) => (
                    <option key={semester} value={semester}>
                      {semester}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>

          {form.type === "exam" && (
            <label className={labelClass}>
              Exam year
              <input
                name="examYear"
                type="number"
                min="1900"
                max="2100"
                value={form.examYear}
                onChange={handleChange}
                placeholder="e.g. 2025"
                className={inputClass}
              />
            </label>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              University
              <input
                name="university"
                value={form.university}
                onChange={handleChange}
                maxLength={150}
                readOnly={Boolean(selectedModule)}
                placeholder="Your university"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              Faculty
              <input
                name="faculty"
                value={form.faculty}
                onChange={handleChange}
                maxLength={150}
                readOnly={Boolean(selectedModule)}
                placeholder="Your faculty"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              Department
              <input
                name="department"
                value={form.department}
                onChange={handleChange}
                maxLength={150}
                readOnly={Boolean(selectedModule)}
                placeholder="Your department"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              Academic year
              <select
                name="academicYear"
                disabled={Boolean(selectedModule)}
                value={form.academicYear}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="">Select year</option>
                {[1, 2, 3, 4, 5].map((year) => (
                  <option key={year} value={year}>
                    Year {year}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className={labelClass}>
            Tags
            <input
              name="tags"
              value={form.tags}
              onChange={handleChange}
              placeholder="e.g. revision, diagrams, exam preparation"
              className={inputClass}
            />
            <span className="mt-1 block text-xs font-normal text-ink-3">
              Separate tags with commas. You can add up to 10.
            </span>
          </label>

          <label className={labelClass}>
            File <span className="text-brand-strong">*</span>
            <input
              type="file"
              accept={ACCEPTED_FILES}
              onChange={handleFileChange}
              className="peer sr-only"
              id="resource-file-input"
            />
            <span className="mt-2 flex min-h-16 cursor-pointer items-center peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-strong gap-3 rounded-md border border-dashed border-line-strong bg-surface px-4 py-3 transition hover:border-brand-strong/30 hover:bg-brand/4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand/10 text-brand-strong">
                {file ? <FileText size={19} /> : <FileUp size={19} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">
                  {file ? file.name : "Choose a document or image"}
                </span>
                <span className="mt-1 block text-xs text-ink-3">
                  {file
                    ? formatFileSize(file.size)
                    : "PDF, Word, PowerPoint, Excel, JPG, PNG or WebP · Max 20 MB"}
                </span>
              </span>
              <span className="text-xs font-semibold text-brand-strong">Browse</span>
            </span>
          </label>

        </form>
    </Modal>
  );
}
