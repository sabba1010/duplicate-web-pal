import { useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  GraduationCap,
  Award,
  Linkedin,
  ExternalLink,
  Calendar,
  Clock,
  Globe,
  Sparkles,
  Users,
  CheckCircle2,
  FileText,
  Loader2,
  Star,
} from "lucide-react";
import { API_BASE } from "@/lib/api";
import {
  DAYS_OF_WEEK,
  DEFAULT_MENTOR_CAPACITY,
  formatTime12h,
  type AvailableSlot,
  type DayOfWeek,
  type MentorCapacity,
} from "../../Mentor/MentorAvailabilityView";

export interface MentorDetailItem {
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
  ratingStats?: {
    average: number | null;
    totalReviews: number;
    breakdown?: Record<number, number>;
  };
  completedSessionsCount?: number;
  recentReviews?: {
    _id: string;
    rating: number;
    review?: string;
    topic?: string;
    ratedAt?: string;
    student?: { name?: string; avatar?: string };
  }[];
  createdAt?: string;
  capacityStats?: {
    todaySessions: number;
    thisWeekSessions: number;
    activeStudentsCount: number;
    activeStudentIds: string[];
    acceptedSessionsTotal?: number;
    dailyCounts: Record<string, number>;
    weeklyCounts: Record<string, number>;
    slotBookingCounts?: Record<string, { count: number; studentIds: string[] }>;
    upcomingBookedSlots: {
      sessionDate: string;
      day: string;
      startTime: string;
      endTime: string;
    }[];
  };
}

interface StudentMentorDetailViewProps {
  mentor: MentorDetailItem;
  currentUserId: string;
  onBack: () => void;
  onBookSlot: (mentor: MentorDetailItem, slotIndex?: number) => void;
}

