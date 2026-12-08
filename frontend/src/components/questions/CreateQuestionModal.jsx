import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Send } from "lucide-react";
import api from "../../api/api";
import Button from "../ui/Button";
import Field, { Input, Select, Textarea } from "../ui/Field";
import Modal from "../ui/Modal";

const initialForm = {
  title: "",
  body: "",
  module: "",
  semester: "",
  tags: "",
};

export default function CreateQuestionModal({ isOpen, onClose, onCreated,  selectedModule = null, }) {
  const [form, setForm] = useState(initialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
  if (!isOpen || !selectedModule) return;

  setForm((current) => ({
    ...current,
    module: selectedModule.name || "",
    semester: selectedModule.semester || "",
  }));
}, [isOpen, selectedModule?._id]);

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.title.trim() || !form.body.trim() || !form.module.trim()) {
      toast.error("Please complete all required fields");
      return;
    }

    setIsSubmitting(true);

    try {
const { data } = await api.post("/api/questions", {
  title: form.title.trim(),
  body: form.body.trim(),
  module: form.module.trim(),
  semester: selectedModule?.semester || form.semester,
  tags: form.tags,

  ...(selectedModule && {
    university: selectedModule.university,
    faculty: selectedModule.faculty,
    department: selectedModule.department,
    program: selectedModule.program || "",
    academicYear: selectedModule.academicYear,
  }),
});

      toast.success("Question published successfully");
      onCreated?.(data.question);
      setForm(initialForm);
      onClose();
    } catch (error) {
      console.error("Create question error:", error.response?.data || error);
      toast.error(error.response?.data?.message || "Unable to publish your question");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      title="Ask a question"
      description="Share what you're stuck on. The more context you give, the better the answers."
      footer={
        <>
          <Button variant="ghost" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="ask-question-form" variant="primary" loading={isSubmitting}>
            {!isSubmitting && <Send size={16} aria-hidden="true" />}
            {isSubmitting ? "Publishing" : "Publish question"}
          </Button>
        </>
      }
    >
      <form id="ask-question-form" onSubmit={handleSubmit} className="flex flex-col gap-5 pt-1">
        <Field label="Title" hint={`${form.title.length}/160`}>
          <Input
            type="text"
            data-autofocus
            value={form.title}
            onChange={(event) => updateField("title", event.target.value)}
            maxLength={160}
            placeholder="What do you need help with?"
            required
          />
        </Field>

        <Field label="Details" hint={`${form.body.length}/5000`}>
          <Textarea
            value={form.body}
            onChange={(event) => updateField("body", event.target.value)}
            maxLength={5000}
            rows={6}
            placeholder="What have you tried, and where are you stuck?"
            required
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Module">
            <Input
              type="text"
              value={form.module}
              onChange={(event) => updateField("module", event.target.value)}
              maxLength={100}
                readOnly={Boolean(selectedModule)}
              placeholder="e.g. Urban planning"
              required
            />
          </Field>

          <Field label="Semester" optional>
            <Select
              value={form.semester}
              disabled={Boolean(selectedModule)}
              onChange={(event) => updateField("semester", event.target.value)}
            >
              <option value="">Select semester</option>
              {Array.from({ length: 10 }, (_, index) => (
                <option key={index + 1} value={`S${index + 1}`}>
                  Semester {index + 1}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Tags" optional hint="Separate with commas. Up to 10 tags.">
          <Input
            type="text"
            value={form.tags}
            onChange={(event) => updateField("tags", event.target.value)}
            placeholder="urban planning, transport, QGIS"
          />
        </Field>
      </form>
    </Modal>
  );
}
