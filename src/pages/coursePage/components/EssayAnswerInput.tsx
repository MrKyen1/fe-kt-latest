import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Input, Spin, Tag, Typography, message } from "antd";
import { DeleteOutlined, PictureOutlined, UploadOutlined } from "@ant-design/icons";
import { SecureImage } from "../../../components/SecureImage";
import { essayService } from "../../../services/essayService";
import { getErrorMessage } from "../../../services/apiClient";
import { EssayAnswerPayload, EssayImageAsset } from "../../../types/essay";

const { Text } = Typography;

const MAX_IMAGES = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const MIN_SHORT_EDGE_PX = 400;

interface EssayAnswerInputProps {
  attemptId?: string;
  value?: EssayAnswerPayload;
  allowImages?: boolean;
  maxPoints?: number | string;
  disabled?: boolean;
  onChange: (next: EssayAnswerPayload) => void;
}

function checkImageShortEdge(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("File ảnh bị lỗi hoặc không đọc được"));
    };
    img.src = url;
  });
}

function extractClipboardImages(clipboardData: DataTransfer | null): File[] {
  if (!clipboardData) return [];
  const files: File[] = [];
  const items = clipboardData.items ? Array.from(clipboardData.items) : [];
  for (const item of items) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) {
        const ext = (file.type.split("/")[1] || "png").replace(/[^a-z0-9]/gi, "");
        const namedFile =
          !file.name || file.name === "image.png"
            ? new File([file], `pasted_image_${Date.now()}_${files.length + 1}.${ext}`, {
                type: file.type,
              })
            : file;
        files.push(namedFile);
      }
    }
  }
  if (files.length === 0 && clipboardData.files?.length) {
    for (const file of Array.from(clipboardData.files)) {
      if (file.type.startsWith("image/")) files.push(file);
    }
  }
  return files;
}

