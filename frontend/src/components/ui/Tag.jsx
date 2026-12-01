import { cx } from "./cx";

/** Quiet label for metadata. `brand` is reserved for something that needs attention. */
export default function Tag({ tone = "neutral", className, children }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-sm border px-1.5 py-0.5 text-xs font-medium leading-4",
        tone === "brand"
          ? "border-brand/40 text-brand-strong"
          : "border-line-strong text-ink-2",
        className,
      )}
    >
      {children}
    </span>
  );
}
