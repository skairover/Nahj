
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  GraduationCap,
  Plus,
  Search,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import api from "../../api/api";
import Button from "../ui/Button";
import { Input } from "../ui/Field";
import { SkeletonRows } from "../ui/Loading";

export default function AcademicModules({
  profile,
  onChange,
  onEdit,
}) {
  const [search, setSearch] = useState("");
  const [availableModules, setAvailableModules] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(null);
  const [error, setError] = useState("");

  const selectedModules = profile.selectedModules || [];

  const hasAcademicContext = Boolean(
    profile.university &&
    profile.faculty &&
    profile.department &&
    profile.academicYear &&
    profile.semester
  );

  useEffect(() => {
    if (!hasAcademicContext) {
      setAvailableModules([]);
      return undefined;
    }

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      setError("");

      try {
        const params = {
          page: 1,
          limit: 15,
          university: profile.university,
          faculty: profile.faculty,
          department: profile.department,
          academicYear: profile.academicYear,
          semester: profile.semester,
        };

        if (profile.program) {
          params.program = profile.program;
        }

        if (search.trim()) {
          params.q = search.trim();
        }

        const { data } = await api.get("/api/modules", {
          params,
        });

        if (!cancelled) {
          const selectedIds = new Set(
            selectedModules.map((module) =>
              String(module._id)
            )
          );

          setAvailableModules(
            (data.modules || []).filter(
              (module) => !selectedIds.has(String(module._id))
            )
          );
        }
      } catch (requestError) {
        if (!cancelled) {
          console.error(
            "Load available modules error:",
            requestError.response?.data || requestError
          );

          setError(
            requestError.response?.data?.message ||
              "Unable to load available modules."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, search.trim() ? 300 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    hasAcademicContext,
    profile.university,
    profile.faculty,
    profile.department,
    profile.program,
    profile.academicYear,
    profile.semester,
    search,
    selectedModules,
  ]);

  const addModule = async (moduleId) => {
    if (isSaving || selectedModules.length >= 30) {
      if (selectedModules.length >= 30) {
        toast.error("You can select up to 30 modules");
      }
      return;
    }

    try {
      setIsSaving(moduleId);

      const { data } = await api.post(
        `/api/users/me/modules/${moduleId}`
      );

      onChange?.(data.selectedModules || []);

      toast.success("Module added to your study list");
    } catch (requestError) {
      console.error(
        "Add module error:",
        requestError.response?.data || requestError
      );

      toast.error(
        requestError.response?.data?.message ||
          "Unable to add this module."
      );
    } finally {
      setIsSaving(null);
    }
  };

  const removeModule = async (moduleId) => {
    if (isSaving) return;

    try {
      setIsSaving(moduleId);

      const { data } = await api.delete(
        `/api/users/me/modules/${moduleId}`
      );

      onChange?.(data.selectedModules || []);

      toast.success("Module removed from your study list");
    } catch (requestError) {
      console.error(
        "Remove module error:",
        requestError.response?.data || requestError
      );

      toast.error(
        requestError.response?.data?.message ||
          "Unable to remove this module."
      );
    } finally {
      setIsSaving(null);
    }
  };

  return (
    <section className="mt-8 border-t border-line pt-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">
            My modules
          </h2>
          <p className="mt-1 text-sm text-ink-3">
            Keep the academic modules you're studying in one place.
          </p>
        </div>

        <span className="text-xs text-ink-3">
          {selectedModules.length}/30 selected
        </span>
      </div>

      {selectedModules.length > 0 ? (
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {selectedModules.map((module) => (
            <li
              key={module._id}
              className="flex items-center gap-3 py-3"
            >
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-raised text-ink-2">
                <BookOpen size={17} />
              </div>

              <Link
                to={`/modules/${module._id}`}
                className="min-w-0 flex-1"
              >
                <span className="block truncate text-sm font-medium text-ink hover:text-brand-strong">
                  {module.name}
                </span>

                <span className="mt-1 block truncate text-xs text-ink-3">
                  {[
                    module.department,
                    `Year ${module.academicYear}`,
                    module.semester,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </Link>

              <button
                type="button"
                onClick={() => removeModule(module._id)}
                disabled={Boolean(isSaving)}
                aria-label={`Remove ${module.name}`}
                title="Remove module"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-ink-3 transition hover:bg-raised hover:text-danger disabled:opacity-50"
              >
                {isSaving === module._id ? (
                  <span className="text-xs">...</span>
                ) : (
                  <X size={17} />
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 border-y border-line py-7 text-center">
          <GraduationCap
            size={28}
            className="mx-auto text-ink-3"
          />

          <p className="mt-3 text-sm font-medium text-ink">
            No modules selected yet
          </p>

          <p className="mt-1 text-xs text-ink-3">
            Add your current modules to personalize your academic space.
          </p>
        </div>
      )}

      <div className="mt-6">
        <h3 className="text-sm font-medium text-ink">
          Find modules
        </h3>

        {!hasAcademicContext ? (
          <div className="mt-3 rounded-md border border-line bg-raised/30 p-4">
            <p className="text-sm text-ink-2">
              Complete your university, faculty, department, academic year
              and semester before selecting modules.
            </p>

            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={onEdit}
            >
              Complete academic profile
            </Button>
          </div>
        ) : (
          <>
            <div className="relative mt-3">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
              />

              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search your academic modules"
                aria-label="Search available modules"
                className="pl-9"
              />
            </div>

            {isLoading && (
              <div className="mt-4">
                <SkeletonRows count={3} />
              </div>
            )}

            {!isLoading && error && (
              <p className="mt-4 text-sm text-danger">
                {error}
              </p>
            )}

            {!isLoading && !error && availableModules.length === 0 && (
              <p className="py-5 text-sm text-ink-3">
                No additional modules found for your academic profile.
              </p>
            )}

            {!isLoading && availableModules.length > 0 && (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {availableModules.map((module) => (
                  <li
                    key={module._id}
                    className="flex items-center gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">
                        {module.name}
                      </p>

                      <p className="mt-1 truncate text-xs text-ink-3">
                        {[
                          module.program,
                          `Year ${module.academicYear}`,
                          module.semester,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => addModule(module._id)}
                      disabled={Boolean(isSaving) || selectedModules.length >= 30}
                      aria-label={`Add ${module.name}`}
                      className="flex h-9 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-medium text-brand-strong transition hover:bg-brand/10 disabled:opacity-50"
                    >
                      {isSaving === module._id ? (
                        "Adding"
                      ) : (
                        <>
                          <Plus size={15} />
                          Add
                        </>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
