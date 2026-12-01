import { useEffect, useState } from "react";
import { MessageCircleQuestion, Plus, Search, TriangleAlert, ArrowDownUp } from "lucide-react";
import { useCurrentUser } from "../context/CurrentUserContext";
import PageContainer from "../components/layout/PageContainer";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { Input, Select } from "../components/ui/Field";
import { SkeletonRows } from "../components/ui/Loading";
import QuestionCard from "../components/questions/QuestionCard";
import api from "../api/api";
import CreateQuestionModal from "../components/questions/CreateQuestionModal";

const semesters = [
  ...Array.from({ length: 10 }, (_, index) => `S${index + 1}`),
];

export default function QuestionsPage() {
  const [questions, setQuestions] = useState([]);

  const [filters, setFilters] = useState({
    q: "",
    module: "",
    semester: "",
  });

  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
    limit: 12,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [sort, setSort] = useState("popular");
const { user } = useCurrentUser();
  const currentUserId = user?._id || null;


useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(
      async () => {
        try {
          const params = {
            page: 1,
            limit: 12,
            sort,
          };

          if (filters.q.trim()) {
            params.q = filters.q.trim();
          }

          if (filters.module.trim()) {
            params.module = filters.module.trim();
          }

          if (filters.semester) {
            params.semester = filters.semester;
          }

          const { data } = await api.get("/api/questions", {
            params,
          });

          if (cancelled) return;

          setQuestions(data.questions || []);

          setPagination(
            data.pagination || {
              page: 1,
              pages: 1,
              total: 0,
              limit: 12,
            },
          );

          setErrorMessage("");
        } catch (error) {
          if (cancelled) return;

          console.error("Load questions error:", error.response?.data || error);

          setErrorMessage(
            error.response?.data?.message ||
              "Unable to load questions. Check your connection and try again.",
          );

          setQuestions([]);
        } finally {
          if (!cancelled) {
            setIsLoading(false);
          }
        }
      },
      filters.q.trim() ? 300 : 0,
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [filters.q, filters.module, filters.semester, reloadKey, sort]);

  const updateFilter = (field, value) => {
    setFilters((current) => ({
      ...current,
      [field]: value,
    }));

    setIsLoading(true);
    setErrorMessage("");
  };

  // Load the next page.
  const loadMore = async () => {
    if (isLoadingMore || pagination.page >= pagination.pages) {
      return;
    }

    const nextPage = pagination.page + 1;

    setIsLoadingMore(true);

    try {
      const params = {
        page: nextPage,
        limit: 12,
        sort,
      };

      if (filters.q.trim()) params.q = filters.q.trim();
      if (filters.module.trim()) {
        params.module = filters.module.trim();
      }
      if (filters.semester) params.semester = filters.semester;

      const { data } = await api.get("/api/questions", {
        params,
      });

      setQuestions((current) => [...current, ...(data.questions || [])]);

      setPagination(data.pagination || pagination);
    } catch (error) {
      console.error(
        "Load more questions error:",
        error.response?.data || error,
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleQuestionCreated = () => {
    setFilters({
      q: "",
      module: "",
      semester: "",
    });

    setIsLoading(true);
    setErrorMessage("");
    setReloadKey((current) => current + 1);
  };

  const retryLoading = () => {
    setIsLoading(true);
    setErrorMessage("");
    setReloadKey((current) => current + 1);
  };

  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Questions"
        description="Ask about a module, or help someone"
        actions={
          <Button className="" variant="primary" onClick={() => setIsCreateOpen(true)}>
            <Plus size={16} aria-hidden="true" />
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
          />
          <Input
            type="search"
            value={filters.q}
            onChange={(event) => updateFilter("q", event.target.value)}
            placeholder="Search questions"
            aria-label="Search questions"
            className="pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <Input
            type="text"
            value={filters.module}
            onChange={(event) => updateFilter("module", event.target.value)}
            placeholder="Module"
            aria-label="Filter by module"
            className="sm:w-36"
          />
          <Select
            value={filters.semester}
            onChange={(event) => updateFilter("semester", event.target.value)}
            aria-label="Filter by semester"
            className="sm:w-36"
          >
            <option value="">All semesters</option>
            {semesters.map((semester) => (
              <option key={semester} value={semester}>
                {semester}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 border-b border-line pb-3">
        <p aria-live="polite" className="text-xs text-ink-3">
          {isLoading
            ? "Loading"
            : `${pagination.total} ${pagination.total === 1 ? "question" : "questions"}`}
        </p>

        <label className="flex items-center gap-2 text-xs text-ink-3">
          <ArrowDownUp size={26}/>
          <Select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value);
              setIsLoading(true);
              setErrorMessage("");
            }}
            className="h-10 w-auto py-0 pr-8 text-xs sm:h-9"
          >
            <option value="popular">Popular</option>
            <option value="newest">Newest</option>
          </Select>
        </label>
      </div>

      {isLoading && questions.length === 0 && <SkeletonRows count={5} />}

      {!isLoading && errorMessage && (
        <EmptyState
          icon={TriangleAlert}
          tone="error"
          title="Questions didn't load"
          description={errorMessage}
          action={<Button onClick={retryLoading}>Try again</Button>}
        />
      )}

      {!isLoading && !errorMessage && questions.length === 0 && (
        <EmptyState
          icon={MessageCircleQuestion}
          title="No questions found"
          description="Try another search, or start the discussion yourself."
          action={
            <Button variant="primary" onClick={() => setIsCreateOpen(true)}>
              <Plus size={16} aria-hidden="true" />
              Ask a question
            </Button>
          }
        />
      )}

      {questions.length > 0 && (
        <ul className="divide-y divide-line">
          {questions.map((question) => (
            <li key={question._id}>
              <QuestionCard
                question={question}
                currentUserId={currentUserId}
                onUpdated={(updatedQuestion) => {
                  setQuestions((current) =>
                    current.map((item) => (item._id === updatedQuestion._id ? updatedQuestion : item)),
                  );
                }}
                onDeleted={(questionId) => {
                  setQuestions((current) => current.filter((item) => item._id !== questionId));
                  setPagination((current) => ({
                    ...current,
                    total: Math.max(0, current.total - 1),
                  }));
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {pagination.page < pagination.pages && !isLoading && (
        <div className="border-t border-line pt-6">
          <Button variant="secondary" onClick={loadMore} loading={isLoadingMore} className="w-full">
            {isLoadingMore ? "Loading" : "Load more"}
          </Button>
        </div>
      )}

      <CreateQuestionModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={handleQuestionCreated}
      />
    </PageContainer>
  );
}
