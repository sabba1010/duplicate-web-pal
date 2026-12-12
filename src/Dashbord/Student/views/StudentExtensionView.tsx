import { useState, useEffect, useCallback } from "react";
import {
  Chrome,
  Sparkles,
  Search,
  Trash2,
  Mail,
  ExternalLink,
  Plus,
  RefreshCw,
  Loader2,
  Check,
  AlertCircle,
  LogOut,
  Bell,
  Tag,
  Globe,
  MapPin,
  Calendar,
  KeyRound,
  X,
  CheckSquare,
  Square,
  Send,
} from "lucide-react";
import { API_BASE } from "../../../lib/api";
import { PaginationBar, paginateList } from "../../../components/ui/PaginationBar";

interface ExtensionUser {
  id: string;
  name?: string;
  email?: string;
  isAdmin?: boolean;
  isSubscribed?: boolean;
  subscriptionEndDate?: number | string | null;
  pendingReferralCount?: number;
}

interface ExtensionOpportunity {
  id?: string;
  title: string;
  type: string;
  organization?: string;
  primaryDateLabel?: string;
  primaryDateValue?: string;
  deadline?: string;
  eventDate?: string;
  startDate?: string;
  endDate?: string;
  registrationDate?: string;
  country?: string;
  city?: string;
  isOnline?: boolean;
  sourceUrl: string;
  applicationUrl?: string;
  websiteName?: string;
  eligibility?: string;
  degreeLevel?: string;
  tags?: string[];
  description?: string;
  benefits?: string;
  fundingStatus?: string;
  createdAt?: string;
}

const OPPORTUNITY_TYPES = [
  "all",
  "scholarship",
  "internship",
  "fellowship",
  "program",
  "competition",
  "event",
  "job",
];

