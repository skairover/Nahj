import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ArrowUp,
  MessageCircle,
  Send,
  LoaderCircle,
  CalendarDays,
  Pencil,
  Trash2,
  X,
  ChevronDown,
  ChevronUp,
  Check,
} from "lucide-react";

import api from "../api/api";
import PageContainer from "../components/layout/PageContainer";
import Avatar from "../components/chat/components/Avatar";

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Recently";

  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function QuestionDiscussionPage() {
  const { id } = useParams();

  const [question, setQuestion] = useState(null);
  const [answers, setAnswers] = useState([]);

  const [answerText, setAnswerText] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const [isQuestionLiking, setIsQuestionLiking] = useState(false);

  const [isQuestionUpvoted, setIsQuestionUpvoted] = useState(false);
  const [questionUpvotesCount, setQuestionUpvotesCount] = useState(0);

  const [answerSort, setAnswerSort] = useState("popular");

  const [busyAnswerIds, setBusyAnswerIds] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState(null);

  const [editingAnswerId, setEditingAnswerId] = useState(null);
  const [editingAnswerText, setEditingAnswerText] = useState("");
  const [isSavingAnswer, setIsSavingAnswer] = useState(false);
  const [deletingAnswerIds, setDeletingAnswerIds] = useState([]);

  const navigate = useNavigate();

  const [isEditingQuestion, setIsEditingQuestion] = useState(false);
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);
  const [isDeletingQuestion, setIsDeletingQuestion] = useState(false);

  const [questionEditForm, setQuestionEditForm] = useState({
    title: "",
    body: "",
    module: "",
    semester: "",
    department: "",
    tags: "",
  });
  const [commentsByAnswer, setCommentsByAnswer] = useState({});
  const [expandedCommentIds, setExpandedCommentIds] = useState([]);
  const [loadedCommentIds, setLoadedCommentIds] = useState([]);
  const [loadingCommentIds, setLoadingCommentIds] = useState([]);
  const [postingCommentIds, setPostingCommentIds] = useState([]);
  const [deletingCommentIds, setDeletingCommentIds] = useState([]);
  const [commentDrafts, setCommentDrafts] = useState({});

  const isQuestionAuthor =
    Boolean(currentUserId) &&
    String(currentUserId) === String(question?.author?._id);
  useEffect(() => {
    let cancelled = false;

    const loadDiscussion = async () => {
      try {
        const [questionResponse, answersResponse] = await Promise.all([
          api.get(`/api/questions/${id}`),
          api.get(`/api/questions/${id}/answers`),
        ]);

        if (cancelled) return;

        const questionData = questionResponse.data.question;

        setQuestion(questionData);
        setAnswers(answersResponse.data.answers || []);
        try {
          const { data } = await api.get("/api/users/me");

          if (!cancelled) {
            setCurrentUserId(data.user?._id);
          }
        } catch (profileError) {
          console.error("Could not retrieve current user:", profileError);
        }

        setIsQuestionUpvoted(Boolean(questionData.isUpvoted));
        setQuestionUpvotesCount(questionData.upvotesCount || 0);

        setErrorMessage("");
      } catch (error) {
        if (cancelled) return;

        console.error("Load discussion error:", error.response?.data || error);

        setErrorMessage(
          error.response?.data?.message || "Unable to load this discussion.",
        );
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadDiscussion();

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Like or unlike the question.
  const handleQuestionLike = async () => {
    if (isQuestionLiking) return;

    setIsQuestionLiking(true);

    const nextState = !isQuestionUpvoted;

    try {
      const { data } = nextState
        ? await api.post(`/api/questions/${id}/like`)
        : await api.delete(`/api/questions/${id}/like`);

      setIsQuestionUpvoted(data.isUpvoted);
      setQuestionUpvotesCount(data.upvotesCount);
    } catch (error) {
      console.error("Question upvote error:", error);

      toast.error(error.response?.data?.message || "Unable to update upvote");
    } finally {
      setIsQuestionLiking(false);
    }
  };

  // Submit a new answer.
  const handleAnswerSubmit = async (event) => {
    event.preventDefault();

    const body = answerText.trim();

    if (!body) {
      toast.error("Please write an answer first");
      return;
    }

    if (isPosting) return;

    setIsPosting(true);

    try {
      const { data } = await api.post(`/api/questions/${id}/answers`, { body });

      setAnswers((current) => [...current, data.answer]);

      setAnswerText("");

      toast.success("Your answer was published");
    } catch (error) {
      console.error("Submit answer error:", error);

      toast.error(error.response?.data?.message || "Unable to submit answer");
    } finally {
      setIsPosting(false);
    }
  };

  // Like or unlike an answer.
  const handleAnswerLike = async (answer) => {
    if (busyAnswerIds.includes(answer._id)) return;

    setBusyAnswerIds((current) => [...current, answer._id]);

    const nextState = !answer.isUpvoted;

    try {
      const { data } = nextState
        ? await api.post(`/api/questions/answers/${answer._id}/like`)
        : await api.delete(`/api/questions/answers/${answer._id}/like`);

      setAnswers((current) =>
        current.map((item) =>
          item._id === answer._id
            ? {
                ...item,
                isUpvoted: data.isUpvoted,
                upvotesCount: data.upvotesCount,
              }
            : item,
        ),
      );
    } catch (error) {
      console.error("Answer upvote error:", error);

      toast.error(error.response?.data?.message || "Unable to update upvote");
    } finally {
      setBusyAnswerIds((current) =>
        current.filter((answerId) => answerId !== answer._id),
      );
    }
  };

  // Start editing an answer.
  const handleStartEdit = (answer) => {
    setEditingAnswerId(answer._id);
    setEditingAnswerText(answer.body);
  };

  // Cancel editing.
  const handleCancelEdit = () => {
    setEditingAnswerId(null);
    setEditingAnswerText("");
  };

  // Save edited answer.
  const handleSaveAnswer = async (answerId) => {
    const body = editingAnswerText.trim();

    if (!body) {
      toast.error("Answer cannot be empty");
      return;
    }

    if (body.length > 5000) {
      toast.error("Answer cannot exceed 5000 characters");
      return;
    }

    if (isSavingAnswer) return;

    setIsSavingAnswer(true);

    try {
      const { data } = await api.patch(`/api/questions/answers/${answerId}`, {
        body,
      });

      setAnswers((current) =>
        current.map((answer) =>
          answer._id === answerId ? data.answer : answer,
        ),
      );

      setEditingAnswerId(null);
      setEditingAnswerText("");

      toast.success("Answer updated successfully");
    } catch (error) {
      console.error("Edit answer error:", error);

      toast.error(error.response?.data?.message || "Unable to update answer");
    } finally {
      setIsSavingAnswer(false);
    }
  };

  // Delete an answer.
  const handleDeleteAnswer = async (answerId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this answer?",
    );

    if (!confirmed) return;

    setDeletingAnswerIds((current) => [...current, answerId]);

    try {
      await api.delete(`/api/questions/answers/${answerId}`);

      setAnswers((current) =>
        current.filter((answer) => answer._id !== answerId),
      );

      toast.success("Answer deleted successfully");
    } catch (error) {
      console.error("Delete answer error:", error);

      toast.error(error.response?.data?.message || "Unable to delete answer");
    } finally {
      setDeletingAnswerIds((current) =>
        current.filter((id) => id !== answerId),
      );
    }
  };
  const sortedAnswers = [...answers].sort((a, b) => {
    const dateA = new Date(a.createdAt).getTime();
    const dateB = new Date(b.createdAt).getTime();

    if (answerSort === "newest") {
      return dateB - dateA;
    }

    const upvoteDifference = (b.upvotesCount || 0) - (a.upvotesCount || 0);

    return upvoteDifference || dateB - dateA;
  });

  const handleToggleComments = async (answerId) => {
    if (expandedCommentIds.includes(answerId)) {
      setExpandedCommentIds((current) =>
        current.filter((id) => id !== answerId),
      );
      return;
    }

    setExpandedCommentIds((current) => [...current, answerId]);

    if (loadedCommentIds.includes(answerId)) return;

    setLoadingCommentIds((current) => [...current, answerId]);

    try {
      const { data } = await api.get(
        `/api/questions/answers/${answerId}/comments`,
      );

      setCommentsByAnswer((current) => ({
        ...current,
        [answerId]: data.comments || [],
      }));

      setLoadedCommentIds((current) => [...current, answerId]);
    } catch (error) {
      console.error("Load comments error:", error);

      toast.error(error.response?.data?.message || "Unable to load comments");

      setExpandedCommentIds((current) =>
        current.filter((id) => id !== answerId),
      );
    } finally {
      setLoadingCommentIds((current) =>
        current.filter((id) => id !== answerId),
      );
    }
  };

  const handleCommentSubmit = async (event, answerId) => {
    event.preventDefault();

    const body = (commentDrafts[answerId] || "").trim();

    if (!body) {
      toast.error("Please write a comment first");
      return;
    }

    if (body.length > 2000) {
      toast.error("Comment cannot exceed 2000 characters");
      return;
    }

    if (postingCommentIds.includes(answerId)) return;

    setPostingCommentIds((current) => [...current, answerId]);

    try {
      const { data } = await api.post(
        `/api/questions/answers/${answerId}/comments`,
        { body },
      );

      setCommentsByAnswer((current) => ({
        ...current,
        [answerId]: [...(current[answerId] || []), data.comment],
      }));

      setAnswers((current) =>
        current.map((answer) =>
          answer._id === answerId
            ? {
                ...answer,
                commentsCount: (answer.commentsCount || 0) + 1,
              }
            : answer,
        ),
      );

      setCommentDrafts((current) => ({
        ...current,
        [answerId]: "",
      }));

      toast.success("Comment posted");
    } catch (error) {
      console.error("Post comment error:", error);

      toast.error(error.response?.data?.message || "Unable to post comment");
    } finally {
      setPostingCommentIds((current) =>
        current.filter((id) => id !== answerId),
      );
    }
  };

  const handleDeleteComment = async (answerId, commentId) => {
    if (!window.confirm("Delete this comment?")) return;

    setDeletingCommentIds((current) => [...current, commentId]);

    try {
      await api.delete(`/api/questions/answers/comments/${commentId}`);

      setCommentsByAnswer((current) => ({
        ...current,
        [answerId]: (current[answerId] || []).filter(
          (comment) => comment._id !== commentId,
        ),
      }));

      setAnswers((current) =>
        current.map((answer) =>
          answer._id === answerId
            ? {
                ...answer,
                commentsCount: Math.max(0, (answer.commentsCount || 0) - 1),
              }
            : answer,
        ),
      );

      toast.success("Comment deleted");
    } catch (error) {
      console.error("Delete comment error:", error);

      toast.error(error.response?.data?.message || "Unable to delete comment");
    } finally {
      setDeletingCommentIds((current) =>
        current.filter((id) => id !== commentId),
      );
    }
  };

  // Start editing the question.
  const handleStartQuestionEdit = () => {
    setQuestionEditForm({
      title: question.title || "",
      body: question.body || "",
      module: question.module || "",
      semester: question.semester || "",
      department: question.department || "",
      tags: question.tags?.join(", ") || "",
    });

    setIsEditingQuestion(true);
  };

  // Cancel question editing.
  const handleCancelQuestionEdit = () => {
    setIsEditingQuestion(false);
  };

  // Save question changes.
  const handleSaveQuestion = async (event) => {
    event.preventDefault();

    const title = questionEditForm.title.trim();
    const body = questionEditForm.body.trim();
    const module = questionEditForm.module.trim();

    if (!title || !body || !module) {
      toast.error("Title, details and module are required");
      return;
    }

    if (isSavingQuestion) return;

    setIsSavingQuestion(true);

    try {
      const { data } = await api.patch(`/api/questions/${id}`, {
        ...questionEditForm,
        title,
        body,
        module,
        tags: questionEditForm.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      });

      setQuestion(data.question);
      setIsEditingQuestion(false);

      toast.success("Question updated successfully");
    } catch (error) {
      console.error("Update question error:", error);

      toast.error(error.response?.data?.message || "Unable to update question");
    } finally {
      setIsSavingQuestion(false);
    }
  };

  // Delete question and its answers.
  const handleDeleteQuestion = async () => {
    const confirmed = window.confirm(
      "Delete this question and all its answers? This cannot be undone.",
    );

    if (!confirmed || isDeletingQuestion) return;

    setIsDeletingQuestion(true);

    try {
      await api.delete(`/api/questions/${id}`);

      toast.success("Question deleted successfully");

      navigate("/questions", { replace: true });
    } catch (error) {
      console.error("Delete question error:", error);

      toast.error(error.response?.data?.message || "Unable to delete question");
    } finally {
      setIsDeletingQuestion(false);
    }
  };

  const isCurrentQuestion = question && String(question._id) === String(id);

  return (
    <PageContainer width="narrow">
      <div className="min-w-0">
        <div className="min-w-0">
          {/* Back navigation */}
          <Link
            to="/questions"
            className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm text-ink-3 transition hover:text-brand-strong"
          >
            <ArrowLeft size={17} />
            Back to questions
          </Link>

          {isLoading && (
            <div className="flex items-center justify-center gap-3 rounded-md border border-line bg-surface p-12 text-sm text-ink-3">
              <LoaderCircle size={19} className="animate-spin" />
              Loading discussion...
            </div>
          )}

          {!isLoading && errorMessage && (
            <div className="rounded-md border border-danger/10 bg-danger/4 p-6 text-sm text-danger">
              {errorMessage}
            </div>
          )}

          {!isLoading && !errorMessage && isCurrentQuestion && (
            <>
              {/* Question */}
              <section className="rounded-md border border-line bg-surface p-5 sm:p-7">
                {/* Author */}
                <div className="flex items-center gap-3">
                  <Link to={`/profile/${question.author?._id}`}>
                    <Avatar
                      name={question.author?.name || "Nahj student"}
                      avatar={question.author?.avatar}
                      color={question.author?.color || "#2563EB"}
                      size={46}
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/profile/${question.author?._id}`}
                      className="truncate text-sm font-semibold text-ink hover:text-brand-strong"
                    >
                      {question.author?.name || "Nahj student"}
                    </Link>

                    <p className="truncate text-xs text-ink-3">
                      {question.author?.university ||
                        question.university ||
                        "University student"}
                    </p>
                  </div>

                  <span className="rounded-full border border-brand-strong/15 bg-brand/10 px-3 py-1.5 text-xs font-medium text-brand-strong">
                    Question
                  </span>
                </div>

                {isEditingQuestion && (
                  <form
                    onSubmit={handleSaveQuestion}
                    className="mt-6 flex flex-col gap-4"
                  >
                    <input
                      value={questionEditForm.title}
                      onChange={(event) =>
                        setQuestionEditForm((current) => ({
                          ...current,
                          title: event.target.value,
                        }))
                      }
                      maxLength={160}
                      placeholder="Question title"
                      className="w-full rounded-md border border-line-strong bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-brand-strong/30"
                    />

                    <input
                      value={questionEditForm.module}
                      onChange={(event) =>
                        setQuestionEditForm((current) => ({
                          ...current,
                          module: event.target.value,
                        }))
                      }
                      maxLength={100}
                      placeholder="Module"
                      className="w-full rounded-md border border-line-strong bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-brand-strong/30"
                    />

                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        value={questionEditForm.semester}
                        onChange={(event) =>
                          setQuestionEditForm((current) => ({
                            ...current,
                            semester: event.target.value,
                          }))
                        }
                        maxLength={20}
                        placeholder="Semester"
                        className="w-full rounded-md border border-line-strong bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-brand-strong/30"
                      />

                      <input
                        value={questionEditForm.department}
                        onChange={(event) =>
                          setQuestionEditForm((current) => ({
                            ...current,
                            department: event.target.value,
                          }))
                        }
                        maxLength={150}
                        placeholder="Department"
                        className="w-full rounded-md border border-line-strong bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-brand-strong/30"
                      />
                    </div>

                    <textarea
                      value={questionEditForm.body}
                      onChange={(event) =>
                        setQuestionEditForm((current) => ({
                          ...current,
                          body: event.target.value,
                        }))
                      }
                      maxLength={5000}
                      rows={5}
                      placeholder="Question details"
                      className="w-full resize-y rounded-md border border-line-strong bg-surface px-4 py-3 text-sm leading-7 text-ink outline-none focus:border-brand-strong/30"
                    />

                    <input
                      value={questionEditForm.tags}
                      onChange={(event) =>
                        setQuestionEditForm((current) => ({
                          ...current,
                          tags: event.target.value,
                        }))
                      }
                      placeholder="Tags separated by commas"
                      className="w-full rounded-md border border-line-strong bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-brand-strong/30"
                    />

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={handleCancelQuestionEdit}
                        disabled={isSavingQuestion}
                        className="inline-flex items-center gap-2 rounded-md border border-line-strong px-3 py-2 text-xs text-ink-2 hover:bg-raised"
                      >
                        <X size={14} />
                        Cancel
                      </button>

                      <button
                        type="submit"
                        disabled={isSavingQuestion}
                        className="inline-flex items-center gap-2 rounded-md border border-brand-strong/20 bg-brand/10 px-4 py-2 text-xs font-semibold text-brand-strong hover:bg-brand/15 disabled:opacity-50"
                      >
                        {isSavingQuestion ? (
                          <LoaderCircle size={14} className="animate-spin" />
                        ) : (
                          <Check size={14} />
                        )}
                        Save changes
                      </button>
                    </div>
                  </form>
                )}
                {!isEditingQuestion && (
                  <>
                    {/* Title */}
                    <h1 className="mt-6 break-words font-serif text-2xl font-medium leading-tight text-ink sm:text-3xl">
                      {question.title}
                    </h1>

                    {/* Academic details */}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {question.module && (
                        <span className="rounded-md border border-brand/15 bg-brand/10 px-3 py-1.5 text-xs text-brand-strong">
                          {question.module}
                        </span>
                      )}

                      {question.semester && (
                        <span className="rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs text-ink-2">
                          {question.semester}
                        </span>
                      )}

                      {question.department && (
                        <span className="rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs text-ink-2">
                          {question.department}
                        </span>
                      )}
                    </div>

                    {/* Body */}
                    <p className="mt-6 whitespace-pre-wrap wrap-break-words text-sm leading-8 text-ink-2">
                      {question.body}
                    </p>

                    {/* Tags */}
                    {question.tags?.length > 0 && (
                      <div className="mt-5 flex flex-wrap gap-2">
                        {question.tags.map((tag) => (
                          <span key={tag} className="text-xs text-ink-3">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {/* Question actions */}
                <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                  <div className="flex items-center gap-2 text-xs text-ink-3">
                    <CalendarDays size={15} />
                    {formatDate(question.createdAt)}
                  </div>

                  <button
                    type="button"
                    onClick={handleQuestionLike}
                    disabled={isQuestionLiking}
                    className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm transition disabled:opacity-50 ${
                      isQuestionUpvoted
                        ? "text-brand-strong"
                        : "text-ink-2 hover:bg-raised hover:text-ink"
                    }`}
                  >
                    {isQuestionLiking ? (
                      <LoaderCircle size={17} className="animate-spin" />
                    ) : (
                      <ArrowUp
                        size={19}
                        strokeWidth={2.5}
                        className={isQuestionUpvoted ? "stroke-3" : ""}
                      />
                    )}
                    {questionUpvotesCount} upvotes
                  </button>

                  {isQuestionAuthor && !isEditingQuestion && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleStartQuestionEdit}
                        title="Edit question"
                        aria-label="Edit question"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line-strong text-ink-2 transition hover:bg-raised hover:text-ink"
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        onClick={handleDeleteQuestion}
                        disabled={isDeletingQuestion}
                        title="Delete question"
                        aria-label="Delete question"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-danger/10 text-ink-3 transition hover:bg-danger/10 hover:text-danger disabled:opacity-50"
                      >
                        {isDeletingQuestion ? (
                          <LoaderCircle size={15} className="animate-spin" />
                        ) : (
                          <Trash2 size={15} />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* Answers heading */}
              <div className="mb-5 mt-9">
                <h2 className="text-xl font-semibold text-ink">Answers</h2>

                <p className="mt-1 text-xs text-ink-3">
                  {answers.length}{" "}
                  {answers.length === 1 ? "response" : "responses"}
                </p>
                <select
                  value={answerSort}
                  aria-label="Sort answers"
                  onChange={(event) => setAnswerSort(event.target.value)}
                  className="h-10 rounded-md border border-field bg-canvas px-3 text-xs text-ink-2 focus:border-brand-strong"
                >
                  <option value="popular">Popular</option>
                  <option value="newest">Newest</option>
                </select>
              </div>

              {/* Answer form */}
              <form
                onSubmit={handleAnswerSubmit}
                className="mb-6 rounded-md border border-line bg-surface p-5 sm:p-6"
              >
                <label
                  htmlFor="answer-body"
                  className="mb-3 block text-sm font-semibold text-ink"
                >
                  Share your answer
                </label>

                <textarea
                  id="answer-body"
                  value={answerText}
                  onChange={(event) => setAnswerText(event.target.value)}
                  maxLength={5000}
                  rows={5}
                  placeholder="Explain your answer clearly. You can include the steps or reasoning..."
                  className="w-full resize-y rounded-md border border-line bg-surface px-4 py-3 text-sm leading-7 text-ink outline-none transition placeholder:text-ink-3 focus:border-brand-strong/25"
                />

                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="text-xs text-ink-3">
                    {answerText.length}/5000
                  </span>

                  <button
                    type="submit"
                    disabled={isPosting || !answerText.trim()}
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-strong/20 bg-brand/10 px-5 py-2.5 text-sm font-semibold text-brand-strong transition hover:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isPosting ? (
                      <LoaderCircle size={16} className="animate-spin" />
                    ) : (
                      <Send size={16} />
                    )}

                    {isPosting ? "Publishing..." : "Post answer"}
                  </button>
                </div>
              </form>

              {/* Answers list */}
              <div className="flex flex-col gap-4">
                {sortedAnswers.map((answer) => {
                  const answerAuthor = answer.author || {};
                  const isBusy = busyAnswerIds.includes(answer._id);

                  return (
                    <article
                      key={answer._id}
                      className="rounded-md border border-line bg-surface p-5 sm:p-6"
                    >
                      {/* Answer author */}
                      <div className="flex items-center gap-3">
                        <Link to={`/profile/${answerAuthor._id}`}>
                          <Avatar
                            name={answerAuthor.name || "Nahj student"}
                            avatar={answerAuthor.avatar}
                            color={answerAuthor.color || "#2563EB"}
                            size={40}
                          />
                        </Link>

                        <div className="min-w-0 flex-1">
                          <Link
                            to={`/profile/${answerAuthor._id}`}
                            className="truncate text-sm font-semibold text-ink hover:text-brand-strong"
                          >
                            {answerAuthor.name || "Nahj student"}
                          </Link>

                          <p className="text-xs text-ink-3">
                            {formatDate(answer.createdAt)}
                          </p>
                        </div>
                      </div>

                      {/* Answer body */}
                      {editingAnswerId === answer._id ? (
                        <div className="mt-5">
                          <textarea
                            value={editingAnswerText}
                            onChange={(event) =>
                              setEditingAnswerText(event.target.value)
                            }
                            maxLength={5000}
                            rows={5}
                            className="w-full resize-y rounded-md border border-line-strong bg-surface px-4 py-3 text-sm leading-7 text-ink outline-none transition focus:border-brand-strong/30"
                          />

                          <div className="mt-3 flex items-center justify-between">
                            <span className="text-xs text-ink-3">
                              {editingAnswerText.length}/5000
                            </span>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                disabled={isSavingAnswer}
                                className="inline-flex items-center gap-2 rounded-md border border-line-strong px-3 py-2 text-xs text-ink-2 hover:bg-raised"
                              >
                                <X size={14} />
                                Cancel
                              </button>

                              <button
                                type="button"
                                onClick={() => handleSaveAnswer(answer._id)}
                                disabled={
                                  isSavingAnswer || !editingAnswerText.trim()
                                }
                                className="inline-flex items-center gap-2 rounded-md border border-brand-strong/20 bg-brand/10 px-3 py-2 text-xs font-semibold text-brand-strong hover:bg-brand/15 disabled:opacity-40"
                              >
                                {isSavingAnswer ? (
                                  <LoaderCircle
                                    size={14}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <Check size={14} />
                                )}
                                Save changes
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-5 whitespace-pre-wrap wrap-break-words text-sm leading-8 text-ink-2">
                          {answer.body}
                        </p>
                      )}

                      {/* Answer actions */}
                      <div className="mt-5 flex items-center gap-3 border-t border-line pt-4">
                        <button
                          type="button"
                          onClick={() => handleAnswerLike(answer)}
                          disabled={isBusy}
                          className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm transition disabled:opacity-50 ${
                            answer.isUpvoted
                              ? "text-brand-strong"
                              : "text-ink-3 hover:bg-raised hover:text-ink"
                          }`}
                        >
                          {isBusy ? (
                            <LoaderCircle size={16} className="animate-spin" />
                          ) : (
                            <ArrowUp
                              size={18}
                              strokeWidth={2.5}
                              className={answer.isUpvoted ? "stroke-3" : ""}
                            />
                          )}
                          {answer.upvotesCount || 0} upvotes
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleComments(answer._id)}
                          disabled={loadingCommentIds.includes(answer._id)}
                          className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-ink-3 transition hover:bg-raised hover:text-ink disabled:opacity-50"
                        >
                          {loadingCommentIds.includes(answer._id) ? (
                            <LoaderCircle size={16} className="animate-spin" />
                          ) : (
                            <MessageCircle size={16} />
                          )}
                          {answer.commentsCount || 0} comments
                          {expandedCommentIds.includes(answer._id) ? (
                            <ChevronUp size={15} />
                          ) : (
                            <ChevronDown size={15} />
                          )}
                        </button>
                        {String(answerAuthor._id) === String(currentUserId) &&
                          editingAnswerId !== answer._id && (
                            <div className="ml-auto flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleStartEdit(answer)}
                                title="Edit answer"
                                aria-label="Edit answer"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line-strong text-ink-2 transition hover:bg-raised hover:text-ink"
                              >
                                <Pencil size={15} />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteAnswer(answer._id)}
                                disabled={deletingAnswerIds.includes(
                                  answer._id,
                                )}
                                title="Delete answer"
                                aria-label="Delete answer"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-danger/10 text-ink-3 transition hover:bg-danger/10 hover:text-danger disabled:opacity-50"
                              >
                                {deletingAnswerIds.includes(answer._id) ? (
                                  <LoaderCircle
                                    size={15}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <Trash2 size={15} />
                                )}
                              </button>
                            </div>
                          )}
                      </div>
                      {expandedCommentIds.includes(answer._id) && (
                        <div className="mt-4 border-t border-line pt-4">
                          {/* Comments loading */}
                          {loadingCommentIds.includes(answer._id) && (
                            <div className="flex items-center gap-2 py-4 text-xs text-ink-3">
                              <LoaderCircle
                                size={15}
                                className="animate-spin"
                              />
                              Loading comments...
                            </div>
                          )}

                          {!loadingCommentIds.includes(answer._id) && (
                            <>
                              {/* Comments list */}
                              <div className="flex flex-col gap-4">
                                {(commentsByAnswer[answer._id] || []).map(
                                  (comment) => {
                                    const commentAuthor = comment.author || {};
                                    const isCommentOwner =
                                      String(commentAuthor._id) ===
                                      String(currentUserId);

                                    return (
                                      <div
                                        key={comment._id}
                                        className="flex items-start gap-3"
                                      >
                                        <Avatar
                                          name={
                                            commentAuthor.name || "Nahj student"
                                          }
                                          avatar={commentAuthor.avatar}
                                          color={
                                            commentAuthor.color || "#2563EB"
                                          }
                                          size={32}
                                        />

                                        <div className="min-w-0 flex-1 rounded-md border border-line bg-surface px-4 py-3">
                                          <div className="flex items-center justify-between gap-3">
                                            <div className="min-w-0">
                                              <p className="truncate text-xs font-semibold text-ink">
                                                {commentAuthor.name ||
                                                  "Nahj student"}
                                              </p>

                                              <p className="mt-1 text-xs text-ink-3">
                                                {formatDate(comment.createdAt)}
                                              </p>
                                            </div>

                                            {isCommentOwner && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleDeleteComment(
                                                    answer._id,
                                                    comment._id,
                                                  )
                                                }
                                                disabled={deletingCommentIds.includes(
                                                  comment._id,
                                                )}
                                                aria-label="Delete comment"
                                                title="Delete comment"
                                                className="shrink-0 rounded-md p-1.5 text-ink-3 transition hover:bg-danger/10 hover:text-danger disabled:opacity-50"
                                              >
                                                {deletingCommentIds.includes(
                                                  comment._id,
                                                ) ? (
                                                  <LoaderCircle
                                                    size={14}
                                                    className="animate-spin"
                                                  />
                                                ) : (
                                                  <Trash2 size={14} />
                                                )}
                                              </button>
                                            )}
                                          </div>

                                          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-ink-2">
                                            {comment.body}
                                          </p>
                                        </div>
                                      </div>
                                    );
                                  },
                                )}

                                {(commentsByAnswer[answer._id] || []).length ===
                                  0 && (
                                  <p className="py-3 text-center text-xs text-ink-3">
                                    No comments yet. Start the discussion.
                                  </p>
                                )}
                              </div>

                              {/* Comment form */}
                              <form
                                onSubmit={(event) =>
                                  handleCommentSubmit(event, answer._id)
                                }
                                className="mt-4 flex items-end gap-2"
                              >
                                <textarea
                                  value={commentDrafts[answer._id] || ""}
                                  onChange={(event) =>
                                    setCommentDrafts((current) => ({
                                      ...current,
                                      [answer._id]: event.target.value,
                                    }))
                                  }
                                  maxLength={2000}
                                  rows={2}
                                  placeholder="Write a comment..."
                                  className="min-h-11 flex-1 resize-y rounded-md border border-line bg-surface px-4 py-3 text-sm text-ink outline-none transition placeholder:text-ink-3 focus:border-brand-strong/25"
                                />

                                <button
                                  type="submit"
                                  disabled={
                                    postingCommentIds.includes(answer._id) ||
                                    !(commentDrafts[answer._id] || "").trim()
                                  }
                                  aria-label="Post comment"
                                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-brand-strong/20 bg-brand/10 text-brand-strong transition hover:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  {postingCommentIds.includes(answer._id) ? (
                                    <LoaderCircle
                                      size={17}
                                      className="animate-spin"
                                    />
                                  ) : (
                                    <Send size={17} />
                                  )}
                                </button>
                              </form>

                              <p className="mt-2 text-right text-xs text-ink-3">
                                {(commentDrafts[answer._id] || "").length}/2000
                              </p>
                            </>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}

                {answers.length === 0 && (
                  <div className="rounded-md border border-dashed border-line-strong bg-surface px-6 py-12 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-line-strong bg-surface text-ink-2">
                      <MessageCircle size={21} />
                    </div>

                    <h3 className="mt-4 font-semibold text-ink">
                      No answers yet
                    </h3>

                    <p className="mt-2 text-sm text-ink-3">
                      Be the first to share an explanation or help this student.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
