import { useState, useEffect, useMemo } from "react";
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
  CalendarClock,
  Ban,
  CheckCircle2,
  Star,
  Sparkles,
  Unlink,
  Link2,
} from "lucide-react";
import { API_BASE } from "../../lib/api";
import { PaginationBar, paginateList } from "../../components/ui/PaginationBar";
import {
  formatTime12h,
  type AvailableSlot,
  type CapacityUsage,
  type DayOfWeek,
} from "./MentorAvailabilityView";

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
  status: "Pending" | "Accepted" | "Completed" | "Rejected" | "Cancelled";
  meetingLink?: string;
  mentorNote?: string;
  rating?: number | null;
  review?: string;
  ratedAt?: string | null;
  rescheduledFrom?: {
    day?: string;
    startTime?: string;
    endTime?: string;
    sessionDate?: string | null;
  };
  rescheduleReason?: string;
  cancelledBy?: "" | "mentor" | "student";
  cancelReason?: string;
  createdAt: string;
}

const DAY_NAME_TO_JS: Record<DayOfWeek, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

function getUpcomingDatesForDay(day: DayOfWeek, count = 4): { iso: string; label: string }[] {
  const targetJsDay = DAY_NAME_TO_JS[day];
  const results: { iso: string; label: string }[] = [];
  const now = new Date();
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const diff = (targetJsDay - base.getUTCDay() + 7) % 7;

  for (let i = 0; i < count; i++) {
    const d = new Date(base.getTime() + (diff + i * 7) * 86400000);
    const iso = d.toISOString().split("T")[0];
    const label = d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    results.push({ iso, label });
  }
  return results;
}

interface MentorSessionsViewProps {
  hasToken: boolean;
  availableSlots: AvailableSlot[];
  onPendingCountChange?: (count: number) => void;
  onCapacityUsageChange?: (usage: CapacityUsage) => void;
}

