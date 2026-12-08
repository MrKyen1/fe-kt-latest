import React from "react";
import { Button, Tag } from "antd";
import {
  CheckOutlined,
  CloseOutlined,
  BulbOutlined,
  BookOutlined,
  EditOutlined,
} from "@ant-design/icons";
import { resolveMediaUrl } from "../../../../services/apiClient";
import { formatScore } from "../../../../utils/studentExamUtils";
import { AppImage } from "../../../../components/AppImagePreview";
import { SecureImage } from "../../../../components/SecureImage";
import { EssayResultBox } from "../../../coursePage/components/EssayResultBox";

const QUESTION_TYPE_LABELS: Record<string, string> = {
  single_choice: "Trắc nghiệm đơn",
  multiple_choice: "Trắc nghiệm nhiều đáp án",
  audio_choice: "Trắc nghiệm âm thanh",
  image_choice: "Trắc nghiệm hình ảnh",
  reading_comprehension: "Đọc hiểu",
  matching: "Ghép đôi",
  sentence_rewrite: "Viết lại câu",
  hint_rewrite: "Viết lại có gợi ý",
  word_ordering: "Sắp xếp từ",
  fill_in: "Điền vào chỗ trống",
  fill_blank: "Điền vào chỗ trống",
  "fill-in-the-blank": "Điền vào chỗ trống",
  short_answer: "Trả lời ngắn",
  essay: "Tự luận",
  error_correction: "Sửa lỗi sai",
  audio_fill_blanks: "Nghe & Điền từ",
  "audio-fill-blanks": "Nghe & Điền từ",
  audio_image_choice: "Trắc nghiệm âm thanh & hình ảnh",
  true_false: "Đúng / Sai",
  "true-false": "Đúng / Sai",
};

