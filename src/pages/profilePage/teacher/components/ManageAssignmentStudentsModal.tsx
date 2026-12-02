import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Input,
  Modal,
  Popconfirm,
  Segmented,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  SearchOutlined,
  TeamOutlined,
  UserAddOutlined,
  UserDeleteOutlined,
} from "@ant-design/icons";
import { ServerSelect } from "../../../../components/ServerSelect";
import { teacherLearningService } from "../../../../services/teacherLearningService";
import { apiClient, getErrorMessage, unwrapList } from "../../../../services/apiClient";
import { ApiEnvelope, ApiError } from "../../../../types/api";

const { Text } = Typography;

type StatusFilter = "all" | "assigned" | "in_progress" | "finished";
export type AssignmentTargetType = "exam" | "curriculum";

interface ManageAssignmentStudentsModalProps {
  assignmentId: string | null;
  assignmentType?: AssignmentTargetType;
  open: boolean;
  onClose: () => void;
  onUpdated?: (assignment: any) => void;
  centerId?: string;
}

function getStudentId(item: any): string {
  return item?.studentId || item?.student?.id || item?.id || "";
}

function getStudentName(item: any): string {
  return (
    item?.student?.user?.fullName ||
    item?.student?.fullName ||
    item?.user?.fullName ||
    item?.fullName ||
    item?.studentName ||
    item?.student?.code ||
    getStudentId(item) ||
    "—"
  );
}

function getStudentCode(item: any): string | undefined {
  return (
    item?.student?.user?.code ||
    item?.student?.code ||
    item?.user?.code ||
    item?.code ||
    undefined
  );
}

function getStatusOrder(status?: string): number {
  if (status === "assigned") return 0;
  if (status === "in_progress") return 1;
  if (status === "finished") return 2;
  return 0;
}

function renderStudentStatusTag(status?: string) {
  if (status === "finished") {
    return (
      <Tag color="green" className="rounded-full border-none text-xs font-semibold m-0">
        Đã hoàn thành
      </Tag>
    );
  }
  if (status === "in_progress") {
    return (
      <Tag color="blue" className="rounded-full border-none text-xs font-semibold m-0">
        Đang làm
      </Tag>
    );
  }
  return (
    <Tag color="default" className="rounded-full border-none text-xs font-semibold m-0">
      Chưa bắt đầu
    </Tag>
  );
}

