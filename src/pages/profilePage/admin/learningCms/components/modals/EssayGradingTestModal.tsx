import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Collapse,
  Divider,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  message,
} from "antd";
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ExperimentOutlined,
  RobotOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { essayService } from "../../../../../../services/essayService";
import { getErrorMessage } from "../../../../../../services/apiClient";
import {
  EssayCriterion,
  EssayGradingModelsConfig,
  TestEssayGradingRequest,
  TestEssayGradingResponse,
} from "../../../../../../types/essay";

interface EssayGradingTestModalProps {
  open: boolean;
  onClose: () => void;
  modelsConfig?: EssayGradingModelsConfig;
  initialModel?: string | null;
  currentInstructions?: string;
  maxPointsLimit?: number;
  pointStep?: number;
  onSelectModel?: (modelName: string) => void;
}

interface TestRunRecord {
  id: string;
  ranAt: string;
  response: TestEssayGradingResponse;
}

const formatDuration = (ms?: number | null) => {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)}s`;
};

export function EssayGradingTestModal({
  open,
  onClose,
  modelsConfig,
  initialModel,
  currentInstructions,
  maxPointsLimit = 100,
  pointStep = 0.25,
  onSelectModel,
}: EssayGradingTestModalProps) {
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [useFormInstructions, setUseFormInstructions] = useState(true);
  const [customSample, setCustomSample] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [rubric, setRubric] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [maxPoints, setMaxPoints] = useState<number>(10);

  const [testing, setTesting] = useState(false);
  const [latestResult, setLatestResult] = useState<TestEssayGradingResponse | null>(null);
  const [history, setHistory] = useState<TestRunRecord[]>([]);

  useEffect(() => {
    if (open) {
      const defaultModel =
        initialModel ||
        modelsConfig?.values?.model ||
        modelsConfig?.defaults?.model ||
        "";
      setSelectedModel(defaultModel);
      setUseFormInstructions(Boolean(currentInstructions?.trim()));
    }
  }, [open, initialModel, modelsConfig, currentInstructions]);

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

  const handleRunTest = async () => {
    const payload: TestEssayGradingRequest = {};
    const trimmedModel = selectedModel.trim();
    if (trimmedModel) {
      payload.model = trimmedModel;
    }
    if (useFormInstructions && currentInstructions?.trim()) {
      payload.instructions = currentInstructions.trim();
    }
    if (customSample) {
      if (prompt.trim()) payload.prompt = prompt.trim();
      if (rubric.trim()) payload.rubric = rubric.trim();
      if (answerText.trim()) payload.answerText = answerText.trim();
      if (maxPoints && maxPoints >= 0.25) payload.maxPoints = maxPoints;
    }

    setTesting(true);
    try {
      const res = await essayService.admin.testGrading(payload);
      setLatestResult(res);
      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ranAt: new Date().toLocaleTimeString("vi-VN"),
          response: res,
        },
        ...prev.slice(0, 4),
      ]);
      if (res.ok) {
        message.success(`Chấm thử thành công (${formatDuration(res.durationMs)})`);
      } else {
        message.warning(res.failureMessage || "Model không thể chấm thử bài này");
      }
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể chạy chấm thử AI"));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={780}
      footer={[
        <Button key="close" onClick={onClose} className="rounded-xl text-sm">
          Đóng
        </Button>,
      ]}
      title={
        <span className="flex items-center gap-2 text-base font-semibold text-slate-800">
          <ExperimentOutlined className="text-indigo-600" />
          Chấm thử AI
        </span>
      }
      destroyOnClose={false}
    >
      <div className="space-y-4 pt-1 text-sm text-slate-700">
        <p className="m-0 text-sm text-slate-500">
          Chấm thử bài gõ chữ trên cấu hình hiện tại (chưa lưu, tốn phí API nhỏ).
        </p>

        {/* Controls */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-slate-700 mb-1.5">Model chấm thử</div>
              {optionsAvailable ? (
                <Select
                  showSearch
                  allowClear
                  value={selectedModel || undefined}
                  onChange={(v) => setSelectedModel(v ?? "")}
                  placeholder="Để trống = dùng model hiện tại"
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
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  placeholder="VD: gemini-2.5-flash"
                  className="rounded-lg text-sm"
                />
              )}
            </div>

            <Popconfirm
              title="Chạy chấm thử với Gemini?"
              description="Lượt chấm thử tốn phí API nhỏ và được ghi vào Lịch sử dùng AI."
              okText="Chấm thử"
              cancelText="Huỷ"
              onConfirm={handleRunTest}
            >
              <Button
                type="primary"
                icon={<ThunderboltOutlined />}
                loading={testing}
                className="w-full sm:w-auto rounded-xl text-sm font-medium shrink-0"
                style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
              >
                Chạy chấm thử
              </Button>
            </Popconfirm>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
            <Space size="small">
              <Switch
                size="small"
                checked={useFormInstructions}
                onChange={setUseFormInstructions}
                disabled={!currentInstructions?.trim()}
              />
              <span className="text-sm text-slate-700">Dùng hướng dẫn đang soạn</span>
            </Space>

            <Space size="small">
              <Switch size="small" checked={customSample} onChange={setCustomSample} />
              <span className="text-sm text-slate-700">Tuỳ chỉnh bài mẫu</span>
            </Space>
          </div>

          {customSample && (
            <div className="space-y-3 pt-3 border-t border-slate-200/80">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-9">
                  <div className="text-sm font-medium text-slate-700 mb-1">Đề bài</div>
                  <Input.TextArea
                    rows={2}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Bỏ trống cả đề bài và bài làm để dùng bài mẫu mặc định..."
                    className="rounded-lg text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <div className="text-sm font-medium text-slate-700 mb-1">Điểm tối đa</div>
                  <InputNumber
                    min={0.25}
                    max={maxPointsLimit}
                    step={pointStep}
                    value={maxPoints}
                    onChange={(v) => setMaxPoints(typeof v === "number" ? v : 10)}
                    className="w-full rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-slate-700 mb-1">
                  Tiêu chí chấm (tuỳ chọn)
                </div>
                <Input.TextArea
                  rows={2}
                  value={rubric}
                  onChange={(e) => setRubric(e.target.value)}
                  placeholder="VD: Ngữ pháp 4đ, Từ vựng 3đ, Nội dung 3đ..."
                  className="rounded-lg text-sm"
                />
              </div>

              <div>
                <div className="text-sm font-medium text-slate-700 mb-1">Bài làm mẫu</div>
                <Input.TextArea
                  rows={3}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Nhập nội dung bài làm mẫu..."
                  className="rounded-lg text-sm"
                />
              </div>
            </div>
          )}
        </div>

        {/* Latest Test Result */}
        {latestResult && (
          <Card
            size="small"
            className={`rounded-xl ${
              latestResult.ok
                ? "border-emerald-200 bg-emerald-50/30"
                : "border-red-200 bg-red-50/30"
            }`}
            title={
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Space size="small" wrap>
                  {latestResult.ok ? (
                    <CheckCircleOutlined className="text-emerald-600" />
                  ) : (
                    <CloseCircleOutlined className="text-red-500" />
                  )}
                  <span className="text-base font-semibold text-slate-800">Kết quả</span>
                  <Tag className="m-0 rounded-md text-sm">{latestResult.model}</Tag>
                  <Tag icon={<ClockCircleOutlined />} className="m-0 rounded-md text-sm">
                    {formatDuration(latestResult.durationMs)}
                  </Tag>
                </Space>

                {latestResult.ok &&
                  onSelectModel &&
                  latestResult.model &&
                  latestResult.model !== initialModel && (
                    <Button
                      size="small"
                      type="primary"
                      ghost
                      icon={<RobotOutlined />}
                      className="rounded-lg text-sm font-medium"
                      onClick={() => {
                        onSelectModel(latestResult.model);
                        message.success(
                          `Đã chọn "${latestResult.model}" vào ô Model chính (bấm Lưu cài đặt để áp dụng).`,
                        );
                      }}
                    >
                      Chọn model này
                    </Button>
                  )}
              </div>
            }
          >
            {latestResult.ok && latestResult.result ? (
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="px-3.5 py-2 rounded-xl bg-white border border-emerald-200 flex items-center gap-2">
                    <span className="text-sm text-slate-500">Điểm:</span>
                    <span className="text-base font-semibold text-emerald-700">
                      {latestResult.result.points} / {latestResult.result.maxPoints}
                    </span>
                  </div>

                  {latestResult.result.confidence && (
                    <Tag
                      color={latestResult.result.confidence === "high" ? "success" : "warning"}
                      className="m-0 rounded-full px-3 py-1 text-sm"
                    >
                      Độ tự tin:{" "}
                      {latestResult.result.confidence === "high" ? "Cao" : "Thấp — nên xem lại"}
                    </Tag>
                  )}
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200/80 whitespace-pre-wrap text-sm text-slate-700">
                  {latestResult.result.comment || "—"}
                </div>

                {latestResult.result.criteria && latestResult.result.criteria.length > 0 && (
                  <Table<EssayCriterion>
                    size="small"
                    pagination={false}
                    rowKey={(row, idx) => `${row.name}-${idx}`}
                    dataSource={latestResult.result.criteria}
                    columns={[
                      {
                        title: "Tiêu chí",
                        dataIndex: "name",
                        key: "name",
                        width: 170,
                        render: (v) => <span className="text-sm font-medium text-slate-800">{v}</span>,
                      },
                      {
                        title: "Điểm",
                        key: "points",
                        width: 100,
                        render: (_, r) => (
                          <Tag color="blue" className="m-0 text-sm">
                            {r.points} / {r.maxPoints}
                          </Tag>
                        ),
                      },
                      {
                        title: "Nhận xét",
                        dataIndex: "comment",
                        key: "comment",
                        render: (v) => <span className="text-sm text-slate-600">{v || "—"}</span>,
                      },
                    ]}
                  />
                )}

                {latestResult.sample && (
                  <Collapse
                    size="small"
                    ghost
                    items={[
                      {
                        key: "sample",
                        label: <span className="text-sm text-slate-500">Xem bài mẫu đã dùng</span>,
                        children: (
                          <div className="space-y-2 text-sm bg-white p-3 rounded-xl border border-slate-200/80">
                            <div>
                              <span className="font-medium text-slate-800">Đề bài: </span>
                              <span className="whitespace-pre-wrap">{latestResult.sample.prompt}</span>
                            </div>
                            {latestResult.sample.rubric && (
                              <div>
                                <span className="font-medium text-slate-800">Tiêu chí: </span>
                                <span className="whitespace-pre-wrap">
                                  {latestResult.sample.rubric}
                                </span>
                              </div>
                            )}
                            <div>
                              <span className="font-medium text-slate-800">Bài làm: </span>
                              <div className="mt-1 whitespace-pre-wrap bg-slate-50 p-2.5 rounded-lg">
                                {latestResult.sample.answerText}
                              </div>
                            </div>
                          </div>
                        ),
                      },
                    ]}
                  />
                )}
              </div>
            ) : (
              <Alert
                type="error"
                showIcon
                className="rounded-xl text-sm"
                message={latestResult.failureMessage || "Model trả về lỗi khi chấm thử"}
                description={
                  <div className="space-y-1 text-sm">
                    {latestResult.failureReason && (
                      <div>Mã lỗi: {latestResult.failureReason}</div>
                    )}
                    {latestResult.error && (
                      <div className="break-words text-red-700">{latestResult.error}</div>
                    )}
                  </div>
                }
              />
            )}
          </Card>
        )}

        {/* Session Comparison History */}
        {history.length > 1 && (
          <>
            <Divider className="my-1" />
            <div className="space-y-2">
              <div className="text-base font-semibold text-slate-800">
                So sánh các lần chấm thử ({history.length})
              </div>
              <Table<TestRunRecord>
                size="small"
                pagination={false}
                rowKey="id"
                dataSource={history}
                scroll={{ x: 600 }}
                onRow={(record) => ({
                  onClick: () => setLatestResult(record.response),
                  className: "cursor-pointer",
                })}
                columns={[
                  {
                    title: "Lúc",
                    dataIndex: "ranAt",
                    key: "ranAt",
                    width: 90,
                    render: (v) => <span className="text-sm text-slate-500">{v}</span>,
                  },
                  {
                    title: "Model",
                    key: "model",
                    render: (_, r) => (
                      <span className="text-sm font-medium text-slate-800">{r.response.model}</span>
                    ),
                  },
                  {
                    title: "Kết quả",
                    key: "status",
                    width: 140,
                    render: (_, r) =>
                      r.response.ok && r.response.result ? (
                        <Tag color="success" className="m-0 text-sm">
                          {r.response.result.points} / {r.response.result.maxPoints}
                        </Tag>
                      ) : (
                        <Tag color="error" className="m-0 text-sm">
                          {r.response.failureReason || "Lỗi"}
                        </Tag>
                      ),
                  },
                  {
                    title: "Thời gian",
                    key: "durationMs",
                    width: 100,
                    render: (_, r) => (
                      <span className="text-sm text-slate-600">
                        {formatDuration(r.response.durationMs)}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
