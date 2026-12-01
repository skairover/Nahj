import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/api";
import { Skeleton } from "./ui/Loading";

function timeAgo(value) {
  const created = new Date(value);
  if (Number.isNaN(created.getTime())) return "";
  const seconds = Math.floor((Date.now() - created.getTime()) / 1000);
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return created.toLocaleDateString([], { day: "numeric", month: "short" });
}

function Section({ title, to, linkLabel, children }) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
        <h2 className="text-sm font-medium text-ink">{title}</h2>
        {to && (
          <Link to={to} className="text-xs text-ink-3 transition-colors hover:text-ink">
            {linkLabel}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/**
 * Context rail for the Home page. Everything here comes from the API:
 * the rooms the student is an active member of and their latest notifications.
 */
export default function HomeAside() {
  const [rooms, setRooms] = useState(null);
  const [activity, setActivity] = useState(null);

  useEffect(() => {
    let cancelled = false;

    api
      .get("/api/rooms/mine")
      .then(({ data }) => {
        if (cancelled) return;
        const active = (data.rooms || []).filter((room) => room.membership?.status === "active");
        setRooms(active.slice(0, 5));
      })
      .catch(() => !cancelled && setRooms([]));

    api
      .get("/api/notifications")
      .then(({ data }) => !cancelled && setActivity((data.notifications || []).slice(0, 5)))
      .catch(() => !cancelled && setActivity([]));

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-10">
      <Section title="Your study rooms" to="/rooms" linkLabel="All rooms">
        {rooms === null ? (
          <div className="space-y-3 pt-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : rooms.length === 0 ? (
          <p className="pt-3 text-sm leading-6 text-ink-3">
            You haven't joined a room yet.{" "}
            <Link to="/rooms" className="text-ink-2 underline underline-offset-4 hover:text-ink">
              Find one
            </Link>
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {rooms.map((room) => (
              <li key={room._id}>
                <Link
                  to={`/rooms/${room._id}`}
                  className="block py-3 transition-colors hover:text-brand-strong"
                >
                  <span className="block truncate text-sm font-medium text-ink">{room.name}</span>
                  {room.subject && (
                    <span className="block truncate text-xs text-ink-3">{room.subject}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Recent activity" to="/notifications" linkLabel="See all">
        {activity === null ? (
          <div className="space-y-3 pt-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : activity.length === 0 ? (
          <p className="pt-3 text-sm leading-6 text-ink-3">
            Answers, likes and follow requests will show up here.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {activity.map((item) => (
              <li key={item._id}>
                <Link to={item.link || "/notifications"} className="block py-3 transition-colors hover:text-ink">
                  <span className="line-clamp-2 text-sm leading-5 text-ink-2">
                    <span className="font-medium text-ink">{item.sender?.name || "Someone"}</span>{" "}
                    {item.message}
                  </span>
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-3">
                    {timeAgo(item.createdAt)}
                    {!item.isRead && (
                      <span className="inline-flex items-center gap-1 font-medium text-brand-strong">
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand" />
                        New
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
