import { cloneElement, isValidElement, useId } from "react";
import { cx } from "./cx";

/** Shared look for text inputs, selects and textareas. Border meets 3:1 contrast. */
export const fieldClass =
  "w-full rounded-md border border-field bg-canvas px-3 text-sm text-ink placeholder:text-ink-3 transition-colors hover:border-ink-3 focus:border-brand-strong disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger";

export function Input({ className, ...props }) {
  return <input className={cx(fieldClass, "h-11 sm:h-10", className)} {...props} />;
}

export function Select({ className, children, ...props }) {
  return (
    <select className={cx(fieldClass, "h-11 sm:h-10", className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, rows = 4, ...props }) {
  return (
    <textarea
      rows={rows}
      className={cx(fieldClass, "min-h-24 resize-y py-2.5 leading-6", className)}
      {...props}
    />
  );
}

/**
 * Label + control + hint + error, wired together for screen readers.
 * Pass a single form control as the child.
 */
export default function Field({ label, hint, error, optional, className, children }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
      })
    : children;

  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {optional && <span className="ml-1.5 font-normal text-ink-3">Optional</span>}
      </label>
      {control}
      {hint && !error && (
        <p id={hintId} className="text-xs text-ink-3">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
