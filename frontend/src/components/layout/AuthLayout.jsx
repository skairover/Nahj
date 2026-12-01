import { Link } from "react-router-dom";

/**
 * Shared frame for sign in and sign up. A quiet side panel on large screens
 * says what Nahj is; on phones only the form remains.
 */
export default function AuthLayout({ title, description, footer, children }) {
  return (
    <div className="grid min-h-dvh bg-canvas text-ink lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between border-r border-line bg-surface p-12 lg:flex">
        <Link to="/" aria-label="Nahj home" className="flex items-center gap-3">
          <img src="/logo-mark.png" alt="" width={32} height={32} className="h-8 w-8 rounded-md" />
          <span className="font-serif text-2xl font-medium leading-none">Nahj</span>
        </Link>

        <div className="max-w-md">
          <p className="font-serif text-4xl font-medium leading-tight">
            A study space for university students.
          </p>
          <p className="mt-5 text-base leading-7 text-ink-2">
            Share summaries and past exams, ask and answer questions, join study rooms and
            message classmates, all in one place.
          </p>
        </div>

        <p className="text-sm text-ink-3">Built for students in Algeria.</p>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 py-8 sm:px-8">
        <Link to="/" aria-label="Nahj home" className="flex min-h-11 w-fit items-center gap-2.5 lg:hidden">
          <img src="/logo-mark.png" alt="" width={28} height={28} className="h-7 w-7 rounded-md" />
          <span className="font-serif text-xl font-medium leading-none">Nahj</span>
        </Link>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="font-serif text-3xl font-medium leading-tight">{title}</h1>
            {description && <p className="mt-2 text-sm leading-6 text-ink-2">{description}</p>}
            <div className="mt-8">{children}</div>
            {footer && <p className="mt-6 text-center text-sm text-ink-2">{footer}</p>}
          </div>
        </div>
      </main>
    </div>
  );
}