export function StudentMentorDetailView({
  mentor: initialMentor,
  currentUserId,
  onBack,
  onBookSlot,
}: StudentMentorDetailViewProps) {
  const [mentor, setMentor] = useState<MentorDetailItem>(initialMentor);
  const [refreshing, setRefreshing] = useState(false);

  // Fetch freshest full details for this mentor on view
  useEffect(() => {
    setMentor(initialMentor);
    let cancelled = false;
    const fetchLatest = async () => {
      try {
        setRefreshing(true);
        const res = await fetch(`${API_BASE}/api/users/mentors/${initialMentor._id}`);
        if (res.ok && !cancelled) {
          const data = await res.json();
          if (data.mentor) {
            setMentor(data.mentor);
          }
        }
      } catch (err) {
        console.error("Failed to fetch mentor full details:", err);
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    };
    fetchLatest();
    return () => {
      cancelled = true;
    };
  }, [initialMentor._id]);

  const avatarUrl =
    mentor.avatar ||
    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
      mentor.name || "Mentor"
    )}`;

  const slots = mentor.availableSlots || [];
  const cap = mentor.mentorCapacity || DEFAULT_MENTOR_CAPACITY;
  const stats = mentor.capacityStats;
  const activeStudents = stats?.activeStudentsCount ?? 0;
  const alreadyGuided = Boolean(
    currentUserId && (stats?.activeStudentIds || []).includes(currentUserId)
  );
  const isAtStudentLimit =
    cap.maxActiveStudents > 0 &&
    activeStudents >= cap.maxActiveStudents &&
    !alreadyGuided;
  const isPaused = cap.acceptingBookings === false;
  const canBook = slots.length > 0 && !isPaused && !isAtStudentLimit;

  const slotsGroupedByDay = useMemo(() => {
    const groups: { day: DayOfWeek; items: { slot: AvailableSlot; index: number }[] }[] = [];
    for (const day of DAYS_OF_WEEK) {
      const items = slots
        .map((slot, index) => ({ slot, index }))
        .filter((x) => x.slot.day === day);
      if (items.length > 0) {
        groups.push({ day, items });
      }
    }
    return groups;
  }, [slots]);

  const normalizedLinkedin = mentor.linkedinUrl
    ? /^https?:\/\//i.test(mentor.linkedinUrl)
      ? mentor.linkedinUrl
      : `https://${mentor.linkedinUrl}`
    : "";

  const memberSince = mentor.createdAt
    ? new Date(mentor.createdAt).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      })
    : "";

  return (
    <div className="space-y-6 pb-10 max-w-[960px] font-sans">
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#f1e4e9] hover:border-[#f14f98] text-[#2a2026] hover:text-[#cf3478] text-[12.5px] font-extrabold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Mentors</span>
        </button>

        {refreshing && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#8b7e85]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#f14f98]" />
            Updating live details...
          </span>
        )}
      </div>

      {/* Hero Profile Header Card */}
      <div className="bg-gradient-to-br from-[#fff7fa] via-white to-[#fdf2f7] border border-[#f1e4e9] rounded-[26px] p-6 sm:p-7 shadow-xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-start gap-5 min-w-0">
            <div className="relative shrink-0">
              <img
                src={avatarUrl}
                alt={mentor.name}
                className="w-24 h-24 rounded-full object-cover border-3 border-[#f14f98]/35 bg-white shadow-md"
              />
              <span
                className={`absolute bottom-1 right-1 w-4 h-4 rounded-full border-2 border-white ${
                  canBook ? "bg-emerald-500" : "bg-amber-400"
                }`}
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#f14f98] bg-[#fde8f1] px-2.5 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3" />
                  Verified Mentor
                </span>
                {mentor.ratingStats?.average !== null &&
                  mentor.ratingStats?.average !== undefined && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-700 bg-yellow-50 border border-yellow-200 px-2.5 py-0.5 rounded-full">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      {mentor.ratingStats.average} / 5 ({mentor.ratingStats.totalReviews})
                    </span>
                  )}
                {isPaused ? (
                  <span className="text-[10px] font-extrabold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                    Bookings Paused
                  </span>
                ) : isAtStudentLimit ? (
                  <span className="text-[10px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                    Student Capacity Full
                  </span>
                ) : slots.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3 h-3" />
                    Accepting Sessions
                  </span>
                ) : (
                  <span className="text-[10px] font-extrabold text-gray-500 bg-gray-100 border border-gray-200 px-2.5 py-0.5 rounded-full">
                    Schedule Not Set
                  </span>
                )}
              </div>

              <h1 className="text-[24px] sm:text-[26px] font-black text-[#2a2026] tracking-tight leading-tight">
                {mentor.name}
              </h1>

              {(mentor.jobTitle || mentor.company) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] font-extrabold text-[#cf3478]">
                  {mentor.jobTitle && (
                    <span className="inline-flex items-center gap-1.5">
                      <Briefcase className="w-4 h-4 shrink-0" />
                      {mentor.jobTitle}
                    </span>
                  )}
                  {mentor.company && (
                    <span className="inline-flex items-center gap-1.5 text-[#2a2026]">
                      <Building2 className="w-4 h-4 text-[#f14f98] shrink-0" />
                      {mentor.company}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-bold text-[#8b7e85] pt-0.5">
                <span>@{mentor.username}</span>
                {mentor.timezone && (
                  <span className="inline-flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-[#f14f98]" />
                    {mentor.timezone}
                  </span>
                )}
                {memberSince && <span>Mentor since {memberSince}</span>}
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {normalizedLinkedin && (
              <a
                href={normalizedLinkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#e8f3ff] text-[#0a66c2] hover:bg-[#0a66c2] hover:text-white text-[12px] font-extrabold transition-colors"
              >
                <Linkedin className="w-4 h-4" />
                <span>LinkedIn</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}

            <button
              type="button"
              disabled={!canBook}
              onClick={() => onBookSlot(mentor, 0)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[12.5px] font-extrabold transition-colors ${
                canBook
                  ? "bg-[#f14f98] hover:bg-[#cf3478] text-white shadow-sm cursor-pointer"
                  : "bg-gray-100 text-gray-400 cursor-not-allowed"
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>
                {isPaused
                  ? "Bookings Paused"
                  : isAtStudentLimit
                    ? "Capacity Full"
                    : slots.length > 0
                      ? "Book Session"
                      : "No Available Slots"}
              </span>
            </button>
          </div>
        </div>

        {/* Capacity & Activity Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="bg-white border border-[#f1e4e9] rounded-2xl p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
              Daily Limit
            </div>
            <div className="text-[16px] font-black text-[#2a2026] mt-0.5">
              {cap.maxSessionsPerDay > 0
                ? `${cap.maxSessionsPerDay} / day`
                : "Unlimited"}
            </div>
          </div>

          <div className="bg-white border border-[#f1e4e9] rounded-2xl p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
              This Week
            </div>
            <div className="text-[16px] font-black text-[#cf3478] mt-0.5">
              {cap.maxSessionsPerWeek > 0
                ? `${stats?.thisWeekSessions ?? 0} / ${cap.maxSessionsPerWeek}`
                : `${stats?.thisWeekSessions ?? 0} booked`}
            </div>
          </div>

          <div className="bg-white border border-[#f1e4e9] rounded-2xl p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
              Active Students
            </div>
            <div className="text-[16px] font-black text-[#2a2026] mt-0.5">
              {cap.maxActiveStudents > 0
                ? `${activeStudents} / ${cap.maxActiveStudents}`
                : `${activeStudents} guiding`}
            </div>
          </div>

          <div className="bg-white border border-[#f1e4e9] rounded-2xl p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
              Completed / Rating
            </div>
            <div className="text-[16px] font-black text-[#2a2026] mt-0.5 flex items-center gap-2">
              <span>{mentor.completedSessionsCount ?? 0} done</span>
              {mentor.ratingStats?.average !== null &&
                mentor.ratingStats?.average !== undefined && (
                  <span className="inline-flex items-center gap-0.5 text-[12px] text-amber-600">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {mentor.ratingStats.average}
                  </span>
                )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Biography, Experience, Education, Expertise */}
        <div className="lg:col-span-7 space-y-5">
          {/* Biography */}
          <section className="bg-white border border-[#f1e4e9] rounded-[22px] p-6 space-y-2.5 shadow-xs">
            <h2 className="text-[14px] font-black text-[#2a2026] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#f14f98]" />
              <span>Biography</span>
            </h2>
            <p className="text-[13.5px] font-semibold text-[#4a3e45] leading-relaxed whitespace-pre-line">
              {mentor.bio ||
                "This mentor hasn't added a biography yet. Book a session to connect and learn more about their journey!"}
            </p>
          </section>

          {/* Professional Experience */}
          <section className="bg-white border border-[#f1e4e9] rounded-[22px] p-6 space-y-2.5 shadow-xs">
            <h2 className="text-[14px] font-black text-[#2a2026] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#f14f98]" />
              <span>Professional Experience</span>
            </h2>
            {mentor.professionalExperience ? (
              <p className="text-[13.5px] font-semibold text-[#4a3e45] leading-relaxed whitespace-pre-line">
                {mentor.professionalExperience}
              </p>
            ) : (
              <p className="text-[12.5px] font-semibold text-[#a79aa1]">
                No professional experience details added yet.
              </p>
            )}
          </section>

          {/* Education */}
          <section className="bg-white border border-[#f1e4e9] rounded-[22px] p-6 space-y-2.5 shadow-xs">
            <h2 className="text-[14px] font-black text-[#2a2026] flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[#f14f98]" />
              <span>Education</span>
            </h2>
            {mentor.education ? (
              <p className="text-[13.5px] font-extrabold text-[#2a2026] leading-relaxed">
                {mentor.education}
              </p>
            ) : (
              <p className="text-[12.5px] font-semibold text-[#a79aa1]">
                No education details added yet.
              </p>
            )}
          </section>

          {/* Expertise */}
          <section className="bg-white border border-[#f1e4e9] rounded-[22px] p-6 space-y-3 shadow-xs">
            <h2 className="text-[14px] font-black text-[#2a2026] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#f14f98]" />
              <span>Areas of Expertise</span>
            </h2>
            {mentor.expertise && mentor.expertise.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {mentor.expertise.map((skill) => (
                  <span
                    key={skill}
                    className="px-3.5 py-1.5 rounded-full bg-[#fff7fa] border border-[#fde8f1] text-[#cf3478] text-[12px] font-extrabold"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[12.5px] font-semibold text-[#a79aa1]">
                No expertise tags listed yet.
              </p>
            )}
          </section>

          {/* Student Ratings & Reviews (Visible to all students) */}
          <section className="bg-white border border-[#f1e4e9] rounded-[22px] p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[14px] font-black text-[#2a2026] flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span>
                  Student Ratings &amp; Reviews (
                  {mentor.ratingStats?.totalReviews ?? mentor.recentReviews?.length ?? 0})
                </span>
              </h2>
              {mentor.ratingStats?.average !== null &&
                mentor.ratingStats?.average !== undefined && (
                  <div className="inline-flex items-center gap-1.5 bg-yellow-50 border border-yellow-200 px-3 py-1 rounded-full">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <span className="text-[12.5px] font-black text-[#2a2026]">
                      {mentor.ratingStats.average}
                    </span>
                    <span className="text-[11px] font-bold text-[#8b7e85]">/ 5</span>
                  </div>
                )}
            </div>

            {/* Star Distribution Bars */}
            {mentor.ratingStats?.breakdown &&
              (mentor.ratingStats.totalReviews || 0) > 0 && (
                <div className="p-4 rounded-2xl bg-[#fff7fa]/60 border border-[#f1e4e9] space-y-1.5">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = mentor.ratingStats?.breakdown?.[star] || 0;
                    const total = mentor.ratingStats?.totalReviews || 1;
                    const pct = Math.round((count / total) * 100);
                    return (
                      <div key={star} className="flex items-center gap-2.5 text-[11px] font-bold">
                        <span className="w-10 text-[#2a2026] inline-flex items-center gap-0.5 shrink-0">
                          {star}
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-[#f1e4e9] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-400 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-7 text-right text-[#8b7e85] shrink-0">
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

            {/* Reviews List */}
            {!mentor.recentReviews || mentor.recentReviews.length === 0 ? (
              <div className="text-center py-6 rounded-2xl bg-[#fff7fa]/50 border border-dashed border-[#fde8f1] space-y-1">
                <Star className="w-6 h-6 text-amber-300 mx-auto" />
                <p className="text-[13px] font-extrabold text-[#2a2026]">
                  No student reviews yet
                </p>
                <p className="text-[11.5px] font-semibold text-[#8b7e85]">
                  Be the first to book a session and share a review with other students!
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {mentor.recentReviews.map((rev) => {
                  const reviewerAvatar =
                    rev.student?.avatar ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                      rev.student?.name || "Student"
                    )}`;
                  const ratedDate = rev.ratedAt
                    ? new Date(rev.ratedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "";

                  return (
                    <div
                      key={rev._id}
                      className="p-4 rounded-2xl border border-[#f1e4e9] bg-[#fff7fa]/40 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={reviewerAvatar}
                            alt={rev.student?.name || "Student"}
                            className="w-8 h-8 rounded-full object-cover border border-[#fde8f1] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-black text-[#2a2026] truncate">
                              {rev.student?.name || "GOC Student"}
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
                                rev.rating >= n
                                  ? "text-amber-400 fill-amber-400"
                                  : "text-gray-200"
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {rev.topic && (
                        <div className="text-[11px] font-extrabold text-[#cf3478]">
                          Session: {rev.topic}
                        </div>
                      )}

                      {rev.review && (
                        <p className="text-[12.5px] font-semibold text-[#4a3e45] leading-relaxed whitespace-pre-line">
                          &ldquo;{rev.review}&rdquo;
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Weekly Available Time Slots (Interactive Bookable List) */}
        <div className="lg:col-span-5 bg-white border border-[#f1e4e9] rounded-[22px] overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#f1e4e9] bg-[#fff7fa]/70 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#f14f98]" />
              <h2 className="text-[14px] font-black text-[#2a2026]">
                Available Time Slots
              </h2>
            </div>
            {mentor.timezone && (
              <span className="text-[10.5px] font-bold text-[#8b7e85]">
                {mentor.timezone}
              </span>
            )}
          </div>

          <div className="p-5 space-y-4">
            {slotsGroupedByDay.length === 0 ? (
              <div className="text-center py-8 space-y-1.5">
                <Clock className="w-7 h-7 text-[#f14f98]/60 mx-auto" />
                <p className="text-[13px] font-extrabold text-[#2a2026]">
                  No available slots yet
                </p>
                <p className="text-[11.5px] font-semibold text-[#8b7e85]">
                  This mentor hasn&apos;t published weekly free time slots yet.
                </p>
              </div>
            ) : (
              slotsGroupedByDay.map(({ day, items }) => (
                <div key={day} className="space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-[#8b7e85]">
                    {day}
                  </div>
                  <div className="space-y-2">
                    {items.map(({ slot, index }) => {
                      const seats = slot.maxStudents ?? 1;
                      return (
                        <div
                          key={index}
                          className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-[#fff7fa]/75 border border-[#f1e4e9]"
                        >
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-black text-[#2a2026]">
                              {formatTime12h(slot.startTime)} –{" "}
                              {formatTime12h(slot.endTime)}
                            </div>
                            <div className="text-[10.5px] font-bold text-[#cf3478] flex items-center gap-1 mt-0.5">
                              <Users className="w-3 h-3" />
                              <span>
                                {seats === 1
                                  ? "1-on-1 Session"
                                  : `Group · up to ${seats} students`}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!canBook}
                            onClick={() => onBookSlot(mentor, index)}
                            className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold transition-colors shrink-0 ${
                              canBook
                                ? "bg-[#f14f98] hover:bg-[#cf3478] text-white cursor-pointer"
                                : "bg-gray-100 text-gray-400 cursor-not-allowed"
                            }`}
                          >
                            Book
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
