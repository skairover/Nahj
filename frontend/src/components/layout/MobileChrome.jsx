import { Link, useLocation } from "react-router-dom";
import { Bell } from "lucide-react";
import Avatar from "../chat/components/Avatar";
import { useNotifications } from "../../context/NotificationContext";
import { useCurrentUser } from "../../context/CurrentUserContext";
import { cx } from "../ui/cx";
import { isItemActive, primaryNav } from "./navItems";
import { Wordmark } from "./Sidebar";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";

/** Compact header for phones and tablets. Notifications and profile live here. */
export function MobileTopBar() {
  const { unreadCount, markAllNotificationsRead } = useNotifications();
  const navigate = useNavigate();
  const { user } = useCurrentUser();

  const handleNotificationsClick = async (event) => {
    if (unreadCount <= 0) return;

    event.preventDefault();
    await markAllNotificationsRead();
    navigate("/notifications");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas pt-safe lg:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <Wordmark />

        <div className="flex items-center gap-1">
          <Link
            to="/notifications"
            onClick={handleNotificationsClick}
            aria-label={
              unreadCount > 0
                ? `Notifications, ${unreadCount} unread`
                : "Notifications"
            }
            className="relative grid h-11 w-11 place-items-center rounded-md text-ink-2 transition-colors hover:bg-raised hover:text-ink"
          >
            <Bell size={20} strokeWidth={1.8} />
            <AnimatePresence>
              {unreadCount > 0 && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.5 }}
                  transition={{ duration: 0.18 }}
                  className="absolute right-1.5 top-1.5 min-w-4 rounded-sm bg-brand px-1 text-center text-xs font-semibold leading-4 text-brand-ink"
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </motion.span>
              )}
            </AnimatePresence>
          </Link>

          <Link
            to="/profile"
            aria-label="Your profile"
            className="grid h-11 w-11 place-items-center rounded-md hover:bg-raised"
          >
            <Avatar name={user?.name || "?"} avatar={user?.avatar} size={28} />
          </Link>
        </div>
      </div>
    </header>
  );
}

/** Five destinations, always visible, labelled. Saved lives in the Library header. */
export function BottomNav() {
  const { pathname } = useLocation();
  const { unreadMessagesCount, markAllMessagesRead } = useNotifications();
  const navigate = useNavigate();

  const handleNavClick = async (event, item) => {
    if (item.badge !== "messages" || unreadMessagesCount <= 0) return;

    event.preventDefault();
    await markAllMessagesRead();
    navigate(item.to);
  };

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas pb-safe lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {primaryNav.map((item) => {
          const active = isItemActive(item, pathname);
          const Icon = item.icon;

          return (
            <li key={item.to}>
              <Link
                to={item.to}
                onClick={(event) => handleNavClick(event, item)}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors",
                  active ? "text-ink" : "text-ink-3 hover:text-ink-2",
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-5 top-0 h-0.5 rounded-b-sm bg-brand"
                  />
                )}
                <Icon
                  size={20}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className={active ? "text-brand-strong" : undefined}
                />
                {item.badge === "messages" && unreadMessagesCount > 0 && (
                  <AnimatePresence>
                    <motion.span
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.5 }}
                      transition={{ duration: 0.18 }}
                      className="absolute right-5 top-1 min-w-4 rounded-sm bg-brand px-1 text-center text-[10px] font-semibold leading-4 text-brand-ink"
                    >
                      {unreadMessagesCount > 9 ? "9+" : unreadMessagesCount}
                    </motion.span>
                  </AnimatePresence>
                )}
                <span className="max-w-full truncate px-1">
                  {item.shortLabel || item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
