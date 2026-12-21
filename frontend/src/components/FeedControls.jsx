import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import Button from "./ui/Button";
import Field, { Input, Select } from "./ui/Field";

const selectFilters = [
  {
    key: "university",
    label: "University",
    allLabel: "All universities",
    options: ["Blida 1", "USTHB", "ESI", "Oran 1"],
  },
  {
    key: "faculty",
    label: "Faculty",
    allLabel: "All faculties",
    options: ["Science", "Engineering", "Medicine", "Architecture"],
  },
  {
    key: "semester",
    label: "Semester",
    allLabel: "All semesters",
    options: ["S1", "S2", "S3", "S4", "S5", "S6"],
  },
];

export default function FeedControls({
  values = { q: "", university: "", faculty: "", semester: "", module: "" },
  onChange,
  onSubmit,
  onClear,
  hasActiveFilters = false,
  isApplying = false,
  placeholder = "Search Nahj",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const hasDraftValues = Object.values(values || {}).some((value) =>
    String(value || "").trim(),
  );
  const activeCount = ["university", "faculty", "semester", "module"].filter(
    (key) => String(values?.[key] || "").trim(),
  ).length;

  return (
    <form onSubmit={onSubmit} role="search" className="space-y-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
          />
          <Input
            type="search"
            value={values.q}
            onChange={(event) => onChange("q", event.target.value)}
            placeholder={placeholder}
            aria-label="Search"
            maxLength={100}
            className="pl-9"
          />
        </div>

        <Button
          variant="secondary"
          onClick={() => setIsOpen((open) => !open)}
          aria-expanded={isOpen}
          aria-controls="feed-filters"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Filters</span>
          <span className="sr-only sm:hidden">Filters</span>
          {activeCount > 0 && (
            <span className="rounded-sm bg-brand px-1.5 text-xs font-semibold leading-5 text-brand-ink">
              {activeCount}
            </span>
          )}
        </Button>

        <Button type="submit" variant="primary" loading={isApplying}>
          Search
        </Button>
      </div>

      {isOpen && (
        <div
          id="feed-filters"
          className="rounded-md border border-line bg-surface p-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {selectFilters.map((filter) => (
              <Field key={filter.key} label={filter.label}>
                <Select
                  value={values[filter.key]}
                  onChange={(event) => onChange(filter.key, event.target.value)}
                >
                  <option value="">{filter.allLabel}</option>
                  {filter.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Select>
              </Field>
            ))}

            <Field label="Module">
              <Input
                type="text"
                value={values.module}
                onChange={(event) => onChange("module", event.target.value)}
                placeholder="e.g. Algorithms"
                maxLength={100}
              />
            </Field>
          </div>

          <div className="mt-4 flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-ink-3">
              Filters apply to both questions and resources.
            </p>
            <div className="flex items-center justify-end gap-2">
              {(hasActiveFilters || hasDraftValues) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClear}
                  disabled={isApplying}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Clear
                </Button>
              )}
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                disabled={isApplying}
              >
                Apply filters
              </Button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
