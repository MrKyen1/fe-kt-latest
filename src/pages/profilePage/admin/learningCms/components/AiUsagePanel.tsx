import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  DatePicker,
  Input,
  Segmented,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  message,
} from "antd";
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  HistoryOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { essayService } from "../../../../../services/essayService";
import { getErrorMessage } from "../../../../../services/apiClient";
import {
  AiUsageFeature,
  AiUsageItem,
  AiUsageQuery,
  AiUsageScope,
  AiUsageStatus,
  AiUsageSummaryGroup,
  AiUsageSummaryGroupBy,
  AiUsageSummaryQuery,
  AiUsageSummaryResponse,
} from "../../../../../types/essay";

const { RangePicker } = DatePicker;

const FEATURE_META: Record<string, { label: string; color: string }> = {
  essay_grading: { label: "Chấm tự luận", color: "geekblue" },
  essay_settings_test: { label: "Chấm thử tự luận", color: "purple" },
  vocab_text: { label: "Từ vựng (Text)", color: "cyan" },
  vocab_tts: { label: "Từ vựng (TTS)", color: "teal" },
  vocab_image: { label: "Từ vựng (Ảnh)", color: "magenta" },
  vocab_settings_test: { label: "Thử từ vựng", color: "gold" },
};

const FEATURE_OPTIONS_BY_SCOPE: Record<
  AiUsageScope,
  Array<{ value: AiUsageFeature; label: string }>
> = {
  essay: [
    { value: "essay_grading", label: "Chấm tự luận" },
    { value: "essay_settings_test", label: "Chấm thử tự luận" },
  ],
  vocabulary: [
    { value: "vocab_text", label: "Từ vựng (Text)" },
    { value: "vocab_tts", label: "Từ vựng (TTS)" },
    { value: "vocab_image", label: "Từ vựng (Ảnh)" },
    { value: "vocab_settings_test", label: "Thử từ vựng" },
  ],
};

const GROUP_BY_OPTIONS: Array<{ value: AiUsageSummaryGroupBy; label: string }> = [
  { value: "day", label: "Ngày" },
  { value: "model", label: "Model" },
  { value: "feature", label: "Tính năng" },
  { value: "user", label: "Người dùng" },
];

const formatNumber = (n?: number | null) =>
  n == null ? "—" : n.toLocaleString("vi-VN");