export function ManageAssignmentStudentsModal({
  assignmentId,
  assignmentType = "exam",
  open,
  onClose,
  onUpdated,
  centerId,
}: ManageAssignmentStudentsModalProps) {
  const isCurriculum = assignmentType === "curriculum";
  const assignmentApi = isCurriculum
    ? teacherLearningService.curriculumAssignments
    : teacherLearningService.examAssignments;
  const itemLabel = isCurriculum ? "giáo trình" : "bài thi";

  const [loading, setLoading] = useState(false);
  const [assignment, setAssignment] = useState<any | null>(null);
  const [selectedToAdd, setSelectedToAdd] = useState<string[]>([]);
  const [selectedToRemove, setSelectedToRemove] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [addingAllClass, setAddingAllClass] = useState(false);
  const [removingIds, setRemovingIds] = useState<string[]>([]);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);

  const loadAssignment = useCallback(async () => {
    if (!assignmentId) return;
    setLoading(true);
    try {
      const data = await assignmentApi.get(assignmentId);
      setAssignment(data);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải danh sách học sinh của lượt giao"));
    } finally {
      setLoading(false);
    }
  }, [assignmentId, assignmentApi]);

  useEffect(() => {
    if (open && assignmentId) {
      setSelectedToAdd([]);
      setSelectedToRemove([]);
      setSearchText("");
      setStatusFilter("all");
      setConflictNotice(null);
      void loadAssignment();
    } else if (!open) {
      setAssignment(null);
      setSelectedToAdd([]);
      setSelectedToRemove([]);
      setSearchText("");
      setStatusFilter("all");
      setConflictNotice(null);
    }
  }, [open, assignmentId, loadAssignment]);

  const students: any[] = useMemo(() => {
    const raw = Array.isArray(assignment?.students) ? [...assignment.students] : [];
    return raw.sort((a, b) => {
      const orderDiff = getStatusOrder(a.status) - getStatusOrder(b.status);
      if (orderDiff !== 0) return orderDiff;
      return getStudentName(a).localeCompare(getStudentName(b), "vi");
    });
  }, [assignment]);

  const statusCounts = useMemo(() => {
    const counts = { assigned: 0, in_progress: 0, finished: 0 };
    for (const s of students) {
      if (s.status === "finished") counts.finished += 1;
      else if (s.status === "in_progress") counts.in_progress += 1;
      else counts.assigned += 1;
    }
    return counts;
  }, [students]);

  const filteredStudents = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter !== "all") {
        const normalizedStatus =
          s.status === "finished" || s.status === "in_progress" ? s.status : "assigned";
        if (normalizedStatus !== statusFilter) return false;
      }
      if (!keyword) return true;
      const name = getStudentName(s).toLowerCase();
      const code = (getStudentCode(s) || "").toLowerCase();
      return name.includes(keyword) || code.includes(keyword);
    });
  }, [students, statusFilter, searchText]);

  const assignedStudentIds = useMemo(
    () => students.map(getStudentId).filter(Boolean),
    [students],
  );

  const isCancelled = assignment?.status === "cancelled";

  const studentSelectQuery = useMemo(() => {
    const query: Record<string, unknown> = { roleCode: "student" };
    if (assignment?.classId) {
      query.classId = assignment.classId;
    } else if (centerId && centerId !== "all") {
      query.centerId = centerId;
    }
    return query;
  }, [assignment?.classId, centerId]);

  const submitAddStudents = async (studentIds: string[]) => {
    if (!assignmentId || studentIds.length === 0) return;
    const uniqueIds = Array.from(new Set(studentIds));
    const res = (await assignmentApi.addStudents(assignmentId, uniqueIds)) as {
      added: number;
      reactivated: number;
      skipped: number;
      alreadyEnrolledStudentIds?: string[];
      assignment: any;
    };
    const alreadyEnrolledCount = Array.isArray(res.alreadyEnrolledStudentIds)
      ? res.alreadyEnrolledStudentIds.length
      : 0;
    const parts: string[] = [];
    if (res.added > 0) parts.push(`thêm mới ${res.added}`);
    if (res.reactivated > 0) parts.push(`giao lại ${res.reactivated}`);
    if (res.skipped > 0) parts.push(`bỏ qua ${res.skipped} đã có trong lượt giao`);
    if (alreadyEnrolledCount > 0) {
      parts.push(`${alreadyEnrolledCount} học sinh đã có giáo trình này, bỏ qua`);
    }

    if (res.added === 0 && res.reactivated === 0 && alreadyEnrolledCount > 0) {
      message.info(`${alreadyEnrolledCount} học sinh đã có giáo trình này (từ lớp hoặc lượt giao khác), bỏ qua.`);
    } else {
      message.success(
        parts.length > 0
          ? `Cập nhật học sinh thành công: ${parts.join(", ")}.`
          : "Đã cập nhật danh sách học sinh.",
      );
    }
    setConflictNotice(null);
    if (res.assignment) {
      setAssignment(res.assignment);
      onUpdated?.(res.assignment);
    } else {
      await loadAssignment();
    }
  };

  const handleAddStudents = async () => {
    if (!assignmentId || selectedToAdd.length === 0) return;
    setAdding(true);
    try {
      await submitAddStudents(selectedToAdd);
      setSelectedToAdd([]);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể thêm học sinh vào lượt giao"));
    } finally {
      setAdding(false);
    }
  };

  const handleAddAllMissingClassStudents = async () => {
    if (!assignmentId || !assignment?.classId) return;
    setAddingAllClass(true);
    try {
      const assignedSet = new Set(assignedStudentIds);
      const missingIds: string[] = [];
      for (let page = 1; ; page++) {
        const res = unwrapList(
          await apiClient.get<ApiEnvelope<any[]>>("/users", {
            params: { roleCode: "student", classId: assignment.classId, page, limit: 100 },
          }),
        );
        for (const row of res.data) {
          const sid = row.student?.id || row.studentProfile?.id || row.id;
          if (sid && !assignedSet.has(sid)) {
            missingIds.push(sid);
          }
        }
        if (!res.data.length || !res.meta || page >= res.meta.totalPages) break;
      }

      if (missingIds.length === 0) {
        message.info("Tất cả học sinh đang học lớp này đã có trong lượt giao.");
        return;
      }

      await submitAddStudents(missingIds);
      setSelectedToAdd([]);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể thêm toàn bộ học sinh mới của lớp"));
    } finally {
      setAddingAllClass(false);
    }
  };

  const handleRemoveStudents = async (studentIds: string[]) => {
    if (!assignmentId || studentIds.length === 0) return;
    const uniqueIds = Array.from(new Set(studentIds));
    setRemovingIds(uniqueIds);
    setConflictNotice(null);
    try {
      const res = await assignmentApi.removeStudents(
        assignmentId,
        uniqueIds,
      );
      message.success(`Đã bớt ${res.removed} học sinh khỏi lượt giao.`);
      setSelectedToRemove((prev) => prev.filter((id) => !uniqueIds.includes(id)));
      if (res.assignment) {
        setAssignment(res.assignment);
        onUpdated?.(res.assignment);
      } else {
        await loadAssignment();
      }
    } catch (err) {
      const errMsg = getErrorMessage(err, "Không thể bớt học sinh khỏi lượt giao");
      message.error(errMsg);
      const apiErr = err as ApiError;
      if (apiErr?.errorCode === "STUDENT_HAS_ATTEMPTS") {
        const blockedIds: string[] = Array.isArray((apiErr.details as any)?.studentIds)
          ? (apiErr.details as any).studentIds.map(String)
          : [];
        if (blockedIds.length > 0) {
          const blockedSet = new Set(blockedIds);
          setSelectedToRemove((prev) => prev.filter((id) => !blockedSet.has(id)));
          setConflictNotice(
            `${errMsg} Đã tự động bỏ chọn các học sinh này — bạn có thể bấm bớt lại những học sinh còn lại.`,
          );
        } else {
          setSelectedToRemove([]);
        }
        await loadAssignment();
      }
    } finally {
      setRemovingIds([]);
    }
  };

  // Quick-select all removable ("assigned") students while keeping at least 1 student in the assignment
  const removableStudentIds = useMemo(
    () =>
      students
        .filter((s) => s.status === "assigned")
        .map(getStudentId)
        .filter(Boolean),
    [students],
  );

  const maxRemovableCount = Math.max(0, students.length - 1);

  const handleQuickSelectRemovable = () => {
    if (removableStudentIds.length === 0 || maxRemovableCount === 0) return;
    const targetIds = removableStudentIds.slice(0, maxRemovableCount);
    setSelectedToRemove(targetIds);
    if (removableStudentIds.length > maxRemovableCount) {
      message.info(
        `Đã chọn ${targetIds.length}/${removableStudentIds.length} học sinh chưa bắt đầu (giữ lại tối thiểu 1 học sinh).`,
      );
    }
  };

  const wouldRemoveAll =
    selectedToRemove.length > 0 && selectedToRemove.length >= students.length;

  const columns = [
    {
      title: "Học sinh",
      key: "student",
      render: (_: any, record: any) => {
        const name = getStudentName(record);
        const code = getStudentCode(record);
        return (
          <div className="min-w-0">
            <div className="font-semibold text-slate-800 truncate">{name}</div>
            {code && <div className="text-xs text-slate-400">@{code}</div>}
          </div>
        );
      },
    },
    {
      title: "Trạng thái làm bài",
      dataIndex: "status",
      key: "status",
      width: 145,
      align: "center" as const,
      render: (status: string) => renderStudentStatusTag(status),
    },
    {
      title: "Thao tác",
      key: "action",
      width: 90,
      align: "center" as const,
      render: (_: any, record: any) => {
        const sid = getStudentId(record);
        const isAssigned = record.status === "assigned";
        const isLastStudent = students.length <= 1;
        const disabled = isCancelled || !isAssigned || isLastStudent;
        const tooltipText = isCancelled
          ? "Lượt giao đã huỷ, không thể sửa danh sách học sinh"
          : !isAssigned
            ? "Học sinh đã bắt đầu làm bài, không thể bớt"
            : isLastStudent
              ? "Không thể bớt hết học sinh. Hãy huỷ lượt giao nếu giao nhầm."
              : "Bớt học sinh khỏi lượt giao";

        if (disabled) {
          return (
            <Tooltip title={tooltipText}>
              <span className="inline-block">
                <Button
                  type="text"
                  size="small"
                  danger
                  disabled
                  icon={<UserDeleteOutlined />}
                >
                  Bớt
                </Button>
              </span>
            </Tooltip>
          );
        }

        return (
          <Popconfirm
            title="Bớt học sinh khỏi lượt giao?"
            description={`Học sinh ${getStudentName(record)} sẽ không còn thấy ${itemLabel} này trong lượt giao.`}
            okText="Bớt"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleRemoveStudents([sid])}
          >
            <Button
              type="text"
              size="small"
              danger
              loading={removingIds.includes(sid)}
              icon={<UserDeleteOutlined />}
            >
              Bớt
            </Button>
          </Popconfirm>
        );
      },
    },
  ];

  const assignmentTitle =
    assignment?.title ||
    (isCurriculum ? assignment?.curriculum?.title : assignment?.exams?.[0]?.exam?.title) ||
    `Quản lý học sinh lượt giao ${itemLabel}`;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Text type="secondary" className="text-xs">
            Chỉ bớt được học sinh &quot;Chưa bắt đầu&quot; và giữ lại tối thiểu 1 học sinh.
          </Text>
          <Button onClick={onClose} className="rounded-xl">
            Đóng
          </Button>
        </div>
      }
      width={760}
      centered
      destroyOnClose
      title={
        <div className="flex items-center gap-2 text-indigo-700 font-bold text-base">
          <TeamOutlined />
          <span className="truncate">Quản lý học sinh — {assignmentTitle}</span>
        </div>
      }
    >
      <Spin spinning={loading}>
        <div className="space-y-4 pt-2">
          {isCancelled && (
            <Alert
              type="warning"
              showIcon
              message="Lượt giao đã huỷ, không thể thêm hoặc bớt học sinh."
              className="rounded-xl"
            />
          )}

          {conflictNotice && (
            <Alert
              type="warning"
              showIcon
              closable
              onClose={() => setConflictNotice(null)}
              message={conflictNotice}
              className="rounded-xl"
            />
          )}

          {!isCancelled && assignment && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                    <UserAddOutlined className="text-indigo-600" />
                    Thêm học sinh vào lượt giao
                  </span>
                  <Tag color={assignment.classId ? "blue" : "purple"} className="rounded-full m-0 text-xs">
                    {assignment.classId
                      ? `Theo lớp${assignment.class?.name ? `: ${assignment.class.name}` : ""}`
                      : "Theo danh sách học sinh"}
                  </Tag>
                </div>
                {assignment.classId && (
                  <Tooltip title="Tự động thêm tất cả học sinh đang học lớp này mà chưa có trong lượt giao">
                    <Button
                      size="small"
                      type="link"
                      icon={<TeamOutlined />}
                      loading={addingAllClass}
                      onClick={handleAddAllMissingClassStudents}
                      className="px-1 font-medium"
                    >
                      Thêm tất cả HS mới của lớp
                    </Button>
                  </Tooltip>
                )}
              </div>
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <ServerSelect
                    endpoint="/users"
                    mode="multiple"
                    maxTagCount="responsive"
                    query={studentSelectQuery}
                    optionValue={(row) => row.student?.id || row.studentProfile?.id || row.id}
                    optionLabel={(row) =>
                      row.code ? `${row.fullName || row.code} @${row.code}` : row.fullName || row.id
                    }
                    excludeValues={assignedStudentIds}
                    value={selectedToAdd}
                    onChange={(vals) =>
                      setSelectedToAdd(Array.isArray(vals) ? vals : vals ? [vals] : [])
                    }
                    placeholder={
                      assignment.classId
                        ? "Tìm học sinh trong lớp chưa được giao bài..."
                        : "Tìm học sinh trong các lớp phụ trách..."
                    }
                    className="w-full rounded-xl"
                    style={{ width: "100%" }}
                    allowClear
                  />
                </div>
                <Button
                  type="primary"
                  icon={<UserAddOutlined />}
                  loading={adding}
                  disabled={selectedToAdd.length === 0}
                  onClick={handleAddStudents}
                  className="rounded-xl font-semibold shrink-0"
                  style={
                    selectedToAdd.length > 0
                      ? { background: "#4f46e5", borderColor: "#4f46e5" }
                      : undefined
                  }
                >
                  Thêm{selectedToAdd.length > 0 ? ` (${selectedToAdd.length})` : ""}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {/* Toolbar: Search + Quick status filter pills */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-slate-700">
                  Danh sách hiện tại ({students.length})
                </span>
                {!isCancelled && removableStudentIds.length > 0 && maxRemovableCount > 0 && (
                  <Button
                    type="link"
                    size="small"
                    className="px-1 text-xs font-medium"
                    onClick={handleQuickSelectRemovable}
                  >
                    Chọn nhanh chưa làm ({Math.min(removableStudentIds.length, maxRemovableCount)})
                  </Button>
                )}
              </div>
              <Input
                allowClear
                size="small"
                prefix={<SearchOutlined className="text-slate-400" />}
                placeholder="Tìm tên hoặc @mã..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="w-56 rounded-lg"
              />
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Segmented
                size="small"
                value={statusFilter}
                onChange={(val) => setStatusFilter(val as StatusFilter)}
                options={[
                  { label: `Tất cả (${students.length})`, value: "all" },
                  { label: `Chưa bắt đầu (${statusCounts.assigned})`, value: "assigned" },
                  { label: `Đang làm (${statusCounts.in_progress})`, value: "in_progress" },
                  { label: `Hoàn thành (${statusCounts.finished})`, value: "finished" },
                ]}
              />
            </div>

            {/* Bulk Action Bar when selecting students to remove */}
            {!isCancelled && selectedToRemove.length > 0 && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200/80">
                <span className="text-xs font-semibold text-rose-700">
                  Đã chọn {selectedToRemove.length} học sinh
                </span>
                <Space size="small">
                  <Button
                    size="small"
                    type="text"
                    onClick={() => setSelectedToRemove([])}
                    className="text-slate-600"
                  >
                    Bỏ chọn
                  </Button>
                  {wouldRemoveAll ? (
                    <Tooltip title="Không thể bớt hết học sinh. Hãy huỷ lượt giao nếu giao nhầm.">
                      <span className="inline-block">
                        <Button size="small" danger type="primary" disabled className="rounded-lg">
                          Bớt ({selectedToRemove.length})
                        </Button>
                      </span>
                    </Tooltip>
                  ) : (
                    <Popconfirm
                      title={`Bớt ${selectedToRemove.length} học sinh đã chọn?`}
                      description={`Các học sinh này sẽ không còn thấy ${itemLabel} trong lượt giao.`}
                      okText="Bớt tất cả đã chọn"
                      cancelText="Hủy"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => handleRemoveStudents(selectedToRemove)}
                    >
                      <Button
                        size="small"
                        danger
                        type="primary"
                        loading={removingIds.length > 0}
                        icon={<UserDeleteOutlined />}
                        className="rounded-lg font-semibold"
                      >
                        Bớt ({selectedToRemove.length})
                      </Button>
                    </Popconfirm>
                  )}
                </Space>
              </div>
            )}

            <Table
              rowKey={(record) => getStudentId(record)}
              dataSource={filteredStudents}
              columns={columns}
              size="small"
              pagination={false}
              scroll={{ y: 300 }}
              locale={{
                emptyText:
                  searchText || statusFilter !== "all"
                    ? "Không có học sinh nào khớp bộ lọc"
                    : "Chưa có học sinh nào trong lượt giao",
              }}
              rowSelection={
                !isCancelled
                  ? {
                    selectedRowKeys: selectedToRemove,
                    preserveSelectedRowKeys: true,
                    onChange: (keys) => setSelectedToRemove(keys.map(String)),
                    getCheckboxProps: (record) => ({
                      disabled: record.status !== "assigned" || students.length <= 1,
                    }),
                  }
                  : undefined
              }
            />
          </div>
        </div>
      </Spin>
    </Modal>
  );
}
