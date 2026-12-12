import { useState, useEffect, useMemo } from "react";
import {
  User,
  Calendar,
  Clock,
  Loader2,
  Search,
  X,
  Check,
  AlertCircle,
  ExternalLink,
  CalendarCheck,
  CalendarClock,
  Ban,
  Sparkles,
  MessageSquare,
  Globe,
  GraduationCap,
  Linkedin,
  Star,
} from "lucide-react";
import { API_BASE } from "@/lib/api";
import { PaginationBar, paginateList } from "../../../components/ui/PaginationBar";
import {
  DAYS_OF_WEEK,
  DEFAULT_MENTOR_CAPACITY,
  formatTime12h,
  type AvailableSlot,
  type DayOfWeek,
  type MentorCapacity,
} from "../../Mentor/MentorAvailabilityView";
import type { MentorSessionItem } from "../../Mentor/MentorSessionsView";
import { StudentMentorDetailView } from "./StudentMentorDetailView";

interface MentorCapacityStats {
  todaySessions: number;
  thisWeekSessions: number;
  activeStudentsCount: number;
  activeStudentIds: string[];
  dailyCounts: Record<string, number>;
  weeklyCounts: Record<string, number>;
  slotBookingCounts?: Record<string, { count: number; studentIds: string[] }>;
  upcomingBookedSlots: {
    sessionDate: string;
    day: string;
    startTime: string;
    endTime: string;
  }[];
}

interface MentorItem {
  _id: string;
  name: string;
  username: string;
  avatar?: string;
  role?: string;
  school?: string;
  bio?: string;
  jobTitle?: string;
  company?: string;
  education?: string;
  professionalExperience?: string;
  expertise?: string[];
  linkedinUrl?: string;
  availableSlots?: AvailableSlot[];
  timezone?: string;
  mentorCapacity?: MentorCapacity;
  ratingStats?: { average: number | null; totalReviews: number };
  completedSessionsCount?: number;
  capacityStats?: MentorCapacityStats;
}

function getUtcWeekStartIso(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const utcDay = d.getUTCDay();
  const diffToMon = (utcDay + 6) % 7;
  const mon = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diffToMon)
  );
  return mon.toISOString().split("T")[0];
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