function formatEpochOrDate(val?: number | string | null): string {
  if (val === undefined || val === null || val === "") return "";
  const num = Number(val);
  const d = Number.isFinite(num) && num > 1000000000 ? new Date(num) : new Date(String(val));
  if (isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function StudentExtensionView() {
  const [statusLoading, setStatusLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [extUser, setExtUser] = useState<ExtensionUser | null>(null);

  // Auth panel state
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authAddress, setAuthAddress] = useState("");
  const [authState, setAuthState] = useState("");
  const [authCountry, setAuthCountry] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Sub-tabs
  const [activeSubTab, setActiveSubTab] = useState<"saved" | "analyze" | "manual">("saved");

  // Banners
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Saved opportunities state
  const [opportunities, setOpportunities] = useState<ExtensionOpportunity[]>([]);
  const [oppsLoading, setOppsLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingAll, setDeletingAll] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter, searchQuery, pageSize]);

  // Share by email modal
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareRecipient, setShareRecipient] = useState("");
  const [sharing, setSharing] = useState(false);

  // AI Analyze state
  const [analyzeTitle, setAnalyzeTitle] = useState("");
  const [analyzeUrl, setAnalyzeUrl] = useState("");
  const [analyzeHtml, setAnalyzeHtml] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [previews, setPreviews] = useState<ExtensionOpportunity[]>([]);
  const [analyzeStats, setAnalyzeStats] = useState<{ total: number; skipped: number } | null>(null);
  const [savingPreviewIdx, setSavingPreviewIdx] = useState<number | null>(null);
  const [savingAllPreviews, setSavingAllPreviews] = useState(false);

  // Manual save state
  const [manualForm, setManualForm] = useState({
    title: "",
    type: "scholarship",
    sourceUrl: "",
    applicationUrl: "",
    organization: "",
    deadline: "",
    country: "",
    city: "",
    isOnline: true,
    eligibility: "",
    degreeLevel: "",
    fundingStatus: "",
    tags: "",
    description: "",
    benefits: "",
  });
  const [savingManual, setSavingManual] = useState(false);

  const showSuccess = (msg: string) => {
    setError("");
    setSuccess(msg);
    setTimeout(() => setSuccess(""), 5000);
  };

  const fetchStatus = useCallback(async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) {
      setStatusLoading(false);
      return;
    }
    setStatusLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/extension/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setConnected(Boolean(data.connected));
        setExtUser(data.extensionUser || null);
      }
    } catch {
      // ignore
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const fetchOpportunities = useCallback(async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setOppsLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (typeFilter && typeFilter !== "all") params.set("type", typeFilter);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      const qs = params.toString();
      const res = await fetch(
        `${API_BASE}/api/extension/opportunities${qs ? `?${qs}` : ""}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (!res.ok) {
        if (data.needsConnect) setConnected(false);
        throw new Error(data.message || "Failed to load saved opportunities");
      }
      setOpportunities(data.opportunities || []);
      setSelectedIds([]);
    } catch (err: any) {
      setError(err.message || "Could not load Extension opportunities.");
    } finally {
      setOppsLoading(false);
    }
  }, [typeFilter, searchQuery]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (connected) {
      fetchOpportunities();
    }
  }, [connected, fetchOpportunities]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("goc_token");
    if (!token && authMode !== "forgot") return;
    setAuthSubmitting(true);
    setError("");
    setSuccess("");

    try {
      if (authMode === "login") {
        const res = await fetch(`${API_BASE}/api/extension/login`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ email: authEmail, password: authPassword }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Extension login failed");
        setConnected(true);
        setExtUser(data.extensionUser || null);
        setAuthPassword("");
        showSuccess("Connected to your GOC Extension account!");
      } else if (authMode === "register") {
        const res = await fetch(`${API_BASE}/api/extension/register`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: authName,
            email: authEmail,
            password: authPassword,
            address: authAddress || undefined,
            state: authState || undefined,
            country: authCountry || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Extension registration failed");
        setConnected(true);
        setExtUser(data.extensionUser || null);
        setAuthPassword("");
        showSuccess("GOC Extension account created and linked!");
      } else {
        const res = await fetch(`${API_BASE}/api/extension/forgot-password`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: authEmail }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Failed to send reset link");
        showSuccess(data.message || "Reset link email sent! Check your inbox.");
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleDisconnect = async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    try {
      await fetch(`${API_BASE}/api/extension/disconnect`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      setConnected(false);
      setExtUser(null);
      setOpportunities([]);
      showSuccess("GOC Extension account disconnected.");
    } catch {
      setError("Could not disconnect Extension account.");
    }
  };

  const handleDeleteOne = async (id: string) => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setDeletingId(id);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/extension/opportunities/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Delete failed");
      setOpportunities((prev) => prev.filter((o) => o.id !== id));
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      showSuccess("Opportunity removed from Extension library.");
    } catch (err: any) {
      setError(err.message || "Could not delete opportunity.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteAll = async () => {
    if (
      !window.confirm(
        "Delete ALL saved opportunities from your GOC Extension account? This cannot be undone."
      )
    ) {
      return;
    }
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setDeletingAll(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/extension/opportunities`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Delete all failed");
      setOpportunities([]);
      setSelectedIds([]);
      showSuccess(data.message || "All Extension opportunities deleted.");
    } catch (err: any) {
      setError(err.message || "Could not delete all opportunities.");
    } finally {
      setDeletingAll(false);
    }
  };

  const handleShareByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("goc_token");
    if (!token || selectedIds.length === 0) return;
    setSharing(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/extension/share`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientEmail: shareRecipient.trim(),
          opportunityIds: selectedIds,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to share opportunities");
      }
      setShowShareModal(false);
      setShareRecipient("");
      setSelectedIds([]);
      showSuccess(data.message || "Shared via email!");
    } catch (err: any) {
      setError(err.message || "Could not share opportunities.");
    } finally {
      setSharing(false);
    }
  };

  const handleSendSelfReminder = async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setSendingReminder(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/extension/send-reminder`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to send reminder email");
      showSuccess(
        data.opportunity
          ? `${data.message}: "${data.opportunity}" (${data.count || 1} saved)`
          : data.message || "Deadline reminder email sent!"
      );
    } catch (err: any) {
      setError(err.message || "Could not send deadline reminder.");
    } finally {
      setSendingReminder(false);
    }
  };

  const handleAnalyzePage = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setAnalyzing(true);
    setError("");
    setPreviews([]);
    setAnalyzeStats(null);
    try {
      const res = await fetch(`${API_BASE}/api/extension/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: analyzeTitle.trim(),
          url: analyzeUrl.trim(),
          html: analyzeHtml,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "AI analysis failed");
      setPreviews(data.previews || []);
      setAnalyzeStats({ total: data.total || 0, skipped: data.skipped || 0 });
      if ((data.previews || []).length === 0) {
        showSuccess("AI analyzed the page but did not find any new opportunities.");
      } else {
        showSuccess(
          `AI extracted ${data.previews.length} opportunit${data.previews.length === 1 ? "y" : "ies"}! Click Save to add them to your library.`
        );
      }
    } catch (err: any) {
      setError(err.message || "AI extraction failed.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSavePreview = async (item: ExtensionOpportunity, idx: number) => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setSavingPreviewIdx(idx);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/extension/opportunities`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...item,
          sourceUrl: item.sourceUrl || analyzeUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Save failed");
      setPreviews((prev) => prev.filter((_, i) => i !== idx));
      await fetchOpportunities();
      showSuccess(`Saved "${item.title}" to your Extension library!`);
    } catch (err: any) {
      setError(err.message || "Could not save extracted opportunity.");
    } finally {
      setSavingPreviewIdx(null);
    }
  };

  const handleSaveAllPreviews = async () => {
    const token = localStorage.getItem("goc_token");
    if (!token || previews.length === 0) return;
    setSavingAllPreviews(true);
    setError("");
    let savedCount = 0;
    try {
      for (const item of previews) {
        const res = await fetch(`${API_BASE}/api/extension/opportunities`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ...item,
            sourceUrl: item.sourceUrl || analyzeUrl.trim(),
          }),
        });
        if (res.ok) savedCount += 1;
      }
      setPreviews([]);
      await fetchOpportunities();
      showSuccess(`Saved ${savedCount} extracted opportunities to your Extension library!`);
    } catch (err: any) {
      setError(err.message || "Some items could not be saved.");
    } finally {
      setSavingAllPreviews(false);
    }
  };

  const handleManualSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setSavingManual(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/extension/opportunities`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(manualForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not save opportunity");
      setManualForm({
        title: "",
        type: "scholarship",
        sourceUrl: "",
        applicationUrl: "",
        organization: "",
        deadline: "",
        country: "",
        city: "",
        isOnline: true,
        eligibility: "",
        degreeLevel: "",
        fundingStatus: "",
        tags: "",
        description: "",
        benefits: "",
      });
      await fetchOpportunities();
      setActiveSubTab("saved");
      showSuccess("Opportunity saved to your GOC Extension library!");
    } catch (err: any) {
      setError(err.message || "Failed to save opportunity.");
    } finally {
      setSavingManual(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  if (statusLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-7 h-7 animate-spin text-[#e04f96]" />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#fff7fa] via-white to-[#fdf2f7] border border-pink-100 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-pink-100 text-[#e04f96] flex items-center justify-center shrink-0">
              <Chrome className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[20px] font-black text-[#2a2026] tracking-tight">
                  GOC Chrome Extension Hub
                </h2>
                {connected && (
                  <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Synced
                  </span>
                )}
              </div>
              <p className="text-[12.5px] font-semibold text-[#8b7e85] mt-0.5">
                Access your Chrome Extension saved opportunities, extract opportunities with AI, share by email, and send deadline reminders.
              </p>
            </div>
          </div>

          {connected && extUser && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSendSelfReminder}
                disabled={sendingReminder}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-pink-200 text-[#cf3478] hover:bg-pink-50 text-[11.5px] font-extrabold transition-colors cursor-pointer disabled:opacity-50"
              >
                {sendingReminder ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Bell className="w-3.5 h-3.5" />
                )}
                <span>Send Reminder Email</span>
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white border border-gray-200 text-gray-500 hover:text-rose-600 hover:border-rose-200 text-[11.5px] font-bold transition-colors cursor-pointer"
                title="Disconnect Extension Account"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </div>
          )}
        </div>

        {connected && extUser && (
          <div className="mt-4 pt-4 border-t border-pink-100/80 flex flex-wrap items-center justify-between gap-3 text-[12px]">
            <div className="flex flex-wrap items-center gap-2 text-[#554750] font-bold">
              <span>Account:</span>
              <span className="text-[#2a2026] font-black">{extUser.name || "Member"}</span>
              <span className="text-[#8b7e85]">({extUser.email})</span>
            </div>
            <div className="flex items-center gap-2">
              {extUser.isSubscribed ? (
                <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Extension Pro
                  {extUser.subscriptionEndDate
                    ? ` · Until ${formatEpochOrDate(extUser.subscriptionEndDate)}`
                    : ""}
                </span>
              ) : (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
                  Extension Free Tier
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-[12.5px] font-bold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12.5px] font-bold">
          <Check className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {/* Not Connected -> Link / Sign In / Register / Forgot Password */}
      {!connected ? (
        <div className="bg-white border border-pink-100 rounded-3xl p-6 max-w-lg mx-auto shadow-xs space-y-5">
          <div className="text-center space-y-1">
            <h3 className="text-[18px] font-black text-[#2a2026]">
              Connect Your GOC Extension Account
            </h3>
            <p className="text-[12px] font-semibold text-[#8b7e85]">
              Sign in with your Chrome Extension credentials or create a new Extension account to sync all your saved opportunities here.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 bg-pink-50/70 p-1 rounded-2xl">
            {(
              [
                { id: "login", label: "Sign In" },
                { id: "register", label: "Create Account" },
                { id: "forgot", label: "Reset Password" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setAuthMode(m.id);
                  setError("");
                }}
                className={`py-2 rounded-xl text-[11.5px] font-extrabold transition-all cursor-pointer ${
                  authMode === m.id
                    ? "bg-[#e04f96] text-white shadow-xs"
                    : "text-[#8b7e85] hover:text-[#2a2026]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            {authMode === "register" && (
              <div>
                <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                  Full Name (letters only, no digits)
                </label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3.5 py-2.5 text-[12.5px] font-semibold outline-none focus:border-[#e04f96]"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                Extension Account Email
              </label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="student@example.com"
                className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3.5 py-2.5 text-[12.5px] font-semibold outline-none focus:border-[#e04f96]"
              />
            </div>

            {authMode !== "forgot" && (
              <div>
                <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                  Password{" "}
                  {authMode === "register" && (
                    <span className="font-semibold text-[#8b7e85]">
                      (6–32 chars, at least 1 letter & 1 number)
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3.5 py-2.5 text-[12.5px] font-semibold outline-none focus:border-[#e04f96]"
                />
              </div>
            )}

            {authMode === "register" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={authAddress}
                  onChange={(e) => setAuthAddress(e.target.value)}
                  placeholder="Address (optional)"
                  className="rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                />
                <input
                  type="text"
                  value={authState}
                  onChange={(e) => setAuthState(e.target.value)}
                  placeholder="State (optional)"
                  className="rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                />
                <input
                  type="text"
                  value={authCountry}
                  onChange={(e) => setAuthCountry(e.target.value)}
                  placeholder="Country (optional)"
                  className="rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 rounded-xl bg-[#e04f96] hover:bg-[#cf3478] text-white text-[13px] font-black transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {authSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : authMode === "forgot" ? (
                <KeyRound className="w-4 h-4" />
              ) : (
                <Chrome className="w-4 h-4" />
              )}
              <span>
                {authMode === "login"
                  ? "Connect Extension Account"
                  : authMode === "register"
                    ? "Create & Link Extension Account"
                    : "Send Password Reset Email"}
              </span>
            </button>
          </form>
        </div>
      ) : (
        <>
          {/* Sub-Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "saved", label: `Saved Library (${opportunities.length})`, icon: Chrome },
                { id: "analyze", label: "AI Page Extractor", icon: Sparkles },
                { id: "manual", label: "Add Manually", icon: Plus },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-extrabold border transition-colors cursor-pointer ${
                    activeSubTab === tab.id
                      ? "bg-[#e04f96] text-white border-[#e04f96]"
                      : "bg-white text-[#8b7e85] border-pink-100 hover:border-pink-300 hover:text-[#2a2026]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* SUB-TAB 1: SAVED LIBRARY */}
          {activeSubTab === "saved" && (
            <div className="space-y-4">
              <div className="bg-white border border-pink-100 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search saved extension opportunities..."
                      className="w-full rounded-full border border-pink-100 bg-[#fff7fa]/60 pl-9 pr-4 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                    />
                  </div>
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="rounded-full border border-pink-100 bg-white px-3.5 py-2 text-[12px] font-bold text-[#2a2026] capitalize outline-none focus:border-[#e04f96]"
                  >
                    {OPPORTUNITY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t === "all" ? "All Types" : t}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={fetchOpportunities}
                    disabled={oppsLoading}
                    className="p-2 rounded-full border border-pink-100 text-[#e04f96] hover:bg-pink-50 cursor-pointer"
                    title="Refresh"
                  >
                    <RefreshCw className={`w-4 h-4 ${oppsLoading ? "animate-spin" : ""}`} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={selectedIds.length === 0}
                    onClick={() => setShowShareModal(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-pink-50 text-[#cf3478] border border-pink-200 hover:bg-pink-100 text-[11.5px] font-extrabold cursor-pointer disabled:opacity-40"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Share Selected ({selectedIds.length})</span>
                  </button>
                  {opportunities.length > 0 && (
                    <button
                      type="button"
                      disabled={deletingAll}
                      onClick={handleDeleteAll}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 text-[11.5px] font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      {deletingAll ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>Delete All</span>
                    </button>
                  )}
                </div>
              </div>

              {oppsLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-[#e04f96]" />
                </div>
              ) : opportunities.length === 0 ? (
                <div className="bg-white border border-dashed border-pink-200 rounded-3xl p-10 text-center space-y-2">
                  <Chrome className="w-8 h-8 text-pink-300 mx-auto" />
                  <h4 className="text-[15px] font-black text-[#2a2026]">
                    No Extension opportunities found
                  </h4>
                  <p className="text-[12px] font-semibold text-[#8b7e85] max-w-sm mx-auto">
                    Save opportunities using the GOC Chrome Extension, or use the AI Page Extractor / Add Manually tabs above.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {paginateList(opportunities, currentPage, pageSize).pageItems.map((opp) => {
                    const oppId = opp.id || `${opp.title}-${opp.sourceUrl}`;
                    const isSelected = Boolean(opp.id && selectedIds.includes(opp.id));
                    const displayDate =
                      opp.deadline ||
                      opp.primaryDateValue ||
                      opp.eventDate ||
                      opp.registrationDate ||
                      opp.startDate;

                    return (
                      <div
                        key={oppId}
                        className={`bg-white border rounded-2xl p-4 transition-all ${
                          isSelected
                            ? "border-[#e04f96] bg-pink-50/20"
                            : "border-pink-100 hover:border-pink-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            {opp.id && (
                              <button
                                type="button"
                                onClick={() => toggleSelect(opp.id!)}
                                className="mt-0.5 text-[#e04f96] cursor-pointer shrink-0"
                                title="Select to share by email"
                              >
                                {isSelected ? (
                                  <CheckSquare className="w-4 h-4" />
                                ) : (
                                  <Square className="w-4 h-4 text-gray-300" />
                                )}
                              </button>
                            )}
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-[14.5px] font-black text-[#2a2026]">
                                  {opp.title}
                                </h4>
                                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-pink-50 text-[#cf3478] border border-pink-200">
                                  {opp.type}
                                </span>
                                {opp.fundingStatus && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    {opp.fundingStatus}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-[11.5px] font-semibold text-[#6b5e65]">
                                {opp.organization && <span>{opp.organization}</span>}
                                {displayDate && (
                                  <span className="inline-flex items-center gap-1 text-[#cf3478] font-bold">
                                    <Calendar className="w-3.5 h-3.5" />
                                    {opp.primaryDateLabel ? `${opp.primaryDateLabel}: ` : ""}
                                    {displayDate}
                                  </span>
                                )}
                                {(opp.city || opp.country) && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5" />
                                    {[opp.city, opp.country].filter(Boolean).join(", ")}
                                  </span>
                                )}
                                {opp.isOnline && (
                                  <span className="inline-flex items-center gap-1 text-indigo-600">
                                    <Globe className="w-3.5 h-3.5" /> Online
                                  </span>
                                )}
                              </div>

                              {opp.description && (
                                <p className="text-[12px] text-[#6b5e65] line-clamp-2">
                                  {opp.description}
                                </p>
                              )}

                              {(opp.eligibility || opp.benefits || opp.degreeLevel) && (
                                <div className="text-[11px] text-[#8b7e85] space-y-0.5">
                                  {opp.degreeLevel && (
                                    <div>
                                      <strong>Level:</strong> {opp.degreeLevel}
                                    </div>
                                  )}
                                  {opp.eligibility && (
                                    <div>
                                      <strong>Eligibility:</strong> {opp.eligibility}
                                    </div>
                                  )}
                                  {opp.benefits && (
                                    <div>
                                      <strong>Benefits:</strong> {opp.benefits}
                                    </div>
                                  )}
                                </div>
                              )}

                              {Array.isArray(opp.tags) && opp.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {opp.tags.map((tag, i) => (
                                    <span
                                      key={i}
                                      className="inline-flex items-center gap-1 text-[10px] font-bold bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full"
                                    >
                                      <Tag className="w-2.5 h-2.5" />
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {(opp.applicationUrl || opp.sourceUrl) && (
                              <a
                                href={opp.applicationUrl || opp.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-pink-50 text-[#cf3478] hover:bg-pink-100 text-[11px] font-extrabold"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Open</span>
                              </a>
                            )}
                            {opp.id && (
                              <button
                                type="button"
                                disabled={deletingId === opp.id}
                                onClick={() => handleDeleteOne(opp.id!)}
                                className="p-1.5 rounded-full border border-gray-200 text-gray-400 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                                title="Delete opportunity"
                              >
                                {deletingId === opp.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <PaginationBar
                    totalItems={opportunities.length}
                    currentPage={currentPage}
                    pageSize={pageSize}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={setPageSize}
                    pageSizeOptions={[6, 8, 15, 30]}
                    itemLabel="opportunities"
                    accent="pink"
                    className="rounded-2xl border border-pink-100 bg-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 2: AI PAGE EXTRACTOR */}
          {activeSubTab === "analyze" && (
            <div className="space-y-4">
              <form
                onSubmit={handleAnalyzePage}
                className="bg-white border border-pink-100 rounded-3xl p-5 space-y-4"
              >
                <div>
                  <h3 className="text-[15px] font-black text-[#2a2026] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#e04f96]" />
                    AI Opportunity Extractor (OpenAI)
                  </h3>
                  <p className="text-[12px] font-semibold text-[#8b7e85] mt-0.5">
                    Paste webpage text or HTML containing scholarships, internships, or programs — AI will extract structured previews before saving.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                      Page Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={analyzeTitle}
                      onChange={(e) => setAnalyzeTitle(e.target.value)}
                      placeholder="e.g. 2026 STEM Scholarships List"
                      className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3.5 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                      Source Page URL *
                    </label>
                    <input
                      type="url"
                      required
                      value={analyzeUrl}
                      onChange={(e) => setAnalyzeUrl(e.target.value)}
                      placeholder="https://example.org/scholarships"
                      className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3.5 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                    Page Text or HTML Content *
                  </label>
                  <textarea
                    required
                    rows={6}
                    value={analyzeHtml}
                    onChange={(e) => setAnalyzeHtml(e.target.value)}
                    placeholder="Paste scholarship or internship details, deadlines, eligibility, benefits..."
                    className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3.5 py-2.5 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={analyzing}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#e04f96] hover:bg-[#cf3478] text-white text-[12.5px] font-black cursor-pointer disabled:opacity-50"
                >
                  {analyzing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>{analyzing ? "Extracting with AI..." : "Extract Opportunities"}</span>
                </button>
              </form>

              {previews.length > 0 && (
                <div className="bg-white border border-pink-100 rounded-3xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-[14px] font-black text-[#2a2026]">
                        AI Extracted Previews ({previews.length})
                      </h4>
                      {analyzeStats && (
                        <p className="text-[11px] font-semibold text-[#8b7e85]">
                          Total found: {analyzeStats.total} · Skipped: {analyzeStats.skipped} (not saved yet)
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={savingAllPreviews}
                      onClick={handleSaveAllPreviews}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      {savingAllPreviews ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Save All ({previews.length})</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {previews.map((item, idx) => (
                      <div
                        key={idx}
                        className="border border-pink-100 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-[13.5px] text-[#2a2026]">
                              {item.title}
                            </span>
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-pink-50 text-[#cf3478]">
                              {item.type}
                            </span>
                          </div>
                          {item.organization && (
                            <div className="text-[11.5px] font-semibold text-[#6b5e65]">
                              {item.organization}
                              {item.deadline ? ` · Deadline: ${item.deadline}` : ""}
                            </div>
                          )}
                          {item.description && (
                            <p className="text-[11.5px] text-[#8b7e85] line-clamp-2">
                              {item.description}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={savingPreviewIdx === idx || savingAllPreviews}
                          onClick={() => handleSavePreview(item, idx)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#e04f96] hover:bg-[#cf3478] text-white text-[11.5px] font-extrabold shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {savingPreviewIdx === idx ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          <span>Save</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 3: MANUAL SAVE */}
          {activeSubTab === "manual" && (
            <form
              onSubmit={handleManualSave}
              className="bg-white border border-pink-100 rounded-3xl p-5 space-y-4"
            >
              <h3 className="text-[15px] font-black text-[#2a2026]">
                Save Opportunity to Extension Library
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={manualForm.title}
                    onChange={(e) => setManualForm({ ...manualForm, title: e.target.value })}
                    placeholder="e.g. Grace Hopper Scholarship"
                    className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                    Type *
                  </label>
                  <select
                    value={manualForm.type}
                    onChange={(e) => setManualForm({ ...manualForm, type: e.target.value })}
                    className="w-full rounded-xl border border-pink-100 bg-white px-3 py-2 text-[12px] font-semibold capitalize outline-none focus:border-[#e04f96]"
                  >
                    {OPPORTUNITY_TYPES.filter((t) => t !== "all").map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                    Source URL *
                  </label>
                  <input
                    type="url"
                    required
                    value={manualForm.sourceUrl}
                    onChange={(e) => setManualForm({ ...manualForm, sourceUrl: e.target.value })}
                    placeholder="https://example.org/opportunity"
                    className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                    Application URL
                  </label>
                  <input
                    type="url"
                    value={manualForm.applicationUrl}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, applicationUrl: e.target.value })
                    }
                    placeholder="https://example.org/apply"
                    className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                    Organization
                  </label>
                  <input
                    type="text"
                    value={manualForm.organization}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, organization: e.target.value })
                    }
                    placeholder="e.g. AnitaB.org"
                    className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                    Deadline (e.g. Dec 15, 2026 or Rolling)
                  </label>
                  <input
                    type="text"
                    value={manualForm.deadline}
                    onChange={(e) => setManualForm({ ...manualForm, deadline: e.target.value })}
                    placeholder="December 15, 2026"
                    className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                    Country / City
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={manualForm.country}
                      onChange={(e) => setManualForm({ ...manualForm, country: e.target.value })}
                      placeholder="Country"
                      className="rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                    />
                    <input
                      type="text"
                      value={manualForm.city}
                      onChange={(e) => setManualForm({ ...manualForm, city: e.target.value })}
                      placeholder="City"
                      className="rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={manualForm.tags}
                    onChange={(e) => setManualForm({ ...manualForm, tags: e.target.value })}
                    placeholder="STEM, Undergraduate, Fully Funded"
                    className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={manualForm.eligibility}
                  onChange={(e) => setManualForm({ ...manualForm, eligibility: e.target.value })}
                  placeholder="Eligibility"
                  className="rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                />
                <input
                  type="text"
                  value={manualForm.degreeLevel}
                  onChange={(e) => setManualForm({ ...manualForm, degreeLevel: e.target.value })}
                  placeholder="Degree Level"
                  className="rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                />
                <input
                  type="text"
                  value={manualForm.fundingStatus}
                  onChange={(e) => setManualForm({ ...manualForm, fundingStatus: e.target.value })}
                  placeholder="Funding Status (e.g. Fully Funded)"
                  className="rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
                />
              </div>

              <textarea
                rows={3}
                value={manualForm.description}
                onChange={(e) => setManualForm({ ...manualForm, description: e.target.value })}
                placeholder="Description..."
                className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#e04f96]"
              />

              <label className="inline-flex items-center gap-2 text-[12px] font-bold text-[#2a2026] cursor-pointer">
                <input
                  type="checkbox"
                  checked={manualForm.isOnline}
                  onChange={(e) => setManualForm({ ...manualForm, isOnline: e.target.checked })}
                  className="accent-[#e04f96]"
                />
                <span>Online / Remote Opportunity</span>
              </label>

              <div>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#e04f96] hover:bg-[#cf3478] text-white text-[12.5px] font-black cursor-pointer disabled:opacity-50"
                >
                  {savingManual ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>Save Opportunity</span>
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {/* Share by Email Modal */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowShareModal(false)}
        >
          <form
            onSubmit={handleShareByEmail}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-pink-100 pb-3">
              <h3 className="text-[16px] font-black text-[#2a2026]">
                Share {selectedIds.length} Opportunit{selectedIds.length === 1 ? "y" : "ies"} by Email
              </h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-[#2a2026] mb-1">
                Recipient Email *
              </label>
              <input
                type="email"
                required
                value={shareRecipient}
                onChange={(e) => setShareRecipient(e.target.value)}
                placeholder="friend@example.com"
                className="w-full rounded-xl border border-pink-100 bg-[#fff7fa]/60 px-3.5 py-2.5 text-[12.5px] font-semibold outline-none focus:border-[#e04f96]"
              />
            </div>
            <button
              type="submit"
              disabled={sharing}
              className="w-full py-2.5 rounded-xl bg-[#e04f96] hover:bg-[#cf3478] text-white text-[13px] font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {sharing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>Send Email</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
