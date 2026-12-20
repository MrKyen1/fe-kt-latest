import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Image,
  Input,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CheckOutlined,
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  ImportOutlined,
  ReloadOutlined,
  RobotOutlined,
  SearchOutlined,
  SendOutlined,
  SoundOutlined,
  StopOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { vocabularyService } from "../../../../../services/vocabularyService";
import { getErrorMessage, resolveMediaUrl } from "../../../../../services/apiClient";
import { ApiError } from "../../../../../types/api";
import {
  AdminVocabularyTopicDetail,
  AdminVocabularyWord,
  AdminVocabularyWordFilter,
  VOCABULARY_FIELD_LABELS,
  VocabularyFieldKey,
  getPartOfSpeechLabel,
} from "../../../../../types/vocabulary";
import { VocabularyImportModal } from "./modals/VocabularyImportModal";
import { VocabularyGenerateAiModal } from "./modals/VocabularyGenerateAiModal";
import { VocabularyEntryEditModal } from "./modals/VocabularyEntryEditModal";

interface VocabularyTopicDetailViewProps {
  topicId: string;
  onBack: () => void;
}

const FILTER_OPTIONS: Array<{ value: AdminVocabularyWordFilter; label: string }> = [
  { value: "incomplete", label: "Thiếu thông tin" },
  { value: "unreviewed", label: "Chưa duyệt" },
  { value: "generating", label: "Đang tạo AI" },
  { value: "failed", label: "AI lỗi" },
  { value: "complete", label: "Đủ thông tin" },
];

