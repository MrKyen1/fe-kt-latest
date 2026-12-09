import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  message,
} from "antd";
import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  FolderOpenOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SendOutlined,
  StopOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { vocabularyService } from "../../../../../services/vocabularyService";
import { getErrorMessage } from "../../../../../services/apiClient";
import { ApiError } from "../../../../../types/api";
import {
  AdminVocabularyTopic,
  VocabularyTopicStatus,
} from "../../../../../types/vocabulary";

interface VocabularyTopicsAdminTabProps {
  onOpenTopic: (topicId: string) => void;
}

export function VocabularyTopicsAdminTab({
  onOpenTopic,
}: VocabularyTopicsAdminTabProps) {
  const [loading, setLoading] = useState(false);
  const [topics, setTopics] = useState<AdminVocabularyTopic[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<VocabularyTopicStatus | undefined>();
  const [activeFilter, setActiveFilter] = useState<boolean>(true);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<AdminVocabularyTopic | null>(null);
  const [savingTopic, setSavingTopic] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [form] = Form.useForm();

  const loadTopics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await vocabularyService.admin.listTopics({
        page,
        limit,
        search: search || undefined,
        status: statusFilter,
        isActive: activeFilter,
        sortBy: "updatedAt",
        sortOrder: "desc",
      });
      setTopics(res.data ?? []);
      setTotal(res.meta?.total ?? res.data?.length ?? 0);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải danh sách khóa từ vựng"));
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, statusFilter, activeFilter]);

  useEffect(() => {
    void loadTopics();
  }, [loadTopics]);

  const openCreateModal = () => {
    setEditingTopic(null);
    form.resetFields();
    setFormModalOpen(true);
  };

  const openEditModal = (topic: AdminVocabularyTopic) => {
    setEditingTopic(topic);
    form.setFieldsValue({
      title: topic.title,
      description: topic.description ?? "",
    });
    setFormModalOpen(true);
  };

  const handleSaveTopic = async () => {
    try {
      const values = await form.validateFields();
      setSavingTopic(true);
      if (editingTopic) {
        await vocabularyService.admin.updateTopic(editingTopic.id, {
          title: values.title.trim(),
          description: values.description?.trim() || null,
        });
        message.success("Đã cập nhật khóa từ vựng!");
      } else {
        const created = await vocabularyService.admin.createTopic({
          title: values.title.trim(),
          description: values.description?.trim() || undefined,
        });
        message.success("Đã tạo khóa từ vựng mới!");
        setFormModalOpen(false);
        onOpenTopic(created.id);
        return;
      }
      setFormModalOpen(false);
      await loadTopics();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(getErrorMessage(err, "Không thể lưu khóa từ vựng"));
    } finally {
      setSavingTopic(false);
    }
  };

  const handlePublish = async (topic: AdminVocabularyTopic) => {
    setActionId(topic.id);
    try {
      await vocabularyService.admin.publishTopic(topic.id);
      message.success(`Đã xuất bản khóa "${topic.title}"!`);
      await loadTopics();
    } catch (err) {
      if (err instanceof ApiError && err.errorCode === "VOCABULARY_TOPIC_NOT_READY") {
        const d = (err.details as any) ?? {};
        Modal.warning({
          title: "Chưa thể xuất bản khóa từ vựng",
          content: (
            <div className="space-y-2 text-sm pt-2">
              <p className="m-0">{err.message}</p>
              <ul className="pl-5 m-0 space-y-1 text-slate-600">
                {d.incompleteCount > 0 && <li>Còn thiếu thông tin: <b>{d.incompleteCount}</b> từ</li>}
                {d.unreviewedCount > 0 && <li>Chưa duyệt nội dung AI: <b>{d.unreviewedCount}</b> từ</li>}
                {d.generatingCount > 0 && <li>Đang chờ AI tạo: <b>{d.generatingCount}</b> từ</li>}
              </ul>
            </div>
          ),
          okText: "Mở chi tiết khóa",
          onOk: () => onOpenTopic(topic.id),
        });
      } else {
        message.error(getErrorMessage(err, "Không thể xuất bản khóa từ vựng"));
      }
    } finally {
      setActionId(null);
    }
  };

  const handleUnpublish = async (topic: AdminVocabularyTopic) => {
    setActionId(topic.id);
    try {
      await vocabularyService.admin.unpublishTopic(topic.id);
      message.success(`Đã gỡ xuất bản khóa "${topic.title}".`);
      await loadTopics();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể gỡ xuất bản khóa"));
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (topic: AdminVocabularyTopic) => {
    setActionId(topic.id);
    try {
      await vocabularyService.admin.deleteTopic(topic.id, false);
      message.success(`Đã ngừng khóa "${topic.title}".`);
      await loadTopics();
    } catch (err) {
      if (err instanceof ApiError && err.errorCode === "CONFIRM_REQUIRED") {
        Modal.confirm({
          title: `Xác nhận ngừng khóa "${topic.title}"?`,
          content: <span className="text-sm">{err.message}</span>,
          okText: "Ngừng khóa",
          okButtonProps: { danger: true },
          cancelText: "Huỷ",
          onOk: async () => {
            await vocabularyService.admin.deleteTopic(topic.id, true);
            message.success(`Đã ngừng khóa "${topic.title}".`);
            await loadTopics();
          },
        });
      } else {
        message.error(getErrorMessage(err, "Không thể ngừng khóa từ vựng"));
      }
    } finally {
      setActionId(null);
    }
  };

  const handleReactivate = async (topic: AdminVocabularyTopic) => {
    setActionId(topic.id);
    try {
      await vocabularyService.admin.reactivateTopic(topic.id);
      message.success(`Đã kích hoạt lại khóa "${topic.title}".`);
      await loadTopics();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể kích hoạt lại khóa"));
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter & Action Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 flex flex-wrap lg:flex-nowrap items-center gap-2.5">
        <div className="w-full sm:flex-1 sm:min-w-[180px]">
          <Input
            allowClear
            placeholder="Tìm kiếm theo tên khóa..."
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
          placeholder="Trạng thái xuất bản"
          value={statusFilter}
          onChange={(v) => {
            setPage(1);
            setStatusFilter(v);
          }}
          options={[
            { value: "draft", label: "Nháp" },
            { value: "published", label: "Đã xuất bản" },
          ]}
          className="w-full sm:w-44 shrink-0 text-sm"
        />

        <Select
          value={activeFilter ? "active" : "inactive"}
          onChange={(v) => {
            setPage(1);
            setActiveFilter(v === "active");
          }}
          options={[
            { value: "active", label: "Đang hoạt động" },
            { value: "inactive", label: "Đã ngừng" },
          ]}
          className="w-full sm:w-40 shrink-0 text-sm"
        />

        <Button
          icon={<ReloadOutlined />}
          onClick={loadTopics}
          loading={loading}
          className="rounded-xl text-sm shrink-0"
        >
          Làm mới
        </Button>

        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={openCreateModal}
          className="rounded-xl text-sm font-medium shrink-0"
          style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
        >
          Tạo khóa mới
        </Button>
      </div>

      {/* Topics Table */}
      <Card className="rounded-2xl border-slate-200/80 shadow-2xs">
        <Table<AdminVocabularyTopic>
          rowKey="id"
          loading={loading}
          dataSource={topics}
          scroll={{ x: 840 }}
          locale={{ emptyText: "Chưa có khóa từ vựng nào" }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            onChange: (p, s) => {
              setPage(p);
              setLimit(s);
            },
          }}
          columns={[
            {
              title: "Tên khóa",
              key: "title",
              render: (_, r) => (
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenTopic(r.id)}
                    className="text-left text-sm font-semibold text-indigo-700 hover:text-indigo-900 bg-transparent border-0 p-0 cursor-pointer"
                  >
                    {r.title}
                  </button>
                  {r.description && (
                    <div className="text-sm text-slate-500 line-clamp-1">{r.description}</div>
                  )}
                </div>
              ),
            },
            {
              title: "Trạng thái",
              key: "status",
              width: 140,
              render: (_, r) =>
                !r.isActive ? (
                  <Tag color="default" className="m-0 rounded-full border-none text-sm">
                    Đã ngừng
                  </Tag>
                ) : r.status === "published" ? (
                  <Tag
                    color="success"
                    icon={<CheckCircleOutlined />}
                    className="m-0 rounded-full border-none text-sm"
                  >
                    Đã xuất bản
                  </Tag>
                ) : (
                  <Tag color="warning" className="m-0 rounded-full border-none text-sm">
                    Nháp
                  </Tag>
                ),
            },
            {
              title: "Tiến độ từ vựng",
              key: "counts",
              width: 280,
              render: (_, r) => (
                <Space size={6} wrap>
                  <Tag className="m-0 rounded-full border-none text-sm">
                    Tổng: {r.counts.total}
                  </Tag>
                  <Tag color="success" className="m-0 rounded-full border-none text-sm">
                    Sẵn sàng: {r.counts.ready}
                  </Tag>
                  {r.counts.incomplete > 0 && (
                    <Tag color="orange" className="m-0 rounded-full border-none text-sm">
                      Thiếu: {r.counts.incomplete}
                    </Tag>
                  )}
                  {r.counts.unreviewed > 0 && (
                    <Tag color="purple" className="m-0 rounded-full border-none text-sm">
                      Chưa duyệt: {r.counts.unreviewed}
                    </Tag>
                  )}
                  {r.counts.generating > 0 && (
                    <Tag color="processing" className="m-0 rounded-full border-none text-sm">
                      Đang tạo AI: {r.counts.generating}
                    </Tag>
                  )}
                  {r.counts.failed > 0 && (
                    <Tag color="error" className="m-0 rounded-full border-none text-sm">
                      Lỗi: {r.counts.failed}
                    </Tag>
                  )}
                </Space>
              ),
            },
            {
              title: "Cập nhật",
              dataIndex: "updatedAt",
              key: "updatedAt",
              width: 135,
              render: (v) => (
                <span className="text-sm text-slate-500">
                  {v ? dayjs(v).format("HH:mm DD/MM/YY") : "—"}
                </span>
              ),
            },
            {
              title: "Thao tác",
              key: "actions",
              width: 230,
              render: (_, r) => (
                <Space size={4} wrap>
                  <Tooltip title="Quản lý từ trong khóa">
                    <Button
                      size="small"
                      type="primary"
                      ghost
                      icon={<FolderOpenOutlined />}
                      onClick={() => onOpenTopic(r.id)}
                      className="rounded-lg text-sm"
                    >
                      Mở khóa
                    </Button>
                  </Tooltip>

                  <Tooltip title="Sửa tên / mô tả">
                    <Button
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => openEditModal(r)}
                      className="rounded-lg"
                    />
                  </Tooltip>

                  {r.isActive ? (
                    <>
                      {r.status === "draft" ? (
                        <Tooltip title="Xuất bản khóa">
                          <Button
                            size="small"
                            type="default"
                            icon={<SendOutlined />}
                            loading={actionId === r.id}
                            onClick={() => void handlePublish(r)}
                            className="rounded-lg text-emerald-700 border-emerald-200"
                          />
                        </Tooltip>
                      ) : (
                        <Tooltip title="Gỡ xuất bản">
                          <Button
                            size="small"
                            icon={<StopOutlined />}
                            loading={actionId === r.id}
                            onClick={() => void handleUnpublish(r)}
                            className="rounded-lg text-amber-700 border-amber-200"
                          />
                        </Tooltip>
                      )}

                      <Tooltip title="Ngừng khóa">
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          loading={actionId === r.id}
                          onClick={() => void handleDelete(r)}
                          className="rounded-lg"
                        />
                      </Tooltip>
                    </>
                  ) : (
                    <Tooltip title="Kích hoạt lại">
                      <Button
                        size="small"
                        icon={<UndoOutlined />}
                        loading={actionId === r.id}
                        onClick={() => void handleReactivate(r)}
                        className="rounded-lg text-emerald-700"
                      >
                        Khôi phục
                      </Button>
                    </Tooltip>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* Create / Edit Topic Modal */}
      <Modal
        open={formModalOpen}
        onCancel={() => setFormModalOpen(false)}
        onOk={handleSaveTopic}
        confirmLoading={savingTopic}
        okText={editingTopic ? "Lưu thay đổi" : "Tạo khóa"}
        cancelText="Huỷ"
        title={
          <span className="text-base font-semibold text-slate-800">
            {editingTopic ? "Sửa khóa từ vựng" : "Tạo khóa từ vựng mới"}
          </span>
        }
      >
        <Form form={form} layout="vertical" className="pt-2">
          <Form.Item
            name="title"
            label={<span className="text-sm font-medium">Tên khóa</span>}
            rules={[
              { required: true, message: "Vui lòng nhập tên khóa" },
              { max: 200, message: "Tối đa 200 ký tự" },
            ]}
          >
            <Input placeholder="VD: Từ vựng Giữa Kỳ 1 — Lớp 5" className="rounded-lg text-sm" />
          </Form.Item>

          <Form.Item
            name="description"
            label={<span className="text-sm font-medium">Mô tả (tuỳ chọn)</span>}
          >
            <Input.TextArea
              rows={3}
              placeholder="Mô tả ngắn nội dung hoặc đối tượng học của khóa..."
              className="rounded-lg text-sm"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
