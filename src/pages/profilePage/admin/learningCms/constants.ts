// ============================================================
// Learning CMS — Shared Constants
// ============================================================
// Centralise every lookup table and static list so every
// consumer (tab, modal, helper) reads from a single source of
// truth.  No API calls or React hooks belong here.
// ============================================================

export interface QuestionTypeOption {
  value: string;
  label: string;
}

export const QUESTION_TYPES: QuestionTypeOption[] = [
  { value: "multiple_choice",       label: "Trắc nghiệm tổng hợp (Multiple Choice)" },
  { value: "audio_fill_blanks",     label: "Nghe & Điền từ (Audio Fill in Blanks)" },
  { value: "true_false",            label: "Đúng / Sai (True / False)" },
  { value: "word_ordering",         label: "Sắp xếp từ (Word Ordering)" },
  { value: "reading_comprehension", label: "Đọc hiểu (Reading Comprehension)" },
  { value: "sentence_rewrite",      label: "Viết lại câu (Sentence Rewrite)" },
  { value: "hint_rewrite",          label: "Gợi ý viết lại (Hint Rewrite)" },
  { value: "error_correction",      label: "Sửa lỗi (Error Correction)" },
  { value: "matching",              label: "Ghép đôi (Matching)" },
  { value: "essay",                 label: "Tự luận (Essay)" },
];

export const QUESTION_TYPE_LABELS: Record<string, string> = {
  multiple_choice:       "Trắc nghiệm tổng hợp",
  audio_choice:          "Nghe & Chọn (Cũ)",
  audio_fill_blanks:     "Nghe & Điền từ",
  image_choice:          "Ảnh & Chọn (Cũ)",
  audio_image_choice:    "Nghe & Chọn ảnh (Cũ)",
  true_false:            "Đúng / Sai",
  word_ordering:         "Sắp xếp từ",
  reading_comprehension: "Đọc hiểu",
  sentence_rewrite:      "Viết lại câu",
  hint_rewrite:          "Gợi ý viết lại",
  error_correction:      "Sửa lỗi",
  matching:              "Ghép đôi",
  essay:                 "Tự luận",
};

export const QUESTION_TYPE_COLORS: Record<string, string> = {
  multiple_choice:       "blue",
  audio_choice:          "cyan",
  audio_fill_blanks:     "teal",
  image_choice:          "geekblue",
  audio_image_choice:    "purple",
  true_false:            "volcano",
  word_ordering:         "purple",
  reading_comprehension: "magenta",
  sentence_rewrite:      "orange",
  hint_rewrite:          "gold",
  error_correction:      "red",
  matching:              "lime",
  essay:                 "geekblue",
};

/**
 * Question types that use an `options[]` array for their answers.
 * All others use the `detail` object for correct-answer storage.
 */
export const CHOICE_TYPES: string[] = [
  "multiple_choice",
  "audio_choice",
  "image_choice",
  "audio_image_choice",
  "true_false",
  "reading_comprehension",
];

// ── Pagination defaults ──────────────────────────────────────
export const PAGE_SIZE_DEFAULT     = 20;
export const PAGE_SIZE_QUESTIONS   = 20;
export const PAGE_SIZE_PASSAGES    = 20;
export const PAGE_SIZE_EXAMS       = 20;
export const PAGE_SIZE_CURRICULUMS = 20;
export const PAGE_SIZE_MEDIA       = 20;
export const PAGE_SIZE_TAXONOMY    = 20;
export const PAGE_SIZE_OPTIONS     = ["10", "20", "50", "100"];

// ── API list limit (prevents unbounded queries) ──────────────
export const LIST_LIMIT = 100;

export const CONTENT_STATUS_LABELS: Record<string, string> = {
  draft: "Nháp",
  published: "Đang phát hành",
};
