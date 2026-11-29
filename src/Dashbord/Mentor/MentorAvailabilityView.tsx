import { useState, useEffect, useMemo } from "react";
import {
  CalendarClock,
  Clock,
  Plus,
  Minus,
  Trash2,
  Check,
  AlertCircle,
  Loader2,
  Copy,
  RotateCcw,
  Globe,
  Sparkles,
  Users,
  Gauge,
  CalendarDays,
} from "lucide-react";
import { API_BASE } from "../../lib/api";

export const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export interface AvailableSlot {
  _id?: string;
  day: DayOfWeek;
  startTime: string; // "HH:MM" 24-hour
  endTime: string;   // "HH:MM" 24-hour
  maxStudents?: number; // Number of students allowed in this specific slot (default 1)
}

export interface MentorCapacity {
  maxSessionsPerDay: number;   // 0 = unlimited
  maxSessionsPerWeek: number;  // 0 = unlimited
  maxActiveStudents: number;   // 0 = unlimited
  acceptingBookings: boolean;
}

export interface CapacityUsage {
  todaySessions: number;
  thisWeekSessions: number;
  activeStudentsCount: number;
}

export const DEFAULT_MENTOR_CAPACITY: MentorCapacity = {
  maxSessionsPerDay: 3,
  maxSessionsPerWeek: 10,
  maxActiveStudents: 10,
  acceptingBookings: true,
};

const COMMON_TIMEZONES = [
  "Asia/Dhaka",
  "Asia/Kolkata",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Asia/Dubai",
  "Asia/Singapore",
  "Australia/Sydney",
  "UTC",
];

// Generate 30-minute time options from 00:00 to 23:30
const TIME_OPTIONS: { value: string; label: string }[] = [];
for (let h = 0; h < 24; h++) {
  for (const m of [0, 30]) {
    const hh = String(h).padStart(2, "0");
    const mm = String(m).padStart(2, "0");
    const val = `${hh}:${mm}`;
    TIME_OPTIONS.push({ value: val, label: formatTime12h(val) });
  }
}

export function formatTime12h(time24: string): string {
  if (!time24 || !time24.includes(":")) return time24 || "";
  const [hStr, mStr] = time24.split(":");
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m)) return time24;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function toMinutes(time24: string): number {
  const [h, m] = time24.split(":").map((n) => parseInt(n, 10));
  return h * 60 + m;
}

function formatDuration(startTime: string, endTime: string): string {
  const diff = toMinutes(endTime) - toMinutes(startTime);
  if (diff <= 0) return "Invalid";
  const hrs = diff / 60;
  return Number.isInteger(hrs) ? `${hrs}h` : `${hrs.toFixed(1)}h`;
}

