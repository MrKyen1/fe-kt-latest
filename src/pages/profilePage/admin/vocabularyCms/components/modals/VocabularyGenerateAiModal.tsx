import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Modal,
  Radio,
  Space,
  Tag,
  message,
} from "antd";
import { RobotOutlined, ThunderboltOutlined } from "@ant-design/icons";
import { vocabularyService } from "../../../../../../services/vocabularyService";
import { getErrorMessage } from "../../../../../../services/apiClient";
import {
  GenerateVocabularyPreviewResponse,
  VOCABULARY_FIELD_LABELS,
  VocabularyFieldKey,
} from "../../../../../../types/vocabulary";

interface VocabularyGenerateAiModalProps {
  open: boolean;
  topicId: string;
  entryIds: string[];
  onClose: () => void;
  onSuccess: () => void;
}

const ALL_FIELDS: VocabularyFieldKey[] = [
  "meaning",
  "partOfSpeech",
  "ipa",
  "mnemonic",
  "examples",
  "audio",
  "image",
];
// Images cost one call each; tick them only for words that need a picture.
const DEFAULT_FIELDS = ALL_FIELDS.filter((field) => field !== "image");

const formatDuration = (seconds: number) => {
  if (seconds < 60) return "dưới 1 phút";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `khoảng ${minutes} phút`;
  return `khoảng ${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`;
};

