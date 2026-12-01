import { useCallback, useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import api from "../../api/api";
import { CurrentUserContext } from "../../context/CurrentUserContext";
import { cx } from "../ui/cx";
import { BottomNav, MobileTopBar } from "./MobileChrome";
import Sidebar from "./Sidebar";

const COLLAPSE_KEY = "nahj.sidebarCollapsed";

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Layout route for every signed-in page: sidebar on desktop, top bar and
 * bottom navigation on phones. The messages screen is full-bleed, so on small
 * screens it takes over the viewport and hides the app chrome.
 */
export default function AppShell() {
  const { pathname } = useLocation();
  const hasToken = Boolean(localStorage.getItem("token"));
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [user, setUser] = useState(null);

  const isMessages = pathname === "/chats" || pathname.startsWith("/chat/");

  useEffect(() => {
    if (!hasToken) return undefined;
    let active = true;

    api
      .get("/api/users/me")
      .then(({ data }) => {
        if (active) setUser(data.user || null);
      })
      .catch(() => {
        /* The sidebar footer simply falls back to a generic profile link. */
      });

    return () => {
      active = false;
    };
  }, [hasToken]);

  const toggleSidebar = useCallback(() => {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* Preference just won't persist. */
      }
      return next;
    });
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("selectedConversationId");
    // A full navigation also drops the open socket connection.
    window.location.assign("/login");
  }, []);

  if (!hasToken) {
    return <Navigate to="/login" replace state={{ from: pathname }} />;
  }

  return (
    <CurrentUserContext.Provider value={{ user, setUser }}>
      <div className="min-h-dvh bg-canvas text-ink">
        <a
          href="#main"
          className="sr-only z-[200] rounded-md bg-brand px-4 py-2 text-sm font-medium text-brand-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
          onClick={(event) => {
            event.preventDefault();
            document.getElementById("main")?.focus();
          }}
        >
          Skip to content
        </a>

        <Sidebar collapsed={collapsed} onToggle={toggleSidebar} onSignOut={signOut} />

        <div className={cx(collapsed ? "lg:pl-16" : "lg:pl-60")}>
          {!isMessages && <MobileTopBar />}

          <main
            id="main"
            tabIndex={-1}
            className={cx(
              "min-w-0",
              isMessages
                ? "h-dvh"
                : "min-h-[calc(100dvh-3.5rem)] pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:min-h-dvh lg:pb-0",
            )}
          >
            <Outlet />
          </main>
        </div>

        {!isMessages && <BottomNav />}
      </div>
    </CurrentUserContext.Provider>
  );
}
