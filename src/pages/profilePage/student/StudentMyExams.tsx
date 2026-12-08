import { PagedCollection } from "../../../components/PagedCollection";
import Table from "../../../components/Table";
import { useServerPagination } from "../../../hooks/useServerPagination";
import { useAuth } from "../../../contexts/AuthContext";
import { useResponsive } from "../../../hooks/useResponsive";
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  Col,
  ConfigProvider,
  Empty,
  Modal,
  Pagination,
  Row,
  Spin,
  Tag,
  Tabs,
  Typography,
  message,
  Progress,
  Badge,
  Statistic,
  Tooltip,
  Input,
  Select,
  Radio} from "antd";
import {
  History,
  BookOpen,
  Clock,
  FileText,
  ArrowLeft,
  ArrowRight,
  ListChecks,
  Play,
  CheckCircle,
  RotateCcw,
} from "lucide-react";
import { motion } from "framer-motion";
import { AppImage } from "../../../components/AppImagePreview";
import { officialExamPercentage } from "../../../utils/officialExamResult";

import {
  BookOutlined,
  FileTextOutlined,
  HistoryOutlined,
  PlayCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ArrowRightOutlined,
  ReloadOutlined,
  SearchOutlined,
  FilterOutlined,
  TrophyOutlined,
} from "@ant-design/icons";

import { studentLearningService } from "../../../services/studentLearningService";
import {
  enrichExamAssignments,
  flattenAssignedExams,
  getAssignedExamStatus,
  getAssignedExamAction,
  FlattenedAssignedExam,
  formatScore,
  formatPercentage,
  formatStudentExamScoreDisplay,
} from "../../../utils/studentExamUtils";
import { learningCmsService } from "../../../services/learningCmsService";
import { resolveMediaUrl } from "../../../services/apiClient";

const { Title, Text } = Typography;

