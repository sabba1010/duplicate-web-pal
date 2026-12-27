import { useState, useEffect, useCallback } from "react";
import {
  Chrome,
  Search,
  RefreshCw,
  Loader2,
  Gift,
  ShieldCheck,
  Trash2,
  Bell,
  Users,
  Sparkles,
  AlertCircle,
  Check,
  LogIn,
  LogOut,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { API_BASE } from "../../../lib/api";
import { StudentExtensionView } from "../../Student/views/StudentExtensionView";

interface ExtensionAccount {
  id: string;
  name?: string;
  email?: string;
  isAdmin?: boolean;
  isSubscribed?: boolean;
  subscriptionEndDate?: number | string | null;
  pendingReferralCount?: number;
  address?: string;
  state?: string;
  country?: string;
}

function formatEpochDate(val?: number | string | null): string {
  if (val === undefined || val === null || val === "") return "—";
  const num = Number(val);
  const d =
    Number.isFinite(num) && num > 1000000000 ? new Date(num) : new Date(String(val));
  if (isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function isFutureEnd(val?: number | string | null): boolean {
  if (val === undefined || val === null || val === "") return false;
  const num = Number(val);
  const ms = Number.isFinite(num) && num > 1000000000 ? num : new Date(String(val)).getTime();
  return Number.isFinite(ms) && ms > Date.now();
}

export function AdminExtensionView() {
  const [activeTab, setActiveTab] = useState<"users" | "library">("users");
  const [searchQuery, setSearchQuery] = useState("");
  const [users, setUsers] = useState<ExtensionAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Extension Admin account link status
  const [extConnected, setExtConnected] = useState(false);
  const [extAdminEmail, setExtAdminEmail] = useState("");
  const [extIsAdmin, setExtIsAdmin] = useState(false);
  const [apiAvailable, setApiAvailable] = useState<boolean | null>(null);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [connecting, setConnecting] = useState(false);

  // Per-row action loading state
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const showToast = (msg: string) => {
    setError("");
    setSuccess(msg);
    setTimeout(() => setSuccess(""), 5000);
  };

  const fetchStatusAndUsers = useCallback(async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    setApiAvailable(null);
    try {
      const [statusRes, usersRes] = await Promise.all([
        fetch(`${API_BASE}/api/extension/status`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE}/api/extension/admin/users`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      const statusData = await statusRes.json().catch(() => ({}));
      if (statusRes.ok && statusData.success) {
        setExtConnected(Boolean(statusData.connected));
        setExtAdminEmail(statusData.extensionUser?.email || "");
        setExtIsAdmin(Boolean(statusData.extensionUser?.isAdmin));
      }

      const usersData = await usersRes.json().catch(() => ({}));
      if (!usersRes.ok) {
        setApiAvailable(false);
        throw new Error(usersData.message || "Could not load Extension users");
      }
      setUsers(usersData.users || []);
      setApiAvailable(true);
    } catch (err: any) {
      setApiAvailable(false);
      setError(err.message || "Failed to sync with GOC Extension backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatusAndUsers();
  }, [fetchStatusAndUsers]);

  const handleConnectAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setConnecting(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/extension/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Extension login failed");
      setShowConnectModal(false);
      setLoginPassword("");
      await fetchStatusAndUsers();
      showToast(
        data.extensionUser?.isAdmin
          ? `Connected Extension Admin (${data.extensionUser.email})!`
          : `Connected as ${data.extensionUser?.email}. Note: this account is not marked isAdmin on the Extension backend.`
      );
    } catch (err: any) {
      setError(err.message || "Failed to sign in to Extension.");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    await fetch(`${API_BASE}/api/extension/disconnect`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    setExtConnected(false);
    setExtAdminEmail("");
    setExtIsAdmin(false);
    showToast("Disconnected Extension Admin account.");
  };

  const handleGiveFreeMonth = async (u: ExtensionAccount) => {
    if (!extConnected) {
      setShowConnectModal(true);
      return;
    }
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setBusyKey(`month:${u.id}`);
    setError("");
    try {
      const res = await fetch(
        `${API_BASE}/api/extension/admin/users/${u.id}/give-free-month`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to grant free month");
      await fetchStatusAndUsers();
      showToast(`Granted +1 free month to ${u.email || u.name}!`);
    } catch (err: any) {
      setError(err.message || "Could not grant free month.");
    } finally {
      setBusyKey(null);
    }
  };

  const handlePromoteAdmin = async (u: ExtensionAccount) => {
    if (!extConnected) {
      setShowConnectModal(true);
      return;
    }
    if (
      !window.confirm(
        `Promote ${u.email || u.name} to GOC Extension Admin? (Note: the Extension API only supports promoting to admin and cannot demote via API.)`
      )
    ) {
      return;
    }
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setBusyKey(`admin:${u.id}`);
    setError("");
    try {
      const res = await fetch(
        `${API_BASE}/api/extension/admin/users/${u.id}/promote-admin`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to promote user");
      await fetchStatusAndUsers();
      showToast(`${u.email || u.name} promoted to Extension Admin.`);
    } catch (err: any) {
      setError(err.message || "Could not promote user.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteUser = async (u: ExtensionAccount) => {
    if (!extConnected) {
      setShowConnectModal(true);
      return;
    }
    if (
      !window.confirm(
        `Permanently delete Extension account ${u.email || u.name}? This cannot be undone.`
      )
    ) {
      return;
    }
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setBusyKey(`del:${u.id}`);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/extension/admin/users/${u.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to delete user");
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
      showToast(`Deleted Extension user ${u.email || u.name}.`);
    } catch (err: any) {
      setError(err.message || "Could not delete Extension user.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleSendReminder = async (u: ExtensionAccount) => {
    if (!u.email) return;
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setBusyKey(`rem:${u.id}`);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/extension/admin/send-reminder`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: u.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to send reminder");
      showToast(
        data.opportunity
          ? `Reminder sent to ${u.email} for "${data.opportunity}" (${data.count || 1} saved).`
          : `${u.email}: ${data.message || "Reminder processed"}`
      );
    } catch (err: any) {
      setError(err.message || "Could not send reminder email.");
    } finally {
      setBusyKey(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      (u.name || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.country || "").toLowerCase().includes(q) ||
      (u.state || "").toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedUsers = filteredUsers.slice(startIdx, startIdx + pageSize);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, pageSize]);

  const getPageNumbers = (): (number | "...")[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | "...")[] = [1];
    if (safePage > 3) pages.push("...");
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let p = start; p <= end; p++) pages.push(p);
    if (safePage < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  };

  const subscribedCount = users.filter(
    (u) => u.isSubscribed || isFutureEnd(u.subscriptionEndDate)
  ).length;
  const adminCount = users.filter((u) => u.isAdmin).length;
  const totalReferrals = users.reduce(
    (sum, u) => sum + (Number(u.pendingReferralCount) || 0),
    0
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Chrome className="h-5 w-5" />
              </div>
              <h2 className="text-[22px] font-black text-slate-900 tracking-tight">
                GOC Chrome Extension Management
              </h2>
              <span
                className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                  apiAvailable === true
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : apiAvailable === false
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-slate-50 text-slate-600 border-slate-200"
                }`}
              >
                {apiAvailable === true
                  ? "API Reachable"
                  : apiAvailable === false
                    ? "API Unavailable"
                    : "Checking API"}
              </span>
            </div>
            <p className="text-[13px] text-slate-500 font-semibold mt-1">
              Manage Extension users, grant free months, send deadline reminders, and test AI extraction via app.girlsoncampus.org.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {extConnected ? (
              <div className="flex items-center gap-2 bg-indigo-50/70 border border-indigo-200 rounded-full pl-3.5 pr-2 py-1.5">
                <span className="text-[11.5px] font-extrabold text-indigo-800">
                  {extIsAdmin ? "Admin: " : "Linked: "}
                  {extAdminEmail}
                </span>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="p-1 rounded-full bg-white text-slate-500 hover:text-rose-600 cursor-pointer"
                  title="Disconnect Extension Account"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowConnectModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-extrabold transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Connect Extension Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={fetchStatusAndUsers}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-200 hover:border-indigo-400 text-slate-700 text-[12px] font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Extension Users
            </div>
            <div className="text-[22px] font-black text-slate-900 mt-0.5">{users.length}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
              Subscribed
            </div>
            <div className="text-[22px] font-black text-emerald-800 mt-0.5">{subscribedCount}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
              Extension Admins
            </div>
            <div className="text-[22px] font-black text-indigo-800 mt-0.5">{adminCount}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
              Pending Referrals
            </div>
            <div className="text-[22px] font-black text-amber-800 mt-0.5">{totalReferrals}</div>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => setActiveTab("users")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-extrabold border transition-colors cursor-pointer ${
              activeTab === "users"
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Extension Users ({users.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("library")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-extrabold border transition-colors cursor-pointer ${
              activeTab === "library"
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Saved Opportunities & AI Extractor</span>
          </button>
        </div>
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

      {activeTab === "users" ? (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search extension users by name, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 text-[12.5px] text-slate-700 rounded-full py-2 pl-9 pr-4 outline-none focus:border-indigo-500"
              />
            </div>
            {!extConnected && (
              <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                Connect your Extension Admin account above to grant free months, promote, or delete users.
              </span>
            )}
          </div>

          {loading ? (
            <div className="py-14 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold text-[10px] uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Extension User</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Subscription</th>
                    <th className="px-5 py-3.5">Referrals</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedUsers.map((u) => {
                    const activeSub =
                      Boolean(u.isSubscribed) || isFutureEnd(u.subscriptionEndDate);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="font-extrabold text-[13px] text-slate-900">
                            {u.name || "Unnamed"}
                          </div>
                          <div className="text-[11.5px] font-semibold text-slate-500">
                            {u.email}
                          </div>
                          {(u.state || u.country) && (
                            <div className="text-[10px] text-slate-400">
                              {[u.state, u.country].filter(Boolean).join(", ")}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          {u.isAdmin ? (
                            <span className="text-[10.5px] font-black uppercase px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                              Admin
                            </span>
                          ) : (
                            <span className="text-[10.5px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                              User
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          {activeSub ? (
                            <div>
                              <span className="text-[10.5px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Active
                              </span>
                              {u.subscriptionEndDate && (
                                <div className="text-[10px] text-slate-400 font-semibold mt-1">
                                  Ends {formatEpochDate(u.subscriptionEndDate)}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div>
                              <span className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                                Free / Inactive
                              </span>
                              {u.subscriptionEndDate && (
                                <div className="text-[10px] text-amber-600 font-semibold mt-1">
                                  Ended {formatEpochDate(u.subscriptionEndDate)}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-[12px] font-bold text-slate-600">
                          {u.pendingReferralCount ?? 0}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyKey === `month:${u.id}`}
                              onClick={() => handleGiveFreeMonth(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                              title="Grant +1 Free Month"
                            >
                              {busyKey === `month:${u.id}` ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Gift className="w-3 h-3" />
                              )}
                              <span>+1 Mo</span>
                            </button>

                            <button
                              type="button"
                              disabled={busyKey === `rem:${u.id}`}
                              onClick={() => handleSendReminder(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                              title="Send Deadline Reminder Email"
                            >
                              {busyKey === `rem:${u.id}` ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Bell className="w-3 h-3" />
                              )}
                              <span>Remind</span>
                            </button>

                            {!u.isAdmin && (
                              <button
                                type="button"
                                disabled={busyKey === `admin:${u.id}`}
                                onClick={() => handlePromoteAdmin(u)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                                title="Promote to Extension Admin"
                              >
                                {busyKey === `admin:${u.id}` ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <ShieldCheck className="w-3 h-3" />
                                )}
                                <span>Make Admin</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={busyKey === `del:${u.id}`}
                              onClick={() => handleDeleteUser(u)}
                              className="p-1.5 rounded-full bg-white border border-rose-200 text-rose-500 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                              title="Delete Extension Account"
                            >
                              {busyKey === `del:${u.id}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-500 font-semibold">
                        No Extension users match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Bar */}
          {!loading && filteredUsers.length > 0 && (
            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-[12px] font-semibold text-slate-500">
                <span>
                  Showing{" "}
                  <strong className="text-slate-800">{startIdx + 1}</strong>–
                  <strong className="text-slate-800">
                    {Math.min(startIdx + pageSize, filteredUsers.length)}
                  </strong>{" "}
                  of <strong className="text-slate-800">{filteredUsers.length}</strong> users
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11.5px] font-bold text-slate-700 outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value={8}>8 / page</option>
                  <option value={10}>10 / page</option>
                  <option value={20}>20 / page</option>
                  <option value={50}>50 / page</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[12px] font-bold text-slate-600 hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>

                {getPageNumbers().map((p, idx) =>
                  p === "..." ? (
                    <span
                      key={`dots-${idx}`}
                      className="px-2 text-[12px] font-bold text-slate-400 select-none"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCurrentPage(p)}
                      className={`min-w-[32px] h-[32px] px-2 rounded-lg text-[12px] font-extrabold border transition-colors cursor-pointer ${
                        safePage === p
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                          : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[12px] font-bold text-slate-600 hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <StudentExtensionView />
      )}

      {/* Connect Extension Admin Modal */}
      {showConnectModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowConnectModal(false)}
        >
          <form
            onSubmit={handleConnectAdmin}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-[16px] font-black text-slate-900">
                Connect GOC Extension Admin
              </h3>
              <button
                type="button"
                onClick={() => setShowConnectModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[12px] font-semibold text-slate-500">
              Sign in with your Extension Admin email and password to authorize Give Free Month, Promote Admin, and Delete User actions.
            </p>
            <div>
              <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                Extension Admin Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@girlsoncampus.org"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-[12.5px] font-semibold outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-[12.5px] font-semibold outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={connecting}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[13px] font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {connecting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              <span>Sign In & Connect</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
