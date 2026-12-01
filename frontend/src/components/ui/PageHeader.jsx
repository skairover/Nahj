import { cx } from "./cx";

/**
 * Title block shared by every page: a serif title, one line of context and
 * the page's primary actions on the right.
 */
export default function PageHeader({ title, description, actions, className, children }) {
  return (
    <header className={cx("mb-6 sm:mb-8", className)}>
      <div className="flex items-center justify-between">
        <div className="min-w-0 w-4/6 pr-2 ">
          <h1 className="font-serif text-2xl font-medium leading-tight text-ink sm:text-3xl">
            {title}
          </h1>
          {description && <p className="mt-1.5 text-sm leading-6 text-ink-2">{description}</p>}
        </div>
        {actions && <div className="w-2/6 flex flex-wrap justify-end items-center gap-2 ">{actions}</div>}
      </div>
      {children}
    </header>
  );
}
