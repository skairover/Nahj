
import {
  Bell,
  Bookmark,
  GraduationCap,
  Home,
  LibraryBig,
  MessageCircle,
  MessageCircleQuestion,
  Users,
} from "lucide-react";

/**
 * Single source of truth for navigation.
 */
export const primaryNav = [
  {
    label: "Home",
    to: "/",
    icon: Home,
    match: ["/"],
    exact: true,
  },
  {
    label: "Modules",
    to: "/modules",
    icon: GraduationCap,
    match: ["/modules"],
  },
  {
    label: "Library",
    to: "/resources",
    icon: LibraryBig,
    match: ["/resources", "/summaries", "/exams"],
  },
  {
    label: "Questions",
    to: "/questions",
    icon: MessageCircleQuestion,
    match: ["/questions"],
  },
  {
    label: "Messages",
    to: "/chats",
    icon: MessageCircle,
    match: ["/chats", "/chat"],
    badge: "messages",
  },
];

export const secondaryNav = [
  {
    label: "Study rooms",
    to: "/rooms",
    icon: Users,
    match: ["/rooms"],
  },
  {
    label: "Saved",
    to: "/bookmarks",
    icon: Bookmark,
    match: ["/bookmarks"],
  },
  {
    label: "Notifications",
    to: "/notifications",
    icon: Bell,
    match: ["/notifications"],
    badge: "notifications",
  },
];

export function isItemActive(item, pathname) {
  if (item.exact) return pathname === item.to;

  return item.match.some(
    (prefix) =>
      pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
