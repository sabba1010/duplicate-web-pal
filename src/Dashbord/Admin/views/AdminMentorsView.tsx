import { useState, useEffect, useMemo } from "react";
import {
  Search,
  GraduationCap,
  ShieldBan,
  ShieldCheck,
  Star,
  CalendarClock,
  Clock,
  Users,
  CheckCircle2,
  Award,
  ArrowLeft,
  Briefcase,
  Building2,
  Linkedin,
  ExternalLink,
  Globe,
  FileText,
  Sparkles,
  Loader2,
  RefreshCw,
  AlertCircle,
  Check,
  Calendar,
  Eye,
  Inbox,
} from "lucide-react";
import { API_BASE } from "../../../lib/api";
import { PaginationBar, paginateList } from "../../../components/ui/PaginationBar";
import {
  DAYS_OF_WEEK,
  formatTime12h,
  type AvailableSlot,
  type DayOfWeek,
  type MentorCapacity,
} from "../../Mentor/MentorAvailabilityView";

interface AdminMentorReview {
  _id: string;
  rating: number;
  review?: string;
  topic?: string;
  ratedAt?: string;
  student?: {
    _id: string;
    name?: string;
    username?: string;
    email?: string;
    avatar?: string;
  };
}

interface AdminMentorSession {
  _id: string;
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
  cancelledBy?: string;
  cancelReason?: string;
  rescheduledFrom?: {
    day?: string;
    startTime?: string;
    endTime?: string;
    sessionDate?: string | null;
  };
  rescheduleReason?: string;
  student?: {
    _id: string;
    name?: string;
    username?: string;
    email?: string;
    avatar?: string;
    school?: string;
  };
}

interface AdminMentorRecord {
  _id: string;
  name: string;
  username: string;
  email: string;
  avatar?: string;
  bio?: string;
  jobTitle?: string;
  company?: string;
  education?: string;
  professionalExperience?: string;
  expertise?: string[];
  linkedinUrl?: string;
  status: "Active" | "Suspended";
  timezone?: string;
  availableSlots: AvailableSlot[];
  mentorCapacity: MentorCapacity;
  createdAt: string;
  overviewStats: {
    totalSessions: number;
    pendingRequests: number;
    acceptedMeetings: number;
    upcomingSessions: number;
    completedSessions: number;
    cancelledSessions: number;
    rejectedSessions: number;
    activeStudentsCount: number;
    averageRating: number | null;
    totalReviews: number;
    breakdown: Record<number, number>;
  };
  sessions: AdminMentorSession[];
  reviews: AdminMentorReview[];
}

