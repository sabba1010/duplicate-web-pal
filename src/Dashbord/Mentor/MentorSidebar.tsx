import { LayoutGrid, User, CalendarClock, Inbox, Eye, LogOut, GraduationCap } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";

export type MentorTabType = "Overview" | "Profile" | "Availability" | "Requests" | "Preview";

interface MentorSidebarProps {
  activeTab: MentorTabType;
  setActiveTab: (tab: MentorTabType) => void;
  mentor: {
    name: string;
    email: string;
    avatar: string;
  };
  slotsCount?: number;
  pendingRequestsCount?: number;
  onLogout: () => void;
}

export function MentorSidebar({
  activeTab,
  setActiveTab,
  mentor,
  slotsCount = 0,
  pendingRequestsCount = 0,
  onLogout,
}: MentorSidebarProps) {
  const tabs: { id: MentorTabType; label: string; icon: typeof User; badge?: string }[] = [
    { id: "Overview", label: "Overview", icon: LayoutGrid },
    { id: "Profile", label: "Edit Profile", icon: User },
    {
      id: "Availability",
      label: "Availability",
      icon: CalendarClock,
      badge: slotsCount > 0 ? String(slotsCount) : undefined,
    },
    {
      id: "Requests",
      label: "Requests",
      icon: Inbox,
      badge: pendingRequestsCount > 0 ? String(pendingRequestsCount) : undefined,
    },
    { id: "Preview", label: "Public Preview", icon: Eye },
  ];

  return (
    <aside className="xl:sticky xl:top-4 xl:h-[calc(100vh-2rem)] bg-white rounded-[18px] p-[18px_14px] border border-pink-100 shadow-sm flex flex-col justify-between overflow-y-auto z-20">
      <div>
        {/* Brand */}
        <Link
          to="/"
          className="flex flex-col items-start mb-6 xl:mb-8 px-2 cursor-pointer group"
        >
          <div className="flex items-center gap-2">
            <span className="font-bold text-2xl text-[#d63384] tracking-tight italic">
              goc
            </span>
            <span className="bg-[#fde8f1] text-[#cf3478] text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-widest">
              MENTOR
            </span>
          </div>
          <span className="text-[9.5px] text-gray-400 font-semibold tracking-widest uppercase mt-0.5">
            girls on campus
          </span>
        </Link>

        {/* Navigation */}
        <nav className="flex xl:flex-col gap-1.5 overflow-x-auto pb-1 xl:pb-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                whileTap={{ scale: 0.97 }}
                className={`flex items-center justify-between gap-2.5 px-3 py-2.5 text-[13px] font-semibold rounded-xl transition-all duration-200 cursor-pointer whitespace-nowrap xl:w-full ${
                  isActive
                    ? "bg-[#e04f96] text-white shadow-md shadow-pink-300/30"
                    : "text-gray-500 hover:bg-pink-50 hover:text-[#e04f96]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-white" : "text-gray-400"
                    }`}
                  />
                  <span>{tab.label}</span>
                </div>
                {tab.badge && (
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

      {/* Bottom Mentor Card & Logout */}
      <div className="hidden xl:block mt-6 space-y-3">
        <div className="bg-gradient-to-br from-[#fff7fa] to-rose-50/70 rounded-2xl p-3.5 border border-pink-100">
          <div className="flex items-center gap-2.5">
            {mentor.avatar ? (
              <img
                src={mentor.avatar}
                alt={mentor.name || "Mentor"}
                className="w-9 h-9 rounded-full object-cover border border-pink-200 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#f14f98] text-white flex items-center justify-center font-black text-sm shrink-0 uppercase">
                {(mentor.name || "M")[0]}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[12.5px] font-extrabold text-[#2a2026] truncate">
                {mentor.name || "Mentor"}
              </div>
              <div className="text-[10.5px] font-semibold text-[#8b7e85] truncate">
                {mentor.email || "Mentor Portal"}
              </div>
            </div>
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-pink-100/80 flex items-center gap-1.5 text-[10.5px] font-bold text-[#cf3478]">
            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
            <span>Active GOC Mentor</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-rose-200 text-rose-500 hover:bg-rose-50 text-[12px] font-bold transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Log Out</span>
        </button>
      </div>
    </aside>
  );
}
