import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Clock, Globe, LockKeyhole, Plus, Search, Users } from "lucide-react";
import toast from "react-hot-toast";
import api from "../api/api";
import PageContainer from "../components/layout/PageContainer";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import Field, { Input, Textarea } from "../components/ui/Field";
import Modal from "../components/ui/Modal";
import Tag from "../components/ui/Tag";
import { SkeletonRows } from "../components/ui/Loading";
import { cx } from "../components/ui/cx";

const emptyForm = {
  name: "",
  description: "",
  subject: "",
  university: "",
  visibility: "public",
};

function RoomRow({ room, onJoin, onOpen, joiningId }) {
  const membership = room.membership;
  const isJoined = membership?.status === "active";
  const isPending = membership?.status === "pending";
  const isJoining = joiningId === room._id;

  return (
    <article className="flex flex-col gap-4 py-5 sm:flex-row sm:items-start sm:justify-between sm:py-6">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            {room.visibility === "private" ? (
              <LockKeyhole size={13} aria-hidden="true" />
            ) : (
              <Globe size={13} aria-hidden="true" />
            )}
            {room.visibility === "private" ? "Private" : "Public"}
          </span>
          {room.subject && <span className="font-medium text-ink-2">{room.subject}</span>}
          {room.university && <span>{room.university}</span>}
          {membership?.role === "owner" && <Tag tone="brand">Owner</Tag>}
        </div>

        <h3 className="mt-2 break-words text-lg font-semibold leading-snug text-ink">
          <button
            type="button"
            onClick={() => (isJoined ? onOpen(room) : undefined)}
            className={cx("text-left", isJoined && "transition-colors hover:text-brand-strong")}
          >
            {room.name}
          </button>
        </h3>

        {room.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink-2">{room.description}</p>
        )}

        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <Users size={14} aria-hidden="true" />
            <span className="tabular-nums">{room.memberCount ?? 0}</span>{" "}
            {(room.memberCount ?? 0) === 1 ? "member" : "members"}
          </span>
          <span>Created by {room.createdBy?.name || "a student"}</span>
        </p>
      </div>

      <div className="shrink-0">
        {isJoined ? (
          <Button variant="secondary" size="sm" onClick={() => onOpen(room)}>
            <Check size={16} aria-hidden="true" />
            Open room
          </Button>
        ) : isPending ? (
          <span className="inline-flex h-10 items-center gap-2 text-sm text-ink-3 sm:h-9">
            <Clock size={16} aria-hidden="true" />
            Request pending
          </span>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onJoin(room)}
            disabled={Boolean(joiningId)}
            loading={isJoining}
          >
            {!isJoining && <Plus size={16} aria-hidden="true" />}
            {room.visibility === "private" ? "Request to join" : "Join room"}
          </Button>
        )}
      </div>
    </article>
  );
}