export function MentorSessionsView({
  hasToken,
  availableSlots,
  onPendingCountChange,
  onCapacityUsageChange,
}: MentorSessionsViewProps) {
  const [sessions, setSessions] = useState<MentorSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<
    "All" | "Pending" | "Accepted" | "Completed" | "Rejected" | "Cancelled"
  >("All");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, pageSize]);

  // Per-session draft inputs for meetingLink & mentorNote
  const [draftLinks, setDraftLinks] = useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState<MentorSessionItem | null>(null);
  const [rescheduleSlotIdx, setRescheduleSlotIdx] = useState(0);
  const [rescheduleDateIso, setRescheduleDateIso] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduleError, setRescheduleError] = useState("");
  const [submittingReschedule, setSubmittingReschedule] = useState(false);

  // Cancel modal state
  const [cancelTarget, setCancelTarget] = useState<MentorSessionItem | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Google Meet OAuth state
  const [googleMeet, setGoogleMeet] = useState<{
    configured: boolean;
    connected: boolean;
    email: string;
    redirectUri?: string;
  }>({
    configured: true,
    connected: false,
    email: "",
  });
  const [googleActionLoading, setGoogleActionLoading] = useState(false);
  const [generatingMeetId, setGeneratingMeetId] = useState<string | null>(null);

  const fetchGoogleMeetStatus = async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/google-meet/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setGoogleMeet({
          configured: Boolean(data.configured),
          connected: Boolean(data.connected),
          email: data.email || "",
          redirectUri: data.redirectUri || "",
        });
      }
    } catch {
      // Non-blocking
    }
  };

  const handleConnectGoogleMeet = async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setGoogleActionLoading(true);
    setError("");
    try {
      const returnTo = `${window.location.origin}${window.location.pathname}`;
      const res = await fetch(
        `${API_BASE}/api/google-meet/auth-url?returnTo=${encodeURIComponent(returnTo)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.message || "Could not start Google Meet authorization");
      }
      window.location.href = data.url;
    } catch (err: any) {
      setError(err.message || "Failed to connect Google Meet.");
      setGoogleActionLoading(false);
    }
  };

  const handleDisconnectGoogleMeet = async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setGoogleActionLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/google-meet/disconnect`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to disconnect Google Meet");
      }
      setGoogleMeet((prev) => ({ ...prev, connected: false, email: "" }));
      setSuccess("Google Meet disconnected.");
      setTimeout(() => setSuccess(""), 4000);
    } catch (err: any) {
      setError(err.message || "Failed to disconnect Google Meet.");
    } finally {
      setGoogleActionLoading(false);
    }
  };

  const handleGenerateGoogleMeetLink = async (sessionId: string) => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    if (!googleMeet.connected) {
      await handleConnectGoogleMeet();
      return;
    }

    setGeneratingMeetId(sessionId);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(
        `${API_BASE}/api/google-meet/sessions/${sessionId}/create-link`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await res.json();
      if (!res.ok) {
        if (data.needsReconnect) {
          setGoogleMeet((prev) => ({ ...prev, connected: false }));
        }
        throw new Error(data.message || "Could not generate Google Meet link");
      }

      if (data.meetingLink) {
        setDraftLinks((prev) => ({ ...prev, [sessionId]: data.meetingLink }));
      }
      await fetchSessions();
      setSuccess("Live Google Meet link generated and attached to this session!");
      setTimeout(() => setSuccess(""), 4500);
    } catch (err: any) {
      setError(err.message || "Failed to generate Google Meet link.");
    } finally {
      setGeneratingMeetId(null);
    }
  };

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
      if (data.capacityUsage) {
        onCapacityUsageChange?.(data.capacityUsage);
      }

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
    fetchGoogleMeetStatus();

    const params = new URLSearchParams(window.location.search);
    const gmeetResult = params.get("gmeet");
    if (gmeetResult === "connected") {
      setSuccess(
        "Google Meet connected! Accepting a session now auto-generates a Google Meet link, or click 'Generate Meet' on any session."
      );
      setTimeout(() => setSuccess(""), 6000);
      params.delete("gmeet");
      params.delete("reason");
      const cleanQuery = params.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}`
      );
    } else if (gmeetResult === "error") {
      const reason = params.get("reason") || "authorization_failed";
      setError(`Google Meet connection failed (${reason}). Please try again.`);
      params.delete("gmeet");
      params.delete("reason");
      const cleanQuery = params.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}`
      );
    }
  }, []);

  const handleUpdateStatus = async (
    sessionId: string,
    status: "Accepted" | "Completed" | "Rejected"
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

      await fetchSessions();
      setSuccess(
        status === "Accepted"
          ? data.googleMeetAutoGenerated
            ? "Session accepted! A live Google Meet link was automatically created and shared with the student."
            : data.googleMeetWarning
              ? `Session accepted! (Google Meet auto-link note: ${data.googleMeetWarning})`
              : "Session accepted! The student has been notified and it was added to their calendar."
          : status === "Completed"
            ? "Session marked as Completed! The student can now rate this session."
            : "Session declined and the slot is free again."
      );
      setTimeout(() => setSuccess(""), 4500);
    } catch (err: any) {
      setError(err.message || "Could not update session.");
    } finally {
      setActionId(null);
    }
  };

  // Reschedule helpers
  const activeRescheduleSlot = availableSlots[rescheduleSlotIdx] || null;
  const rescheduleDates = useMemo(() => {
    if (!activeRescheduleSlot) return [];
    return getUpcomingDatesForDay(activeRescheduleSlot.day, 4);
  }, [activeRescheduleSlot]);

  useEffect(() => {
    if (
      rescheduleDates.length > 0 &&
      !rescheduleDates.some((d) => d.iso === rescheduleDateIso)
    ) {
      setRescheduleDateIso(rescheduleDates[0].iso);
    }
  }, [rescheduleDates, rescheduleDateIso]);

  const openRescheduleModal = (session: MentorSessionItem) => {
    setRescheduleTarget(session);
    setRescheduleSlotIdx(0);
    setRescheduleReason("");
    setRescheduleError("");
    if (availableSlots[0]) {
      const dates = getUpcomingDatesForDay(availableSlots[0].day, 4);
      setRescheduleDateIso(dates[0]?.iso || "");
    } else {
      setRescheduleDateIso("");
    }
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !activeRescheduleSlot || !rescheduleDateIso) return;
    const token = localStorage.getItem("goc_token");
    if (!token) return;

    setRescheduleError("");
    setSubmittingReschedule(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/mentorship/${rescheduleTarget._id}/reschedule`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            day: activeRescheduleSlot.day,
            startTime: activeRescheduleSlot.startTime,
            endTime: activeRescheduleSlot.endTime,
            sessionDate: rescheduleDateIso,
            reason: rescheduleReason.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Could not reschedule meeting");
      }

      setRescheduleTarget(null);
      await fetchSessions();
      setSuccess(
        "Meeting rescheduled! The previous slot is now open and the student has been notified."
      );
      setTimeout(() => setSuccess(""), 4500);
    } catch (err: any) {
      setRescheduleError(err.message || "Failed to reschedule meeting.");
    } finally {
      setSubmittingReschedule(false);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    const token = localStorage.getItem("goc_token");
    if (!token) return;

    setSubmittingCancel(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`${API_BASE}/api/mentorship/${cancelTarget._id}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: "Cancelled",
          cancelReason: cancelReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to cancel meeting");
      }

      setCancelTarget(null);
      setCancelReason("");
      await fetchSessions();
      setSuccess("Meeting cancelled! The time slot is now free for booking again.");
      setTimeout(() => setSuccess(""), 4500);
    } catch (err: any) {
      setError(err.message || "Could not cancel meeting.");
    } finally {
      setSubmittingCancel(false);
    }
  };

  const pendingCount = sessions.filter((s) => s.status === "Pending").length;
  const acceptedCount = sessions.filter((s) => s.status === "Accepted").length;
  const cancelledCount = sessions.filter((s) => s.status === "Cancelled").length;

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
                Accept, reschedule, or cancel 1:1 sessions. Cancelled slots automatically reopen for booking.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchSessions}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#f1e4e9] hover:border-[#f14f98] text-[#2a2026] text-[12px] font-bold transition-colors cursor-pointer self-start sm:self-center"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#f14f98] ${loading ? "animate-spin" : ""}`}
            />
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

        {/* Google Meet Integration Bar */}
        {hasToken && googleMeet.configured && (
          <div
            className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${googleMeet.connected
                ? "bg-emerald-50/70 border-emerald-200"
                : "bg-white border-[#f1e4e9]"
              }`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${googleMeet.connected
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-[#fde8f1] text-[#f14f98]"
                  }`}
              >
                <Video className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[13px] font-black text-[#2a2026]">
                    Google Meet Auto-Links
                  </span>
                  {googleMeet.connected ? (
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">
                      Connected
                    </span>
                  ) : (
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
                      Not Connected
                    </span>
                  )}
                </div>
                <p className="text-[11.5px] font-semibold text-[#6b5e65] mt-0.5">
                  {googleMeet.connected
                    ? `Connected as ${googleMeet.email || "Google Account"}. Accepting a request automatically creates a Google Meet link & calendar invite.`
                    : "Connect your Google account to automatically generate live Google Meet links and sync reschedules/cancellations."}
                </p>
              </div>
            </div>

            {googleMeet.connected ? (
              <button
                type="button"
                disabled={googleActionLoading}
                onClick={handleDisconnectGoogleMeet}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11.5px] font-extrabold transition-colors cursor-pointer shrink-0 self-start sm:self-center disabled:opacity-50"
              >
                {googleActionLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Unlink className="w-3.5 h-3.5" />
                )}
                <span>Disconnect</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={googleActionLoading}
                onClick={handleConnectGoogleMeet}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2a2026] hover:bg-[#1a1317] text-white text-[12px] font-extrabold transition-colors cursor-pointer shrink-0 self-start sm:self-center disabled:opacity-50"
              >
                {googleActionLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
                <span>Connect Google Meet</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(["All", "Pending", "Accepted", "Completed", "Rejected", "Cancelled"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-4 py-1.5 rounded-full text-[12px] font-extrabold border transition-colors cursor-pointer ${filter === tab
                ? "bg-[#f14f98] text-white border-[#f14f98]"
                : "bg-white text-[#8b7e85] border-[#f1e4e9] hover:border-[#fde8f1] hover:text-[#2a2026]"
              }`}
          >
            {tab}
            {tab === "Pending" && pendingCount > 0 ? ` (${pendingCount})` : ""}
            {tab === "Cancelled" && cancelledCount > 0 ? ` (${cancelledCount})` : ""}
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
            {
              paginateList(filteredSessions, currentPage, pageSize).pageItems.map((session) => {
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

                      <div className="flex flex-wrap items-center gap-1.5 self-start shrink-0">
                        {session.rescheduledFrom?.sessionDate && (
                          <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-200">
                            Rescheduled
                          </span>
                        )}
                        <span
                          className={`text-[10.5px] font-black uppercase tracking-wider px-3 py-1 rounded-full border ${session.status === "Accepted"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : session.status === "Completed"
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : session.status === "Pending"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : session.status === "Cancelled"
                                    ? "bg-gray-100 text-gray-600 border-gray-200"
                                    : "bg-rose-50 text-rose-600 border-rose-200"
                            }`}
                        >
                          {session.status}
                        </span>
                      </div>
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

                      {session.rescheduledFrom?.sessionDate && (
                        <div className="text-[11px] font-bold text-indigo-600">
                          Rescheduled from{" "}
                          {formatSessionDate(session.rescheduledFrom.sessionDate)} (
                          {formatTime12h(session.rescheduledFrom.startTime || "")} –{" "}
                          {formatTime12h(session.rescheduledFrom.endTime || "")})
                          {session.rescheduleReason ? ` · "${session.rescheduleReason}"` : ""}
                        </div>
                      )}

                      <div className="text-[13.5px] font-black text-[#2a2026]">
                        Topic: {session.topic}
                      </div>
                      {session.notes && (
                        <p className="text-[12px] font-semibold text-[#6b5e65] flex items-start gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#f14f98]" />
                          <span>{session.notes}</span>
                        </p>
                      )}

                      {session.status === "Cancelled" && (
                        <p className="text-[11.5px] font-bold text-gray-500 pt-1">
                          Cancelled by{" "}
                          {session.cancelledBy === "mentor"
                            ? "you (Mentor)"
                            : session.cancelledBy === "student"
                              ? "Student"
                              : "User"}
                          {session.cancelReason ? ` · Reason: "${session.cancelReason}"` : ""} — Slot is free for booking again.
                        </p>
                      )}

                      {typeof session.rating === "number" && session.rating >= 1 && (
                        <div className="pt-2 border-t border-[#f1e4e9] flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 text-[11.5px] font-extrabold text-amber-600">
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star
                                  key={n}
                                  className={`w-3.5 h-3.5 ${(session.rating || 0) >= n
                                      ? "text-amber-400 fill-amber-400"
                                      : "text-gray-200"
                                    }`}
                                />
                              ))}
                            </div>
                            <span>Student rated {session.rating} / 5</span>
                          </div>
                          {session.review && (
                            <p className="text-[12px] font-semibold text-[#6b5e65]">
                              &ldquo;{session.review}&rdquo;
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Area for Pending or Accepted */}
                    {(session.status === "Pending" || session.status === "Accepted") && (
                      <div className="space-y-3 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <label className="block text-[11px] font-extrabold text-[#2a2026]">
                                Meeting Link (Google Meet / Zoom)
                              </label>
                              {googleMeet.configured && (
                                <button
                                  type="button"
                                  disabled={generatingMeetId === session._id || googleActionLoading}
                                  onClick={() => handleGenerateGoogleMeetLink(session._id)}
                                  className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {generatingMeetId === session._id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Sparkles className="w-3 h-3" />
                                  )}
                                  <span>
                                    {googleMeet.connected
                                      ? "Generate Meet Link"
                                      : "Connect & Generate Meet"}
                                  </span>
                                </button>
                              )}
                            </div>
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
                                placeholder={
                                  googleMeet.connected
                                    ? "Auto-generated on Accept or paste a link..."
                                    : "https://meet.google.com/..."
                                }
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

                          <button
                            type="button"
                            disabled={isBusy || availableSlots.length === 0}
                            onClick={() => openRescheduleModal(session)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-indigo-200 text-indigo-600 hover:bg-indigo-50 text-[12px] font-extrabold transition-colors cursor-pointer disabled:opacity-40"
                            title={
                              availableSlots.length === 0
                                ? "Set available slots first to reschedule"
                                : "Reschedule meeting time"
                            }
                          >
                            <CalendarClock className="w-3.5 h-3.5" />
                            <span>Reschedule</span>
                          </button>

                          {session.status === "Pending" ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateStatus(session._id, "Rejected")}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-[12px] font-extrabold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Decline</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setCancelTarget(session);
                                setCancelReason("");
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-[12px] font-extrabold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Cancel Meeting</span>
                            </button>
                          )}

                          {session.status === "Accepted" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateStatus(session._id, "Completed")}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-extrabold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Mark Completed</span>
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
              })
            }
            <PaginationBar
              totalItems={filteredSessions.length}
              currentPage={currentPage}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[6, 10, 20]}
              itemLabel="sessions"
              accent="pink"
              className="rounded-2xl border border-[#f1e4e9] bg-white"
            />
        </div>
      )}

      {/* Reschedule Meeting Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] border border-[#f1e4e9] shadow-2xl w-full max-w-[500px] max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#f1e4e9] bg-[#fff7fa] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-black text-[#2a2026]">
                  Reschedule Meeting
                </h3>
                <p className="text-[11.5px] font-semibold text-[#8b7e85]">
                  With {rescheduleTarget.student?.name} · Old slot will become free again
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="p-1.5 rounded-full text-[#8b7e85] hover:bg-pink-100/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReschedule} className="p-6 space-y-5">
              {rescheduleError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-[12px] font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{rescheduleError}</span>
                </div>
              )}

              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-2">
                  1. Select New Time Slot
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {availableSlots.map((slot, idx) => {
                    const isSelected = rescheduleSlotIdx === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setRescheduleSlotIdx(idx)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${isSelected
                            ? "bg-[#f14f98] text-white border-[#f14f98]"
                            : "bg-[#fff7fa]/70 text-[#2a2026] border-[#f1e4e9] hover:border-[#f14f98]"
                          }`}
                      >
                        <div className="text-[12.5px] font-black">{slot.day}</div>
                        <div
                          className={`text-[11px] font-bold mt-0.5 flex items-center gap-1 ${isSelected ? "text-white/90" : "text-[#cf3478]"
                            }`}
                        >
                          <Clock className="w-3 h-3" />
                          {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {rescheduleDates.length > 0 && (
                <div>
                  <label className="block text-[12px] font-extrabold text-[#2a2026] mb-2">
                    2. Choose New Date ({activeRescheduleSlot?.day})
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {rescheduleDates.map((d) => {
                      const isSelected = rescheduleDateIso === d.iso;
                      return (
                        <button
                          key={d.iso}
                          type="button"
                          onClick={() => setRescheduleDateIso(d.iso)}
                          className={`py-2 px-2.5 rounded-xl border text-[11.5px] font-extrabold transition-colors cursor-pointer ${isSelected
                              ? "bg-[#2a2026] text-white border-[#2a2026]"
                              : "bg-white text-[#2a2026] border-[#f1e4e9] hover:border-[#f14f98]"
                            }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
                  Reason for Rescheduling (optional)
                </label>
                <input
                  type="text"
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="e.g. Schedule conflict, moving to next week"
                  className="w-full text-[12.5px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-xl px-3.5 py-2.5 outline-none focus:border-[#f14f98]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#f9f0f5]">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="px-4 py-2 rounded-full border border-[#f1e4e9] text-[#8b7e85] text-[12px] font-bold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={submittingReschedule || !rescheduleDateIso}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#f14f98] hover:bg-[#cf3478] text-white text-[12px] font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {submittingReschedule ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CalendarClock className="w-3.5 h-3.5" />
                  )}
                  <span>Confirm Reschedule</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Meeting Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] border border-[#f1e4e9] shadow-2xl w-full max-w-[440px]">
            <div className="px-6 py-4 border-b border-[#f1e4e9] bg-rose-50/70 flex items-center justify-between">
              <h3 className="text-[15px] font-black text-rose-700">
                Cancel Meeting?
              </h3>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="p-1.5 rounded-full text-rose-400 hover:bg-rose-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmCancel} className="p-6 space-y-4">
              <p className="text-[12.5px] font-semibold text-[#6b5e65] leading-relaxed">
                Are you sure you want to cancel your session with{" "}
                <strong className="text-[#2a2026]">{cancelTarget.student?.name}</strong>{" "}
                on {formatSessionDate(cancelTarget.sessionDate)}? The slot will
                immediately become free for other students to book.
              </p>
              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
                  Cancellation Reason (optional)
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Unexpected conflict, please rebook next week"
                  className="w-full text-[12.5px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-xl px-3.5 py-2.5 outline-none focus:border-rose-400"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="px-4 py-2 rounded-full border border-[#f1e4e9] text-[#8b7e85] text-[12px] font-bold cursor-pointer"
                >
                  Keep Meeting
                </button>
                <button
                  type="submit"
                  disabled={submittingCancel}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-[12px] font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {submittingCancel ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Ban className="w-3.5 h-3.5" />
                  )}
                  <span>Confirm Cancel</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
