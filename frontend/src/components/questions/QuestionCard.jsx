import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowUp, MessageCircle, Pencil, Trash2, X, Check } from "lucide-react";

import api from "../../api/api";
import Avatar from "../chat/components/Avatar";
import Button from "../ui/Button";
import Field, { Input, Textarea } from "../ui/Field";
import Tag from "../ui/Tag";

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Recently posted";

  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function QuestionCard({
  question,
  currentUserId,
  onUpdated,
  onDeleted,
}) {
  const author = question.author || {};
  const isOwner =
    Boolean(currentUserId) && String(currentUserId) === String(author._id);

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [editForm, setEditForm] = useState({
    title: question.title || "",
    body: question.body || "",
    module: question.module || "",
    semester: question.semester || "",
  });

  const [isUpvoted, setIsUpvoted] = useState(Boolean(question.isUpvoted));

  const [upvotesCount, setUpvotesCount] = useState(question.upvotesCount || 0);

  const [isVoting, setIsVoting] = useState(false);

  const handleUpvote = async () => {
    if (isVoting) return;

    setIsVoting(true);

    const nextState = !isUpvoted;

    try {
      const { data } = nextState
        ? await api.post(`/api/questions/${question._id}/like`)
        : await api.delete(`/api/questions/${question._id}/like`);

      setIsUpvoted(data.isUpvoted);
      setUpvotesCount(data.upvotesCount);
    } catch (error) {
      console.error("Question upvote error:", error.response?.data || error);

      toast.error(error.response?.data?.message || "Unable to update upvote");
    } finally {
      setIsVoting(false);
    }
  };

  const handleStartEdit = () => {
    setEditForm({
      title: question.title || "",
      body: question.body || "",
      module: question.module || "",
      semester: question.semester || "",
    });

    setIsEditing(true);
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();

    const title = editForm.title.trim();
    const body = editForm.body.trim();
    const module = editForm.module.trim();

    if (!title || !body || !module) {
      toast.error("Title, details and module are required");
      return;
    }

    setIsSaving(true);

    try {
      const { data } = await api.patch(`/api/questions/${question._id}`, {
        ...editForm,
        title,
        body,
        module,
      });

      onUpdated?.(data.question);
      setIsEditing(false);

      toast.success("Question updated successfully");
    } catch (error) {
      console.error("Edit question error:", error);

      toast.error(error.response?.data?.message || "Unable to update question");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      "Delete this question and all its answers? This cannot be undone.",
    );

    if (!confirmed || isDeleting) return;

    setIsDeleting(true);

    try {
      await api.delete(`/api/questions/${question._id}`);

      onDeleted?.(question._id);

      toast.success("Question deleted successfully");
    } catch (error) {
      console.error("Delete question error:", error);

      toast.error(error.response?.data?.message || "Unable to delete question");
    } finally {
      setIsDeleting(false);
    }
  };


  const answersCount = question.answersCount || 0;
  const updateField = (key) => (event) =>
    setEditForm((current) => ({ ...current, [key]: event.target.value }));

  return (
    <article className="py-5 sm:py-6">
      <header className="flex items-center gap-3">
        <Avatar
          name={author.name || "Nahj student"}
          avatar={author.avatar}
          size={32}
        />
        <p className="min-w-0 truncate text-sm text-ink-3">
          <span className="font-medium text-ink">{author.name || "Nahj student"}</span>
          <span className="hidden sm:inline">
            <span className="mx-2 text-line-strong" aria-hidden="true">/</span>
            {author.university || question.university || "University student"}
          </span>
          <span className="mx-2 text-line-strong" aria-hidden="true">/</span>
          <time dateTime={question.createdAt}>{formatDate(question.createdAt)}</time>
        </p>
      </header>

      {isEditing ? (
        <form onSubmit={handleSaveEdit} className="mt-4 flex flex-col gap-4">
          <Field label="Title">
            <Input value={editForm.title} onChange={updateField("title")} maxLength={160} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Module">
              <Input value={editForm.module} onChange={updateField("module")} maxLength={100} />
            </Field>
            <Field label="Semester" optional>
              <Input value={editForm.semester} onChange={updateField("semester")} maxLength={20} />
            </Field>
          </div>
          <Field label="Details">
            <Textarea value={editForm.body} onChange={updateField("body")} maxLength={5000} rows={5} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsEditing(false)} disabled={isSaving}>
              <X size={16} aria-hidden="true" />
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={isSaving}>
              {!isSaving && <Check size={16} aria-hidden="true" />}
              Save changes
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-3">
          <h3 className="text-lg font-semibold leading-snug text-ink">
            <Link
              to={`/questions/${question._id}`}
              className="transition-colors hover:text-brand-strong"
            >
              {question.title}
            </Link>
          </h3>

          {(question.module || question.semester || question.department) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {question.module && <Tag>{question.module}</Tag>}
              {question.semester && <Tag>{question.semester}</Tag>}
              {question.department && <Tag>{question.department}</Tag>}
            </div>
          )}

          <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-ink-2">
            {question.body}
          </p>

          {question.tags?.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-ink-3">
              {question.tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </p>
          )}
        </div>
      )}

      <footer className="-ml-3 mt-3 flex flex-wrap items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleUpvote}
          disabled={isVoting}
          aria-pressed={isUpvoted}
          aria-label={`${isUpvoted ? "Remove upvote" : "Upvote"}, ${upvotesCount} upvotes`}
          className={isUpvoted ? "text-brand-strong" : undefined}
        >
          <ArrowUp size={16} strokeWidth={isUpvoted ? 3 : 2} aria-hidden="true" />
          <span className="tabular-nums">{upvotesCount}</span>
        </Button>

        {!isEditing && (
          <Button
            as={Link}
            to={`/questions/${question._id}`}
            variant="ghost"
            size="sm"
            aria-label={`${answersCount} ${answersCount === 1 ? "answer" : "answers"}, open discussion`}
          >
            <MessageCircle size={16} aria-hidden="true" />
            <span className="tabular-nums">{answersCount}</span>
            <span>{answersCount === 1 ? "answer" : "answers"}</span>
          </Button>
        )}

        {isOwner && !isEditing && (
          <span className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" onClick={handleStartEdit} aria-label="Edit question">
              <Pencil size={16} />
            </Button>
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
          </span>
        )}
      </footer>
    </article>
  );
}
