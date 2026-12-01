import { cx } from "./cx";

/** Calm placeholder for empty lists and errors. Say what is missing and what to do. */
export default function EmptyState({ icon: Icon, title, description, action, tone, className }) {
  return (
    <div
      className={cx(
        "flex flex-col items-center px-4 py-14 text-center sm:py-20",
        className,
      )}
    >
      {Icon && (
        <Icon
          size={22}
          strokeWidth={1.6}
          aria-hidden="true"
          className={tone === "error" ? "text-danger" : "text-ink-3"}
        />
      )}
      <h3 className="mt-3 text-base font-medium text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-6 text-ink-3">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
