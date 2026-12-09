import { useState } from "react";
import {
  Alert,
  Button,
  Input,
  Modal,
  Radio,
  Select,
  Space,
  Steps,
  Table,
  Tabs,
  Tag,
  Upload,
  message,
} from "antd";
import {
  CheckCircleOutlined,
  DownloadOutlined,
  FileExcelOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import { vocabularyService } from "../../../../../../services/vocabularyService";
import { getErrorMessage } from "../../../../../../services/apiClient";
import {
  VOCABULARY_FIELD_LABELS,
  VocabularyImportCommitItem,
  VocabularyImportPreviewResponse,
  VocabularyImportPreviewRow,
  VocabularyImportRowInput,
} from "../../../../../../types/vocabulary";

interface VocabularyImportModalProps {
  open: boolean;
  topicId: string;
  onClose: () => void;
  onSuccess: () => void;
}

const CREATE_NEW_OPTION = "__CREATE_NEW__";

export function VocabularyImportModal({
  open,
  topicId,
  onClose,
  onSuccess,
}: VocabularyImportModalProps) {
  const [step, setStep] = useState(0);
  const [inputMode, setInputMode] = useState<"text" | "excel">("text");
  const [rawText, setRawText] = useState("");
  const [parsedRows, setParsedRows] = useState<VocabularyImportRowInput[]>([]);
  const [excelSkipped, setExcelSkipped] = useState(0);

  const [previewing, setPreviewing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [preview, setPreview] = useState<VocabularyImportPreviewResponse | null>(null);
  // Map row.index -> selected entryId or CREATE_NEW_OPTION
  const [reuseChoices, setReuseChoices] = useState<Record<number, string>>({});

  const resetState = () => {
    setStep(0);
    setRawText("");
    setParsedRows([]);
    setExcelSkipped(0);
    setPreview(null);
    setReuseChoices({});
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleDownloadTemplate = async () => {
    setDownloading(true);
    try {
      const blob = await vocabularyService.admin.downloadImportTemplate();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mau-nhap-tu-vung.xlsx";
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải file mẫu Excel"));
    } finally {
      setDownloading(false);
    }
  };

  const handleUploadExcel = async (file: File) => {
    setPreviewing(true);
    try {
      const res = await vocabularyService.admin.parseExcel(file);
      setParsedRows(res.rows ?? []);
      setExcelSkipped(res.skipped ?? 0);
      message.success(`Đã đọc ${res.rows.length} dòng từ file Excel.`);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể đọc file Excel (.xlsx)"));
    } finally {
      setPreviewing(false);
    }
    return false;
  };

  const handlePreview = async () => {
    let rows: VocabularyImportRowInput[] = [];
    if (inputMode === "text") {
      rows = rawText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((term) => ({ term }));
    } else {
      rows = parsedRows;
    }

    if (rows.length === 0) {
      message.warning("Vui lòng nhập ít nhất 1 từ hoặc tải file Excel.");
      return;
    }
    if (rows.length > 1000) {
      message.warning("Tối đa 1.000 từ mỗi lần nhập.");
      return;
    }

    setPreviewing(true);
    try {
      const res = await vocabularyService.admin.previewImport(topicId, rows);
      setPreview(res);

      const initialChoices: Record<number, string> = {};
      res.rows.forEach((row) => {
        if (row.status === "reuse") {
          initialChoices[row.index] =
            row.suggestedEntryId || row.candidates?.[0]?.id || CREATE_NEW_OPTION;
        }
      });
      setReuseChoices(initialChoices);
      setStep(1);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể xem trước danh sách nhập"));
    } finally {
      setPreviewing(false);
    }
  };

  const handleCommit = async () => {
    if (!preview) return;
    const items: VocabularyImportCommitItem[] = [];

    preview.rows.forEach((row) => {
      if (row.status !== "new" && row.status !== "reuse") return;
      const base: VocabularyImportCommitItem = {
        term: row.term,
        meaningVi: row.values?.meaningVi,
        partOfSpeech: row.values?.partOfSpeech,
        ipa: row.values?.ipa,
        mnemonic: row.values?.mnemonic,
        examples: row.values?.examples,
      };
      if (row.status === "reuse") {
        const chosen = reuseChoices[row.index];
        if (chosen && chosen !== CREATE_NEW_OPTION) {
          base.entryId = chosen;
        }
      }
      items.push(base);
    });

    if (items.length === 0) {
      message.warning("Không có từ hợp lệ nào để thêm vào khóa.");
      return;
    }

    setCommitting(true);
    try {
      const res = await vocabularyService.admin.commitImport(topicId, items);
      message.success(
        `Đã thêm ${res.added} từ (tạo mới ${res.created}, dùng lại ${res.reused}).`,
      );
      resetState();
      onSuccess();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể lưu danh sách từ"));
    } finally {
      setCommitting(false);
    }
  };

  const renderStatusTag = (row: VocabularyImportPreviewRow) => {
    switch (row.status) {
      case "new":
        return (
          <Tag color="success" className="m-0 rounded-full border-none text-sm">
            Mới
          </Tag>
        );
      case "reuse":
        return (
          <Tag color="processing" className="m-0 rounded-full border-none text-sm">
            Dùng lại
          </Tag>
        );
      case "duplicate_in_list":
        return (
          <Tag color="default" className="m-0 rounded-full border-none text-sm">
            Trùng danh sách
          </Tag>
        );
      case "already_in_topic":
        return (
          <Tag color="default" className="m-0 rounded-full border-none text-sm">
            Đã có trong khóa
          </Tag>
        );
      case "invalid":
        return (
          <Tag color="error" className="m-0 rounded-full border-none text-sm">
            Lỗi
          </Tag>
        );
    }
  };

  return (
    <Modal
      open={open}
      onCancel={handleClose}
      width={860}
      title={
        <span className="text-base font-semibold text-slate-800">
          Nhập từ vựng vào khóa
        </span>
      }
      footer={
        step === 0 ? (
          <div className="flex justify-end gap-2">
            <Button onClick={handleClose} className="rounded-xl text-sm">
              Huỷ
            </Button>
            <Button
              type="primary"
              loading={previewing}
              onClick={handlePreview}
              className="rounded-xl text-sm font-medium"
              style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
            >
              Xem trước
            </Button>
          </div>
        ) : (
          <div className="flex justify-between gap-2">
            <Button onClick={() => setStep(0)} className="rounded-xl text-sm">
              Quay lại
            </Button>
            <Space>
              <Button onClick={handleClose} className="rounded-xl text-sm">
                Huỷ
              </Button>
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                loading={committing}
                disabled={
                  !preview ||
                  preview.summary.new + preview.summary.reuse === 0
                }
                onClick={handleCommit}
                className="rounded-xl text-sm font-medium"
                style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
              >
                Lưu vào khóa ({(preview?.summary.new ?? 0) + (preview?.summary.reuse ?? 0)} từ)
              </Button>
            </Space>
          </div>
        )
      }
    >
      <div className="space-y-4 pt-2 text-sm">
        <Steps
          size="small"
          current={step}
          items={[
            { title: "Nhập danh sách / Excel" },
            { title: "Xem trước & Chọn nghĩa" },
          ]}
        />

        {step === 0 ? (
          <Tabs
            activeKey={inputMode}
            onChange={(k) => setInputMode(k as "text" | "excel")}
            items={[
              {
                key: "text",
                label: "Gõ hoặc dán danh sách",
                children: (
                  <div className="space-y-2">
                    <p className="m-0 text-sm text-slate-500">
                      Mỗi dòng một từ tiếng Anh (tối đa 1.000 từ). Sau khi lưu, bạn có thể dùng AI tạo nội dung tự động.
                    </p>
                    <Input.TextArea
                      rows={9}
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                      placeholder={"apple\naddress\nfavourite\nseason"}
                      className="rounded-xl text-sm"
                    />
                  </div>
                ),
              },
              {
                key: "excel",
                label: "Tải file Excel (.xlsx)",
                children: (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-sm text-slate-500">
                        Hỗ trợ file <code>.xlsx</code> (tối đa 2MB, 1.000 dòng).
                      </span>
                      <Button
                        icon={<DownloadOutlined />}
                        loading={downloading}
                        onClick={handleDownloadTemplate}
                        className="rounded-xl text-sm"
                      >
                        Tải file mẫu Excel
                      </Button>
                    </div>

                    <Upload.Dragger
                      accept=".xlsx"
                      maxCount={1}
                      showUploadList={false}
                      beforeUpload={handleUploadExcel}
                    >
                      <p className="ant-upload-drag-icon">
                        <InboxOutlined />
                      </p>
                      <p className="text-sm font-medium text-slate-700">
                        Kéo thả hoặc bấm chọn file Excel (.xlsx)
                      </p>
                      <p className="text-sm text-slate-400">
                        Cột: Từ, Nghĩa, Loại từ, Phiên âm, Mẹo nhớ, Ví dụ 1/2
                      </p>
                    </Upload.Dragger>

                    {parsedRows.length > 0 && (
                      <Alert
                        type="success"
                        showIcon
                        icon={<FileExcelOutlined />}
                        className="rounded-xl text-sm"
                        message={`Đã đọc ${parsedRows.length} dòng từ file Excel${excelSkipped > 0 ? ` (bỏ qua ${excelSkipped} dòng trống ô Từ)` : ""}. Bấm "Xem trước" để kiểm tra.`}
                      />
                    )}
                  </div>
                ),
              },
            ]}
          />
        ) : (
          preview && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Tag className="m-0 rounded-full border-none text-sm">
                  Tổng: {preview.summary.total}
                </Tag>
                <Tag color="success" className="m-0 rounded-full border-none text-sm">
                  Mới: {preview.summary.new}
                </Tag>
                <Tag color="processing" className="m-0 rounded-full border-none text-sm">
                  Dùng lại từ kho: {preview.summary.reuse}
                </Tag>
                <Tag color="default" className="m-0 rounded-full border-none text-sm">
                  Bỏ qua / Lỗi: {preview.summary.skipped}
                </Tag>
              </div>

              <Table<VocabularyImportPreviewRow>
                size="small"
                rowKey="index"
                dataSource={preview.rows}
                scroll={{ y: 360, x: 700 }}
                pagination={false}
                columns={[
                  {
                    title: "Từ",
                    dataIndex: "term",
                    key: "term",
                    width: 140,
                    render: (v) => <span className="text-sm font-semibold">{v}</span>,
                  },
                  {
                    title: "Trạng thái",
                    key: "status",
                    width: 140,
                    render: (_, r) => renderStatusTag(r),
                  },
                  {
                    title: "Chi tiết / Chọn nghĩa",
                    key: "detail",
                    render: (_, r) => {
                      if (r.status === "invalid") {
                        return <span className="text-sm text-red-600">{r.reason}</span>;
                      }
                      if (r.status === "reuse") {
                        const candidates = r.candidates ?? [];
                        return (
                          <div className="space-y-1.5">
                            <Select
                              value={reuseChoices[r.index] || CREATE_NEW_OPTION}
                              onChange={(val) =>
                                setReuseChoices((prev) => ({ ...prev, [r.index]: val }))
                              }
                              className="w-full text-sm"
                              options={[
                                ...candidates.map((c) => ({
                                  value: c.id,
                                  label: `Dùng lại: ${c.meaningVi || "(chưa có nghĩa)"}${c.ipa ? ` ${c.ipa}` : ""} (${c.usedInTopics} khóa)`,
                                })),
                                {
                                  value: CREATE_NEW_OPTION,
                                  label: "+ Tạo nghĩa khác (entry mới)",
                                },
                              ]}
                            />
                            {r.ignoredFields && r.ignoredFields.length > 0 && (
                              <div className="text-sm text-slate-500">
                                Giữ nội dung có sẵn:{" "}
                                {r.ignoredFields
                                  .map((f) => VOCABULARY_FIELD_LABELS[f] || f)
                                  .join(", ")}
                              </div>
                            )}
                          </div>
                        );
                      }
                      if (r.status === "new") {
                        const parts = [
                          r.values?.meaningVi,
                          r.values?.ipa,
                        ].filter(Boolean);
                        return (
                          <span className="text-sm text-slate-600">
                            {parts.length ? parts.join(" • ") : "Tạo từ mới (chưa có nội dung)"}
                          </span>
                        );
                      }
                      return <span className="text-sm text-slate-400">Bỏ qua</span>;
                    },
                  },
                ]}
              />
            </div>
          )
        )}
      </div>
    </Modal>
  );
}