export default function RoomsPage() {
  const [activeTab, setActiveTab] = useState("discover");
  const [rooms, setRooms] = useState([]);
  const [myRooms, setMyRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [joiningId, setJoiningId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");

  const [form, setForm] = useState(emptyForm);
  const navigate = useNavigate();

const handleOpenRoom = (room) => {
  navigate(`/rooms/${room._id}`);
};

  const loadInitialRooms = async () => {
    try {
      const [publicResponse, myResponse] = await Promise.all([
        api.get("/api/rooms"),
        api.get("/api/rooms/mine"),
      ]);

      setRooms(publicResponse.data.rooms || []);
      setMyRooms(myResponse.data.rooms || []);
    } catch (error) {
      console.error("Load rooms error:", error);
      toast.error(
        error.response?.data?.message || "Failed to load study rooms"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialRooms();
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();

    try {
      setSearching(true);

      const { data } = await api.get("/api/rooms", {
        params: {
          q: search.trim() || undefined,
          subject: subjectFilter.trim() || undefined,
        },
      });

      setRooms(data.rooms || []);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Room search failed"
      );
    } finally {
      setSearching(false);
    }
  };

  const handleJoin = async (room) => {
    if (joiningId) return;

    try {
      setJoiningId(room._id);

      const { data } = await api.post(
        `/api/rooms/${room._id}/join`
      );

      const membership = {
        _id: data.membership._id,
        role: data.membership.role,
        status: data.membership.status,
      };

      setRooms((current) =>
        current.map((item) =>
          item._id === room._id
            ? {
                ...item,
                membership,
                memberCount:
                  membership.status === "active"
                    ? (item.memberCount || 0) + 1
                    : item.memberCount,
              }
            : item
        )
      );

      if (membership.status === "active") {
        setMyRooms((current) => [
          { ...room, membership },
          ...current.filter((item) => item._id !== room._id),
        ]);
      } else {
        toast.success("Your join request has been sent");
      }

      if (membership.status === "active") {
        toast.success("You joined the room");
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to join room"
      );
    } finally {
      setJoiningId(null);
    }
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();

    if (creating) return;

    try {
      setCreating(true);

      const { data } = await api.post("/api/rooms", {
        name: form.name.trim(),
        description: form.description.trim(),
        subject: form.subject.trim(),
        university: form.university.trim(),
        visibility: form.visibility,
      });

      const createdRoom = {
        ...data.room,
        membership: data.membership,
      };

      setMyRooms((current) => [
        createdRoom,
        ...current.filter((room) => room._id !== createdRoom._id),
      ]);

      if (createdRoom.visibility === "public") {
        setRooms((current) => [
          createdRoom,
          ...current.filter((room) => room._id !== createdRoom._id),
        ]);
      }

      setForm(emptyForm);
      setShowCreateModal(false);

      toast.success("Study room created successfully");
      setActiveTab("mine");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to create room"
      );
    } finally {
      setCreating(false);
    }
  };

  const updateForm = (field) => (e) => {
    setForm((current) => ({
      ...current,
      [field]: e.target.value,
    }));
  };


  const visibleRooms = activeTab === "discover" ? rooms : myRooms;

  return (
    <PageContainer>
      <PageHeader
        title="Study rooms"
        description="Small spaces to revise, share material and talk through a module together."
        actions={
          <Button variant="primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={16} aria-hidden="true" />
          </Button>
        }
      />

      <div role="group" aria-label="Rooms" className="flex gap-5 border-b border-line">
        {[
          { id: "discover", label: "Discover" },
          { id: "mine", label: "My rooms", count: myRooms.length },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            aria-pressed={activeTab === tab.id}
            className={cx(
              "-mb-px flex h-11 items-center gap-2 border-b-2 text-sm font-medium transition-colors",
              activeTab === tab.id
                ? "border-brand text-ink"
                : "border-transparent text-ink-3 hover:text-ink-2",
            )}
          >
            {tab.label}
            {tab.count > 0 && (
              <span className="text-xs tabular-nums text-ink-3">{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {activeTab === "discover" && (
        <form onSubmit={handleSearch} role="search" className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rooms, subjects or topics"
              aria-label="Search rooms"
              className="pl-9"
            />
          </div>
          <Input
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            placeholder="Subject"
            aria-label="Filter by subject"
            className="sm:w-44"
          />
          <Button type="submit" variant="secondary" loading={searching}>
            Search
          </Button>
        </form>
      )}

      <div className="mt-2">
        {loading ? (
          <SkeletonRows count={4} />
        ) : visibleRooms.length === 0 ? (
          <EmptyState
            icon={Users}
            title={activeTab === "discover" ? "No rooms found" : "You haven't joined a room yet"}
            description={
              activeTab === "discover"
                ? "Try another search, or create the room you were looking for."
                : "Join a public room from Discover, or start your own."
            }
            action={
              activeTab === "mine" ? (
                <Button onClick={() => setActiveTab("discover")}>Browse rooms</Button>
              ) : (
                <Button variant="primary" onClick={() => setShowCreateModal(true)}>
                  <Plus size={16} aria-hidden="true" />
                  Create room
                </Button>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {visibleRooms.map((room) => (
              <li key={room._id}>
                <RoomRow
                  room={room}
                  onJoin={handleJoin}
                  onOpen={handleOpenRoom}
                  joiningId={joiningId}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal
        open={showCreateModal}
        onClose={() => !creating && setShowCreateModal(false)}
        title="Create a study room"
        description="Rooms are for sharing notes and discussing a subject together."
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowCreateModal(false)} disabled={creating}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-room-form"
              variant="primary"
              loading={creating}
              disabled={form.name.trim().length < 3}
            >
              {creating ? "Creating" : "Create room"}
            </Button>
          </>
        }
      >
        <form id="create-room-form" onSubmit={handleCreateRoom} className="flex flex-col gap-5 pt-1">
          <Field label="Room name" hint="At least 3 characters.">
            <Input
              data-autofocus
              required
              minLength={3}
              maxLength={60}
              value={form.name}
              onChange={updateForm("name")}
              placeholder="e.g. Urban planning S3"
            />
          </Field>

          <Field label="Description" optional>
            <Textarea
              rows={3}
              maxLength={500}
              value={form.description}
              onChange={updateForm("description")}
              placeholder="What will this room be used for?"
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Subject" optional>
              <Input value={form.subject} onChange={updateForm("subject")} maxLength={100} />
            </Field>
            <Field label="University" optional>
              <Input value={form.university} onChange={updateForm("university")} maxLength={150} />
            </Field>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">Who can join</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { value: "public", label: "Public", hint: "Anyone can join straight away.", icon: Globe },
                { value: "private", label: "Private", hint: "People send a request you approve.", icon: LockKeyhole },
              ].map((option) => {
                const Icon = option.icon;
                const selected = form.visibility === option.value;
                return (
                  <label
                    key={option.value}
                    className={cx(
                      "flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-strong",
                      selected ? "border-brand bg-brand/5" : "border-field hover:border-ink-3",
                    )}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value={option.value}
                      checked={selected}
                      onChange={() => setForm((current) => ({ ...current, visibility: option.value }))}
                      className="sr-only"
                    />
                    <Icon size={18} aria-hidden="true" className={selected ? "mt-0.5 text-brand-strong" : "mt-0.5 text-ink-3"} />
                    <span>
                      <span className="block text-sm font-medium text-ink">{option.label}</span>
                      <span className="block text-xs leading-5 text-ink-3">{option.hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </form>
      </Modal>
    </PageContainer>
  );
}
