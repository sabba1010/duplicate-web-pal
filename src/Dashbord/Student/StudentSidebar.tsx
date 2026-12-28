import {
  LayoutGrid,
  Search,
  Heart,
  Share2,
  Calendar as CalendarIcon,
  FileText,
  Users,
  BookOpen,
  Settings,
  UserCheck,
  Chrome,
  Copy,
  Check,
  X,
  Sparkles,
  MessageCircle,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useCallback } from "react";
import { API_BASE } from "../../lib/api";

export type TabType =
  | "Dashboard"
  | "Opportunities"
  | "Saved"
  | "Extension"
  | "Shared"
  | "Calendar"
  | "Applications"
  | "Mentors"
  | "Resources"
  | "Settings";

interface StudentSidebarProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
}

export function StudentSidebar({ activeTab, setActiveTab }: StudentSidebarProps) {
  const [savedCount, setSavedCount] = useState<string>("0");
  const [appliedCount, setAppliedCount] = useState<string>("0");
  const [calendarCount, setCalendarCount] = useState<string>("0");
  const [isInviting, setIsInviting] = useState(false);
  const [copied, setCopied] = useState(false);

  // Get user referral info if logged in
  const user = (() => {
    try {
      const u = localStorage.getItem("goc_user");
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  })();

  const referralCode = user?.username || "";
  const inviteLink = typeof window !== "undefined"
    ? `${window.location.origin}/signup${referralCode ? `?ref=${encodeURIComponent(referralCode)}` : ""}`
    : "https://girlsoncampus.org/signup";

  const handleCopyLink = useCallback(() => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }, [inviteLink]);

  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const token = localStorage.getItem("goc_token");
        if (!token) return;
        const res = await fetch(`${API_BASE}/api/users/reminders?summary=true`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setSavedCount((data.savedCount || 0).toString());
          setAppliedCount((data.appliedCount || 0).toString());
          setCalendarCount((data.calendarCount || 0).toString());
        }
      } catch (err) {
        console.error("Failed to load user sidebar counts", err);
      }
    };
    fetchCounts();

    // Listen for custom event to refetch user when save/apply/reminder happens
    window.addEventListener("goc_user_updated", fetchCounts);
    return () => {
      window.removeEventListener("goc_user_updated", fetchCounts);
    };
  }, []);

  const tabs = [
    { id: "Dashboard", label: "Dashboard", icon: LayoutGrid },
    { id: "Opportunities", label: "Opportunities", icon: Search },
    { id: "Saved", label: "Saved", icon: Heart, badge: savedCount !== "0" ? savedCount : undefined },
    { id: "Extension", label: "Extension", icon: Chrome },
    { id: "Shared", label: "Shared", icon: Share2 },
    { id: "Calendar", label: "Calendar", icon: CalendarIcon, badge: calendarCount !== "0" ? calendarCount : undefined },
    { id: "Applications", label: "Applications", icon: FileText, badge: appliedCount !== "0" ? appliedCount : undefined },
    { id: "Mentors", label: "Mentors", icon: UserCheck },
    { id: "Resources", label: "Resources", icon: BookOpen },
    { id: "Settings", label: "Settings", icon: Settings },
  ] as const;

  return (
    <aside className="xl:sticky xl:top-4 xl:h-[calc(100vh-2rem)] bg-white rounded-[18px] p-[20px_14px] border border-pink-100 shadow-sm flex flex-col justify-between overflow-y-auto z-20">
      <div>
        {/* Logo */}
        <Link to="/" className="flex flex-col items-start mb-8 px-1 cursor-pointer group">
          <div className="flex items-center gap-1">
            <span className="font-bold text-2xl text-[#d63384] tracking-tight italic">goc</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#d63384] mt-0.5" />
          </div>
          <span className="text-[9px] text-gray-400 font-semibold tracking-widest uppercase">
            girls on campus
          </span>
        </Link>

        {/* Nav */}
        <nav className="space-y-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TabType)}
                whileTap={{ scale: 0.97 }}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-[13px] font-semibold rounded-xl transition-all duration-200 cursor-pointer ${
                  isActive
                    ? "bg-[#e04f96] text-white shadow-md shadow-pink-300/30"
                    : "text-gray-500 hover:bg-pink-50 hover:text-[#e04f96]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-white" : "text-gray-400"}`} />
                  <span>{tab.label}</span>
                </div>
                {"badge" in tab && tab.badge && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? "bg-white/25 text-white"
                        : "bg-pink-100 text-[#e04f96]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>
      </div>

      {/* Invite Promo */}
      <div className="mt-6 bg-gradient-to-br from-pink-50 to-rose-50 rounded-2xl p-4 text-center border border-pink-100">
        {/* Stick figure icons */}
        <div className="flex justify-center gap-3 mb-3">
          <svg viewBox="0 0 40 60" className="w-8 h-10 text-[#e04f96]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <circle cx="20" cy="10" r="6" />
            <line x1="20" y1="16" x2="20" y2="38" />
            <line x1="20" y1="24" x2="10" y2="32" />
            <line x1="20" y1="24" x2="30" y2="32" />
            <line x1="20" y1="38" x2="12" y2="52" />
            <line x1="20" y1="38" x2="28" y2="52" />
          </svg>
          <svg viewBox="0 0 40 60" className="w-8 h-10 text-pink-300" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <circle cx="20" cy="10" r="6" />
            <line x1="20" y1="16" x2="20" y2="38" />
            <line x1="20" y1="24" x2="10" y2="32" />
            <line x1="20" y1="24" x2="30" y2="32" />
            <line x1="20" y1="38" x2="12" y2="52" />
            <line x1="20" y1="38" x2="28" y2="52" />
          </svg>
        </div>
        <h3 className="font-bold text-sm text-[#2d1b28]">Invite a friend!</h3>
        <p className="text-[11px] text-gray-500 mt-1 mb-3 leading-tight">
          More girls, more opportunities.
        </p>

        {/* Invite button */}
        <button
          onClick={() => setIsInviting(true)}
          className="w-full bg-[#e04f96] hover:bg-[#c43d83] text-white text-xs font-bold py-2 rounded-xl shadow-sm transition-colors cursor-pointer"
        >
          Invite now
        </button>

        {/* Invite Modal */}
        <AnimatePresence>
          {isInviting && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.95 }}
                className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-pink-100 relative"
              >
                <button
                  onClick={() => setIsInviting(false)}
                  className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
                >
                  <X className="h-5 w-5" />
                </button>
                <h3 className="font-bold text-lg text-[#2d1b28] mb-2">Invite Friends</h3>
                <p className="text-xs text-gray-500 mb-2">Your referral code: <strong>{referralCode || "Sign in to get your code"}</strong></p>
                <p className="text-xs text-gray-500 mb-4">Share your unique link below:</p>

                <div className="flex items-center gap-2 mb-6 p-3 bg-pink-50 rounded-xl border border-pink-100">
                  <span className="text-[10px] text-pink-deep truncate font-mono flex-1">
                    {inviteLink}
                  </span>
                  <button
                    onClick={handleCopyLink}
                    className="p-1.5 hover:bg-white rounded-lg transition-colors text-pink-deep"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mentor login */}
      <div className="mt-3 text-center">
        <button
          onClick={() => (window.location.href = "/login")}
          className="text-[11px] text-gray-400 hover:text-[#e04f96] font-medium transition-colors cursor-pointer flex items-center gap-1 mx-auto"
        >
          <UserCheck className="h-3 w-3" />
          Mentor login
        </button>
      </div>
    </aside>
  );
}