function addMinutes(time24: string, mins: number): string {
  const total = Math.min(23 * 60 + 30, Math.max(0, toMinutes(time24) + mins));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

interface MentorAvailabilityViewProps {
  initialSlots: AvailableSlot[];
  initialTimezone: string;
  initialCapacity: MentorCapacity;
  capacityUsage?: CapacityUsage | null;
  hasToken: boolean;
  onSaved: (
    slots: AvailableSlot[],
    timezone: string,
    capacity: MentorCapacity,
    updatedUser?: any
  ) => void;
}

export function MentorAvailabilityView({
  initialSlots,
  initialTimezone,
  initialCapacity,
  capacityUsage,
  hasToken,
  onSaved,
}: MentorAvailabilityViewProps) {
  const browserTz = useMemo(() => detectBrowserTimezone(), []);
  const timezoneOptions = useMemo(() => {
    const set = new Set<string>([browserTz, ...COMMON_TIMEZONES]);
    if (initialTimezone) set.add(initialTimezone);
    return Array.from(set);
  }, [browserTz, initialTimezone]);

  const [slots, setSlots] = useState<AvailableSlot[]>(initialSlots || []);
  const [timezone, setTimezone] = useState<string>(
    initialTimezone && initialTimezone !== "UTC" ? initialTimezone : browserTz
  );
  const [capacity, setCapacity] = useState<MentorCapacity>(
    initialCapacity || DEFAULT_MENTOR_CAPACITY
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copiedDay, setCopiedDay] = useState<DayOfWeek | null>(null);

  useEffect(() => {
    setSlots(initialSlots || []);
  }, [initialSlots]);

  useEffect(() => {
    if (initialTimezone) {
      setTimezone(initialTimezone);
    }
  }, [initialTimezone]);

  useEffect(() => {
    if (initialCapacity) {
      setCapacity(initialCapacity);
    }
  }, [initialCapacity]);

  // Group slots by day with stable indices
  const slotsByDay = useMemo(() => {
    const map: Record<DayOfWeek, { slot: AvailableSlot; index: number }[]> = {
      Monday: [],
      Tuesday: [],
      Wednesday: [],
      Thursday: [],
      Friday: [],
      Saturday: [],
      Sunday: [],
    };
    slots.forEach((slot, index) => {
      if (map[slot.day]) {
        map[slot.day].push({ slot, index });
      }
    });
    return map;
  }, [slots]);

  // Check slot-level validation issues (invalid range or overlap)
  const slotIssues = useMemo(() => {
    const issues = new Map<number, string>();
    for (const day of DAYS_OF_WEEK) {
      const dayItems = [...slotsByDay[day]].sort((a, b) =>
        a.slot.startTime.localeCompare(b.slot.startTime)
      );
      for (let i = 0; i < dayItems.length; i++) {
        const cur = dayItems[i];
        if (cur.slot.startTime >= cur.slot.endTime) {
          issues.set(cur.index, "End time must be after start time");
        }
        if (i > 0) {
          const prev = dayItems[i - 1];
          if (cur.slot.startTime < prev.slot.endTime) {
            issues.set(cur.index, "Overlaps with another slot");
            issues.set(prev.index, "Overlaps with another slot");
          }
        }
      }
    }
    return issues;
  }, [slotsByDay]);

  // Summary metrics
  const activeDaysCount = DAYS_OF_WEEK.filter(
    (d) => slotsByDay[d].length > 0
  ).length;

  const totalWeeklyHours = useMemo(() => {
    let mins = 0;
    for (const s of slots) {
      const diff = toMinutes(s.endTime) - toMinutes(s.startTime);
      if (diff > 0) mins += diff;
    }
    const hrs = mins / 60;
    return Number.isInteger(hrs) ? `${hrs}` : hrs.toFixed(1);
  }, [slots]);

  const normalizedInitial = useMemo(
    () =>
      JSON.stringify(
        (initialSlots || []).map((s) => ({
          day: s.day,
          startTime: s.startTime,
          endTime: s.endTime,
          maxStudents: s.maxStudents ?? 1,
        }))
      ),
    [initialSlots]
  );

  const normalizedCurrent = useMemo(
    () =>
      JSON.stringify(
        slots.map((s) => ({
          day: s.day,
          startTime: s.startTime,
          endTime: s.endTime,
          maxStudents: s.maxStudents ?? 1,
        }))
      ),
    [slots]
  );

  const capacityIssue =
    capacity.maxSessionsPerDay > 0 &&
    capacity.maxSessionsPerWeek > 0 &&
    capacity.maxSessionsPerWeek < capacity.maxSessionsPerDay
      ? "Weekly session limit cannot be less than daily session limit."
      : "";

  const hasUnsavedChanges =
    normalizedCurrent !== normalizedInitial ||
    timezone !== (initialTimezone || browserTz) ||
    JSON.stringify(capacity) !==
      JSON.stringify(initialCapacity || DEFAULT_MENTOR_CAPACITY);

  const updateCapacityField = (
    field: "maxSessionsPerDay" | "maxSessionsPerWeek" | "maxActiveStudents",
    rawVal: number,
    maxLimit: number
  ) => {
    setError("");
    setSuccess("");
    const clamped = Math.max(0, Math.min(maxLimit, Math.floor(isNaN(rawVal) ? 0 : rawVal)));
    setCapacity((prev) => ({ ...prev, [field]: clamped }));
  };

  const toggleDay = (day: DayOfWeek) => {
    setError("");
    setSuccess("");
    if (slotsByDay[day].length > 0) {
      setSlots((prev) => prev.filter((s) => s.day !== day));
    } else {
      setSlots((prev) => [
        ...prev,
        { day, startTime: "09:00", endTime: "12:00", maxStudents: 1 },
      ]);
    }
  };

  const addSlotForDay = (day: DayOfWeek) => {
    setError("");
    setSuccess("");
    const existing = slotsByDay[day];
    let startTime = "09:00";
    let endTime = "12:00";

    if (existing.length > 0) {
      const sorted = [...existing].sort((a, b) =>
        a.slot.endTime.localeCompare(b.slot.endTime)
      );
      const lastEnd = sorted[sorted.length - 1].slot.endTime;
      if (toMinutes(lastEnd) <= 21 * 60) {
        startTime = addMinutes(lastEnd, 60);
        endTime = addMinutes(startTime, 120);
      } else if (toMinutes(lastEnd) < 23 * 60) {
        startTime = lastEnd;
        endTime = "23:30";
      } else {
        startTime = "08:00";
        endTime = "09:00";
      }
    }

    setSlots((prev) => [...prev, { day, startTime, endTime, maxStudents: 1 }]);
  };

  const updateSlot = (
    index: number,
    field: "startTime" | "endTime",
    value: string
  ) => {
    setError("");
    setSuccess("");
    setSlots((prev) =>
      prev.map((slot, i) => {
        if (i !== index) return slot;
        const next = { ...slot, [field]: value };
        // If user moves startTime past endTime, push endTime forward by 1 hour automatically
        if (field === "startTime" && value >= slot.endTime) {
          next.endTime = addMinutes(value, 60);
        }
        return next;
      })
    );
  };

  const updateSlotMaxStudents = (index: number, rawVal: number) => {
    setError("");
    setSuccess("");
    const clamped = Math.max(1, Math.min(100, Math.floor(isNaN(rawVal) ? 1 : rawVal)));
    setSlots((prev) =>
      prev.map((slot, i) => (i === index ? { ...slot, maxStudents: clamped } : slot))
    );
  };

  const removeSlot = (index: number) => {
    setError("");
    setSuccess("");
    setSlots((prev) => prev.filter((_, i) => i !== index));
  };

  const copyDayToAllWeekdays = (sourceDay: DayOfWeek) => {
    setError("");
    setSuccess("");
    const sourceSlots = slotsByDay[sourceDay].map((item) => ({
      startTime: item.slot.startTime,
      endTime: item.slot.endTime,
      maxStudents: item.slot.maxStudents ?? 1,
    }));
    if (sourceSlots.length === 0) return;

    const targetDays: DayOfWeek[] = [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
    ];
    const remaining = slots.filter(
      (s) => !targetDays.includes(s.day) || s.day === sourceDay
    );
    const copied: AvailableSlot[] = [];
    for (const d of targetDays) {
      if (d === sourceDay) continue;
      for (const s of sourceSlots) {
        copied.push({
          day: d,
          startTime: s.startTime,
          endTime: s.endTime,
          maxStudents: s.maxStudents,
        });
      }
    }
    setSlots([...remaining, ...copied]);
    setCopiedDay(sourceDay);
    setTimeout(() => setCopiedDay(null), 2000);
  };

  const applyPreset = (
    preset: "weekdays" | "evenings" | "weekends" | "clear"
  ) => {
    setError("");
    setSuccess("");
    if (preset === "clear") {
      setSlots([]);
      return;
    }
    if (preset === "weekdays") {
      setSlots(
        (["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as DayOfWeek[]).map(
          (day) => ({ day, startTime: "09:00", endTime: "17:00", maxStudents: 1 })
        )
      );
      return;
    }
    if (preset === "evenings") {
      setSlots(
        (["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as DayOfWeek[]).map(
          (day) => ({ day, startTime: "18:00", endTime: "21:00", maxStudents: 1 })
        )
      );
      return;
    }
    if (preset === "weekends") {
      setSlots(
        (["Saturday", "Sunday"] as DayOfWeek[]).map((day) => ({
          day,
          startTime: "10:00",
          endTime: "14:00",
          maxStudents: 1,
        }))
      );
    }
  };

  const handleReset = () => {
    setSlots(initialSlots || []);
    setTimezone(initialTimezone || browserTz);
    setCapacity(initialCapacity || DEFAULT_MENTOR_CAPACITY);
    setError("");
    setSuccess("");
  };

  const handleSaveSchedule = async () => {
    setError("");
    setSuccess("");

    if (slotIssues.size > 0) {
      setError(
        "Please fix invalid or overlapping time slots highlighted in red before saving."
      );
      return;
    }

    if (capacityIssue) {
      setError(capacityIssue);
      return;
    }

    const cleanSlots: AvailableSlot[] = slots.map((s) => ({
      day: s.day,
      startTime: s.startTime,
      endTime: s.endTime,
      maxStudents: s.maxStudents ?? 1,
    }));

    const token = localStorage.getItem("goc_token");
    if (!token) {
      onSaved(cleanSlots, timezone, capacity);
      setSuccess(
        "Schedule & capacity saved locally (demo mode). Sign in with a registered mentor account to save to the database."
      );
      return;
    }

    setSaving(true);
    try {
      let res = await fetch(`${API_BASE}/api/users/me/availability`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          availableSlots: cleanSlots,
          timezone,
          mentorCapacity: capacity,
        }),
      });

      // Fallback to PUT /api/users/me if dedicated availability route isn't deployed yet
      if (res.status === 404) {
        res = await fetch(`${API_BASE}/api/users/me`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            availableSlots: cleanSlots,
            timezone,
            mentorCapacity: capacity,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to save availability & capacity");
      }

      const savedSlots: AvailableSlot[] =
        data.availableSlots || data.user?.availableSlots || cleanSlots;
      const savedTz: string =
        data.timezone || data.user?.timezone || timezone;
      const savedCap: MentorCapacity =
        data.mentorCapacity || data.user?.mentorCapacity || capacity;
      setSlots(savedSlots);
      setTimezone(savedTz);
      setCapacity(savedCap);
      onSaved(savedSlots, savedTz, savedCap, data.user);
      setSuccess("Schedule & capacity limits saved successfully!");
      setTimeout(() => setSuccess(""), 4500);
    } catch (err: any) {
      setError(err.message || "Could not save availability & capacity.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-8 max-w-[920px]">
      {!hasToken && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-[12px] font-bold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Demo Mode: Sign in with a registered mentor account to persist your available time slots to the database.
          </span>
        </div>
      )}

      {/* Header & Summary */}
      <div className="bg-gradient-to-r from-[#fff7fa] via-white to-[#fdf2f7] border border-[#f1e4e9] rounded-[24px] p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#fde8f1] text-[#f14f98] flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[20px] font-black text-[#2a2026] tracking-tight">
                  Available Time Slots
                </h1>
                {hasUnsavedChanges && (
                  <span className="text-[10px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                    Unsaved changes
                  </span>
                )}
              </div>
              <p className="text-[12.5px] font-semibold text-[#8b7e85] mt-0.5">
                Choose the days and hours of the week when you&apos;re free for student mentoring sessions.
              </p>
            </div>
          </div>

          {/* Timezone Selector */}
          <div className="flex items-center gap-2 bg-white border border-[#f1e4e9] rounded-full px-3.5 py-2 shrink-0 self-start sm:self-center">
            <Globe className="w-3.5 h-3.5 text-[#f14f98] shrink-0" />
            <select
              value={timezone}
              onChange={(e) => {
                setTimezone(e.target.value);
                setSuccess("");
              }}
              aria-label="Timezone"
              className="text-[12px] font-extrabold text-[#2a2026] bg-transparent outline-none cursor-pointer pr-1"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white border border-[#f1e4e9] rounded-2xl p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
              Active Days
            </div>
            <div className="text-[20px] font-black text-[#2a2026] mt-0.5">
              {activeDaysCount}
              <span className="text-[12px] font-bold text-[#8b7e85]"> / 7</span>
            </div>
          </div>
          <div className="bg-white border border-[#f1e4e9] rounded-2xl p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
              Time Slots
            </div>
            <div className="text-[20px] font-black text-[#f14f98] mt-0.5">
              {slots.length}
              <span className="text-[12px] font-bold text-[#8b7e85]"> slots</span>
            </div>
          </div>
          <div className="bg-white border border-[#f1e4e9] rounded-2xl p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
              Weekly Free Time
            </div>
            <div className="text-[20px] font-black text-[#2a2026] mt-0.5">
              {totalWeeklyHours}
              <span className="text-[12px] font-bold text-[#8b7e85]"> hrs</span>
            </div>
          </div>
        </div>
      </div>

      {/* Session & Student Capacity Limits Card */}
      <div className="bg-white border border-[#f1e4e9] rounded-[22px] overflow-hidden shadow-xs">
        <div className="px-5 sm:px-6 py-4 border-b border-[#f1e4e9] bg-[#fff7fa]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#fde8f1] text-[#f14f98] flex items-center justify-center shrink-0">
              <Gauge className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[14.5px] font-black text-[#2a2026] leading-tight">
                Session &amp; Student Capacity Limits
              </h2>
              <p className="text-[11.5px] font-semibold text-[#8b7e85]">
                Control max sessions per day, per week, and max active students you guide
              </p>
            </div>
          </div>

          {/* Accepting Bookings Toggle */}
          <div className="flex items-center gap-2.5 bg-white border border-[#f1e4e9] rounded-full px-3.5 py-1.5 self-start sm:self-center">
            <span
              className={`text-[11.5px] font-extrabold ${
                capacity.acceptingBookings ? "text-emerald-600" : "text-rose-500"
              }`}
            >
              {capacity.acceptingBookings ? "Accepting Bookings" : "Bookings Paused"}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={capacity.acceptingBookings}
              aria-label="Toggle accepting bookings"
              onClick={() => {
                setError("");
                setSuccess("");
                setCapacity((prev) => ({
                  ...prev,
                  acceptingBookings: !prev.acceptingBookings,
                }));
              }}
              className={`relative w-[40px] h-[22px] rounded-full transition-colors cursor-pointer shrink-0 ${
                capacity.acceptingBookings ? "bg-emerald-500" : "bg-[#e5d6db]"
              }`}
            >
              <span
                className={`absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full bg-white shadow-xs transition-transform ${
                  capacity.acceptingBookings ? "translate-x-[18px]" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                key: "maxSessionsPerDay" as const,
                title: "Max Sessions / Day",
                subtitle: "Limit bookings on any single day",
                unit: "/ day",
                max: 50,
                fallbackDefault: 3,
                used: capacityUsage?.todaySessions ?? 0,
                usedLabel: "Today",
                icon: Clock,
              },
              {
                key: "maxSessionsPerWeek" as const,
                title: "Max Sessions / Week",
                subtitle: "Limit total bookings per week",
                unit: "/ week",
                max: 200,
                fallbackDefault: 10,
                used: capacityUsage?.thisWeekSessions ?? 0,
                usedLabel: "This week",
                icon: CalendarDays,
              },
              {
                key: "maxActiveStudents" as const,
                title: "Max Active Students",
                subtitle: "Max unique students you guide at once",
                unit: "students",
                max: 500,
                fallbackDefault: 10,
                used: capacityUsage?.activeStudentsCount ?? 0,
                usedLabel: "Guiding",
                icon: Users,
              },
            ].map((item) => {
              const Icon = item.icon;
              const val = capacity[item.key];
              const isUnlimited = val === 0;
              const pct =
                !isUnlimited && val > 0 ? Math.min(100, Math.round((item.used / val) * 100)) : 0;

              return (
                <div
                  key={item.key}
                  className="rounded-2xl border border-[#f1e4e9] bg-[#fff7fa]/55 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-black text-[#2a2026]">
                        <Icon className="w-3.5 h-3.5 text-[#f14f98]" />
                        {item.title}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCapacityField(
                            item.key,
                            isUnlimited ? item.fallbackDefault : 0,
                            item.max
                          )
                        }
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                          isUnlimited
                            ? "bg-[#f14f98] text-white border-[#f14f98]"
                            : "bg-white text-[#8b7e85] border-[#f1e4e9] hover:border-[#f14f98]"
                        }`}
                      >
                        Unlimited
                      </button>
                    </div>
                    <p className="text-[11px] font-semibold text-[#8b7e85]">
                      {item.subtitle}
                    </p>
                  </div>

                  {/* Stepper Controls */}
                  {isUnlimited ? (
                    <div className="py-2 px-3 rounded-xl bg-white border border-dashed border-[#f1d4e2] text-center text-[12.5px] font-black text-[#cf3478]">
                      Unlimited
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateCapacityField(item.key, Math.max(1, val - 1), item.max)
                        }
                        className="w-8 h-8 rounded-xl bg-white border border-[#f1e4e9] hover:border-[#f14f98] text-[#2a2026] flex items-center justify-center cursor-pointer transition-colors"
                        aria-label={`Decrease ${item.title}`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={item.max}
                        value={val}
                        onChange={(e) =>
                          updateCapacityField(item.key, parseInt(e.target.value, 10), item.max)
                        }
                        aria-label={item.title}
                        className="flex-1 min-w-0 text-center text-[14px] font-black text-[#2a2026] bg-white border border-[#f1e4e9] rounded-xl py-1.5 outline-none focus:border-[#f14f98]"
                      />
                      <button
                        type="button"
                        onClick={() => updateCapacityField(item.key, val + 1, item.max)}
                        className="w-8 h-8 rounded-xl bg-white border border-[#f1e4e9] hover:border-[#f14f98] text-[#2a2026] flex items-center justify-center cursor-pointer transition-colors"
                        aria-label={`Increase ${item.title}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Live Usage Indicator */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10.5px] font-bold text-[#8b7e85]">
                      <span>{item.usedLabel}</span>
                      <span className="text-[#2a2026]">
                        {isUnlimited ? `${item.used} active` : `${item.used} / ${val} ${item.unit}`}
                      </span>
                    </div>
                    {!isUnlimited && (
                      <div className="h-1.5 w-full rounded-full bg-[#f1e4e9] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pct >= 100
                              ? "bg-rose-500"
                              : pct >= 75
                                ? "bg-amber-400"
                                : "bg-[#f14f98]"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {capacityIssue && (
            <div className="flex items-center gap-2 text-[12px] font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{capacityIssue}</span>
            </div>
          )}
        </div>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11.5px] font-extrabold text-[#8b7e85] flex items-center gap-1 mr-1">
          <Sparkles className="w-3.5 h-3.5 text-[#f14f98]" />
          Quick Fill:
        </span>
        <button
          type="button"
          onClick={() => applyPreset("weekdays")}
          className="px-3.5 py-1.5 rounded-full bg-white border border-[#f1e4e9] hover:border-[#f14f98] hover:text-[#cf3478] text-[11.5px] font-bold text-[#2a2026] transition-colors cursor-pointer"
        >
          Weekdays (9 AM – 5 PM)
        </button>
        <button
          type="button"
          onClick={() => applyPreset("evenings")}
          className="px-3.5 py-1.5 rounded-full bg-white border border-[#f1e4e9] hover:border-[#f14f98] hover:text-[#cf3478] text-[11.5px] font-bold text-[#2a2026] transition-colors cursor-pointer"
        >
          Evenings (6 PM – 9 PM)
        </button>
        <button
          type="button"
          onClick={() => applyPreset("weekends")}
          className="px-3.5 py-1.5 rounded-full bg-white border border-[#f1e4e9] hover:border-[#f14f98] hover:text-[#cf3478] text-[11.5px] font-bold text-[#2a2026] transition-colors cursor-pointer"
        >
          Weekends (10 AM – 2 PM)
        </button>
        {slots.length > 0 && (
          <button
            type="button"
            onClick={() => applyPreset("clear")}
            className="px-3.5 py-1.5 rounded-full text-rose-500 hover:bg-rose-50 text-[11.5px] font-bold transition-colors cursor-pointer ml-auto"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Feedback Alerts */}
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

      {/* Weekly Schedule List */}
      <div className="bg-white border border-[#f1e4e9] rounded-[22px] divide-y divide-[#f6eaf0] overflow-hidden shadow-xs">
        {DAYS_OF_WEEK.map((day) => {
          const daySlots = slotsByDay[day];
          const isAvailable = daySlots.length > 0;
          const isWeekday = !["Saturday", "Sunday"].includes(day);

          return (
            <div
              key={day}
              className={`p-4 sm:px-6 sm:py-5 transition-colors ${
                isAvailable ? "bg-white" : "bg-[#fcf9fb]/70"
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start gap-4">
                {/* Left: Day Toggle */}
                <div className="flex items-center justify-between md:w-[190px] shrink-0 pt-1">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isAvailable}
                      aria-label={`Toggle ${day} availability`}
                      onClick={() => toggleDay(day)}
                      className={`relative w-[44px] h-[24px] rounded-full transition-colors cursor-pointer shrink-0 ${
                        isAvailable ? "bg-[#f14f98]" : "bg-[#e5d6db]"
                      }`}
                    >
                      <span
                        className={`absolute top-[3px] left-[3px] w-[18px] h-[18px] rounded-full bg-white shadow-xs transition-transform ${
                          isAvailable ? "translate-x-[20px]" : "translate-x-0"
                        }`}
                      />
                    </button>
                    <div>
                      <div
                        className={`text-[14px] font-extrabold leading-tight ${
                          isAvailable ? "text-[#2a2026]" : "text-[#9c8f96]"
                        }`}
                      >
                        {day}
                      </div>
                      <div className="text-[10.5px] font-bold text-[#8b7e85]">
                        {isAvailable
                          ? `${daySlots.length} ${daySlots.length === 1 ? "slot" : "slots"}`
                          : "Unavailable"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Time Slots for Day */}
                <div className="flex-1 min-w-0 space-y-2.5">
                  {!isAvailable ? (
                    <div className="flex items-center justify-between py-1.5 text-[12.5px] font-semibold text-[#a79aa1]">
                      <span>Not available on {day}s</span>
                      <button
                        type="button"
                        onClick={() => toggleDay(day)}
                        className="text-[11.5px] font-extrabold text-[#f14f98] hover:text-[#cf3478] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add hours</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        {daySlots.map(({ slot, index }) => {
                          const issue = slotIssues.get(index);
                          return (
                            <div key={index} className="space-y-1">
                              <div
                                className={`flex flex-wrap items-center gap-2 p-2.5 rounded-2xl border transition-colors ${
                                  issue
                                    ? "bg-rose-50/70 border-rose-300"
                                    : "bg-[#fff7fa]/80 border-[#f1e4e9]"
                                }`}
                              >
                                <Clock
                                  className={`w-4 h-4 shrink-0 ${
                                    issue ? "text-rose-500" : "text-[#f14f98]"
                                  }`}
                                />

                                <select
                                  value={slot.startTime}
                                  onChange={(e) =>
                                    updateSlot(index, "startTime", e.target.value)
                                  }
                                  aria-label={`${day} start time`}
                                  className="text-[12.5px] font-extrabold text-[#2a2026] bg-white border border-[#f1e4e9] rounded-xl px-3 py-1.5 outline-none focus:border-[#f14f98] cursor-pointer"
                                >
                                  {TIME_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>

                                <span className="text-[11.5px] font-bold text-[#8b7e85] px-0.5">
                                  to
                                </span>

                                <select
                                  value={slot.endTime}
                                  onChange={(e) =>
                                    updateSlot(index, "endTime", e.target.value)
                                  }
                                  aria-label={`${day} end time`}
                                  className="text-[12.5px] font-extrabold text-[#2a2026] bg-white border border-[#f1e4e9] rounded-xl px-3 py-1.5 outline-none focus:border-[#f14f98] cursor-pointer"
                                >
                                  {TIME_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>

                                <span
                                  className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${
                                    issue
                                      ? "bg-rose-100 text-rose-600"
                                      : "bg-white border border-[#fde8f1] text-[#cf3478]"
                                  }`}
                                >
                                  {formatDuration(slot.startTime, slot.endTime)}
                                </span>

                                {/* Per-slot Student Capacity Selector */}
                                <div
                                  className="inline-flex items-center gap-1 bg-white border border-[#f1e4e9] rounded-xl px-2 py-1"
                                  title="Maximum number of students for this time slot"
                                >
                                  <Users className="w-3.5 h-3.5 text-[#f14f98] shrink-0" />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSlotMaxStudents(
                                        index,
                                        (slot.maxStudents ?? 1) - 1
                                      )
                                    }
                                    disabled={(slot.maxStudents ?? 1) <= 1}
                                    className="w-5 h-5 rounded-md hover:bg-pink-50 text-[#2a2026] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                                    aria-label="Decrease students for this slot"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <input
                                    type="number"
                                    min={1}
                                    max={100}
                                    value={slot.maxStudents ?? 1}
                                    onChange={(e) =>
                                      updateSlotMaxStudents(
                                        index,
                                        parseInt(e.target.value, 10)
                                      )
                                    }
                                    aria-label={`${day} slot max students`}
                                    className="w-9 text-center text-[12px] font-black text-[#2a2026] bg-transparent outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSlotMaxStudents(
                                        index,
                                        (slot.maxStudents ?? 1) + 1
                                      )
                                    }
                                    className="w-5 h-5 rounded-md hover:bg-pink-50 text-[#2a2026] flex items-center justify-center cursor-pointer"
                                    aria-label="Increase students for this slot"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                  <span className="text-[10.5px] font-bold text-[#8b7e85] pr-1 whitespace-nowrap">
                                    {(slot.maxStudents ?? 1) === 1 ? "student" : "students"}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => removeSlot(index)}
                                  className="ml-auto p-1.5 rounded-full text-[#8b7e85] hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                                  title="Remove time slot"
                                  aria-label="Remove time slot"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              {issue && (
                                <p className="text-[11px] font-bold text-rose-500 pl-2">
                                  {issue}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Day Actions */}
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => addSlotForDay(day)}
                          className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-[#f14f98] hover:text-[#cf3478] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add another slot</span>
                        </button>

                        {isWeekday && (
                          <button
                            type="button"
                            onClick={() => copyDayToAllWeekdays(day)}
                            className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#8b7e85] hover:text-[#2a2026] cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            <span>
                              {copiedDay === day
                                ? "Copied to Mon–Fri!"
                                : "Copy to all weekdays"}
                            </span>
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Save Bar */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <p className="text-[11.5px] font-semibold text-[#8b7e85]">
          Students will see your available days and times on your mentor card.
        </p>

        <div className="flex items-center gap-2.5 shrink-0">
          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#f1e4e9] text-[#8b7e85] hover:text-[#2a2026] hover:bg-gray-50 text-[12.5px] font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveSchedule}
            disabled={saving || slotIssues.size > 0 || Boolean(capacityIssue)}
            className="inline-flex items-center gap-2 bg-[#f14f98] hover:bg-[#cf3478] text-white text-[13px] font-extrabold px-6 py-2.5 rounded-full transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Save Schedule &amp; Capacity</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
