import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationBarProps {
  totalItems: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
  accent?: "indigo" | "pink";
  className?: string;
}

export function paginateList<T>(items: T[], currentPage: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageItems = items.slice(startIdx, startIdx + pageSize);
  return { totalPages, safePage, startIdx, pageItems };
}

export function PaginationBar({
  totalItems,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [6, 10, 20, 50],
  itemLabel = "items",
  accent = "indigo",
  className = "",
}: PaginationBarProps) {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, totalItems);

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

  const isPink = accent === "pink";
  const activeBtnCls = isPink
    ? "bg-[#e04f96] text-white border-[#e04f96] shadow-xs"
    : "bg-[#4f46e5] text-white border-[#4f46e5] shadow-xs";
  const hoverBtnCls = isPink
    ? "hover:border-[#e04f96] hover:text-[#e04f96]"
    : "hover:border-[#4f46e5] hover:text-[#4f46e5]";
  const selectFocusCls = isPink
    ? "focus:border-[#e04f96]"
    : "focus:border-[#4f46e5]";

  return (
    <div
      className={`px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-center gap-3 text-[12px] font-semibold text-slate-500">
        <span>
          Showing <strong className="text-slate-900">{startIdx + 1}</strong>–
          <strong className="text-slate-900">{endIdx}</strong> of{" "}
          <strong className="text-slate-900">{totalItems}</strong> {itemLabel}
        </span>
        {onPageSizeChange && (
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className={`rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11.5px] font-bold text-slate-700 outline-none cursor-pointer ${selectFocusCls}`}
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / page
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[12px] font-bold text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors ${hoverBtnCls}`}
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
              onClick={() => onPageChange(p)}
              className={`min-w-[32px] h-[32px] px-2 rounded-lg text-[12px] font-extrabold border transition-colors cursor-pointer ${
                safePage === p
                  ? activeBtnCls
                  : `bg-white text-slate-600 border-slate-200 ${hoverBtnCls}`
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[12px] font-bold text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors ${hoverBtnCls}`}
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
