export type QuestionPromptMediaKind = "image" | "audio" | "both" | "generic" | null;

export interface QuestionPromptDisplay {
  text: string;
  isMediaFallback: boolean;
  mediaKind: QuestionPromptMediaKind;
}

/**
 * Returns a clean, human-readable prompt label for a question.
 * Never falls back to raw UUIDs; for media-only questions (empty prompt),
 * inspects prompt_image / prompt_audio media and optional hintWord.
 */
export function getQuestionPromptDisplay(question: any): QuestionPromptDisplay {
  const rawPrompt = (
    question?.prompt ??
    question?.questionSnapshot?.prompt ??
    question?.snapshot?.prompt ??
    ""
  );
  const trimmedPrompt = typeof rawPrompt === "string" ? rawPrompt.trim() : "";

  if (trimmedPrompt.length > 0) {
    return {
      text: trimmedPrompt,
      isMediaFallback: false,
      mediaKind: null,
    };
  }

  const mediaList: any[] = Array.isArray(question?.media)
    ? question.media
    : Array.isArray(question?.questionSnapshot?.media)
      ? question.questionSnapshot.media
      : Array.isArray(question?.snapshot?.media)
        ? question.snapshot.media
        : [];

  const mediaIdsList: any[] = Array.isArray(question?.mediaIds) ? question.mediaIds : [];

  let hasImage = false;
  let hasAudio = false;

  for (const m of mediaIdsList) {
    if (m?.role === "prompt_image") hasImage = true;
    if (m?.role === "prompt_audio") hasAudio = true;
  }

  for (const m of mediaList) {
    const role =
      m?.role ||
      mediaIdsList.find((mid: any) => mid?.mediaId === (m?.mediaId || m?.id))?.role;
    if (role === "prompt_image") hasImage = true;
    if (role === "prompt_audio") hasAudio = true;
  }

  const hintWord = (
    question?.detail?.hintWord ??
    question?.questionSnapshot?.detail?.hintWord ??
    question?.snapshot?.detail?.hintWord ??
    ""
  ).toString().trim();

  let mediaKind: QuestionPromptMediaKind = "generic";
  let baseLabel = "Đề bài bằng hình ảnh / âm thanh";

  if (hasImage && hasAudio) {
    mediaKind = "both";
    baseLabel = "Đề bài bằng hình ảnh & âm thanh";
  } else if (hasImage) {
    mediaKind = "image";
    baseLabel = "Đề bài bằng hình ảnh";
  } else if (hasAudio) {
    mediaKind = "audio";
    baseLabel = "Đề bài bằng âm thanh";
  }

  const text = hintWord ? `${baseLabel} (Gợi ý: ${hintWord})` : baseLabel;

  return {
    text,
    isMediaFallback: true,
    mediaKind,
  };
}
