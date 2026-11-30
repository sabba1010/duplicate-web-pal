import { useState, useEffect } from "react";
import {
  Clock,
  CheckCircle2,
  CalendarClock,
  Award,
  Star,
  Calendar,
  ExternalLink,
  ArrowRight,
  Loader2,
  Sparkles,
  User,
  RefreshCw,
  Check,
  AlertCircle,
} from "lucide-react";
import { API_BASE } from "../../lib/api";
import {
  formatTime12h,
  type AvailableSlot,
  type MentorCapacity,
  type CapacityUsage,
} from "./MentorAvailabilityView";
import type { MentorSessionItem } from "./MentorSessionsView";
import type { MentorTabType } from "./MentorSidebar";

export interface MentorOverviewStats {
  pendingRequests: number;
  acceptedMeetings: number;
  upcomingSessions: number;
  completedSessions: number;
  averageRating: number | null;
  totalReviews: number;
}

interface MentorOverviewViewProps {
  mentor: {
    name: string;
    avatar: string;
    jobTitle: string;
    company: string;
    availableSlots: AvailableSlot[];
    mentorCapacity: MentorCapacity;
  };
  hasToken: boolean;
  onNavigate: (tab: MentorTabType) => void;
  onPendingCountChange?: (count: number) => void;
  onCapacityUsageChange?: (usage: CapacityUsage) => void;
}

