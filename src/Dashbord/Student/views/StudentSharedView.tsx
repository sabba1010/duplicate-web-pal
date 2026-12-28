import { motion } from "framer-motion";
import { Bookmark, Send, Share2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { API_BASE } from "../../../lib/api";

interface OpportunityOption {
  _id: string;
  title: string;
  status?: string;
}

interface ShareRecord {
  _id: string;
  opportunity?: OpportunityOption | null;
  sender?: { name?: string };
  recipient?: { name?: string } | null;
  recipientEmail?: string;
  notes?: string;
  sharedAt: string;
}

interface ReferralRecord {
  _id: string;
  name: string;
  email: string;
  createdAt: string;
}

export function StudentSharedView() {
  const [received, setReceived] = useState<ShareRecord[]>([]);
  const [sent, setSent] = useState<ShareRecord[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityOption[]>([]);
  const [user, setUser] = useState<{ username?: string } | null>(null);
  const [hasOpportunityAccess, setHasOpportunityAccess] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showShareModal, setShowShareModal] = useState(false);
  const [opportunityId, setOpportunityId] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savingId, setSavingId] = useState("");

  const loadData = async () => {
    const token = localStorage.getItem("goc_token");
    if (!token) {
      setError("Please sign in again to view shared opportunities.");
      setLoading(false);
      return;
    }

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [sharesRes, opportunitiesRes, userRes, referralsRes] = await Promise.all([
        fetch(`${API_BASE}/api/users/shared`, { headers }),
        fetch(`${API_BASE}/api/opportunities`, { headers }),
        fetch(`${API_BASE}/api/users/me`, { headers }),
        fetch(`${API_BASE}/api/users/referrals`, { headers }),
      ]);
      const [sharesData, opportunitiesData, userData, referralsData] = await Promise.all([
        sharesRes.json(),
        opportunitiesRes.json(),
        userRes.json(),
        referralsRes.json(),
      ]);
      if (!sharesRes.ok)
        throw new Error(sharesData.message || "Failed to load shared opportunities");
      if (!opportunitiesRes.ok && opportunitiesRes.status !== 403)
        throw new Error(opportunitiesData.message || "Failed to load opportunities");
      if (!userRes.ok) throw new Error(userData.message || "Failed to load your profile");
      if (!referralsRes.ok)
        throw new Error(referralsData.message || "Failed to load your referrals");

      setReceived(sharesData.received || []);
      setSent(sharesData.sent || []);
      setReferrals(referralsData.referrals || []);
      setHasOpportunityAccess(opportunitiesRes.ok);
      setOpportunities(
        (opportunitiesData.opportunities || []).filter(
          (item: OpportunityOption) => item.status === "Published",
        ),
      );
      setUser(userData.user);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load shared opportunities");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleShare = async (event: React.FormEvent) => {
    event.preventDefault();
    const token = localStorage.getItem("goc_token");
    const opportunity = opportunities.find((item) => item._id === opportunityId);
    if (!token || !opportunity) {
      setError("Choose a published opportunity before sharing.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_BASE}/api/users/share-opportunity`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ opportunityId, email: recipientEmail, notes: note }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not share this opportunity");

      const referral = user?.username ? `&ref=${encodeURIComponent(user.username)}` : "";
      const signupUrl = `${window.location.origin}/signup?opportunity=${encodeURIComponent(opportunityId)}${referral}`;
      const message = [
        note.trim(),
        `I thought you might like this opportunity: ${opportunity.title}`,
        `Sign up or log in to Girls On Campus to see it: ${signupUrl}`,
      ]
        .filter(Boolean)
        .join("\n\n");
      const mailto = `mailto:${encodeURIComponent(recipientEmail.trim())}?subject=${encodeURIComponent(`Opportunity for you: ${opportunity.title}`)}&body=${encodeURIComponent(message)}`;
      window.location.href = mailto;
      setShowShareModal(false);
      setRecipientEmail("");
      setNote("");
      setOpportunityId("");
      await loadData();
      toast.success("Share saved and an email draft was opened.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share this opportunity");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSave = async (id: string) => {
    const token = localStorage.getItem("goc_token");
    if (!token) return;
    setSavingId(id);
    try {
      const response = await fetch(`${API_BASE}/api/users/save-opportunity/${id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save this opportunity");
      window.dispatchEvent(new Event("goc_user_updated"));
      toast.success("Opportunity saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save this opportunity");
    } finally {
      setSavingId("");
    }
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl border border-pink-100 shadow-sm p-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="p-2 bg-pink-50 rounded-xl">
            <Share2 className="h-5 w-5 text-[#e04f96]" />
          </div>
          <div>
            <h2 className="text-xl font-black text-[#2d1b28]">Shared with you</h2>
            <p className="text-[12px] text-gray-400">
              Opportunities your friends thought you'd love.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-100 p-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-white rounded-3xl border border-pink-100 shadow-sm p-5"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-[13px] text-[#2d1b28]">Received</h3>
            <span className="text-[10px] font-bold bg-pink-100 text-[#e04f96] px-2 py-0.5 rounded-full">
              {received.length}
            </span>
          </div>
          {loading ? (
            <p className="py-6 text-center text-xs text-gray-400">Loading shares...</p>
          ) : received.length === 0 ? (
            <p className="py-6 text-center text-xs text-gray-400">
              No opportunities have been shared with you yet.
            </p>
          ) : (
            <div className="space-y-3">
              {received.map((share) => (
                <div
                  key={share._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-pink-50"
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-bold text-[#2d1b28]">
                      {share.sender?.name || "A friend"}{" "}
                      <span className="font-normal text-gray-400">shared</span>
                    </div>
                    <div className="text-[11px] text-[#e04f96] font-semibold truncate">
                      {share.opportunity?.title || "Opportunity no longer available"}
                    </div>
                    {share.notes && <p className="text-[10px] text-gray-500 mt-1">{share.notes}</p>}
                    <div className="text-[9px] text-gray-400 mt-1">
                      {formatDate(share.sharedAt)}
                    </div>
                  </div>
                  {share.opportunity?._id && (
                    <button
                      onClick={() => {
                        const id = share.opportunity?._id;
                        if (id) void handleSave(id);
                      }}
                      disabled={savingId === share.opportunity._id}
                      title="Save opportunity"
                      className="text-gray-300 hover:text-[#e04f96] disabled:opacity-50"
                    >
                      <Bookmark className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-pink-50">
            {hasOpportunityAccess ? (
              <button
                onClick={() => setShowShareModal(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-dashed border-pink-200 text-[12px] font-semibold text-[#e04f96] hover:bg-pink-50 transition-colors"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share an opportunity with a friend
              </button>
            ) : (
              <button
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("goc_navigate_settings", { detail: "Resources" }),
                  )
                }
                className="w-full text-center text-[11px] font-semibold text-[#e04f96] hover:underline"
              >
                Get membership to share new opportunities
              </button>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-3xl border border-pink-100 shadow-sm p-5"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-[13px] text-[#2d1b28]">Sent by you</h3>
            <span className="text-[10px] font-bold bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
              {sent.length} sent
            </span>
          </div>
          {loading ? (
            <p className="py-6 text-center text-xs text-gray-400">Loading shares...</p>
          ) : sent.length === 0 ? (
            <p className="py-6 text-center text-xs text-gray-400">
              Your shared opportunities will appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {sent.map((share) => (
                <div
                  key={share._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-gray-100"
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-bold text-[#2d1b28] truncate">
                      To {share.recipient?.name || share.recipientEmail}
                    </div>
                    <div className="text-[11px] text-[#e04f96] font-semibold truncate">
                      {share.opportunity?.title || "Opportunity no longer available"}
                    </div>
                    <div className="text-[9px] text-gray-400 mt-1">
                      {formatDate(share.sharedAt)}
                    </div>
                  </div>
                  <Send className="h-3.5 w-3.5 text-[#e04f96] shrink-0" />
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      <section className="bg-white rounded-3xl border border-pink-100 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-[13px] text-[#2d1b28]">
              Friends who joined with your referral
            </h3>
            <p className="text-[11px] text-gray-400 mt-1">
              Signups using your referral code appear here.
            </p>
          </div>
          <span className="text-[10px] font-bold bg-pink-100 text-[#e04f96] px-2 py-0.5 rounded-full">
            {referrals.length} joined
          </span>
        </div>
        {loading ? (
          <p className="py-4 text-center text-xs text-gray-400">Loading referrals...</p>
        ) : referrals.length === 0 ? (
          <p className="py-4 text-center text-xs text-gray-400">
            No friends have joined with your referral yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {referrals.map((referral) => (
              <div key={referral._id} className="rounded-2xl border border-pink-50 p-3">
                <div className="text-[12px] font-bold text-[#2d1b28]">{referral.name}</div>
                <div className="text-[10px] text-gray-500">{referral.email}</div>
                <div className="text-[9px] text-gray-400 mt-1">
                  Joined {formatDate(referral.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {showShareModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setShowShareModal(false)}
        >
          <form
            onSubmit={handleShare}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-[#2d1b28]">Share an opportunity</h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block text-xs font-bold text-gray-600">
              Opportunity
              <select
                required
                value={opportunityId}
                onChange={(event) => setOpportunityId(event.target.value)}
                className="mt-1 w-full rounded-xl border border-pink-100 p-3 text-sm outline-none focus:border-[#e04f96]"
              >
                <option value="">Choose an opportunity</option>
                {opportunities.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-bold text-gray-600">
              Friend's email
              <input
                required
                type="email"
                value={recipientEmail}
                onChange={(event) => setRecipientEmail(event.target.value)}
                className="mt-1 w-full rounded-xl border border-pink-100 p-3 text-sm outline-none focus:border-[#e04f96]"
                placeholder="friend@example.com"
              />
            </label>
            <label className="block text-xs font-bold text-gray-600">
              Add a note (optional)
              <textarea
                maxLength={500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className="mt-1 w-full rounded-xl border border-pink-100 p-3 text-sm outline-none focus:border-[#e04f96] resize-y"
                rows={3}
              />
            </label>
            <p className="text-[11px] text-gray-400">
              This saves the share in your account and opens an email draft for your friend.
            </p>
            <button
              type="submit"
              disabled={isSubmitting || opportunities.length === 0}
              className="w-full rounded-xl bg-[#e04f96] py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {isSubmitting ? "Sharing..." : "Share and open email"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
