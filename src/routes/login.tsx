import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Navbar as Nav } from "../components/Navbar";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  LoaderCircle,
} from "lucide-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { API_BASE } from "../lib/api";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log In — Girls On Campus" },
      {
        name: "description",
        content:
          "Log in to your Girls On Campus account to access scholarships, internships, Girl Chat, and student resources.",
      },
      { property: "og:title", content: "Log In — Girls On Campus" },
      {
        property: "og:description",
        content:
          "Log in to your Girls On Campus account to access scholarships, internships, Girl Chat, and student resources.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});



function Logo({ className = "" }: { className?: string }) {
  return (
    <div
      className={`font-display text-pink-deep leading-none tracking-tight ${className}`}
    >
      <span className="text-[1.6em]">girls</span>
      <span className="mx-1 text-[1.6em]">on</span>
      <span className="text-[1.6em]">campus</span>
    </div>
  );
}

function LoginForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = username.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setError("Please enter both email and password");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/users/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Login failed");
      }

      setError("");
      queryClient.clear();
      localStorage.setItem("goc_token", data.token);
      localStorage.setItem("goc_user", JSON.stringify(data.user));

      const userRole = data.user.role;
      if (userRole === "admin") {
        await navigate({ to: "/admin" });
      } else if (userRole === "mentor") {
        await navigate({ to: "/mentor" });
      } else {
        await navigate({ to: "/dashboard" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative w-full max-w-md mx-auto">
      {/* Floating Coquette Stickers */}
      <div className="absolute -top-10 -left-10 text-4xl animate-bounce duration-1000 select-none filter drop-shadow hidden sm:block">
        🎀
      </div>
      <div className="absolute -top-12 -right-8 text-4xl animate-pulse select-none filter drop-shadow hidden sm:block">
        ☁️
      </div>
      <div className="absolute -bottom-8 -right-10 text-4xl animate-bounce duration-1000 select-none filter drop-shadow hidden sm:block">
        🌸
      </div>

      {/* Glassmorphic Login Card */}
      <div className="relative rounded-3xl bg-white/80 backdrop-blur-xl p-8 sm:p-10 border border-pink/30 shadow-2xl">
        {/* Header Branding */}
        <div className="text-center">
          <div className="relative inline-block mb-3">
            <div className="absolute -top-6 left-1 text-pink-deep">
              <svg width="40" height="30" viewBox="0 0 48 36" fill="currentColor">
                <path d="M24 2L2 14L24 26L46 14L24 2Z" fill="#e05297" />
                <path
                  d="M10 18.5V26.5C10 29.5 16.3 32 24 32C31.7 32 38 29.5 38 26.5V18.5"
                  stroke="#e05297"
                  strokeWidth="3"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <Logo className="text-3xl" />
          </div>

          <h1 className="text-2xl font-extrabold text-[#1e1b4b] mt-2">
            Welcome Back, Bestie! 💗
          </h1>
          <p className="text-xs text-ink/70 mt-1">
            Enter your credentials to access your account.
          </p>
        </div>

        {error && (
          <div className="mt-4 p-2.5 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold text-center animate-shake">
            {error}
          </div>
        )}

        {/* Login Form */}
        <form
          onSubmit={handleSubmit}
          className="mt-5 space-y-3.5"
          aria-busy={isSubmitting}
        >
          {/* Username Input */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-ink/80 mb-1.5">
              Username or Email
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-pink">
                <Mail className="h-4 w-4" />
              </div>
              <input
                type="text"
                required
                disabled={isSubmitting}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError("");
                }}
                placeholder="Enter your email"
                className="w-full rounded-xl border border-pink-soft bg-pink-soft/20 pl-10 pr-4 py-3 text-xs text-ink placeholder-ink/40 outline-none focus:border-pink focus:ring-2 focus:ring-pink/20 transition-all"
              />
            </div>
          </div>

          {/* Password Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-ink/80">
                Password
              </label>
              <a
                href="#"
                className="text-xs font-semibold text-pink-deep hover:underline"
              >
                Forgot?
              </a>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-pink">
                <Lock className="h-4 w-4" />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                required
                disabled={isSubmitting}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-pink-soft bg-pink-soft/20 pl-10 pr-10 py-3 text-xs text-ink placeholder-ink/40 outline-none focus:border-pink focus:ring-2 focus:ring-pink/20 transition-all"
              />
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-ink/50 hover:text-pink transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Remember Me */}
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs text-ink/75 cursor-pointer">
              <input
                type="checkbox"
                defaultChecked
                className="accent-pink rounded h-4 w-4 cursor-pointer"
              />
              Remember me
            </label>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-pink py-3 text-xs font-extrabold text-white shadow-lg hover:bg-pink-deep hover:shadow-pink/40 transition-all duration-300 uppercase tracking-wider transform hover:-translate-y-0.5 cursor-pointer disabled:cursor-wait disabled:opacity-70"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                <span>Signing you in...</span>
              </>
            ) : (
              <>
                <span>Log In</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {/* Footer Sign Up Link */}
        <p className="mt-7 text-center text-xs text-ink/75">
          Don't have an account?{" "}
          <Link to="/signup" className="font-extrabold text-pink-deep hover:underline">
            Sign up for free 💖
          </Link>
        </p>
      </div>
    </div>
  );
}

function Footer() {
  const cols = [
    { title: "Explore", items: ["Opportunities", "Extension", "Girl Chat", "Resources", "Newsletter"] },
    { title: "Company", items: ["Partner With Us", "About", "Contact", "Donate"] },
    { title: "Follow", items: ["Instagram", "Tik Tok", "Linkedin"] },
    { title: "Legal", items: ["Privacy", "Terms"] },
  ];
  return (
    <footer className="border-t border-ink/10 bg-white text-ink mt-20">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-10 px-6 py-14 md:grid-cols-5">
        <div className="col-span-2">
          <Logo className="text-4xl" />
          <p className="mt-4 max-w-xs text-xs text-ink/60 leading-relaxed">
            Less gatekeeping, more access. A student-led platform for
            scholarships, internships, and real opportunities.
          </p>
          <p className="mt-4 text-xs text-ink/60">
            San Francisco, CA · info@girlsoncampus.org
          </p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="text-sm font-semibold text-ink">{c.title}</p>
            <ul className="mt-3 space-y-2 text-xs text-ink/60">
              {c.items.map((i) => (
                <li key={i}>
                  <a href="#" className="hover:text-pink transition-colors">
                    {i}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-ink/5 py-6">
        <div className="flex flex-col items-center justify-center gap-3">
          <div className="flex items-center gap-3 text-xs text-ink/60">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-ink/20 text-[10px] font-semibold">
              IG
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-ink/20 text-[10px] font-semibold">
              TT
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-ink/20 text-[10px] font-semibold">
              LI
            </span>
          </div>
          <p className="text-xs text-ink/50">Girls On Campus LLC 2026</p>
        </div>
      </div>
    </footer>
  );
}

export function LoginPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#fbf4ff] via-[#fff5fa] to-[#f5e6ff] font-sans text-ink selection:bg-pink-soft selection:text-pink-deep flex flex-col justify-between">
      <Nav />
      <div className="py-12 md:py-16 px-6 flex-1 flex items-center justify-center">
        <LoginForm />
      </div>
      <Footer />
    </div>
  );
}
