import { createFileRoute, redirect } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { API_BASE } from "../lib/api";
import { LoadingScreen } from "../components/LoadingScreen";

const AdminDashboard = lazy(() =>
  import("../Dashbord/Admin/AdminDashboard").then((m) => ({
    default: m.AdminDashboard,
  }))
);

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Portal — Girls On Campus" },
      {
        name: "description",
        content: "Admin management portal for user accounts, mentors, and scholarship approvals.",
      },
    ],
  }),
  beforeLoad: async () => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem("goc_token");
    if (!token) {
      throw redirect({ to: "/login" });
    }

    try {
      const response = await fetch(`${API_BASE}/api/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Invalid session");

      const data = await response.json();
      if (data.user?.role !== "admin") {
        throw redirect({ to: data.user?.role === "mentor" ? "/mentor" : "/dashboard" });
      }
    } catch (error: any) {
      if (error?.isRedirect) throw error;
      localStorage.removeItem("goc_token");
      localStorage.removeItem("goc_user");
      throw redirect({ to: "/login" });
    }
  },
  component: AdminPage,
});

export function AdminPage() {
  return (
    <Suspense fallback={<LoadingScreen message="Loading the admin portal..." />}>
      <AdminDashboard />
    </Suspense>
  );
}
