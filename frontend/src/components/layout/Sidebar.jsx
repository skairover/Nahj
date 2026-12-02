import { Link, useLocation } from "react-router-dom";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Avatar from "../chat/components/Avatar";
import { useNotifications } from "../../context/NotificationContext";
import { useCurrentUser } from "../../context/CurrentUserContext";
import { cx } from "../ui/cx";
import { isItemActive, primaryNav, secondaryNav } from "./navItems";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

export function Wordmark({ collapsed = false, className }) {
  return (
    <Link
      to="/"
      aria-label="Nahj home"
      className={cx("flex min-h-11 items-center gap-2.5 rounded-md", className)}
    >
      <img
        src="/logo-mark.png"
        alt=""
        width={28}
        height={28}
        className="h-7 w-7 shrink-0 rounded-md"
      />
      {!collapsed && (
        <span className="font-serif text-xl font-medium leading-none tracking-tight text-ink">
          Nahj
        </span>
      )}
    </Link>
  );
}

function NavItem({
  item,
  collapsed,
  unread,
  unreadMessages,
  onMarkMessagesRead,
  onMarkNotificationsRead,
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const active = isItemActive(item, pathname);
  const Icon = item.icon;

  const count =
    item.badge === "notifications"
      ? unread
      : item.badge === "messages"
        ? unreadMessages
        : 0;

  const handleClick = async (event) => {
    if (count <= 0) return;

    event.preventDefault();

    try {
      if (item.badge === "messages") {
        await onMarkMessagesRead();
      } else if (item.badge === "notifications") {
        await onMarkNotificationsRead();
      }
    } finally {
      navigate(item.to);
    }
  };

  return (
    <Link
      to={item.to}
      onClick={handleClick}
      aria-current={active ? "page" : undefined}
      aria-label={
        count > 0
          ? `${item.label}, ${count} unread`
          : collapsed
            ? item.label
            : undefined
      }
      title={collapsed ? item.label : undefined}
      className={cx(
        "group relative flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-150",
        collapsed && "justify-center px-0",
        active
          ? "bg-raised text-ink"
          : "text-ink-2 hover:bg-raised/60 hover:text-ink",
      )}
    >
      <span className="relative flex shrink-0">
        <Icon
          size={18}
          strokeWidth={1.8}
          aria-hidden="true"
          className={
            active ? "text-brand-strong" : "text-ink-3 group-hover:text-ink-2"
          }
        />

        <AnimatePresence>
          {collapsed && count > 0 && (
            <motion.span
              key={count}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.18 }}
              className="absolute -right-2 -top-2 min-w-4 rounded-sm bg-brand px-1 text-center text-[10px] font-semibold leading-4 text-brand-ink"
            >
              {count > 99 ? "99+" : count}
            </motion.span>
          )}
        </AnimatePresence>
      </span>

      {!collapsed && (
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
      )}

      {!collapsed && (
        <AnimatePresence>
          {count > 0 && (
            <motion.span
              key={count}
              initial={{ opacity: 0, scale: 0.7, y: -3 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.7, y: -3 }}
              transition={{ duration: 0.18 }}
              className="rounded-sm bg-brand px-1.5 text-xs font-semibold leading-5 text-brand-ink"
            >
              {count > 99 ? "99+" : count}
            </motion.span>
          )}
        </AnimatePresence>
      )}
    </Link>
  );
}

export default function Sidebar({ collapsed, onToggle, onSignOut }) {
  const {
    unreadCount,
    unreadMessagesCount,
    markAllNotificationsRead,
    markAllMessagesRead,
  } = useNotifications();
  const { user } = useCurrentUser();

  return (
    <aside
      className={cx(
        "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-canvas lg:flex",
        collapsed ? "w-16" : "w-60",
      )}
    >
      <div
        className={cx(
          "flex h-16 shrink-0 items-center",
          collapsed ? "justify-center" : "px-5",
        )}
      >
        <Wordmark collapsed={collapsed} />
      </div>

      <nav
        aria-label="Main"
        className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-3 pt-2"
      >
        {primaryNav.map((item) => (
          <NavItem
            key={item.to}
            item={item}
            collapsed={collapsed}
            unread={unreadCount}
            unreadMessages={unreadMessagesCount}
            onMarkMessagesRead={markAllMessagesRead}
            onMarkNotificationsRead={markAllNotificationsRead}
          />
        ))}

        <div role="separator" className="my-3 h-px bg-line" />
        {secondaryNav.map((item) => (
          <NavItem
            key={item.to}
            item={item}
            collapsed={collapsed}
            unread={unreadCount}
            unreadMessages={unreadMessagesCount}
            onMarkMessagesRead={markAllMessagesRead}
            onMarkNotificationsRead={markAllNotificationsRead}
          />
        ))}
      </nav>

      <div className="shrink-0 border-t border-line p-3">
        <div className={cx("flex items-center gap-1", collapsed && "flex-col")}>
          <Link
            to="/profile"
            title={
              collapsed
                ? user?.name
                  ? `${user.name} · Profile`
                  : "Profile"
                : undefined
            }
            aria-label={collapsed ? "Your profile" : undefined}
            className={cx(
              "flex min-w-0 flex-1 items-center gap-3 rounded-md p-1.5 transition-colors hover:bg-raised/60",
              collapsed && "flex-none",
            )}
          >
            <Avatar name={user?.name || "?"} avatar={user?.avatar} size={30} />
            {!collapsed && (
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-medium text-ink">
                  {user?.name || "Your profile"}
                </span>
                {user?.username && (
                  <span className="block truncate text-xs text-ink-3">
                    @{user.username}
                  </span>
                )}
              </span>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-ink-3 transition-colors hover:bg-raised hover:text-ink"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cx(
            "mt-2 flex h-9 items-center gap-3 rounded-md text-sm text-ink-3 transition-colors hover:bg-raised/60 hover:text-ink",
            collapsed ? "w-full justify-center" : "w-full px-3",
          )}
        >
          {collapsed ? (
            <PanelLeftOpen size={16} />
          ) : (
            <PanelLeftClose size={16} />
          )}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
