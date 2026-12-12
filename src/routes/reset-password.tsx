import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar as Nav } from "../components/Navbar";
import { Lock, KeyRound, Check, AlertCircle, Loader2, ArrowLeft } from "lucide-react";
import { useState, useEffect } from "react";
import { API_BASE } from "../lib/api";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset Password — Girls On Campus" },
      {
        name: "description",
        content: "Reset your Girls On Campus Extension account password securely.",
      },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const t = params.get("token");
      if (t) setToken(t);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!token.trim()) {
      setError("Missing reset token. Please open the link sent to your email.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (
      password.length < 6 ||
      password.length > 32 ||
      !/[A-Za-z]/.test(password) ||
      !/\d/.test(password)
    ) {
      setError(
        "Password must be 6–32 characters and include at least one letter and one number."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/extension/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Reset link is invalid or has expired.");
      }
      setSuccess(
        data.message ||
          "Your Extension password has been updated! You can now sign in with your new password."
      );
      setPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setError(err.message || "Failed to reset password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fff7fa] flex flex-col">
      <Nav />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-pink-100 rounded-3xl shadow-sm p-7 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-pink-50 text-[#e04f96] flex items-center justify-center mx-auto">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-[22px] font-black text-[#2a2026] tracking-tight">
              Reset Extension Password
            </h1>
            <p className="text-[12.5px] font-semibold text-[#8b7e85]">
              Enter a new password for your Girls On Campus Extension account.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-[12px] font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12px] font-bold">
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!token && (
              <div>
                <label className="block text-[11.5px] font-extrabold text-[#2a2026] mb-1">
                  Reset Token
                </label>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste reset token from email link"
                  className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3.5 py-2.5 text-[12.5px] font-semibold outline-none focus:border-[#e04f96]"
                />
              </div>
            )}

            <div>
              <label className="block text-[11.5px] font-extrabold text-[#2a2026] mb-1">
                New Password (6–32 chars, letter & number)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 pl-10 pr-3.5 py-2.5 text-[12.5px] font-semibold outline-none focus:border-[#e04f96]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-extrabold text-[#2a2026] mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 pl-10 pr-3.5 py-2.5 text-[12.5px] font-semibold outline-none focus:border-[#e04f96]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#e04f96] hover:bg-[#cf3478] text-white text-[13px] font-black transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>Update Password</span>
            </button>
          </form>

          <div className="text-center pt-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#e04f96] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Log In</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
