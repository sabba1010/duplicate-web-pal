import { useQuery } from "@tanstack/react-query";
import { API_BASE } from "../lib/api";

export type StudentDashboardUser = {
  name?: string;
  savedOpportunities?: Array<string | { _id: string }>;
  appliedOpportunities?: unknown[];
};

export type StudentDashboardOpportunity = {
  _id: string;
  status?: string;
  createdAt?: string;
  deadline?: string;
  title?: string;
  organization?: string;
  category?: string;
  description?: string;
  featured?: boolean;
  tags?: string[];
  image?: string;
};

export const studentDashboardUserQueryKey = ["student-dashboard-user"] as const;
export const studentDashboardOpportunitiesQueryKey = ["student-dashboard-opportunities"] as const;

export function useStudentDashboardUser() {
  const token = typeof window === "undefined" ? null : localStorage.getItem("goc_token");

  return useQuery({
    queryKey: studentDashboardUserQueryKey,
    queryFn: async () => {
      const response = await fetch(`${API_BASE}/api/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Failed to load your account");
      const data = await response.json();
      return data.user as StudentDashboardUser;
    },
    enabled: Boolean(token),
    staleTime: 30_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useStudentDashboardOpportunities() {
  return useQuery({
    queryKey: studentDashboardOpportunitiesQueryKey,
    queryFn: async () => {
      const token = localStorage.getItem("goc_token");
      const response = await fetch(`${API_BASE}/api/opportunities`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Failed to load opportunities");
      const data = await response.json();
      return (data.opportunities || []) as StudentDashboardOpportunity[];
    },
    staleTime: 30_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
