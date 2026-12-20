import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Divider,
  Input,
  Popconfirm,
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
  InfoCircleOutlined,
  ReloadOutlined,
  RobotOutlined,
  SaveOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { vocabularyService } from "../../../../../services/vocabularyService";
import { getErrorMessage } from "../../../../../services/apiClient";
import {
  TestVocabularyAiResponse,
  UpdateVocabularyAiSettingsRequest,
  VocabularyAiModelOption,
  VocabularyAiSettingSource,
  VocabularyAiSettingsResponse,
  VocabularyAiTestKind,
} from "../../../../../types/vocabulary";
import { GeminiApiKeyCard } from "../../learningCms/components/GeminiApiKeyCard";

const renderSourceTag = (source?: VocabularyAiSettingSource) => {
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

export function VocabularyAiSettingsTab() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [testingKind, setTestingKind] = useState<VocabularyAiTestKind | null>(null);

  const [settings, setSettings] = useState<VocabularyAiSettingsResponse | null>(null);
  const [values, setValues] = useState<VocabularyAiSettingsResponse["values"]>({
    textModel: null,
    textFallbackModel: null,
    ttsModel: null,
    ttsFallbackModel: null,
    ttsVoice: null,
    imageModel: null,
    imageFallbackModel: null,
  });

  const [testResults, setTestResults] = useState<
    Partial<Record<VocabularyAiTestKind, TestVocabularyAiResponse>>
  >({});

  const syncSettings = useCallback((data: VocabularyAiSettingsResponse) => {
    setSettings(data);
    setValues({ ...data.values });
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await vocabularyService.admin.getAiSettings();
      syncSettings(data);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải cài đặt AI từ vựng"));
    } finally {
      setLoading(false);
    }
  }, [syncSettings]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const optionsAvailable = settings?.options?.available ?? false;

  const buildGroupedOptions = useCallback(
    (primaryKind: VocabularyAiTestKind) => {
      if (!settings?.options) return [];
      const { text, tts, image, other } = settings.options;
      const mapItems = (list: VocabularyAiModelOption[]) =>
        list.map((m) => ({
          value: m.name,
          label: `${m.displayName} (${m.name})`,
          displayName: m.displayName,
        }));

      const primaryList =
        primaryKind === "text" ? text : primaryKind === "tts" ? tts : image;
      const primaryLabel =
        primaryKind === "text"
          ? "Model sinh chữ (Khuyên dùng)"
          : primaryKind === "tts"
            ? "Model đọc phát âm (Khuyên dùng)"
            : "Model tạo ảnh (Khuyên dùng)";

      const rest = [
        ...(primaryKind !== "text" ? text : []),
        ...(primaryKind !== "tts" ? tts : []),
        ...(primaryKind !== "image" ? image : []),
        ...other,
      ];

      const groups: Array<{
        label: string;
        options: Array<{ value: string; label: string; displayName: string }>;
      }> = [];
      if (primaryList.length > 0) {
        groups.push({ label: primaryLabel, options: mapItems(primaryList) });
      }
      if (rest.length > 0) {
        groups.push({ label: "Khác", options: mapItems(rest) });
      }
      return groups;
    },
    [settings?.options],
  );

  const textOptions = useMemo(() => buildGroupedOptions("text"), [buildGroupedOptions]);
  const ttsOptions = useMemo(() => buildGroupedOptions("tts"), [buildGroupedOptions]);
  const imageOptions = useMemo(() => buildGroupedOptions("image"), [buildGroupedOptions]);

  const voiceOptions = useMemo(
    () =>
      (settings?.options?.voices ?? []).map((v) => ({
        value: v.id,
        label: `${v.displayName}${v.accent ? ` • ${v.accent}` : ""}${v.gender ? ` (${v.gender})` : ""}`,
        voice: v,
      })),
    [settings?.options?.voices],
  );

  const isDirty = useMemo(() => {
    if (!settings) return false;
    return (Object.keys(values) as Array<keyof typeof values>).some(
      (k) => (values[k]?.trim() || null) !== (settings.values[k] || null),
    );
  }, [settings, values]);

  const handleSave = async () => {
    if (!settings) return;
    const payload: UpdateVocabularyAiSettingsRequest = {};
    (Object.keys(values) as Array<keyof typeof values>).forEach((k) => {
      const nextVal = values[k]?.trim() ? values[k]!.trim() : null;
      if (nextVal !== (settings.values[k] || null)) {
        payload[k] = nextVal;
      }
    });

    if (Object.keys(payload).length === 0) {
      message.info("Chưa có thay đổi nào để lưu.");
      return;
    }

    setSaving(true);
    try {
      const updated = await vocabularyService.admin.updateAiSettings(payload);
      syncSettings(updated);
      message.success("Đã lưu cài đặt AI từ vựng!");
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể lưu cài đặt AI từ vựng"));
    } finally {
      setSaving(false);
    }
  };

  const handleResetField = async (field: keyof UpdateVocabularyAiSettingsRequest) => {
    setSaving(true);
    try {
      const updated = await vocabularyService.admin.updateAiSettings({ [field]: null });
      syncSettings(updated);
      message.success("Đã khôi phục về mặc định (.env).");
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể khôi phục mặc định (.env)"));
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (kind: VocabularyAiTestKind) => {
    setTestingKind(kind);
    try {
      const model =
        kind === "text"
          ? values.textModel
          : kind === "tts"
            ? values.ttsModel
            : values.imageModel;
      const res = await vocabularyService.admin.testAiSetting({
        kind,
        model: model || undefined,
        voice: kind === "tts" ? values.ttsVoice || undefined : undefined,
        term: "apple",
        meaningVi: kind === "image" ? "quả táo" : undefined,
        topic: kind === "text" ? "Fruits" : undefined,
      });
      setTestResults((prev) => ({ ...prev, [kind]: res }));
      if (res.ok) {
        message.success("Chạy thử thành công!");
      } else {
        message.warning(res.failureMessage || "Model trả về lỗi khi chạy thử");
      }
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể chạy thử model"));
    } finally {
      setTestingKind(null);
    }
  };

  const handleRetryFailed = async () => {
    setRetrying(true);
    try {
      const res = await vocabularyService.admin.retryFailedAi();
      message.success(`Đã đưa ${res.requeued} trường lỗi về hàng chờ AI.`);
      await loadSettings();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể thử lại các trường lỗi"));
    } finally {
      setRetrying(false);
    }
  };

  const renderModelInput = (
    field: keyof typeof values,
    label: string,
    defaultVal: string | null | undefined,
    groupedOptions: ReturnType<typeof buildGroupedOptions>,
  ) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          {label}
          <Tooltip title={`Mặc định .env: ${defaultVal || "Không cấu hình"}`}>
            <InfoCircleOutlined className="text-slate-400 cursor-help" />
          </Tooltip>
        </span>
        <Space size={6}>
          {renderSourceTag(settings?.sources?.[field])}
          {settings?.sources?.[field] === "db" && (
            <Popconfirm
              title="Khôi phục về mặc định (.env)?"
              okText="Khôi phục"
              cancelText="Huỷ"
              onConfirm={() => void handleResetField(field)}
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
          value={values[field] || undefined}
          onChange={(v) => setValues((prev) => ({ ...prev, [field]: v ?? null }))}
          placeholder="Chọn model..."
          options={groupedOptions}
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
          value={values[field] ?? ""}
          onChange={(e) =>
            setValues((prev) => ({ ...prev, [field]: e.target.value || null }))
          }
          placeholder="Nhập tên model..."
          className="w-full rounded-lg text-sm"
        />
      )}
    </div>
  );

  const renderTestResult = (kind: VocabularyAiTestKind) => {
    const res = testResults[kind];
    if (!res) return null;

    if (!res.ok) {
      return (
        <Alert
          type="error"
          showIcon
          className="rounded-xl text-sm"
          message={res.failureMessage || "Chạy thử thất bại"}
          description={res.error}
        />
      );
    }

    if (kind === "text" && res.result) {
      return (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-1 text-sm">
          <div className="font-semibold text-emerald-800">
            Kết quả thử ({res.term || "apple"}) — {res.model}
          </div>
          <div>
            <b>Nghĩa:</b> {res.result.meaningVi} • <b>Loại từ:</b> {res.result.partOfSpeech} •{" "}
            <b>IPA:</b> {res.result.ipa}
          </div>
          {res.result.mnemonic && (
            <div>
              <b>Mẹo nhớ:</b> {res.result.mnemonic}
            </div>
          )}
        </div>
      );
    }

    if (kind === "tts" && res.audio) {
      return (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2 text-sm">
          <div className="font-semibold text-emerald-800">
            Kết quả phát âm ({res.voice || values.ttsVoice}) — {res.model}
          </div>
          <audio controls src={res.audio} className="w-full max-w-md h-9" />
        </div>
      );
    }

    if (kind === "image" && res.image) {
      return (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 flex items-center gap-4 text-sm">
          <img
            src={res.image}
            alt="AI test"
            className="w-24 h-24 rounded-xl object-cover border border-slate-200 bg-white"
          />
          <div>
            <div className="font-semibold text-emerald-800">Ảnh tạo thử thành công</div>
            <div className="text-slate-500">{res.model}</div>
          </div>
        </div>
      );
    }

    return null;
  };

  const aiStatus = settings?.aiStatus;

  return (
    <Spin spinning={loading}>
      <div className="space-y-4 text-sm text-slate-700">
        {/* Compact Status Strip */}
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="flex items-center gap-1.5 text-base font-semibold text-slate-800">
                <RobotOutlined className="text-indigo-600" />
                Dịch vụ AI Từ vựng
              </span>
              {aiStatus?.configured ? (
                <Tag
                  color={aiStatus.lastError ? "error" : "success"}
                  icon={
                    aiStatus.lastError ? (
                      <ExclamationCircleOutlined />
                    ) : (
                      <CheckCircleOutlined />
                    )
                  }
                  className="m-0 rounded-full border-none text-sm"
                >
                  {aiStatus.lastError ? "Có lỗi gần đây" : "Đang hoạt động"}
                </Tag>
              ) : (
                <Tag color="error" className="m-0 rounded-full border-none text-sm">
                  Chưa có GEMINI_API_KEY
                </Tag>
              )}
              <Tag className="m-0 rounded-full border-none text-sm">
                Đang chờ: {aiStatus?.pendingCount ?? 0}
              </Tag>
              <Tag
                color={(aiStatus?.failedCount ?? 0) > 0 ? "error" : "default"}
                className="m-0 rounded-full border-none text-sm"
              >
                Lỗi: {aiStatus?.failedCount ?? 0}
              </Tag>
            </div>

            <Space size="small" wrap>
              <Popconfirm
                title="Thử lại tất cả trường AI bị lỗi?"
                okText="Thực hiện"
                cancelText="Huỷ"
                onConfirm={handleRetryFailed}
              >
                <Button
                  icon={<RobotOutlined />}
                  loading={retrying}
                  disabled={!aiStatus?.configured || (aiStatus?.failedCount ?? 0) === 0}
                  className="rounded-xl text-sm"
                >
                  Thử lại lỗi ({aiStatus?.failedCount ?? 0})
                </Button>
              </Popconfirm>
              <Button icon={<ReloadOutlined />} onClick={loadSettings} className="rounded-xl text-sm">
                Làm mới
              </Button>
            </Space>
          </div>

          {aiStatus?.lastError && (
            <Alert
              type="error"
              showIcon
              className="rounded-xl text-sm"
              message={`Lỗi gần nhất${aiStatus.lastErrorAt ? ` (${dayjs(aiStatus.lastErrorAt).format("HH:mm DD/MM/YYYY")})` : ""}`}
              description={<span className="break-words">{aiStatus.lastError}</span>}
            />
          )}
        </div>

        {/* Shared Gemini API Key Card */}
        <GeminiApiKeyCard onKeyChanged={() => void loadSettings()} />

        {/* Unified Settings Card */}
        <Card className="rounded-2xl border-slate-200/80 shadow-2xs">
          <div className="flex flex-col gap-5">
            {settings && !optionsAvailable && (
              <Alert
                type="warning"
                showIcon
                className="rounded-xl text-sm"
                message="Không tải được danh sách model từ Google — bạn có thể nhập tay tên model."
                description={settings.options.error}
              />
            )}

            {/* 1. Text Models */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-base font-semibold text-slate-800">
                  1. Model sinh chữ (Nghĩa, IPA, Mẹo nhớ, Ví dụ)
                </span>
                <Popconfirm
                  title="Chạy thử sinh chữ với từ mẫu 'apple'?"
                  description="Tốn phí API nhỏ và ghi vào Lịch sử dùng AI."
                  okText="Thử ngay"
                  cancelText="Huỷ"
                  onConfirm={() => void handleTest("text")}
                >
                  <Button
                    size="small"
                    icon={<ExperimentOutlined />}
                    loading={testingKind === "text"}
                    disabled={!aiStatus?.configured}
                    className="rounded-lg text-sm"
                  >
                    Thử sinh chữ
                  </Button>
                </Popconfirm>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {renderModelInput("textModel", "Model chính", settings?.defaults?.text, textOptions)}
                {renderModelInput(
                  "textFallbackModel",
                  "Model dự phòng",
                  settings?.defaults?.textFallback,
                  textOptions,
                )}
              </div>
              {renderTestResult("text")}
            </div>

            <Divider className="my-1" />

            {/* 2. TTS Models & Voice */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-base font-semibold text-slate-800">
                  2. Model đọc phát âm (TTS) & Giọng Anh
                </span>
                <Popconfirm
                  title="Chạy thử phát âm từ 'apple'?"
                  description="Tốn phí API nhỏ và ghi vào Lịch sử dùng AI."
                  okText="Thử ngay"
                  cancelText="Huỷ"
                  onConfirm={() => void handleTest("tts")}
                >
                  <Button
                    size="small"
                    icon={<ExperimentOutlined />}
                    loading={testingKind === "tts"}
                    disabled={!aiStatus?.configured}
                    className="rounded-lg text-sm"
                  >
                    Thử phát âm
                  </Button>
                </Popconfirm>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {renderModelInput("ttsModel", "Model chính", settings?.defaults?.tts, ttsOptions)}
                {renderModelInput(
                  "ttsFallbackModel",
                  "Model dự phòng",
                  settings?.defaults?.ttsFallback,
                  ttsOptions,
                )}

                {/* Voice Picker */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      Giọng đọc (en-GB)
                      <Tooltip title={`Mặc định .env: ${settings?.defaults?.voice || "en-gb-tutor-4"}`}>
                        <InfoCircleOutlined className="text-slate-400 cursor-help" />
                      </Tooltip>
                    </span>
                    <Space size={6}>
                      {renderSourceTag(settings?.sources?.ttsVoice)}
                      {settings?.sources?.ttsVoice === "db" && (
                        <Popconfirm
                          title="Khôi phục giọng đọc về mặc định (.env)?"
                          okText="Khôi phục"
                          cancelText="Huỷ"
                          onConfirm={() => void handleResetField("ttsVoice")}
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

                  <Select
                    showSearch
                    allowClear
                    value={values.ttsVoice || undefined}
                    onChange={(v) => setValues((prev) => ({ ...prev, ttsVoice: v ?? null }))}
                    placeholder="Chọn giọng Anh..."
                    options={voiceOptions}
                    filterOption={(input, option) =>
                      String((option as any)?.label ?? "")
                        .toLowerCase()
                        .includes(input.toLowerCase()) ||
                      String((option as any)?.value ?? "")
                        .toLowerCase()
                        .includes(input.toLowerCase())
                    }
                    className="w-full text-sm"
                  />
                </div>
              </div>
              {renderTestResult("tts")}
            </div>

            <Divider className="my-1" />

            {/* 3. Image Models */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-base font-semibold text-slate-800">
                  3. Model tạo ảnh minh hoạ
                </span>
                <Popconfirm
                  title="Chạy thử tạo ảnh từ 'apple'?"
                  description="Tốn phí API nhỏ và ghi vào Lịch sử dùng AI (cần bật billing cho API key)."
                  okText="Thử ngay"
                  cancelText="Huỷ"
                  onConfirm={() => void handleTest("image")}
                >
                  <Button
                    size="small"
                    icon={<ExperimentOutlined />}
                    loading={testingKind === "image"}
                    disabled={!aiStatus?.configured}
                    className="rounded-lg text-sm"
                  >
                    Thử tạo ảnh
                  </Button>
                </Popconfirm>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {renderModelInput(
                  "imageModel",
                  "Model chính",
                  settings?.defaults?.image,
                  imageOptions,
                )}
                {renderModelInput(
                  "imageFallbackModel",
                  "Model dự phòng",
                  settings?.defaults?.imageFallback,
                  imageOptions,
                )}
              </div>
              {renderTestResult("image")}
            </div>

            {/* Footer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <span className="text-sm text-slate-500">
                Đổi model có hiệu lực ngay ở lượt tạo tiếp theo.
              </span>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={saving}
                disabled={!isDirty}
                onClick={handleSave}
                className="rounded-xl text-sm font-medium px-5"
                style={isDirty ? { background: "#4f46e5", borderColor: "#4f46e5" } : undefined}
              >
                Lưu cài đặt AI
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </Spin>
  );
}
