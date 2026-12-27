import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Search } from "lucide-react";
import { TabType } from "../StudentSidebar";
import { StudentMetrics } from "../StudentMetrics";
import { StudentOpportunities } from "../StudentOpportunities";
import { StudentFeedAndCalendar } from "../StudentFeedAndCalendar";
import { API_BASE } from "../../../lib/api";
import {
  studentDashboardUserQueryKey,
  useStudentDashboardOpportunities,
  useStudentDashboardUser,
  type StudentDashboardUser,
} from "../../../hooks/useStudentDashboardData";

interface StudentHomeViewProps {
  onNavigate: (tab: TabType) => void;
}

export function StudentHomeView({ onNavigate }: StudentHomeViewProps) {
  const queryClient = useQueryClient();
  const { data: user } = useStudentDashboardUser();
  const { data: allOpportunities = [] } = useStudentDashboardOpportunities();
  const opportunities = allOpportunities
    .filter((opportunity) => opportunity.status === "Published")
    .slice(0, 4)
    .map((opportunity) => ({
      ...opportunity,
      id: opportunity._id,
      title: opportunity.title || "",
      category: opportunity.category || "General",
      deadline: opportunity.deadline || "No deadline",
      featured: Boolean(opportunity.featured),
      tags: Array.isArray(opportunity.tags) ? opportunity.tags : [],
      image: opportunity.image || "",
    }));
  const savedIds =
    user?.savedOpportunities?.map((opportunity) =>
      typeof opportunity === "string" ? opportunity : opportunity._id
    ) || [];

  const toggleBookmark = async (id: string) => {
    if (!user) return;
    const isCurrentlySaved = savedIds.includes(id);
    const updatedSavedOpps = isCurrentlySaved
      ? (user.savedOpportunities || []).filter(
          (opportunity) =>
            (typeof opportunity === "string" ? opportunity : opportunity._id) !== id
        )
      : [...(user.savedOpportunities || []), { _id: id }];

    queryClient.setQueryData<StudentDashboardUser>(
      studentDashboardUserQueryKey,
      (previous) =>
        previous
          ? { ...previous, savedOpportunities: updatedSavedOpps }
          : previous
    );

    try {
      const token = localStorage.getItem("goc_token");
      const response = await fetch(`${API_BASE}/api/users/save-opportunity/${id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Failed to update saved opportunities");
    } catch (err) {
      console.error("Failed to save", err);
      void queryClient.invalidateQueries({
        queryKey: studentDashboardUserQueryKey,
      });
    }

    window.dispatchEvent(new Event("goc_user_updated"));
  };

  return (
    <div className="space-y-[18px]">
      {/* Greeting & Search */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 flex-wrap">
        <div className="flex flex-col">
          <h1 className="text-[24px] font-black text-[#2a2026] tracking-[-0.01em] leading-tight">
            Hi, {user?.name?.split(" ")[0] || "there"}! <span className="text-[#f14f98]">💕</span>
          </h1>
          <p className="text-[13px] text-[#8b7e85] font-semibold mt-[2px]">
            Let's find your next opportunity.
          </p>
        </div>

        {/* Search */}
        <div className="flex items-center gap-[10px] bg-white border border-[#f1e4e9] rounded-[24px] py-[11px] px-[18px] w-full md:w-[380px] max-w-full">
          <Search className="h-[13px] w-[13px] text-[#f14f98] shrink-0" />
          <input
            type="text"
            placeholder="Search scholarships, internships, programs..."
            className="flex-1 border-none outline-none text-[12.5px] bg-transparent text-[#2a2026] placeholder-[#8b7e85]"
          />
        </div>
      </div>

      {/* Metrics */}
      <StudentMetrics />

      {/* Opportunities Cards */}
      <StudentOpportunities
        opportunities={opportunities}
        savedIds={savedIds}
        toggleBookmark={toggleBookmark}
        onViewAll={() => onNavigate("Opportunities")}
      />

      {/* Feed + Calendar */}
      <StudentFeedAndCalendar />
    </div>
  );
}