export function AdminMentorsView() {
  const [mentors, setMentors] = useState<AdminMentorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [bannerSuccess, setBannerSuccess] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Active" | "Suspended">("all");
  const [selectedMentorId, setSelectedMentorId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<"overview" | "sessions" | "reviews">("overview");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, pageSize]);

  const fetchAdminMentors = async () => {
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("goc_token");
      const res = await fetch(`${API_BASE}/api/users/admin/mentors`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to load mentors");
      }
      setMentors(data.mentors || []);
    } catch (err: any) {
      setError(err.message || "Could not load mentor records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminMentors();
  }, []);

  const handleToggleBan = async (mentor: AdminMentorRecord) => {
    const isCurrentlyBanned = mentor.status === "Suspended";
    const nextStatus = isCurrentlyBanned ? "Active" : "Suspended";

    const confirmMsg = isCurrentlyBanned
      ? `Unban ${mentor.name}? They will be able to log in again and appear in the Student Dashboard.`
      : `Ban ${mentor.name}? They will immediately lose access to Mentor Dashboard and be hidden from Student Dashboard.`;
    if (!window.confirm(confirmMsg)) return;

    setTogglingId(mentor._id);
    setError("");
    setBannerSuccess("");
    try {
      const token = localStorage.getItem("goc_token");
      const res = await fetch(`${API_BASE}/api/users/${mentor._id}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to update mentor status");
      }

      setMentors((prev) =>
        prev.map((m) =>
          m._id === mentor._id ? { ...m, status: nextStatus } : m
        )
      );
      setBannerSuccess(
        nextStatus === "Suspended"
          ? `${mentor.name} has been banned and hidden from students.`
          : `${mentor.name} has been unbanned and restored to Active status.`
      );
      setTimeout(() => setBannerSuccess(""), 4500);
    } catch (err: any) {
      setError(err.message || "Failed to update mentor status.");
    } finally {
      setTogglingId(null);
    }
  };

  const selectedMentor = useMemo(
    () => mentors.find((m) => m._id === selectedMentorId) || null,
    [mentors, selectedMentorId]
  );

  const filteredMentors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mentors.filter((m) => {
      const matchesStatus = statusFilter === "all" || m.status === statusFilter;
      const matchesQuery =
        !q ||
        (m.name || "").toLowerCase().includes(q) ||
        (m.email || "").toLowerCase().includes(q) ||
        (m.username || "").toLowerCase().includes(q) ||
        (m.jobTitle || "").toLowerCase().includes(q) ||
        (m.company || "").toLowerCase().includes(q) ||
        (m.expertise || []).some((e) => e.toLowerCase().includes(q));
      return matchesStatus && matchesQuery;
    });
  }, [mentors, searchQuery, statusFilter]);

  const activeCount = mentors.filter((m) => m.status === "Active").length;
  const bannedCount = mentors.filter((m) => m.status === "Suspended").length;
  const totalSessionsAll = mentors.reduce(
    (sum, m) => sum + (m.overviewStats?.totalSessions || 0),
    0
  );
  const totalReviewsAll = mentors.reduce(
    (sum, m) => sum + (m.overviewStats?.totalReviews || 0),
    0
  );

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

  // ── Full Mentor Detail Inspector ─────────────────────────
  if (selectedMentor) {
    const avatarUrl =
      selectedMentor.avatar ||
      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
        selectedMentor.name
      )}`;
    const isBanned = selectedMentor.status === "Suspended";
    const stats = selectedMentor.overviewStats;
    const cap = selectedMentor.mentorCapacity;
    const normalizedLinkedin = selectedMentor.linkedinUrl
      ? /^https?:\/\//i.test(selectedMentor.linkedinUrl)
        ? selectedMentor.linkedinUrl
        : `https://${selectedMentor.linkedinUrl}`
      : "";

    const slotsByDay: { day: DayOfWeek; items: AvailableSlot[] }[] = [];
    for (const day of DAYS_OF_WEEK) {
      const items = (selectedMentor.availableSlots || []).filter((s) => s.day === day);
      if (items.length > 0) slotsByDay.push({ day, items });
    }

    return (
      <div className="space-y-6 pb-10">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedMentorId(null);
              setDetailTab("overview");
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#e5e7eb] hover:border-[#4f46e5] text-[#111827] text-[12.5px] font-extrabold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Mentors</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchAdminMentors}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#e5e7eb] hover:border-[#4f46e5] text-[#374151] text-[12px] font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              disabled={togglingId === selectedMentor._id}
              onClick={() => handleToggleBan(selectedMentor)}
              className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-[12px] font-extrabold transition-colors cursor-pointer disabled:opacity-50 ${
                isBanned
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-rose-600 hover:bg-rose-700 text-white"
              }`}
            >
              {isBanned ? (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Unban Mentor</span>
                </>
              ) : (
                <>
                  <ShieldBan className="w-4 h-4" />
                  <span>Ban Mentor</span>
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-[12.5px] font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {bannerSuccess && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12.5px] font-bold">
            <Check className="w-4 h-4 shrink-0" />
            <span>{bannerSuccess}</span>
          </div>
        )}

        {/* Mentor Header Banner */}
        <div className="bg-white border border-[#e5e7eb] rounded-[24px] p-6 shadow-xs space-y-5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="flex items-start gap-4 min-w-0">
              <img
                src={avatarUrl}
                alt={selectedMentor.name}
                className="w-20 h-20 rounded-full object-cover border-2 border-indigo-200 shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[22px] font-black text-[#111827] truncate">
                    {selectedMentor.name}
                  </h1>
                  <span
                    className={`text-[10.5px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                      isBanned
                        ? "bg-rose-50 text-rose-600 border-rose-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {isBanned ? "Banned / Suspended" : "Active Mentor"}
                  </span>
                </div>

                {(selectedMentor.jobTitle || selectedMentor.company) && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-extrabold text-[#4f46e5]">
                    {selectedMentor.jobTitle && (
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5" />
                        {selectedMentor.jobTitle}
                      </span>
                    )}
                    {selectedMentor.company && (
                      <span className="inline-flex items-center gap-1 text-[#374151]">
                        <Building2 className="w-3.5 h-3.5 text-[#4f46e5]" />
                        {selectedMentor.company}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-bold text-[#6b7280]">
                  <span>{selectedMentor.email}</span>
                  <span>@{selectedMentor.username}</span>
                  {selectedMentor.timezone && (
                    <span className="inline-flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5 text-[#4f46e5]" />
                      {selectedMentor.timezone}
                    </span>
                  )}
                  <span>
                    Joined {new Date(selectedMentor.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>

            {normalizedLinkedin && (
              <a
                href={normalizedLinkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#e8f3ff] text-[#0a66c2] hover:bg-[#0a66c2] hover:text-white text-[12px] font-extrabold transition-colors shrink-0 self-start"
              >
                <Linkedin className="w-4 h-4" />
                <span>LinkedIn</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          {/* 5 Mentor Dashboard Overview Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-2">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                Pending Requests
              </div>
              <div className="text-[22px] font-black text-amber-800 mt-0.5">
                {stats.pendingRequests}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                Accepted Meetings
              </div>
              <div className="text-[22px] font-black text-emerald-800 mt-0.5">
                {stats.acceptedMeetings}
              </div>
            </div>
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                Upcoming Sessions
              </div>
              <div className="text-[22px] font-black text-indigo-800 mt-0.5">
                {stats.upcomingSessions}
              </div>
            </div>
            <div className="rounded-2xl border border-purple-200 bg-purple-50/60 p-3.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-700">
                Completed Sessions
              </div>
              <div className="text-[22px] font-black text-purple-800 mt-0.5">
                {stats.completedSessions}
              </div>
            </div>
            <div className="rounded-2xl border border-yellow-200 bg-yellow-50/70 p-3.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                Mentor Rating
              </div>
              <div className="text-[22px] font-black text-[#111827] mt-0.5 flex items-center gap-1.5">
                {stats.averageRating !== null ? (
                  <>
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span>{stats.averageRating}</span>
                    <span className="text-[11px] font-bold text-[#6b7280]">
                      ({stats.totalReviews})
                    </span>
                  </>
                ) : (
                  <span className="text-gray-400 text-[18px]">No ratings</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sub-Tabs: Profile & Schedule | All Sessions | Student Reviews */}
        <div className="inline-flex bg-white border border-[#e5e7eb] rounded-full p-1 shadow-2xs">
          {[
            { id: "overview" as const, label: "Profile, Schedule & Capacity" },
            {
              id: "sessions" as const,
              label: `All Sessions (${selectedMentor.sessions.length})`,
            },
            {
              id: "reviews" as const,
              label: `Student Reviews (${selectedMentor.reviews.length})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDetailTab(t.id)}
              className={`px-4 py-1.5 rounded-full text-[12px] font-extrabold transition-colors cursor-pointer ${
                detailTab === t.id
                  ? "bg-[#4f46e5] text-white shadow-xs"
                  : "text-[#6b7280] hover:text-[#111827]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Profile, Weekly Schedule & Capacity */}
        {detailTab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Full Profile Details */}
            <div className="lg:col-span-7 space-y-5">
              <div className="bg-white border border-[#e5e7eb] rounded-[20px] p-5 space-y-2 shadow-xs">
                <h3 className="text-[13.5px] font-black text-[#111827] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#4f46e5]" />
                  <span>Biography</span>
                </h3>
                <p className="text-[13px] font-semibold text-[#4b5563] leading-relaxed whitespace-pre-line">
                  {selectedMentor.bio || "No biography added."}
                </p>
              </div>

              <div className="bg-white border border-[#e5e7eb] rounded-[20px] p-5 space-y-2 shadow-xs">
                <h3 className="text-[13.5px] font-black text-[#111827] flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#4f46e5]" />
                  <span>Professional Experience</span>
                </h3>
                <p className="text-[13px] font-semibold text-[#4b5563] leading-relaxed whitespace-pre-line">
                  {selectedMentor.professionalExperience ||
                    "No professional experience added."}
                </p>
              </div>

              <div className="bg-white border border-[#e5e7eb] rounded-[20px] p-5 space-y-2 shadow-xs">
                <h3 className="text-[13.5px] font-black text-[#111827] flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-[#4f46e5]" />
                  <span>Education</span>
                </h3>
                <p className="text-[13px] font-bold text-[#111827]">
                  {selectedMentor.education || "No education added."}
                </p>
              </div>

              <div className="bg-white border border-[#e5e7eb] rounded-[20px] p-5 space-y-3 shadow-xs">
                <h3 className="text-[13.5px] font-black text-[#111827] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#4f46e5]" />
                  <span>Expertise</span>
                </h3>
                {selectedMentor.expertise && selectedMentor.expertise.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedMentor.expertise.map((skill) => (
                      <span
                        key={skill}
                        className="px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11.5px] font-extrabold"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12.5px] font-semibold text-[#9ca3af]">
                    No expertise tags listed.
                  </p>
                )}
              </div>
            </div>

            {/* Right: Schedule & Capacity Limits */}
            <div className="lg:col-span-5 space-y-5">
              {/* Capacity Settings */}
              <div className="bg-white border border-[#e5e7eb] rounded-[20px] p-5 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13.5px] font-black text-[#111827]">
                    Capacity Settings
                  </h3>
                  <span
                    className={`text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                      cap.acceptingBookings
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-rose-50 text-rose-600 border-rose-200"
                    }`}
                  >
                    {cap.acceptingBookings ? "Accepting Bookings" : "Bookings Paused"}
                  </span>
                </div>
                <div className="divide-y divide-[#f3f4f6] text-[12.5px]">
                  <div className="py-2 flex justify-between">
                    <span className="font-bold text-[#6b7280]">Max Sessions / Day</span>
                    <span className="font-black text-[#111827]">
                      {cap.maxSessionsPerDay > 0 ? `${cap.maxSessionsPerDay} / day` : "Unlimited"}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="font-bold text-[#6b7280]">Max Sessions / Week</span>
                    <span className="font-black text-[#111827]">
                      {cap.maxSessionsPerWeek > 0 ? `${cap.maxSessionsPerWeek} / week` : "Unlimited"}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="font-bold text-[#6b7280]">Max Active Students</span>
                    <span className="font-black text-[#111827]">
                      {cap.maxActiveStudents > 0
                        ? `${stats.activeStudentsCount} / ${cap.maxActiveStudents}`
                        : `${stats.activeStudentsCount} (Unlimited)`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Weekly Schedule */}
              <div className="bg-white border border-[#e5e7eb] rounded-[20px] p-5 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13.5px] font-black text-[#111827] flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-[#4f46e5]" />
                    <span>Weekly Schedule ({selectedMentor.availableSlots.length} slots)</span>
                  </h3>
                  <span className="text-[11px] font-bold text-[#6b7280]">
                    {selectedMentor.timezone || "UTC"}
                  </span>
                </div>

                {slotsByDay.length === 0 ? (
                  <p className="text-[12.5px] font-semibold text-[#9ca3af] py-4 text-center">
                    No available time slots configured yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {slotsByDay.map(({ day, items }) => (
                      <div key={day} className="space-y-1.5">
                        <div className="text-[10.5px] font-black uppercase tracking-wider text-[#6b7280]">
                          {day}
                        </div>
                        <div className="space-y-1.5">
                          {items.map((slot, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#f9fafb] border border-[#e5e7eb] text-[12px]"
                            >
                              <span className="font-extrabold text-[#111827] inline-flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-[#4f46e5]" />
                                {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                              </span>
                              <span className="text-[10.5px] font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                <Users className="w-3 h-3" />
                                {(slot.maxStudents ?? 1) === 1
                                  ? "1:1"
                                  : `${slot.maxStudents} seats`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: All Sessions */}
        {detailTab === "sessions" && (
          <div className="bg-white border border-[#e5e7eb] rounded-[20px] p-5 shadow-xs space-y-4">
            <h3 className="text-[15px] font-black text-[#111827] flex items-center gap-2">
              <Inbox className="w-4 h-4 text-[#4f46e5]" />
              <span>All Mentoring Sessions ({selectedMentor.sessions.length})</span>
            </h3>

            {selectedMentor.sessions.length === 0 ? (
              <p className="text-[13px] font-semibold text-[#9ca3af] text-center py-8">
                This mentor has no booked sessions yet.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedMentor.sessions.map((s) => (
                  <div
                    key={s._id}
                    className="p-4 rounded-2xl border border-[#e5e7eb] bg-[#f9fafb]/70 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[14px] font-black text-[#111827]">
                          {s.student?.name || "Student"}{" "}
                          <span className="text-[11.5px] font-semibold text-[#6b7280]">
                            ({s.student?.email})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11.5px] font-bold text-[#4f46e5] mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatSessionDate(s.sessionDate)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {formatTime12h(s.startTime)} – {formatTime12h(s.endTime)}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`text-[10.5px] font-black uppercase tracking-wider px-3 py-1 rounded-full border ${
                          s.status === "Accepted"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : s.status === "Completed"
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                              : s.status === "Pending"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : s.status === "Cancelled"
                                  ? "bg-gray-100 text-gray-600 border-gray-200"
                                  : "bg-rose-50 text-rose-600 border-rose-200"
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>

                    <div className="text-[12.5px] font-extrabold text-[#111827]">
                      Topic: {s.topic}
                    </div>
                    {s.notes && (
                      <p className="text-[12px] font-semibold text-[#6b7280]">
                        Student note: {s.notes}
                      </p>
                    )}
                    {s.meetingLink && (
                      <a
                        href={s.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-[#4f46e5] hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Meeting Link: {s.meetingLink}
                      </a>
                    )}
                    {s.rescheduledFrom?.sessionDate && (
                      <div className="text-[11px] font-bold text-indigo-600">
                        Rescheduled from {formatSessionDate(s.rescheduledFrom.sessionDate)}
                        {s.rescheduleReason ? ` · "${s.rescheduleReason}"` : ""}
                      </div>
                    )}
                    {s.status === "Cancelled" && (
                      <div className="text-[11px] font-bold text-rose-500">
                        Cancelled by {s.cancelledBy || "user"}
                        {s.cancelReason ? ` · "${s.cancelReason}"` : ""}
                      </div>
                    )}
                    {typeof s.rating === "number" && s.rating >= 1 && (
                      <div className="pt-1.5 border-t border-[#e5e7eb] text-[11.5px] font-bold text-amber-700 flex items-center gap-2">
                        <span className="inline-flex items-center gap-0.5">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {s.rating} / 5
                        </span>
                        {s.review && (
                          <span className="text-[#4b5563]">&ldquo;{s.review}&rdquo;</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Student Reviews */}
        {detailTab === "reviews" && (
          <div className="bg-white border border-[#e5e7eb] rounded-[20px] p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[15px] font-black text-[#111827] flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span>Student Ratings &amp; Reviews ({selectedMentor.reviews.length})</span>
              </h3>
              {stats.averageRating !== null && (
                <div className="inline-flex items-center gap-1.5 bg-yellow-50 border border-yellow-200 px-3.5 py-1 rounded-full">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  <span className="text-[14px] font-black text-[#111827]">
                    {stats.averageRating} / 5
                  </span>
                </div>
              )}
            </div>

            {stats.totalReviews > 0 && (
              <div className="p-4 rounded-2xl bg-[#f9fafb] border border-[#e5e7eb] space-y-1.5 max-w-md">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = stats.breakdown?.[star] || 0;
                  const pct = Math.round((count / stats.totalReviews) * 100);
                  return (
                    <div key={star} className="flex items-center gap-2.5 text-[11.5px] font-bold">
                      <span className="w-10 text-[#111827] inline-flex items-center gap-0.5">
                        {star}
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-gray-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-7 text-right text-[#6b7280]">{count}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {selectedMentor.reviews.length === 0 ? (
              <p className="text-[13px] font-semibold text-[#9ca3af] text-center py-8">
                This mentor has not received any student reviews yet.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedMentor.reviews.map((rev) => {
                  const sAvatar =
                    rev.student?.avatar ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                      rev.student?.name || "Student"
                    )}`;
                  return (
                    <div
                      key={rev._id}
                      className="p-4 rounded-2xl border border-[#e5e7eb] bg-[#f9fafb]/60 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={sAvatar}
                            alt={rev.student?.name || "Student"}
                            className="w-9 h-9 rounded-full object-cover border border-[#e5e7eb] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[13px] font-black text-[#111827] truncate">
                              {rev.student?.name || "Student"}
                            </div>
                            <div className="text-[11px] font-semibold text-[#6b7280] truncate">
                              {rev.student?.email}
                              {rev.ratedAt
                                ? ` · ${new Date(rev.ratedAt).toLocaleDateString()}`
                                : ""}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`w-4 h-4 ${
                                rev.rating >= n
                                  ? "text-amber-400 fill-amber-400"
                                  : "text-gray-200"
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {rev.topic && (
                        <div className="text-[11.5px] font-extrabold text-[#4f46e5]">
                          Session: {rev.topic}
                        </div>
                      )}
                      {rev.review && (
                        <p className="text-[13px] font-semibold text-[#374151] leading-relaxed">
                          &ldquo;{rev.review}&rdquo;
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── Mentors List View ────────────────────────────────────
  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#e5e7eb] pb-5">
        <div>
          <h1 className="text-[24px] font-black text-[#111827] tracking-tight">
            Mentor Management &amp; Oversight
          </h1>
          <p className="text-[13px] text-[#6b7280] font-semibold mt-[2px]">
            Inspect mentor profiles, weekly schedules, capacity limits, session logs, student reviews, and ban or unban accounts.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 bg-white border border-[#e5e7eb] rounded-[24px] py-[9px] px-[15px] w-full md:w-[290px]">
            <input
              type="text"
              placeholder="Search mentors, company, expertise..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 border-none outline-none text-[12.5px] bg-transparent text-[#111827] placeholder-[#6b7280]"
            />
            <Search className="h-[13.5px] w-[13.5px] text-[#4f46e5] shrink-0" />
          </div>
          <button
            type="button"
            onClick={fetchAdminMentors}
            className="p-2.5 rounded-full bg-white border border-[#e5e7eb] hover:border-[#4f46e5] text-[#4f46e5] cursor-pointer"
            title="Refresh mentors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`p-3.5 rounded-[18px] border text-left transition-all cursor-pointer ${
            statusFilter === "all"
              ? "bg-[#4f46e5] text-white border-[#4f46e5] shadow-md shadow-indigo-500/20"
              : "bg-white border-gray-200 text-[#111827] hover:border-gray-300"
          }`}
        >
          <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">
            Total Mentors
          </div>
          <div className="text-[22px] font-black leading-tight mt-0.5">{mentors.length}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("Active")}
          className={`p-3.5 rounded-[18px] border text-left transition-all cursor-pointer ${
            statusFilter === "Active"
              ? "bg-emerald-600 text-white border-emerald-600 shadow-md"
              : "bg-emerald-50/50 border-emerald-200 text-emerald-950 hover:border-emerald-300"
          }`}
        >
          <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">
            Active Mentors
          </div>
          <div className="text-[22px] font-black leading-tight mt-0.5">{activeCount}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("Suspended")}
          className={`p-3.5 rounded-[18px] border text-left transition-all cursor-pointer ${
            statusFilter === "Suspended"
              ? "bg-rose-600 text-white border-rose-600 shadow-md"
              : "bg-rose-50/60 border-rose-200 text-rose-950 hover:border-rose-300"
          }`}
        >
          <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">
            Banned Mentors
          </div>
          <div className="text-[22px] font-black leading-tight mt-0.5">{bannedCount}</div>
        </button>

        <div className="p-3.5 rounded-[18px] border border-gray-200 bg-white">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#6b7280]">
            Total Sessions
          </div>
          <div className="text-[22px] font-black text-[#111827] leading-tight mt-0.5">
            {totalSessionsAll}
          </div>
        </div>

        <div className="p-3.5 rounded-[18px] border border-yellow-200 bg-yellow-50/60">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
            Student Reviews
          </div>
          <div className="text-[22px] font-black text-amber-800 leading-tight mt-0.5">
            {totalReviewsAll}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-[12.5px] font-bold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {bannerSuccess && (
        <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12.5px] font-bold">
          <Check className="w-4 h-4 shrink-0" />
          <span>{bannerSuccess}</span>
        </div>
      )}

      {/* Mentors Table */}
      <div className="bg-white border border-[#e5e7eb] rounded-[20px] overflow-hidden shadow-xs">
        {loading ? (
          <div className="flex justify-center py-14">
            <Loader2 className="w-6 h-6 text-[#4f46e5] animate-spin" />
          </div>
        ) : filteredMentors.length === 0 ? (
          <div className="p-10 text-center text-[#6b7280] font-semibold">
            No mentors found matching your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="border-b border-[#e5e7eb] text-[#6b7280] font-extrabold text-[10px] uppercase tracking-wider bg-[#f9fafb]">
                <tr>
                  <th className="px-5 py-4">Mentor</th>
                  <th className="px-5 py-4">Schedule &amp; Capacity</th>
                  <th className="px-5 py-4">Sessions</th>
                  <th className="px-5 py-4">Rating &amp; Reviews</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f3f4f6]">
                {paginateList(filteredMentors, currentPage, pageSize).pageItems.map((mentor) => {
                  const avatarUrl =
                    mentor.avatar ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                      mentor.name
                    )}`;
                  const isBanned = mentor.status === "Suspended";
                  const stats = mentor.overviewStats;

                  return (
                    <tr
                      key={mentor._id}
                      className="hover:bg-[#f9fafb] transition-colors"
                    >
                      {/* Mentor Info */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={avatarUrl}
                            alt={mentor.name}
                            className="w-10 h-10 rounded-full object-cover border border-[#e5e7eb] shrink-0"
                          />
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMentorId(mentor._id);
                                setDetailTab("overview");
                              }}
                              className="font-extrabold text-[#111827] hover:text-[#4f46e5] text-[13.5px] text-left cursor-pointer"
                            >
                              {mentor.name}
                            </button>
                            <div className="text-[11px] text-[#6b7280] font-semibold">
                              {mentor.jobTitle
                                ? `${mentor.jobTitle}${mentor.company ? ` · ${mentor.company}` : ""}`
                                : mentor.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Schedule & Capacity */}
                      <td className="px-5 py-4">
                        <div className="text-[12px] font-extrabold text-[#111827]">
                          {mentor.availableSlots.length}{" "}
                          {mentor.availableSlots.length === 1 ? "slot" : "slots"}
                          <span className="text-[#6b7280] font-semibold ml-1.5">
                            ({mentor.timezone || "UTC"})
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-[#6b7280] mt-0.5">
                          {mentor.mentorCapacity.acceptingBookings
                            ? "Open"
                            : "Paused"}{" "}
                          · Max{" "}
                          {mentor.mentorCapacity.maxSessionsPerDay || "∞"}/day ·{" "}
                          {mentor.mentorCapacity.maxSessionsPerWeek || "∞"}/wk
                        </div>
                      </td>

                      {/* Sessions */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            {stats.pendingRequests} Pend
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {stats.acceptedMeetings} Acc
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {stats.completedSessions} Done
                          </span>
                        </div>
                      </td>

                      {/* Rating */}
                      <td className="px-5 py-4">
                        {stats.averageRating !== null ? (
                          <div className="inline-flex items-center gap-1 text-[12px] font-black text-amber-700 bg-yellow-50 border border-yellow-200 px-2.5 py-1 rounded-full">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <span>{stats.averageRating}</span>
                            <span className="text-[11px] font-bold text-[#6b7280]">
                              ({stats.totalReviews})
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11.5px] font-semibold text-[#9ca3af]">
                            No ratings
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">
                        {isBanned ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
                            <ShieldBan className="w-3 h-3" /> Banned
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMentorId(mentor._id);
                              setDetailTab("overview");
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-[#4f46e5] border border-indigo-200 text-[11px] font-extrabold cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Details</span>
                          </button>

                          <button
                            type="button"
                            disabled={togglingId === mentor._id}
                            onClick={() => handleToggleBan(mentor)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-[11px] font-extrabold cursor-pointer transition-colors disabled:opacity-50 ${
                              isBanned
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                                : "bg-white border-rose-200 text-rose-600 hover:bg-rose-50"
                            }`}
                          >
                            {isBanned ? (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Unban</span>
                              </>
                            ) : (
                              <>
                                <ShieldBan className="w-3.5 h-3.5" />
                                <span>Ban</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && (
          <PaginationBar
            totalItems={filteredMentors.length}
            currentPage={currentPage}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[8, 10, 20, 50]}
            itemLabel="mentors"
            accent="indigo"
          />
        )}
      </div>
    </div>
  );
}
