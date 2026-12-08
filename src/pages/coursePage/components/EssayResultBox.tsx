import { Spin, Tag } from "antd";
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  RobotOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { SecureImage } from "../../../components/SecureImage";
import { EssayResult } from "../../../types/essay";

interface EssayResultBoxProps {
  essay: EssayResult;
}

export function EssayResultBox({ essay }: EssayResultBoxProps) {
  if (!essay) return null;

  if (essay.status === "pending_ai") {
    return (
      <div className="mt-3 p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 flex items-center gap-3 text-xs text-indigo-800">
        <Spin size="small" />
        <div>
          <div className="font-semibold">Đang chấm…</div>
          <div className="text-indigo-600/90">
            AI đang chấm bài tự luận của bạn (thường dưới 1 phút). Kết quả sẽ tự động cập nhật.
          </div>
        </div>
      </div>
    );
  }

  if (essay.status === "needs_teacher") {
    return (
      <div className="mt-3 p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-800">
        <ClockCircleOutlined className="text-amber-600 text-base shrink-0" />
        <div>
          <div className="font-semibold">Giáo viên sẽ chấm câu này</div>
          <div className="text-amber-700/90">
            Bài làm đã được ghi nhận. Giáo viên sẽ chấm và cập nhật điểm cho bạn sớm nhất.
          </div>
        </div>
      </div>
    );
  }

  if (essay.status === "unanswered") {
    return (
      <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 font-medium">
        Chưa làm (0 / {Number(essay.maxPoints)} điểm)
      </div>
    );
  }

  const pointsNum = essay.points != null ? Number(essay.points) : 0;
  const maxPointsNum = Number(essay.maxPoints ?? 0);
  const criteria = Array.isArray(essay.criteria) ? essay.criteria : [];
  const graderImages = Array.isArray(essay.graderImages) ? essay.graderImages : [];

  return (
    <div className="mt-3 p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <CheckCircleOutlined className="text-emerald-600 text-base" />
          <span className="font-bold text-sm text-emerald-900">
            Điểm: {pointsNum} / {maxPointsNum}
          </span>
        </div>
        {essay.gradedBy === "teacher" ? (
          <Tag color="purple" icon={<UserOutlined />} className="m-0 rounded-full border-none font-semibold">
            Giáo viên đã chấm
          </Tag>
        ) : (
          <Tag color="geekblue" icon={<RobotOutlined />} className="m-0 rounded-full border-none font-semibold">
            AI đã chấm
          </Tag>
        )}
      </div>

      {essay.comment && (
        <div className="p-2.5 rounded-xl bg-white border border-emerald-100 text-slate-700 leading-relaxed whitespace-pre-line">
          <span className="font-semibold text-slate-500 block mb-0.5 text-[11px] uppercase tracking-wide">
            Nhận xét
          </span>
          {essay.comment}
        </div>
      )}

      {criteria.length > 0 && (
        <div className="space-y-1.5">
          <span className="font-semibold text-slate-500 block text-[11px] uppercase tracking-wide">
            Chi tiết theo tiêu chí
          </span>
          <div className="space-y-1">
            {criteria.map((c, idx) => (
              <div
                key={idx}
                className="p-2 rounded-lg bg-white border border-slate-200/80 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-800">{c.name}</div>
                  {c.comment && (
                    <div className="text-slate-600 mt-0.5 whitespace-pre-line">{c.comment}</div>
                  )}
                </div>
                <Tag color="blue" className="m-0 rounded-full border-none font-bold shrink-0">
                  {Number(c.points)} / {Number(c.maxPoints)}
                </Tag>
              </div>
            ))}
          </div>
        </div>
      )}

      {graderImages.length > 0 && (
        <div className="space-y-1.5">
          <span className="font-semibold text-slate-500 block text-[11px] uppercase tracking-wide">
            Ảnh bài đã chấm ({graderImages.length})
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {graderImages.map((img, idx) => (
              <div
                key={img.id}
                className="rounded-xl overflow-hidden border border-slate-200 bg-white"
              >
                <SecureImage
                  src={img.url}
                  alt={`Ảnh chấm bài ${idx + 1}`}
                  previewable
                  maskText="Xem ảnh chấm"
                  className="w-full h-24 object-cover"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
