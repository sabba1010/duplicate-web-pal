import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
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
  ssr: false,
  component: AdminPage,
});

function AdminPage() {
  const navigate = useNavigate();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [verificationError, setVerificationError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const redirectTo = async (to: "/login" | "/dashboard" | "/mentor") => {
      await navigate({ to, replace: true });
    };

    const verifyAdminSession = async () => {
      const token = localStorage.getItem("goc_token");
      if (!token) {
        localStorage.removeItem("goc_user");
        await redirectTo("/login");
        return;
      }

      try {
        const response = await fetch(`${API_BASE}/api/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (cancelled) return;

        if ([401, 403, 404].includes(response.status)) {
          localStorage.removeItem("goc_token");
          localStorage.removeItem("goc_user");
          await redirectTo("/login");
          return;
        }
        if (!response.ok) {
          throw new Error("Unable to verify your login. Please try again.");
        }

        const data = await response.json();
        const role = data.user?.role;
        if (role === "mentor") {
          await redirectTo("/mentor");
          return;
        }
        if (role === "student") {
          await redirectTo("/dashboard");
          return;
        }
        if (role !== "admin") {
          localStorage.removeItem("goc_token");
          localStorage.removeItem("goc_user");
          await redirectTo("/login");
          return;
        }

        if (!cancelled) setIsAuthorized(true);
      } catch (error) {
        if (!cancelled) {
          setVerificationError(
            error instanceof Error
              ? error.message
              : "Unable to verify your login. Please try again.",
          );
        }
      }
    };

    void verifyAdminSession();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  if (verificationError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p role="alert" className="text-sm text-red-600">
          {verificationError}
        </p>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Retry
          </button>
          <Link to="/login" className="text-sm font-semibold text-pink-700">
            Log in
          </Link>
        </div>
      </main>
    );
  }

  if (!isAuthorized) {
    return <LoadingScreen message="Verifying administrator access..." />;
  }

  return (
    <Suspense fallback={<LoadingScreen message="Loading the admin portal..." />}>
      <AdminDashboard />
    </Suspense>
  );
}
