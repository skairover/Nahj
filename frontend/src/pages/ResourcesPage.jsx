import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Bookmark,
  FilePlus2,
  Search,
  TriangleAlert,
} from "lucide-react";
import { useCurrentUser } from "../context/CurrentUserContext";
import PageContainer from "../components/layout/PageContainer";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { Input, Select } from "../components/ui/Field";
import { SkeletonRows } from "../components/ui/Loading";
import { cx } from "../components/ui/cx";
import ResourceUploadModal from "../components/resources/ResourceUploadModal";
import ResourceCard from "../components/resources/ResourceCard";
import api from "../api/api";

const resourceTypes = [
  { value: "", label: "All resources" },
  { value: "summary", label: "Summaries" },
  { value: "exam", label: "Past exams" },
  { value: "lecture", label: "Lectures" },
  { value: "exercise", label: "Exercises" },
  { value: "project", label: "Projects" },
  { value: "other", label: "Other" },
];

const semesters = [
  "",
  ...Array.from({ length: 10 }, (_, index) => `S${index + 1}`),
];

export default function ResourcesPage({
  defaultType = "",
  bookmarksOnly = false,
}) {
  const [resources, setResources] = useState([]);
  const [filters, setFilters] = useState(() => ({
    q: "",
    type: defaultType,
    semester: "",
    sort: "newest",
  }));
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadType, setUploadType] = useState(defaultType);
  const { user } = useCurrentUser();
  const currentUserId = user?._id || null;

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(
      async () => {
        setIsLoading(true);
        setErrorMessage("");

        try {
          const params = {
            page: 1,
            limit: 12,
            sort: filters.sort,
          };
          if (filters.q.trim()) params.q = filters.q.trim();
          if (filters.type) params.type = filters.type;
          if (filters.semester) params.semester = filters.semester;

          const endpoint = bookmarksOnly
            ? "/api/resources/bookmarks"
            : "/api/resources";

          const { data } = await api.get(endpoint, { params });
          if (cancelled) return;

          setResources(data.resources || []);
          setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
        } catch (error) {
          if (cancelled) return;
          console.error("Load resources error:", error.response?.data || error);
          setErrorMessage(
            error.response?.data?.message ||
              "Unable to load resources. Check your connection and try again.",
          );
          setResources([]);
        } finally {
          if (!cancelled) setIsLoading(false);
        }
      },
      filters.q ? 300 : 0,
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    filters.q,
    filters.type,
    filters.semester,
    filters.sort,
    reloadKey,
    bookmarksOnly,
  ]);

  const updateFilter = (field, value) => {
    setFilters((current) => ({ ...current, [field]: value }));
  };

  const loadMore = async () => {
    if (pagination.page >= pagination.pages || isLoadingMore) return;

    const nextPage = pagination.page + 1;
    setIsLoadingMore(true);

    try {
      const params = {
        page: nextPage,
        limit: 12,
        sort: filters.sort,
      };
      if (filters.q.trim()) params.q = filters.q.trim();
      if (filters.type) params.type = filters.type;
      if (filters.semester) params.semester = filters.semester;

      const endpoint = bookmarksOnly
        ? "/api/resources/bookmarks"
        : "/api/resources";

      const { data } = await api.get(endpoint, { params });
      setResources((current) => [...current, ...(data.resources || [])]);
      setPagination(data.pagination || pagination);
    } catch (error) {
      console.error(
        "Load more resources error:",
        error.response?.data || error,
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const openUpload = (type = filters.type) => {
    setUploadType(type || "");
    setIsUploadOpen(true);
  };

  const handleUploaded = (resource) => {
    setFilters({ q: "", type: resource.type, semester: "", sort: "newest" });
    setResources([resource]);
    setPagination({ page: 1, pages: 1, total: 1 });
    setReloadKey((current) => current + 1);
  };

  const handleBookmarkChange = (resourceId, isBookmarked) => {
    if (bookmarksOnly && !isBookmarked) {
      setResources((current) =>
        current.filter((resource) => resource._id !== resourceId),
      );

      setPagination((current) => {
        const total = Math.max(0, current.total - 1);
        const limit = current.limit || 12;

        return {
          ...current,
          total,
          pages: Math.ceil(total / limit),
        };
      });

      return;
    }

    setResources((current) =>
      current.map((resource) =>
        resource._id === resourceId ? { ...resource, isBookmarked } : resource,
      ),
    );
  };

  const pageTitle = bookmarksOnly ? "Saved" : "Library";
  const total = pagination.total || resources.length;

  return (
    <PageContainer>
      <PageHeader
        title={pageTitle}
        description={
          bookmarksOnly
            ? ""
            : "Summaries, past exams and course material shared by students."
        }
        actions={
          bookmarksOnly ? (
            <Button as={Link} to="/resources" variant="secondary">
              <BookOpen size={16} aria-hidden="true" />
              Back to Library
            </Button>
          ) : (
            <>
              <Button
                as={Link}
                to="/bookmarks"
                variant="ghost"
                className="w-full border border-white/[0.09]"
              >
                <Bookmark size={16} aria-hidden="true" />
                Saved
              </Button>
              <Button
                variant="primary"
                onClick={() => openUpload()}
                className="w-full"
              >
                <FilePlus2 size={16} aria-hidden="true" />
                Upload
              </Button>
            </>
          )
        }
      />

      {!bookmarksOnly && (
        <div
          role="group"
          aria-label="Resource type"
          className="scrollbar-thin -mx-4 flex gap-5 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0"
        >
          {resourceTypes.map((type) => {
            const active = filters.type === type.value;
            return (
              <button
                key={type.value || "all"}
                type="button"
                onClick={() => updateFilter("type", type.value)}
                aria-pressed={active}
                className={cx(
                  "-mb-px h-11 shrink-0 whitespace-nowrap border-b-2 text-sm font-medium transition-colors",
                  active
                    ? "border-brand text-ink"
                    : "border-transparent text-ink-3 hover:text-ink-2",
                )}
              >
                {type.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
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
            placeholder="Search titles, modules, descriptions or tags"
            aria-label="Search resources"
            className="pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <Select
            value={filters.semester}
            onChange={(event) => updateFilter("semester", event.target.value)}
            aria-label="Semester"
            className="sm:w-40"
          >
            <option value="">All semesters</option>
            {semesters.filter(Boolean).map((semester) => (
              <option key={semester} value={semester}>
                {semester}
              </option>
            ))}
          </Select>
          <Select
            value={filters.sort}
            onChange={(event) => updateFilter("sort", event.target.value)}
            aria-label="Sort by"
            className="sm:w-44"
          >
            <option value="newest">Newest first</option>
            <option value="downloads">Most downloaded</option>
          </Select>
        </div>
      </div>

      <p aria-live="polite" className="mt-6 text-xs text-ink-3">
        {isLoading
          ? "Loading"
          : `${total} ${total === 1 ? "resource" : "resources"}`}
      </p>

      <div className="mt-1">
        {isLoading && resources.length === 0 && <SkeletonRows count={5} />}

        {!isLoading && errorMessage && (
          <EmptyState
            icon={TriangleAlert}
            tone="error"
            title="Resources didn't load"
            description={errorMessage}
            action={
              <Button onClick={() => setReloadKey((current) => current + 1)}>
                Try again
              </Button>
            }
          />
        )}

        {!isLoading && !errorMessage && resources.length === 0 && (
          <EmptyState
            icon={bookmarksOnly ? Bookmark : BookOpen}
            title={bookmarksOnly ? "Nothing saved yet" : "No resources found"}
            description={
              bookmarksOnly
                ? "Use the bookmark button on any resource to keep it here."
                : "Try a different search or filter, or share material for this module yourself."
            }
            action={
              bookmarksOnly ? (
                <Button as={Link} to="/resources">
                  Browse the Library
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => openUpload(filters.type)}
                >
                  <FilePlus2 size={16} aria-hidden="true" />
                  Upload a resource
                </Button>
              )
            }
          />
        )}

        {resources.length > 0 && (
          <ul className="divide-y divide-line border-y border-line">
            {resources.map((resource) => (
              <li key={resource._id}>
                <ResourceCard
                  resource={resource}
                  currentUserId={currentUserId}
                  onBookmarkChange={handleBookmarkChange}
                  showLike={!bookmarksOnly}
                  onDeleted={(resourceId) => {
                    setResources((current) =>
                      current.filter((item) => item._id !== resourceId),
                    );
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
          <div className="pt-6">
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

      {!bookmarksOnly && (
        <ResourceUploadModal
          key={`${isUploadOpen}-${uploadType}`}
          isOpen={isUploadOpen}
          initialType={uploadType}
          onClose={() => setIsUploadOpen(false)}
          onUploaded={handleUploaded}
        />
      )}
    </PageContainer>
  );
}
