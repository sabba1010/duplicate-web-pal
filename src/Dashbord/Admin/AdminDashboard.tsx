import { useState, useEffect } from "react";
import { AdminSidebar, AdminTabType } from "./AdminSidebar";
import { AnimatePresence, motion } from "framer-motion";

// Views
import { AdminOverviewView } from "./views/AdminOverviewView";
import { AdminOpportunitiesView } from "./views/AdminOpportunitiesView";
import { AdminMembersView } from "./views/AdminMembersView";
import { AdminAnalyticsView } from "./views/AdminAnalyticsView";
import { AdminExtensionView } from "./views/AdminExtensionView";
import { AdminSubmissionsView } from "./views/AdminSubmissionsView";
import { AdminSystemSettingsView } from "./views/AdminSystemSettingsView";
import { AdminResourcesView } from "./views/AdminResourcesView";
import { AdminLiveChatView } from "./views/AdminLiveChatView";
import { AdminMentorsView } from "./views/AdminMentorsView";

export function AdminDashboard() {
      const [activeTab, setActiveTabState] = useState<AdminTabType>("Overview");

      useEffect(() => {
        const saved = localStorage.getItem("goc_admin_tab") as AdminTabType | null;
        if (saved) {
          setActiveTabState(saved);
        }
    }, []);

  const setActiveTab = (tab: AdminTabType) => {
    setActiveTabState(tab);
    localStorage.setItem("goc_admin_tab", tab);
  };

  const renderActiveTab = () => {
    switch (activeTab) {
      case "Overview": return <AdminOverviewView />;
      case "Live Chat": return <AdminLiveChatView />;
      case "Members": return <AdminMembersView />;
      case "Mentors": return <AdminMentorsView />;
      case "Opportunities": return <AdminOpportunitiesView />;
      case "Submissions": return <AdminSubmissionsView />;
      case "Extension": return <AdminExtensionView />;
      case "Analytics": return <AdminAnalyticsView />;
      case "Resources": return <AdminResourcesView />;
      case "Settings": return <AdminSystemSettingsView />;
      default: return <AdminOverviewView />;
    }
  };

  return (
    <div className="min-h-screen font-sans antialiased bg-[#f8f9fa]">
      <div className="max-w-[1600px] w-full mx-auto py-6 px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-8 items-start min-h-[calc(100vh-3rem)]">

          {/* LEFT SIDEBAR (Sticky) */}
          <div className="lg:sticky lg:top-6 self-start">
            <AdminSidebar activeTab={activeTab} setActiveTab={setActiveTab} />
          </div>

          {/* MAIN CONTENT */}
          <main className="flex flex-col min-w-0">
            {/* Dynamic Content */}
            <div className="flex-1">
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

        </div>
      </div>
    </div>
  );
}