export function QuestionAnswerCard({
  ans,
  idx,
  onGradeEssay,
}: {
  ans: any;
  idx: number;
  onGradeEssay?: (answerId: string) => void;
}) {
  const qNumber = (ans.orderIndex ?? idx) + 1;
  const prompt = ans.prompt || ans.questionSnapshot?.prompt || ans.question?.prompt || `Câu hỏi ${qNumber}`;
  const isCorrect = ans.isCorrect;
  const questionType = ans.questionType || ans.questionSnapshot?.type || ans.question?.type || "";
  const options: any[] = ans.questionSnapshot?.options || ans.question?.options || [];

  // Parse studentAnswer & correctAnswer safely
  const parseAnswer = (raw: any) => {
    if (raw == null) return null;
    if (typeof raw === "object") return raw;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    }
    return raw;
  };

  const studentAns = parseAnswer(ans.studentAnswer);
  const correctAns = parseAnswer(ans.correctAnswer);

  const isEssayType = questionType === "essay";
  const essayData = ans.essay;
  const cardBorderBg = isEssayType
    ? essayData?.status === "graded"
      ? "border-indigo-200 bg-white"
      : "border-amber-200 bg-white"
    : isCorrect
      ? "border-emerald-200 bg-white"
      : "border-rose-200 bg-white";

  // Passage (Đoạn văn đọc hiểu)
  const passage =
    ans.questionSnapshot?.passage ||
    ans.questionSnapshot?.detail?.passage ||
    ans.question?.passage ||
    ans.question?.detail?.passage;

  // Media
  const rawMediaList: any[] = (() => {
    const m =
      ans.questionSnapshot?.media ||
      ans.question?.media ||
      ans.media ||
      ans.questionSnapshot?.detail?.media ||
      ans.question?.detail?.media;
    if (!m) return [];
    if (Array.isArray(m)) return m;
    return [m];
  })();

  const promptMediaList = rawMediaList.filter(
    (m: any) => m?.role !== "explanation_image" && m?.role !== "explanation_audio"
  );

  const explanationMediaList: any[] = (() => {
    const fromFeedback = ans.feedback?.explanationMedia;
    if (Array.isArray(fromFeedback) && fromFeedback.length > 0) return fromFeedback;
    return rawMediaList.filter(
      (m: any) => m?.role === "explanation_image" || m?.role === "explanation_audio"
    );
  })();

  // Explanation
  const explanation =
    ans.feedback?.explanation ||
    ans.questionSnapshot?.explanation ||
    ans.questionSnapshot?.feedback?.explanation ||
    ans.question?.explanation ||
    ans.question?.feedback?.explanation;

  // -------- A) Choice Options (single, multiple, audio, image, reading) --------
  const getStudentSelectedIds = (): string[] => {
    const ids: string[] = [];
    if (ans.studentSelectedOptions && Array.isArray(ans.studentSelectedOptions)) {
      ans.studentSelectedOptions.forEach((o: any) => {
        if (o?.id) ids.push(String(o.id));
        if (o?.value) ids.push(String(o.value));
        if (o?.label) ids.push(String(o.label));
      });
    }
    if (studentAns) {
      if (typeof studentAns === "string" || typeof studentAns === "number") {
        ids.push(String(studentAns));
      } else if (Array.isArray(studentAns)) {
        studentAns.forEach((item: any) => {
          if (typeof item === "string" || typeof item === "number") ids.push(String(item));
          else if (item?.id) ids.push(String(item.id));
          else if (item?.value) ids.push(String(item.value));
        });
      } else if (typeof studentAns === "object") {
        if (studentAns.selectedOptionId) ids.push(String(studentAns.selectedOptionId));
        if (Array.isArray(studentAns.selectedOptionIds)) {
          studentAns.selectedOptionIds.forEach((id: any) => ids.push(String(id)));
        }
        if (studentAns.optionId) ids.push(String(studentAns.optionId));
        if (studentAns.value && (typeof studentAns.value === "string" || typeof studentAns.value === "number")) {
          ids.push(String(studentAns.value));
        }
        if (studentAns.text && typeof studentAns.text === "string") {
          ids.push(studentAns.text);
        }
      }
    }
    return ids;
  };

  const getCorrectOptionIds = (): string[] => {
    const ids: string[] = [];
    if (ans.correctOptions && Array.isArray(ans.correctOptions)) {
      ans.correctOptions.forEach((o: any) => {
        if (o?.id) ids.push(String(o.id));
        if (o?.value) ids.push(String(o.value));
        if (o?.label) ids.push(String(o.label));
      });
    }
    if (correctAns) {
      if (typeof correctAns === "string" || typeof correctAns === "number") {
        ids.push(String(correctAns));
      } else if (Array.isArray(correctAns)) {
        correctAns.forEach((item: any) => {
          if (typeof item === "string" || typeof item === "number") ids.push(String(item));
          else if (item?.id) ids.push(String(item.id));
          else if (item?.value) ids.push(String(item.value));
        });
      } else if (typeof correctAns === "object") {
        if (correctAns.selectedOptionId) ids.push(String(correctAns.selectedOptionId));
        if (correctAns.correctOptionId) ids.push(String(correctAns.correctOptionId));
        if (Array.isArray(correctAns.selectedOptionIds)) {
          correctAns.selectedOptionIds.forEach((id: any) => ids.push(String(id)));
        }
        if (Array.isArray(correctAns.correctOptionIds)) {
          correctAns.correctOptionIds.forEach((id: any) => ids.push(String(id)));
        }
        if (correctAns.optionId) ids.push(String(correctAns.optionId));
        if (correctAns.value && (typeof correctAns.value === "string" || typeof correctAns.value === "number")) {
          ids.push(String(correctAns.value));
        }
        if (correctAns.text && typeof correctAns.text === "string") {
          ids.push(correctAns.text);
        }
      }
    }
    return ids;
  };

  const renderChoiceOptions = () => {
    if (options.length === 0) return null;
    const studentIds = getStudentSelectedIds();
    const correctIds = getCorrectOptionIds();

    return (
      <div className="grid grid-cols-1 gap-2 mt-3">
        {options.map((opt: any, optIdx: number) => {
          const letter = String.fromCharCode(65 + optIdx);
          const optId = String(opt.id ?? "");
          const optLabel = String(opt.label || letter);
          const rawContent = opt.content || opt.text || opt.title;
          const optMediaUrl = opt.image || opt.imageUrl || opt.mediaUrl || (opt.media?.url ? opt.media.url : null);
          const isContentUuid = rawContent ? isUuid(rawContent) || rawContent === optId : false;
          const optContent = optMediaUrl && isContentUuid ? "" : (rawContent || (optMediaUrl ? "" : `Lựa chọn ${letter}`));

          const isStudentPick =
            studentIds.includes(optId) ||
            studentIds.includes(optLabel) ||
            studentIds.includes(optLabel.toLowerCase()) ||
            studentIds.includes(optContent) ||
            studentIds.includes(String(optIdx));

          const isCorrOpt =
            opt.isCorrect === true ||
            String(opt.isCorrect) === "true" ||
            correctIds.includes(optId) ||
            correctIds.includes(optLabel) ||
            correctIds.includes(optLabel.toLowerCase()) ||
            correctIds.includes(optContent) ||
            correctIds.includes(String(optIdx));

          let bg = "bg-white border-slate-200 text-slate-700";
          let icon = (
            <span className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-[10px] font-bold text-slate-400 shrink-0">
              {optLabel}
            </span>
          );

          if (isCorrOpt && isStudentPick) {
            bg = "bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold";
            icon = (
              <span className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                {optLabel}
              </span>
            );
          } else if (isCorrOpt) {
            bg = "bg-emerald-50/70 border-emerald-200 text-emerald-800 font-semibold";
            icon = (
              <span className="w-5 h-5 rounded-full bg-emerald-400 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                {optLabel}
              </span>
            );
          } else if (isStudentPick) {
            bg = "bg-rose-50 border-rose-300 text-rose-800 font-semibold";
            icon = (
              <span className="w-5 h-5 rounded-full bg-rose-500 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                {optLabel}
              </span>
            );
          }

          return (
            <div
              key={optId || optIdx}
              className={`flex items-start sm:items-center gap-3 p-2.5 rounded-xl border ${bg} transition-all`}
            >
              <div className="mt-0.5 sm:mt-0">{icon}</div>
              <div className="flex-1 min-w-0">
                {optContent ? <span className="text-xs sm:text-sm">{optContent}</span> : null}
                {optMediaUrl && (
                  <div className="mt-1 max-w-[200px] max-h-[140px] rounded-lg overflow-hidden border border-slate-200 bg-white flex items-center justify-center p-1">
                    <AppImage
                      src={resolveMediaUrl(optMediaUrl)}
                      alt={optContent || "Lựa chọn"}
                      className="max-h-[130px] w-auto object-contain"
                    />
                  </div>
                )}
              </div>
              <div className="flex gap-1.5 shrink-0 self-start sm:self-center">
                {isStudentPick && !isCorrOpt && (
                  <span className="text-[11px] font-medium text-rose-600 bg-rose-100/90 px-2.5 py-0.5 rounded-full border border-rose-200">
                    ✗ Học sinh chọn
                  </span>
                )}
                {isStudentPick && isCorrOpt && (
                  <span className="text-[11px] font-medium text-emerald-800 bg-emerald-100/90 px-2.5 py-0.5 rounded-full border border-emerald-300">
                    ✓ Học sinh chọn (Đúng)
                  </span>
                )}
                {isCorrOpt && !isStudentPick && (
                  <span className="text-[11px] font-medium text-emerald-800 bg-emerald-100/90 px-2.5 py-0.5 rounded-full border border-emerald-300">
                    ✓ Đáp án đúng
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const isUuid = (val?: string) =>
    !val ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val).trim()) ||
    /^[0-9a-f]{24}$/i.test(String(val).trim());

  // Helper to resolve human-readable text for matching items
  const resolveMatchingItemText = (itemId: string, fallbackPrefix = "") => {
    if (!itemId) return fallbackPrefix;
    const opt = options.find((o: any) => o.id === itemId || o.key === itemId);
    if (opt) {
      const txt = opt.content || opt.text || opt.label || opt.title;
      if (txt && !isUuid(txt)) return txt;
    }

    const qSnapshot = ans.questionSnapshot || ans.question || {};
    const detail = qSnapshot.detail || {};

    const leftItems: any[] = qSnapshot.leftItems || detail.leftItems || [];
    const rightItems: any[] = qSnapshot.rightItems || detail.rightItems || [];
    const fLeft = leftItems.find((l: any) => (l?.id || l) === itemId);
    if (fLeft) {
      const txt = fLeft.text || fLeft.content || (typeof fLeft === "string" ? fLeft : "");
      if (txt && !isUuid(txt)) return txt;
      if (fLeft.media) return "";
    }
    const fRight = rightItems.find((r: any) => (r?.id || r) === itemId);
    if (fRight) {
      const txt = fRight.text || fRight.content || (typeof fRight === "string" ? fRight : "");
      if (txt && !isUuid(txt)) return txt;
      if (fRight.media) return "";
    }

    const pairs: any[] = detail.pairs || qSnapshot.pairs || [];
    const fPair = pairs.find(
      (p: any) =>
        p.leftItemId === itemId ||
        p.leftId === itemId ||
        p.id === itemId ||
        p.rightItemId === itemId ||
        p.rightId === itemId,
    );
    if (fPair) {
      if (fPair.leftItemId === itemId || fPair.leftId === itemId) {
        const txt = fPair.leftText || fPair.text || "";
        if (txt && !isUuid(txt)) return txt;
        if (fPair.leftMedia) return "";
      }
      if (fPair.rightItemId === itemId || fPair.rightId === itemId) {
        const txt = fPair.rightText || fPair.text || "";
        if (txt && !isUuid(txt)) return txt;
        if (fPair.rightMedia) return "";
      }
    }

    if (correctAns && typeof correctAns === "object") {
      const corrPairs: any[] =
        correctAns.pairs || correctAns.matches || (Array.isArray(correctAns) ? correctAns : []);
      const cp = corrPairs.find((p: any) => p.leftItemId === itemId || p.rightItemId === itemId);
      if (cp) {
        if (cp.leftItemId === itemId && cp.leftText && !isUuid(cp.leftText)) return cp.leftText;
        if (cp.rightItemId === itemId && cp.rightText && !isUuid(cp.rightText)) return cp.rightText;
      }
    }

    if (isUuid(itemId)) return "";

    return itemId;
  };

  // -------- B) Matching (Ghép đôi) --------
  const renderMatching = () => {
    const studentPairs: any[] =
      typeof studentAns === "object" && studentAns?.pairs
        ? studentAns.pairs
        : typeof studentAns === "object" && studentAns?.matches
        ? studentAns.matches
        : [];
    const correctPairs: any[] =
      typeof correctAns === "object" && correctAns?.pairs
        ? correctAns.pairs
        : typeof correctAns === "object" && correctAns?.matches
        ? correctAns.matches
        : [];

    const correctMap: Record<string, string> = {};
    correctPairs.forEach((p: any) => {
      if (p.leftItemId) correctMap[p.leftItemId] = p.rightItemId;
    });

    if (studentPairs.length === 0 && correctPairs.length === 0) {
      return <div className="text-xs text-slate-400 mt-2">Không có dữ liệu ghép nối</div>;
    }

    const allPairs = studentPairs.length > 0 ? studentPairs : correctPairs;
    return (
      <div className="mt-3 space-y-2">
        <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
          Đáp án ghép nối
        </div>
        {allPairs.map((p: any, i: number) => {
          const studentRight = p.rightItemId;
          const correctRight = correctMap[p.leftItemId];
          const pairCorrect = studentRight === correctRight;

          const qSnapshot = ans.questionSnapshot || ans.question || {};
          const detail = qSnapshot.detail || {};
          const leftItems: any[] = qSnapshot.leftItems || detail.leftItems || [];
          const rightItems: any[] = qSnapshot.rightItems || detail.rightItems || [];
          const fLeft = leftItems.find((l: any) => (l?.id || l) === p.leftItemId);
          const fRight = rightItems.find((r: any) => (r?.id || r) === studentRight);
          const fCorrectRight = rightItems.find((r: any) => (r?.id || r) === correctRight);

          const leftMedia = p.leftMedia || fLeft?.media;
          const rightMedia = p.rightMedia || fRight?.media;
          const correctRightMedia = p.correctRightMedia || fCorrectRight?.media;

          const isUuidOrSame = (str?: string, id?: string) =>
            !str || isUuid(str) || (id && (str === id || str.trim() === id.trim()));

          let leftText = p.leftText || resolveMatchingItemText(p.leftItemId, "");
          if (leftMedia && isUuidOrSame(leftText, p.leftItemId)) {
            leftText = "";
          }

          let rightText = p.rightText || resolveMatchingItemText(studentRight, "");
          if (rightMedia && isUuidOrSame(rightText, studentRight)) {
            rightText = "";
          }

          let correctRightText =
            p.correctRightText || resolveMatchingItemText(correctRight, "");
          if (correctRightMedia && isUuidOrSame(correctRightText, correctRight)) {
            correctRightText = "";
          }

          return (
            <div
              key={i}
              className={`flex flex-wrap items-center gap-2 p-2.5 rounded-xl border text-xs transition-all ${
                pairCorrect
                  ? "bg-emerald-50/50 border-emerald-200"
                  : "bg-rose-50/50 border-rose-200"
              }`}
            >
              <div className="font-semibold text-slate-800 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-2xs flex items-center gap-2">
                {leftMedia && (
                  leftMedia.type === "image" ? (
                    <div className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-white flex items-center justify-center p-0.5">
                      <AppImage
                        src={resolveMediaUrl(leftMedia.url)}
                        alt={leftText || "Ảnh"}
                        className="w-full h-full object-contain"
                        maskText="Xem ảnh"
                      />
                    </div>
                  ) : leftMedia.type === "audio" ? (
                    // eslint-disable-next-line jsx-a11y/media-has-caption
                    <audio src={resolveMediaUrl(leftMedia.url)} controls className="h-6 max-w-[140px]" />
                  ) : null
                )}
                {leftText ? <span>{leftText}</span> : null}
              </div>
              <span className="text-slate-400 font-bold px-1">➔</span>
              <div
                className={`font-semibold px-3 py-1.5 rounded-lg shadow-2xs flex items-center gap-2 ${
                  pairCorrect
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : "bg-rose-100 text-rose-800 border border-rose-300"
                }`}
              >
                {rightMedia && (
                  rightMedia.type === "image" ? (
                    <div className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-white flex items-center justify-center p-0.5">
                      <AppImage
                        src={resolveMediaUrl(rightMedia.url)}
                        alt={rightText || "Ảnh"}
                        className="w-full h-full object-contain"
                        maskText="Xem ảnh"
                      />
                    </div>
                  ) : rightMedia.type === "audio" ? (
                    // eslint-disable-next-line jsx-a11y/media-has-caption
                    <audio src={resolveMediaUrl(rightMedia.url)} controls className="h-6 max-w-[140px]" />
                  ) : null
                )}
                {rightText ? <span>{rightText}</span> : (!rightMedia ? <span>{studentRight ? (isUuid(studentRight) ? "Chưa chọn" : studentRight) : "Chưa chọn"}</span> : null)}
              </div>

              {!pairCorrect && correctRight && (
                <div className="flex items-center gap-1.5 text-xs text-slate-500 ml-1">
                  <span>(Đáp án đúng:</span>
                  <div className="font-semibold text-emerald-700 bg-emerald-100/90 border border-emerald-300 px-2 py-0.5 rounded flex items-center gap-1.5">
                    {correctRightMedia && (
                      correctRightMedia.type === "image" ? (
                        <div className="w-10 h-10 rounded overflow-hidden border border-emerald-300 shrink-0 bg-white flex items-center justify-center">
                          <AppImage
                            src={resolveMediaUrl(correctRightMedia.url)}
                            alt={correctRightText || "Đáp án đúng"}
                            className="w-full h-full object-contain"
                            maskText="Xem"
                          />
                        </div>
                      ) : null
                    )}
                    {correctRightText ? <span>{correctRightText}</span> : null}
                  </div>
                  <span>)</span>
                </div>
              )}

              <div className="ml-auto shrink-0">
                {pairCorrect ? (
                  <span className="flex items-center gap-1 text-emerald-600 font-medium">
                    <CheckOutlined /> Đúng
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-rose-500 font-medium">
                    <CloseOutlined /> Sai
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // -------- C) Error Correction (Sửa lỗi sai) --------
  const renderErrorCorrection = () => {
    const studentCorrected =
      studentAns?.correctedSentence ||
      studentAns?.correction ||
      studentAns?.text ||
      studentAns?.value ||
      (typeof studentAns === "string" ? studentAns : "—");
    const studentErrorPart = studentAns?.errorWord || studentAns?.errorPart || studentAns?.error;

    const correctCorrected =
      correctAns?.correctedSentence ||
      correctAns?.correction ||
      correctAns?.text ||
      correctAns?.answer ||
      (typeof correctAns === "string" ? correctAns : "—");
    const correctErrorPart = correctAns?.errorWord || correctAns?.errorPart || correctAns?.error;

    return (
      <div className="mt-3 space-y-2.5 text-xs sm:text-sm">
        {/* Student's answer */}
        <div
          className={`p-3 rounded-xl border ${
            isCorrect ? "bg-emerald-50/70 border-emerald-200" : "bg-rose-50/70 border-rose-200"
          }`}
        >
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>Học sinh sửa lại:</span>
            {isCorrect ? (
              <span className="text-emerald-700 font-bold">✓ Đúng</span>
            ) : (
              <span className="text-rose-600 font-bold">✗ Chưa chính xác</span>
            )}
          </div>
          {studentErrorPart && (
            <div className="mb-1 text-slate-600 text-xs">
              Lỗi xác định: <span className="font-semibold text-rose-600 underline">{studentErrorPart}</span>
            </div>
          )}
          <div className={`font-semibold ${isCorrect ? "text-emerald-900" : "text-rose-900"}`}>
            {studentCorrected || "—"}
          </div>
        </div>

        {/* Correct answer */}
        {correctCorrected && correctCorrected !== "—" && (
          <div className="p-3 rounded-xl border bg-emerald-50/50 border-emerald-200">
            <div className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider mb-1">
              Đáp án chính xác:
            </div>
            {correctErrorPart && (
              <div className="mb-1 text-slate-600 text-xs">
                Lỗi cần sửa: <span className="font-semibold text-emerald-700 underline">{correctErrorPart}</span>
              </div>
            )}
            <div className="font-semibold text-emerald-950">{correctCorrected}</div>
          </div>
        )}
      </div>
    );
  };

  // -------- D) Word Ordering (Sắp xếp từ) --------
  const renderWordOrdering = () => {
    const getSentence = (raw: any): string => {
      if (!raw) return "—";
      if (typeof raw === "string") return raw;
      if (raw.text && typeof raw.text === "string") return raw.text;
      if (Array.isArray(raw.tokens)) return raw.tokens.join(" ");
      if (Array.isArray(raw.words)) return raw.words.join(" ");
      if (Array.isArray(raw.value)) return raw.value.join(" ");
      if (Array.isArray(raw)) return raw.join(" ");
      return JSON.stringify(raw);
    };

    const studentSentence = getSentence(studentAns);
    const correctSentence = getSentence(correctAns);

    return (
      <div className="mt-3 space-y-2.5 text-xs sm:text-sm">
        {/* Student sentence */}
        <div
          className={`p-3 rounded-xl border ${
            isCorrect ? "bg-emerald-50/70 border-emerald-200" : "bg-rose-50/70 border-rose-200"
          }`}
        >
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
            <span>Học sinh sắp xếp:</span>
            {isCorrect ? (
              <span className="text-emerald-700 font-bold">✓ Đúng</span>
            ) : (
              <span className="text-rose-600 font-bold">✗ Chưa chính xác</span>
            )}
          </div>
          <div className={`font-semibold text-sm ${isCorrect ? "text-emerald-900" : "text-rose-900"}`}>
            {studentSentence}
          </div>
        </div>

        {/* Correct sentence */}
        {correctSentence && correctSentence !== "—" && (
          <div className="p-3 rounded-xl border bg-emerald-50/50 border-emerald-200">
            <div className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider mb-1.5">
              Đáp án chính xác:
            </div>
            <div className="font-semibold text-sm text-emerald-950">{correctSentence}</div>
          </div>
        )}
      </div>
    );
  };

  // -------- E) Text Answer (sentence_rewrite, fill_in, short_answer) --------
  const renderTextAnswer = () => {
    const studentText =
      typeof studentAns === "object"
        ? studentAns?.answer || studentAns?.text || studentAns?.value || JSON.stringify(studentAns)
        : String(studentAns ?? "Chưa trả lời");

    const acceptedAnswers: string[] =
      typeof correctAns === "object"
        ? correctAns?.acceptedAnswers || (correctAns?.answer ? [correctAns.answer] : [])
        : [String(correctAns || "")];
    if (typeof correctAns === "object" && correctAns?.acceptedAnswers) {
      acceptedAnswers.splice(0, acceptedAnswers.length, ...correctAns.acceptedAnswers);
    }

    return (
      <div className="mt-3 space-y-2.5">
        <div>
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
            Học sinh trả lời
          </div>
          <div
            className={`p-3 rounded-xl border text-sm font-medium ${
              isCorrect
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
            }`}
          >
            {studentText || "—"}
          </div>
        </div>
        {acceptedAnswers.length > 0 && acceptedAnswers[0] && (
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Đáp án được chấp nhận
            </div>
            <div className="flex flex-wrap gap-1.5">
              {acceptedAnswers.map((a, i) => (
                <span
                  key={i}
                  className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold px-3 py-1 rounded-xl"
                >
                  {a}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // -------- F) Audio Fill Blanks (Nghe & Điền từ) --------
  const renderAudioFillBlanks = () => {
    const qSnapshot = ans.questionSnapshot || ans.question || {};
    const detail = qSnapshot.detail || ans.detail || {};
    const passageText =
      detail.passageText ||
      qSnapshot.passageText ||
      ans.passageText ||
      qSnapshot.passage ||
      detail.passage ||
      "";

    // 1. Map câu trả lời của học sinh
    const studentMap: Record<string, string> = {};
    if (studentAns && typeof studentAns === "object") {
      if (Array.isArray(studentAns.blanks)) {
        studentAns.blanks.forEach((b: any, bIdx: number) => {
          const id = b?.id || `blank${bIdx + 1}`;
          studentMap[id] = String(b?.value ?? "").trim();
        });
      } else if (Array.isArray(studentAns)) {
        studentAns.forEach((b: any, bIdx: number) => {
          const id = b?.id || `blank${bIdx + 1}`;
          studentMap[id] = typeof b === "string" ? b.trim() : String(b?.value ?? "").trim();
        });
      } else {
        Object.entries(studentAns).forEach(([k, v]) => {
          if (k !== "gradingMode") {
            studentMap[k] = typeof v === "string" ? v.trim() : String((v as any)?.value ?? v ?? "").trim();
          }
        });
      }
    } else if (typeof studentAns === "string") {
      studentMap["blank1"] = studentAns.trim();
    }

    // 2. Map đáp án đúng
    const correctMap: Record<string, string[]> = {};
    const extractAccepted = (raw: any): string[] => {
      if (!raw) return [];
      if (Array.isArray(raw)) return raw.filter(Boolean).map(String);
      if (typeof raw === "string") return raw.split(",").map((s) => s.trim()).filter(Boolean);
      if (typeof raw === "object") {
        if (Array.isArray(raw.acceptedAnswers)) return raw.acceptedAnswers.filter(Boolean).map(String);
        if (raw.acceptedAnswers) return [String(raw.acceptedAnswers).trim()];
        if (raw.value) return [String(raw.value).trim()];
      }
      return [String(raw).trim()];
    };

    if (correctAns && typeof correctAns === "object") {
      if (Array.isArray(correctAns.blanks)) {
        correctAns.blanks.forEach((b: any, bIdx: number) => {
          const id = b?.id || `blank${bIdx + 1}`;
          const list = extractAccepted(b?.acceptedAnswers || b?.value || b);
          if (list.length > 0) correctMap[id] = list;
        });
      } else if (Array.isArray(correctAns)) {
        correctAns.forEach((b: any, bIdx: number) => {
          const id = b?.id || `blank${bIdx + 1}`;
          const list = extractAccepted(b);
          if (list.length > 0) correctMap[id] = list;
        });
      } else {
        Object.entries(correctAns).forEach(([k, v]) => {
          if (k !== "gradingMode") {
            const list = extractAccepted(v);
            if (list.length > 0) correctMap[k] = list;
          }
        });
      }
    }

    // Bổ sung từ detail.blanks nếu có
    const blanksList: any[] = detail.blanks || qSnapshot.blanks || [];
    blanksList.forEach((b: any, bIdx: number) => {
      const id = b?.id || `blank${bIdx + 1}`;
      if (!correctMap[id] || correctMap[id].length === 0) {
        const list = extractAccepted(b?.acceptedAnswers || b?.value);
        if (list.length > 0) correctMap[id] = list;
      }
    });

    // 3. Hợp nhất danh sách các ô trống
    const blankIds = Array.from(
      new Set([
        ...blanksList.map((b: any, i: number) => b?.id || `blank${i + 1}`),
        ...Object.keys(correctMap),
        ...Object.keys(studentMap),
      ])
    ).filter(Boolean);

    const blankItems = blankIds.map((id, bIdx) => {
      const studentVal = studentMap[id] ?? studentMap[`blank${bIdx + 1}`] ?? "";
      const acceptedAnswers = correctMap[id] ?? correctMap[`blank${bIdx + 1}`] ?? [];
      const normStudent = studentVal.trim().toLowerCase();
      const isBlankCorrect = acceptedAnswers.length > 0
        ? acceptedAnswers.some((ans) => ans.trim().toLowerCase() === normStudent)
        : (isCorrect ?? false);

      return {
        id,
        bIndex: bIdx + 1,
        studentVal,
        acceptedAnswers,
        isCorrect: isBlankCorrect,
      };
    });

    const summaryCorrectText = blankItems
      .map((item) => `(${item.bIndex}) ${item.acceptedAnswers.join(" / ") || "—"}`)
      .join("  |  ");

    return (
      <div className="mt-3 space-y-3">
        {/* Đoạn văn có chỗ trống */}
        {passageText && (
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Đoạn văn có chỗ trống
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-700 leading-relaxed font-mono whitespace-pre-wrap">
              {passageText}
            </div>
          </div>
        )}

        {/* Chi tiết từng ô trống */}
        {blankItems.length > 0 && (
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Chi tiết kết quả từng ô trống
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {blankItems.map((item) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border transition-all text-xs ${
                    item.isCorrect
                      ? "bg-emerald-50/60 border-emerald-200 text-slate-800"
                      : "bg-rose-50/60 border-rose-200 text-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-slate-200/50">
                    <div className="flex items-center gap-1.5 font-bold">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                          item.isCorrect ? "bg-emerald-200 text-emerald-800" : "bg-rose-200 text-rose-800"
                        }`}
                      >
                        {item.bIndex}
                      </span>
                      <span className="text-slate-700">Ô trống ({item.bIndex})</span>
                    </div>
                    {item.isCorrect ? (
                      <span className="text-emerald-700 font-bold flex items-center gap-1">
                        <CheckOutlined /> Đúng
                      </span>
                    ) : (
                      <span className="text-rose-600 font-bold flex items-center gap-1">
                        <CloseOutlined /> Chưa đúng
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-start gap-1.5">
                      <span className="text-slate-500 font-medium shrink-0">Học sinh điền:</span>
                      <span
                        className={`font-semibold ${
                          item.isCorrect ? "text-emerald-800" : "text-rose-700 line-through"
                        }`}
                      >
                        {item.studentVal || "(Bỏ trống)"}
                      </span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="text-slate-500 font-medium shrink-0">Đáp án đúng:</span>
                      <span className="font-bold text-emerald-800">
                        {item.acceptedAnswers.join(" / ") || "(Chưa có đáp án)"}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tổng hợp câu trả lời đúng */}
        {summaryCorrectText && (
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Câu trả lời đúng
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
              <CheckOutlined className="text-emerald-600 shrink-0" />
              <span>{summaryCorrectText}</span>
            </div>
          </div>
        )}
      </div>
    );
  };

  // -------- G) Generic Fallback (Thân thiện, loại bỏ hoàn toàn JSON thô) --------
  const formatGenericAnswer = (val: any): string => {
    if (val == null) return "—";
    if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") return String(val);
    if (Array.isArray(val)) {
      return val.map((item) => formatGenericAnswer(item)).join(", ");
    }
    if (typeof val === "object") {
      if (Array.isArray(val.blanks)) {
        return val.blanks
          .map((b: any, idx: number) => {
            const v = b?.value ?? (Array.isArray(b?.acceptedAnswers) ? b.acceptedAnswers.join(" / ") : b?.acceptedAnswers);
            return `(${idx + 1}) ${v || "—"}`;
          })
          .join(" | ");
      }
      if (val.text || val.value || val.answer) {
        return String(val.text || val.value || val.answer);
      }
      return Object.entries(val)
        .filter(([k]) => k !== "gradingMode")
        .map(([k, v]) => `${k}: ${formatGenericAnswer(v)}`)
        .join(", ");
    }
    return String(val);
  };

  const renderGeneric = () => (
    <div className="mt-3 space-y-2 text-xs">
      <div className="flex items-start gap-2">
        <span className="text-slate-500 shrink-0 font-medium">Học sinh:</span>
        <span className={`font-semibold break-words ${isCorrect ? "text-emerald-700" : "text-rose-600"}`}>
          {formatGenericAnswer(studentAns)}
        </span>
      </div>
      {correctAns != null && (
        <div className="flex items-start gap-2">
          <span className="text-slate-500 shrink-0 font-medium">Đáp án:</span>
          <span className="font-semibold text-emerald-700 break-words">
            {formatGenericAnswer(correctAns)}
          </span>
        </div>
      )}
    </div>
  );

  const isChoiceType = [
    "single_choice",
    "multiple_choice",
    "audio_choice",
    "image_choice",
    "reading_comprehension",
    "multiple-choice",
    "listening",
    "true-false",
  ].includes(questionType);

  const isMatchingType = questionType === "matching";
  const isErrorCorrectionType = questionType === "error_correction";
  const isWordOrderingType = questionType === "word_ordering";
  const isTextType = ["sentence_rewrite", "hint_rewrite", "fill_in", "short_answer"].includes(
    questionType,
  );
  const isAudioFillBlanksType =
    questionType === "audio_fill_blanks" || questionType === "audio-fill-blanks";

  const renderEssayAnswer = () => {
    const essayText =
      studentAns && typeof studentAns === "object"
        ? String((studentAns as any).text ?? "")
        : typeof studentAns === "string"
          ? studentAns
          : "";
    const essayImages: Array<{ id: string; url: string }> =
      studentAns && typeof studentAns === "object" && Array.isArray((studentAns as any).images)
        ? (studentAns as any).images
        : [];
    const essayAnswerId = essayData?.answerId || ans.id;

    return (
      <div className="mt-2.5 space-y-2.5">
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Bài làm của học sinh
            </span>
            {onGradeEssay && essayAnswerId && (
              <Button
                size="small"
                type="primary"
                icon={<EditOutlined />}
                onClick={() => onGradeEssay(essayAnswerId)}
                className="rounded-lg text-xs font-semibold"
                style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
              >
                Chấm / Sửa điểm
              </Button>
            )}
          </div>
          {essayText.trim() ? (
            <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed">
              {essayText}
            </div>
          ) : essayImages.length === 0 ? (
            <div className="text-xs italic text-slate-400">Học sinh chưa nộp bài làm.</div>
          ) : null}

          {essayImages.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {essayImages.map((img, i) => (
                <div
                  key={img.id || i}
                  className="rounded-xl overflow-hidden border border-slate-200 bg-white"
                >
                  <SecureImage
                    src={img.url}
                    alt={`Ảnh bài làm ${i + 1}`}
                    previewable
                    maskText="Xem ảnh"
                    className="w-full h-24 object-cover"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {essayData && <EssayResultBox essay={essayData} />}
      </div>
    );
  };

  return (
    <div className={`rounded-2xl border p-4 transition-all shadow-2xs ${cardBorderBg}`}>
      {/* Header row */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded-full ${
              isEssayType
                ? "bg-indigo-100 text-indigo-800"
                : isCorrect
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
            }`}
          >
            {!isEssayType && (isCorrect ? <CheckOutlined className="mr-1" /> : <CloseOutlined className="mr-1" />)}
            Câu {qNumber}
          </span>
          {questionType && (
            <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
              {QUESTION_TYPE_LABELS[questionType] || questionType}
            </span>
          )}
        </div>
        <span
          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
            isEssayType
              ? essayData?.status === "graded"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                : "bg-amber-50 text-amber-700 border border-amber-200"
              : isCorrect
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-rose-50 text-rose-600 border border-rose-200"
          }`}
        >
          {isEssayType
            ? essayData?.status === "graded" && essayData?.points != null
              ? `${formatScore(essayData.points)} / ${formatScore(essayData.maxPoints ?? ans.maxScore)} điểm`
              : essayData?.status === "pending_ai"
                ? "Đang chờ AI chấm"
                : essayData?.status === "needs_teacher"
                  ? "Cần giáo viên chấm"
                  : "Chưa làm"
            : ans.score != null
              ? `${formatScore(ans.score)} / ${formatScore(ans.maxScore)} điểm`
              : isCorrect
                ? "Đúng"
                : "Sai"}
        </span>
      </div>

      {/* Reading Passage if available */}
      {passage && (
        <div className="mb-3 p-3.5 bg-slate-50/90 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-700 leading-relaxed max-h-56 overflow-y-auto">
          <div className="flex items-center gap-1.5 font-bold text-slate-700 mb-1.5 text-xs uppercase tracking-wider">
            <BookOutlined className="text-indigo-600" />
            <span>Đoạn văn đọc hiểu:</span>
          </div>
          <div className="whitespace-pre-line font-medium text-slate-800">
            {typeof passage === "string" ? passage : passage.content || passage.text}
          </div>
        </div>
      )}

      {/* Media elements if available */}
      {promptMediaList.length > 0 && (
        <div className="my-2.5 flex flex-wrap gap-3 items-center">
          {promptMediaList.map((mItem: any, mIdx: number) => {
            const mUrl =
              mItem?.url ||
              mItem?.path ||
              mItem?.media?.url ||
              mItem?.media?.path ||
              (typeof mItem === "string" ? mItem : null);
            const rawType = String(mItem?.type || mItem?.media?.type || mItem?.role || "").toLowerCase();
            const isAudio =
              rawType.includes("audio") ||
              (mUrl &&
                (mUrl.endsWith(".mp3") ||
                  mUrl.endsWith(".wav") ||
                  mUrl.endsWith(".ogg") ||
                  mUrl.endsWith(".m4a")));
            if (!mUrl) return null;

            if (isAudio) {
              return (
                <div key={mIdx} className="w-full max-w-md bg-slate-50 p-2 rounded-xl border border-slate-200">
                  <audio controls src={resolveMediaUrl(mUrl)} className="w-full h-8" />
                </div>
              );
            }
            return (
              <img
                key={mIdx}
                src={resolveMediaUrl(mUrl)}
                alt="Đính kèm câu hỏi"
                className="max-h-48 rounded-xl border border-slate-200 object-contain bg-white"
              />
            );
          })}
        </div>
      )}

      {/* Prompt */}
      <div className="text-sm text-slate-800 font-semibold mb-1 pl-0.5 leading-relaxed">
        {prompt}
      </div>

      {/* Answer rendering based on question type */}
      {isEssayType
        ? renderEssayAnswer()
        : isChoiceType && options.length > 0
        ? renderChoiceOptions()
        : isMatchingType
        ? renderMatching()
        : isErrorCorrectionType
        ? renderErrorCorrection()
        : isWordOrderingType
        ? renderWordOrdering()
        : isTextType
        ? renderTextAnswer()
        : isAudioFillBlanksType
        ? renderAudioFillBlanks()
        : options.length > 0
        ? renderChoiceOptions()
        : renderGeneric()}

      {/* Detailed Explanation */}
      {(explanation || explanationMediaList.length > 0) && (
        <div className="mt-3.5 bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 text-xs sm:text-sm text-amber-950">
          <div className="flex items-center gap-1.5 font-bold text-amber-800 mb-1">
            <BulbOutlined />
            <span>Giải thích chi tiết:</span>
          </div>
          {explanation && (
            <div className="whitespace-pre-line text-slate-700 font-medium leading-relaxed pl-3.5 border-l-2 border-amber-300">
              {explanation}
            </div>
          )}
          {explanationMediaList.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2.5 pl-3.5">
              {explanationMediaList.map((mItem: any, mIdx: number) => {
                const mUrl =
                  mItem?.url ||
                  mItem?.path ||
                  mItem?.media?.url ||
                  mItem?.media?.path ||
                  (typeof mItem === "string" ? mItem : null);
                const rawType = String(mItem?.type || mItem?.media?.type || mItem?.role || "").toLowerCase();
                const isAudio =
                  rawType.includes("audio") ||
                  (mUrl &&
                    (mUrl.endsWith(".mp3") ||
                      mUrl.endsWith(".wav") ||
                      mUrl.endsWith(".ogg") ||
                      mUrl.endsWith(".m4a")));
                if (!mUrl) return null;
                if (isAudio) {
                  return (
                    <div key={mIdx} className="w-full max-w-sm bg-white p-1.5 rounded-lg border border-amber-200">
                      <audio controls src={resolveMediaUrl(mUrl)} className="w-full h-8" />
                    </div>
                  );
                }
                return (
                  <div key={mIdx} className="max-w-[220px] max-h-[150px] rounded-lg overflow-hidden border border-amber-200 bg-white">
                    <AppImage
                      src={resolveMediaUrl(mUrl)}
                      alt="Ảnh giải thích"
                      className="max-h-[140px] w-auto object-contain"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