// Returns the next N upcoming dates (ISO YYYY-MM-DD in UTC) matching a given day of week
function getUpcomingDatesForDay(day: DayOfWeek, count = 4): { iso: string; label: string }[] {
  const targetJsDay = DAY_NAME_TO_JS[day];
  const results: { iso: string; label: string }[] = [];
  const now = new Date();
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  let diff = (targetJsDay - base.getUTCDay() + 7) % 7;
  // Include today if it matches, plus next weeks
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

export function StudentCommunityView() {
  const [subTab, setSubTab] = useState<"browse" | "sessions">("browse");
  const [mentors, setMentors] = useState<MentorItem[]>([]);
  const [sessions, setSessions] = useState<MentorSessionItem[]>([]);
  const [loadingMentors, setLoadingMentors] = useState(true);
  const [loadingSessions, setLoadingSessions] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDay, setSelectedDay] = useState<"All" | DayOfWeek>("All");
  const [currentUserId, setCurrentUserId] = useState<string>("");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("goc_user");
      if (stored) {
        const u = JSON.parse(stored);
        setCurrentUserId(String(u?._id || u?.id || ""));
      }
    } catch {
      // ignore
    }
  }, []);

  // Booking Modal State
  const [bookingMentor, setBookingMentor] = useState<MentorItem | null>(null);
  const [profileMentor, setProfileMentor] = useState<MentorItem | null>(null);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);
  const [selectedDateIso, setSelectedDateIso] = useState<string>("");
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bannerSuccess, setBannerSuccess] = useState("");

  // Reschedule modal state
  const [rescheduleSession, setRescheduleSession] = useState<MentorSessionItem | null>(null);
  const [rescheduleSlotIdx, setRescheduleSlotIdx] = useState(0);
  const [rescheduleDateIso, setRescheduleDateIso] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduleError, setRescheduleError] = useState("");
  const [submittingReschedule, setSubmittingReschedule] = useState(false);

  // Cancel modal state
  const [cancelSession, setCancelSession] = useState<MentorSessionItem | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Rate mentor modal state
  const [rateSessionTarget, setRateSessionTarget] = useState<MentorSessionItem | null>(null);
  const [ratingValue, setRatingValue] = useState<number>(5);
  const [reviewText, setReviewText] = useState<string>("");
  const [rateError, setRateError] = useState<string>("");
  const [submittingRate, setSubmittingRate] = useState<boolean>(false);

  // Pagination state
  const [mentorsPage, setMentorsPage] = useState(1);
  const [mentorsPageSize, setMentorsPageSize] = useState(6);
  const [sessionsPage, setSessionsPage] = useState(1);
  const [sessionsPageSize, setSessionsPageSize] = useState(6);

  useEffect(() => {
    setMentorsPage(1);
  }, [searchQuery, selectedDay, mentorsPageSize]);

  const fetchMentors = async () => {
    try {
      setLoadingMentors(true);
      const token = localStorage.getItem("goc_token");
      const res = await fetch(`${API_BASE}/api/users/mentors`, {
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (res.ok) {
        const data = await res.json();
        setMentors(Array.isArray(data) ? data : data.mentors || []);
      }
    } catch (err) {
      console.error("Error fetching mentors:", err);
    } finally {
      setLoadingMentors(false);
    }
  };

  const fetchMySessions = async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) {
      setLoadingSessions(false);
      return;
    }
    try {
      setLoadingSessions(true);
      const res = await fetch(`${API_BASE}/api/mentorship/my-sessions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch (err) {
      console.error("Error fetching student sessions:", err);
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    fetchMentors();
    fetchMySessions();
  }, []);

  const openBookingModal = (mentor: MentorItem, slotIdx = 0) => {
    const safeIdx =
      mentor.availableSlots && mentor.availableSlots[slotIdx] ? slotIdx : 0;
    setBookingMentor(mentor);
    setSelectedSlotIdx(safeIdx);
    setTopic("");
    setNotes("");
    setBookingError("");

    const chosenSlot = mentor.availableSlots?.[safeIdx];
    if (chosenSlot) {
      const dates = getUpcomingDatesForDay(chosenSlot.day, 4);
      setSelectedDateIso(dates[0]?.iso || "");
    } else {
      setSelectedDateIso("");
    }
  };

  const activeSlot = bookingMentor?.availableSlots?.[selectedSlotIdx] || null;

  const upcomingDateOptions = useMemo(() => {
    if (!activeSlot || !bookingMentor) return [];
    const cap = bookingMentor.mentorCapacity || DEFAULT_MENTOR_CAPACITY;
    const stats = bookingMentor.capacityStats;
    const slotMax = activeSlot.maxStudents ?? 1;
    const dates = getUpcomingDatesForDay(activeSlot.day, 4);

    return dates.map((d) => {
      const slotKey = `${d.iso}|${activeSlot.startTime}|${activeSlot.endTime}`;
      const slotInfo = stats?.slotBookingCounts?.[slotKey];
      const slotBookedCount =
        slotInfo?.count ??
        (stats?.upcomingBookedSlots || []).filter(
          (b) =>
            b.sessionDate === d.iso &&
            b.startTime === activeSlot.startTime &&
            b.endTime === activeSlot.endTime
        ).length;

      const userAlreadyBooked = Boolean(
        currentUserId && slotInfo?.studentIds?.includes(currentUserId)
      );
      const slotFull = slotBookedCount >= slotMax;
      const slotAlreadyOpen = slotBookedCount > 0;

      const dayCount = stats?.dailyCounts?.[d.iso] || 0;
      const dayFull =
        !slotAlreadyOpen &&
        cap.maxSessionsPerDay > 0 &&
        dayCount >= cap.maxSessionsPerDay;
      const weekKey = getUtcWeekStartIso(d.iso);
      const weekCount = stats?.weeklyCounts?.[weekKey] || 0;
      const weekFull =
        !slotAlreadyOpen &&
        cap.maxSessionsPerWeek > 0 &&
        weekCount >= cap.maxSessionsPerWeek;

      let disabledReason = "";
      if (userAlreadyBooked) disabledReason = "You Booked";
      else if (slotFull) disabledReason = slotMax > 1 ? "Slot Full" : "Booked";
      else if (dayFull) disabledReason = "Day Full";
      else if (weekFull) disabledReason = "Week Full";

      const seatsLeft = Math.max(0, slotMax - slotBookedCount);

      return {
        ...d,
        disabled: Boolean(disabledReason),
        disabledReason,
        seatsLeft,
        slotMax,
      };
    });
  }, [activeSlot, bookingMentor, currentUserId]);

  useEffect(() => {
    const currentIsValid = upcomingDateOptions.some(
      (d) => d.iso === selectedDateIso && !d.disabled
    );
    if (!currentIsValid) {
      const firstOpen = upcomingDateOptions.find((d) => !d.disabled);
      setSelectedDateIso(firstOpen?.iso || "");
    }
  }, [upcomingDateOptions, selectedDateIso]);

  const handleBookSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingMentor || !activeSlot) return;

    setBookingError("");
    if (!topic.trim()) {
      setBookingError("Please enter what you would like to discuss.");
      return;
    }
    if (!selectedDateIso) {
      setBookingError("Please choose a date for your session.");
      return;
    }

    const token = localStorage.getItem("goc_token");
    if (!token) {
      setBookingError("Please sign in with a registered student account to book a session.");
      return;
    }

    setSubmittingBooking(true);
    try {
      const res = await fetch(`${API_BASE}/api/mentorship/book`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mentorId: bookingMentor._id,
          day: activeSlot.day,
          startTime: activeSlot.startTime,
          endTime: activeSlot.endTime,
          sessionDate: selectedDateIso,
          topic: topic.trim(),
          notes: notes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Could not book session");
      }

      if (data.session) {
        setSessions((prev) => [data.session, ...prev]);
      } else {
        await fetchMySessions();
      }
      // Refresh mentors list so live capacity counters update immediately
      fetchMentors();

      setBookingMentor(null);
      setProfileMentor(null);
      setSubTab("sessions");
      setBannerSuccess(
        `Session request sent to ${bookingMentor.name}! You'll be notified once they accept.`
      );
      window.dispatchEvent(new Event("goc_user_updated"));
      setTimeout(() => setBannerSuccess(""), 5000);
    } catch (err: any) {
      setBookingError(err.message || "Failed to book session.");
    } finally {
      setSubmittingBooking(false);
    }
  };

  // Reschedule helpers for Student
  const rescheduleMentorObj = useMemo(() => {
    if (!rescheduleSession) return null;
    return (
      mentors.find((m) => m._id === rescheduleSession.mentor?._id) || null
    );
  }, [rescheduleSession, mentors]);

  const activeRescheduleSlot =
    rescheduleMentorObj?.availableSlots?.[rescheduleSlotIdx] || null;

  const rescheduleDateOptions = useMemo(() => {
    if (!activeRescheduleSlot || !rescheduleMentorObj || !rescheduleSession) {
      return [];
    }
    const cap = rescheduleMentorObj.mentorCapacity || DEFAULT_MENTOR_CAPACITY;
    const stats = rescheduleMentorObj.capacityStats;
    const slotMax = activeRescheduleSlot.maxStudents ?? 1;
    const currentDateIso = new Date(rescheduleSession.sessionDate)
      .toISOString()
      .split("T")[0];
    const dates = getUpcomingDatesForDay(activeRescheduleSlot.day, 4);

    return dates.map((d) => {
      const isCurrentExactSlot =
        d.iso === currentDateIso &&
        activeRescheduleSlot.startTime === rescheduleSession.startTime &&
        activeRescheduleSlot.endTime === rescheduleSession.endTime;

      const slotKey = `${d.iso}|${activeRescheduleSlot.startTime}|${activeRescheduleSlot.endTime}`;
      const slotInfo = stats?.slotBookingCounts?.[slotKey];
      const slotBookedCount = slotInfo?.count ?? 0;
      const userAlreadyBooked = Boolean(
        currentUserId &&
        !isCurrentExactSlot &&
        slotInfo?.studentIds?.includes(currentUserId)
      );
      const slotFull = !isCurrentExactSlot && slotBookedCount >= slotMax;
      const slotAlreadyOpen = slotBookedCount > 0;

      const dayCount = stats?.dailyCounts?.[d.iso] || 0;
      const dayFull =
        !slotAlreadyOpen &&
        d.iso !== currentDateIso &&
        cap.maxSessionsPerDay > 0 &&
        dayCount >= cap.maxSessionsPerDay;

      const weekKey = getUtcWeekStartIso(d.iso);
      const weekCount = stats?.weeklyCounts?.[weekKey] || 0;
      const currentWeekKey = getUtcWeekStartIso(currentDateIso);
      const weekFull =
        !slotAlreadyOpen &&
        weekKey !== currentWeekKey &&
        cap.maxSessionsPerWeek > 0 &&
        weekCount >= cap.maxSessionsPerWeek;

      let disabledReason = "";
      if (isCurrentExactSlot) disabledReason = "Current";
      else if (userAlreadyBooked) disabledReason = "Booked";
      else if (slotFull) disabledReason = slotMax > 1 ? "Slot Full" : "Booked";
      else if (dayFull) disabledReason = "Day Full";
      else if (weekFull) disabledReason = "Week Full";

      const seatsLeft = Math.max(0, slotMax - slotBookedCount);

      return {
        ...d,
        disabled: Boolean(disabledReason),
        disabledReason,
        seatsLeft,
        slotMax,
      };
    });
  }, [activeRescheduleSlot, rescheduleMentorObj, rescheduleSession, currentUserId]);

  useEffect(() => {
    const valid = rescheduleDateOptions.some(
      (d) => d.iso === rescheduleDateIso && !d.disabled
    );
    if (!valid) {
      const firstOpen = rescheduleDateOptions.find((d) => !d.disabled);
      setRescheduleDateIso(firstOpen?.iso || "");
    }
  }, [rescheduleDateOptions, rescheduleDateIso]);

  const openRescheduleModal = (session: MentorSessionItem) => {
    setRescheduleSession(session);
    setRescheduleSlotIdx(0);
    setRescheduleDateIso("");
    setRescheduleReason("");
    setRescheduleError("");
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleSession || !activeRescheduleSlot || !rescheduleDateIso) return;
    const token = localStorage.getItem("goc_token");
    if (!token) return;

    setRescheduleError("");
    setSubmittingReschedule(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/mentorship/${rescheduleSession._id}/reschedule`,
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

      setRescheduleSession(null);
      await Promise.all([fetchMySessions(), fetchMentors()]);
      setBannerSuccess(
        "Meeting rescheduled successfully! Your previous slot is now free again."
      );
      window.dispatchEvent(new Event("goc_user_updated"));
      setTimeout(() => setBannerSuccess(""), 5000);
    } catch (err: any) {
      setRescheduleError(err.message || "Failed to reschedule meeting.");
    } finally {
      setSubmittingReschedule(false);
    }
  };

  const handleConfirmCancelSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelSession) return;
    const token = localStorage.getItem("goc_token");
    if (!token) return;

    setSubmittingCancel(true);
    try {
      const res = await fetch(`${API_BASE}/api/mentorship/${cancelSession._id}/status`, {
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
      if (res.ok && data.session) {
        setCancelSession(null);
        setCancelReason("");
        await Promise.all([fetchMySessions(), fetchMentors()]);
        setBannerSuccess(
          "Meeting cancelled! The time slot is now free and available for booking again."
        );
        window.dispatchEvent(new Event("goc_user_updated"));
        setTimeout(() => setBannerSuccess(""), 5000);
      }
    } catch (err) {
      console.error("Failed to cancel session:", err);
    } finally {
      setSubmittingCancel(false);
    }
  };

  const openRateModal = (session: MentorSessionItem) => {
    setRateSessionTarget(session);
    setRatingValue(session.rating || 5);
    setReviewText(session.review || "");
    setRateError("");
  };

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rateSessionTarget) return;
    const token = localStorage.getItem("goc_token");
    if (!token) return;

    setRateError("");
    setSubmittingRate(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/mentorship/${rateSessionTarget._id}/rate`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            rating: ratingValue,
            review: reviewText.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Could not submit rating");
      }

      setRateSessionTarget(null);
      await Promise.all([fetchMySessions(), fetchMentors()]);
      setBannerSuccess("Thank you! Your mentor rating has been submitted.");
      setTimeout(() => setBannerSuccess(""), 4500);
    } catch (err: any) {
      setRateError(err.message || "Failed to submit rating.");
    } finally {
      setSubmittingRate(false);
    }
  };

  const filteredMentors = mentors.filter((m) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (m.name || "").toLowerCase().includes(q) ||
      (m.bio || "").toLowerCase().includes(q) ||
      (m.username || "").toLowerCase().includes(q) ||
      (m.jobTitle || "").toLowerCase().includes(q) ||
      (m.company || "").toLowerCase().includes(q) ||
      (m.education || "").toLowerCase().includes(q) ||
      (m.professionalExperience || "").toLowerCase().includes(q) ||
      (m.expertise || []).some((e) => e.toLowerCase().includes(q));

    const matchesDay =
      selectedDay === "All" ||
      (m.availableSlots || []).some((s) => s.day === selectedDay);

    return matchesQuery && matchesDay;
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
    <div className="space-y-6 pb-8 max-w-[960px] font-sans">
      {profileMentor ? (
        <StudentMentorDetailView
          mentor={profileMentor}
          currentUserId={currentUserId}
          onBack={() => setProfileMentor(null)}
          onBookSlot={(m, slotIdx) => openBookingModal(m, slotIdx)}
        />
      ) : (
        <>
          {/* Page Header & View Switcher */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#f1e4e9] pb-5">
            <div>
              <h1 className="text-[24px] font-black text-[#2a2026] tracking-tight">
                Mentors &amp; 1:1 Sessions
              </h1>
              <p className="text-[13px] text-[#8b7e85] font-semibold mt-[2px]">
                Browse verified mentors, check their available time slots, and book a mentoring session.
              </p>
            </div>

            <div className="inline-flex bg-[#fff7fa] border border-[#f1e4e9] rounded-full p-1 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setSubTab("browse")}
                className={`px-4 py-1.5 rounded-full text-[12px] font-extrabold transition-colors cursor-pointer ${subTab === "browse"
                    ? "bg-[#f14f98] text-white shadow-xs"
                    : "text-[#8b7e85] hover:text-[#2a2026]"
                  }`}
              >
                Browse Mentors ({mentors.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab("sessions")}
                className={`px-4 py-1.5 rounded-full text-[12px] font-extrabold transition-colors cursor-pointer flex items-center gap-1.5 ${subTab === "sessions"
                    ? "bg-[#f14f98] text-white shadow-xs"
                    : "text-[#8b7e85] hover:text-[#2a2026]"
                  }`}
              >
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>My Sessions ({sessions.length})</span>
              </button>
            </div>
          </div>

          {bannerSuccess && (
            <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12.5px] font-bold">
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{bannerSuccess}</span>
            </div>
          )}

          {subTab === "browse" ? (
            <div className="bg-white border border-[#f1e4e9] rounded-[24px] p-[22px] space-y-[18px]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-[17px] font-black text-[#2a2026]">
                  Available Mentors
                </h2>

                {/* Search Input */}
                <div className="flex items-center gap-2 bg-[#fff7fa] border border-[#f1e4e9] rounded-full px-3.5 py-2 w-full sm:w-[270px]">
                  <Search className="w-3.5 h-3.5 text-[#f14f98] shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by name, role, company, expertise..."
                    className="flex-1 bg-transparent text-[12px] font-semibold text-[#2a2026] placeholder:text-[#a79aa1] outline-none"
                  />
                </div>
              </div>

              {/* Day Filter Chips */}
              <div className="flex flex-wrap gap-[7px]">
                <button
                  type="button"
                  onClick={() => setSelectedDay("All")}
                  className={`px-[15px] py-[6px] rounded-full text-[12px] font-extrabold border transition-colors cursor-pointer ${selectedDay === "All"
                      ? "bg-[#f14f98] text-white border-[#f14f98]"
                      : "bg-white text-[#8b7e85] border-[#f1e4e9] hover:border-[#fde8f1] hover:text-[#2a2026]"
                    }`}
                >
                  All Days
                </button>
                {DAYS_OF_WEEK.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`px-[14px] py-[6px] rounded-full text-[12px] font-extrabold border transition-colors cursor-pointer ${selectedDay === day
                        ? "bg-[#f14f98] text-white border-[#f14f98]"
                        : "bg-white text-[#8b7e85] border-[#f1e4e9] hover:border-[#fde8f1] hover:text-[#2a2026]"
                      }`}
                  >
                    {day.slice(0, 3)}
                  </button>
                ))}
              </div>

              {/* Mentors Grid */}
              {loadingMentors ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-6 h-6 text-[#f14f98] animate-spin" />
                </div>
              ) : filteredMentors.length === 0 ? (
                <div className="text-center py-12 bg-[#fff7fa]/50 rounded-[20px] border border-dashed border-[#fde8f1] p-6 space-y-2">
                  <User className="w-8 h-8 text-[#f14f98] mx-auto stroke-[1.5]" />
                  <h3 className="text-sm font-black text-[#2a2026]">No mentors match your filter</h3>
                  <p className="text-xs text-[#8b7e85] max-w-sm mx-auto font-medium">
                    {selectedDay !== "All"
                      ? `No mentors have set free time slots on ${selectedDay} yet. Try "All Days".`
                      : "Registered mentors will appear here once they join GOC."}
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[16px] pt-[6px]">
                      {
                        paginateList(filteredMentors, mentorsPage, mentorsPageSize).pageItems.map((mentor) => {
                          const avatarUrl =
                            mentor.avatar ||
                            `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                              mentor.name
                            )}`;
                          const slots = mentor.availableSlots || [];
                          const cap = mentor.mentorCapacity || DEFAULT_MENTOR_CAPACITY;
                          const stats = mentor.capacityStats;
                          const activeStudents = stats?.activeStudentsCount ?? 0;
                          const alreadyGuided = Boolean(
                            currentUserId &&
                            (stats?.activeStudentIds || []).includes(currentUserId)
                          );
                          const isAtStudentLimit =
                            cap.maxActiveStudents > 0 &&
                            activeStudents >= cap.maxActiveStudents &&
                            !alreadyGuided;
                          const isPaused = cap.acceptingBookings === false;
                          const canBook = slots.length > 0 && !isPaused && !isAtStudentLimit;

                          return (
                            <div
                              key={mentor._id}
                              className="border border-[#f1e4e9] rounded-[20px] bg-white p-[20px] flex flex-col hover:shadow-[0_6px_20px_rgba(207,52,120,0.06)] hover:-translate-y-[2px] transition-all"
                            >
                              <div className="flex gap-[14px] items-start mb-[12px]">
                                <img
                                  src={avatarUrl}
                                  alt={mentor.name}
                                  onClick={() => setProfileMentor(mentor)}
                                  className="w-[54px] h-[54px] rounded-full object-cover shrink-0 border-2 border-[#fde8f1] cursor-pointer hover:border-[#f14f98] transition-colors"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setProfileMentor(mentor)}
                                      className="text-[15px] font-black text-[#2a2026] hover:text-[#cf3478] truncate text-left cursor-pointer transition-colors"
                                    >
                                      {mentor.name}
                                    </button>
                                    {mentor.linkedinUrl && (
                                      <a
                                        href={
                                          /^https?:\/\//i.test(mentor.linkedinUrl)
                                            ? mentor.linkedinUrl
                                            : `https://${mentor.linkedinUrl}`
                                        }
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title="View LinkedIn Profile"
                                        className="w-7 h-7 rounded-full bg-[#e8f3ff] text-[#0a66c2] hover:bg-[#0a66c2] hover:text-white flex items-center justify-center transition-colors shrink-0"
                                      >
                                        <Linkedin className="w-3.5 h-3.5" />
                                      </a>
                                    )}
                                  </div>
                                  {(mentor.jobTitle || mentor.company) && (
                                    <div className="text-[11.5px] font-extrabold text-[#cf3478] truncate mt-0.5">
                                      {mentor.jobTitle}
                                      {mentor.jobTitle && mentor.company ? " · " : ""}
                                      {mentor.company}
                                    </div>
                                  )}
                                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                    <span className="inline-flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider text-[#f14f98] bg-[#fff7fa] border border-[#fde8f1] px-2 py-0.5 rounded-full">
                                      <Sparkles className="w-2.5 h-2.5" />
                                      MENTOR
                                    </span>
                                    {mentor.ratingStats?.average !== null &&
                                      mentor.ratingStats?.average !== undefined && (
                                        <span className="inline-flex items-center gap-0.5 text-[9.5px] font-extrabold text-amber-600 bg-yellow-50 border border-yellow-200 px-2 py-0.5 rounded-full">
                                          <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                                          {mentor.ratingStats.average} ({mentor.ratingStats.totalReviews})
                                        </span>
                                      )}
                                    {isPaused ? (
                                      <span className="text-[9.5px] font-extrabold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                                        Paused
                                      </span>
                                    ) : isAtStudentLimit ? (
                                      <span className="text-[9.5px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                        Full
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                              </div>

                              {mentor.education && (
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#6b5e65] mb-2 truncate">
                                  <GraduationCap className="w-3.5 h-3.5 text-[#f14f98] shrink-0" />
                                  <span className="truncate">{mentor.education}</span>
                                </div>
                              )}

                              <div className="text-[12px] font-semibold text-[#6b5e65] leading-[1.6] mb-[12px] flex-1 line-clamp-3">
                                {mentor.bio ||
                                  "Verified GOC Mentor available to guide students on academics, scholarships, and career growth."}
                              </div>

                              {mentor.expertise && mentor.expertise.length > 0 && (
                                <div className="flex flex-wrap gap-[5px] mb-[12px]">
                                  {mentor.expertise.slice(0, 4).map((skill) => (
                                    <span
                                      key={skill}
                                      className="bg-[#fde8f1]/70 text-[#cf3478] text-[9.5px] font-extrabold px-[8px] py-[2.5px] rounded-full"
                                    >
                                      {skill}
                                    </span>
                                  ))}
                                  {mentor.expertise.length > 4 && (
                                    <span className="text-[9.5px] font-bold text-[#8b7e85] px-1 py-0.5">
                                      +{mentor.expertise.length - 4}
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Available Time Slots */}
                              <div className="mb-[12px] pt-[10px] border-t border-[#f9f0f5] space-y-1.5">
                                <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider">
                                  <span className="flex items-center gap-1 text-[#cf3478]">
                                    <Clock className="w-3 h-3" /> Available Slots
                                  </span>
                                  {mentor.timezone && (
                                    <span className="text-[#8b7e85] normal-case font-semibold">
                                      {mentor.timezone}
                                    </span>
                                  )}
                                </div>

                                {slots.length === 0 ? (
                                  <p className="text-[11px] font-semibold text-[#a79aa1]">
                                    Schedule not set yet
                                  </p>
                                ) : (
                                  <div className="flex flex-wrap gap-[5px]">
                                    {slots.slice(0, 4).map((slot, idx) => (
                                      <span
                                        key={idx}
                                        className="bg-[#fff7fa] text-[#cf3478] text-[9.5px] font-bold px-[8px] py-[3px] rounded-full border border-[#fde8f1]"
                                      >
                                        {slot.day.slice(0, 3)} {formatTime12h(slot.startTime)}–
                                        {formatTime12h(slot.endTime)}
                                        {(slot.maxStudents ?? 1) > 1
                                          ? ` · ${slot.maxStudents} seats`
                                          : ""}
                                      </span>
                                    ))}
                                    {slots.length > 4 && (
                                      <span className="text-[9.5px] font-bold text-[#8b7e85] px-1.5 py-0.5">
                                        +{slots.length - 4} more
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Capacity Summary Pills */}
                              <div className="mb-[14px] flex flex-wrap gap-1.5 text-[9.5px] font-bold text-[#8b7e85]">
                                <span className="bg-gray-50 border border-[#f1e4e9] px-2 py-0.5 rounded-full">
                                  {cap.maxSessionsPerDay > 0
                                    ? `Max ${cap.maxSessionsPerDay}/day`
                                    : "Unlimited/day"}
                                </span>
                                <span className="bg-gray-50 border border-[#f1e4e9] px-2 py-0.5 rounded-full">
                                  {cap.maxSessionsPerWeek > 0
                                    ? `${stats?.thisWeekSessions ?? 0}/${cap.maxSessionsPerWeek} this wk`
                                    : "Unlimited/wk"}
                                </span>
                                <span className="bg-gray-50 border border-[#f1e4e9] px-2 py-0.5 rounded-full">
                                  {cap.maxActiveStudents > 0
                                    ? `${activeStudents}/${cap.maxActiveStudents} students`
                                    : `${activeStudents} students`}
                                </span>
                              </div>

                              {/* Card Footer Buttons */}
                              <div className="mt-auto flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setProfileMentor(mentor)}
                                  className="px-3.5 py-[10px] rounded-full text-[11.5px] font-extrabold border border-[#f1e4e9] text-[#2a2026] hover:border-[#f14f98] hover:text-[#cf3478] transition-colors cursor-pointer shrink-0"
                                >
                                  View Profile
                                </button>
                                <button
                                  type="button"
                                  disabled={!canBook}
                                  onClick={() => openBookingModal(mentor)}
                                  className={`flex-1 py-[10px] rounded-full text-[12px] font-extrabold transition-colors flex items-center justify-center gap-1.5 ${canBook
                                      ? "bg-[#f14f98] text-white hover:bg-[#cf3478] cursor-pointer shadow-xs"
                                      : "bg-gray-100 text-gray-400 cursor-not-allowed"
                                    }`}
                                >
                                  <Calendar className="w-[14px] h-[14px]" />
                                  <span>
                                    {isPaused
                                      ? "Paused"
                                      : isAtStudentLimit
                                        ? "Capacity Full"
                                        : slots.length > 0
                                          ? "Book Session"
                                          : "No Slots"}
                                  </span>
                                </button>
                              </div>
                            </div>
                          );
                        })
                      }
            </div>
                  <PaginationBar
                    totalItems={filteredMentors.length}
                    currentPage={mentorsPage}
                    pageSize={mentorsPageSize}
                    onPageChange={setMentorsPage}
                    onPageSizeChange={setMentorsPageSize}
                    pageSizeOptions={[6, 12, 24]}
                    itemLabel="mentors"
                    accent="pink"
                    className="mt-4 rounded-2xl border border-[#f1e4e9] bg-white"
                  />
                </>
              )}
            </div>
          ) : (
            /* My Booked Sessions View */
            <div className="bg-white border border-[#f1e4e9] rounded-[24px] p-[22px] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-black text-[#2a2026]">
                  My Mentoring Sessions
                </h2>
                <button
                  type="button"
                  onClick={() => setSubTab("browse")}
                  className="text-[12px] font-extrabold text-[#f14f98] hover:underline cursor-pointer"
                >
                  + Book another session
                </button>
              </div>

              {loadingSessions ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-6 h-6 text-[#f14f98] animate-spin" />
                </div>
              ) : sessions.length === 0 ? (
                <div className="text-center py-12 bg-[#fff7fa]/50 rounded-[20px] border border-dashed border-[#fde8f1] p-6 space-y-2">
                  <CalendarCheck className="w-8 h-8 text-[#f14f98] mx-auto stroke-[1.5]" />
                  <h3 className="text-sm font-black text-[#2a2026]">No sessions booked yet</h3>
                  <p className="text-xs text-[#8b7e85] max-w-sm mx-auto font-medium">
                    Browse mentors, pick one of their available time slots, and book your first 1:1 session!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                    {
                      paginateList(sessions, sessionsPage, sessionsPageSize).pageItems.map((session) => {
                        const mentorAvatar =
                          session.mentor?.avatar ||
                          `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                            session.mentor?.name || "Mentor"
                          )}`;

                        return (
                          <div
                            key={session._id}
                            className="border border-[#f1e4e9] rounded-[20px] p-4 sm:p-5 bg-white space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={mentorAvatar}
                                  alt={session.mentor?.name || "Mentor"}
                                  onClick={() => {
                                    const full = mentors.find(
                                      (m) => m._id === session.mentor?._id
                                    );
                                    if (full) {
                                      setProfileMentor(full);
                                    } else if (session.mentor?._id) {
                                      setProfileMentor({
                                        _id: session.mentor._id,
                                        name: session.mentor.name,
                                        username: session.mentor.username,
                                        avatar: session.mentor.avatar,
                                        bio: session.mentor.bio,
                                        timezone: session.mentor.timezone,
                                      });
                                    }
                                  }}
                                  className="w-11 h-11 rounded-full object-cover border border-[#fde8f1] shrink-0 cursor-pointer hover:border-[#f14f98] transition-colors"
                                />
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const full = mentors.find(
                                        (m) => m._id === session.mentor?._id
                                      );
                                      if (full) {
                                        setProfileMentor(full);
                                      } else if (session.mentor?._id) {
                                        setProfileMentor({
                                          _id: session.mentor._id,
                                          name: session.mentor.name,
                                          username: session.mentor.username,
                                          avatar: session.mentor.avatar,
                                          bio: session.mentor.bio,
                                          timezone: session.mentor.timezone,
                                        });
                                      }
                                    }}
                                    className="text-[14.5px] font-black text-[#2a2026] hover:text-[#cf3478] truncate block text-left cursor-pointer transition-colors"
                                  >
                                    {session.mentor?.name || "Mentor"}
                                  </button>
                                  <div className="flex flex-wrap items-center gap-2.5 text-[11.5px] font-bold text-[#cf3478] mt-0.5">
                                    <span className="inline-flex items-center gap-1">
                                      <Calendar className="w-3.5 h-3.5" />
                                      {formatSessionDate(session.sessionDate)}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="w-3.5 h-3.5" />
                                      {formatTime12h(session.startTime)} – {formatTime12h(session.endTime)}
                                    </span>
                                    {session.mentor?.timezone && (
                                      <span className="text-[#8b7e85] font-semibold">
                                        ({session.mentor.timezone})
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center shrink-0">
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

                            <div className="bg-[#fff7fa]/70 border border-[#f1e4e9] rounded-xl p-3.5 space-y-1.5">
                              <div className="text-[13px] font-extrabold text-[#2a2026]">
                                Topic: {session.topic}
                              </div>
                              {session.rescheduledFrom?.sessionDate && (
                                <p className="text-[11px] font-bold text-indigo-600">
                                  Rescheduled from{" "}
                                  {formatSessionDate(session.rescheduledFrom.sessionDate)} (
                                  {formatTime12h(session.rescheduledFrom.startTime || "")} –{" "}
                                  {formatTime12h(session.rescheduledFrom.endTime || "")})
                                  {session.rescheduleReason ? ` · "${session.rescheduleReason}"` : ""}
                                </p>
                              )}
                              {session.notes && (
                                <p className="text-[12px] font-semibold text-[#6b5e65]">
                                  Your note: {session.notes}
                                </p>
                              )}
                              {session.mentorNote && (
                                <p className="text-[12px] font-bold text-[#cf3478] flex items-start gap-1.5 pt-1">
                                  <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  <span>Mentor reply: {session.mentorNote}</span>
                                </p>
                              )}
                              {session.status === "Cancelled" && (
                                <p className="text-[11.5px] font-bold text-gray-500 pt-1">
                                  Cancelled by{" "}
                                  {session.cancelledBy === "mentor"
                                    ? "Mentor"
                                    : session.cancelledBy === "student"
                                      ? "you"
                                      : "User"}
                                  {session.cancelReason ? ` · "${session.cancelReason}"` : ""} — Slot is free for booking again.
                                </p>
                              )}
                              {typeof session.rating === "number" && session.rating >= 1 && (
                                <div className="pt-2 border-t border-[#f1e4e9] flex flex-col gap-1">
                                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-600">
                                    <div className="flex items-center gap-0.5">
                                      {[1, 2, 3, 4, 5].map((n) => (
                                        <Star
                                          key={n}
                                          className={`w-3 h-3 ${(session.rating || 0) >= n
                                              ? "text-amber-400 fill-amber-400"
                                              : "text-gray-200"
                                            }`}
                                        />
                                      ))}
                                    </div>
                                    <span>Your rating: {session.rating}/5</span>
                                  </div>
                                  {session.review && (
                                    <p className="text-[11.5px] font-semibold text-[#6b5e65]">
                                      &ldquo;{session.review}&rdquo;
                                    </p>
                                  )}
                                </div>
                              )}
                              {session.status === "Completed" && !session.rating && (
                                <div className="pt-2 border-t border-amber-200/70 flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-bold text-amber-700">
                                  <span>
                                    Session completed! Share your rating &amp; review to help other students.
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-2">
                              {session.status === "Accepted" && session.meetingLink && (
                                <a
                                  href={session.meetingLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mr-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-extrabold transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>Join Meeting</span>
                                </a>
                              )}

                              {(session.status === "Completed" || session.status === "Accepted") && (
                                <button
                                  type="button"
                                  onClick={() => openRateModal(session)}
                                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[11.5px] font-extrabold transition-colors cursor-pointer ${session.status === "Completed" && !session.rating
                                      ? "bg-amber-400 hover:bg-amber-500 text-[#2a2026] shadow-xs"
                                      : "border border-amber-200 bg-yellow-50/70 text-amber-700 hover:bg-amber-100"
                                    }`}
                                >
                                  <Star className="w-3.5 h-3.5 fill-current" />
                                  <span>
                                    {session.rating ? "Update Review" : "Leave Rating & Review"}
                                  </span>
                                </button>
                              )}

                              {(session.status === "Pending" || session.status === "Accepted") && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openRescheduleModal(session)}
                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-indigo-200 text-indigo-600 hover:bg-indigo-50 text-[11.5px] font-extrabold transition-colors cursor-pointer"
                                  >
                                    <CalendarClock className="w-3.5 h-3.5" />
                                    <span>Reschedule</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCancelSession(session);
                                      setCancelReason("");
                                    }}
                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-rose-200 text-rose-500 hover:bg-rose-50 text-[11.5px] font-extrabold transition-colors cursor-pointer"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>Cancel Meeting</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })
                    }
                    <PaginationBar
                      totalItems={sessions.length}
                      currentPage={sessionsPage}
                      pageSize={sessionsPageSize}
                      onPageChange={setSessionsPage}
                      onPageSizeChange={(size) => {
                        setSessionsPageSize(size);
                        setSessionsPage(1);
                      }}
                      pageSizeOptions={[6, 10, 20]}
                      itemLabel="sessions"
                      accent="pink"
                      className="rounded-2xl border border-[#f1e4e9] bg-white"
                    />
            </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Book 1:1 Session Modal */}
      {bookingMentor && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] border border-[#f1e4e9] shadow-2xl w-full max-w-[520px] max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#f1e4e9] bg-[#fff7fa] flex items-center justify-between gap-3 sticky top-0">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={
                    bookingMentor.avatar ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                      bookingMentor.name
                    )}`
                  }
                  alt={bookingMentor.name}
                  className="w-10 h-10 rounded-full object-cover border border-[#fde8f1]"
                />
                <div className="min-w-0">
                  <h3 className="text-[15px] font-black text-[#2a2026] truncate">
                    Book Session with {bookingMentor.name}
                  </h3>
                  {bookingMentor.timezone && (
                    <p className="text-[11px] font-bold text-[#8b7e85] flex items-center gap-1">
                      <Globe className="w-3 h-3 text-[#f14f98]" />
                      Timezone: {bookingMentor.timezone}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBookingMentor(null)}
                className="p-1.5 rounded-full text-[#8b7e85] hover:bg-pink-100/60 hover:text-[#2a2026] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBookSession} className="p-6 space-y-5">
              {bookingError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-[12px] font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{bookingError}</span>
                </div>
              )}

              {/* Step 1: Select Available Time Slot */}
              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-2">
                  1. Choose an Available Time Slot
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(bookingMentor.availableSlots || []).map((slot, idx) => {
                    const isSelected = selectedSlotIdx === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedSlotIdx(idx)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${isSelected
                            ? "bg-[#f14f98] text-white border-[#f14f98] shadow-sm"
                            : "bg-[#fff7fa]/70 text-[#2a2026] border-[#f1e4e9] hover:border-[#f14f98]"
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12.5px] font-black">{slot.day}</span>
                          <span
                            className={`text-[9.5px] font-extrabold px-2 py-0.5 rounded-full ${isSelected
                                ? "bg-white/20 text-white"
                                : "bg-white border border-[#fde8f1] text-[#8b7e85]"
                              }`}
                          >
                            {(slot.maxStudents ?? 1) === 1
                              ? "1:1"
                              : `Max ${slot.maxStudents} students`}
                          </span>
                        </div>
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

              {/* Step 2: Pick Upcoming Date (respecting daily/weekly/slot capacity) */}
              {upcomingDateOptions.length > 0 && (
                <div>
                  <label className="block text-[12px] font-extrabold text-[#2a2026] mb-2">
                    2. Choose Date ({activeSlot?.day})
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {upcomingDateOptions.map((d) => {
                      const isSelected = selectedDateIso === d.iso && !d.disabled;
                      return (
                        <button
                          key={d.iso}
                          type="button"
                          disabled={d.disabled}
                          onClick={() => setSelectedDateIso(d.iso)}
                          className={`py-2 px-2 rounded-xl border text-[11.5px] font-extrabold transition-colors flex flex-col items-center justify-center gap-0.5 ${d.disabled
                              ? "bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed"
                              : isSelected
                                ? "bg-[#2a2026] text-white border-[#2a2026] cursor-pointer"
                                : "bg-white text-[#2a2026] border-[#f1e4e9] hover:border-[#f14f98] cursor-pointer"
                            }`}
                        >
                          <span>{d.label}</span>
                          {d.disabledReason ? (
                            <span className="text-[9px] font-black uppercase tracking-wider text-rose-500">
                              {d.disabledReason}
                            </span>
                          ) : d.slotMax > 1 ? (
                            <span
                              className={`text-[9.5px] font-bold ${isSelected ? "text-emerald-300" : "text-emerald-600"
                                }`}
                            >
                              {d.seatsLeft}/{d.slotMax} left
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                  {upcomingDateOptions.every((d) => d.disabled) && (
                    <p className="mt-2 text-[11.5px] font-bold text-rose-500">
                      All upcoming dates for this slot have reached capacity. Try selecting another time slot.
                    </p>
                  )}
                </div>
              )}

              {/* Step 3: Topic & Notes */}
              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
                  3. Session Topic
                </label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Resume review, Internship advice, College essay"
                  className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-xl px-3.5 py-2.5 outline-none focus:border-[#f14f98]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
                  Notes for Mentor (optional)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share any questions or background details ahead of the session..."
                  className="w-full text-[12.5px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-xl px-3.5 py-2.5 outline-none focus:border-[#f14f98] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#f9f0f5]">
                <button
                  type="button"
                  onClick={() => setBookingMentor(null)}
                  className="px-4 py-2.5 rounded-full border border-[#f1e4e9] text-[#8b7e85] hover:text-[#2a2026] text-[12.5px] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingBooking || !selectedDateIso}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#f14f98] hover:bg-[#cf3478] text-white text-[12.5px] font-extrabold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {submittingBooking ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Booking...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Confirm Booking</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Meeting Modal */}
      {rescheduleSession && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] border border-[#f1e4e9] shadow-2xl w-full max-w-[520px] max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#f1e4e9] bg-[#fff7fa] flex items-center justify-between gap-3 sticky top-0">
              <div>
                <h3 className="text-[15px] font-black text-[#2a2026]">
                  Reschedule Session with {rescheduleSession.mentor?.name}
                </h3>
                <p className="text-[11px] font-semibold text-[#8b7e85]">
                  Previous slot will immediately become free for booking again.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleSession(null)}
                className="p-1.5 rounded-full text-[#8b7e85] hover:bg-pink-100/60 cursor-pointer"
                aria-label="Close reschedule modal"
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

              {!rescheduleMentorObj ||
                (rescheduleMentorObj.availableSlots || []).length === 0 ? (
                <p className="text-[12.5px] font-semibold text-[#8b7e85]">
                  This mentor currently has no available time slots configured.
                </p>
              ) : (
                <>
                  <div>
                    <label className="block text-[12px] font-extrabold text-[#2a2026] mb-2">
                      1. Choose New Time Slot
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(rescheduleMentorObj.availableSlots || []).map((slot, idx) => {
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
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12.5px] font-black">{slot.day}</span>
                              <span
                                className={`text-[9.5px] font-extrabold px-2 py-0.5 rounded-full ${isSelected
                                    ? "bg-white/20 text-white"
                                    : "bg-white border border-[#fde8f1] text-[#8b7e85]"
                                  }`}
                              >
                                {(slot.maxStudents ?? 1) === 1
                                  ? "1:1"
                                  : `Max ${slot.maxStudents} students`}
                              </span>
                            </div>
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

                  {rescheduleDateOptions.length > 0 && (
                    <div>
                      <label className="block text-[12px] font-extrabold text-[#2a2026] mb-2">
                        2. Choose New Date ({activeRescheduleSlot?.day})
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {rescheduleDateOptions.map((d) => {
                          const isSelected = rescheduleDateIso === d.iso && !d.disabled;
                          return (
                            <button
                              key={d.iso}
                              type="button"
                              disabled={d.disabled}
                              onClick={() => setRescheduleDateIso(d.iso)}
                              className={`py-2 px-2 rounded-xl border text-[11.5px] font-extrabold transition-colors flex flex-col items-center justify-center gap-0.5 ${d.disabled
                                  ? "bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed"
                                  : isSelected
                                    ? "bg-[#2a2026] text-white border-[#2a2026] cursor-pointer"
                                    : "bg-white text-[#2a2026] border-[#f1e4e9] hover:border-[#f14f98] cursor-pointer"
                                }`}
                            >
                              <span>{d.label}</span>
                              {d.disabledReason ? (
                                <span className="text-[9px] font-black uppercase tracking-wider text-rose-500">
                                  {d.disabledReason}
                                </span>
                              ) : d.slotMax > 1 ? (
                                <span
                                  className={`text-[9.5px] font-bold ${isSelected ? "text-emerald-300" : "text-emerald-600"
                                    }`}
                                >
                                  {d.seatsLeft}/{d.slotMax} left
                                </span>
                              ) : null}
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
                      placeholder="e.g. Exam conflict, requesting a different day"
                      className="w-full text-[12.5px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-xl px-3.5 py-2.5 outline-none focus:border-[#f14f98]"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#f9f0f5]">
                <button
                  type="button"
                  onClick={() => setRescheduleSession(null)}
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
      {cancelSession && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] border border-[#f1e4e9] shadow-2xl w-full max-w-[440px]">
            <div className="px-6 py-4 border-b border-[#f1e4e9] bg-rose-50/70 flex items-center justify-between">
              <h3 className="text-[15px] font-black text-rose-700">
                Cancel Mentoring Session?
              </h3>
              <button
                type="button"
                onClick={() => setCancelSession(null)}
                className="p-1.5 rounded-full text-rose-400 hover:bg-rose-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmCancelSession} className="p-6 space-y-4">
              <p className="text-[12.5px] font-semibold text-[#6b5e65] leading-relaxed">
                Are you sure you want to cancel your session with{" "}
                <strong className="text-[#2a2026]">{cancelSession.mentor?.name}</strong>{" "}
                on {formatSessionDate(cancelSession.sessionDate)}? Cancelling will
                immediately free this time slot for booking again.
              </p>
              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
                  Reason (optional)
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Something came up, will rebook soon"
                  className="w-full text-[12.5px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-xl px-3.5 py-2.5 outline-none focus:border-rose-400"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelSession(null)}
                  className="px-4 py-2 rounded-full border border-[#f1e4e9] text-[#8b7e85] text-[12px] font-bold cursor-pointer"
                >
                  Keep Session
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

      {/* Rate Mentor Modal */}
      {rateSessionTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[26px] border border-[#f1e4e9] shadow-2xl w-full max-w-[440px]">
            <div className="px-6 py-4 border-b border-[#f1e4e9] bg-yellow-50/70 flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-black text-[#2a2026]">
                  Rate {rateSessionTarget.mentor?.name}
                </h3>
                <p className="text-[11px] font-semibold text-[#8b7e85]">
                  Topic: {rateSessionTarget.topic}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRateSessionTarget(null)}
                className="p-1.5 rounded-full text-[#8b7e85] hover:bg-yellow-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitRating} className="p-6 space-y-4">
              {rateError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-[12px] font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{rateError}</span>
                </div>
              )}

              <div className="text-center space-y-2">
                <label className="block text-[12px] font-extrabold text-[#2a2026]">
                  How helpful was this session?
                </label>
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingValue(star)}
                      className="p-1 transition-transform hover:scale-110 cursor-pointer"
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        className={`w-8 h-8 ${ratingValue >= star
                            ? "text-amber-400 fill-amber-400"
                            : "text-gray-200"
                          }`}
                      />
                    </button>
                  ))}
                </div>
                <div className="text-[12px] font-black text-amber-600">
                  {ratingValue} / 5 Stars
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
                  Write a Short Review (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share what you learned or how this mentor helped you..."
                  className="w-full text-[12.5px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-xl px-3.5 py-2.5 outline-none focus:border-[#f14f98] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRateSessionTarget(null)}
                  className="px-4 py-2 rounded-full border border-[#f1e4e9] text-[#8b7e85] text-[12px] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRate}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#f14f98] hover:bg-[#cf3478] text-white text-[12px] font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {submittingRate ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Star className="w-3.5 h-3.5 fill-white" />
                  )}
                  <span>Submit Rating</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
