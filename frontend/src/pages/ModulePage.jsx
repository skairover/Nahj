import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  MessageCircleQuestion,
  TriangleAlert,
  FilePlus2,
  Plus,
} from "lucide-react";

import api from "../api/api";
import { useCurrentUser } from "../context/CurrentUserContext";

import PageContainer from "../components/layout/PageContainer";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { SkeletonRows } from "../components/ui/Loading";

import ResourceCard from "../components/resources/ResourceCard";
import QuestionCard from "../components/questions/QuestionCard";
import ResourceUploadModal from "../components/resources/ResourceUploadModal";
import CreateQuestionModal from "../components/questions/CreateQuestionModal";

export default function ModulePage() {
  const { id } = useParams();
  const { user } = useCurrentUser();

  const [module, setModule] = useState(null);
  const [resources, setResources] = useState([]);
  const [questions, setQuestions] = useState([]);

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
        const [moduleResponse, resourceResponse, questionResponse] =
          await Promise.all([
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

  const details = [
    module.university,
    module.faculty,
    module.department,
    module.program,
  ].filter(Boolean);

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

  const activeCount =
    activeTab === "overview"
      ? resourcePagination.total + questionPagination.total
      : activeTab === "resources"
        ? resourcePagination.total
        : questionPagination.total;

  return (
    <PageContainer>
      <PageHeader
        title={module.name}
        description={academicDetails.join(" · ")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setIsQuestionOpen(true)}>
              <Plus size={16} />
              Ask question
            </Button>

            <Button variant="primary" onClick={() => setIsUploadOpen(true)}>
              <FilePlus2 size={16} />
              Upload resource
            </Button>
          </div>
        }
      />

      {details.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-x-4 gap-y-2 border-b border-line pb-5 text-sm text-ink-3">
          {details.map((detail, index) => (
            <span key={`${detail}-${index}`}>{detail}</span>
          ))}
        </div>
      )}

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
        <p aria-live="polite" className="mb-4 text-xs text-ink-3">
          {activeTab === "overview"
            ? `${activeCount} items in this module`
            : `${activeCount} ${
                activeTab === "resources"
                  ? activeCount === 1
                    ? "resource"
                    : "resources"
                  : activeCount === 1
                    ? "question"
                    : "questions"
              }`}
        </p>

        {activeTab === "overview" && (
          <section>
            <div className="mb-5">
              <h2 className="text-base font-semibold text-ink">
                Recent activity
              </h2>
              <p className="mt-1 text-sm text-ink-3">
                The latest resources and discussions in this module.
              </p>
            </div>

            {recentActivity.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="This module is getting started"
                description="Share the first resource or start a discussion with other students."
              />
            ) : (
              <ul className="divide-y divide-line">
                {recentActivity.map((item) => (
                  <li key={item.id}>
                    {item.kind === "resource" ? (
                      <ResourceCard
                        resource={item.data}
                        currentUserId={currentUserId}
                        onBookmarkChange={handleBookmarkChange}
                        onDeleted={handleResourceDeleted}
                        showLike
                      />
                    ) : (
                      <QuestionCard
                        question={item.data}
                        currentUserId={currentUserId}
                        onUpdated={(updatedQuestion) => {
                          setQuestions((current) =>
                            current.map((question) =>
                              question._id === updatedQuestion._id
                                ? updatedQuestion
                                : question,
                            ),
                          );
                        }}
                        onDeleted={handleQuestionDeleted}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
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
