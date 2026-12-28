import { useState, useEffect } from "react";
import { StudentSidebar, TabType } from "./StudentSidebar";
import { StudentLiveChat } from "./StudentLiveChat";
import { AnimatePresence, motion } from "framer-motion";

// Views
import { StudentHomeView } from "./views/StudentHomeView";
import { StudentOpportunitiesView } from "./views/StudentOpportunitiesView";
import { StudentSavedView } from "./views/StudentSavedView";
import { StudentSharedView } from "./views/StudentSharedView";
import { StudentApplicationsView } from "./views/StudentApplicationsView";
import { StudentCalendarView } from "./views/StudentCalendarView";
import { StudentCommunityView } from "./views/StudentCommunityView";
import { StudentResourcesView } from "./views/StudentResourcesView";
import { StudentSettingsView } from "./views/StudentSettingsView";
import { StudentExtensionView } from "./views/StudentExtensionView";
import { StudentHeader } from "./StudentHeader";
import { useQueryClient } from "@tanstack/react-query";
import { studentDashboardUserQueryKey } from "../../hooks/useStudentDashboardData";

export function StudentDashboard() {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<{ name: string; username: string } | null>(null);
      const [activeTab, setActiveTabState] = useState<TabType>("Dashboard");

      useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (
          params.has("session_id") ||
          params.has("success") ||
          params.has("canceled") ||
          params.get("tab") === "Resources"
        ) {
          setActiveTabState("Resources");
          return;
        }
      if (params.get("tab") === "Shared") {
        setActiveTabState("Shared");
        return;
      }
      const saved = localStorage.getItem("goc_student_tab") as TabType | null;
      if (saved) {
        setActiveTabState(saved);
      }
    }, []);

  const setActiveTab = (tab: TabType) => {
    setActiveTabState(tab);
    localStorage.setItem("goc_student_tab", tab);
  };

  useEffect(() => {
    const loadUser = () => {
      const stored = localStorage.getItem("goc_user");
      if (stored) {
        try {
          setUser(JSON.parse(stored));
        } catch {
          setUser({ name: "Karla", username: "student" });
        }
      } else {
        setUser({ name: "Karla", username: "student" });
      }
    };

    loadUser();

    const handleNavigateSettings = (e: any) => {
      if (e.detail) {
        setActiveTab(e.detail);
      }
    };

    window.addEventListener("goc_user_updated", loadUser);
    window.addEventListener("goc_navigate_settings", handleNavigateSettings);
    return () => {
      window.removeEventListener("goc_user_updated", loadUser);
      window.removeEventListener("goc_navigate_settings", handleNavigateSettings);
    };
  }, []);

  useEffect(() => {
    const refreshDashboardUser = () => {
      void queryClient.invalidateQueries({
        queryKey: studentDashboardUserQueryKey,
      });
    };

    window.addEventListener("goc_user_updated", refreshDashboardUser);
    return () =>
      window.removeEventListener("goc_user_updated", refreshDashboardUser);
  }, [queryClient]);

  const handleLogout = () => {
    localStorage.removeItem("goc_user");
    localStorage.removeItem("goc_token");
    window.location.href = "/login";
  };

  const renderActiveTab = () => {
    switch (activeTab) {
      case "Dashboard": return <StudentHomeView onNavigate={setActiveTab} />;
      case "Opportunities": return <StudentOpportunitiesView />;
      case "Saved": return <StudentSavedView />;
      case "Extension": return <StudentExtensionView />;
      case "Shared": return <StudentSharedView />;
      case "Applications": return <StudentApplicationsView />;
      case "Calendar": return <StudentCalendarView />;
      case "Mentors": return <StudentCommunityView />;
      case "Resources": return <StudentResourcesView />;
      case "Settings": return <StudentSettingsView />;
      default: return <StudentHomeView onNavigate={setActiveTab} />;
    }
  };

  return (
    <div
      className="min-h-screen font-sans antialiased bg-white"
      style={{ backgroundColor: "#ffffff" }}
    >
      <div className="flex-1 p-4 max-w-[1536px] w-full mx-auto">
        <div className="grid grid-cols-1 xl:grid-cols-[180px_1fr_400px] gap-3 items-start min-h-[calc(100vh-2rem)]">
          {/* LEFT SIDEBAR */}
          <div>
            <StudentSidebar activeTab={activeTab} setActiveTab={setActiveTab} />
          </div>

          {/* MAIN CENTER CONTENT */}
          <main className="bg-white rounded-[18px] border border-pink-100 shadow-sm flex flex-col min-w-0 h-[calc(100vh-2rem)]">
            <StudentHeader user={user} onLogout={handleLogout} />
            <div className="flex-1 overflow-y-auto px-[22px] pb-[24px] bg-white">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                  className="h-full"
                >
                  {renderActiveTab()}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>

          {/* RIGHT SIDEBAR: LIVE CHAT */}
          <div>
            <StudentLiveChat user={user} />
          </div>
        </div>
      </div>
    </div>
  );
}
