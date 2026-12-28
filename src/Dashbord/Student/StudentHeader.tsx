import { Bell, MoreVertical, Calendar, Clock, X, Check } from "lucide-react";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { API_BASE } from "../../lib/api";
import { getSocket } from "../../lib/socket";
import { toast } from "sonner";
import gocLogo from "../../Assets/logo.png";

interface StudentHeaderProps {
  user: { name: string; username: string } | null;
  onLogout: () => void;
}

export function StudentHeader({ user, onLogout }: StudentHeaderProps) {
  const [extensionOn, setExtensionOn] = useState(true);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showPopover, setShowPopover] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem("goc_token");
      if (!token) return;

      const res = await fetch(`${API_BASE}/api/users/reminders`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        const items: any[] = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (data.reminders) {
          data.reminders.forEach((r: any) => {
            const d = new Date(r.date);
            if (!r.isCompleted) {
              let displayType = "Personal Reminder";
              if (r.type === "application_status") displayType = "Application Status";
              else if (r.type === "saved_deadline") displayType = "Saved Deadline";
              else if (r.type === "application_deadline") displayType = "Application Deadline";

              items.push({
                id: r._id,
                title: r.title,
                date: d,
                type: displayType,
                notes: r.notes || "",
                status: r.status
              });
            }
          });
        }

        if (data.savedOpportunities) {
          data.savedOpportunities.forEach((opp: any) => {
            if (opp.deadline) {
              const d = new Date(opp.deadline);
              if (!isNaN(d.getTime()) && d >= today) {
                items.push({
                  id: opp._id,
                  title: `${opp.title}`,
                  date: d,
                  type: "Saved Deadline"
                });
              }
            }
          });
        }

        if (data.appliedOpportunities) {
          data.appliedOpportunities.forEach((opp: any) => {
            if (opp.deadline) {
              const d = new Date(opp.deadline);
              if (!isNaN(d.getTime()) && d >= today) {
                items.push({
                  id: opp._id,
                  title: `${opp.title}`,
                  date: d,
                  type: "Applied Deadline"
                });
              }
            }
          });
        }

        items.sort((a, b) => b.date.getTime() - a.date.getTime());
        setNotifications(items);
      }
    } catch (err) {
      console.error("Failed to load notifications", err);
    }
  };

  useEffect(() => {
    fetchNotifications();

    const handleUpdate = () => fetchNotifications();
    window.addEventListener("goc_user_updated", handleUpdate);

    // Socket notification listener
    const socket = getSocket();
    const handleNewNotification = (data: any) => {
      fetchNotifications();
      window.dispatchEvent(new Event("goc_user_updated"));

      if (data.status === "Approved" || data.status === "Accepted") {
        toast.success(data.title, { description: data.notes });
      } else if (data.status === "Rejected") {
        toast.error(data.title, { description: data.notes });
      } else {
        toast.info(data.title, { description: data.notes });
      }
    };

    if (socket) {
      socket.on("notification:new", handleNewNotification);
    }

    return () => {
      window.removeEventListener("goc_user_updated", handleUpdate);
      if (socket) {
        socket.off("notification:new", handleNewNotification);
      }
    };
  }, []);

  return (
    <div className="pt-[18px] pb-4 px-[22px] mb-[18px] border-b border-gray-100 flex items-center justify-between gap-3 flex-wrap relative">
      {/* Left side */}
      <div className="flex items-center gap-2.5">
        <img src={gocLogo} alt="Girls On Campus logo" className="h-10 w-10 object-contain" />
        <div className="flex flex-col">
          <h2 className="text-base font-extrabold text-[#cf3478]">GOC Extension</h2>
          <p className="text-[11.5px] text-[#8b7e85] font-semibold">Opportunities. Community. Growth.</p>
        </div>
      </div>

      {/* Right side */}
      <div className="flex items-center gap-[14px]">
        {/* Toggle Pill */}
        <div className="flex items-center gap-[10px] border border-[#f1e4e9] rounded-[24px] py-[6px] pl-[14px] pr-[8px] bg-white">
          <span className="text-[12px] font-bold text-[#2a2026]">Extension {extensionOn ? "ON" : "OFF"}</span>
          <button
            onClick={() => setExtensionOn(!extensionOn)}
            className={`w-[40px] h-[22px] rounded-[22px] relative transition-colors cursor-pointer ${
              extensionOn ? "bg-[#f14f98]" : "bg-[#e8dbe1]"
            }`}
          >
            <motion.div
              layout
              className="absolute top-[2px] w-[18px] h-[18px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.2)]"
              animate={{ right: extensionOn ? "2px" : "20px" }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            />
          </button>
        </div>

        {/* Bell with Dynamic Count Badge & Dropdown */}
        <div className="relative">
          <button 
            onClick={() => setShowPopover(!showPopover)}
            className="relative w-[34px] h-[34px] rounded-full flex items-center justify-center text-[#8b7e85] hover:bg-[#fff7fa] hover:text-[#cf3478] transition-colors cursor-pointer"
            title="Notifications"
          >
            <Bell className="h-[18px] w-[18px]" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-[#f14f98] text-white text-[10px] font-black h-4.5 min-w-[18px] px-1 rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                {notifications.length}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Popover */}
          <AnimatePresence>
            {showPopover && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowPopover(false)} />
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-80 bg-white rounded-3xl shadow-2xl border border-[#f1e4e9] z-50 overflow-hidden"
                >
                  <div className="p-4 bg-[#fff7fa] border-b border-[#f1e4e9] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-[#f14f98]" />
                      <span className="text-xs font-black text-[#2a2026]">
                        Upcoming Reminders ({notifications.length})
                      </span>
                    </div>
                    <button 
                      onClick={() => setShowPopover(false)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-full"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-[#f9f0f5]">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs font-semibold text-slate-400">
                        No upcoming deadlines or reminders.
                      </div>
                    ) : (
                      notifications.map((item, idx) => (
                        <div key={idx} className="p-3.5 hover:bg-[#fff7fa] transition-colors space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[9.5px] font-black uppercase tracking-wider text-[#f14f98] bg-[#fde8f1] px-2 py-0.5 rounded-full">
                              {item.type}
                            </span>
                            <span className="text-[10.5px] font-bold text-slate-500 flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {item.date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-[#2a2026] leading-snug">
                            {item.title}
                          </p>
                          {item.notes && (
                            <p className="text-[11px] font-medium text-slate-600 leading-snug mt-0.5">
                              {item.notes}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        {/* Avatar */}
        <button
          onClick={() => {
            window.dispatchEvent(new CustomEvent("goc_navigate_settings", { detail: "Settings" }));
          }}
          className="w-[34px] h-[34px] rounded-full bg-[#fde8f1] text-[#f14f98] font-bold text-[15px] flex items-center justify-center hover:brightness-95 transition-all cursor-pointer"
          title="View Profile"
        >
          {user?.name?.[0] || "K"}
        </button>

        {/* More Options (Three Dots) */}
        <div className="relative">
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="w-[34px] h-[34px] rounded-full flex items-center justify-center text-[#8b7e85] text-base hover:bg-[#fff7fa] hover:text-[#f14f98] transition-colors cursor-pointer"
            title="More Options"
          >
            <MoreVertical className="h-[18px] w-[18px]" />
          </button>

          {/* More Options Dropdown Menu */}
          <AnimatePresence>
            {showProfileMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowProfileMenu(false)} />
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-[#f1e4e9] z-50 overflow-hidden py-1"
                >
                  <div className="px-4 py-2 border-b border-[#f9f0f5]">
                    <p className="text-xs font-black text-[#2a2026] truncate">{user?.name || "Student"}</p>
                    <p className="text-[10px] text-[#8b7e85] truncate">@{user?.username || "user"}</p>
                  </div>
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      window.dispatchEvent(new CustomEvent("goc_navigate_settings", { detail: "Settings" }));
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-bold text-gray-700 hover:bg-[#fff7fa] hover:text-[#f14f98] transition-colors"
                  >
                    Profile & Settings
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      window.dispatchEvent(new CustomEvent("goc_navigate_settings", { detail: "Extension" }));
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-bold text-gray-700 hover:bg-[#fff7fa] hover:text-[#f14f98] transition-colors"
                  >
                    Extension Info
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      onLogout();
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    Log out
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
