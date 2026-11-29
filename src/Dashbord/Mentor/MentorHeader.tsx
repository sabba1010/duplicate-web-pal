import { LogOut, Sparkles } from "lucide-react";

interface MentorHeaderProps {
  mentor: {
    name: string;
    username: string;
    avatar: string;
  };
  onLogout: () => void;
}

export function MentorHeader({ mentor, onLogout }: MentorHeaderProps) {
  return (
    <header className="pt-[18px] pb-4 px-[22px] mb-[18px] border-b border-gray-100 flex items-center justify-between gap-3 flex-wrap shrink-0">
      <div className="flex flex-col">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-extrabold text-[#cf3478]">
            Mentor Dashboard
          </h2>
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#fff7fa] text-[#f14f98] border border-[#fde8f1]">
            <Sparkles className="w-2.5 h-2.5" />
            Mentor
          </span>
        </div>
        <p className="text-[11.5px] text-[#8b7e85] font-semibold">
          Manage your profile image, name, description, and account password.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2.5 bg-[#fff7fa] border border-[#f1e4e9] rounded-full py-1 pl-1.5 pr-3.5">
          {mentor.avatar ? (
            <img
              src={mentor.avatar}
              alt={mentor.name || "Mentor"}
              className="w-7 h-7 rounded-full object-cover border border-pink-200"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-[#f14f98] text-white font-extrabold text-xs flex items-center justify-center uppercase">
              {(mentor.name || "M")[0]}
            </div>
          )}
          <div className="text-left leading-tight">
            <div className="text-[12px] font-extrabold text-[#2a2026] max-w-[140px] truncate">
              {mentor.name || "Mentor"}
            </div>
            {mentor.username && (
              <div className="text-[10px] font-semibold text-[#8b7e85] truncate">
                @{mentor.username}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="h-9 px-3 rounded-full border border-rose-200 text-rose-500 hover:bg-rose-50 text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Log Out"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
