import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Empty,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  message,
} from "antd";
import {
  AppstoreOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
  RobotOutlined,
  UnorderedListOutlined,
  UserOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { essayService } from "../../../../services/essayService";
import { getErrorMessage } from "../../../../services/apiClient";
import {
  TeacherEssayListItem,
  TeacherEssayListStatus,
  TeacherEssaySummary,
} from "../../../../types/essay";
import { EssayGradingModal } from "./EssayGradingModal";

interface TeacherEssayGradingTabProps {
  classes?: Array<{ id: string; name?: string }>;
  onSummaryChange?: (summary: TeacherEssaySummary) => void;
}

interface AttemptEssayGroup {
  groupKey: string;
  attemptId: string;
  source: "exam_assignment" | "curriculum";
  assignmentTitle: string | null;
  examId: string;
  examTitle: string;
  attemptNumber: number;
  isRedo: boolean;
  studentId: string;
  studentCode: string;
  studentName: string;
  latestAnsweredAt: string | null;
  answers: TeacherEssayListItem[];
  needsTeacherCount: number;
  pendingAiCount: number;
  lowConfidenceCount: number;
  gradedCount: number;
  totalPoints: number;
  totalMaxPoints: number;
}

function formatPointNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
}

function renderStatusBadges(r: TeacherEssayListItem) {
  return (
    <div className="space-y-1">
      {r.status === "needs_teacher" ? (
        <Tag color="error" icon={<ExclamationCircleOutlined />} className="m-0 rounded-full border-none text-xs font-semibold">
          Cần chấm tay
        </Tag>
      ) : r.status === "pending_ai" ? (
        <Tag color="processing" icon={<ClockCircleOutlined />} className="m-0 rounded-full border-none text-xs font-semibold">
          Đang chờ AI
        </Tag>
      ) : (
        <Tag
          color={r.gradedBy === "teacher" ? "purple" : "green"}
          icon={r.gradedBy === "teacher" ? <UserOutlined /> : <RobotOutlined />}
          className="m-0 rounded-full border-none text-xs font-semibold"
        >
          {r.gradedBy === "teacher" ? "GV đã chấm" : "AI đã chấm"}
        </Tag>
      )}
      {r.aiConfidence === "low" && r.status === "graded" && (
        <div>
          <Tag color="warning" className="m-0 rounded-full border-none text-[10px] font-semibold">
            AI không chắc — nên xem lại
          </Tag>
        </div>
      )}
      {r.aiFailureMessage && (
        <Tooltip title={r.aiFailureMessage}>
          <div className="text-[11px] text-rose-600 truncate max-w-[180px]">
            {r.aiFailureMessage}
          </div>
        </Tooltip>
      )}
    </div>
  );
}