export function VocabularyGenerateAiModal({
  open,
  topicId,
  entryIds,
  onClose,
  onSuccess,
}: VocabularyGenerateAiModalProps) {
  const [fields, setFields] = useState<VocabularyFieldKey[]>(DEFAULT_FIELDS);
  const [mode, setMode] = useState<"fill_empty" | "overwrite">("fill_empty");
  const [previewing, setPreviewing] = useState(false);
  const [running, setRunning] = useState(false);
  const [preview, setPreview] = useState<GenerateVocabularyPreviewResponse | null>(null);

  useEffect(() => {
    if (open) {
      setFields(DEFAULT_FIELDS);
      setMode("fill_empty");
      setPreview(null);
    }
  }, [open]);

  const longRun = !!preview && preview.estimate.seconds > preview.estimate.warnAtSeconds;
  const totalCalls = preview
    ? preview.estimate.calls.text + preview.estimate.calls.audio + preview.estimate.calls.image
    : 0;

  const handlePreview = async () => {
    if (!entryIds.length) {
      message.warning("Chưa có từ nào để tạo nội dung AI.");
      return;
    }
    if (!fields.length) {
      message.warning("Vui lòng chọn ít nhất 1 trường cần tạo.");
      return;
    }

    setPreviewing(true);
    try {
      const res = await vocabularyService.admin.previewGenerate({
        entryIds: entryIds.slice(0, 500),
        fields,
        mode,
        topicId,
      });
      setPreview(res);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể xem trước lượt tạo AI"));
    } finally {
      setPreviewing(false);
    }
  };

  const handleGenerate = async () => {
    setRunning(true);
    try {
      const res = await vocabularyService.admin.generateEntries({
        entryIds: entryIds.slice(0, 500),
        fields,
        mode,
        topicId,
      });
      message.success(
        `Đã đưa ${res.queued} từ vào hàng chờ tạo AI nền${res.skipped.length ? ` (bỏ qua ${res.skipped.length} từ)` : ""}.`,
      );
      onSuccess();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể chạy tạo nội dung AI"));
    } finally {
      setRunning(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={620}
      title={
        <span className="flex items-center gap-2 text-base font-semibold text-slate-800">
          <RobotOutlined className="text-indigo-600" />
          Tạo nội dung bằng AI ({Math.min(entryIds.length, 500)} từ)
        </span>
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose} className="rounded-xl text-sm">
            Đóng
          </Button>
          {!preview ? (
            <Button
              type="primary"
              loading={previewing}
              onClick={handlePreview}
              className="rounded-xl text-sm font-medium"
              style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
            >
              Kiểm tra trước khi chạy
            </Button>
          ) : (
            <Button
              type="primary"
              icon={<ThunderboltOutlined />}
              loading={running}
              disabled={preview.entries === 0}
              onClick={handleGenerate}
              className="rounded-xl text-sm font-medium"
              // Inline colours would hide antd's disabled look, so only when enabled.
              style={
                preview.entries === 0
                  ? undefined
                  : { background: "#4f46e5", borderColor: "#4f46e5" }
              }
            >
              Bắt đầu tạo AI ({preview.entries} từ)
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-4 pt-2 text-sm text-slate-700">
        {/* Field selection */}
        <div className="space-y-2">
          <div className="font-medium text-slate-800">Chọn trường muốn AI tạo</div>
          <Checkbox.Group
            value={fields}
            onChange={(vals) => {
              setFields(vals as VocabularyFieldKey[]);
              setPreview(null);
            }}
            className="grid grid-cols-2 gap-2"
          >
            {ALL_FIELDS.map((key) => (
              <Checkbox key={key} value={key} className="text-sm">
                {VOCABULARY_FIELD_LABELS[key]}
              </Checkbox>
            ))}
          </Checkbox.Group>
        </div>

        {/* Mode selection */}
        <div className="space-y-2">
          <div className="font-medium text-slate-800">Chế độ ghi dữ liệu</div>
          <Radio.Group
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setPreview(null);
            }}
            className="flex flex-col gap-2"
          >
            <Radio value="fill_empty" className="text-sm">
              Chỉ điền các ô đang trống (khuyên dùng)
            </Radio>
            <Radio value="overwrite" className="text-sm">
              Ghi đè cả nội dung đã có
            </Radio>
          </Radio.Group>
        </div>

        {/* Preview Summary */}
        {preview && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="text-base font-semibold text-slate-800">
              Xác nhận khối lượng tạo AI
            </div>

            {preview.entries === 0 ? (
              <Alert
                type="info"
                showIcon
                className="rounded-xl text-sm"
                message="Không có ô nào cần tạo thêm với lựa chọn hiện tại."
              />
            ) : (
              <>
                <div className="text-sm text-slate-700">
                  Sẽ đưa <b>{preview.entries}</b> từ ({preview.fieldsQueued} trường) vào hàng chờ AI chạy nền:
                </div>

                <Space size={6} wrap>
                  {(Object.entries(preview.byField) as Array<[VocabularyFieldKey, number]>).map(
                    ([k, count]) =>
                      count > 0 ? (
                        <Tag key={k} color="geekblue" className="m-0 rounded-full border-none text-sm">
                          {VOCABULARY_FIELD_LABELS[k] || k}: {count}
                        </Tag>
                      ) : null,
                  )}
                </Space>

                <div className="text-sm text-slate-700">
                  Ước tính: <b>{formatDuration(preview.estimate.seconds)}</b> · khoảng{" "}
                  <b>${preview.estimate.costUsd.toFixed(2)}</b> ({totalCalls} lần gọi AI)
                  <div className="text-xs text-slate-500">
                    Theo tốc độ các lần chạy gần đây và giá model mặc định; thực tế có thể khác.
                  </div>
                </div>

                {longRun && (
                  <Alert
                    type="warning"
                    showIcon
                    className="rounded-xl text-sm"
                    message={`Lượt này dự kiến chạy ${formatDuration(preview.estimate.seconds)}`}
                    description={`Lâu hơn ${Math.round(preview.estimate.warnAtSeconds / 60)} phút: trong lúc đó các từ khác phải chờ sau. Có thể chọn ít từ hơn hoặc bỏ ảnh/audio để nhanh hơn. Vẫn chạy được; nếu bấm nhầm, dùng nút “Dừng tạo AI” ở trang khóa.`}
                  />
                )}

                {preview.sharedEntries && preview.sharedEntries.length > 0 && (
                  <Alert
                    type="warning"
                    showIcon
                    className="rounded-xl text-sm"
                    message={`Cảnh báo: ${preview.sharedEntries.length} từ đang dùng chung ở khóa khác`}
                    description={`Ghi đè sẽ thay đổi nội dung ở tất cả các khóa dùng chung (${preview.sharedEntries
                      .slice(0, 5)
                      .map((e) => `${e.term} (${e.usedInTopics} khóa)`)
                      .join(", ")}${preview.sharedEntries.length > 5 ? "..." : ""}).`}
                  />
                )}
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