export function VocabularyTopicDetailView({
  topicId,
  onBack,
}: VocabularyTopicDetailViewProps) {
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<AdminVocabularyTopicDetail | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);

  const [filter, setFilter] = useState<AdminVocabularyWordFilter | undefined>();
  const [missing, setMissing] = useState<VocabularyFieldKey | undefined>();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [actionLoading, setActionLoading] = useState(false);

  // Modals
  const [importOpen, setImportOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<AdminVocabularyWord | null>(null);

  const loadDetail = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await vocabularyService.admin.getTopicDetail(topicId, {
          page,
          limit,
          filter,
          missing,
          search: search || undefined,
        });
        setDetail(res.data);
        setTotal(res.meta?.total ?? res.data.words.length);
      } catch (err) {
        if (!silent) {
          message.error(getErrorMessage(err, "Không thể tải chi tiết khóa từ vựng"));
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [topicId, page, limit, filter, missing, search],
  );

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  // Auto-poll every 5s when AI is generating
  const generatingCount = detail?.counts?.generating ?? 0;
  useEffect(() => {
    if (generatingCount <= 0) return;
    const timer = window.setInterval(() => {
      void loadDetail(true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [generatingCount, loadDetail]);

  // Progress of the current run: the most words seen waiting since it began.
  const [runTotal, setRunTotal] = useState(0);
  useEffect(() => {
    setRunTotal((prev) => (generatingCount > 0 ? Math.max(prev, generatingCount) : 0));
  }, [generatingCount]);
  const runDone = Math.max(0, runTotal - generatingCount);

  const playAudio = (url?: string | null) => {
    if (!url) return;
    const audio = new Audio(resolveMediaUrl(url));
    void audio.play().catch(() => message.warning("Không phát được âm thanh"));
  };

  const handleCancelAi = async () => {
    setActionLoading(true);
    try {
      const res = await vocabularyService.admin.cancelGeneration(topicId);
      message.success(`Đã dừng tạo AI cho ${res.cancelled} từ.`);
      await loadDetail(true);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể dừng tạo AI"));
    } finally {
      setActionLoading(false);
    }
  };

  const handlePublish = async () => {
    setActionLoading(true);
    try {
      await vocabularyService.admin.publishTopic(topicId);
      message.success("Đã xuất bản khóa từ vựng!");
      await loadDetail();
    } catch (err) {
      if (err instanceof ApiError && err.errorCode === "VOCABULARY_TOPIC_NOT_READY") {
        const d = (err.details as any) ?? {};
        Modal.warning({
          title: "Chưa thể xuất bản khóa",
          content: (
            <div className="space-y-2 text-sm pt-2">
              <p className="m-0">{err.message}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {d.incompleteCount > 0 && (
                  <Button
                    size="small"
                    onClick={() => {
                      setPage(1);
                      setFilter("incomplete");
                      Modal.destroyAll();
                    }}
                  >
                    Lọc {d.incompleteCount} từ thiếu thông tin
                  </Button>
                )}
                {d.unreviewedCount > 0 && (
                  <Button
                    size="small"
                    onClick={() => {
                      setPage(1);
                      setFilter("unreviewed");
                      Modal.destroyAll();
                    }}
                  >
                    Lọc {d.unreviewedCount} từ chưa duyệt
                  </Button>
                )}
              </div>
            </div>
          ),
        });
      } else {
        message.error(getErrorMessage(err, "Không thể xuất bản khóa"));
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnpublish = async () => {
    setActionLoading(true);
    try {
      await vocabularyService.admin.unpublishTopic(topicId);
      message.success("Đã gỡ xuất bản khóa.");
      await loadDetail();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể gỡ xuất bản"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReviewSelected = async (ids: string[]) => {
    if (!ids.length) return;
    setActionLoading(true);
    try {
      const res = await vocabularyService.admin.reviewEntries({ entryIds: ids });
      message.success(
        `Đã duyệt ${res.reviewed} từ${res.skipped.length ? ` (bỏ qua ${res.skipped.length} từ)` : ""}.`,
      );
      setSelectedRowKeys([]);
      await loadDetail();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể duyệt từ"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReviewAll = async () => {
    setActionLoading(true);
    try {
      const res = await vocabularyService.admin.reviewEntries({ all: true, topicId });
      message.success(
        `Đã duyệt ${res.reviewed} từ${res.skipped.length ? ` (bỏ qua ${res.skipped.length} từ thiếu nội dung chữ hoặc đang chờ AI)` : ""}.`,
      );
      await loadDetail();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể duyệt tất cả"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemoveSelected = async () => {
    if (!selectedRowKeys.length) return;
    setActionLoading(true);
    try {
      await vocabularyService.admin.removeWords(topicId, selectedRowKeys);
      message.success(`Đã gỡ ${selectedRowKeys.length} từ khỏi khóa.`);
      setSelectedRowKeys([]);
      await loadDetail();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể gỡ từ khỏi khóa"));
    } finally {
      setActionLoading(false);
    }
  };

  const counts = detail?.counts;
  const missingCounts = detail?.missingCounts;

  const missingOptions = (Object.keys(VOCABULARY_FIELD_LABELS) as VocabularyFieldKey[]).map(
    (key) => ({
      value: key,
      label: `${VOCABULARY_FIELD_LABELS[key]}${missingCounts ? ` (${missingCounts[key] ?? 0})` : ""}`,
    }),
  );

  const selectedEntryIdsForAi =
    selectedRowKeys.length > 0
      ? selectedRowKeys
      : (detail?.words ?? []).map((w) => w.id);

  return (
    <Spin spinning={loading}>
      <div className="space-y-4">
        {/* Top Detail Header */}
        <Card className="rounded-2xl border-slate-200/80 shadow-2xs">
          <div className="space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <Button
                  icon={<ArrowLeftOutlined />}
                  onClick={onBack}
                  className="rounded-xl text-sm"
                >
                  Danh sách khóa
                </Button>
                <span className="text-base font-semibold text-slate-800">
                  {detail?.title || "Chi tiết khóa"}
                </span>
                {detail && (
                  <Tag
                    color={detail.status === "published" ? "success" : "warning"}
                    className="m-0 rounded-full border-none text-sm"
                  >
                    {detail.status === "published" ? "Đã xuất bản" : "Nháp"}
                  </Tag>
                )}
              </div>

              <Space size="small" wrap>
                <Button
                  icon={<ImportOutlined />}
                  onClick={() => setImportOpen(true)}
                  className="rounded-xl text-sm font-medium"
                >
                  Nhập từ
                </Button>

                <Button
                  icon={<RobotOutlined />}
                  disabled={(detail?.words?.length ?? 0) === 0}
                  onClick={() => setGenerateOpen(true)}
                  className="rounded-xl text-sm font-medium border-indigo-200 text-indigo-700"
                >
                  Tạo bằng AI {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
                </Button>

                {(counts?.unreviewed ?? 0) > 0 && (
                  <Popconfirm
                    title={`Duyệt tất cả ${counts?.unreviewed} từ đang chờ duyệt?`}
                    description="Chỉ các từ đã có đủ trường chữ (không đang chờ AI) sẽ được duyệt."
                    okText="Duyệt tất cả"
                    cancelText="Huỷ"
                    onConfirm={handleReviewAll}
                  >
                    <Button
                      icon={<CheckOutlined />}
                      loading={actionLoading}
                      className="rounded-xl text-sm font-medium"
                    >
                      Duyệt tất cả ({counts?.unreviewed})
                    </Button>
                  </Popconfirm>
                )}

                {detail?.status === "draft" ? (
                  <Button
                    type="primary"
                    icon={<SendOutlined />}
                    loading={actionLoading}
                    onClick={handlePublish}
                    className="rounded-xl text-sm font-medium"
                    style={{ background: "#059669", borderColor: "#059669" }}
                  >
                    Xuất bản
                  </Button>
                ) : detail?.status === "published" ? (
                  <Popconfirm
                    title="Gỡ xuất bản khóa này?"
                    description="Học sinh sẽ tạm không thấy khóa này (tiến độ đã học vẫn giữ nguyên)."
                    okText="Gỡ xuất bản"
                    cancelText="Huỷ"
                    onConfirm={handleUnpublish}
                  >
                    <Button
                      icon={<StopOutlined />}
                      loading={actionLoading}
                      className="rounded-xl text-sm"
                    >
                      Gỡ xuất bản
                    </Button>
                  </Popconfirm>
                ) : null}
              </Space>
            </div>

            {/* Summary Counts Pills */}
            {counts && (
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <Tag className="m-0 rounded-full border-none text-sm">
                  Tổng: {counts.total}
                </Tag>
                <Tag color="success" className="m-0 rounded-full border-none text-sm">
                  Sẵn sàng: {counts.ready}
                </Tag>
                <Tag
                  color={counts.incomplete > 0 ? "orange" : "default"}
                  className="m-0 rounded-full border-none text-sm cursor-pointer"
                  onClick={() => {
                    setPage(1);
                    setFilter(filter === "incomplete" ? undefined : "incomplete");
                  }}
                >
                  Thiếu thông tin: {counts.incomplete}
                </Tag>
                <Tag
                  color={counts.unreviewed > 0 ? "purple" : "default"}
                  className="m-0 rounded-full border-none text-sm cursor-pointer"
                  onClick={() => {
                    setPage(1);
                    setFilter(filter === "unreviewed" ? undefined : "unreviewed");
                  }}
                >
                  Chưa duyệt: {counts.unreviewed}
                </Tag>
                {counts.generating > 0 && (
                  <Tag
                    color="processing"
                    icon={<SyncOutlined spin />}
                    className="m-0 rounded-full border-none text-sm"
                  >
                    Đang tạo AI: {counts.generating}
                  </Tag>
                )}
                {counts.failed > 0 && (
                  <Tag
                    color="error"
                    className="m-0 rounded-full border-none text-sm cursor-pointer"
                    onClick={() => {
                      setPage(1);
                      setFilter(filter === "failed" ? undefined : "failed");
                    }}
                  >
                    AI lỗi: {counts.failed}
                  </Tag>
                )}
              </div>
            )}

            {generatingCount > 0 && (
              <Alert
                type="info"
                showIcon
                icon={<SyncOutlined spin />}
                className="rounded-xl text-sm"
                message={
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 pr-3">
                    <span>
                      Đang tạo nội dung AI: xong <b>{runDone}/{runTotal}</b> từ
                    </span>
                    <Progress
                      percent={runTotal ? Math.round((runDone / runTotal) * 100) : 0}
                      size="small"
                      status="active"
                      aria-label="Tiến độ tạo nội dung AI"
                      className="min-w-[120px] flex-1"
                      // antd gives line progress a bottom margin; inline beats its CSS.
                      style={{ margin: 0 }}
                    />
                    <span className="text-xs text-slate-500">Tự cập nhật mỗi 5 giây</span>
                  </div>
                }
                action={
                  <Popconfirm
                    title="Dừng tạo AI cho khóa này?"
                    description="Các từ còn trong hàng chờ sẽ không được tạo nữa; nội dung đã tạo vẫn giữ."
                    okText="Dừng"
                    cancelText="Không"
                    okButtonProps={{ danger: true }}
                    overlayStyle={{ maxWidth: 320 }}
                    onConfirm={handleCancelAi}
                  >
                    <Button
                      size="small"
                      danger
                      icon={<StopOutlined />}
                      loading={actionLoading}
                      className="rounded-lg text-sm"
                    >
                      Dừng tạo AI
                    </Button>
                  </Popconfirm>
                }
              />
            )}
          </div>
        </Card>

        {/* Filter Bar */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 flex flex-wrap lg:flex-nowrap items-center gap-2.5">
          <div className="w-full sm:flex-1 sm:min-w-[180px]">
            <Input
              allowClear
              placeholder="Tìm theo từ hoặc nghĩa..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (!e.target.value) {
                  setPage(1);
                  setSearch("");
                }
              }}
              onPressEnter={() => {
                setPage(1);
                setSearch(searchInput.trim());
              }}
              suffix={
                <SearchOutlined
                  className="text-slate-400 cursor-pointer hover:text-indigo-600"
                  onClick={() => {
                    setPage(1);
                    setSearch(searchInput.trim());
                  }}
                />
              }
              className="w-full rounded-lg text-sm"
            />
          </div>

          <Select
            allowClear
            placeholder="Trạng thái từ"
            value={filter}
            onChange={(v) => {
              setPage(1);
              setFilter(v);
            }}
            options={FILTER_OPTIONS}
            className="w-full sm:w-44 shrink-0 text-sm"
          />

          <Select
            allowClear
            placeholder="Lọc trường còn thiếu"
            value={missing}
            onChange={(v) => {
              setPage(1);
              setMissing(v);
            }}
            options={missingOptions}
            className="w-full sm:w-52 shrink-0 text-sm"
          />

          <Button
            icon={<ReloadOutlined />}
            onClick={() => void loadDetail()}
            className="rounded-xl text-sm shrink-0"
          >
            Làm mới
          </Button>
        </div>

        {/* Bulk Selection Bar */}
        {selectedRowKeys.length > 0 && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap">
            <span className="text-sm font-medium text-indigo-800">
              Đã chọn {selectedRowKeys.length} từ
            </span>
            <Space size="small" wrap>
              <Button
                size="small"
                icon={<RobotOutlined />}
                onClick={() => setGenerateOpen(true)}
                className="rounded-lg text-sm"
              >
                Tạo bằng AI
              </Button>
              <Button
                size="small"
                icon={<CheckOutlined />}
                loading={actionLoading}
                onClick={() => void handleReviewSelected(selectedRowKeys)}
                className="rounded-lg text-sm"
              >
                Duyệt đã chọn
              </Button>
              <Popconfirm
                title={`Gỡ ${selectedRowKeys.length} từ khỏi khóa này?`}
                description="Từ vẫn nằm trong kho chung; tiến độ học của các từ này trong khóa sẽ bị xoá."
                okText="Gỡ khỏi khóa"
                okButtonProps={{ danger: true }}
                cancelText="Huỷ"
                onConfirm={handleRemoveSelected}
              >
                <Button
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  loading={actionLoading}
                  className="rounded-lg text-sm"
                >
                  Gỡ khỏi khóa
                </Button>
              </Popconfirm>
            </Space>
          </div>
        )}

        {/* Words Table */}
        <Card className="rounded-2xl border-slate-200/80 shadow-2xs">
          <Table<AdminVocabularyWord>
            rowKey="id"
            dataSource={detail?.words ?? []}
            scroll={{ x: 960 }}
            rowSelection={{
              selectedRowKeys,
              onChange: (keys) => setSelectedRowKeys(keys as string[]),
            }}
            locale={{ emptyText: "Chưa có từ nào trong khóa. Bấm 'Nhập từ' để thêm mới." }}
            pagination={{
              current: page,
              pageSize: limit,
              total,
              showSizeChanger: true,
              pageSizeOptions: [20, 50, 100, 200],
              onChange: (p, s) => {
                setPage(p);
                setLimit(s);
              },
            }}
            columns={[
              {
                title: "Từ vựng",
                key: "term",
                width: 190,
                render: (_, r) => (
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-semibold text-slate-800">{r.term}</span>
                      {r.usedInTopics > 1 && (
                        <Tooltip title={`Đang dùng chung ở ${r.usedInTopics} khóa`}>
                          <Tag color="blue" className="m-0 rounded-full border-none text-sm">
                            {r.usedInTopics} khóa
                          </Tag>
                        </Tooltip>
                      )}
                    </div>
                    <div className="text-sm text-slate-500">
                      {[getPartOfSpeechLabel(r.partOfSpeech), r.ipa].filter(Boolean).join(" • ") || "—"}
                    </div>
                  </div>
                ),
              },
              {
                title: "Nghĩa tiếng Việt",
                dataIndex: "meaningVi",
                key: "meaningVi",
                render: (v) =>
                  v ? (
                    <span className="text-sm text-slate-800">{v}</span>
                  ) : (
                    <span className="text-sm text-slate-400 italic">Chưa có nghĩa</span>
                  ),
              },
              {
                title: "Media",
                key: "media",
                width: 120,
                render: (_, r) => (
                  <Space size={8}>
                    {r.audioUrl ? (
                      <Tooltip title="Nghe phát âm">
                        <Button
                          size="small"
                          shape="circle"
                          icon={<SoundOutlined />}
                          onClick={() => playAudio(r.audioUrl)}
                        />
                      </Tooltip>
                    ) : (
                      <Tag className="m-0 text-sm text-slate-400">Thiếu âm</Tag>
                    )}

                    {r.imageUrl ? (
                      <Image
                        src={resolveMediaUrl(r.imageUrl)}
                        alt={r.term}
                        width={36}
                        height={36}
                        className="rounded-lg object-cover border border-slate-200"
                      />
                    ) : (
                      <Tag className="m-0 text-sm text-slate-400">Thiếu ảnh</Tag>
                    )}
                  </Space>
                ),
              },
              {
                title: "Trạng thái",
                key: "status",
                width: 240,
                render: (_, r) => (
                  <Space size={4} wrap>
                    {r.isComplete && !r.needsReview && (
                      <Tag
                        color="success"
                        icon={<CheckCircleOutlined />}
                        className="m-0 rounded-full border-none text-sm"
                      >
                        Sẵn sàng
                      </Tag>
                    )}
                    {r.needsReview && (
                      <Tag color="purple" className="m-0 rounded-full border-none text-sm">
                        Chưa duyệt
                      </Tag>
                    )}
                    {r.ai.pendingFields.length > 0 && (
                      <Tag
                        color="processing"
                        icon={<SyncOutlined spin />}
                        className="m-0 rounded-full border-none text-sm"
                      >
                        Đang tạo ({r.ai.pendingFields.length})
                      </Tag>
                    )}
                    {r.ai.failedFields.length > 0 && (
                      <Tooltip
                        title={
                          <div className="text-sm space-y-1">
                            <div>{r.ai.failureMessage || r.ai.failureReason || "AI gặp lỗi"}</div>
                            {r.ai.error && <div className="break-words">{r.ai.error}</div>}
                          </div>
                        }
                      >
                        <Tag
                          color="error"
                          icon={<ExclamationCircleOutlined />}
                          className="m-0 rounded-full border-none text-sm cursor-help"
                        >
                          AI lỗi ({r.ai.failedFields.length})
                        </Tag>
                      </Tooltip>
                    )}
                    {r.missingFields.length > 0 && (
                      <Tooltip
                        title={`Thiếu: ${r.missingFields
                          .map((f) => VOCABULARY_FIELD_LABELS[f] || f)
                          .join(", ")}`}
                      >
                        <Tag
                          color="orange"
                          className="m-0 rounded-full border-none text-sm cursor-help"
                        >
                          Thiếu {r.missingFields.length} trường
                        </Tag>
                      </Tooltip>
                    )}
                  </Space>
                ),
              },
              {
                title: "Thao tác",
                key: "actions",
                width: 150,
                render: (_, r) => (
                  <Space size={4}>
                    <Button
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => setEditingWord(r)}
                      className="rounded-lg text-sm"
                    >
                      Sửa
                    </Button>
                    {r.needsReview && (
                      <Tooltip title="Đánh dấu đã duyệt">
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          icon={<CheckOutlined />}
                          onClick={() => void handleReviewSelected([r.id])}
                          className="rounded-lg"
                        />
                      </Tooltip>
                    )}
                  </Space>
                ),
              },
            ]}
          />
        </Card>

        {/* Modals */}
        <VocabularyImportModal
          open={importOpen}
          topicId={topicId}
          onClose={() => setImportOpen(false)}
          onSuccess={() => {
            setImportOpen(false);
            void loadDetail();
          }}
        />

        <VocabularyGenerateAiModal
          open={generateOpen}
          topicId={topicId}
          entryIds={selectedEntryIdsForAi}
          onClose={() => setGenerateOpen(false)}
          onSuccess={() => {
            setGenerateOpen(false);
            setSelectedRowKeys([]);
            void loadDetail();
          }}
        />

        <VocabularyEntryEditModal
          open={Boolean(editingWord)}
          entryId={editingWord?.id ?? null}
          topicId={topicId}
          onClose={() => setEditingWord(null)}
          onSaved={() => {
            setEditingWord(null);
            void loadDetail();
          }}
        />
      </div>
    </Spin>
  );
}
