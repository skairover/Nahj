
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  GraduationCap,
  MessageCircleQuestion,
  Search,
  TriangleAlert,
} from "lucide-react";

import api from "../api/api";
import PageContainer from "../components/layout/PageContainer";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { Input, Select } from "../components/ui/Field";
import { SkeletonRows } from "../components/ui/Loading";

const initialFilters = {
  q: "",
  university: "",
  faculty: "",
  department: "",
  academicYear: "",
  semester: "",
};

const semesters = Array.from(
  { length: 10 },
  (_, index) => `S${index + 1}`
);

function ModuleItem({ module }) {
  const academicDetails = [
    `Year ${module.academicYear}`,
    module.semester,
    module.program,
  ].filter(Boolean);

  const institutionDetails = [
    module.department,
    module.faculty,
    module.university,
  ].filter(Boolean);

  return (
    <li>
      <Link
        to={`/modules/${module._id}`}
        className="group block px-4 py-5 transition-colors hover:bg-raised/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-strong"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-medium text-ink transition-colors group-hover:text-brand-strong">
                {module.name}
              </h2>

              {module.code && (
                <span className="rounded-sm bg-raised px-2 py-0.5 text-xs text-ink-3">
                  {module.code}
                </span>
              )}
            </div>

            <p className="mt-2 text-xs leading-5 text-ink-3">
              {institutionDetails.join(" · ")}
            </p>

            <p className="mt-1 text-xs font-medium text-ink-2">
              {academicDetails.join(" · ")}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-5 text-xs text-ink-3">
            <span className="flex items-center gap-1.5">
              <BookOpen size={14} />
              {module.resourcesCount || 0} resources
            </span>

            <span className="flex items-center gap-1.5">
              <MessageCircleQuestion size={14} />
              {module.questionsCount || 0} questions
            </span>
          </div>
        </div>
      </Link>
    </li>
  );
}

export default function ModulesPage() {
  const [modules, setModules] = useState([]);
  const [filters, setFilters] = useState(initialFilters);

  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const params = {
          page: 1,
          limit: 20,
        };

        Object.entries(filters).forEach(([key, value]) => {
          if (value.trim()) {
            params[key] = value.trim();
          }
        });

        const { data } = await api.get("/api/modules", { params });

        if (cancelled) return;

        setModules(data.modules || []);
        setPagination(
          data.pagination || {
            page: 1,
            pages: 1,
            total: 0,
          }
        );
      } catch (error) {
        if (cancelled) return;

        console.error(
          "Load modules error:",
          error.response?.data || error
        );

        setErrorMessage(
          error.response?.data?.message ||
            "Unable to load modules. Please try again."
        );

        setModules([]);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, filters.q.trim() ? 300 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    filters.q,
    filters.university,
    filters.faculty,
    filters.department,
    filters.academicYear,
    filters.semester,
    reloadKey,
  ]);

  const updateFilter = (field, value) => {
    setFilters((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const loadMore = async () => {
    if (isLoadingMore || pagination.page >= pagination.pages) {
      return;
    }

    setIsLoadingMore(true);

    try {
      const params = {
        page: pagination.page + 1,
        limit: 20,
      };

      Object.entries(filters).forEach(([key, value]) => {
        if (value.trim()) {
          params[key] = value.trim();
        }
      });

      const { data } = await api.get("/api/modules", { params });

      setModules((current) => [
        ...current,
        ...(data.modules || []),
      ]);

      setPagination(data.pagination || pagination);
    } catch (error) {
      console.error(
        "Load more modules error:",
        error.response?.data || error
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const hasFilters = Object.values(filters).some(
    (value) => value !== ""
  );

  return (
    <PageContainer>
      <PageHeader
        title="Modules"
        description="Find your academic modules and explore shared study material and discussions."
      />

      <div className="mt-5 flex flex-col gap-3">
        <div className="relative">
          <Search
            size={17}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
            aria-hidden="true"
          />

          <Input
            type="search"
            value={filters.q}
            onChange={(event) => updateFilter("q", event.target.value)}
            placeholder="Search modules by name, code or institution"
            aria-label="Search modules"
            className="pl-10"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Input
            value={filters.university}
            onChange={(event) =>
              updateFilter("university", event.target.value)
            }
            placeholder="University"
            aria-label="Filter by university"
          />

          <Input
            value={filters.faculty}
            onChange={(event) =>
              updateFilter("faculty", event.target.value)
            }
            placeholder="Faculty"
            aria-label="Filter by faculty"
          />

          <Input
            value={filters.department}
            onChange={(event) =>
              updateFilter("department", event.target.value)
            }
            placeholder="Department"
            aria-label="Filter by department"
          />

          <Select
            value={filters.academicYear}
            onChange={(event) =>
              updateFilter("academicYear", event.target.value)
            }
            aria-label="Filter by academic year"
          >
            <option value="">All years</option>
            {[1, 2, 3, 4, 5].map((year) => (
              <option key={year} value={year}>
                Year {year}
              </option>
            ))}
          </Select>

          <Select
            value={filters.semester}
            onChange={(event) =>
              updateFilter("semester", event.target.value)
            }
            aria-label="Filter by semester"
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

      <div className="mt-6 flex items-center justify-between border-b border-line pb-3">
        <p
          aria-live="polite"
          className="text-xs text-ink-3"
        >
          {isLoading
            ? "Loading modules"
            : `${pagination.total} ${
                pagination.total === 1 ? "module" : "modules"
              }`}
        </p>

        {hasFilters && (
          <button
            type="button"
            onClick={() => setFilters(initialFilters)}
            className="text-xs font-medium text-brand-strong hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {isLoading && modules.length === 0 && (
        <SkeletonRows count={5} />
      )}

      {!isLoading && errorMessage && (
        <EmptyState
          icon={TriangleAlert}
          tone="error"
          title="Modules didn't load"
          description={errorMessage}
          action={
            <Button
              onClick={() => setReloadKey((current) => current + 1)}
            >
              Try again
            </Button>
          }
        />
      )}

      {!isLoading && !errorMessage && modules.length === 0 && (
        <EmptyState
          icon={GraduationCap}
          title={hasFilters ? "No matching modules" : "No modules yet"}
          description={
            hasFilters
              ? "Try changing your search or filters."
              : "Modules will appear here as students share resources and start academic discussions."
          }
          action={
            hasFilters ? (
              <Button
                variant="secondary"
                onClick={() => setFilters(initialFilters)}
              >
                Clear filters
              </Button>
            ) : (
              <Button as={Link} to="/resources" variant="secondary">
                <BookOpen size={16} />
                Browse the library
              </Button>
            )
          }
        />
      )}

      {modules.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {modules.map((module) => (
            <ModuleItem key={module._id} module={module} />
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
    </PageContainer>
  );
}
