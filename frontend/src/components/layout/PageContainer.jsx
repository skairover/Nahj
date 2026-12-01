import { cx } from "../ui/cx";

const widths = {
  narrow: "max-w-3xl", // reading: discussions, notifications, forms
  default: "max-w-5xl", // lists and catalogues
  wide: "max-w-6xl", // two-column layouts
};

export default function PageContainer({ width = "default", className, children }) {
  return (
    <div
      className={cx(
        "mx-auto w-full px-4 py-4 sm:px-6 sm:py-8 lg:px-10 lg:py-10",
        widths[width],
        className,
      )}
    >
      {children}
    </div>
  );
}
