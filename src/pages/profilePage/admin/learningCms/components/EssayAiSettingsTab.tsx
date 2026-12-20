import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Divider,
  Form,
  Input,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Spin,
  Tag,
  Tooltip,
  message,
} from "antd";
import {
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ExperimentOutlined,
  HistoryOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  RobotOutlined,
  SaveOutlined,
  SettingOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { essayService } from "../../../../../services/essayService";
import { getErrorMessage } from "../../../../../services/apiClient";
import {
  EssayGradingSettingsResponse,
  EssayModelSource,
  UpdateEssayGradingSettingsRequest,
} from "../../../../../types/essay";
import { EssayGradingTestModal } from "./modals/EssayGradingTestModal";
import { AiUsagePanel } from "./AiUsagePanel";
import { GeminiApiKeyCard } from "./GeminiApiKeyCard";

type ActiveSection = "settings" | "usage";

const renderSourceTag = (source?: EssayModelSource) => {
  if (!source) return null;
  return source === "db" ? (
    <Tag color="purple" className="m-0 rounded-full border-none text-sm">
      Admin
    </Tag>
  ) : (
    <Tag color="default" className="m-0 rounded-full border-none text-sm">
      .env
    </Tag>
  );
};

export function EssayAiSettingsTab() {
  const [form] = Form.useForm();
  const watchedInstructions = Form.useWatch("instructions", form) as string | undefined;

  const [activeSection, setActiveSection] = useState<ActiveSection>("settings");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [testModalOpen, setTestModalOpen] = useState(false);

  const [settings, setSettings] = useState<EssayGradingSettingsResponse | null>(null);
  const [modelValue, setModelValue] = useState<string | null>(null);
  const [fallbackModelValue, setFallbackModelValue] = useState<string | null>(null);

  const syncFormState = useCallback(
    (data: EssayGradingSettingsResponse) => {
      setSettings(data);
      form.setFieldsValue({ instructions: data.instructions ?? "" });
      setModelValue(data.models?.values?.model ?? data.aiStatus?.model ?? null);
      setFallbackModelValue(
        data.models?.values?.fallbackModel ?? data.aiStatus?.fallbackModel ?? null,
      );
    },
    [form],
  );

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await essayService.admin.getGradingSettings();
      syncFormState(data);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải cấu hình AI chấm tự luận"));
    } finally {
      setLoading(false);
    }
  }, [syncFormState]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const aiStatus = settings?.aiStatus;
  const modelsConfig = settings?.models;
  const maxChars = settings?.limits?.instructionsChars ?? 5000;
  const hasErrorState = !aiStatus?.configured || Boolean(aiStatus?.lastError);

  const activePrimaryModel = modelsConfig?.values?.model ?? aiStatus?.model ?? null;
  const activeFallbackModel =
    modelsConfig?.values?.fallbackModel ?? aiStatus?.fallbackModel ?? null;

  const isModelsDirty =
    (modelValue?.trim() || null) !== (activePrimaryModel || null) ||
    (fallbackModelValue?.trim() || null) !== (activeFallbackModel || null);

  const isInstructionsDirty =
    (watchedInstructions ?? "") !== (settings?.instructions ?? "");

  const isDirty = isModelsDirty || isInstructionsDirty;

  const handleSaveAll = async () => {
    try {
      const values = await form.validateFields();
      const payload: UpdateEssayGradingSettingsRequest = {};

      const normalizedModel = modelValue?.trim() ? modelValue.trim() : null;
      const normalizedFallback = fallbackModelValue?.trim() ? fallbackModelValue.trim() : null;
      const nextInstructions = values.instructions ?? "";

      if (normalizedModel !== (activePrimaryModel || null)) {
        payload.model = normalizedModel;
      }
      if (normalizedFallback !== (activeFallbackModel || null)) {
        payload.fallbackModel = normalizedFallback;
      }
      if (nextInstructions !== (settings?.instructions ?? "")) {
        payload.instructions = nextInstructions;
      }

      if (Object.keys(payload).length === 0) {
        message.info("Chưa có thay đổi nào để lưu.");
        return;
      }

      setSaving(true);
      const updated = await essayService.admin.updateGradingSettings(payload);
      syncFormState(updated);
      message.success("Đã lưu cài đặt AI thành công!");
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(getErrorMessage(err, "Không thể lưu cài đặt AI"));
    } finally {
      setSaving(false);
    }
  };

  const handleResetModelField = async (field: "model" | "fallbackModel") => {
    setSaving(true);
    try {
      const updated = await essayService.admin.updateGradingSettings({ [field]: null });
      syncFormState(updated);
      message.success(
        field === "model"
          ? "Đã khôi phục Model chính về mặc định (.env)."
          : "Đã khôi phục Model dự phòng về mặc định (.env).",
      );
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể khôi phục mặc định (.env)"));
    } finally {
      setSaving(false);
    }
  };

  const handleRetryFailed = async () => {
    setRetrying(true);
    try {
      const res = await essayService.admin.retryFailedAi();
      message.success(`Đã đưa ${res.requeued} bài lỗi về hàng chờ AI chấm lại.`);
      await loadSettings();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể thử lại AI cho các bài lỗi"));
    } finally {
      setRetrying(false);
    }
  };

  const optionsAvailable = modelsConfig?.options?.available ?? false;
  const textModels = modelsConfig?.options?.text ?? [];
  const otherModels = modelsConfig?.options?.other ?? [];

  const selectOptions = useMemo(() => {
    const groups: Array<{
      label: string;
      options: Array<{ value: string; label: string; displayName: string }>;
    }> = [];
    if (textModels.length > 0) {
      groups.push({
        label: "Model sinh chữ (Khuyên dùng)",
        options: textModels.map((m) => ({
          value: m.name,
          label: `${m.displayName} (${m.name})`,
          displayName: m.displayName,
        })),
      });
    }
    if (otherModels.length > 0) {
      groups.push({
        label: "Khác",
        options: otherModels.map((m) => ({
          value: m.name,
          label: `${m.displayName} (${m.name})`,
          displayName: m.displayName,
        })),
      });
    }
    return groups;
  }, [textModels, otherModels]);

  return (
    <div className="space-y-4 pt-4 text-sm text-slate-700">
      {/* Sub-tab Switcher */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Segmented
          value={activeSection}
          onChange={(v) => setActiveSection(v as ActiveSection)}
          options={[
            {
              value: "settings",
              label: (
                <span className="inline-flex items-center gap-1.5 px-1 text-sm">
                  <SettingOutlined />
                  Cấu hình & Chấm thử
                </span>
              ),
            },
            {
              value: "usage",
              label: (
                <span className="inline-flex items-center gap-1.5 px-1 text-sm">
                  <HistoryOutlined />
                  Lịch sử dùng AI
                </span>
              ),
            },
          ]}
        />
      </div>

      {activeSection === "usage" ? (
        <AiUsagePanel scope="essay" />
      ) : (
        <Spin spinning={loading}>
          <div className="space-y-4">
            {/* Compact Status Bar */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="flex items-center gap-1.5 text-base font-semibold text-slate-800">
                    <RobotOutlined className="text-indigo-600" />
                    Dịch vụ AI
                  </span>

                  {aiStatus?.configured ? (
                    hasErrorState ? (
                      <Tag
                        color="error"
                        icon={<ExclamationCircleOutlined />}
                        className="m-0 rounded-full border-none text-sm"
                      >
                        Có lỗi gần đây
                      </Tag>
                    ) : (
                      <Tag
                        color="success"
                        icon={<CheckCircleOutlined />}
                        className="m-0 rounded-full border-none text-sm"
                      >
                        Đang hoạt động
                      </Tag>
                    )
                  ) : (
                    <Tag
                      color="error"
                      icon={<ExclamationCircleOutlined />}
                      className="m-0 rounded-full border-none text-sm"
                    >
                      Chưa có GEMINI_API_KEY
                    </Tag>
                  )}

                  <Tag
                    color={(aiStatus?.needsTeacherCount ?? 0) > 0 ? "volcano" : "default"}
                    className="m-0 rounded-full border-none text-sm"
                  >
                    Cần chấm tay: {aiStatus?.needsTeacherCount ?? 0} bài
                  </Tag>
                </div>

                <Space size="small" wrap>
                  <Tooltip title="Đẩy các bài lỗi (chưa do giáo viên chấm) về hàng chờ AI chấm lại">
                    <Popconfirm
                      title="Thử lại AI cho tất cả bài lỗi?"
                      description="Các bài chưa được giáo viên chấm sẽ được đưa lại vào hàng chờ AI."
                      okText="Thực hiện"
                      cancelText="Huỷ"
                      onConfirm={handleRetryFailed}
                    >
                      <Button
                        icon={<RobotOutlined />}
                        loading={retrying}
                        disabled={!aiStatus?.configured || (aiStatus?.needsTeacherCount ?? 0) === 0}
                        className="rounded-xl text-sm"
                      >
                        Thử lại bài lỗi ({aiStatus?.needsTeacherCount ?? 0})
                      </Button>
                    </Popconfirm>
                  </Tooltip>

                  <Button
                    icon={<ReloadOutlined />}
                    onClick={loadSettings}
                    className="rounded-xl text-sm"
                  >
                    Làm mới
                  </Button>
                </Space>
              </div>

              {aiStatus && !aiStatus.configured && (
                <Alert
                  type="error"
                  showIcon
                  className="rounded-xl text-sm"
                  message="Chưa cấu hình GEMINI_API_KEY trên máy chủ. Bài tự luận mới sẽ chuyển cho giáo viên chấm tay."
                />
              )}

              {aiStatus?.lastError && (
                <Alert
                  type="error"
                  showIcon
                  className="rounded-xl text-sm"
                  message={`Lỗi gần nhất${aiStatus.lastErrorAt ? ` (${dayjs(aiStatus.lastErrorAt).format("HH:mm DD/MM/YYYY")})` : ""}`}
                  description={<span className="text-sm break-words">{aiStatus.lastError}</span>}
                />
              )}
            </div>

            {/* Shared Gemini API Key Card */}
            <GeminiApiKeyCard onKeyChanged={() => void loadSettings()} />

            {/* Unified Settings Card */}
            <Card className="rounded-2xl border-slate-200/80 shadow-2xs">
              <div className="flex flex-col gap-5">
                {/* Section 1: Model AI */}
                <div className="flex flex-col gap-3">
                  <div className="text-base font-semibold text-slate-800">Model AI</div>

                  {modelsConfig && !optionsAvailable && (
                    <Alert
                      type="warning"
                      showIcon
                      className="rounded-xl text-sm"
                      message="Không tải được danh sách model từ Google — bạn có thể nhập tay tên model."
                      description={modelsConfig.options.error}
                    />
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Primary Model */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                          Model chính
                          <Tooltip
                            title={`Mặc định .env: ${modelsConfig?.defaults?.model || "Không cấu hình"}`}
                          >
                            <InfoCircleOutlined className="text-slate-400 cursor-help" />
                          </Tooltip>
                        </span>
                        <Space size={6}>
                          {renderSourceTag(modelsConfig?.sources?.model)}
                          {modelsConfig?.sources?.model === "db" && (
                            <Popconfirm
                              title="Khôi phục Model chính về mặc định (.env)?"
                              okText="Khôi phục"
                              cancelText="Huỷ"
                              onConfirm={() => handleResetModelField("model")}
                            >
                              <Button
                                size="small"
                                type="link"
                                icon={<UndoOutlined />}
                                className="px-1 h-auto text-sm"
                              >
                                Mặc định
                              </Button>
                            </Popconfirm>
                          )}
                        </Space>
                      </div>

                      {optionsAvailable ? (
                        <Select
                          showSearch
                          allowClear
                          value={modelValue || undefined}
                          onChange={(v) => setModelValue(v ?? null)}
                          placeholder="Chọn model chính..."
                          options={selectOptions}
                          filterOption={(input, option) =>
                            String((option as any)?.label ?? "")
                              .toLowerCase()
                              .includes(input.toLowerCase()) ||
                            String((option as any)?.value ?? "")
                              .toLowerCase()
                              .includes(input.toLowerCase())
                          }
                          className="w-full text-sm"
                          optionRender={(oriOption) => (
                            <div className="flex items-center justify-between gap-2 text-sm">
                              <span className="text-slate-800 truncate">
                                {(oriOption.data as any)?.displayName || oriOption.label}
                              </span>
                              <span className="text-slate-400 shrink-0">{oriOption.value}</span>
                            </div>
                          )}
                        />
                      ) : (
                        <Input
                          allowClear
                          value={modelValue ?? ""}
                          onChange={(e) => setModelValue(e.target.value || null)}
                          placeholder="VD: gemini-2.5-flash"
                          className="w-full rounded-lg text-sm"
                        />
                      )}
                    </div>

                    {/* Fallback Model */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                          Model dự phòng
                          <Tooltip
                            title={`Dùng cho 2 lần thử cuối khi model chính lỗi. Mặc định .env: ${modelsConfig?.defaults?.fallbackModel || "Không cấu hình"}`}
                          >
                            <InfoCircleOutlined className="text-slate-400 cursor-help" />
                          </Tooltip>
                        </span>
                        <Space size={6}>
                          {renderSourceTag(modelsConfig?.sources?.fallbackModel)}
                          {modelsConfig?.sources?.fallbackModel === "db" && (
                            <Popconfirm
                              title="Khôi phục Model dự phòng về mặc định (.env)?"
                              okText="Khôi phục"
                              cancelText="Huỷ"
                              onConfirm={() => handleResetModelField("fallbackModel")}
                            >
                              <Button
                                size="small"
                                type="link"
                                icon={<UndoOutlined />}
                                className="px-1 h-auto text-sm"
                              >
                                Mặc định
                              </Button>
                            </Popconfirm>
                          )}
                        </Space>
                      </div>

                      {optionsAvailable ? (
                        <Select
                          showSearch
                          allowClear
                          value={fallbackModelValue || undefined}
                          onChange={(v) => setFallbackModelValue(v ?? null)}
                          placeholder="Không dùng hoặc chọn model dự phòng..."
                          options={selectOptions}
                          filterOption={(input, option) =>
                            String((option as any)?.label ?? "")
                              .toLowerCase()
                              .includes(input.toLowerCase()) ||
                            String((option as any)?.value ?? "")
                              .toLowerCase()
                              .includes(input.toLowerCase())
                          }
                          className="w-full text-sm"
                          optionRender={(oriOption) => (
                            <div className="flex items-center justify-between gap-2 text-sm">
                              <span className="text-slate-800 truncate">
                                {(oriOption.data as any)?.displayName || oriOption.label}
                              </span>
                              <span className="text-slate-400 shrink-0">{oriOption.value}</span>
                            </div>
                          )}
                        />
                      ) : (
                        <Input
                          allowClear
                          value={fallbackModelValue ?? ""}
                          onChange={(e) => setFallbackModelValue(e.target.value || null)}
                          placeholder="Để trống nếu không dùng"
                          className="w-full rounded-lg text-sm"
                        />
                      )}
                    </div>
                  </div>
                </div>

                <Divider className="my-1" />

                {/* Section 2: Global Instructions */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-base font-semibold text-slate-800">
                      Hướng dẫn chấm chung
                    </span>
                    {settings?.updatedAt && (
                      <span className="text-sm text-slate-500">
                        Cập nhật: {dayjs(settings.updatedAt).format("HH:mm DD/MM/YYYY")}
                      </span>
                    )}
                  </div>

                  <Form form={form} layout="vertical">
                    <Form.Item
                      name="instructions"
                      className="mb-0"
                      rules={[
                        { required: true, message: "Vui lòng nhập hướng dẫn chấm chung cho AI" },
                        { max: maxChars, message: `Tối đa ${maxChars.toLocaleString("vi-VN")} ký tự` },
                      ]}
                    >
                      <Input.TextArea
                        rows={6}
                        maxLength={maxChars}
                        showCount
                        placeholder="Nhập hướng dẫn chấm bài gửi kèm mọi bài tự luận..."
                        className="rounded-xl text-sm leading-relaxed"
                      />
                    </Form.Item>
                  </Form>
                </div>

                {/* Unified Action Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <span className="text-sm text-slate-500">
                    Thay đổi áp dụng cho các lượt chấm tiếp theo.
                  </span>
                  <div className="flex items-center gap-2.5 flex-wrap sm:justify-end">
                    <Button
                      icon={<ExperimentOutlined />}
                      onClick={() => setTestModalOpen(true)}
                      disabled={!aiStatus?.configured}
                      className="rounded-xl text-sm font-medium"
                    >
                      Chấm thử
                    </Button>
                    <Button
                      type="primary"
                      icon={<SaveOutlined />}
                      loading={saving}
                      disabled={!isDirty}
                      onClick={handleSaveAll}
                      className="rounded-xl text-sm font-medium px-5"
                      style={
                        isDirty ? { background: "#4f46e5", borderColor: "#4f46e5" } : undefined
                      }
                    >
                      Lưu cài đặt
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </Spin>
      )}

      {/* Test Grading Modal */}
      <EssayGradingTestModal
        open={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        modelsConfig={modelsConfig}
        initialModel={modelValue}
        currentInstructions={watchedInstructions}
        maxPointsLimit={settings?.limits?.maxPoints ?? 100}
        pointStep={settings?.limits?.pointStep ?? 0.25}
        onSelectModel={(chosenModel) => setModelValue(chosenModel)}
      />
    </div>
  );
}
