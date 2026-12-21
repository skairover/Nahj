import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { RefreshCw, SearchX, TriangleAlert } from "lucide-react";

import api from "../api/api";
import { useCurrentUser } from "../context/CurrentUserContext";
import PageContainer from "../components/layout/PageContainer";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { SkeletonRows } from "../components/ui/Loading";
import { cx } from "../components/ui/cx";
import QuestionCard from "../components/questions/QuestionCard";
import ResourceCard from "../components/resources/ResourceCard";
import FeedControls from "../components/FeedControls";
import HomeAside from "../components/HomeAside";
import { Link } from "react-router-dom";

const PAGE_SIZE = 12;

const emptyPagination = {
  questions: { page: 1, pages: 1, total: 0 },
  resources: { page: 1, pages: 1, total: 0 },
};

function toFeedItems(questions = [], resources = []) {
  const questionItems = questions.map((question) => ({
    id: `question-${question._id}`,
    kind: "question",
    createdAt: question.createdAt,
    data: question,
  }));

  const resourceItems = resources.map((resource) => ({
    id: `resource-${resource._id}`,
    kind: "resource",
    createdAt: resource.createdAt,
    data: resource,
  }));

  return [...questionItems, ...resourceItems].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function mergeFeedItems(currentItems, incomingItems) {
  const itemsById = new Map(currentItems.map((item) => [item.id, item]));

  incomingItems.forEach((item) => {
    itemsById.set(item.id, item);
  });

  return [...itemsById.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

const emptyFilters = {
  q: "",
  university: "",
  faculty: "",
  semester: "",
  module: "",
};

const toParams = (filters) =>
  Object.fromEntries(
    Object.entries(filters).filter(([, value]) => String(value).trim()),
  );

function greeting(name) {
  const hour = new Date().getHours();
  const part =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const first = String(name || "")
    .trim()
    .split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}

const kindTabs = [
  { id: "all", label: "All" },
  { id: "question", label: "Questions" },
  { id: "resource", label: "Resources" },
];

export default function HomePage() {
  const { user } = useCurrentUser();
  const currentUserId = user?._id || null;

  const [feedItems, setFeedItems] = useState([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [partialError, setPartialError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [kind, setKind] = useState("all");
  const [showAllFeed, setShowAllFeed] = useState(false);

  const [feedFilters, setFeedFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState(emptyFilters);

  const selectedModuleIds = useMemo(
    () =>
      (user?.selectedModules || [])
        .map((module) => module?._id)
        .filter(Boolean),
    [user?.selectedModules],
  );

  const selectedModuleParams = useMemo(
    () =>
      !showAllFeed && !appliedFilters.module && selectedModuleIds.length > 0
        ? { moduleIds: selectedModuleIds.join(",") }
        : {},
    [appliedFilters.module, selectedModuleIds, showAllFeed],
  );

  const handleFeedFilterChange = (key, value) => {
    setFeedFilters((current) => ({ ...current, [key]: value }));
  };

  const handleApplyFeedFilters = (event) => {
    event.preventDefault();
    setAppliedFilters({ ...feedFilters });
  };

  const handleClearFeedFilters = () => {
    setFeedFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
  };

  const hasActiveFilters = Object.values(appliedFilters).some(Boolean);

  useEffect(() => {
    let cancelled = false;

    const loadHomeFeed = async () => {
      setIsLoading(true);
      setErrorMessage("");
      setPartialError("");

      const params = {
        ...toParams(appliedFilters),
        ...selectedModuleParams,
        page: 1,
        limit: PAGE_SIZE,
        sort: "newest",
      };
      const [questionsResult, resourcesResult] = await Promise.allSettled([
        api.get("/api/questions", { params }),
        api.get("/api/resources", { params }),
      ]);

      if (cancelled) return;

      const questionsSucceeded = questionsResult.status === "fulfilled";
      const resourcesSucceeded = resourcesResult.status === "fulfilled";

      const questions = questionsSucceeded
        ? questionsResult.value.data.questions || []
        : [];
      const resources = resourcesSucceeded
        ? resourcesResult.value.data.resources || []
        : [];

      if (questionsSucceeded || resourcesSucceeded) {
        setFeedItems(toFeedItems(questions, resources));
        setPagination({
          questions: questionsSucceeded
            ? questionsResult.value.data.pagination || emptyPagination.questions
            : emptyPagination.questions,
          resources: resourcesSucceeded
            ? resourcesResult.value.data.pagination || emptyPagination.resources
            : emptyPagination.resources,
        });
      } else {
        setFeedItems([]);
        setPagination(emptyPagination);
        setErrorMessage(
          questionsResult.reason?.response?.data?.message ||
            resourcesResult.reason?.response?.data?.message ||
            "Unable to load the home feed. Check your connection and try again.",
        );
      }

      if (questionsSucceeded !== resourcesSucceeded) {
        setPartialError(
          questionsSucceeded
            ? "Some academic resources could not be loaded."
            : "Questions could not be loaded. Showing available academic resources.",
        );
      }

      setIsLoading(false);
    };

    loadHomeFeed();

    return () => {
      cancelled = true;
    };
  }, [reloadKey, appliedFilters, selectedModuleParams]);

  const hasMore = useMemo(
    () =>
      pagination.questions.page < pagination.questions.pages ||
      pagination.resources.page < pagination.resources.pages,
    [pagination],
  );

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);

    const base = {
      ...toParams(appliedFilters),
      ...selectedModuleParams,
      limit: PAGE_SIZE,
      sort: "newest",
    };
    const requests = [];
    const kinds = [];

    if (pagination.questions.page < pagination.questions.pages) {
      requests.push(
        api.get("/api/questions", {
          params: { ...base, page: pagination.questions.page + 1 },
        }),
      );
      kinds.push("questions");
    }

    if (pagination.resources.page < pagination.resources.pages) {
      requests.push(
        api.get("/api/resources", {
          params: { ...base, page: pagination.resources.page + 1 },
        }),
      );
      kinds.push("resources");
    }

    const results = await Promise.allSettled(requests);
    let incomingQuestions = [];
    let incomingResources = [];
    let questionsPagination = pagination.questions;
    let resourcesPagination = pagination.resources;
    let failed = false;

    results.forEach((result, index) => {
      if (result.status !== "fulfilled") {
        failed = true;
        return;
      }
      if (kinds[index] === "questions") {
        incomingQuestions = result.value.data.questions || [];
        questionsPagination =
          result.value.data.pagination || questionsPagination;
      } else {
        incomingResources = result.value.data.resources || [];
        resourcesPagination =
          result.value.data.pagination || resourcesPagination;
      }
    });

    const incomingItems = toFeedItems(incomingQuestions, incomingResources);

    if (incomingItems.length > 0) {
      setFeedItems((current) => mergeFeedItems(current, incomingItems));
    }

    setPagination({
      questions: questionsPagination,
      resources: resourcesPagination,
    });

    if (failed) {
      toast.error("Some feed items could not be loaded. Please try again.");
    }

    setIsLoadingMore(false);
  }, [
    appliedFilters,
    selectedModuleParams,
    hasMore,
    isLoadingMore,
    pagination,
  ]);
  const handleQuestionUpdated = (updatedQuestion) => {
    setFeedItems((current) =>
      mergeFeedItems(current, [
        {
          id: `question-${updatedQuestion._id}`,
          kind: "question",
          createdAt: updatedQuestion.createdAt,
          data: updatedQuestion,
        },
      ]),
    );
  };

  const handleQuestionDeleted = (questionId) => {
    setFeedItems((current) =>
      current.filter((item) => item.id !== `question-${questionId}`),
    );
  };

  const retryLoading = () => {
    setErrorMessage("");
    setReloadKey((current) => current + 1);
  };

  const visibleItems =
    kind === "all" ? feedItems : feedItems.filter((item) => item.kind === kind);
  const hasEmptyModuleFeed =
    !showAllFeed &&
    selectedModuleIds.length > 0 &&
    feedItems.length === 0 &&
    !hasActiveFilters;

  return (
    <PageContainer width="wide">
      <PageHeader
        title={greeting(user?.name)}
        description="What students across Nahj have asked and shared lately."
      />

      <div className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          <FeedControls
            values={feedFilters}
            onChange={handleFeedFilterChange}
            onSubmit={handleApplyFeedFilters}
            onClear={handleClearFeedFilters}
            hasActiveFilters={hasActiveFilters}
            isApplying={isLoading}
          />

          <div className="mt-7 -mx-4 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0 scrollbar-none [&::-webkit-scrollbar]:hidden">
            <div className="flex min-w-max flex-nowrap items-center gap-5 sm:w-full sm:justify-between">
              <div className="flex shrink-0 flex-nowrap items-center gap-5">
                {/* Feed scope */}
                {selectedModuleIds.length > 0 ? (
                  <div
                    role="group"
                    aria-label="Feed scope"
                    className="flex shrink-0 flex-nowrap items-center gap-4"
                  >
                    {[
                      { label: "Following", value: false },
                      { label: "Nahj", value: true },
                    ].map((tab) => (
                      <button
                        key={tab.label}
                        type="button"
                        onClick={() => setShowAllFeed(tab.value)}
                        aria-pressed={showAllFeed === tab.value}
                        className={cx(
                          "h-11 whitespace-nowrap border-b-2 text-base font-medium transition-colors",
                          showAllFeed === tab.value
                            ? "border-brand text-ink"
                            : "border-transparent text-ink-3 hover:text-ink",
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <Link
                    to="/modules"
                    className="inline-flex h-11 shrink-0 items-center whitespace-nowrap text-sm font-medium text-brand-strong"
                  >
                    Explore modules
                  </Link>
                )}

                <span className=" h-5 w-px shrink-0 bg-neutral-500/20 " />

                {/* Content type */}
                <div
                  role="group"
                  aria-label="Content type"
                  className="flex shrink-0 flex-nowrap items-center gap-4"
                >
                  {kindTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setKind(tab.id)}
                      aria-pressed={kind === tab.id}
                      className={cx(
                        "h-11 whitespace-nowrap border-b-2 text-base font-medium transition-colors",
                        kind === tab.id
                          ? "border-brand text-ink"
                          : "border-transparent text-ink-3 hover:text-ink",
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <span className="hidden shrink-0 py-3 text-xs tabular-nums text-ink-3 sm:block">
                {pagination.questions.total + pagination.resources.total} items
              </span>
            </div>
          </div>

          {partialError && (
            <p
              role="status"
              className="mt-4 flex items-start gap-2 text-sm text-warning"
            >
              <TriangleAlert
                size={16}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              {partialError}
            </p>
          )}

          {isLoading && feedItems.length === 0 && <SkeletonRows count={5} />}

          {!isLoading && errorMessage && (
            <EmptyState
              icon={TriangleAlert}
              tone="error"
              title="The feed didn't load"
              description={errorMessage}
              action={
                <Button onClick={retryLoading}>
                  <RefreshCw size={16} aria-hidden="true" />
                  Try again
                </Button>
              }
            />
          )}

          {!isLoading && !errorMessage && visibleItems.length === 0 && (
            <EmptyState
              icon={SearchX}
              title={
                hasEmptyModuleFeed
                  ? "Your modules are quiet for now"
                  : hasActiveFilters
                    ? "Nothing matches those filters"
                    : "Nothing here yet"
              }
              description={
                hasEmptyModuleFeed
                  ? "There isn't any content in your selected modules yet. Explore what students across Nahj are sharing."
                  : hasActiveFilters
                    ? "Try a broader search or clear the filters."
                    : "Questions and resources shared by students will appear here."
              }
              action={
                hasEmptyModuleFeed ? (
                  <Button onClick={() => setShowAllFeed(true)}>
                    Explore All Nahj
                  </Button>
                ) : hasActiveFilters ? (
                  <Button onClick={handleClearFeedFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          )}

          {visibleItems.length > 0 && (
            <ul className="divide-y divide-line">
              {visibleItems.map((item) => (
                <li key={item.id}>
                  {item.kind === "question" ? (
                    <QuestionCard
                      question={item.data}
                      currentUserId={currentUserId}
                      onUpdated={handleQuestionUpdated}
                      onDeleted={handleQuestionDeleted}
                    />
                  ) : (
                    <ResourceCard resource={item.data} />
                  )}
                </li>
              ))}
            </ul>
          )}

          {!isLoading && !errorMessage && hasMore && (
            <div className="border-t border-line pt-6">
              <Button
                variant="secondary"
                onClick={handleLoadMore}
                loading={isLoadingMore}
                className="w-full"
              >
                {isLoadingMore ? "Loading" : "Load more"}
              </Button>
            </div>
          )}
        </div>

        <aside aria-label="Your activity" className="hidden xl:block">
          <div className="sticky top-10">
            <HomeAside />
          </div>
        </aside>
      </div>
    </PageContainer>
  );
}
