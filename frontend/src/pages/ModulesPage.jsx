import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  GraduationCap,
  MessageCircleQuestion,
  Search,
  TriangleAlert,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";

import api from "../api/api";
import PageContainer from "../components/layout/PageContainer";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { Input, Select } from "../components/ui/Field";
import { SkeletonRows } from "../components/ui/Loading";
import toast from "react-hot-toast";
import { useCurrentUser } from "../context/CurrentUserContext";

const initialFilters = {
  q: "",
  university: "",
  faculty: "",
  department: "",
  program: "",
  academicYear: "",
  semester: "",
};

const hierarchy = [
  "university",
  "faculty",
  "department",
  "program",
  "academicYear",
  "semester",
];

function ModuleItem({ module, isSelected, isUpdating, isDisabled, onToggle }) {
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
    <li className="flex flex-col gap-3 px-4 py-5 transition-colors hover:bg-raised/40 sm:flex-row sm:items-center">
      <Link
        to={`/modules/${module._id}`}
        className="group block min-w-0 flex-1"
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

      <button
        type="button"
        disabled={isDisabled}
        onClick={() => onToggle(module)}
        aria-pressed={isSelected}
        aria-label={
          isSelected
            ? `Remove ${module.name} from my modules`
            : `Add ${module.name} to my modules`
        }
        className={`shrink-0 self-start rounded-md border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:self-center ${
          isSelected
            ? "border-line bg-raised text-ink-2"
            : "border-brand text-brand-strong hover:bg-raised"
        }`}
      >
        {isUpdating ? "Saving..." : isSelected ? "Remove" : "Add to my modules"}
      </button>
    </li>
  );
}

