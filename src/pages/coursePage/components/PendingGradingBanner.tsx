import React from "react";
import { Loader2, RefreshCw } from "lucide-react";

interface PendingGradingBannerProps {
  onRefresh?: () => void;
  isRefreshing?: boolean;
  autoPollStopped?: boolean;
}

export const PendingGradingBanner: React.FC<PendingGradingBannerProps> = ({
  onRefresh,
  isRefreshing = false,
  autoPollStopped = false,
}) => {
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200/80 text-amber-700 flex items-center justify-center shrink-0">
          <Loader2 className={`w-5 h-5 ${autoPollStopped ? "" : "animate-spin"}`} />
        </div>
        <div className="min-w-0 space-y-0.5">
          <div className="text-sm sm:text-base font-bold text-amber-900">
            {autoPollStopped
              ? "Bài tự luận vẫn đang chờ chấm điểm"
              : "AI đang chấm bài tự luận của bạn..."}
          </div>
          <p className="m-0 text-xs sm:text-sm text-amber-800/90 leading-relaxed">
            {autoPollStopped
              ? "Hệ thống (AI hoặc giáo viên) đang xử lý bài nộp. Bạn có thể bấm cập nhật hoặc quay lại xem điểm sau — không cần làm lại bài."
              : "Bài làm đã được nộp thành công. Điểm sẽ tự động cập nhật sau ít giây — bạn không cần làm lại bài."}
          </p>
        </div>
      </div>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 font-semibold text-xs sm:text-sm hover:bg-amber-100/70 transition flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
          <span>{isRefreshing ? "Đang kiểm tra..." : "Cập nhật ngay"}</span>
        </button>
      )}
    </div>
  );
};