const formatDuration = (ms?: number | null) => {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)}s`;
};

const renderFeatureTag = (feature: string) => {
  const meta = FEATURE_META[feature];
  return (
    <Tag color={meta?.color || "default"} className="m-0 rounded-full border-none text-sm">
      {meta?.label || feature}
    </Tag>
  );
};

interface AiUsagePanelProps {
  scope?: AiUsageScope;
}

export function AiUsagePanel({ scope = "essay" }: AiUsagePanelProps) {
  const [feature, setFeature] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<AiUsageStatus | undefined>(undefined);
  const [modelInput, setModelInput] = useState("");
  const [modelFilter, setModelFilter] = useState<string | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);

  const [groupBy, setGroupBy] = useState<AiUsageSummaryGroupBy>("day");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [summaryLoading, setSummaryLoading] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [summary, setSummary] = useState<AiUsageSummaryResponse | null>(null);
  const [items, setItems] = useState<AiUsageItem[]>([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    setFeature(undefined);
    setPage(1);
  }, [scope]);

  const featureOptions = FEATURE_OPTIONS_BY_SCOPE[scope];

  const buildBaseFilter = useCallback((): Omit<AiUsageSummaryQuery, "groupBy"> => {
    const params: Omit<AiUsageSummaryQuery, "groupBy"> = {};
    if (feature) params.feature = feature;
    if (status) params.status = status;
    if (modelFilter) params.model = modelFilter;
    if (dateRange?.[0]) params.from = dateRange[0].startOf("day").toISOString();
    if (dateRange?.[1]) params.to = dateRange[1].endOf("day").toISOString();
    return params;
  }, [feature, status, modelFilter, dateRange]);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const data = await essayService.admin.getAiUsageSummary(scope, {
        ...buildBaseFilter(),
        groupBy,
      });
      setSummary(data);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải thống kê sử dụng AI"));
    } finally {
      setSummaryLoading(false);
    }
  }, [scope, buildBaseFilter, groupBy]);

  const loadList = useCallback(async () => {
    setListLoading(true);
    try {
      const query: AiUsageQuery = {
        ...buildBaseFilter(),
        page,
        limit,
        sortOrder: "desc",
      };
      const res = await essayService.admin.listAiUsage(scope, query);
      setItems(res.data ?? []);
      setTotal(res.meta?.total ?? res.data?.length ?? 0);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải lịch sử gọi AI"));
    } finally {
      setListLoading(false);
    }
  }, [scope, buildBaseFilter, page, limit]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const handleRefresh = () => {
    void loadSummary();
    void loadList();
  };

  const handleApplyModelSearch = () => {
    const trimmed = modelInput.trim();
    setPage(1);
    setModelFilter(trimmed || undefined);
  };

  const totals = summary?.totals;
  const errorRate =
    totals && totals.calls > 0
      ? ((totals.errors / totals.calls) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-4 text-sm text-slate-700">
      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 flex flex-wrap lg:flex-nowrap items-center gap-2">
        <Select
          allowClear
          placeholder="Tính năng"
          value={feature}
          onChange={(v) => {
            setPage(1);
            setFeature(v);
          }}
          options={featureOptions}
          className="w-full sm:w-40 shrink-0 text-sm"
        />

        <Select
          allowClear
          placeholder="Trạng thái"
          value={status}
          onChange={(v) => {
            setPage(1);
            setStatus(v);
          }}
          options={[
            { value: "success", label: "Thành công" },
            { value: "error", label: "Lỗi" },
          ]}
          className="w-full sm:w-32 shrink-0 text-sm"
        />

        <div className="w-full sm:flex-1 sm:min-w-[140px]">
          <Input
            allowClear
            placeholder="Tên model..."
            value={modelInput}
            onChange={(e) => {
              setModelInput(e.target.value);
              if (!e.target.value) {
                setPage(1);
                setModelFilter(undefined);
              }
            }}
            onPressEnter={handleApplyModelSearch}
            suffix={
              <SearchOutlined
                className="text-slate-400 cursor-pointer hover:text-indigo-600"
                onClick={handleApplyModelSearch}
              />
            }
            className="w-full rounded-lg text-sm"
          />
        </div>

        <RangePicker
          value={dateRange}
          onChange={(vals) => {
            setPage(1);
            setDateRange(vals as [Dayjs | null, Dayjs | null] | null);
          }}
          format="DD/MM/YYYY"
          placeholder={["Từ ngày", "Đến ngày"]}
          className="w-full sm:w-56 shrink-0 rounded-lg text-sm"
        />

        <Button
          icon={<ReloadOutlined />}
          onClick={handleRefresh}
          loading={summaryLoading || listLoading}
          className="w-full sm:w-auto rounded-xl text-sm shrink-0"
        >
          Làm mới
        </Button>
      </div>

      {/* Summary KPI + Breakdown */}
      <Spin spinning={summaryLoading}>
        <Card
          className="rounded-2xl border-slate-200/80 shadow-2xs"
          title={
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-base font-semibold text-slate-800">Tổng quan sử dụng AI</span>
              <Segmented
                value={groupBy}
                onChange={(v) => setGroupBy(v as AiUsageSummaryGroupBy)}
                options={GROUP_BY_OPTIONS}
              />
            </div>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-sm text-slate-500">Tổng lượt gọi</div>
                <div className="text-base font-semibold text-slate-800 mt-1">
                  {formatNumber(totals?.calls ?? 0)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-red-50/50 border border-red-200/60">
                <div className="text-sm text-slate-500">Số lượt lỗi</div>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-base font-semibold text-red-600">
                    {formatNumber(totals?.errors ?? 0)}
                  </span>
                  <span className="text-sm text-slate-500">({errorRate}%)</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-200/60">
                <div className="text-sm text-slate-500">Input / Output</div>
                <div className="text-base font-semibold text-indigo-700 mt-1">
                  {formatNumber(totals?.promptTokens ?? 0)} / {formatNumber(totals?.outputTokens ?? 0)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/60">
                <div className="text-sm text-slate-500">Tổng tokens</div>
                <div className="text-base font-semibold text-emerald-700 mt-1">
                  {formatNumber(totals?.totalTokens ?? 0)}
                </div>
              </div>
            </div>

            <Table<AiUsageSummaryGroup>
              size="small"
              pagination={false}
              rowKey={(row, idx) => `${row.key ?? "null"}-${idx}`}
              dataSource={summary?.groups ?? []}
              locale={{ emptyText: "Chưa có dữ liệu thống kê" }}
              scroll={{ x: 560 }}
              columns={[
                {
                  title:
                    groupBy === "day"
                      ? "Ngày"
                      : groupBy === "model"
                        ? "Model"
                        : groupBy === "feature"
                          ? "Tính năng"
                          : "Người dùng",
                  key: "key",
                  render: (_, r) => {
                    if (groupBy === "feature" && r.key) {
                      return renderFeatureTag(r.key);
                    }
                    if (groupBy === "user") {
                      return (
                        <span className="text-sm text-slate-800">
                          {r.label || (r.key ? r.key : "Hệ thống tự động")}
                        </span>
                      );
                    }
                    return <span className="text-sm text-slate-800">{r.key || "—"}</span>;
                  },
                },
                {
                  title: "Lượt gọi",
                  dataIndex: "calls",
                  key: "calls",
                  align: "right",
                  width: 100,
                  render: (v) => <span className="text-sm font-medium">{formatNumber(v)}</span>,
                },
                {
                  title: "Lỗi",
                  dataIndex: "errors",
                  key: "errors",
                  align: "right",
                  width: 80,
                  render: (v) => (
                    <span className={`text-sm ${v > 0 ? "text-red-600 font-medium" : "text-slate-400"}`}>
                      {formatNumber(v)}
                    </span>
                  ),
                },
                {
                  title: "Input",
                  dataIndex: "promptTokens",
                  key: "promptTokens",
                  align: "right",
                  width: 110,
                  render: (v) => <span className="text-sm">{formatNumber(v)}</span>,
                },
                {
                  title: "Output",
                  dataIndex: "outputTokens",
                  key: "outputTokens",
                  align: "right",
                  width: 110,
                  render: (v) => <span className="text-sm">{formatNumber(v)}</span>,
                },
                {
                  title: "Tổng tokens",
                  dataIndex: "totalTokens",
                  key: "totalTokens",
                  align: "right",
                  width: 120,
                  render: (v) => (
                    <span className="text-sm font-medium text-slate-800">{formatNumber(v)}</span>
                  ),
                },
              ]}
            />
          </div>
        </Card>
      </Spin>

      {/* Detailed Usage Logs */}
      <Card
        className="rounded-2xl border-slate-200/80 shadow-2xs"
        title={
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="flex items-center gap-2 text-base font-semibold text-slate-800">
              <HistoryOutlined className="text-indigo-600" />
              Nhật ký gọi AI
            </span>
            <span className="text-sm font-normal text-slate-500">
              {formatNumber(total)} bản ghi
            </span>
          </div>
        }
      >
        <Table<AiUsageItem>
          size="small"
          loading={listLoading}
          rowKey="id"
          dataSource={items}
          scroll={{ x: 760 }}
          locale={{ emptyText: "Chưa có lượt gọi AI nào khớp bộ lọc" }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            onChange: (nextPage, nextSize) => {
              setPage(nextPage);
              setLimit(nextSize);
            },
          }}
          columns={[
            {
              title: "Thời gian",
              dataIndex: "createdAt",
              key: "createdAt",
              width: 135,
              render: (v) => (
                <span className="text-sm text-slate-600">
                  {v ? dayjs(v).format("HH:mm DD/MM/YY") : "—"}
                </span>
              ),
            },
            {
              title: "Tính năng",
              dataIndex: "feature",
              key: "feature",
              width: scope === "vocabulary" ? 165 : 145,
              render: (v, r) => (
                <div className="space-y-0.5">
                  {renderFeatureTag(v)}
                  {scope === "vocabulary" &&
                    (r.topic?.title || (r.terms && r.terms.length > 0)) && (
                      <Tooltip
                        title={[
                          r.topic?.title ? `Khóa: ${r.topic.title}` : "",
                          r.terms?.length ? `Từ: ${r.terms.join(", ")}` : "",
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      >
                        <div className="text-sm text-slate-500 truncate max-w-[150px] cursor-help">
                          {r.terms?.length ? r.terms.slice(0, 2).join(", ") : r.topic?.title}
                        </div>
                      </Tooltip>
                    )}
                </div>
              ),
            },
            {
              title: "Model",
              key: "model",
              ellipsis: true,
              render: (_, r) => (
                <Space size={4} wrap>
                  <span className="text-sm text-slate-800">{r.model}</span>
                  {r.isFallback && (
                    <Tag color="orange" className="m-0 rounded-md text-sm">
                      Dự phòng
                    </Tag>
                  )}
                </Space>
              ),
            },
            {
              title: "Trạng thái",
              key: "status",
              width: 135,
              render: (_, r) =>
                r.status === "success" ? (
                  <Tag
                    color="success"
                    icon={<CheckCircleOutlined />}
                    className="m-0 rounded-full border-none text-sm"
                  >
                    Thành công
                  </Tag>
                ) : (
                  <Tooltip
                    title={
                      <div className="text-sm space-y-1">
                        {r.failureReason && <div>Mã lỗi: {r.failureReason}</div>}
                        {r.error && <div className="break-words">{r.error}</div>}
                      </div>
                    }
                  >
                    <Tag
                      color="error"
                      icon={<CloseCircleOutlined />}
                      className="m-0 rounded-full border-none text-sm cursor-help"
                    >
                      {r.failureReason || "Lỗi"}
                    </Tag>
                  </Tooltip>
                ),
            },
            {
              title: "Tokens",
              key: "tokens",
              width: 105,
              align: "right",
              render: (_, r) =>
                r.totalTokens == null ? (
                  <span className="text-sm text-slate-400">—</span>
                ) : (
                  <Tooltip
                    title={`Input: ${formatNumber(r.promptTokens)} • Output: ${formatNumber(r.outputTokens)}`}
                  >
                    <span className="text-sm text-slate-800 cursor-help">
                      {formatNumber(r.totalTokens)}
                    </span>
                  </Tooltip>
                ),
            },
            {
              title: "Thời lượng",
              dataIndex: "durationMs",
              key: "durationMs",
              width: 90,
              align: "right",
              render: (v) => <span className="text-sm text-slate-600">{formatDuration(v)}</span>,
            },
            {
              title: "Người dùng",
              key: "requestedBy",
              width: 130,
              ellipsis: true,
              render: (_, r) =>
                r.requestedBy ? (
                  <span className="text-sm text-slate-800">
                    {r.requestedBy.fullName || r.requestedBy.code || r.requestedBy.email || r.requestedBy.id}
                  </span>
                ) : (
                  <span className="text-sm text-slate-400">Hệ thống</span>
                ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
