import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  MessageCircleQuestion,
  TriangleAlert,
  FilePlus2,
  Plus,
  ChevronRight,
} from "lucide-react";

import api from "../api/api";
import { useCurrentUser } from "../context/CurrentUserContext";

import PageContainer from "../components/layout/PageContainer";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { SkeletonRows } from "../components/ui/Loading";
import { cx } from "../components/ui/cx";

import ResourceCard from "../components/resources/ResourceCard";
import QuestionCard from "../components/questions/QuestionCard";
import ResourceUploadModal from "../components/resources/ResourceUploadModal";
import CreateQuestionModal from "../components/questions/CreateQuestionModal";
import Avatar from "../components/chat/components/Avatar";

import toast from "react-hot-toast";

function formatActivityDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Recently";

  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
  });
}

export default function ModulePage() {
  const { id } = useParams();
  const { user, setUser } = useCurrentUser();

  const [module, setModule] = useState(null);
  const [resources, setResources] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [students, setStudents] = useState([]);
  const [studentsCount, setStudentsCount] = useState(0);
  const [studentsPagination, setStudentsPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });

  const [isLoadingMoreStudents, setIsLoadingMoreStudents] = useState(false);

  const [activeTab, setActiveTab] = useState("overview");

  const [resourcePagination, setResourcePagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });

  const [questionPagination, setQuestionPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isQuestionOpen, setIsQuestionOpen] = useState(false);

  const currentUserId = user?._id || null;

  const [isUpdatingModule, setIsUpdatingModule] = useState(false);

  const isModuleSelected = (user?.selectedModules || []).some(
    (selected) => String(selected?._id || selected) === String(module?._id),
  );

  const handleToggleMyModule = async () => {
    if (!module || isUpdatingModule) return;

    setIsUpdatingModule(true);

    try {
      const { data } = isModuleSelected
        ? await api.delete(`/api/users/me/modules/${module._id}`)
        : await api.post(`/api/users/me/modules/${module._id}`);

      setUser((currentUser) =>
        currentUser
          ? {
              ...currentUser,
              selectedModules: data.selectedModules || [],
            }
          : currentUser,
      );

      toast.success(data.message);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not update your modules.",
      );
    } finally {
      setIsUpdatingModule(false);
    }
  };

  const recentActivity = [
    ...resources.map((resource) => ({
      id: `resource-${resource._id}`,
      kind: "resource",
      createdAt: resource.createdAt,
      data: resource,
    })),
    ...questions.map((question) => ({
      id: `question-${question._id}`,
      kind: "question",
      createdAt: question.createdAt,
      data: question,
    })),
  ]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 6);

  useEffect(() => {
    let cancelled = false;

    async function loadModule() {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const [
          moduleResponse,
          resourceResponse,
          questionResponse,
          studentsResponse,
        ] = await Promise.all([
          api.get(`/api/modules/${id}`),

          api.get("/api/resources", {
            params: {
              moduleId: id,
              page: 1,
              limit: 12,
              sort: "newest",
            },
          }),

          api.get("/api/questions", {
            params: {
              moduleId: id,
              page: 1,
              limit: 12,
              sort: "popular",
            },
          }),

          api
            .get(`/api/modules/${id}/students`, {
              params: {
                page: 1,
                limit: 8,
              },
            })
            .catch((error) => {
              console.warn("Could not load module students:", error);
              return null;
            }),
        ]);

        if (cancelled) return;

        setModule(moduleResponse.data.module);

        setResources(resourceResponse.data.resources || []);
        setResourcePagination(
          resourceResponse.data.pagination || {
            page: 1,
            pages: 1,
            total: 0,
          },
        );

        setQuestions(questionResponse.data.questions || []);
        setStudents(studentsResponse?.data.students || []);

        setStudentsCount(studentsResponse?.data.pagination?.total || 0);
        setStudentsPagination(
          studentsResponse?.data.pagination || {
            page: 1,
            pages: 1,
            total: 0,
          },
        );
        setQuestionPagination(
          questionResponse.data.pagination || {
            page: 1,
            pages: 1,
            total: 0,
          },
        );
      } catch (error) {
        if (cancelled) return;

        console.error("Load module error:", error.response?.data || error);

        setErrorMessage(
          error.response?.data?.message ||
            "Unable to load this module. Please try again.",
        );
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadModule();

    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  const loadMore = async () => {
    const isResourceTab = activeTab === "resources";

    const pagination = isResourceTab ? resourcePagination : questionPagination;

    if (isLoadingMore || pagination.page >= pagination.pages) {
      return;
    }

    setIsLoadingMore(true);

    try {
      const nextPage = pagination.page + 1;

      if (isResourceTab) {
        const { data } = await api.get("/api/resources", {
          params: {
            moduleId: id,
            page: nextPage,
            limit: 12,
            sort: "newest",
          },
        });

        setResources((current) => [...current, ...(data.resources || [])]);

        setResourcePagination(data.pagination || pagination);
      } else {
        const { data } = await api.get("/api/questions", {
          params: {
            moduleId: id,
            page: nextPage,
            limit: 12,
            sort: "popular",
          },
        });

        setQuestions((current) => [...current, ...(data.questions || [])]);

        setQuestionPagination(data.pagination || pagination);
      }
    } catch (error) {
      console.error(
        "Load more module content error:",
        error.response?.data || error,
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const loadMoreStudents = async () => {
    if (
      isLoadingMoreStudents ||
      studentsPagination.page >= studentsPagination.pages
    ) {
      return;
    }

    setIsLoadingMoreStudents(true);

    try {
      const { data } = await api.get(`/api/modules/${id}/students`, {
        params: {
          page: studentsPagination.page + 1,
          limit: 8,
        },
      });

      setStudents((current) => [
        ...current,
        ...(data.students || []).filter(
          (student) =>
            !current.some((existing) => existing._id === student._id),
        ),
      ]);

      setStudentsCount(data.pagination?.total || 0);
      setStudentsPagination(data.pagination || studentsPagination);
    } catch (error) {
      toast.error("Could not load more students.");
    } finally {
      setIsLoadingMoreStudents(false);
    }
  };

  const handleBookmarkChange = (resourceId, isBookmarked) => {
    setResources((current) =>
      current.map((resource) =>
        resource._id === resourceId ? { ...resource, isBookmarked } : resource,
      ),
    );
  };

  const handleResourceDeleted = (resourceId) => {
    setResources((current) =>
      current.filter((resource) => resource._id !== resourceId),
    );

    setResourcePagination((current) => ({
      ...current,
      total: Math.max(0, current.total - 1),
    }));

    setModule((current) =>
      current
        ? {
            ...current,
            resourcesCount: Math.max(0, (current.resourcesCount || 0) - 1),
          }
        : current,
    );
  };

  const handleQuestionDeleted = (questionId) => {
    setQuestions((current) =>
      current.filter((question) => question._id !== questionId),
    );

    setQuestionPagination((current) => ({
      ...current,
      total: Math.max(0, current.total - 1),
    }));

    setModule((current) =>
      current
        ? {
            ...current,
            questionsCount: Math.max(0, (current.questionsCount || 0) - 1),
          }
        : current,
    );
  };

  const handleResourceUploaded = (resource) => {
    setResources((current) => [
      resource,
      ...current.filter((item) => item._id !== resource._id),
    ]);

    setResourcePagination((current) => ({
      ...current,
      total: current.total + 1,
    }));

    setModule((current) => ({
      ...current,
      resourcesCount: (current.resourcesCount || 0) + 1,
    }));

    setActiveTab("resources");
  };

  const handleQuestionCreated = (question) => {
    setQuestions((current) => [
      question,
      ...current.filter((item) => item._id !== question._id),
    ]);

    setQuestionPagination((current) => ({
      ...current,
      total: current.total + 1,
    }));

    setModule((current) => ({
      ...current,
      questionsCount: (current.questionsCount || 0) + 1,
    }));

    setActiveTab("questions");
  };

  if (isLoading && !module) {
    return (
      <PageContainer>
        <SkeletonRows count={5} />
      </PageContainer>
    );
  }

  if (errorMessage || !module) {
    return (
      <PageContainer width="narrow">
        <EmptyState
          icon={TriangleAlert}
          tone="error"
          title="Module unavailable"
          description={errorMessage || "This module could not be found."}
          action={
            <Button as={Link} to="/resources" variant="secondary">
              <ArrowLeft size={16} />
              Back to Library
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const academicDetails = [
    `Year ${module.academicYear}`,
    module.semester,
    module.code,
  ].filter(Boolean);

  const activePagination =
    activeTab === "resources"
      ? resourcePagination
      : activeTab === "questions"
        ? questionPagination
        : null;

  return (
    <PageContainer>
      <PageHeader
        title={module.name}
        description={academicDetails.join(" · ")}
      />

      <div className="mb-6 space-y-3 sm:max-w-md">
        {/* Module selection */}
        <button
          type="button"
          onClick={handleToggleMyModule}
          disabled={isUpdatingModule}
          aria-pressed={isModuleSelected}
          className={cx(
            "flex w-full items-center justify-center gap-2 rounded-md border px-4 py-3 text-sm font-medium transition-colors disabled:opacity-60",
            isModuleSelected
              ? "border-line bg-raised text-ink-2 hover:border-danger hover:text-danger"
              : "border-brand bg-brand text-brand-ink hover:opacity-90",
          )}
        >
          {isUpdatingModule ? (
            "Updating..."
          ) : isModuleSelected ? (
            "Remove from my modules"
          ) : (
            <>
              <Plus size={16} />
              Add to my modules
            </>
          )}
        </button>

        {/* Module actions */}
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            onClick={() => setIsQuestionOpen(true)}
            className="w-full justify-center"
          >
            <Plus size={16} />
            Ask question
          </Button>

          <Button
            variant="primary"
            onClick={() => setIsUploadOpen(true)}
            className="w-full justify-center"
          >
            <FilePlus2 size={16} />
            Upload resource
          </Button>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Module content"
        className="flex gap-6 border-b border-line"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "overview"}
          onClick={() => setActiveTab("overview")}
          className={`-mb-px border-b-2 py-3 text-sm font-medium transition-colors ${
            activeTab === "overview"
              ? "border-brand text-ink"
              : "border-transparent text-ink-3 hover:text-ink-2"
          }`}
        >
          Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "resources"}
          onClick={() => setActiveTab("resources")}
          className={`-mb-px flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
            activeTab === "resources"
              ? "border-brand text-ink"
              : "border-transparent text-ink-3 hover:text-ink-2"
          }`}
        >
          <BookOpen size={16} />
          Resources
          <span className="text-xs text-ink-3">
            {module.resourcesCount ?? 0}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "questions"}
          onClick={() => setActiveTab("questions")}
          className={`-mb-px flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
            activeTab === "questions"
              ? "border-brand text-ink"
              : "border-transparent text-ink-3 hover:text-ink-2"
          }`}
        >
          <MessageCircleQuestion size={16} />
          Questions
          <span className="text-xs text-ink-3">
            {module.questionsCount ?? 0}
          </span>
        </button>
      </div>

      <div className="mt-5">
        {activeTab === "overview" && (
          <section>
            <h2 className="mb-4 text-base font-semibold text-ink">
              Recent activity
            </h2>

            {recentActivity.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="This module is getting started"
                description="Share the first resource or start a discussion with other students."
              />
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {recentActivity.map((item) => {
                  const author = item.data.author || {};

                  if (item.kind === "resource") {
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => setActiveTab("resources")}
                          className="group flex w-full items-center gap-3 py-4 text-left transition-colors hover:bg-raised/40"
                        >
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-raised text-ink-2">
                            <BookOpen size={19} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-strong">
                                {item.data.type || "Resource"}
                              </span>

                              <span className="text-xs text-ink-3">
                                {formatActivityDate(item.createdAt)}
                              </span>
                            </div>

                            <h3 className="truncate text-sm font-medium text-ink group-hover:text-brand-strong">
                              {item.data.title}
                            </h3>

                            <p className="mt-1 truncate text-xs text-ink-3">
                              Shared by {author.name || "Nahj student"}
                            </p>
                          </div>

                          <ChevronRight
                            size={17}
                            className="shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5"
                          />
                        </button>
                      </li>
                    );
                  }

                  return (
                    <li key={item.id}>
                      <Link
                        to={`/questions/${item.data._id}`}
                        className="group flex items-center gap-3 py-4 transition-colors hover:bg-raised/40"
                      >
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-raised text-ink-2">
                          <MessageCircleQuestion size={19} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-strong">
                              Question
                            </span>

                            <span className="text-xs text-ink-3">
                              {formatActivityDate(item.createdAt)}
                            </span>
                          </div>

                          <h3 className="truncate text-sm font-medium text-ink group-hover:text-brand-strong">
                            {item.data.title}
                          </h3>

                          <p className="mt-1 truncate text-xs text-ink-3">
                            {author.name || "Nahj student"}
                            {" · "}
                            {item.data.answersCount || 0} answers
                          </p>
                        </div>

                        <ChevronRight
                          size={17}
                          className="shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <section className="mt-10 border-t border-line pt-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-ink">
                  Students in this module
                </h2>

                <span className="text-xs tabular-nums text-ink-3">
                  {studentsCount}
                </span>
              </div>

              {students.length === 0 ? (
                <p className="py-4 text-sm text-ink-3">
                  No students have added this module to their study lists yet.
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
                  {students.map((student) => (
                    <li key={student._id} className="border-b border-line">
                      <Link
                        to={`/profile/${student._id}`}
                        className="group flex min-w-0 items-center gap-3 py-3 transition-colors hover:bg-raised/40"
                      >
                        <Avatar
                          name={student.name || "Nahj student"}
                          avatar={student.avatar}
                          size={36}
                        />

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink group-hover:text-brand-strong">
                            {student.name}
                          </p>

                          <p className="truncate text-xs text-ink-3">
                            {student.username
                              ? `@${student.username}`
                              : "Nahj student"}
                          </p>
                        </div>

                        <span className="text-xs text-ink-3 transition-transform group-hover:translate-x-0.5">
                          View profile →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              {studentsCount > students.length && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-ink-3">
                    Showing {students.length} of {studentsCount} students
                  </p>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={loadMoreStudents}
                    loading={isLoadingMoreStudents}
                  >
                    View more students
                  </Button>
                </div>
              )}
            </section>
          </section>
        )}

        {activeTab === "resources" && (
          <>
            {resources.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No resources yet"
                description="Resources shared for this module will appear here."
              />
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {resources.map((resource) => (
                  <li key={resource._id}>
                    <ResourceCard
                      resource={resource}
                      currentUserId={currentUserId}
                      onBookmarkChange={handleBookmarkChange}
                      showLike
                      onDeleted={handleResourceDeleted}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {activeTab === "questions" && (
          <>
            {questions.length === 0 ? (
              <EmptyState
                icon={MessageCircleQuestion}
                title="No questions yet"
                description="Questions and discussions about this module will appear here."
              />
            ) : (
              <ul className="divide-y divide-line">
                {questions.map((question) => (
                  <li key={question._id}>
                    <QuestionCard
                      question={question}
                      currentUserId={currentUserId}
                      onUpdated={(updatedQuestion) => {
                        setQuestions((current) =>
                          current.map((item) =>
                            item._id === updatedQuestion._id
                              ? updatedQuestion
                              : item,
                          ),
                        );
                      }}
                      onDeleted={handleQuestionDeleted}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {activePagination && activePagination.page < activePagination.pages && (
          <div className="border-t border-line pt-6">
            <Button
              variant="secondary"
              onClick={loadMore}
              loading={isLoadingMore}
              className="w-full"
            >
              {isLoadingMore ? "Loading" : "Load more"}
            </Button>
          </div>
        )}
      </div>
      <ResourceUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploaded={handleResourceUploaded}
        selectedModule={module}
      />

      <CreateQuestionModal
        isOpen={isQuestionOpen}
        onClose={() => setIsQuestionOpen(false)}
        onCreated={handleQuestionCreated}
        selectedModule={module}
      />
    </PageContainer>
  );
}
