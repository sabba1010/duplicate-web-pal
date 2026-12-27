import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Trash2,
  Upload,
  User,
  AlertCircle,
  RotateCcw,
  Sparkles,
  FileText,
  CalendarClock,
  Clock,
  Briefcase,
  Building2,
  GraduationCap,
  Award,
  Linkedin,
  Plus,
  X,
  ExternalLink,
} from "lucide-react";
import { API_BASE } from "../../lib/api";
import { MentorSidebar, MentorTabType } from "./MentorSidebar";
import { MentorHeader } from "./MentorHeader";
import {
  MentorAvailabilityView,
  AvailableSlot,
  MentorCapacity,
  CapacityUsage,
  DEFAULT_MENTOR_CAPACITY,
  formatTime12h,
} from "./MentorAvailabilityView";
import { MentorSessionsView } from "./MentorSessionsView";
import { MentorOverviewView } from "./MentorOverviewView";

interface MentorProfile {
  id?: string;
  _id?: string;
  name: string;
  username: string;
  email: string;
  role: string;
  avatar: string;
  bio: string;
  jobTitle: string;
  company: string;
  education: string;
  professionalExperience: string;
  expertise: string[];
  linkedinUrl: string;
  availableSlots: AvailableSlot[];
  timezone: string;
  mentorCapacity: MentorCapacity;
  status?: string;
}

const MAX_BIO_LENGTH = 500;
const MAX_EXPERIENCE_LENGTH = 1000;
const MAX_IMAGE_SIZE_MB = 5;

const SUGGESTED_EXPERTISE = [
  "STEM",
  "Software Engineering",
  "Product Management",
  "Business & Finance",
  "Medicine & Healthcare",
  "Law & Policy",
  "Design & Arts",
  "Scholarships",
  "College Essays",
  "Resume Review",
  "Interview Prep",
  "Leadership",
  "Research",
];

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  if (!password) return { score: 0, label: "", color: "bg-gray-200" };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: "Weak", color: "bg-rose-500" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-amber-400" };
  if (score === 3) return { score: 3, label: "Good", color: "bg-emerald-400" };
  return { score: 4, label: "Strong", color: "bg-emerald-600" };
}