// ==================== HELPERS ====================
const formatTime = (sec?: number) => {
  if (!sec) return "—";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}p ${s}s` : `${s}s`;
};

const formatDate = (iso?: string | null) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
};

const percentColor = (pct?: string | number) => {
  const n = parseFloat(String(pct ?? "0"));
  if (n >= 80) return "#10b981";
  if (n >= 50) return "#f59e0b";
  return "#ef4444";
};

// ==================== ATTEMPT HISTORY MODAL ====================
function AttemptHistoryModal({
  assignmentStudentId, examId, title, open, onClose,
}: { assignmentStudentId: string | null; examId?: string | null; title?: string; open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const historyPage = useServerPagination(`/learning/student/exam-assignments/${assignmentStudentId}/attempts`, {
    examId: examId || undefined, sortBy: "attemptNumber", sortOrder: "DESC",
  }, 10, open && !!assignmentStudentId);
  const attempts = historyPage.data;
  const loading = historyPage.loading;

  const columns = [
    {
      title: "Lần",
      dataIndex: "attemptNumber",
      width: 100,
      render: (n: number, r: any) => (
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-indigo-600">#{n}</span>
          {r.isRedo && (
            <Tag color="cyan" className="rounded-full border-none text-[10px] px-1.5 py-0 font-medium m-0">
              Làm lại
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "Trạng thái", dataIndex: "status",
      render: (status: string) => status === "submitted"
        ? <Tag color="success" className="rounded-full border-none text-xs font-semibold">Đã nộp</Tag>
        : <Tag color="processing" className="rounded-full border-none text-xs font-semibold">Đang làm</Tag>,
    },
    {
      title: "Điểm số",
      render: (_: any, r: any) => {
        if (r.status !== "submitted") return <span className="text-slate-400">—</span>;
        const scoreInfo = formatStudentExamScoreDisplay({
          isExamType: true,
          score: r.score,
          maxScore: r.maxScore,
          percentage: r.percentage,
        });
        return (
          <Tooltip title={`Đúng ${formatScore(r.score)} / ${formatScore(r.maxScore)} câu (${parseFloat(r.percentage ?? "0").toFixed(0)}%)`}>
            <span className="font-bold" style={{ color: percentColor(r.percentage) }}>
              {scoreInfo.primaryText}
              <span className="text-xs text-slate-400 font-normal ml-1.5">
                ({formatScore(r.score)}/{formatScore(r.maxScore)} câu)
              </span>
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: "Phần trăm",
      render: (_: any, r: any) => r.status === "submitted" && r.percentage
        ? <Progress percent={Math.round(parseFloat(r.percentage))} size="small" strokeColor={percentColor(r.percentage)} format={(p) => `${p}%`} />
        : <span className="text-slate-400">—</span>,
    },
    {
      title: "Ngày làm",
      render: (_: any, r: any) => (
        <span className="text-xs text-slate-500">
          {formatDate(r.createdAt || r.submittedAt || r.updatedAt)}
        </span>
      ),
    },
    {
      title: "", width: 100,
      render: (_: any, r: any) => (
        <Button size="small" type="link" onClick={() => { onClose(); navigate(`/exam/${r.id}`); }} className="text-xs font-semibold p-0 text-indigo-600">
          {r.status === "submitted" ? "Xem bài làm" : "Tiếp tục làm"}
        </Button>
      ),
    },
  ];

  return (
    <Modal
      title={<div className="font-bold text-base text-slate-800 flex items-center gap-1.5"><History size={18} className="text-indigo-600" /> Lịch sử làm bài: {title}</div>}
      open={open}
      onCancel={onClose}
      footer={null}
      centered
      maskClosable={false}
      width={720}
      styles={{
        body: {
          maxHeight: "74vh",
          overflowY: "auto",
          overflowX: "hidden",
          paddingRight: "8px",
        },
      }}
      className="rounded-2xl overflow-hidden"
    >
      <Table loading={loading} dataSource={attempts} columns={columns} rowKey="id" pagination={historyPage.pagination} size="small" scroll={{ x: 550 }} className="rounded-xl overflow-hidden" />
    </Modal>
  );
}

// ==================== MAIN COMPONENT ====================
export default function StudentMyExams() {
  const { hasPermission } = useAuth();
  const { isMobile } = useResponsive();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("exam-assignments");
  const [loading, setLoading] = useState(false);

  // ---- Exam assignments (bài thi được giao) ----
  const [examAssignments, setExamAssignments] = useState<any[]>([]);

  // ---- Curriculum assignments (giáo trình) ----
  const [curriculumItems, setCurriculumItems] = useState<any[]>([]);
  const [selectedCurriculumDetail, setSelectedCurriculumDetail] = useState<any>(null);
  const [selectedCurriculumId, setSelectedCurriculumId] = useState<string | null>(null);

  // ---- Starting exam ----
  const [startingId, setStartingId] = useState<string | null>(null);

  // ---- History modal ----
  const [historyAssignmentStudentId, setHistoryAssignmentStudentId] = useState<string | null>(null);
  const [historyExamId, setHistoryExamId] = useState<string | null>(null);
  const [historyTitle, setHistoryTitle] = useState<string | undefined>(undefined);

  // ---- Search and Filter state for Assigned Exams ----
  const [searchText, setSearchText] = useState("");
  const [filterType, setFilterType] = useState<"all" | "exam" | "practice">("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "completed" | "pending">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  const examList = useServerPagination("/learning/student/exam-items", {
    search: searchText.trim() || undefined,
    examType: filterType === "all" ? undefined : filterType,
    completion: filterStatus === "all" ? undefined : filterStatus,
  }, pageSize, activeTab === "exam-assignments");
  const curriculumList = useServerPagination("/learning/student/curriculums", {}, 8, activeTab === "curriculums");
  useEffect(() => { setExamAssignments(examList.data); }, [examList.data]);
  useEffect(() => { setCurriculumItems(curriculumList.data); }, [curriculumList.data]);
  useEffect(() => {
    setLoading(activeTab === "exam-assignments" ? examList.loading : curriculumList.loading);
    const error = activeTab === "exam-assignments" ? examList.error : curriculumList.error;
    if (error) message.error(error.message);
  }, [activeTab, examList.loading, curriculumList.loading, examList.error, curriculumList.error]);
  useEffect(() => {
    let current = true;
    if (activeTab === "curriculums" && selectedCurriculumId) {
      studentLearningService.curriculums.get(selectedCurriculumId).then(detail => {
        if (current) setSelectedCurriculumDetail({ ...detail, curriculumId: selectedCurriculumId });
      }).catch(error => { if (current) message.error(error.message); });
    }
    return () => { current = false; };
  }, [selectedCurriculumId, activeTab]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, filterType, filterStatus]);

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    if (activeTab === "exam-assignments") examList.reload(); else curriculumList.reload();
  };

  const handleStartExam = async (assignmentStudentId: string, examId: string, restart = false) => {
    const key = `${assignmentStudentId}:${examId}`;
    try {
      setStartingId(key);
      const res = await studentLearningService.examAssignments.startAttempt(
        assignmentStudentId,
        examId,
        restart ? { restart: true } : undefined
      );
      const attemptId = res?.id;
      if (!attemptId) {
        if ((res as any)?.attemptPhase === "awaiting_grading") {
          message.info(
            (res as any)?.message || "Đang chờ chấm câu tự luận. Vui lòng kiểm tra lại sau ít phút.",
          );
          return;
        }
        if ((res as any)?.mastered && !restart) {
          const restartRes = await studentLearningService.examAssignments.startAttempt(
            assignmentStudentId,
            examId,
            { restart: true }
          );
          const rId = restartRes?.id;
          if (rId) {
            navigate(`/exam/${rId}`);
            return;
          }
          message.info("Bạn đã hoàn thành xuất sắc 100% bài thi này!");
          return;
        }
        throw new Error("Không thể khởi tạo lượt làm bài.");
      }
      navigate(`/exam/${attemptId}`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Không thể bắt đầu bài thi.");
    } finally {
      setStartingId(null);
    }
  };

  const handleStartCurriculumExam = async (curriculumId: string, examId: string, restart = false) => {
    const key = `${curriculumId}:${examId}`;
    try {
      setStartingId(key);
      const res = await studentLearningService.curriculums.startAttempt(
        curriculumId,
        examId,
        restart ? { restart: true } : undefined
      );
      const attemptId = res?.id;
      if (!attemptId) {
        if ((res as any)?.attemptPhase === "awaiting_grading") {
          message.info(
            (res as any)?.message || "Đang chờ chấm câu tự luận. Vui lòng kiểm tra lại sau ít phút.",
          );
          return;
        }
        if ((res as any)?.mastered && !restart) {
          const restartRes = await studentLearningService.curriculums.startAttempt(
            curriculumId,
            examId,
            { restart: true }
          );
          const rId = restartRes?.id;
          if (rId) {
            navigate(`/exam/${rId}`);
            return;
          }
          message.info("Bạn đã hoàn thành xuất sắc 100% bài thi trong lộ trình!");
          return;
        }
        throw new Error("Không thể khởi tạo lượt làm bài trong lộ trình.");
      }
      navigate(`/exam/${attemptId}`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Không thể bắt đầu bài thi.");
    } finally {
      setStartingId(null);
    }
  };

  // ==================== FLATTENED ASSIGNED EXAMS LIST ====================
  const allAssignedExamItems = examAssignments;
  const filteredAssignedExams = examAssignments;
  const paginatedAssignedExams = examAssignments;
  const totalAssignedCount = (examList.meta?.completed ?? 0) + (examList.meta?.pending ?? 0);
  const completedAssignedCount = examList.meta?.completed ?? 0;
  const pendingAssignedCount = examList.meta?.pending ?? 0;

  // ==================== EXAM ASSIGNMENTS RENDER ====================
  const renderExamAssignments = () => {
    if (examAssignments.length === 0 && !searchText && filterType === "all" && filterStatus === "all") {
      return (
        <div className="py-16 text-center">
          <Empty description={
            <span className="text-slate-400">Chưa có bài thi nào được giao.<br />Liên hệ giáo viên để được phân công.</span>
          } />
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-4 sm:gap-5">
        {/* Top Filter and Search Bar */}
        <Card className="rounded-2xl border border-slate-200/80 shadow-sm bg-white p-2">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
            {/* Search Box */}
            <div className="flex-1 min-w-[200px]">
              <Input
                placeholder="Tìm kiếm theo tên bài thi, mã đề hoặc lớp học..."
                prefix={<SearchOutlined className="text-slate-400 mr-1" />}
                allowClear
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="rounded-xl h-10 border-slate-200 hover:border-indigo-400 focus:border-indigo-500 text-sm"
              />
            </div>

            {/* Filter controls */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
              {/* Type Filter */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-auto">
                <button
                  onClick={() => setFilterType("all")}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition ${filterType === "all" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                >
                  Tất cả ({totalAssignedCount})
                </button>
                <button
                  onClick={() => setFilterType("exam")}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition ${filterType === "exam" ? "bg-white text-purple-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                >
                  Kiểm tra
                </button>
                <button
                  onClick={() => setFilterType("practice")}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition ${filterType === "practice" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                >
                  Ôn tập
                </button>
              </div>

              {/* Status Filter */}
              <Select
                value={filterStatus}
                onChange={(val) => setFilterStatus(val)}
                className="w-full sm:w-40 h-10 font-semibold"
                dropdownClassName="rounded-xl"
                options={[
                  { value: "all", label: "Tất cả trạng thái" },
                  { value: "pending", label: "Chưa làm / Ôn tập" },
                  { value: "completed", label: "Đã hoàn thành" },
                ]}
              />
            </div>
          </div>

          {/* Quick Summary Bar */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 pt-3 border-t border-slate-100 text-xs font-semibold text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-slate-400"></span>
              Tổng: <strong className="text-slate-800 font-bold">{totalAssignedCount}</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Hoàn thành: <strong className="text-emerald-600 font-bold">{completedAssignedCount}</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              Cần ôn tập: <strong className="text-amber-600 font-bold">{pendingAssignedCount}</strong>
            </span>
          </div>
        </Card>

        {/* Flat Table List View */}
        {filteredAssignedExams.length === 0 ? (
          <div className="py-12 bg-white rounded-2xl border border-slate-100 text-center">
            <Empty description={<span className="text-slate-400 font-medium">Không tìm thấy bài thi nào phù hợp với bộ lọc.</span>} />
          </div>
        ) : isMobile ? (
          /* Mobile Card List View */
          <div className="space-y-3 mt-3">
            {paginatedAssignedExams.map((item: any) => {
              const isStarting = startingId === `${item.assignmentStudentId}:${item.examId}`;
              const statusInfo = getAssignedExamStatus(item);
              const actionInfo = getAssignedExamAction(item);
              const scoreInfo = item.attemptsCount > 0 ? formatStudentExamScoreDisplay({
                isExamType: item.isExamType,
                score: item.bestScore,
                maxScore: item.maxScore,
                percentage: item.bestPctVal,
              }) : null;

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3"
                >
                  {/* Top Row: Tags (Status + Type + Class) */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Tag
                        color={item.isExamType ? "purple" : "blue"}
                        className="rounded-full border-none text-[10px] font-bold px-2 py-0.5 m-0"
                      >
                        {item.isExamType ? "Kiểm tra" : "Ôn tập"}
                      </Tag>
                      {item.className && (
                        <Tag
                          color="cyan"
                          className="rounded-full border-none text-[10px] font-semibold px-2 py-0.5 m-0 max-w-[150px] truncate"
                        >
                          Lớp: {item.className}
                        </Tag>
                      )}
                    </div>
                    <Tag
                      color={statusInfo.color}
                      className="rounded-full border-none text-[11px] px-2.5 py-0.5 font-bold m-0"
                    >
                      {statusInfo.label}
                    </Tag>
                  </div>

                  {/* Exam Title & Assignment Name */}
                  <div>
                    <div
                      className="font-bold text-slate-800 text-sm hover:text-indigo-600 transition cursor-pointer leading-snug"
                      onClick={() => {
                        if (actionInfo.actionType === "review") {
                          if (item.lastAttemptId) {
                            navigate(`/exam/${item.lastAttemptId}`);
                          } else {
                            setHistoryAssignmentStudentId(item.assignmentStudentId);
                            setHistoryExamId(item.examId);
                            setHistoryTitle(item.examTitle);
                          }
                        } else {
                          handleStartExam(item.assignmentStudentId, item.examId);
                        }
                      }}
                    >
                      {item.examTitle}
                    </div>
                    {item.assignmentTitle && (
                      <div className="text-xs text-slate-400 font-medium truncate mt-0.5">
                        {item.assignmentTitle}
                      </div>
                    )}
                  </div>

                  {/* Info & Score Section */}
                  <div className="bg-slate-50/80 rounded-xl p-2.5 border border-slate-100 flex items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5 text-slate-500">
                      <div className="flex items-center gap-1 font-medium">
                        <ClockCircleOutlined className="text-slate-400" />
                        <span>{item.timeLimitSeconds ? `${Math.ceil(item.timeLimitSeconds / 60)} phút` : "Tự do"}</span>
                      </div>
                      <div className="text-slate-400 text-[11px]">
                        {item.attemptsCount > 0 ? `${item.attemptsCount} lần đã làm` : "Chưa làm"}
                      </div>
                    </div>

                    {item.attemptsCount > 0 && scoreInfo ? (
                      <div className="text-right min-w-[100px]">
                        <div className="flex items-center justify-end gap-1.5 text-xs font-bold mb-1">
                          <span className={item.isCompleted ? "text-emerald-600" : "text-slate-700"}>
                            {item.bestPctVal.toFixed(0)}%
                          </span>
                          <span className="text-[11px] text-slate-400 font-normal">
                            ({scoreInfo.primaryText})
                          </span>
                        </div>
                        <Progress
                          percent={Math.round(item.bestPctVal)}
                          size="small"
                          showInfo={false}
                          strokeColor={item.isCompleted ? "#10b981" : item.bestPctVal >= 50 ? "#f59e0b" : "#ef4444"}
                          className="m-0"
                        />
                      </div>
                    ) : (
                      <span className="text-slate-300 text-xs italic">—</span>
                    )}
                  </div>

                  {/* Bottom Actions Row */}
                  <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                    {(item.attemptsCount > 0 || item.totalAttemptsCount > 0) && (
                      <Button
                        size="middle"
                        icon={<HistoryOutlined />}
                        onClick={() => {
                          setHistoryAssignmentStudentId(item.assignmentStudentId);
                          setHistoryExamId(item.examId);
                          setHistoryTitle(item.examTitle);
                        }}
                        className="rounded-xl border-slate-200 text-slate-600 hover:text-indigo-600 text-xs h-9 px-3 font-semibold shrink-0"
                      >
                        Lịch sử
                      </Button>
                    )}

                    {actionInfo.actionType === "review" && (
                      <Button
                        size="middle"
                        icon={<RotateCcw size={13} />}
                        loading={isStarting}
                        onClick={() => handleStartExam(item.assignmentStudentId, item.examId, true)}
                        className="rounded-xl font-bold text-xs h-9 px-3 border-blue-200 text-blue-600 hover:bg-blue-50 shrink-0"
                      >
                        Ôn lại
                      </Button>
                    )}

                    <Button
                      size="middle"
                      type={actionInfo.isPrimary ? "primary" : "default"}
                      icon={actionInfo.actionType === "review" ? <HistoryOutlined /> : <PlayCircleOutlined />}
                      loading={isStarting}
                      onClick={() => {
                        if (actionInfo.actionType === "review") {
                          if (item.lastAttemptId) {
                            navigate(`/exam/${item.lastAttemptId}`);
                          } else {
                            setHistoryAssignmentStudentId(item.assignmentStudentId);
                            setHistoryExamId(item.examId);
                            setHistoryTitle(item.examTitle);
                          }
                        } else {
                          handleStartExam(item.assignmentStudentId, item.examId);
                        }
                      }}
                      className={`rounded-xl font-bold text-xs h-9 flex-1 flex items-center justify-center gap-1.5 ${
                        actionInfo.actionType === "review"
                          ? "border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                          : "bg-indigo-600 hover:bg-indigo-700 shadow-sm text-white"
                      }`}
                    >
                      {actionInfo.label}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Desktop Table List View */
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden mt-5">
            <div className="overflow-x-auto">
              <div className="min-w-[980px]">
                {/* Table Header */}
                <div className="grid grid-cols-[minmax(240px,1fr)_130px_120px_140px_280px] gap-4 px-5 py-3.5 bg-slate-50/80 border-b border-slate-200/80 text-xs font-bold text-slate-500 uppercase tracking-wider items-center">
                  <div>Bài thi & Lớp học</div>
                  <div className="text-center">Thời lượng & Lượt làm</div>
                  <div className="text-center">Tiến độ</div>
                  <div className="text-center">Trạng thái</div>
                  <div className="text-right pr-2">Thao tác</div>
                </div>

                {/* Table Rows */}
                <div className="divide-y divide-slate-100">
                  {paginatedAssignedExams.map((item: any) => {
                    const isStarting = startingId === `${item.assignmentStudentId}:${item.examId}`;
                    const statusInfo = getAssignedExamStatus(item);
                    const actionInfo = getAssignedExamAction(item);

                    return (
                      <div
                        key={item.id}
                        className="grid grid-cols-[minmax(240px,1fr)_130px_120px_140px_280px] gap-4 px-5 py-3.5 items-center hover:bg-slate-50/70 transition-colors"
                      >
                        {/* Cột 1: Bài thi & Lớp học */}
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0 shadow-sm ${
                              item.isCompleted
                                ? "bg-emerald-500 text-white"
                                : item.isExamType
                                ? "bg-purple-100 text-purple-600 border border-purple-200"
                                : "bg-blue-100 text-blue-600 border border-blue-200"
                            }`}
                          >
                            {item.isCompleted ? <CheckCircleOutlined /> : item.isExamType ? <FileTextOutlined /> : <BookOutlined />}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Tooltip title={item.examTitle} placement="topLeft">
                                <span
                                  className="font-bold text-slate-800 text-sm hover:text-indigo-600 transition cursor-pointer truncate max-w-[280px] inline-block"
                                  onClick={() => {
                                    if (actionInfo.actionType === "review") {
                                      if (item.lastAttemptId) {
                                        navigate(`/exam/${item.lastAttemptId}`);
                                      } else {
                                        setHistoryAssignmentStudentId(item.assignmentStudentId);
                                        setHistoryExamId(item.examId);
                                        setHistoryTitle(item.examTitle);
                                      }
                                    } else {
                                      handleStartExam(item.assignmentStudentId, item.examId);
                                    }
                                  }}
                                >
                                  {item.examTitle}
                                </span>
                              </Tooltip>
                              <Tag color={item.isExamType ? "purple" : "blue"} className="rounded-full border-none text-[10px] font-bold px-2 py-0.5 m-0 shrink-0">
                                {item.isExamType ? "Kiểm tra" : "Ôn tập"}
                              </Tag>
                              {item.className && (
                                <Tooltip title={`Lớp: ${item.className}`} placement="topLeft">
                                  <Tag color="cyan" className="rounded-full border-none text-[10px] font-semibold px-2 py-0.5 m-0 shrink-0 max-w-[140px] truncate">
                                    Lớp: {item.className}
                                  </Tag>
                                </Tooltip>
                              )}
                            </div>
                            <Tooltip title={item.assignmentTitle} placement="topLeft">
                              <div className="text-xs text-slate-400 font-medium truncate mt-0.5 max-w-[320px]">
                                {item.assignmentTitle}
                              </div>
                            </Tooltip>
                          </div>
                        </div>

                        {/* Cột 2: Thời lượng & Lượt làm */}
                        <div className="flex flex-col items-center justify-center gap-1 text-xs text-slate-500 text-center">
                          {item.timeLimitSeconds ? (
                            <Tooltip title={`Thời lượng bài thi: ${Math.ceil(item.timeLimitSeconds / 60)} phút`}>
                              <span className="flex items-center gap-1 text-slate-600 font-semibold whitespace-nowrap">
                                <ClockCircleOutlined /> {Math.ceil(item.timeLimitSeconds / 60)} phút
                              </span>
                            </Tooltip>
                          ) : (
                            <span className="text-slate-400 italic whitespace-nowrap">Không giới hạn</span>
                          )}
                          {item.attemptsCount > 0 ? (
                            <Tooltip title={`Đã làm ${item.attemptsCount} lượt`}>
                              <span className="text-slate-400 whitespace-nowrap">{item.attemptsCount} lần đã làm</span>
                            </Tooltip>
                          ) : (
                            <span className="text-slate-300 whitespace-nowrap">Chưa làm</span>
                          )}
                        </div>

                        {/* Cột 3: Tiến độ */}
                        <div className="flex flex-col items-center justify-center px-1">
                          {item.attemptsCount > 0 ? (() => {
                            const scoreInfo = formatStudentExamScoreDisplay({
                              isExamType: item.isExamType,
                              score: item.bestScore,
                              maxScore: item.maxScore,
                              percentage: item.bestPctVal,
                            });

                            return (
                              <Tooltip title={scoreInfo.tooltip}>
                                <div className="w-full max-w-[110px] flex flex-col items-center cursor-default">
                                  <div className="flex justify-between items-center w-full text-xs font-bold mb-1">
                                    <span className={item.isCompleted ? "text-emerald-600" : "text-slate-700"}>
                                      {item.bestPctVal.toFixed(0)}%
                                    </span>
                                    <span className={`text-[11px] font-semibold ${item.isExamType ? "text-indigo-600" : "text-slate-500"}`}>
                                      {scoreInfo.primaryText}
                                    </span>
                                  </div>
                                  <Progress
                                    percent={Math.round(item.bestPctVal)}
                                    size="small"
                                    showInfo={false}
                                    strokeColor={item.isCompleted ? "#10b981" : item.bestPctVal >= 50 ? "#f59e0b" : "#ef4444"}
                                    className="m-0 w-full"
                                  />
                                </div>
                              </Tooltip>
                            );
                          })() : (
                            <span className="text-slate-300 text-xs italic">—</span>
                          )}
                        </div>

                        {/* Cột 4: Trạng thái */}
                        <div className="flex justify-center items-center">
                          <Tooltip title={`Trạng thái: ${statusInfo.label}`}>
                            <Tag color={statusInfo.color} className="rounded-full border-none text-xs px-2.5 py-0.5 font-bold m-0 whitespace-nowrap text-center">
                              {statusInfo.label}
                            </Tag>
                          </Tooltip>
                        </div>

                        {/* Cột 5: Thao tác */}
                        <div className="flex items-center justify-end gap-1.5 shrink-0">
                          {(item.attemptsCount > 0 || item.totalAttemptsCount > 0) && (
                            <Tooltip title="Xem lịch sử các lần làm">
                              <Button
                                size="small"
                                icon={<HistoryOutlined />}
                                onClick={() => {
                                  setHistoryAssignmentStudentId(item.assignmentStudentId);
                                  setHistoryExamId(item.examId);
                                  setHistoryTitle(item.examTitle);
                                }}
                                className="rounded-xl border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-300 text-xs h-8 px-2.5 font-semibold shrink-0"
                              >
                                Lịch sử
                              </Button>
                            </Tooltip>
                          )}

                          {actionInfo.actionType === "review" && (
                            <Tooltip title="Làm lại toàn bộ đề">
                              <Button
                                size="small"
                                icon={<RotateCcw size={12} />}
                                loading={isStarting}
                                onClick={() => handleStartExam(item.assignmentStudentId, item.examId, true)}
                                className="rounded-xl font-bold text-xs h-8 px-2.5 border-blue-200 text-blue-600 hover:bg-blue-50 shrink-0"
                              >
                                Ôn tập lại
                              </Button>
                            </Tooltip>
                          )}

                          <Tooltip title={actionInfo.actionType === "review" ? "Xem lại bài thi đã làm" : actionInfo.label}>
                            <Button
                              size="small"
                              type={actionInfo.isPrimary ? "primary" : "default"}
                              icon={actionInfo.actionType === "review" ? <HistoryOutlined /> : <PlayCircleOutlined />}
                              loading={isStarting}
                              onClick={() => {
                                if (actionInfo.actionType === "review") {
                                  if (item.lastAttemptId) {
                                    navigate(`/exam/${item.lastAttemptId}`);
                                  } else {
                                    setHistoryAssignmentStudentId(item.assignmentStudentId);
                                    setHistoryExamId(item.examId);
                                    setHistoryTitle(item.examTitle);
                                  }
                                } else {
                                  handleStartExam(item.assignmentStudentId, item.examId);
                                }
                              }}
                              className={`rounded-xl font-bold text-xs h-8 px-3 transition shrink-0 ${
                                actionInfo.actionType === "review"
                                  ? "border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                                  : "bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-500/20 text-white"
                              }`}
                            >
                              {actionInfo.label}
                            </Button>
                          </Tooltip>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Pagination Footer */}

          </div>
        )}
      </div>
    );
  };

  // ==================== CURRICULUMS RENDER ====================
  const renderCurriculums = () => {
    if (curriculumItems.length === 0) {
      return (
        <div className="py-16 text-center">
          <Empty
            description={
              <span className="text-slate-400">
                Chưa có lộ trình học nào.
                <br />
                Bạn sẽ thấy giáo trình khi được giao trực tiếp hoặc khi lớp của bạn được gắn giáo trình.
              </span>
            }
          />
        </div>
      );
    }

    // 1. Grid view: hiển thị danh sách giáo trình dạng thẻ giống Course Page (Image 2)
    if (!selectedCurriculumId) {
      return (
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 mb-4 sm:mb-6">
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-800 m-0">Lộ trình học của bạn</h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 m-0">
                Các giáo trình được phân công trực tiếp hoặc qua lớp học. Chọn giáo trình để xem danh sách bài thi.
              </p>
            </div>
            <span className="self-start sm:self-auto text-xs font-semibold text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-full shadow-xs">
              {curriculumList.total} giáo trình
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {curriculumItems.map((item: any, idx: number) => {
              const curriculumId = item.curriculumId;
              const curriculum = item.curriculum;
              const title = curriculum?.title || curriculum?.code || "Lộ trình học";
              const accessType = item.accessType; // 'class' | 'direct'
              const progressPct = parseFloat(item.progressPercentage ?? "0");
              const completedCount = item.completedExamsCount ?? item.finishedExamsCount ?? 0;
              const totalRequired = item.totalRequiredExamsCount ?? 0;
              const exams: any[] = item.exams ?? [];
              const levelName = curriculum?.level?.name || (curriculum as any)?.levelName;
              const subjectName = curriculum?.subject?.name || curriculum?.specialization?.name;
              const description = curriculum?.description;
              const imageUrl = curriculum?.image ? resolveMediaUrl(curriculum.image) : null;

              return (
                <motion.div
                  key={curriculumId}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  whileHover={{ y: -6 }}
                  onClick={() => setSelectedCurriculumId(curriculumId)}
                  className="bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-slate-100 flex flex-col h-full group cursor-pointer"
                >
                  {/* Thumbnail 16:9 */}
                  <div className="w-full aspect-[16/9] overflow-hidden bg-slate-100 relative">
                    {imageUrl ? (
                      <AppImage
                        src={imageUrl}
                        alt={title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        rootClassName="w-full h-full"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 flex flex-col items-center justify-center text-white p-4 group-hover:scale-105 transition-transform duration-500">
                        <BookOpen size={40} className="mb-2 opacity-80" />
                        <span className="font-bold text-base tracking-wider uppercase opacity-90">
                          {curriculum?.code || "KATA EDU"}
                        </span>
                      </div>
                    )}

                    {/* Level badge */}
                    {levelName && (
                      <div className="absolute top-3.5 left-3.5 z-10">
                        <span className="bg-white/95 backdrop-blur-sm text-blue-600 text-xs font-bold px-3 py-1 rounded-full shadow-sm">
                          {levelName}
                        </span>
                      </div>
                    )}

                    {/* Public / Access Tag */}
                    <div className="absolute top-3.5 right-3.5 z-10">
                      <span className="bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm">
                        PUBLIC
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-5 md:p-6 flex-1 flex flex-col justify-between">
                    <div>
                      {/* Subject tag */}
                      <div className="flex items-center gap-2 mb-2">
                        {subjectName ? (
                          <span className="text-xs font-bold text-blue-600 truncate max-w-[180px]">
                            {subjectName}
                          </span>
                        ) : curriculum?.code ? (
                          <span className="text-xs font-mono font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                            {curriculum.code}
                          </span>
                        ) : null}
                      </div>

                      {/* Title */}
                      <h3 className="text-xl font-bold text-slate-800 mb-2 group-hover:text-blue-600 transition-colors line-clamp-1">
                        {title}
                      </h3>

                      {/* Description */}
                      <p className="text-slate-500 text-xs leading-relaxed mb-4 line-clamp-2 min-h-[32px]">
                        {description || "Giáo trình đào tạo chuẩn hoá theo khung đánh giá năng lực."}
                      </p>

                      {/* Progress Bar */}
                      <div className="mb-4 pt-1">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-500 font-medium">
                            {completedCount}/{totalRequired || exams.length} bài hoàn thành
                          </span>
                          <span className="text-blue-600 font-bold">
                            {Math.round(progressPct)}%
                          </span>
                        </div>
                        <Progress
                          percent={Math.round(progressPct)}
                          showInfo={false}
                          strokeColor="#3b82f6"
                          trailColor="#f1f5f9"
                          size={{ height: 6 }}
                        />
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-semibold text-slate-600">
                        <ListChecks size={15} className="text-blue-600" />
                        {exams.length} bài thi
                      </span>
                      <span className="font-bold text-blue-600 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                        Vào học <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      );
    }

    // 2. Drill-down view: Khi học sinh click vào một giáo trình cụ thể (Image 3)
    const selectedItem = selectedCurriculumDetail?.curriculumId === selectedCurriculumId ? selectedCurriculumDetail : curriculumItems.find((item: any) => item.curriculumId === selectedCurriculumId);
    if (!selectedItem) {
      return <Spin />;
    }

    const curriculumId = selectedItem.curriculumId;
    const curriculum = selectedItem.curriculum;
    const title = curriculum?.title || curriculum?.code || "Lộ trình học";
    const accessType = selectedItem.accessType;
    const progressPct = parseFloat(selectedItem.progressPercentage ?? "0");
    const completedCount = selectedItem.completedExamsCount ?? selectedItem.finishedExamsCount ?? 0;
    const totalRequired = selectedItem.totalRequiredExamsCount ?? 0;
    const exams: any[] = selectedItem.exams ?? [];
    const levelName = curriculum?.level?.name || (curriculum as any)?.levelName;
    const subjectName = curriculum?.subject?.name || curriculum?.specialization?.name || curriculum?.code;
    const description = curriculum?.description;

    return (
      <div className="space-y-6">
        {/* Back navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setSelectedCurriculumId(null)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors bg-white hover:bg-blue-50 px-4 py-2 rounded-xl border border-slate-200 cursor-pointer shadow-xs"
          >
            <ArrowLeft size={16} /> Quay lại danh sách lộ trình
          </button>
        </div>

        {/* Curriculum Banner */}
        <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 text-white shadow-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
            <div className="max-w-2xl">
              <div className="flex items-center gap-1.5 sm:gap-2 mb-2 flex-wrap">
                <span className="bg-white/20 backdrop-blur-md px-2.5 py-0.5 rounded-full text-xs font-semibold">
                  Lộ trình học
                </span>
                {levelName && (
                  <span className="bg-white/20 backdrop-blur-md px-2.5 py-0.5 rounded-full text-xs font-semibold">
                    {levelName}
                  </span>
                )}
                {accessType === "class" ? (
                  <span className="bg-cyan-400/30 text-cyan-100 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                    Qua lớp
                  </span>
                ) : (
                  <span className="bg-emerald-400/30 text-emerald-100 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                    Trực tiếp
                  </span>
                )}
                {curriculum?.code && (
                  <span className="font-mono text-xs opacity-80">
                    {curriculum.code}
                  </span>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-2 leading-tight">
                {title}
              </h2>
              {description && (
                <p className="text-white/80 text-xs sm:text-sm leading-relaxed m-0 max-w-xl">
                  {description}
                </p>
              )}
            </div>

            <div className="flex flex-row md:flex-col items-center justify-between md:justify-center bg-white/10 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-white/20 text-center min-w-[130px] shrink-0">
              <div>
                <div className="text-2xl sm:text-3xl font-black text-white">
                  {Math.round(progressPct)}%
                </div>
                <div className="text-[11px] sm:text-xs text-white/80 mt-0.5">
                  Hoàn thành
                </div>
              </div>
              <div className="text-[11px] text-white/75 mt-0 md:mt-1 font-medium">
                {completedCount}/{totalRequired || exams.length} bài bắt buộc
              </div>
            </div>
          </div>
        </div>

        {/* Exam List Card matching Image 3 */}
        <div className="bg-white rounded-3xl p-6 md:p-8 border border-slate-100 shadow-sm">
          <div className="flex items-center gap-2.5 mb-6">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <FileText size={18} />
            </div>
            <h3 className="text-xl font-bold text-slate-800 m-0">
              Danh sách bài thi ({exams.length})
            </h3>
          </div>

          {exams.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              Lộ trình này hiện chưa có bài thi nào.
            </div>
          ) : (
            <div className="space-y-4">
              {exams
                .sort(
                  (a: any, b: any) =>
                    (a.orderIndex ?? a.curriculumExam?.orderIndex ?? 0) -
                    (b.orderIndex ?? b.curriculumExam?.orderIndex ?? 0)
                )
                .map((ep: any, idx: number) => {
                  const exam = ep.exam;
                  const examId = ep.examId || exam?.id;
                  const examTitle = exam?.title || exam?.code || `Bài thi ${idx + 1}`;
                  const isRequired = ep.isRequired ?? ep.curriculumExam?.isRequired ?? true;
                  const examType = exam?.examType ?? ep.examType ?? "practice";
                  const isExamType = examType === "exam";
                  const timeLimitMinutes = exam?.timeLimitSeconds
                    ? Math.ceil(exam.timeLimitSeconds / 60)
                    : null;
                  const questionCount =
                    exam?.questionsCount ??
                    exam?.questionCount ??
                    exam?.questions?.length ??
                    exam?.examQuestions?.length ??
                    (ep.firstAttemptResult?.maxScore
                      ? Math.trunc(Number(ep.firstAttemptResult.maxScore))
                      : null);
                  const bestPctVal = parseFloat(
                    ep.bestPercentage ?? ep.bestScorePct ?? ep.bestScore ?? "0"
                  );
                  const officialPct = officialExamPercentage(ep);
                  const attemptsCount =
                    ep.attemptsCount ?? ep.attemptCount ?? ep.attempts?.length ?? 0;
                  const isMastered = Boolean(ep.mastered ?? (bestPctVal >= 100));
                  // isCompleted: đã mastered (100%) hoặc đã "finished" (task done theo backend)
                  const isCompleted =
                    isMastered ||
                    bestPctVal >= 100 ||
                    ep.status === "finished";
                  const requiresRemediation =
                    ep.requiresRemediation ?? (!isMastered && attemptsCount >= 1);
                  const startKey = `${curriculumId}:${examId}`;
                  const isStarting = startingId === startKey;

                  return (
                    <div
                      key={examId || idx}
                      className="bg-white rounded-2xl p-4 md:p-5 border border-slate-100 shadow-xs hover:shadow-md transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
                    >
                      {/* Left + Middle: Index + Title + Meta row */}
                      <div className="flex items-start sm:items-center gap-3 sm:gap-4 flex-1 min-w-0">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm sm:text-base shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors mt-0.5 sm:mt-0">
                          {idx + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <Tooltip title={examTitle} placement="topLeft">
                            <h4 className="font-bold text-slate-800 text-sm sm:text-base leading-snug truncate mb-1">
                              {examTitle}
                            </h4>
                          </Tooltip>
                          <div className="flex items-center gap-1.5 sm:gap-3 text-xs text-slate-500 flex-wrap">
                            <span className="flex items-center gap-1 font-medium">
                              <Clock size={12} className="text-slate-400" />
                              {timeLimitMinutes ? `${timeLimitMinutes} phút` : "Tự do"}
                            </span>
                            {questionCount != null && questionCount > 0 && (
                              <span className="flex items-center gap-1 font-medium">
                                <FileText size={12} className="text-slate-400" />
                                {questionCount} câu hỏi
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold ${
                                isRequired
                                  ? "bg-rose-50 text-rose-600"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {isRequired ? "Bắt buộc" : "Tùy chọn"}
                            </span>
                            <Tag
                              color={isExamType ? "purple" : "blue"}
                              className="rounded-full border-none text-[10px] px-2 m-0 font-semibold"
                            >
                              {isExamType ? "Kiểm tra" : "Ôn tập"}
                            </Tag>
                            {isCompleted ? (
                              <Tag
                                color="green"
                                className="rounded-full border-none text-[10px] px-2 m-0 font-bold"
                              >
                                Đã hoàn thành (100%)
                              </Tag>
                            ) : requiresRemediation ? (
                              <Tag
                                color="volcano"
                                className="rounded-full border-none text-[10px] px-2 m-0 font-bold"
                              >
                                Cần làm lại câu sai
                              </Tag>
                            ) : attemptsCount > 0 ? (
                              <Tag
                                color="orange"
                                className="rounded-full border-none text-[10px] px-2 m-0 font-bold"
                              >
                                Đang làm dở
                              </Tag>
                            ) : null}
                            {attemptsCount > 0 && (
                              <Tooltip
                                title={
                                  isExamType
                                    ? officialPct == null ? "Chưa có điểm lượt thi đầu" : `Điểm lượt thi đầu: ${(officialPct / 10).toFixed(1)} / 10 đ (Đạt ${officialPct.toFixed(0)}%)`
                                    : `Tiến độ: ${bestPctVal.toFixed(0)}%`
                                }
                              >
                                <span className="text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                                  {isExamType ? officialPct == null ? "Chưa có điểm" : `${(officialPct / 10).toFixed(1)} đ` : `${bestPctVal.toFixed(0)}%`}
                                </span>
                              </Tooltip>
                            )}
                            {attemptsCount > 0 && (
                              <span className="text-slate-400 text-[11px]">
                                ({attemptsCount} lần)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div className="w-full sm:w-auto flex items-center justify-end sm:justify-start gap-2 pt-2 sm:pt-0 border-t border-slate-50 sm:border-0 shrink-0">
                        {attemptsCount > 0 && (
                          <Tooltip title={ep.lastAttemptId ? "Xem bài làm gần nhất" : "Lịch sử làm bài"}>
                            <Button
                              size="middle"
                              icon={<HistoryOutlined />}
                              onClick={() => {
                                if (ep.lastAttemptId) {
                                  navigate(`/exam/${ep.lastAttemptId}`);
                                } else {
                                  message.info(`Đã làm ${attemptsCount} lượt, điểm cao nhất: ${bestPctVal.toFixed(0)}%`);
                                }
                              }}
                              className="rounded-xl border-slate-200 text-slate-600 hover:text-indigo-600 h-9 px-3 shrink-0"
                            >
                              <span className="sm:hidden text-xs font-semibold">Lịch sử</span>
                            </Button>
                          </Tooltip>
                        )}
                        {isCompleted && (
                          <Tooltip title="Làm lại toàn bộ đề">
                            <Button
                              size="middle"
                              icon={<RotateCcw size={14} />}
                              loading={isStarting}
                              onClick={() => handleStartCurriculumExam(curriculumId, examId, true)}
                              className="rounded-xl border-blue-200 text-blue-600 hover:bg-blue-50 h-9 px-3 shrink-0 font-semibold text-xs"
                            >
                              Ôn tập lại
                            </Button>
                          </Tooltip>
                        )}
                        <Button
                          type="primary"
                          icon={<PlayCircleOutlined />}
                          loading={isStarting}
                          onClick={() => {
                            if (isCompleted && ep.lastAttemptId) {
                              navigate(`/exam/${ep.lastAttemptId}`);
                            } else {
                              handleStartCurriculumExam(curriculumId, examId);
                            }
                          }}
                          className={`rounded-xl font-semibold text-xs sm:text-sm h-9 px-4 flex-1 sm:flex-initial flex items-center justify-center gap-1.5 ${
                            isCompleted
                              ? "bg-emerald-600 hover:bg-emerald-500"
                              : "bg-indigo-600 hover:bg-indigo-500"
                          }`}
                        >
                          {isCompleted
                            ? "Xem bài làm"
                            : requiresRemediation
                            ? "Làm lại câu sai"
                            : attemptsCount > 0
                            ? "Làm tiếp"
                            : "Làm bài ngay"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ==================== MAIN RENDER ====================
  return (
    <ConfigProvider
      theme={{
        token: { borderRadius: 12, colorPrimary: "#4f46e5", fontFamily: "Inter, system-ui, -apple-system, sans-serif" },
      }}
    >
      <div className="min-h-screen bg-slate-50/50 py-4 sm:py-6 px-2.5 sm:px-6">
        <Spin spinning={false} size="large">
          <div className="max-w-[1100px] mx-auto space-y-4 sm:space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white border border-slate-100 p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-sm">
              <div>
                <Title level={2} className="!mb-0.5 !text-slate-800 font-extrabold tracking-tight flex items-center gap-2 !text-xl sm:!text-2xl">
                  <BookOpen size={22} className="text-indigo-600 shrink-0" />
                  <span>Bài học của tôi</span>
                </Title>
                <Text className="text-slate-500 text-xs sm:text-sm">
                  Bài thi được giao và lộ trình học từ giáo viên / lớp học
                </Text>
              </div>
              <Button icon={<ReloadOutlined />} onClick={loadAll}
                className="self-end sm:self-auto rounded-xl border-slate-200 text-slate-600 hover:border-indigo-400 hover:text-indigo-600 text-xs sm:text-sm">
                Làm mới
              </Button>
            </div>

            {/* Summary stats */}
            <Row gutter={[12, 12]}>
              <Col xs={12} md={6}>
                <Card className="rounded-2xl border-slate-100 bg-indigo-50 text-center" bodyStyle={{ padding: "14px 10px" }}>
                  <Statistic
                    title={<span className="text-indigo-600 text-xs font-semibold">Bài thi được giao</span>}
                    value={allAssignedExamItems.length}
                    valueStyle={{ color: "#4f46e5", fontSize: 24, fontWeight: 700 }}
                  />
                </Card>
              </Col>
              <Col xs={12} md={6}>
                <Card className="rounded-2xl border-slate-100 bg-purple-50 text-center" bodyStyle={{ padding: "14px 10px" }}>
                  <Statistic
                    title={<span className="text-purple-600 text-xs font-semibold">Lộ trình học</span>}
                    value={curriculumItems.length}
                    valueStyle={{ color: "#7c3aed", fontSize: 24, fontWeight: 700 }}
                  />
                </Card>
              </Col>
              <Col xs={12} md={6}>
                <Card className="rounded-2xl border-slate-100 bg-emerald-50 text-center" bodyStyle={{ padding: "14px 10px" }}>
                  <Statistic
                    title={<span className="text-emerald-600 text-xs font-semibold">Tổng lượt làm</span>}
                    value={examAssignments.reduce((sum: number, r: any) => sum + (r.attempts?.length ?? r.summary?.attemptsCount ?? 0), 0)}
                    valueStyle={{ color: "#10b981", fontSize: 24, fontWeight: 700 }}
                  />
                </Card>
              </Col>
              <Col xs={12} md={6}>
                <Card className="rounded-2xl border-slate-100 bg-amber-50 text-center" bodyStyle={{ padding: "14px 10px" }}>
                  <Statistic
                    title={<span className="text-amber-600 text-xs font-semibold">Giáo trình hoàn thành</span>}
                    value={curriculumItems.filter((r: any) => parseFloat(r.progressPercentage ?? "0") >= 100).length}
                    valueStyle={{ color: "#f59e0b", fontSize: 24, fontWeight: 700 }}
                  />
                </Card>
              </Col>
            </Row>

            {/* Responsive Tabs: On mobile use 2-column switcher, on desktop use antd Tabs */}
            {isMobile ? (
              <div className="space-y-3">
                <div className="bg-white rounded-2xl border border-slate-100 p-1.5 shadow-xs">
                  <div className="grid grid-cols-2 p-1 bg-slate-100/90 rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("exam-assignments");
                        setSelectedCurriculumId(null);
                      }}
                      className={`flex items-center justify-center gap-1.5 py-2 px-1.5 rounded-lg text-xs font-bold transition-all ${
                        activeTab === "exam-assignments"
                          ? "bg-white text-indigo-600 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <FileTextOutlined />
                      <span>Bài thi được giao</span>
                      <Badge count={allAssignedExamItems.length} style={{ backgroundColor: "#4f46e5" }} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("curriculums")}
                      className={`flex items-center justify-center gap-1.5 py-2 px-1.5 rounded-lg text-xs font-bold transition-all ${
                        activeTab === "curriculums"
                          ? "bg-white text-purple-600 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <BookOutlined />
                      <span>Lộ trình học</span>
                      <Badge count={curriculumItems.length} style={{ backgroundColor: "#7c3aed" }} />
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden p-3 sm:p-6">
                  {activeTab === "exam-assignments" ? (
                    <PagedCollection
                      loading={examList.loading}
                      hasData={allAssignedExamItems.length > 0}
                      variant="list"
                      footer={filteredAssignedExams.length > 0 && (
                        <div className="px-3 sm:px-5 py-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 bg-slate-50/50">
                          <span className="text-xs text-slate-500 font-medium">
                            Hiển thị <strong>{Math.min((examList.pagination.current - 1) * pageSize + 1, examList.total)}</strong> - <strong>{Math.min(examList.pagination.current * pageSize, examList.total)}</strong> trên <strong>{examList.total}</strong> bài thi
                          </span>
                          <Pagination
                            current={examList.pagination.current}
                            pageSize={pageSize}
                            total={examList.total}
                            onChange={examList.pagination.onChange}
                            showSizeChanger={false}
                            size="small"
                          />
                        </div>
                      )}
                    >
                      {renderExamAssignments()}
                    </PagedCollection>
                  ) : (
                    <PagedCollection
                      loading={curriculumList.loading}
                      hasData={curriculumItems.length > 0}
                      variant="list"
                      footer={!selectedCurriculumId && curriculumList.total > 8 && (
                        <Pagination {...curriculumList.pagination} showSizeChanger={false} className="mt-6 text-center" />
                      )}
                    >
                      {renderCurriculums()}
                    </PagedCollection>
                  )}
                </div>
              </div>
            ) : (
              <Tabs
                activeKey={activeTab}
                onChange={(key) => {
                  setActiveTab(key);
                  if (key !== "curriculums") {
                    setSelectedCurriculumId(null);
                  }
                }}
                type="card"
                size="large"
                className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden"
                tabBarStyle={{ padding: "16px 16px 0", background: "white", marginBottom: 0 }}
                items={[
                  {
                    key: "exam-assignments",
                    label: (
                      <span className="flex items-center gap-2 px-2">
                        <FileTextOutlined />
                        <span>Bài thi được giao</span>
                        <Badge count={allAssignedExamItems.length} style={{ backgroundColor: "#4f46e5" }} />
                      </span>
                    ),
                    children: <div className="p-6"><PagedCollection loading={examList.loading} hasData={allAssignedExamItems.length > 0} variant="list" footer={filteredAssignedExams.length > 0 && (
                      <div className="px-5 py-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 bg-slate-50/50">
                        <span className="text-xs text-slate-500 font-medium">
                          Hiển thị{" "}
                          <strong>
                            {Math.min((examList.pagination.current - 1) * pageSize + 1, examList.total)}
                          </strong>{" "}
                          -{" "}
                          <strong>
                            {Math.min(examList.pagination.current * pageSize, examList.total)}
                          </strong>{" "}
                          trên <strong>{examList.total}</strong> bài thi
                        </span>
                        <Pagination
                          current={examList.pagination.current}
                          pageSize={pageSize}
                          total={examList.total}
                          onChange={examList.pagination.onChange}
                          showSizeChanger={false}
                          size="small"
                        />
                      </div>
                    )}>{renderExamAssignments()}</PagedCollection></div>,
                  },
                  {
                    key: "curriculums",
                    label: (
                      <span className="flex items-center gap-2 px-2">
                        <BookOutlined />
                        <span>Lộ trình học</span>
                        <Badge count={curriculumItems.length} style={{ backgroundColor: "#7c3aed" }} />
                      </span>
                    ),
                    children: <div className="p-6"><PagedCollection loading={curriculumList.loading} hasData={curriculumItems.length > 0} variant="list" footer={!selectedCurriculumId && curriculumList.total > 8 && <Pagination {...curriculumList.pagination} showSizeChanger={false} className="mt-6 text-center" />}>{renderCurriculums()}</PagedCollection></div>,
                  },
                ]}
              />
            )}
          </div>
        </Spin>
      </div>

      {/* History Modal */}
      <AttemptHistoryModal
        assignmentStudentId={historyAssignmentStudentId}
        examId={historyExamId}
        title={historyTitle}
        open={!!historyAssignmentStudentId}
        onClose={() => { setHistoryAssignmentStudentId(null); setHistoryExamId(null); setHistoryTitle(undefined); }}
      />
    </ConfigProvider>
  );
}
