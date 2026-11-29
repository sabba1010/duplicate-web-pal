import { useState, useEffect } from "react";
import {
  Calendar,
  Clock,
  Check,
  X,
  Loader2,
  Video,
  MessageSquare,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Inbox,
} from "lucide-react";
import { API_BASE } from "../../lib/api";
import { formatTime12h } from "./MentorAvailabilityView";

export interface MentorSessionItem {
  _id: string;
  mentor: {
    _id: string;
    name: string;
    username: string;
    email?: string;
    avatar?: string;
    bio?: string;
    timezone?: string;
  };
  student: {
    _id: string;
    name: string;
    username: string;
    email?: string;
    avatar?: string;
    school?: string;
  };
  day: string;
  startTime: string;
  endTime: string;
  sessionDate: string;
  topic: string;
  notes?: string;
  status: "Pending" | "Accepted" | "Rejected" | "Cancelled";
  meetingLink?: string;
  mentorNote?: string;
  createdAt: string;
}

interface MentorSessionsViewProps {
  hasToken: boolean;
  onPendingCountChange?: (count: number) => void;
}

export function MentorSessionsView({
  hasToken,
  onPendingCountChange,
}: MentorSessionsViewProps) {
  const [sessions, setSessions] = useState<MentorSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"All" | "Pending" | "Accepted" | "Rejected">("All");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);

  // Per-session draft inputs for meetingLink & mentorNote
  const [draftLinks, setDraftLinks] = useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  const fetchSessions = async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/mentorship/my-sessions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to load session requests");
      }
      const list: MentorSessionItem[] = data.sessions || [];
      setSessions(list);
      onPendingCountChange?.(list.filter((s) => s.status === "Pending").length);

      const links: Record<string, string> = {};
      const notes: Record<string, string> = {};
      list.forEach((s) => {
        links[s._id] = s.meetingLink || "";
        notes[s._id] = s.mentorNote || "";
      });
      setDraftLinks(links);
      setDraftNotes(notes);
    } catch (err: any) {
      setError(err.message || "Could not fetch session requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const handleUpdateStatus = async (
    sessionId: string,
    status: "Accepted" | "Rejected"
  ) => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;

    setActionId(sessionId);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`${API_BASE}/api/mentorship/${sessionId}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          meetingLink: draftLinks[sessionId] || "",
          mentorNote: draftNotes[sessionId] || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to update session status");
      }

      const updated: MentorSessionItem = data.session;
      setSessions((prev) => {
        const next = prev.map((s) => (s._id === sessionId ? updated : s));
        onPendingCountChange?.(next.filter((s) => s.status === "Pending").length);
        return next;
      });
      setSuccess(
        status === "Accepted"
          ? "Session accepted! The student has been notified and it was added to their calendar."
          : "Session declined."
      );
      setTimeout(() => setSuccess(""), 4500);
    } catch (err: any) {
      setError(err.message || "Could not update session.");
    } finally {
      setActionId(null);
    }
  };

  const pendingCount = sessions.filter((s) => s.status === "Pending").length;
  const acceptedCount = sessions.filter((s) => s.status === "Accepted").length;

  const filteredSessions = sessions.filter((s) => {
    if (filter === "All") return true;
    return s.status === filter;
  });

  const formatSessionDate = (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  };

  return (
    <div className="space-y-6 pb-8 max-w-[920px]">
      {!hasToken && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-[12px] font-bold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Sign in with a registered mentor account to view and respond to student session requests.
          </span>
        </div>
      )}

      {/* Header & Metrics */}
      <div className="bg-gradient-to-r from-[#fff7fa] via-white to-[#fdf2f7] border border-[#f1e4e9] rounded-[24px] p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#fde8f1] text-[#f14f98] flex items-center justify-center shrink-0">
              <Inbox className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[20px] font-black text-[#2a2026] tracking-tight">
                Student Session Requests
              </h1>
              <p className="text-[12.5px] font-semibold text-[#8b7e85] mt-0.5">
                Review 1:1 bookings from students in your available time slots and send meeting links.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchSessions}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#f1e4e9] hover:border-[#f14f98] text-[#2a2026] text-[12px] font-bold transition-colors cursor-pointer self-start sm:self-center"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#f14f98] ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white border border-[#f1e4e9] rounded-2xl p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
              Total Bookings
            </div>
            <div className="text-[20px] font-black text-[#2a2026] mt-0.5">
              {sessions.length}
            </div>
          </div>
          <div className="bg-white border border-[#f1e4e9] rounded-2xl p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
              Awaiting Reply
            </div>
            <div className="text-[20px] font-black text-amber-600 mt-0.5">
              {pendingCount}
            </div>
          </div>
          <div className="bg-white border border-[#f1e4e9] rounded-2xl p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
              Accepted
            </div>
            <div className="text-[20px] font-black text-emerald-600 mt-0.5">
              {acceptedCount}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(["All", "Pending", "Accepted", "Rejected"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-4 py-1.5 rounded-full text-[12px] font-extrabold border transition-colors cursor-pointer ${
              filter === tab
                ? "bg-[#f14f98] text-white border-[#f14f98]"
                : "bg-white text-[#8b7e85] border-[#f1e4e9] hover:border-[#fde8f1] hover:text-[#2a2026]"
            }`}
          >
            {tab}
            {tab === "Pending" && pendingCount > 0 ? ` (${pendingCount})` : ""}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-[12.5px] font-bold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12.5px] font-bold">
          <Check className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {/* Sessions List */}
      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="w-6 h-6 text-[#f14f98] animate-spin" />
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="bg-white border border-dashed border-[#f1d4e2] rounded-[22px] p-10 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#fff7fa] border border-[#fde8f1] flex items-center justify-center mx-auto text-[#f14f98]">
            <Inbox className="w-6 h-6" />
          </div>
          <h3 className="text-[15px] font-black text-[#2a2026]">
            No {filter === "All" ? "" : filter.toLowerCase() + " "}session requests yet
          </h3>
          <p className="text-[12px] font-semibold text-[#8b7e85] max-w-sm mx-auto">
            When students book one of your available time slots from their Student Dashboard, their requests will appear right here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSessions.map((session) => {
            const studentAvatar =
              session.student?.avatar ||
              `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                session.student?.name || "Student"
              )}`;
            const isBusy = actionId === session._id;

            return (
              <div
                key={session._id}
                className="bg-white border border-[#f1e4e9] rounded-[22px] p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={studentAvatar}
                      alt={session.student?.name || "Student"}
                      className="w-12 h-12 rounded-full object-cover border border-[#f1e4e9] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[15px] font-black text-[#2a2026] truncate">
                        {session.student?.name || "Student"}
                      </div>
                      <div className="text-[11.5px] font-semibold text-[#8b7e85] truncate">
                        {session.student?.email}
                        {session.student?.school ? ` · ${session.student.school}` : ""}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`text-[10.5px] font-black uppercase tracking-wider px-3 py-1 rounded-full border self-start shrink-0 ${
                      session.status === "Accepted"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : session.status === "Pending"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-rose-50 text-rose-600 border-rose-200"
                    }`}
                  >
                    {session.status}
                  </span>
                </div>

                {/* Slot & Topic Details */}
                <div className="bg-[#fff7fa]/70 border border-[#f1e4e9] rounded-2xl p-4 space-y-2">
                  <div className="flex flex-wrap items-center gap-3 text-[12px] font-extrabold text-[#cf3478]">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatSessionDate(session.sessionDate)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {formatTime12h(session.startTime)} – {formatTime12h(session.endTime)}
                    </span>
                  </div>
                  <div className="text-[13.5px] font-black text-[#2a2026]">
                    Topic: {session.topic}
                  </div>
                  {session.notes && (
                    <p className="text-[12px] font-semibold text-[#6b5e65] flex items-start gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#f14f98]" />
                      <span>{session.notes}</span>
                    </p>
                  )}
                </div>

                {/* Action Area for Pending or Accepted (allow adding/editing meeting link) */}
                {(session.status === "Pending" || session.status === "Accepted") && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                          Meeting Link (Zoom / Google Meet — optional)
                        </label>
                        <div className="relative">
                          <Video className="w-3.5 h-3.5 text-[#f14f98] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="url"
                            value={draftLinks[session._id] ?? ""}
                            onChange={(e) =>
                              setDraftLinks((prev) => ({
                                ...prev,
                                [session._id]: e.target.value,
                              }))
                            }
                            placeholder="https://meet.google.com/..."
                            className="w-full text-[12px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-xl pl-8 pr-3 py-2 outline-none focus:border-[#f14f98]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                          Note for Student (optional)
                        </label>
                        <input
                          type="text"
                          value={draftNotes[session._id] ?? ""}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({
                              ...prev,
                              [session._id]: e.target.value,
                            }))
                          }
                          placeholder="e.g. Looking forward to chatting! Please bring your resume."
                          className="w-full text-[12px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-xl px-3 py-2 outline-none focus:border-[#f14f98]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {session.status === "Accepted" && session.meetingLink && (
                        <a
                          href={session.meetingLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mr-auto inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#cf3478] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open Meeting Link
                        </a>
                      )}

                      {session.status === "Pending" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateStatus(session._id, "Rejected")}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-[12px] font-extrabold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Decline</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateStatus(session._id, "Accepted")}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#f14f98] hover:bg-[#cf3478] text-white text-[12px] font-extrabold transition-colors shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {session.status === "Accepted"
                            ? "Update Link / Note"
                            : "Accept Session"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