export function MentorOverviewView({
  mentor,
  hasToken,
  onNavigate,
  onPendingCountChange,
  onCapacityUsageChange,
}: MentorOverviewViewProps) {
  const [sessions, setSessions] = useState<MentorSessionItem[]>([]);
  const [stats, setStats] = useState<MentorOverviewStats>({
    pendingRequests: 0,
    acceptedMeetings: 0,
    upcomingSessions: 0,
    completedSessions: 0,
    averageRating: null,
    totalReviews: 0,
  });
  const [loading, setLoading] = useState(true);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState("");
  const [error, setError] = useState("");

  const fetchOverview = async () => {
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
        throw new Error(data.message || "Failed to load overview data");
      }

      const list: MentorSessionItem[] = data.sessions || [];
      setSessions(list);

      if (data.overviewStats) {
        setStats(data.overviewStats);
        onPendingCountChange?.(data.overviewStats.pendingRequests);
      } else {
        const todayUtc = new Date();
        todayUtc.setUTCHours(0, 0, 0, 0);
        const pendingRequests = list.filter((s) => s.status === "Pending").length;
        const acceptedMeetings = list.filter((s) => s.status === "Accepted").length;
        const upcomingSessions = list.filter(
          (s) => s.status === "Accepted" && new Date(s.sessionDate) >= todayUtc
        ).length;
        const completedSessions = list.filter((s) => s.status === "Completed").length;
        const rated = list.filter(
          (s) => typeof s.rating === "number" && s.rating >= 1 && s.rating <= 5
        );
        const avg =
          rated.length > 0
            ? Number(
                (rated.reduce((sum, s) => sum + (s.rating || 0), 0) / rated.length).toFixed(1)
              )
            : null;
        setStats({
          pendingRequests,
          acceptedMeetings,
          upcomingSessions,
          completedSessions,
          averageRating: avg,
          totalReviews: rated.length,
        });
        onPendingCountChange?.(pendingRequests);
      }

      if (data.capacityUsage) {
        onCapacityUsageChange?.(data.capacityUsage);
      }
    } catch (err: any) {
      setError(err.message || "Could not load dashboard overview.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleMarkCompleted = async (sessionId: string) => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setCompletingId(sessionId);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/mentorship/${sessionId}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: "Completed" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Could not mark session as completed");
      }
      await fetchOverview();
      setBannerSuccess("Session marked as Completed! The student can now rate this session.");
      setTimeout(() => setBannerSuccess(""), 4500);
    } catch (err: any) {
      setError(err.message || "Failed to update session.");
    } finally {
      setCompletingId(null);
    }
  };

  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);

  const upcomingList = sessions
    .filter((s) => s.status === "Accepted" && new Date(s.sessionDate) >= todayUtc)
    .slice(0, 5);

  const pendingList = sessions.filter((s) => s.status === "Pending").slice(0, 4);

  const ratedReviews = sessions
    .filter((s) => typeof s.rating === "number" && s.rating >= 1)
    .sort(
      (a, b) =>
        new Date(b.ratedAt || b.createdAt).getTime() -
        new Date(a.ratedAt || a.createdAt).getTime()
    );

  const formatSessionDate = (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  };

  const summaryCards = [
    {
      label: "Pending Requests",
      value: String(stats.pendingRequests),
      sub: "Awaiting your reply",
      icon: Clock,
      bg: "bg-amber-50/70",
      border: "border-amber-200/80",
      iconBg: "bg-amber-100 text-amber-600",
      valueColor: "text-amber-700",
      onClick: () => onNavigate("Requests"),
    },
    {
      label: "Accepted Meetings",
      value: String(stats.acceptedMeetings),
      sub: "Confirmed sessions",
      icon: CheckCircle2,
      bg: "bg-emerald-50/70",
      border: "border-emerald-200/80",
      iconBg: "bg-emerald-100 text-emerald-600",
      valueColor: "text-emerald-700",
      onClick: () => onNavigate("Requests"),
    },
    {
      label: "Upcoming Sessions",
      value: String(stats.upcomingSessions),
      sub: "Scheduled ahead",
      icon: CalendarClock,
      bg: "bg-[#fff7fa]",
      border: "border-[#f14f98]/40",
      iconBg: "bg-[#fde8f1] text-[#f14f98]",
      valueColor: "text-[#cf3478]",
      onClick: () => onNavigate("Requests"),
    },
    {
      label: "Completed Sessions",
      value: String(stats.completedSessions),
      sub: "Finished mentoring",
      icon: Award,
      bg: "bg-indigo-50/70",
      border: "border-indigo-200/80",
      iconBg: "bg-indigo-100 text-indigo-600",
      valueColor: "text-indigo-700",
      onClick: () => onNavigate("Requests"),
    },
    {
      label: "Mentor Ratings",
      value: stats.averageRating !== null ? `${stats.averageRating} / 5` : "—",
      sub:
        stats.totalReviews > 0
          ? `Based on ${stats.totalReviews} ${stats.totalReviews === 1 ? "review" : "reviews"}`
          : "No ratings yet",
      icon: Star,
      bg: "bg-yellow-50/70",
      border: "border-yellow-200/80",
      iconBg: "bg-yellow-100 text-amber-500",
      valueColor: "text-[#2a2026]",
      onClick: undefined,
    },
  ];

  return (
    <div className="space-y-6 pb-8 max-w-[1060px]">
      {!hasToken && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-[12px] font-bold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Sign in with a registered mentor account to view live session metrics and student ratings.
          </span>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-[#fff7fa] via-white to-[#fdf2f7] border border-[#f1e4e9] rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-4 min-w-0">
          {mentor.avatar ? (
            <img
              src={mentor.avatar}
              alt={mentor.name || "Mentor"}
              className="w-16 h-16 rounded-full object-cover border-2 border-[#f14f98]/35 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#f14f98] to-[#cf3478] text-white flex items-center justify-center text-2xl font-black shrink-0 uppercase">
              {(mentor.name || "M")[0]}
            </div>
          )}
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[#f14f98] bg-[#fde8f1] px-2.5 py-0.5 rounded-full">
              <Sparkles className="w-2.5 h-2.5" />
              Mentor Overview
            </span>
            <h1 className="text-[22px] font-black text-[#2a2026] tracking-tight mt-1 truncate">
              Welcome back, {mentor.name || "Mentor"}!
            </h1>
            <p className="text-[12.5px] font-semibold text-[#8b7e85] truncate">
              {mentor.jobTitle || mentor.company
                ? `${mentor.jobTitle}${mentor.jobTitle && mentor.company ? " at " : ""}${mentor.company}`
                : "Here is a summary of your mentoring requests, sessions, and student ratings."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#f1e4e9] hover:border-[#f14f98] text-[#2a2026] text-[12px] font-bold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#f14f98] ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("Availability")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f14f98] hover:bg-[#cf3478] text-white text-[12px] font-extrabold transition-colors cursor-pointer shadow-xs"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>Schedule ({mentor.availableSlots.length})</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-[12.5px] font-bold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {bannerSuccess && (
        <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12.5px] font-bold">
          <Check className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{bannerSuccess}</span>
        </div>
      )}

      {/* 5 Required Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              onClick={card.onClick}
              className={`${card.bg} border ${card.border} rounded-[20px] p-4 flex flex-col justify-between gap-3 transition-all ${
                card.onClick ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-sm" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-[#6b5e65] leading-tight">
                  {card.label}
                </span>
                <div
                  className={`w-8 h-8 rounded-full ${card.iconBg} flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className={`text-[24px] font-black leading-none ${card.valueColor}`}>
                  {loading ? "…" : card.value}
                </div>
                <div className="text-[10.5px] font-bold text-[#8b7e85] mt-1.5">
                  {card.sub}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Actionable Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Upcoming Sessions & Pending Requests */}
        <div className="lg:col-span-7 space-y-5">
          {/* Upcoming Sessions */}
          <div className="bg-white border border-[#f1e4e9] rounded-[22px] overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-[#f1e4e9] bg-[#fff7fa]/60 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#f14f98]" />
                <h2 className="text-[14.5px] font-black text-[#2a2026]">
                  Upcoming Sessions ({stats.upcomingSessions})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("Requests")}
                className="text-[11.5px] font-extrabold text-[#f14f98] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View all</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="p-5">
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-5 h-5 text-[#f14f98] animate-spin" />
                </div>
              ) : upcomingList.length === 0 ? (
                <div className="text-center py-7 space-y-1">
                  <p className="text-[13px] font-extrabold text-[#2a2026]">
                    No upcoming sessions scheduled
                  </p>
                  <p className="text-[11.5px] font-semibold text-[#8b7e85]">
                    Accepted meetings scheduled for today or later will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingList.map((s) => (
                    <div
                      key={s._id}
                      className="p-3.5 rounded-2xl border border-[#f1e4e9] bg-[#fff7fa]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="text-[13.5px] font-black text-[#2a2026] truncate">
                          {s.student?.name || "Student"} · {s.topic}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-bold text-[#cf3478]">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatSessionDate(s.sessionDate)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatTime12h(s.startTime)} – {formatTime12h(s.endTime)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {s.meetingLink && (
                          <a
                            href={s.meetingLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-full bg-white border border-[#f1e4e9] hover:border-[#f14f98] text-[#cf3478] text-[11px] font-extrabold inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Join</span>
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={completingId === s._id}
                          onClick={() => handleMarkCompleted(s._id)}
                          className="px-3 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {completingId === s._id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          <span>Mark Completed</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Pending Requests Quick Preview */}
          <div className="bg-white border border-[#f1e4e9] rounded-[22px] overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-[#f1e4e9] bg-amber-50/40 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <h2 className="text-[14.5px] font-black text-[#2a2026]">
                  Pending Requests ({stats.pendingRequests})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("Requests")}
                className="text-[11.5px] font-extrabold text-[#f14f98] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Manage Requests</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="p-5">
              {pendingList.length === 0 ? (
                <p className="text-[12.5px] font-semibold text-[#8b7e85] text-center py-4">
                  All caught up — no pending requests right now!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {pendingList.map((s) => (
                    <div
                      key={s._id}
                      className="p-3 rounded-2xl border border-amber-200/70 bg-amber-50/30 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-black text-[#2a2026] truncate">
                          {s.student?.name || "Student"} — {s.topic}
                        </div>
                        <div className="text-[11px] font-bold text-[#8b7e85]">
                          {formatSessionDate(s.sessionDate)} · {formatTime12h(s.startTime)} –{" "}
                          {formatTime12h(s.endTime)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate("Requests")}
                        className="px-3.5 py-1.5 rounded-full bg-[#f14f98] hover:bg-[#cf3478] text-white text-[11px] font-extrabold cursor-pointer shrink-0"
                      >
                        Review
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Mentor Ratings & Recent Student Reviews */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#f1e4e9] rounded-[22px] overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-[#f1e4e9] bg-yellow-50/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                <h2 className="text-[14.5px] font-black text-[#2a2026]">
                  Mentor Ratings &amp; Reviews
                </h2>
              </div>
              {stats.averageRating !== null && (
                <span className="text-[12px] font-black text-amber-600 bg-yellow-100/80 px-2.5 py-0.5 rounded-full">
                  ★ {stats.averageRating} ({stats.totalReviews})
                </span>
              )}
            </div>

            <div className="p-5">
              {ratedReviews.length === 0 ? (
                <div className="text-center py-8 space-y-1.5">
                  <Star className="w-7 h-7 text-amber-300 mx-auto" />
                  <p className="text-[13px] font-extrabold text-[#2a2026]">
                    No student ratings yet
                  </p>
                  <p className="text-[11.5px] font-semibold text-[#8b7e85]">
                    Once you complete sessions and students rate them, their stars and feedback will show here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {ratedReviews.map((s) => {
                    const reviewerAvatar =
                      s.student?.avatar ||
                      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                        s.student?.name || "Student"
                      )}`;
                    const ratedDate = s.ratedAt
                      ? new Date(s.ratedAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "";
                    return (
                      <div
                        key={s._id}
                        className="p-3.5 rounded-2xl border border-[#f1e4e9] bg-[#fff7fa]/40 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={reviewerAvatar}
                              alt={s.student?.name || "Student"}
                              className="w-7 h-7 rounded-full object-cover border border-[#fde8f1] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-[12.5px] font-black text-[#2a2026] truncate">
                                {s.student?.name || "Student"}
                              </div>
                              {ratedDate && (
                                <div className="text-[10px] font-semibold text-[#8b7e85]">
                                  {ratedDate}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star
                                key={n}
                                className={`w-3.5 h-3.5 ${
                                  (s.rating || 0) >= n
                                    ? "text-amber-400 fill-amber-400"
                                    : "text-gray-200"
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="text-[11px] font-bold text-[#cf3478]">
                          {s.topic}
                        </div>
                        {s.review && (
                          <p className="text-[12px] font-semibold text-[#6b5e65] leading-relaxed">
                            &ldquo;{s.review}&rdquo;
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Quick Shortcuts Card */}
          <div className="bg-white border border-[#f1e4e9] rounded-[22px] p-5 space-y-3 shadow-xs">
            <h3 className="text-[13.5px] font-black text-[#2a2026]">
              Quick Actions
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate("Profile")}
                className="p-3 rounded-2xl bg-[#fff7fa] border border-[#f1e4e9] hover:border-[#f14f98] text-left transition-colors cursor-pointer"
              >
                <User className="w-4 h-4 text-[#f14f98] mb-1.5" />
                <div className="text-[12px] font-extrabold text-[#2a2026]">
                  Edit Profile
                </div>
                <div className="text-[10.5px] font-semibold text-[#8b7e85]">
                  Bio, role &amp; skills
                </div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("Availability")}
                className="p-3 rounded-2xl bg-[#fff7fa] border border-[#f1e4e9] hover:border-[#f14f98] text-left transition-colors cursor-pointer"
              >
                <CalendarClock className="w-4 h-4 text-[#f14f98] mb-1.5" />
                <div className="text-[12px] font-extrabold text-[#2a2026]">
                  Time Slots
                </div>
                <div className="text-[10.5px] font-semibold text-[#8b7e85]">
                  {mentor.mentorCapacity.acceptingBookings
                    ? "Open for bookings"
                    : "Bookings paused"}
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