export function EssayAnswerInput({
  attemptId,
  value,
  allowImages = true,
  maxPoints,
  disabled = false,
  onChange,
}: EssayAnswerInputProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const text = value?.text ?? "";
  const images: EssayImageAsset[] = Array.isArray(value?.images) ? value.images : [];
  const imageAssetIds: string[] = Array.isArray(value?.imageAssetIds)
    ? value.imageAssetIds
    : images.map((img) => img.id);

  const handleTextChange = (nextText: string) => {
    onChange({
      text: nextText,
      imageAssetIds,
      images,
    });
  };

  const handleFilesSelected = useCallback(async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0 || !attemptId) return;
    const files = Array.from(fileList);
    if (fileInputRef.current) fileInputRef.current.value = "";

    const remainingSlots = MAX_IMAGES - images.length;
    if (remainingSlots <= 0) {
      message.warning(`Chỉ được tải lên tối đa ${MAX_IMAGES} ảnh bài làm.`);
      return;
    }

    const picked = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      message.info(`Chỉ chọn ${remainingSlots} ảnh đầu tiên (tối đa ${MAX_IMAGES} ảnh).`);
    }

    // Client-side validation for quick feedback
    for (const file of picked) {
      if (!file.type.startsWith("image/")) {
        message.error(`Tệp "${file.name}" không phải là hình ảnh.`);
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        message.error(`Ảnh "${file.name}" vượt quá giới hạn 10MB.`);
        return;
      }
      try {
        const { width, height } = await checkImageShortEdge(file);
        if (Math.min(width, height) < MIN_SHORT_EDGE_PX) {
          message.error(
            `Ảnh "${file.name}" quá nhỏ (${width}×${height}px). Cạnh ngắn cần tối thiểu ${MIN_SHORT_EDGE_PX}px để AI và giáo viên đọc rõ chữ.`,
          );
          return;
        }
      } catch (err: any) {
        message.error(err?.message || `Ảnh "${file.name}" bị lỗi hoặc không đọc được.`);
        return;
      }
    }

    setUploading(true);
    try {
      const uploaded = await essayService.uploadStudentImages(attemptId, picked);
      const nextImages = [...images, ...uploaded];
      const nextIds = Array.from(new Set([...imageAssetIds, ...uploaded.map((u) => u.id)]));
      onChange({
        text,
        imageAssetIds: nextIds,
        images: nextImages,
      });
      message.success(`Đã tải lên ${uploaded.length} ảnh bài làm.`);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải ảnh bài làm"));
    } finally {
      setUploading(false);
    }
  }, [attemptId, images, imageAssetIds, text, onChange]);

  useEffect(() => {
    if (!allowImages || disabled || !attemptId) return;
    const onPaste = (event: ClipboardEvent) => {
      if (uploading) return;
      const pastedImages = extractClipboardImages(event.clipboardData);
      if (pastedImages.length === 0) return;
      event.preventDefault();
      void handleFilesSelected(pastedImages);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [allowImages, disabled, attemptId, uploading, handleFilesSelected]);

  const handleRemoveImage = (imageId: string) => {
    const nextImages = images.filter((img) => img.id !== imageId);
    const nextIds = imageAssetIds.filter((id) => id !== imageId);
    onChange({
      text,
      imageAssetIds: nextIds,
      images: nextImages,
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
          Bài làm tự luận
        </span>
        {maxPoints != null && (
          <Tag color="geekblue" className="m-0 rounded-full border-none text-xs font-semibold">
            Tối đa {Number(maxPoints)} điểm
          </Tag>
        )}
      </div>

      <Input.TextArea
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        disabled={disabled}
        maxLength={20000}
        showCount
        autoSize={{ minRows: 5, maxRows: 14 }}
        placeholder={
          allowImages
            ? "Nhập câu trả lời của bạn tại đây (hoặc tải ảnh bài viết tay bên dưới)..."
            : "Nhập câu trả lời của bạn tại đây..."
        }
        className="rounded-xl text-sm leading-relaxed"
      />

      {allowImages && (
        <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <PictureOutlined className="text-indigo-500" />
              <span className="text-xs font-semibold text-slate-700">
                Ảnh bài viết tay ({images.length}/{MAX_IMAGES})
              </span>
            </div>
            {!disabled && attemptId && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleFilesSelected(e.target.files)}
                />
                <Button
                  size="small"
                  icon={<UploadOutlined />}
                  loading={uploading}
                  disabled={images.length >= MAX_IMAGES}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg font-medium"
                >
                  Tải ảnh bài làm
                </Button>
              </>
            )}
          </div>

          <Text type="secondary" className="text-[11px] block">
            Tối đa {MAX_IMAGES} ảnh, mỗi ảnh ≤ 10MB, chụp rõ chữ (cạnh ngắn ≥ {MIN_SHORT_EDGE_PX}px). Hỗ trợ dán ảnh trực tiếp bằng <strong>Ctrl + V</strong> và bấm vào ảnh để xem trước trước khi nộp.
          </Text>

          {uploading && (
            <div className="flex items-center gap-2 text-xs text-indigo-600">
              <Spin size="small" />
              <span>Đang tải và nén ảnh bài làm...</span>
            </div>
          )}

          {images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {images.map((img, idx) => (
                <div
                  key={img.id}
                  className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white shadow-2xs"
                >
                  <SecureImage
                    src={img.url}
                    alt={`Ảnh bài làm ${idx + 1}`}
                    previewable
                    maskText="Xem ảnh"
                    className="w-full h-24 object-cover"
                  />
                  {!disabled && (
                    <Button
                      type="primary"
                      danger
                      size="small"
                      shape="circle"
                      icon={<DeleteOutlined />}
                      onClick={() => handleRemoveImage(img.id)}
                      className="!absolute top-1.5 right-1.5 opacity-90 hover:opacity-100 shadow-sm"
                      title="Gỡ ảnh này"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
