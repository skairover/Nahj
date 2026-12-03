import { cloneElement, isValidElement, useId, useState } from "react";
import { CircleAlert, CircleCheck, Eye, EyeOff } from "lucide-react";
import { cx } from "./cx";
import Reveal from "./Reveal";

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
 * Password input with a show/hide button inside on the right. It accepts the
 * same props as Input. `toggleName` is what the button names for screen readers,
 * so two password fields on one form can be told apart ("Show confirm password").
 * Do not set maxLength on it: the browser would cut a long password silently.
 */
export function PasswordInput({ className, toggleName = "password", ...props }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cx("pr-12 [&::-ms-reveal]:hidden", className)}
      />
      <button
        type="button"
        disabled={props.disabled}
        onClick={() => setVisible((v) => !v)}
        // Keeps focus and the caret in the input when the button is clicked with a pointer.
        onMouseDown={(e) => e.preventDefault()}
        aria-label={`${visible ? "Hide" : "Show"} ${toggleName}`}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-ink-2 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-strong disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Icon size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

// An icon goes with every error and success message so status never depends on color alone.
const tones = {
  error: { Icon: CircleAlert, className: "text-danger", role: "alert" },
  success: { Icon: CircleCheck, className: "text-brand-strong", role: "status" },
  hint: { Icon: null, className: "text-ink-3", role: undefined },
};

/**
 * Label + control + message, wired together for screen readers.
 * Pass a single form control as the child.
 *
 * The message slot shows one thing at a time: `error`, else `success`, else `hint`.
 */
export default function Field({ label, hint, error, success, optional, className, children }) {
  const id = useId();
  const messageId = `${id}-message`;

  const tone = error ? "error" : success ? "success" : hint ? "hint" : undefined;
  const text = error || success || hint || "";

  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        "aria-describedby": text ? messageId : undefined,
        "aria-invalid": error ? true : undefined,
      })
    : children;

  return (
    <div className={className}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
          {optional && <span className="ml-1.5 font-normal text-ink-3">Optional</span>}
        </label>
        {control}
      </div>

      <Reveal text={text} tone={tone}>
        {({ text: shown, tone: shownTone, open }) => {
          const { Icon, className: toneClass, role } = tones[shownTone];
          return (
            <p
              id={messageId}
              role={open ? role : undefined}
              className={cx("flex items-start gap-1.5 pt-1.5 text-xs leading-4", toneClass)}
            >
              {Icon && <Icon size={14} className="mt-px shrink-0" aria-hidden="true" />}
              <span>{shown}</span>
            </p>
          );
        }}
      </Reveal>
    </div>
  );
}