export function TeacherEssayGradingTab({
  classes = [],
  onSummaryChange,
}: TeacherEssayGradingTabProps) {
  const [statusFilter, setStatusFilter] = useState<TeacherEssayListStatus>("needs_teacher");
  const [viewMode, setViewMode] = useState<"grouped" | "flat">("grouped");
  const [classId, setClassId] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<TeacherEssayListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<TeacherEssaySummary>({
    needsTeacher: 0,
    pendingAi: 0,
    lowConfidence: 0,
  });
  const [gradingAnswerId, setGradingAnswerId] = useState<string | null>(null);
  const [gradingSiblings, setGradingSiblings] = useState<string[]>([]);

  const loadSummary = useCallback(async () => {
    try {
      const data = await essayService.teacher.getSummary();
      setSummary(data);
      onSummaryChange?.(data);
    } catch {
      // Non-blocking badge refresh
    }
  }, [onSummaryChange]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await essayService.teacher.listAnswers({
        status: statusFilter,
        classId,
        page,
        limit,
      });
      setItems(res.data || []);
      setTotal(res.meta?.total ?? res.data?.length ?? 0);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải danh sách bài tự luận"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, classId, page, limit]);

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

  const openGradingModal = (answerId: string, siblings: string[] = []) => {
    setGradingAnswerId(answerId);
    setGradingSiblings(siblings);
  };

  // Group essay answers by attemptId so multi-essay exams appear as 1 parent row
  const groupedAttempts = useMemo<AttemptEssayGroup[]>(() => {
    const map = new Map<string, AttemptEssayGroup>();
    for (const item of items) {
      const key = item.attemptId || item.answerId;
      let group = map.get(key);
      if (!group) {
        group = {
          groupKey: key,
          attemptId: item.attemptId,
          source: item.source,
          assignmentTitle: item.assignmentTitle,
          examId: item.examId,
          examTitle: item.examTitle,
          attemptNumber: item.attemptNumber,
          isRedo: item.isRedo,
          studentId: item.studentId,
          studentCode: item.studentCode,
          studentName: item.studentName,
          latestAnsweredAt: item.answeredAt,
          answers: [],
          needsTeacherCount: 0,
          pendingAiCount: 0,
          lowConfidenceCount: 0,
          gradedCount: 0,
          totalPoints: 0,
          totalMaxPoints: 0,
        };
        map.set(key, group);
      }

      group.answers.push(item);
      if (item.status === "needs_teacher") group.needsTeacherCount += 1;
      else if (item.status === "pending_ai") group.pendingAiCount += 1;
      else if (item.status === "graded") {
        group.gradedCount += 1;
        if (item.aiConfidence === "low") group.lowConfidenceCount += 1;
      }

      if (item.points != null) group.totalPoints += Number(item.points);
      group.totalMaxPoints += Number(item.maxPoints || 0);

      if (
        item.answeredAt &&
        (!group.latestAnsweredAt ||
          new Date(item.answeredAt).getTime() > new Date(group.latestAnsweredAt).getTime())
      ) {
        group.latestAnsweredAt = item.answeredAt;
      }
    }
    return Array.from(map.values());
  }, [items]);

  const flatColumns = [
    {
      title: "Học sinh",
      key: "student",
      width: 170,
      render: (_: any, r: TeacherEssayListItem) => (
        <div className="min-w-0">
          <div className="font-semibold text-slate-800 text-xs truncate">{r.studentName}</div>
          <div className="text-[11px] text-slate-400">@{r.studentCode}</div>
        </div>
      ),
    },
    {
      title: "Đề thi / Lượt giao",
      key: "exam",
      width: 220,
      render: (_: any, r: TeacherEssayListItem) => (
        <div className="min-w-0 space-y-0.5">
          <div className="font-semibold text-slate-800 text-xs truncate" title={r.examTitle}>
            {r.examTitle}
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            <Tag
              color={r.source === "curriculum" ? "purple" : "blue"}
              className="m-0 rounded-full border-none text-[10px]"
            >
              {r.source === "curriculum" ? "Giáo trình" : "Bài thi"}
            </Tag>
            <Tag color="default" className="m-0 rounded-full border-none text-[10px]">
              Lần {r.attemptNumber}
            </Tag>
            {r.assignmentTitle && (
              <span className="text-[11px] text-slate-400 truncate max-w-[120px]" title={r.assignmentTitle}>
                {r.assignmentTitle}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: "Đề bài",
      dataIndex: "prompt",
      key: "prompt",
      render: (prompt: string) => (
        <div className="text-xs text-slate-700 line-clamp-2 max-w-xs">
          {prompt?.trim() ? prompt : <span className="italic text-indigo-500">Đề bài bằng hình ảnh</span>}
        </div>
      ),
    },
    {
      title: "Trạng thái & AI",
      key: "status",
      width: 190,
      render: (_: any, r: TeacherEssayListItem) => renderStatusBadges(r),
    },
    {
      title: "Điểm",
      key: "points",
      width: 95,
      align: "center" as const,
      render: (_: any, r: TeacherEssayListItem) =>
        r.points != null ? (
          <span className="font-bold text-xs text-emerald-700">
            {formatPointNum(Number(r.points))} / {formatPointNum(Number(r.maxPoints))}
          </span>
        ) : (
          <span className="text-xs text-slate-400">— / {formatPointNum(Number(r.maxPoints))}</span>
        ),
    },
    {
      title: "Nộp lúc",
      dataIndex: "answeredAt",
      key: "answeredAt",
      width: 115,
      align: "center" as const,
      render: (date: string | null) =>
        date ? (
          <Tooltip title={dayjs(date).format("HH:mm:ss DD/MM/YYYY")}>
            <span className="text-xs text-slate-500">{dayjs(date).format("DD/MM HH:mm")}</span>
          </Tooltip>
        ) : (
          "—"
        ),
    },
    {
      title: "Thao tác",
      key: "action",
      width: 110,
      align: "center" as const,
      render: (_: any, r: TeacherEssayListItem) => (
        <Button
          type={r.status === "needs_teacher" ? "primary" : "default"}
          size="small"
          icon={r.status === "graded" ? <EditOutlined /> : <CheckCircleOutlined />}
          onClick={() => openGradingModal(r.answerId, [r.answerId])}
          className="rounded-lg text-xs font-semibold"
        >
          {r.status === "graded" ? "Xem / Sửa" : "Chấm bài"}
        </Button>
      ),
    },
  ];

  const groupedColumns = [
    {
      title: "Học sinh",
      key: "student",
      width: 180,
      render: (_: any, g: AttemptEssayGroup) => (
        <div className="min-w-0">
          <div className="font-semibold text-slate-800 text-xs truncate">{g.studentName}</div>
          <div className="text-[11px] text-slate-400">@{g.studentCode}</div>
        </div>
      ),
    },
    {
      title: "Đề thi / Lượt giao",
      key: "exam",
      render: (_: any, g: AttemptEssayGroup) => (
        <div className="min-w-0 space-y-1">
          <div className="font-semibold text-slate-800 text-xs truncate" title={g.examTitle}>
            {g.examTitle}
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            <Tag
              color={g.source === "curriculum" ? "purple" : "blue"}
              className="m-0 rounded-full border-none text-[10px]"
            >
              {g.source === "curriculum" ? "Giáo trình" : "Bài thi"}
            </Tag>
            <Tag color="default" className="m-0 rounded-full border-none text-[10px]">
              Lần {g.attemptNumber}{g.isRedo ? " (Làm lại)" : ""}
            </Tag>
            <Tag color="geekblue" className="m-0 rounded-full border-none text-[10px] font-semibold">
              {g.answers.length} câu tự luận
            </Tag>
            {g.assignmentTitle && (
              <span className="text-[11px] text-slate-400 truncate max-w-[160px]" title={g.assignmentTitle}>
                {g.assignmentTitle}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: "Trạng thái các câu",
      key: "summary",
      width: 220,
      render: (_: any, g: AttemptEssayGroup) => (
        <div className="flex flex-wrap gap-1">
          {g.needsTeacherCount > 0 && (
            <Tag color="error" icon={<ExclamationCircleOutlined />} className="m-0 rounded-full border-none text-[11px] font-semibold">
              {g.needsTeacherCount} cần chấm tay
            </Tag>
          )}
          {g.pendingAiCount > 0 && (
            <Tag color="processing" icon={<ClockCircleOutlined />} className="m-0 rounded-full border-none text-[11px] font-semibold">
              {g.pendingAiCount} chờ AI
            </Tag>
          )}
          {g.lowConfidenceCount > 0 && (
            <Tag color="warning" className="m-0 rounded-full border-none text-[11px] font-semibold">
              {g.lowConfidenceCount} nên xem lại
            </Tag>
          )}
          {g.gradedCount > 0 && (
            <Tag color="green" icon={<CheckCircleOutlined />} className="m-0 rounded-full border-none text-[11px] font-semibold">
              {g.gradedCount} đã chấm
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "Tổng điểm tự luận",
      key: "totalPoints",
      width: 135,
      align: "center" as const,
      render: (_: any, g: AttemptEssayGroup) => (
        <div>
          <span
            className={`font-bold text-xs ${
              g.gradedCount === g.answers.length ? "text-emerald-700" : "text-indigo-700"
            }`}
          >
            {g.gradedCount > 0 ? formatPointNum(g.totalPoints) : "—"} / {formatPointNum(g.totalMaxPoints)}
          </span>
          {g.gradedCount < g.answers.length && (
            <div className="text-[10px] text-amber-600 font-medium">
              ({g.gradedCount}/{g.answers.length} câu có điểm)
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Nộp lúc",
      dataIndex: "latestAnsweredAt",
      key: "latestAnsweredAt",
      width: 115,
      align: "center" as const,
      render: (date: string | null) =>
        date ? (
          <Tooltip title={dayjs(date).format("HH:mm:ss DD/MM/YYYY")}>
            <span className="text-xs text-slate-500">{dayjs(date).format("DD/MM HH:mm")}</span>
          </Tooltip>
        ) : (
          "—"
        ),
    },
    {
      title: "Thao tác",
      key: "action",
      width: 120,
      align: "center" as const,
      render: (_: any, g: AttemptEssayGroup) => {
        const siblingIds = g.answers.map((a) => a.answerId);
        const firstPriority =
          g.answers.find((a) => a.status === "needs_teacher") ||
          g.answers.find((a) => a.aiConfidence === "low") ||
          g.answers[0];
        const needsGrading = g.needsTeacherCount > 0;
        return (
          <Button
            type={needsGrading ? "primary" : "default"}
            size="small"
            icon={needsGrading ? <CheckCircleOutlined /> : <EditOutlined />}
            onClick={() => openGradingModal(firstPriority.answerId, siblingIds)}
            className="rounded-lg text-xs font-semibold"
          >
            {needsGrading ? "Chấm bài" : "Xem / Sửa"}
          </Button>
        );
      },
    },
  ];

  const renderExpandedAnswers = (group: AttemptEssayGroup) => {
    const siblingIds = group.answers.map((a) => a.answerId);
    return (
      <div className="bg-slate-50/80 rounded-xl border border-slate-200/80 p-2.5">
        <Table
          rowKey="answerId"
          size="small"
          pagination={false}
          dataSource={group.answers}
          columns={[
            {
              title: "Câu",
              key: "idx",
              width: 110,
              render: (_: any, __: any, idx: number) => (
                <Tag color="geekblue" className="m-0 rounded-full border-none text-[11px] font-semibold">
                  Câu tự luận {idx + 1}
                </Tag>
              ),
            },
            {
              title: "Đề bài",
              dataIndex: "prompt",
              key: "prompt",
              render: (prompt: string) => (
                <div className="text-xs text-slate-700 line-clamp-2">
                  {prompt?.trim() ? prompt : <span className="italic text-indigo-500">Đề bài bằng hình ảnh</span>}
                </div>
              ),
            },
            {
              title: "Trạng thái & AI",
              key: "status",
              width: 190,
              render: (_: any, r: TeacherEssayListItem) => renderStatusBadges(r),
            },
            {
              title: "Điểm",
              key: "points",
              width: 95,
              align: "center" as const,
              render: (_: any, r: TeacherEssayListItem) =>
                r.points != null ? (
                  <span className="font-bold text-xs text-emerald-700">
                    {formatPointNum(Number(r.points))} / {formatPointNum(Number(r.maxPoints))}
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">— / {formatPointNum(Number(r.maxPoints))}</span>
                ),
            },
            {
              title: "Thao tác",
              key: "action",
              width: 110,
              align: "center" as const,
              render: (_: any, r: TeacherEssayListItem) => (
                <Button
                  type={r.status === "needs_teacher" ? "primary" : "default"}
                  size="small"
                  icon={r.status === "graded" ? <EditOutlined /> : <CheckCircleOutlined />}
                  onClick={() => openGradingModal(r.answerId, siblingIds)}
                  className="rounded-lg text-xs font-semibold"
                >
                  {r.status === "graded" ? "Xem / Sửa" : "Chấm bài"}
                </Button>
              ),
            },
          ]}
        />
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Segmented
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val as TeacherEssayListStatus);
            setPage(1);
          }}
          options={[
            {
              value: "needs_teacher",
              label: (
                <Space size={6}>
                  <span>Cần chấm tay</span>
                  {summary.needsTeacher > 0 && (
                    <Badge count={summary.needsTeacher} size="small" color="#ef4444" />
                  )}
                </Space>
              ),
            },
            {
              value: "low_confidence",
              label: (
                <Space size={6}>
                  <span>AI chấm, nên xem lại</span>
                  {summary.lowConfidence > 0 && (
                    <Badge count={summary.lowConfidence} size="small" color="#f59e0b" />
                  )}
                </Space>
              ),
            },
            {
              value: "pending_ai",
              label: (
                <Space size={6}>
                  <span>Đang chờ AI</span>
                  {summary.pendingAi > 0 && (
                    <Badge count={summary.pendingAi} size="small" color="#6366f1" />
                  )}
                </Space>
              ),
            },
            { value: "graded", label: "Đã chấm" },
            { value: "all", label: "Tất cả" },
          ]}
        />

        <Space size="small" wrap>
          <Segmented
            size="small"
            value={viewMode}
            onChange={(val) => setViewMode(val as "grouped" | "flat")}
            options={[
              {
                value: "grouped",
                label: (
                  <Tooltip title="Gom các câu tự luận của cùng 1 bài làm thành 1 dòng">
                    <span className="inline-flex items-center gap-1">
                      <AppstoreOutlined />
                      Theo bài làm
                    </span>
                  </Tooltip>
                ),
              },
              {
                value: "flat",
                label: (
                  <Tooltip title="Hiển thị từng câu tự luận riêng lẻ">
                    <span className="inline-flex items-center gap-1">
                      <UnorderedListOutlined />
                      Từng câu
                    </span>
                  </Tooltip>
                ),
              },
            ]}
          />
          {classes.length > 0 && (
            <Select
              allowClear
              placeholder="Lọc theo lớp"
              value={classId}
              onChange={(val) => {
                setClassId(val);
                setPage(1);
              }}
              className="w-44"
              options={classes.map((c) => ({ label: c.name || c.id, value: c.id }))}
            />
          )}
          <Button icon={<ReloadOutlined />} onClick={handleRefresh} className="rounded-xl">
            Làm mới
          </Button>
        </Space>
      </div>

      {viewMode === "grouped" ? (
        <Table
          rowKey="groupKey"
          loading={loading}
          dataSource={groupedAttempts}
          columns={groupedColumns}
          size="middle"
          scroll={{ x: 860 }}
          expandable={{
            expandedRowRender: renderExpandedAnswers,
            rowExpandable: (record) => record.answers.length > 0,
            defaultExpandAllRows: false,
          }}
          locale={{
            emptyText: (
              <Empty description="Không có bài tự luận nào trong mục này" />
            ),
          }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            pageSizeOptions: ["20", "50", "100"],
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} câu tự luận (${groupedAttempts.length} bài trên trang này)`,
            onChange: (nextPage, nextSize) => {
              setPage(nextPage);
              setLimit(nextSize);
            },
          }}
        />
      ) : (
        <Table
          rowKey="answerId"
          loading={loading}
          dataSource={items}
          columns={flatColumns}
          size="middle"
          scroll={{ x: 860 }}
          locale={{
            emptyText: (
              <Empty description="Không có bài tự luận nào trong mục này" />
            ),
          }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            pageSizeOptions: ["20", "50", "100"],
            showSizeChanger: true,
            onChange: (nextPage, nextSize) => {
              setPage(nextPage);
              setLimit(nextSize);
            },
          }}
        />
      )}

      <EssayGradingModal
        answerId={gradingAnswerId}
        siblingAnswerIds={gradingSiblings}
        onSelectAnswerId={(nextId) => setGradingAnswerId(nextId)}
        open={!!gradingAnswerId}
        onClose={() => {
          setGradingAnswerId(null);
          setGradingSiblings([]);
        }}
        onGraded={() => {
          void loadSummary();
          void loadList();
        }}
      />
    </div>
  );
}
