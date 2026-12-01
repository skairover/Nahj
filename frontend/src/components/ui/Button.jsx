import { LoaderCircle } from "lucide-react";
import { cx } from "./cx";

const base =
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

const variants = {
  primary: "bg-brand text-brand-ink hover:bg-brand-strong",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-raised",
  ghost: "text-ink-2 hover:bg-raised hover:text-ink aria-pressed:text-brand-strong",
  danger: "border border-danger/50 text-danger hover:bg-danger/10",
};

// Touch targets are 44px on small screens and tighten up from `sm`.
const sizes = {
  sm: "h-10 px-3 text-sm sm:h-9",
  md: "h-12 px-4 text-sm sm:h-10",
  lg: "h-12 px-5 text-base sm:h-11",
  icon: "h-11 w-11 sm:h-10 sm:w-10",
  "icon-sm": "h-10 w-10 sm:h-9 sm:w-9",
};

export default function Button({
  as: Component = "button",
  variant = "secondary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  ...props
}) {
  const isNativeButton = Component === "button";

  return (
    <Component
      {...(isNativeButton ? { type: props.type || "button" } : {})}
      {...props}
      disabled={isNativeButton ? disabled || loading : undefined}
      aria-disabled={!isNativeButton && (disabled || loading) ? true : undefined}
      aria-busy={loading || undefined}
      className={cx(base, variants[variant], sizes[size], className)}
    >
      {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
      {children}
    </Component>
  );
}