export function MentorDashboard() {
  const [activeTab, setActiveTabState] = useState<MentorTabType>("Overview");
  const [pendingRequestsCount, setPendingRequestsCount] = useState<number>(0);
  const [capacityUsage, setCapacityUsage] = useState<CapacityUsage | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab") as MentorTabType | null;
    const gmeetParam = params.get("gmeet");
    if (
      gmeetParam ||
      tabParam === "Overview" ||
      tabParam === "Profile" ||
      tabParam === "Availability" ||
      tabParam === "Requests" ||
      tabParam === "Preview"
    ) {
      const targetTab: MentorTabType =
        tabParam &&
        ["Overview", "Profile", "Availability", "Requests", "Preview"].includes(tabParam)
          ? tabParam
          : "Requests";
      setActiveTabState(targetTab);
      localStorage.setItem("goc_mentor_tab", targetTab);
      return;
    }

    const saved = localStorage.getItem("goc_mentor_tab") as MentorTabType | null;
    if (
      saved === "Overview" ||
      saved === "Profile" ||
      saved === "Availability" ||
      saved === "Requests" ||
      saved === "Preview"
    ) {
      setActiveTabState(saved);
    }
  }, []);

  const setActiveTab = (tab: MentorTabType) => {
    setActiveTabState(tab);
    localStorage.setItem("goc_mentor_tab", tab);
  };

  // Profile state
  const [savedProfile, setSavedProfile] = useState<MentorProfile>({
    name: "",
    username: "",
    email: "",
    role: "mentor",
    avatar: "",
    bio: "",
    jobTitle: "",
    company: "",
    education: "",
    professionalExperience: "",
    expertise: [],
    linkedinUrl: "",
    availableSlots: [],
    timezone: "UTC",
    mentorCapacity: DEFAULT_MENTOR_CAPACITY,
    status: "Active",
  });
  const [form, setForm] = useState({
    name: "",
    bio: "",
    avatar: "",
    jobTitle: "",
    company: "",
    education: "",
    professionalExperience: "",
    expertise: [] as string[],
    linkedinUrl: "",
  });
  const [expertiseInput, setExpertiseInput] = useState("");

  // Password state (integrated inside Edit Profile)
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [hasToken, setHasToken] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const loadMentorProfile = async () => {
      const stored = localStorage.getItem("goc_user");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          const initial: MentorProfile = {
            id: parsed.id || parsed._id,
            _id: parsed._id || parsed.id,
            name: parsed.name || "",
            username: parsed.username || "",
            email: parsed.email || "",
            role: parsed.role || "mentor",
            avatar: parsed.avatar || "",
            bio: parsed.bio || "",
            jobTitle: parsed.jobTitle || "",
            company: parsed.company || "",
            education: parsed.education || "",
            professionalExperience: parsed.professionalExperience || "",
            expertise: Array.isArray(parsed.expertise) ? parsed.expertise : [],
            linkedinUrl: parsed.linkedinUrl || "",
            availableSlots: Array.isArray(parsed.availableSlots)
              ? parsed.availableSlots
              : [],
            timezone: parsed.timezone || "UTC",
            mentorCapacity: {
              ...DEFAULT_MENTOR_CAPACITY,
              ...(parsed.mentorCapacity || {}),
            },
            status: parsed.status || "Active",
          };
          setSavedProfile(initial);
          setForm({
            name: initial.name,
            bio: initial.bio,
            avatar: initial.avatar,
            jobTitle: initial.jobTitle,
            company: initial.company,
            education: initial.education,
            professionalExperience: initial.professionalExperience,
            expertise: initial.expertise,
            linkedinUrl: initial.linkedinUrl,
          });
        } catch {
          // ignore malformed localStorage
        }
      }

      const token = localStorage.getItem("goc_token");
      if (!token) {
        setHasToken(false);
        setLoadingProfile(false);
        return;
      }

      setHasToken(true);
      try {
        const profileRequest = fetch(`${API_BASE}/api/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const sessionsRequest = fetch(
          `${API_BASE}/api/mentorship/my-sessions`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        const res = await profileRequest;
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            const fresh: MentorProfile = {
              id: data.user._id || data.user.id,
              _id: data.user._id || data.user.id,
              name: data.user.name || "",
              username: data.user.username || "",
              email: data.user.email || "",
              role: data.user.role || "mentor",
              avatar: data.user.avatar || "",
              bio: data.user.bio || "",
              jobTitle: data.user.jobTitle || "",
              company: data.user.company || "",
              education: data.user.education || "",
              professionalExperience: data.user.professionalExperience || "",
              expertise: Array.isArray(data.user.expertise)
                ? data.user.expertise
                : [],
              linkedinUrl: data.user.linkedinUrl || "",
              availableSlots: Array.isArray(data.user.availableSlots)
                ? data.user.availableSlots
                : [],
              timezone: data.user.timezone || "UTC",
              mentorCapacity: {
                ...DEFAULT_MENTOR_CAPACITY,
                ...(data.user.mentorCapacity || {}),
              },
              status: data.user.status || "Active",
            };
            setSavedProfile(fresh);
            setForm({
              name: fresh.name,
              bio: fresh.bio,
              avatar: fresh.avatar,
              jobTitle: fresh.jobTitle,
              company: fresh.company,
              education: fresh.education,
              professionalExperience: fresh.professionalExperience,
              expertise: fresh.expertise,
              linkedinUrl: fresh.linkedinUrl,
            });
            localStorage.setItem("goc_user", JSON.stringify(data.user));
          }
        }

        // Also fetch pending mentorship session request count & live capacity usage
        const sessRes = await sessionsRequest;
        if (sessRes.ok) {
          const sessData = await sessRes.json();
          const pending = (sessData.sessions || []).filter(
            (s: any) => s.status === "Pending"
          ).length;
          setPendingRequestsCount(pending);
          if (sessData.capacityUsage) {
            setCapacityUsage(sessData.capacityUsage);
          }
        }
      } catch (err) {
        console.error("Failed to fetch mentor profile:", err);
      } finally {
        setLoadingProfile(false);
      }
    };

    loadMentorProfile();
  }, []);

  const hasProfileChanges =
    form.name !== savedProfile.name ||
    form.bio !== savedProfile.bio ||
    form.avatar !== savedProfile.avatar ||
    form.jobTitle !== savedProfile.jobTitle ||
    form.company !== savedProfile.company ||
    form.education !== savedProfile.education ||
    form.professionalExperience !== savedProfile.professionalExperience ||
    form.linkedinUrl !== savedProfile.linkedinUrl ||
    JSON.stringify(form.expertise) !== JSON.stringify(savedProfile.expertise);

  const addExpertiseTag = (rawTag: string) => {
    const clean = rawTag.trim();
    if (!clean) return;
    if (form.expertise.length >= 20) return;
    if (form.expertise.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setExpertiseInput("");
      return;
    }
    setForm((prev) => ({ ...prev, expertise: [...prev.expertise, clean] }));
    setExpertiseInput("");
    setError("");
  };

  const removeExpertiseTag = (tagToRemove: string) => {
    setForm((prev) => ({
      ...prev,
      expertise: prev.expertise.filter((t) => t !== tagToRemove),
    }));
    setError("");
  };

  const hasPasswordInput =
    passwordForm.currentPassword.length > 0 ||
    passwordForm.newPassword.length > 0 ||
    passwordForm.confirmPassword.length > 0;

  const hasUnsavedChanges = hasProfileChanges || hasPasswordInput;

  const handleLogout = () => {
    localStorage.removeItem("goc_user");
    localStorage.removeItem("goc_token");
    localStorage.removeItem("goc_mentor_tab");
    window.location.href = "/login";
  };

  const processImageFile = async (file: File) => {
    setError("");
    setSuccess("");

    if (!file.type.startsWith("image/")) {
      setError("Please choose a valid image file (JPG, PNG, WEBP, or GIF).");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      setError(`Image size must be under ${MAX_IMAGE_SIZE_MB}MB.`);
      return;
    }

    setUploadingImage(true);
    try {
      const token = localStorage.getItem("goc_token");
      if (!token) {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            setForm((prev) => ({ ...prev, avatar: reader.result as string }));
          }
          setUploadingImage(false);
        };
        reader.onerror = () => {
          setError("Could not read image file.");
          setUploadingImage(false);
        };
        reader.readAsDataURL(file);
        return;
      }

      const uploadData = new FormData();
      uploadData.append("image", file);

      const res = await fetch(`${API_BASE}/api/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: uploadData,
      });

      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.message || "Image upload failed");
      }

      const rawUrl: string = result.imageUrl || result.url || "";
      const finalUrl =
        rawUrl.startsWith("data:") || rawUrl.startsWith("http")
          ? rawUrl
          : `${API_BASE}${rawUrl}`;

      setForm((prev) => ({ ...prev, avatar: finalUrl }));
    } catch (err: any) {
      setError(err.message || "Failed to upload image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processImageFile(file);
  };

  const handleImageDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processImageFile(file);
    }
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const trimmedName = form.name.trim();
    const trimmedBio = form.bio.trim();
    const trimmedJobTitle = form.jobTitle.trim();
    const trimmedCompany = form.company.trim();
    const trimmedEducation = form.education.trim();
    const trimmedExperience = form.professionalExperience.trim();
    const trimmedLinkedin = form.linkedinUrl.trim();

    if (!trimmedName) {
      setError("Name is required.");
      return;
    }

    if (trimmedBio.length > MAX_BIO_LENGTH) {
      setError(`Biography must be ${MAX_BIO_LENGTH} characters or less.`);
      return;
    }

    if (trimmedExperience.length > MAX_EXPERIENCE_LENGTH) {
      setError(
        `Professional experience must be ${MAX_EXPERIENCE_LENGTH} characters or less.`
      );
      return;
    }

    let normalizedLinkedin = "";
    if (trimmedLinkedin) {
      normalizedLinkedin = /^https?:\/\//i.test(trimmedLinkedin)
        ? trimmedLinkedin
        : `https://${trimmedLinkedin}`;
      if (!/^https?:\/\/([a-z0-9-]+\.)*linkedin\.com(\/.*)?$/i.test(normalizedLinkedin)) {
        setError(
          "Please enter a valid LinkedIn profile URL (e.g. https://linkedin.com/in/your-name)."
        );
        return;
      }
    }

    // Validate password section only if user started filling it
    if (hasPasswordInput) {
      const { currentPassword, newPassword, confirmPassword } = passwordForm;
      if (!currentPassword || !newPassword || !confirmPassword) {
        setError("To change your password, please fill in Current, New, and Confirm Password.");
        return;
      }
      if (newPassword.length < 6) {
        setError("New password must be at least 6 characters long.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setError("New password and confirm password do not match.");
        return;
      }
      if (currentPassword === newPassword) {
        setError("New password must be different from your current password.");
        return;
      }
    }

    const token = localStorage.getItem("goc_token");
    if (!token) {
      if (hasPasswordInput) {
        setError(
          "You are using demo quick-login. Please sign in with your registered mentor email & password to change your password."
        );
        return;
      }
      const updatedDemo: MentorProfile = {
        ...savedProfile,
        name: trimmedName,
        bio: trimmedBio,
        avatar: form.avatar,
        jobTitle: trimmedJobTitle,
        company: trimmedCompany,
        education: trimmedEducation,
        professionalExperience: trimmedExperience,
        expertise: form.expertise,
        linkedinUrl: normalizedLinkedin,
      };
      setSavedProfile(updatedDemo);
      setForm({
        name: trimmedName,
        bio: trimmedBio,
        avatar: form.avatar,
        jobTitle: trimmedJobTitle,
        company: trimmedCompany,
        education: trimmedEducation,
        professionalExperience: trimmedExperience,
        expertise: form.expertise,
        linkedinUrl: normalizedLinkedin,
      });
      localStorage.setItem("goc_user", JSON.stringify(updatedDemo));
      window.dispatchEvent(new Event("goc_user_updated"));
      setSuccess(
        "Updated locally (demo mode). Log in with a registered mentor account to save to the database."
      );
      return;
    }

    setSaving(true);
    try {
      let passwordUpdated = false;
      let profileUpdated = false;

      // 1. Update password first if requested
      if (hasPasswordInput) {
        const pwRes = await fetch(`${API_BASE}/api/users/me/password`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            currentPassword: passwordForm.currentPassword,
            newPassword: passwordForm.newPassword,
          }),
        });
        const pwData = await pwRes.json();
        if (!pwRes.ok) {
          throw new Error(pwData.message || "Failed to update password");
        }
        passwordUpdated = true;
        setPasswordForm({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      }

      // 2. Update profile fields if changed (or if only Save was clicked)
      if (hasProfileChanges || !hasPasswordInput) {
        const res = await fetch(`${API_BASE}/api/users/me`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: trimmedName,
            bio: trimmedBio,
            avatar: form.avatar,
            jobTitle: trimmedJobTitle,
            company: trimmedCompany,
            education: trimmedEducation,
            professionalExperience: trimmedExperience,
            expertise: form.expertise,
            linkedinUrl: normalizedLinkedin,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || "Failed to update profile");
        }

        const updated: MentorProfile = {
          ...savedProfile,
          ...(data.user || {}),
          name: data.user?.name ?? trimmedName,
          bio: data.user?.bio ?? trimmedBio,
          avatar: data.user?.avatar ?? form.avatar,
          jobTitle: data.user?.jobTitle ?? trimmedJobTitle,
          company: data.user?.company ?? trimmedCompany,
          education: data.user?.education ?? trimmedEducation,
          professionalExperience:
            data.user?.professionalExperience ?? trimmedExperience,
          expertise: Array.isArray(data.user?.expertise)
            ? data.user.expertise
            : form.expertise,
          linkedinUrl: data.user?.linkedinUrl ?? normalizedLinkedin,
        };

        setSavedProfile(updated);
        setForm({
          name: updated.name,
          bio: updated.bio,
          avatar: updated.avatar,
          jobTitle: updated.jobTitle,
          company: updated.company,
          education: updated.education,
          professionalExperience: updated.professionalExperience,
          expertise: updated.expertise,
          linkedinUrl: updated.linkedinUrl,
        });

        localStorage.setItem("goc_user", JSON.stringify(data.user || updated));
        window.dispatchEvent(new Event("goc_user_updated"));
        profileUpdated = true;
      }

      if (profileUpdated && passwordUpdated) {
        setSuccess("Profile and password updated successfully!");
      } else if (passwordUpdated) {
        setSuccess("Password updated successfully!");
      } else {
        setSuccess("Profile updated successfully!");
      }
      setTimeout(() => setSuccess(""), 4500);
    } catch (err: any) {
      setError(err.message || "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetAll = () => {
    setForm({
      name: savedProfile.name,
      bio: savedProfile.bio,
      avatar: savedProfile.avatar,
      jobTitle: savedProfile.jobTitle,
      company: savedProfile.company,
      education: savedProfile.education,
      professionalExperience: savedProfile.professionalExperience,
      expertise: savedProfile.expertise,
      linkedinUrl: savedProfile.linkedinUrl,
    });
    setExpertiseInput("");
    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setError("");
    setSuccess("");
  };

  const strength = getPasswordStrength(passwordForm.newPassword);
  const passwordsMatch =
    passwordForm.confirmPassword.length > 0 &&
    passwordForm.newPassword === passwordForm.confirmPassword;

  // Unified Edit Profile View (Image + Name + Description + Password inside one card)
  const renderProfileView = () => (
    <div className="space-y-6 pb-8 max-w-[820px]">
      {!hasToken && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-[12px] font-bold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            You are viewing Mentor Dashboard in Demo Mode. Sign in with a real mentor account to permanently save profile &amp; password changes to the database.
          </span>
        </div>
      )}

      {/* Live Mentor Hero Card */}
      <div className="bg-gradient-to-r from-[#fff7fa] via-white to-[#fdf2f7] border border-[#f1e4e9] rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            {form.avatar ? (
              <img
                src={form.avatar}
                alt={form.name || "Mentor"}
                className="w-[72px] h-[72px] rounded-full object-cover border-2 border-[#f14f98]/40 shadow-sm"
              />
            ) : (
              <div className="w-[72px] h-[72px] rounded-full bg-gradient-to-br from-[#f14f98] to-[#cf3478] text-white flex items-center justify-center text-2xl font-black shadow-sm uppercase">
                {(form.name || "M")[0]}
              </div>
            )}
            <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#f14f98] bg-[#fde8f1] px-2.5 py-0.5 rounded-full">
                Mentor Profile
              </span>
              {hasUnsavedChanges && (
                <span className="text-[10px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                  Unsaved changes
                </span>
              )}
            </div>
            <h1 className="text-[20px] font-black text-[#2a2026] tracking-tight truncate">
              {form.name || "Mentor Name"}
            </h1>
            {(form.jobTitle || form.company) && (
              <p className="text-[12.5px] font-extrabold text-[#cf3478] truncate">
                {form.jobTitle}
                {form.jobTitle && form.company ? " at " : ""}
                {form.company}
              </p>
            )}
            <p className="text-[12px] font-semibold text-[#8b7e85] line-clamp-2 mt-0.5 max-w-xl">
              {form.bio || "Add your biography, role, education, and expertise so students can discover you."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("Availability")}
            className="px-4 py-2 rounded-full bg-[#f14f98] hover:bg-[#cf3478] text-white text-[12px] font-extrabold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>
              Availability
              {savedProfile.availableSlots.length > 0
                ? ` (${savedProfile.availableSlots.length})`
                : ""}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("Preview")}
            className="px-4 py-2 rounded-full border border-[#f1e4e9] bg-white hover:border-[#f14f98] text-[#cf3478] text-[12px] font-extrabold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Public Preview</span>
          </button>
        </div>
      </div>

      {/* Unified Edit Profile Card (Image, Name, Description & Password) */}
      <div className="bg-white border border-[#f1e4e9] rounded-[22px] overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-[#f1e4e9] bg-[#fff7fa]/60 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#fde8f1] text-[#f14f98] flex items-center justify-center shrink-0">
            <User className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-[15px] font-black text-[#2a2026] leading-tight">
              Edit Profile
            </h3>
            <p className="text-[11.5px] font-semibold text-[#8b7e85]">
              Update your photo, biography, career info, expertise, LinkedIn, and password
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveAll} className="p-6 space-y-6">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-[12px] font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12px] font-bold">
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {/* Profile Image Upload (Direct Upload + Drag & Drop) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingImage(true);
            }}
            onDragLeave={() => setIsDraggingImage(false)}
            onDrop={handleImageDrop}
            className={`p-4 rounded-[18px] border-2 border-dashed transition-colors space-y-3 ${isDraggingImage
              ? "bg-[#fde8f1]/70 border-[#f14f98]"
              : "bg-[#fff7fa]/70 border-[#f1d4e2]"
              }`}
          >
            <label className="block text-[12px] font-extrabold text-[#2a2026]">
              Profile Image
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div
                onClick={() => !uploadingImage && fileInputRef.current?.click()}
                className="relative w-[88px] h-[88px] shrink-0 cursor-pointer group"
                title="Click to upload profile photo"
              >
                {form.avatar ? (
                  <img
                    src={form.avatar}
                    alt={form.name || "Mentor"}
                    className="w-[88px] h-[88px] rounded-full object-cover border-2 border-[#f14f98]/40 bg-white group-hover:brightness-95 transition-all"
                  />
                ) : (
                  <div className="w-[88px] h-[88px] rounded-full bg-[#fde8f1] text-[#f14f98] flex items-center justify-center text-2xl font-black border-2 border-dashed border-[#f14f98]/40 uppercase group-hover:bg-[#fbd7e7] transition-colors">
                    {(form.name || "M")[0]}
                  </div>
                )}

                {uploadingImage && (
                  <div className="absolute inset-0 rounded-full bg-black/45 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}

                <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#f14f98] group-hover:bg-[#cf3478] text-white flex items-center justify-center shadow-md border-2 border-white transition-colors">
                  <Camera className="w-4 h-4" />
                </span>
              </div>

              <div className="flex-1 space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingImage}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f14f98] hover:bg-[#cf3478] text-white text-[12px] font-extrabold transition-colors shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingImage
                        ? "Uploading..."
                        : form.avatar
                          ? "Change Photo"
                          : "Upload Photo"}
                    </span>
                  </button>

                  {form.avatar && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, avatar: "" }));
                        setSuccess("");
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-rose-500 hover:bg-rose-50 text-[12px] font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] font-semibold text-[#8b7e85]">
                  Click to choose or drag &amp; drop a photo from your device (JPG, PNG, WEBP, GIF — max {MAX_IMAGE_SIZE_MB}MB).
                </p>
              </div>
            </div>
          </div>

          {/* Name & LinkedIn */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, name: e.target.value }));
                  setError("");
                }}
                placeholder="e.g. Dr. Sarah Jenkins"
                className="w-full text-[13.5px] font-bold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] px-4 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
              />
            </div>

            <div>
              <label className="text-[12px] font-extrabold text-[#2a2026] mb-1.5 flex items-center gap-1.5">
                <Linkedin className="w-3.5 h-3.5 text-[#0a66c2]" />
                <span>LinkedIn Profile</span>
              </label>
              <input
                type="text"
                value={form.linkedinUrl}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, linkedinUrl: e.target.value }));
                  setError("");
                }}
                placeholder="https://linkedin.com/in/your-profile"
                className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] px-4 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
              />
            </div>
          </div>

          {/* Job Title & Company */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[12px] font-extrabold text-[#2a2026] mb-1.5 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#f14f98]" />
                <span>Job Title</span>
              </label>
              <input
                type="text"
                value={form.jobTitle}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, jobTitle: e.target.value }));
                  setError("");
                }}
                placeholder="e.g. Senior Software Engineer"
                className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] px-4 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
              />
            </div>

            <div>
              <label className="text-[12px] font-extrabold text-[#2a2026] mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#f14f98]" />
                <span>Company / Organization</span>
              </label>
              <input
                type="text"
                value={form.company}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, company: e.target.value }));
                  setError("");
                }}
                placeholder="e.g. Google, Harvard Medical, Goldman Sachs"
                className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] px-4 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
              />
            </div>
          </div>

          {/* Education */}
          <div>
            <label className="text-[12px] font-extrabold text-[#2a2026] mb-1.5 flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-[#f14f98]" />
              <span>Education</span>
            </label>
            <input
              type="text"
              value={form.education}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, education: e.target.value }));
                setError("");
              }}
              placeholder="e.g. B.S. in Computer Science, Stanford University · MBA, Wharton"
              className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] px-4 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
            />
          </div>

          {/* Biography */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[12px] font-extrabold text-[#2a2026] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#f14f98]" />
                <span>Biography</span>
              </label>
              <span
                className={`text-[11px] font-bold ${
                  form.bio.length > MAX_BIO_LENGTH ? "text-rose-500" : "text-[#8b7e85]"
                }`}
              >
                {form.bio.length} / {MAX_BIO_LENGTH}
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={MAX_BIO_LENGTH}
              value={form.bio}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, bio: e.target.value }));
                setError("");
              }}
              placeholder="Introduce yourself to students — your story, passions, and what motivates you as a mentor..."
              className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[14px] px-4 py-3 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all resize-y placeholder:text-[#b4a6ae] leading-relaxed"
            />
          </div>

          {/* Professional Experience */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[12px] font-extrabold text-[#2a2026] flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-[#f14f98]" />
                <span>Professional Experience</span>
              </label>
              <span
                className={`text-[11px] font-bold ${
                  form.professionalExperience.length > MAX_EXPERIENCE_LENGTH
                    ? "text-rose-500"
                    : "text-[#8b7e85]"
                }`}
              >
                {form.professionalExperience.length} / {MAX_EXPERIENCE_LENGTH}
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={MAX_EXPERIENCE_LENGTH}
              value={form.professionalExperience}
              onChange={(e) => {
                setForm((prev) => ({
                  ...prev,
                  professionalExperience: e.target.value,
                }));
                setError("");
              }}
              placeholder="Share your career journey, key roles, industries, notable projects, or mentoring experience..."
              className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[14px] px-4 py-3 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all resize-y placeholder:text-[#b4a6ae] leading-relaxed"
            />
          </div>

          {/* Expertise Tags */}
          <div className="p-4 rounded-[18px] bg-[#fff7fa]/70 border border-[#f1e4e9] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[12px] font-extrabold text-[#2a2026] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#f14f98]" />
                <span>Expertise</span>
              </label>
              <span className="text-[11px] font-bold text-[#8b7e85]">
                {form.expertise.length} / 20 skills
              </span>
            </div>

            {form.expertise.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {form.expertise.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f14f98] text-white text-[11.5px] font-extrabold shadow-2xs"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() => removeExpertiseTag(tag)}
                      className="hover:bg-white/20 rounded-full p-0.5 cursor-pointer"
                      aria-label={`Remove ${tag}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={expertiseInput}
                onChange={(e) => setExpertiseInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addExpertiseTag(expertiseInput);
                  }
                }}
                placeholder="Type an expertise (e.g. Data Science, Essay Editing) & press Enter"
                className="flex-1 text-[12.5px] font-semibold text-[#2a2026] bg-white border border-[#f1e4e9] rounded-[12px] px-3.5 py-2 outline-none focus:border-[#f14f98]"
              />
              <button
                type="button"
                onClick={() => addExpertiseTag(expertiseInput)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-[12px] bg-[#2a2026] hover:bg-[#1a1317] text-white text-[12px] font-extrabold transition-colors cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {SUGGESTED_EXPERTISE.filter(
                (s) => !form.expertise.some((e) => e.toLowerCase() === s.toLowerCase())
              ).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => addExpertiseTag(suggestion)}
                  className="text-[11px] font-bold text-[#8b7e85] hover:text-[#cf3478] bg-white border border-[#f1e4e9] hover:border-[#f14f98] px-2.5 py-1 rounded-full transition-colors cursor-pointer"
                >
                  + {suggestion}
                </button>
              ))}
            </div>
          </div>

          {/* Change Password Section (inside Edit Profile) */}
          <div className="pt-5 border-t border-[#f1e4e9] space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-[#fde8f1] text-[#f14f98] flex items-center justify-center shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h4 className="text-[13.5px] font-black text-[#2a2026] leading-tight">
                    Change Password
                  </h4>
                  <p className="text-[11px] font-semibold text-[#8b7e85]">
                    Leave blank if you don&apos;t want to change your password
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Current Password */}
              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPw ? "text" : "password"}
                    value={passwordForm.currentPassword}
                    onChange={(e) => {
                      setPasswordForm((prev) => ({
                        ...prev,
                        currentPassword: e.target.value,
                      }));
                      setError("");
                    }}
                    placeholder="Current password"
                    autoComplete="current-password"
                    className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] pl-3.5 pr-9 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    className="absolute inset-y-0 right-0 px-2.5 text-[#8b7e85] hover:text-[#f14f98] transition-colors cursor-pointer"
                    aria-label={showCurrentPw ? "Hide current password" : "Show current password"}
                  >
                    {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    value={passwordForm.newPassword}
                    onChange={(e) => {
                      setPasswordForm((prev) => ({
                        ...prev,
                        newPassword: e.target.value,
                      }));
                      setError("");
                    }}
                    placeholder="Min 6 characters"
                    autoComplete="new-password"
                    className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] pl-3.5 pr-9 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    className="absolute inset-y-0 right-0 px-2.5 text-[#8b7e85] hover:text-[#f14f98] transition-colors cursor-pointer"
                    aria-label={showNewPw ? "Hide new password" : "Show new password"}
                  >
                    {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {passwordForm.newPassword && (
                  <div className="mt-1.5 space-y-1">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full transition-colors ${strength.score >= step ? strength.color : "bg-[#f1e4e9]"
                            }`}
                        />
                      ))}
                    </div>
                    <div className="text-[10.5px] font-bold text-[#8b7e85]">
                      Strength: <span className="text-[#2a2026]">{strength.label}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm New Password */}
              <div>
                <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPw ? "text" : "password"}
                    value={passwordForm.confirmPassword}
                    onChange={(e) => {
                      setPasswordForm((prev) => ({
                        ...prev,
                        confirmPassword: e.target.value,
                      }));
                      setError("");
                    }}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] pl-3.5 pr-9 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((v) => !v)}
                    className="absolute inset-y-0 right-0 px-2.5 text-[#8b7e85] hover:text-[#f14f98] transition-colors cursor-pointer"
                    aria-label={showConfirmPw ? "Hide confirm password" : "Show confirm password"}
                  >
                    {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {passwordForm.confirmPassword && (
                  <p
                    className={`mt-1 text-[10.5px] font-bold ${passwordsMatch ? "text-emerald-600" : "text-rose-500"
                      }`}
                  >
                    {passwordsMatch ? "Passwords match" : "Passwords do not match"}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#f9f0f5]">
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#f1e4e9] text-[#8b7e85] hover:text-[#2a2026] hover:bg-gray-50 text-[12.5px] font-bold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
            <button
              type="submit"
              disabled={saving || uploadingImage}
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
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  // Public Student-Facing Card Preview
  const renderPreviewView = () => {
    const previewAvatar =
      form.avatar ||
      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
        form.name || "Mentor"
      )}`;

    return (
      <div className="space-y-6 pb-8 max-w-[780px]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#f1e4e9] pb-4">
          <div>
            <h1 className="text-[22px] font-black text-[#2a2026] tracking-tight">
              Public Mentor Preview
            </h1>
            <p className="text-[12.5px] text-[#8b7e85] font-semibold mt-0.5">
              This is how students see your profile card in the GOC Mentors directory.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("Profile")}
            className="px-4 py-2 rounded-full bg-[#f14f98] hover:bg-[#cf3478] text-white text-[12px] font-extrabold transition-colors cursor-pointer self-start sm:self-auto"
          >
            Back to Edit Profile
          </button>
        </div>

        <div className="bg-[#fff7fa]/60 border border-[#f1e4e9] rounded-[24px] p-6 sm:p-10 flex justify-center">
          <div className="w-full max-w-[460px] border border-[#f1e4e9] rounded-[22px] bg-white p-6 shadow-md flex flex-col">
            <div className="flex gap-4 items-start mb-4">
              <img
                src={previewAvatar}
                alt={form.name || "Mentor"}
                className="w-16 h-16 rounded-full object-cover shrink-0 border-2 border-[#fde8f1]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[16px] font-black text-[#2a2026] truncate">
                      {form.name || "Your Mentor Name"}
                    </div>
                    {(form.jobTitle || form.company) && (
                      <div className="text-[12px] font-extrabold text-[#cf3478] truncate">
                        {form.jobTitle}
                        {form.jobTitle && form.company ? " · " : ""}
                        {form.company}
                      </div>
                    )}
                  </div>
                  {form.linkedinUrl && (
                    <a
                      href={
                        /^https?:\/\//i.test(form.linkedinUrl)
                          ? form.linkedinUrl
                          : `https://${form.linkedinUrl}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e8f3ff] text-[#0a66c2] hover:bg-[#0a66c2] hover:text-white text-[10.5px] font-extrabold transition-colors shrink-0"
                    >
                      <Linkedin className="w-3 h-3" />
                      <span>LinkedIn</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
                <div className="inline-flex items-center gap-1 mt-1.5 text-[10px] font-black uppercase tracking-wider text-[#f14f98] bg-[#fff7fa] border border-[#fde8f1] px-2.5 py-0.5 rounded-full">
                  <Sparkles className="w-2.5 h-2.5" />
                  MENTOR
                </div>
              </div>
            </div>

            <p className="text-[13px] font-semibold text-[#6b5e65] leading-relaxed mb-4 whitespace-pre-line">
              {form.bio ||
                "No biography added yet. Go to Edit Profile to introduce yourself to students."}
            </p>

            {/* Education & Experience */}
            {(form.education || form.professionalExperience) && (
              <div className="mb-4 pt-3 border-t border-[#f9f0f5] space-y-2.5 text-[12px]">
                {form.education && (
                  <div className="flex items-start gap-2">
                    <GraduationCap className="w-4 h-4 text-[#f14f98] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
                        Education
                      </div>
                      <div className="font-bold text-[#2a2026]">{form.education}</div>
                    </div>
                  </div>
                )}
                {form.professionalExperience && (
                  <div className="flex items-start gap-2">
                    <Award className="w-4 h-4 text-[#f14f98] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
                        Professional Experience
                      </div>
                      <p className="font-semibold text-[#6b5e65] whitespace-pre-line leading-relaxed">
                        {form.professionalExperience}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Expertise Chips */}
            {form.expertise.length > 0 && (
              <div className="mb-4 pt-3 border-t border-[#f9f0f5] space-y-1.5">
                <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#8b7e85]">
                  Expertise
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {form.expertise.map((skill) => (
                    <span
                      key={skill}
                      className="text-[10.5px] font-extrabold text-[#f14f98] bg-[#fff7fa] border border-[#fde8f1] px-2.5 py-0.5 rounded-full"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Available Time Slots Preview */}
            <div className="mb-4 pt-3 border-t border-[#f9f0f5] space-y-2">
              <div className="flex items-center justify-between text-[11px] font-extrabold text-[#2a2026]">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#f14f98]" />
                  Available Time Slots
                </span>
                {savedProfile.timezone && (
                  <span className="text-[10px] font-bold text-[#8b7e85]">
                    {savedProfile.timezone}
                  </span>
                )}
              </div>
              {savedProfile.availableSlots.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setActiveTab("Availability")}
                  className="text-[11px] font-bold text-[#f14f98] hover:underline cursor-pointer"
                >
                  + Set your weekly availability schedule
                </button>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {savedProfile.availableSlots.map((slot, idx) => (
                    <span
                      key={idx}
                      className="text-[10.5px] font-bold text-[#cf3478] bg-[#fff7fa] border border-[#fde8f1] px-2.5 py-1 rounded-full"
                    >
                      {slot.day.slice(0, 3)}: {formatTime12h(slot.startTime)} –{" "}
                      {formatTime12h(slot.endTime)} (
                      {(slot.maxStudents ?? 1) === 1
                        ? "1:1"
                        : `${slot.maxStudents} seats`}
                      )
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-auto pt-3 border-t border-[#f9f0f5] space-y-2">
              <div className="flex flex-wrap gap-1.5 text-[10px] font-bold text-[#8b7e85]">
                <span className="bg-gray-50 border border-[#f1e4e9] px-2 py-0.5 rounded-full">
                  {savedProfile.mentorCapacity.maxSessionsPerDay > 0
                    ? `Max ${savedProfile.mentorCapacity.maxSessionsPerDay}/day`
                    : "Unlimited/day"}
                </span>
                <span className="bg-gray-50 border border-[#f1e4e9] px-2 py-0.5 rounded-full">
                  {savedProfile.mentorCapacity.maxSessionsPerWeek > 0
                    ? `Max ${savedProfile.mentorCapacity.maxSessionsPerWeek}/week`
                    : "Unlimited/week"}
                </span>
                <span className="bg-gray-50 border border-[#f1e4e9] px-2 py-0.5 rounded-full">
                  {savedProfile.mentorCapacity.maxActiveStudents > 0
                    ? `Max ${savedProfile.mentorCapacity.maxActiveStudents} students`
                    : "Unlimited students"}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-[#8b7e85]">
                <span>@{savedProfile.username || "mentor"}</span>
                <span
                  className={
                    savedProfile.mentorCapacity.acceptingBookings &&
                    savedProfile.availableSlots.length > 0
                      ? "text-emerald-600"
                      : "text-rose-500"
                  }
                >
                  {!savedProfile.mentorCapacity.acceptingBookings
                    ? "Bookings Paused"
                    : savedProfile.availableSlots.length > 0
                      ? "Accepting Bookings"
                      : "Schedule not set"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen font-sans antialiased bg-white">
      <div className="flex-1 p-4 max-w-[1536px] w-full mx-auto">
        <div className="grid grid-cols-1 xl:grid-cols-[200px_1fr] gap-3 items-start min-h-[calc(100vh-2rem)]">
          {/* Left Sidebar */}
          <div>
            <MentorSidebar
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              mentor={{
                name: form.name || savedProfile.name,
                email: savedProfile.email,
                avatar: form.avatar || savedProfile.avatar,
              }}
              slotsCount={savedProfile.availableSlots.length}
              pendingRequestsCount={pendingRequestsCount}
              onLogout={handleLogout}
            />
          </div>

          {/* Main Content */}
          <main className="bg-white rounded-[18px] border border-pink-100 shadow-sm flex flex-col min-w-0 xl:h-[calc(100vh-2rem)]">
            <MentorHeader
              mentor={{
                name: form.name || savedProfile.name,
                username: savedProfile.username,
                avatar: form.avatar || savedProfile.avatar,
              }}
              onLogout={handleLogout}
            />

            <div className="flex-1 overflow-y-auto px-[22px] pb-[24px] bg-white">
              {loadingProfile ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3 text-[#8b7e85]">
                  <Loader2 className="w-7 h-7 text-[#f14f98] animate-spin" />
                  <span className="text-[13px] font-bold">
                    Loading mentor dashboard...
                  </span>
                </div>
              ) : (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: "easeInOut" }}
                  >
                    {activeTab === "Overview" && (
                      <MentorOverviewView
                        mentor={{
                          name: form.name || savedProfile.name,
                          avatar: form.avatar || savedProfile.avatar,
                          jobTitle: form.jobTitle || savedProfile.jobTitle,
                          company: form.company || savedProfile.company,
                          availableSlots: savedProfile.availableSlots,
                          mentorCapacity: savedProfile.mentorCapacity,
                        }}
                        hasToken={hasToken}
                        onNavigate={setActiveTab}
                        onPendingCountChange={setPendingRequestsCount}
                        onCapacityUsageChange={setCapacityUsage}
                      />
                    )}
                    {activeTab === "Profile" && renderProfileView()}
                    {activeTab === "Availability" && (
                      <MentorAvailabilityView
                        initialSlots={savedProfile.availableSlots}
                        initialTimezone={savedProfile.timezone}
                        initialCapacity={savedProfile.mentorCapacity}
                        capacityUsage={capacityUsage}
                        hasToken={hasToken}
                        onSaved={(
                          updatedSlots,
                          updatedTimezone,
                          updatedCapacity,
                          updatedUser
                        ) => {
                          const nextProfile: MentorProfile = {
                            ...savedProfile,
                            ...(updatedUser || {}),
                            availableSlots: updatedSlots,
                            timezone: updatedTimezone,
                            mentorCapacity: updatedCapacity,
                          };
                          setSavedProfile(nextProfile);
                          localStorage.setItem(
                            "goc_user",
                            JSON.stringify(updatedUser || nextProfile)
                          );
                          window.dispatchEvent(new Event("goc_user_updated"));
                        }}
                      />
                    )}
                    {activeTab === "Requests" && (
                      <MentorSessionsView
                        hasToken={hasToken}
                        availableSlots={savedProfile.availableSlots}
                        onPendingCountChange={setPendingRequestsCount}
                        onCapacityUsageChange={setCapacityUsage}
                      />
                    )}
                    {activeTab === "Preview" && renderPreviewView()}
                  </motion.div>
                </AnimatePresence>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