export default function ModulesPage() {
  const { user, setUser } = useCurrentUser();

  const [updatingModuleId, setUpdatingModuleId] = useState("");

  const selectedModuleIds = new Set(
    (user?.selectedModules || []).map((module) =>
      String(module?._id || module),
    ),
  );

  const handleToggleModule = async (module) => {
    const moduleId = String(module._id);
    const isSelected = selectedModuleIds.has(moduleId);

    setUpdatingModuleId(moduleId);

    try {
      const { data } = isSelected
        ? await api.delete(`/api/users/me/modules/${moduleId}`)
        : await api.post(`/api/users/me/modules/${moduleId}`);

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
      setUpdatingModuleId("");
    }
  };
  const [modules, setModules] = useState([]);
  const [filters, setFilters] = useState(initialFilters);
  const [showAcademicFilters, setShowAcademicFilters] = useState(false);

  const profilePrefillApplied = useRef(false);

  useEffect(() => {
    if (!user || profilePrefillApplied.current) return;

    profilePrefillApplied.current = true;

    const university = user.university || "";
    const faculty = university ? user.faculty || "" : "";
    const department = faculty ? user.department || "" : "";
    const program = department ? user.program || "" : "";

    const academicYear =
      program && user.academicYear ? String(user.academicYear) : "";

    const semester = academicYear ? user.semester || "" : "";

    setFilters((current) => ({
      ...current,
      university,
      faculty,
      department,
      program,
      academicYear,
      semester,
    }));
  }, [user]);

  const [options, setOptions] = useState({
    university: [],
    faculty: [],
    department: [],
    program: [],
    academicYear: [],
    semester: [],
  });

  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Retrieve options for one level of the academic hierarchy.
  async function fetchOptions(field, params = {}) {
    const { data } = await api.get("/api/modules/options", {
      params: {
        field,
        ...params,
      },
    });

    return data.options || [];
  }

  // Load universities.
  useEffect(() => {
    let cancelled = false;

    fetchOptions("university")
      .then((values) => {
        if (!cancelled) {
          setOptions((current) => ({
            ...current,
            university: values,
          }));
        }
      })
      .catch((error) => {
        console.error("Load universities error:", error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load faculties belonging to the selected university.
  useEffect(() => {
    let cancelled = false;

    setOptions((current) => ({
      ...current,
      faculty: [],
      department: [],
      program: [],
      academicYear: [],
      semester: [],
    }));

    if (!filters.university) return undefined;

    fetchOptions("faculty", {
      university: filters.university,
    })
      .then((values) => {
        if (!cancelled) {
          setOptions((current) => ({
            ...current,
            faculty: values,
          }));
        }
      })
      .catch((error) => {
        console.error("Load faculties error:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [filters.university]);

  // Load departments belonging to the selected faculty.
  useEffect(() => {
    let cancelled = false;

    setOptions((current) => ({
      ...current,
      department: [],
      program: [],
      academicYear: [],
      semester: [],
    }));

    if (!filters.university || !filters.faculty) {
      return undefined;
    }

    fetchOptions("department", {
      university: filters.university,
      faculty: filters.faculty,
    })
      .then((values) => {
        if (!cancelled) {
          setOptions((current) => ({
            ...current,
            department: values,
          }));
        }
      })
      .catch((error) => {
        console.error("Load departments error:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [filters.university, filters.faculty]);

  // Load academic programs belonging to the department.
  useEffect(() => {
    let cancelled = false;

    setOptions((current) => ({
      ...current,
      program: [],
      academicYear: [],
      semester: [],
    }));

    if (!filters.university || !filters.faculty || !filters.department) {
      return undefined;
    }

    fetchOptions("program", {
      university: filters.university,
      faculty: filters.faculty,
      department: filters.department,
    })
      .then((values) => {
        if (!cancelled) {
          setOptions((current) => ({
            ...current,
            program: values,
          }));
        }
      })
      .catch((error) => {
        console.error("Load programs error:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [filters.university, filters.faculty, filters.department]);

  // Load academic years belonging to the selected program.
  useEffect(() => {
    let cancelled = false;

    setOptions((current) => ({
      ...current,
      academicYear: [],
      semester: [],
    }));

    if (!filters.department || !filters.program) {
      return undefined;
    }

    fetchOptions("academicYear", {
      university: filters.university,
      faculty: filters.faculty,
      department: filters.department,
      program: filters.program,
    })
      .then((values) => {
        if (!cancelled) {
          setOptions((current) => ({
            ...current,
            academicYear: values,
          }));
        }
      })
      .catch((error) => {
        console.error("Load academic years error:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [
    filters.university,
    filters.faculty,
    filters.department,
    filters.program,
  ]);

  // Load semesters belonging to the selected academic year.
  useEffect(() => {
    let cancelled = false;

    setOptions((current) => ({
      ...current,
      semester: [],
    }));

    if (!filters.department || !filters.program || !filters.academicYear) {
      return undefined;
    }

    fetchOptions("semester", {
      university: filters.university,
      faculty: filters.faculty,
      department: filters.department,
      program: filters.program,
      academicYear: filters.academicYear,
    })
      .then((values) => {
        if (!cancelled) {
          setOptions((current) => ({
            ...current,
            semester: values,
          }));
        }
      })
      .catch((error) => {
        console.error("Load semesters error:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [
    filters.university,
    filters.faculty,
    filters.department,
    filters.program,
    filters.academicYear,
  ]);

  // Load matching modules.
  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(
      async () => {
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

          const { data } = await api.get("/api/modules", {
            params,
          });

          if (cancelled) return;

          setModules(data.modules || []);
          setPagination(
            data.pagination || {
              page: 1,
              pages: 1,
              total: 0,
            },
          );
        } catch (error) {
          if (cancelled) return;

          console.error("Load modules error:", error.response?.data || error);

          setErrorMessage(
            error.response?.data?.message ||
              "Unable to load modules. Please try again.",
          );

          setModules([]);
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
  }, [filters, reloadKey]);

  const updateFilter = (field, value) => {
    setFilters((current) => {
      const next = {
        ...current,
        [field]: value,
      };

      const index = hierarchy.indexOf(field);

      if (index !== -1) {
        hierarchy.slice(index + 1).forEach((child) => {
          next[child] = "";
        });
      }

      return next;
    });
  };

  const clearFilters = () => {
    setFilters(initialFilters);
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

      const { data } = await api.get("/api/modules", {
        params,
      });

      setModules((current) => [...current, ...(data.modules || [])]);

      setPagination(data.pagination || pagination);
    } catch (error) {
      console.error("Load more modules error:", error.response?.data || error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const hasFilters = Object.entries(filters).some(
    ([key, value]) => key !== "q" && value !== "",
  );
  const academicScope = [
    filters.university,
    filters.faculty,
    filters.department,
    filters.program,
    filters.academicYear ? `Year ${filters.academicYear}` : "",
    filters.semester ? `Semester ${filters.semester}` : "",
  ].filter(Boolean);

  const renderSelect = (field, label, disabled, placeholder) => (
    <label className="block min-w-0">
      <span className="mb-2 block text-xs font-medium text-ink-2">{label}</span>

      <Select
        value={filters[field]}
        disabled={disabled}
        onChange={(event) => updateFilter(field, event.target.value)}
        aria-label={label}
      >
        <option value="">{placeholder}</option>

        {(options[field] || []).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </label>
  );

  return (
    <PageContainer>
      <PageHeader
        title="Modules"
        description="Find your academic modules and explore shared study material and discussions."
      />

      <div className="mt-8 mb-7 space-y-6">
        {/* Module search */}
        <div className="max-w-3xl">
          <label
            htmlFor="module-search"
            className="mb-2 block text-sm font-semibold text-ink"
          >
            Search modules
          </label>

          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3"
              aria-hidden="true"
            />

            <Input
              id="module-search"
              type="search"
              value={filters.q}
              onChange={(event) => updateFilter("q", event.target.value)}
              placeholder="Search by module name or code"
              aria-label="Search modules"
              className="pl-11"
            />
          </div>
        </div>

        {/* Academic scope */}
        <div className="border-y border-line py-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-3">
                Academic scope
              </p>

              <p className="mt-1 text-sm text-ink-2">
                {academicScope.length > 0
                  ? academicScope.join(" · ")
                  : "All universities and academic programs"}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-4">
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-medium text-ink-3 transition-colors hover:text-ink"
                >
                  Clear filters
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowAcademicFilters((current) => !current)}
                aria-expanded={showAcademicFilters}
                aria-controls="module-academic-filters"
                className="inline-flex items-center gap-2 text-sm font-medium text-brand-strong transition-colors hover:text-ink"
              >
                <SlidersHorizontal size={16} />

                {showAcademicFilters ? "Hide filters" : "Refine results"}

                <ChevronDown
                  size={15}
                  className={`transition-transform duration-200 ${
                    showAcademicFilters ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Expandable academic filters */}
          {showAcademicFilters && (
            <div
              id="module-academic-filters"
              className="mt-5 border-t border-line pt-5"
            >
              <div className="grid gap-8 lg:grid-cols-2">
                {/* Institution */}
                <section className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      Institution
                    </h3>
                    <p className="mt-1 text-xs text-ink-3">
                      Choose your university and academic department.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {renderSelect(
                      "university",
                      "University",
                      false,
                      "All universities",
                    )}

                    {renderSelect(
                      "faculty",
                      "Faculty",
                      !filters.university,
                      "All faculties",
                    )}

                    {renderSelect(
                      "department",
                      "Department",
                      !filters.faculty,
                      "All departments",
                    )}
                  </div>
                </section>

                {/* Study details */}
                <section className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      Study details
                    </h3>
                    <p className="mt-1 text-xs text-ink-3">
                      Narrow your search by program and study year.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {renderSelect(
                      "program",
                      "Program",
                      !filters.department,
                      "All programs",
                    )}

                    {renderSelect(
                      "academicYear",
                      "Academic year",
                      !filters.program,
                      "All years",
                    )}

                    {renderSelect(
                      "semester",
                      "Semester",
                      !filters.academicYear,
                      "All semesters",
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-b border-line pb-3">
        <p aria-live="polite" className="text-xs text-ink-3">
          {isLoading
            ? "Loading modules"
            : `${pagination.total} ${
                pagination.total === 1 ? "module" : "modules"
              }`}
        </p>
      </div>

      {isLoading && modules.length === 0 && <SkeletonRows count={5} />}

      {!isLoading && errorMessage && (
        <EmptyState
          icon={TriangleAlert}
          tone="error"
          title="Modules didn't load"
          description={errorMessage}
          action={
            <Button onClick={() => setReloadKey((current) => current + 1)}>
              Try again
            </Button>
          }
        />
      )}

      {!isLoading && !errorMessage && modules.length === 0 && (
        <EmptyState
          icon={GraduationCap}
          title="No matching modules"
          description="Try another search or academic selection."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      )}

      {modules.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {modules.map((module) => (
            <ModuleItem
              key={module._id}
              module={module}
              isSelected={selectedModuleIds.has(String(module._id))}
              isUpdating={updatingModuleId === String(module._id)}
              isDisabled={Boolean(updatingModuleId)}
              onToggle={handleToggleModule}
            />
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
