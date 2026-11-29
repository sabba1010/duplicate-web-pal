import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  AlertCircle,
  Link as LinkIcon,
  RotateCcw,
  Sparkles,
  FileText,
  Mail,
} from "lucide-react";
import { API_BASE } from "../../lib/api";
import { MentorSidebar, MentorTabType } from "./MentorSidebar";
import { MentorHeader } from "./MentorHeader";

interface MentorProfile {
  id?: string;
  _id?: string;
  name: string;
  username: string;
  email: string;
  role: string;
  avatar: string;
  bio: string;
  status?: string;
}

const MAX_BIO_LENGTH = 500;
const MAX_IMAGE_SIZE_MB = 5;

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
  const [activeTab, setActiveTabState] = useState<MentorTabType>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("goc_mentor_tab") as MentorTabType | null;
      if (saved === "Profile" || saved === "Security" || saved === "Preview") {
        return saved;
      }
    }
    return "Profile";
  });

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
    status: "Active",
  });
  const [form, setForm] = useState({
    name: "",
    bio: "",
    avatar: "",
  });

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [hasToken, setHasToken] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Password state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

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
            status: parsed.status || "Active",
          };
          setSavedProfile(initial);
          setForm({
            name: initial.name,
            bio: initial.bio,
            avatar: initial.avatar,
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
        const res = await fetch(`${API_BASE}/api/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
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
              status: data.user.status || "Active",
            };
            setSavedProfile(fresh);
            setForm({
              name: fresh.name,
              bio: fresh.bio,
              avatar: fresh.avatar,
            });
            localStorage.setItem("goc_user", JSON.stringify(data.user));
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

  const hasUnsavedChanges =
    form.name !== savedProfile.name ||
    form.bio !== savedProfile.bio ||
    form.avatar !== savedProfile.avatar;

  const handleLogout = () => {
    localStorage.removeItem("goc_user");
    localStorage.removeItem("goc_token");
    localStorage.removeItem("goc_mentor_tab");
    window.location.href = "/login";
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setProfileError("");
    setProfileSuccess("");

    if (!file.type.startsWith("image/")) {
      setProfileError("Please choose a valid image file (JPG, PNG, WEBP, or GIF).");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      setProfileError(`Image size must be under ${MAX_IMAGE_SIZE_MB}MB.`);
      return;
    }

    setUploadingImage(true);
    try {
      const token = localStorage.getItem("goc_token");
      if (!token) {
        // Demo mode fallback: read locally as Data URL
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            setForm((prev) => ({ ...prev, avatar: reader.result as string }));
          }
          setUploadingImage(false);
        };
        reader.onerror = () => {
          setProfileError("Could not read image file.");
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
      setProfileError(err.message || "Failed to upload image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");

    const trimmedName = form.name.trim();
    const trimmedBio = form.bio.trim();

    if (!trimmedName) {
      setProfileError("Name is required.");
      return;
    }

    if (trimmedBio.length > MAX_BIO_LENGTH) {
      setProfileError(`Description must be ${MAX_BIO_LENGTH} characters or less.`);
      return;
    }

    const token = localStorage.getItem("goc_token");
    if (!token) {
      // Demo mode local save
      const updatedDemo: MentorProfile = {
        ...savedProfile,
        name: trimmedName,
        bio: trimmedBio,
        avatar: form.avatar,
      };
      setSavedProfile(updatedDemo);
      setForm({ name: trimmedName, bio: trimmedBio, avatar: form.avatar });
      localStorage.setItem("goc_user", JSON.stringify(updatedDemo));
      window.dispatchEvent(new Event("goc_user_updated"));
      setProfileSuccess(
        "Updated locally (demo mode). Log in with a registered mentor account to save to the database."
      );
      return;
    }

    setSavingProfile(true);
    try {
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
      };

      setSavedProfile(updated);
      setForm({
        name: updated.name,
        bio: updated.bio,
        avatar: updated.avatar,
      });

      localStorage.setItem("goc_user", JSON.stringify(data.user || updated));
      window.dispatchEvent(new Event("goc_user_updated"));
      setProfileSuccess("Profile updated successfully!");
      setTimeout(() => setProfileSuccess(""), 4000);
    } catch (err: any) {
      setProfileError(err.message || "Could not save profile changes.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResetProfile = () => {
    setForm({
      name: savedProfile.name,
      bio: savedProfile.bio,
      avatar: savedProfile.avatar,
    });
    setProfileError("");
    setProfileSuccess("");
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    const { currentPassword, newPassword, confirmPassword } = passwordForm;

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirm password do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError("New password must be different from your current password.");
      return;
    }

    const token = localStorage.getItem("goc_token");
    if (!token) {
      setPasswordError(
        "You are using demo quick-login. Please sign in with your registered mentor email & password to change your password."
      );
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch(`${API_BASE}/api/users/me/password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to update password");
      }

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setPasswordSuccess("Password updated successfully!");
      setTimeout(() => setPasswordSuccess(""), 4500);
    } catch (err: any) {
      setPasswordError(err.message || "Could not update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const strength = getPasswordStrength(passwordForm.newPassword);
  const passwordsMatch =
    passwordForm.confirmPassword.length > 0 &&
    passwordForm.newPassword === passwordForm.confirmPassword;

  // Shared Password Card UI (used in both Profile overview and Security tab)
  const renderPasswordCard = (fullWidth = false) => (
    <div
      className={`bg-white border border-[#f1e4e9] rounded-[22px] overflow-hidden shadow-xs ${
        fullWidth ? "max-w-[640px]" : ""
      }`}
    >
      <div className="px-6 py-4 border-b border-[#f1e4e9] bg-[#fff7fa]/60 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-full bg-[#fde8f1] text-[#f14f98] flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-[14.5px] font-black text-[#2a2026] leading-tight">
            Change Password
          </h3>
          <p className="text-[11.5px] font-semibold text-[#8b7e85]">
            Update your login password to keep your account secure
          </p>
        </div>
      </div>

      <form onSubmit={handleChangePassword} className="p-6 space-y-4">
        {passwordError && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-[12px] font-bold">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{passwordError}</span>
          </div>
        )}

        {passwordSuccess && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12px] font-bold">
            <Check className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{passwordSuccess}</span>
          </div>
        )}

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
                setPasswordError("");
              }}
              placeholder="Enter current password"
              autoComplete="current-password"
              className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] pl-3.5 pr-10 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
            />
            <button
              type="button"
              onClick={() => setShowCurrentPw((v) => !v)}
              className="absolute inset-y-0 right-0 px-3 text-[#8b7e85] hover:text-[#f14f98] transition-colors cursor-pointer"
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
                setPasswordError("");
              }}
              placeholder="Minimum 6 characters"
              autoComplete="new-password"
              className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] pl-3.5 pr-10 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
            />
            <button
              type="button"
              onClick={() => setShowNewPw((v) => !v)}
              className="absolute inset-y-0 right-0 px-3 text-[#8b7e85] hover:text-[#f14f98] transition-colors cursor-pointer"
              aria-label={showNewPw ? "Hide new password" : "Show new password"}
            >
              {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {passwordForm.newPassword && (
            <div className="mt-2 space-y-1">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      strength.score >= step ? strength.color : "bg-[#f1e4e9]"
                    }`}
                  />
                ))}
              </div>
              <div className="text-[11px] font-bold text-[#8b7e85]">
                Strength:{" "}
                <span className="text-[#2a2026]">{strength.label}</span>
              </div>
            </div>
          )}
        </div>

        {/* Confirm New Password */}
        <div>
          <label className="block text-[12px] font-extrabold text-[#2a2026] mb-1.5">
            Confirm New Password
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
                setPasswordError("");
              }}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] pl-3.5 pr-10 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPw((v) => !v)}
              className="absolute inset-y-0 right-0 px-3 text-[#8b7e85] hover:text-[#f14f98] transition-colors cursor-pointer"
              aria-label={showConfirmPw ? "Hide confirm password" : "Show confirm password"}
            >
              {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {passwordForm.confirmPassword && (
            <p
              className={`mt-1 text-[11px] font-bold ${
                passwordsMatch ? "text-emerald-600" : "text-rose-500"
              }`}
            >
              {passwordsMatch ? "Passwords match" : "Passwords do not match"}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={savingPassword}
          className="w-full mt-2 bg-[#2a2026] hover:bg-[#1a1317] text-white text-[13px] font-extrabold py-2.5 px-5 rounded-full transition-colors shadow-xs disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
        >
          {savingPassword ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Updating Password...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>Update Password</span>
            </>
          )}
        </button>
      </form>
    </div>
  );

  // Profile Edit View (Image + Name + Description + Password side-by-side)
  const renderProfileView = () => (
    <div className="space-y-6 pb-8">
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
            <p className="text-[12.5px] font-semibold text-[#8b7e85] line-clamp-2 mt-0.5 max-w-xl">
              {form.bio || "Add a short description so students can learn about your experience and how you mentor."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab("Preview")}
          className="px-4 py-2 rounded-full border border-[#f1e4e9] bg-white hover:border-[#f14f98] text-[#cf3478] text-[12px] font-extrabold transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Public Preview</span>
        </button>
      </div>

      {/* Main Grid: Edit Profile + Change Password */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Edit Profile (Image, Name, Description) */}
        <div className="lg:col-span-7 bg-white border border-[#f1e4e9] rounded-[22px] overflow-hidden shadow-xs">
          <div className="px-6 py-4 border-b border-[#f1e4e9] bg-[#fff7fa]/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#fde8f1] text-[#f14f98] flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[14.5px] font-black text-[#2a2026] leading-tight">
                  Profile Information
                </h3>
                <p className="text-[11.5px] font-semibold text-[#8b7e85]">
                  Edit your profile photo, display name, and description
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="p-6 space-y-5">
            {profileError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-[12px] font-bold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{profileError}</span>
              </div>
            )}

            {profileSuccess && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12px] font-bold">
                <Check className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{profileSuccess}</span>
              </div>
            )}

            {/* Profile Image Upload */}
            <div className="p-4 rounded-[18px] bg-[#fff7fa]/70 border border-[#f1e4e9] space-y-3">
              <label className="block text-[12px] font-extrabold text-[#2a2026]">
                Profile Image
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="relative w-[84px] h-[84px] shrink-0">
                  {form.avatar ? (
                    <img
                      src={form.avatar}
                      alt={form.name || "Mentor"}
                      className="w-[84px] h-[84px] rounded-full object-cover border-2 border-[#f14f98]/40 bg-white"
                    />
                  ) : (
                    <div className="w-[84px] h-[84px] rounded-full bg-[#fde8f1] text-[#f14f98] flex items-center justify-center text-2xl font-black border-2 border-dashed border-[#f14f98]/40 uppercase">
                      {(form.name || "M")[0]}
                    </div>
                  )}

                  {uploadingImage && (
                    <div className="absolute inset-0 rounded-full bg-black/45 flex items-center justify-center">
                      <Loader2 className="w-6 h-6 text-white animate-spin" />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingImage}
                    className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#f14f98] hover:bg-[#cf3478] text-white flex items-center justify-center shadow-md border-2 border-white transition-colors cursor-pointer disabled:opacity-50"
                    title="Upload new image"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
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
                      <span>{uploadingImage ? "Uploading..." : "Upload Image"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowUrlInput((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#f1e4e9] hover:border-[#f14f98] text-[#2a2026] text-[12px] font-bold transition-colors cursor-pointer"
                    >
                      <LinkIcon className="w-3.5 h-3.5 text-[#f14f98]" />
                      <span>Image URL</span>
                    </button>

                    {form.avatar && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm((prev) => ({ ...prev, avatar: "" }));
                          setProfileSuccess("");
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-rose-500 hover:bg-rose-50 text-[12px] font-bold transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold text-[#8b7e85]">
                    JPG, PNG, WEBP, or GIF. Max size {MAX_IMAGE_SIZE_MB}MB.
                  </p>
                </div>
              </div>

              {showUrlInput && (
                <div className="pt-2">
                  <input
                    type="url"
                    value={form.avatar.startsWith("data:") ? "" : form.avatar}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, avatar: e.target.value }))
                    }
                    placeholder="https://example.com/your-photo.jpg"
                    className="w-full text-[12.5px] font-semibold text-[#2a2026] bg-white border border-[#f1e4e9] rounded-[12px] px-3.5 py-2 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
                  />
                </div>
              )}
            </div>

            {/* Name */}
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
                  setProfileError("");
                }}
                placeholder="e.g. Dr. Sarah Jenkins"
                className="w-full text-[13.5px] font-bold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[12px] px-4 py-2.5 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all placeholder:text-[#b4a6ae]"
              />
            </div>

            {/* Description / Bio */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[12px] font-extrabold text-[#2a2026] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#f14f98]" />
                  <span>Description</span>
                </label>
                <span
                  className={`text-[11px] font-bold ${
                    form.bio.length > MAX_BIO_LENGTH
                      ? "text-rose-500"
                      : "text-[#8b7e85]"
                  }`}
                >
                  {form.bio.length} / {MAX_BIO_LENGTH}
                </span>
              </div>
              <textarea
                rows={5}
                maxLength={MAX_BIO_LENGTH}
                value={form.bio}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, bio: e.target.value }));
                  setProfileError("");
                }}
                placeholder="Write a short description about yourself, your field, achievements, and how you help students..."
                className="w-full text-[13px] font-semibold text-[#2a2026] bg-[#fff7fa] border border-[#f1e4e9] rounded-[14px] px-4 py-3 outline-none focus:border-[#f14f98] focus:ring-2 focus:ring-[#f14f98]/15 transition-all resize-y placeholder:text-[#b4a6ae] leading-relaxed"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#f9f0f5]">
              {hasUnsavedChanges && (
                <button
                  type="button"
                  onClick={handleResetProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#f1e4e9] text-[#8b7e85] hover:text-[#2a2026] hover:bg-gray-50 text-[12.5px] font-bold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="submit"
                disabled={savingProfile || uploadingImage}
                className="inline-flex items-center gap-2 bg-[#f14f98] hover:bg-[#cf3478] text-white text-[13px] font-extrabold px-6 py-2.5 rounded-full transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {savingProfile ? (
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

        {/* Right: Password Card */}
        <div className="lg:col-span-5">{renderPasswordCard(false)}</div>
      </div>
    </div>
  );

  // Security Focused View
  const renderSecurityView = () => (
    <div className="space-y-6 pb-8">
      <div className="border-b border-[#f1e4e9] pb-4">
        <h1 className="text-[22px] font-black text-[#2a2026] tracking-tight">
          Password &amp; Security
        </h1>
        <p className="text-[12.5px] text-[#8b7e85] font-semibold mt-0.5">
          Manage your mentor account credentials and security settings.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">{renderPasswordCard(true)}</div>

        <div className="lg:col-span-5 bg-white border border-[#f1e4e9] rounded-[22px] p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#fde8f1] text-[#f14f98] flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <h3 className="text-[14.5px] font-black text-[#2a2026]">
              Account Details
            </h3>
          </div>

          <div className="divide-y divide-[#f9f0f5] text-[12.5px]">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="font-bold text-[#8b7e85]">Email</span>
              <span className="font-extrabold text-[#2a2026] truncate">
                {savedProfile.email || "—"}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="font-bold text-[#8b7e85]">Username</span>
              <span className="font-extrabold text-[#2a2026]">
                {savedProfile.username ? `@${savedProfile.username}` : "—"}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="font-bold text-[#8b7e85]">Role</span>
              <span className="text-[10.5px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#fde8f1] text-[#cf3478]">
                Mentor
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="font-bold text-[#8b7e85]">Account Status</span>
              <span className="font-extrabold text-emerald-600">
                {savedProfile.status || "Active"}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#fff7fa] border border-[#fde8f1] text-[11.5px] font-semibold text-[#8b7e85] leading-relaxed">
            <strong className="text-[#2a2026]">Password Tip:</strong> Use at least 8–10 characters mixing uppercase, lowercase, numbers, and symbols for a strong password.
          </div>
        </div>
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
          <div className="w-full max-w-[340px] border border-[#f1e4e9] rounded-[22px] bg-white p-6 shadow-md flex flex-col">
            <div className="flex gap-4 items-center mb-4">
              <img
                src={previewAvatar}
                alt={form.name || "Mentor"}
                className="w-16 h-16 rounded-full object-cover shrink-0 border-2 border-[#fde8f1]"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[16px] font-black text-[#2a2026] truncate">
                  {form.name || "Your Mentor Name"}
                </div>
                <div className="inline-flex items-center gap-1 mt-1 text-[10px] font-black uppercase tracking-wider text-[#f14f98] bg-[#fff7fa] border border-[#fde8f1] px-2.5 py-0.5 rounded-full">
                  <Sparkles className="w-2.5 h-2.5" />
                  MENTOR
                </div>
              </div>
            </div>

            <p className="text-[13px] font-semibold text-[#6b5e65] leading-relaxed mb-5 whitespace-pre-line">
              {form.bio ||
                "No description added yet. Go to Edit Profile to introduce yourself to students."}
            </p>

            <div className="mt-auto pt-3 border-t border-[#f9f0f5] flex items-center justify-between text-[11px] font-bold text-[#8b7e85]">
              <span>@{savedProfile.username || "mentor"}</span>
              <span className="text-emerald-600">Available</span>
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
                    {activeTab === "Profile" && renderProfileView()}
                    {activeTab === "Security" && renderSecurityView()}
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
