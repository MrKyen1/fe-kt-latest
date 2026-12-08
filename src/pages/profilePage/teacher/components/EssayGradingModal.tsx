import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Collapse,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from "antd";
import {
  CheckCircleOutlined,
  DeleteOutlined,
  FileTextOutlined,
  LeftOutlined,
  PictureOutlined,
  RightOutlined,
  RobotOutlined,
  SaveOutlined,
  UploadOutlined,
  UserOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { SecureImage } from "../../../../components/SecureImage";
import { AppImage } from "../../../../components/AppImagePreview";
import { essayService } from "../../../../services/essayService";
import { getErrorMessage, resolveMediaUrl } from "../../../../services/apiClient";
import { EssayImageAsset, TeacherEssayDetail } from "../../../../types/essay";

const { Text } = Typography;

const MAX_GRADER_IMAGES = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const MIN_SHORT_EDGE_PX = 400;

interface EssayGradingModalProps {
  answerId: string | null;
  siblingAnswerIds?: string[];
  onSelectAnswerId?: (nextAnswerId: string) => void;
  open: boolean;
  onClose: () => void;
  onGraded?: (detail: TeacherEssayDetail) => void;
}

function checkImageShortEdge(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("File ảnh bị lỗi hoặc không đọc được"));
    };
    img.src = url;
  });
}

function extractClipboardImages(clipboardData: DataTransfer | null): File[] {
  if (!clipboardData) return [];
  const files: File[] = [];
  const items = clipboardData.items ? Array.from(clipboardData.items) : [];
  for (const item of items) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) {
        const ext = (file.type.split("/")[1] || "png").replace(/[^a-z0-9]/gi, "");
        const namedFile =
          !file.name || file.name === "image.png"
            ? new File([file], `pasted_graded_${Date.now()}_${files.length + 1}.${ext}`, {
                type: file.type,
              })
            : file;
        files.push(namedFile);
      }
    }
  }
  if (files.length === 0 && clipboardData.files?.length) {
    for (const file of Array.from(clipboardData.files)) {
      if (file.type.startsWith("image/")) files.push(file);
    }
  }
  return files;
}

export function EssayGradingModal({
  answerId,
  siblingAnswerIds = [],
  onSelectAnswerId,
  open,
  onClose,
  onGraded,
}: EssayGradingModalProps) {
  const [form] = Form.useForm();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<TeacherEssayDetail | null>(null);
  const [graderImages, setGraderImages] = useState<EssayImageAsset[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [saving, setSaving] = useState(false);
  const [regradingAi, setRegradingAi] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!answerId) return;
    setLoading(true);
    try {
      const data = await essayService.teacher.getAnswerDetail(answerId);
      setDetail(data);
      setGraderImages(Array.isArray(data.essay?.graderImages) ? data.essay.graderImages : []);
      form.setFieldsValue({
        points: data.essay?.points != null ? Number(data.essay.points) : undefined,
        comment: data.essay?.comment ?? "",
      });
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải chi tiết bài tự luận"));
    } finally {
      setLoading(false);
    }
  }, [answerId, form]);

  useEffect(() => {
    if (open && answerId) {
      void loadDetail();
    } else if (!open) {
      setDetail(null);
      setGraderImages([]);
      form.resetFields();
    }
  }, [open, answerId, loadDetail, form]);

  const maxPoints = Number(detail?.question?.maxPoints ?? detail?.essay?.maxPoints ?? 10);

  const handleUploadGraderImages = useCallback(async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0 || !answerId) return;
    const files = Array.from(fileList);
    if (fileInputRef.current) fileInputRef.current.value = "";

    const remaining = MAX_GRADER_IMAGES - graderImages.length;
    if (remaining <= 0) {
      message.warning(`Tối đa ${MAX_GRADER_IMAGES} ảnh chấm bài.`);
      return;
    }

    const picked = files.slice(0, remaining);
    for (const file of picked) {
      if (!file.type.startsWith("image/")) {
        message.error(`Tệp "${file.name}" không phải là hình ảnh.`);
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        message.error(`Ảnh "${file.name}" vượt quá 10MB.`);
        return;
      }
      try {
        const { width, height } = await checkImageShortEdge(file);
        if (Math.min(width, height) < MIN_SHORT_EDGE_PX) {
          message.error(
            `Ảnh "${file.name}" quá nhỏ (${width}×${height}px). Cạnh ngắn cần tối thiểu ${MIN_SHORT_EDGE_PX}px.`,
          );
          return;
        }
      } catch (err: any) {
        message.error(err?.message || `Ảnh "${file.name}" bị lỗi.`);
        return;
      }
    }

    setUploadingImages(true);
    try {
      const uploaded = await essayService.teacher.uploadGraderImages(answerId, picked);
      setGraderImages((prev) => [...prev, ...uploaded]);
      message.success(`Đã tải lên ${uploaded.length} ảnh chấm bài.`);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải ảnh chấm bài"));
    } finally {
      setUploadingImages(false);
    }
  }, [answerId, graderImages.length]);

  useEffect(() => {
    if (!open || !answerId) return;
    const onPaste = (event: ClipboardEvent) => {
      if (uploadingImages) return;
      const pastedImages = extractClipboardImages(event.clipboardData);
      if (pastedImages.length === 0) return;
      event.preventDefault();
      void handleUploadGraderImages(pastedImages);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [open, answerId, uploadingImages, handleUploadGraderImages]);

  const handleSaveGrade = async () => {
    if (!answerId) return;
    try {
      const values = await form.validateFields();
      setSaving(true);
      const updated = await essayService.teacher.gradeAnswer(answerId, {
        points: Number(values.points),
        comment: values.comment?.trim() ? values.comment.trim() : undefined,
        imageAssetIds: graderImages.map((img) => img.id),
      });
      setDetail(updated);
      setGraderImages(Array.isArray(updated.essay?.graderImages) ? updated.essay.graderImages : []);
      message.success("Đã lưu điểm giáo viên thành công!");
      onGraded?.(updated);
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(getErrorMessage(err, "Không thể lưu điểm chấm bài"));
    } finally {
      setSaving(false);
    }
  };

  const handleTriggerAiGrade = async () => {
    if (!answerId) return;
    setRegradingAi(true);
    try {
      const updated = await essayService.teacher.triggerAiGrade(answerId);
      setDetail(updated);
      message.success("Đã đưa bài vào hàng chờ AI chấm lại.");
      onGraded?.(updated);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể yêu cầu AI chấm lại"));
    } finally {
      setRegradingAi(false);
    }
  };

  const promptMedia = (detail?.question?.media ?? []).filter(
    (m: any) => m?.role !== "explanation_image" && m?.role !== "explanation_audio",
  );
  const studentImages = Array.isArray(detail?.answer?.images) ? detail!.answer.images! : [];
  const aiInfo = detail?.ai;
  const essayStatus = detail?.essay?.status;
  const gradedBy = detail?.essay?.gradedBy;
  const canTriggerAi = gradedBy !== "teacher" && essayStatus !== "pending_ai";

  const currentSiblingIdx = answerId ? siblingAnswerIds.indexOf(answerId) : -1;
  const hasMultipleSiblings = siblingAnswerIds.length > 1 && currentSiblingIdx >= 0 && !!onSelectAnswerId;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={1080}
      centered
      destroyOnClose
      styles={{ body: { maxHeight: "78vh", overflowY: "auto", paddingRight: 8 } }}
      title={
        <div className="flex items-center justify-between gap-3 pr-6 flex-wrap">
          <div className="flex items-center gap-2 text-indigo-700 font-bold text-base">
            <FileTextOutlined />
            <span>Chấm bài tự luận</span>
            {detail?.exam?.title && (
              <span className="text-slate-400 font-normal text-sm truncate max-w-[300px]">
                — {detail.exam.title}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap text-xs font-normal">
            {hasMultipleSiblings && (
              <div className="flex items-center gap-1 bg-indigo-50 border border-indigo-200/80 rounded-full px-1.5 py-0.5">
                <Button
                  type="text"
                  size="small"
                  icon={<LeftOutlined />}
                  disabled={currentSiblingIdx <= 0}
                  onClick={() => onSelectAnswerId!(siblingAnswerIds[currentSiblingIdx - 1])}
                  className="!h-6 !px-1.5 text-xs font-semibold text-indigo-700"
                >
                  Trước
                </Button>
                <span className="text-xs font-bold text-indigo-800 px-1.5">
                  Câu tự luận {currentSiblingIdx + 1} / {siblingAnswerIds.length}
                </span>
                <Button
                  type="text"
                  size="small"
                  disabled={currentSiblingIdx >= siblingAnswerIds.length - 1}
                  onClick={() => onSelectAnswerId!(siblingAnswerIds[currentSiblingIdx + 1])}
                  className="!h-6 !px-1.5 text-xs font-semibold text-indigo-700"
                >
                  Tiếp <RightOutlined />
                </Button>
              </div>
            )}
            {detail?.student && (
              <>
                <Tag color="blue" className="m-0 rounded-full border-none font-semibold">
                  {detail.student.fullName} (@{detail.student.code})
                </Tag>
                <Tag color="default" className="m-0 rounded-full border-none">
                  Lần {detail.attemptNumber}{detail.isRedo ? " (Làm lại)" : ""}
                </Tag>
              </>
            )}
          </div>
        </div>
      }
    >
      <Spin spinning={loading}>
        {detail && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
            {/* LEFT COLUMN: Question + Student Answer + AI Analysis */}
            <div className="lg:col-span-7 space-y-4">
              {/* Question */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Đề bài
                  </span>
                  <Tag color="geekblue" className="m-0 rounded-full border-none font-semibold text-xs">
                    Tối đa {maxPoints} điểm
                  </Tag>
                </div>
                {detail.question.instruction && (
                  <div className="text-xs italic text-slate-500 whitespace-pre-line">
                    {detail.question.instruction}
                  </div>
                )}
                {detail.question.prompt && (
                  <div className="text-sm font-semibold text-slate-800 whitespace-pre-line leading-relaxed">
                    {detail.question.prompt}
                  </div>
                )}
                {promptMedia.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {promptMedia.map((m: any, idx: number) => {
                      const rawUrl = m?.media?.url || m?.url;
                      if (!rawUrl) return null;
                      return (
                        <AppImage
                          key={idx}
                          src={resolveMediaUrl(rawUrl)}
                          alt="Ảnh đề bài"
                          className="max-h-40 rounded-lg border border-slate-200 bg-white object-contain"
                        />
                      );
                    })}
                  </div>
                )}

                {(detail.question.rubric || detail.question.sampleAnswer) && (
                  <Collapse
                    size="small"
                    ghost
                    className="!mt-2 bg-white rounded-xl border border-slate-200/70"
                    items={[
                      {
                        key: "rubric",
                        label: (
                          <span className="text-xs font-semibold text-indigo-700">
                            Xem tiêu chí chấm (Rubric) & Bài mẫu
                          </span>
                        ),
                        children: (
                          <div className="space-y-2 text-xs">
                            {detail.question.rubric && (
                              <div>
                                <div className="font-semibold text-slate-600 mb-0.5">Rubric:</div>
                                <div className="whitespace-pre-line text-slate-700 bg-indigo-50/50 p-2 rounded-lg">
                                  {detail.question.rubric}
                                </div>
                              </div>
                            )}
                            {detail.question.sampleAnswer && (
                              <div>
                                <div className="font-semibold text-slate-600 mb-0.5">Bài mẫu:</div>
                                <div className="whitespace-pre-line text-slate-700 bg-emerald-50/50 p-2 rounded-lg">
                                  {detail.question.sampleAnswer}
                                </div>
                              </div>
                            )}
                          </div>
                        ),
                      },
                    ]}
                  />
                )}
              </div>

              {/* Student Answer */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Bài làm của học sinh
                  </span>
                  {detail.answeredAt && (
                    <span className="text-[11px] text-slate-400">
                      Nộp lúc {dayjs(detail.answeredAt).format("HH:mm DD/MM/YYYY")}
                    </span>
                  )}
                </div>

                {detail.answer?.text ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-800 whitespace-pre-line leading-relaxed max-h-60 overflow-y-auto">
                    {detail.answer.text}
                  </div>
                ) : studentImages.length === 0 ? (
                  <div className="text-xs italic text-slate-400">Học sinh không nộp nội dung chữ.</div>
                ) : null}

                {studentImages.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                      <PictureOutlined className="text-indigo-500" />
                      Ảnh bài viết tay ({studentImages.length})
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {studentImages.map((img, idx) => (
                        <div
                          key={img.id}
                          className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                        >
                          <SecureImage
                            src={img.url}
                            alt={`Bài làm học sinh ${idx + 1}`}
                            previewable
                            maskText="Phóng to"
                            className="w-full h-32 object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* AI Analysis Box */}
              {aiInfo && (
                <div className="p-4 rounded-2xl bg-indigo-50/40 border border-indigo-200/70 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-indigo-800 flex items-center gap-1.5">
                      <RobotOutlined />
                      Phân tích của AI
                      {aiInfo.model && (
                        <span className="font-mono text-[11px] font-normal text-indigo-500">
                          ({aiInfo.model})
                        </span>
                      )}
                    </span>
                    <Space size={4}>
                      {aiInfo.confidence === "low" && (
                        <Tag color="warning" className="m-0 rounded-full border-none font-semibold">
                          Độ tin cậy thấp — nên xem lại
                        </Tag>
                      )}
                      {aiInfo.confidence === "high" && (
                        <Tag color="green" className="m-0 rounded-full border-none font-semibold">
                          Độ tin cậy cao
                        </Tag>
                      )}
                    </Space>
                  </div>

                  {aiInfo.failureMessage && (
                    <Alert
                      type="error"
                      showIcon
                      message={aiInfo.failureMessage}
                      description={
                        aiInfo.nextRetryAt
                          ? `AI sẽ tự thử lại lúc ${dayjs(aiInfo.nextRetryAt).format("HH:mm:ss DD/MM/YYYY")}`
                          : undefined
                      }
                      className="rounded-xl text-xs"
                    />
                  )}

                  {aiInfo.transcription && (
                    <div className="p-2.5 rounded-xl bg-white border border-indigo-100 space-y-1">
                      <span className="font-semibold text-slate-500 text-[11px] uppercase tracking-wide block">
                        Chữ AI đọc được từ ảnh (Transcription)
                      </span>
                      <div className="text-slate-700 whitespace-pre-line leading-relaxed max-h-40 overflow-y-auto">
                        {aiInfo.transcription}
                      </div>
                    </div>
                  )}

                  {Array.isArray(aiInfo.criteria) && aiInfo.criteria.length > 0 && (
                    <div className="space-y-1">
                      <span className="font-semibold text-slate-500 text-[11px] uppercase tracking-wide block">
                        Điểm AI theo tiêu chí
                      </span>
                      {aiInfo.criteria.map((c, idx) => (
                        <div
                          key={idx}
                          className="p-2 rounded-lg bg-white border border-indigo-100 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-slate-800">{c.name}</div>
                            {c.comment && (
                              <div className="text-slate-600 mt-0.5 whitespace-pre-line">{c.comment}</div>
                            )}
                          </div>
                          <Tag color="geekblue" className="m-0 rounded-full border-none font-bold shrink-0">
                            {Number(c.points)} / {Number(c.maxPoints)}
                          </Tag>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Teacher Grading Form */}
            <div className="lg:col-span-5">
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3 lg:sticky lg:top-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                    <CheckCircleOutlined className="text-emerald-600" />
                    Chấm / Chấm đè điểm
                  </span>
                  {gradedBy === "teacher" ? (
                    <Tag color="purple" icon={<UserOutlined />} className="m-0 rounded-full border-none font-semibold">
                      GV đã chấm
                    </Tag>
                  ) : gradedBy === "ai" ? (
                    <Tag color="geekblue" icon={<RobotOutlined />} className="m-0 rounded-full border-none font-semibold">
                      AI đã chấm
                    </Tag>
                  ) : essayStatus === "pending_ai" ? (
                    <Tag color="processing" className="m-0 rounded-full border-none font-semibold">
                      Đang chờ AI
                    </Tag>
                  ) : (
                    <Tag color="orange" className="m-0 rounded-full border-none font-semibold">
                      Cần chấm tay
                    </Tag>
                  )}
                </div>

                <Text type="secondary" className="text-xs block">
                  Điểm giáo viên luôn được ưu tiên và ghi đè kết quả AI.
                </Text>

                <Form form={form} layout="vertical" className="pt-1">
                  <Form.Item
                    name="points"
                    label={`Điểm (0 → ${maxPoints}, bước 0,25)`}
                    rules={[
                      { required: true, message: "Vui lòng nhập điểm!" },
                      {
                        validator: async (_, value) => {
                          if (value === undefined || value === null || value === "") return;
                          const num = Number(value);
                          if (!Number.isFinite(num) || num < 0 || num > maxPoints) {
                            throw new Error(`Điểm phải từ 0 đến ${maxPoints}`);
                          }
                          if (Math.abs(Math.round(num * 4) - num * 4) > 1e-6) {
                            throw new Error("Điểm phải theo bước 0,25");
                          }
                        },
                      },
                    ]}
                  >
                    <InputNumber
                      min={0}
                      max={maxPoints}
                      step={0.25}
                      precision={2}
                      className="w-full rounded-xl"
                      placeholder={`VD: ${Math.max(0, maxPoints - 1.5)}`}
                    />
                  </Form.Item>

                  <Form.Item
                    name="comment"
                    label="Nhận xét cho học sinh (tuỳ chọn)"
                    rules={[{ max: 10000, message: "Nhận xét tối đa 10.000 ký tự" }]}
                  >
                    <Input.TextArea
                      rows={4}
                      maxLength={10000}
                      showCount
                      placeholder="Ghi nhận xét chi tiết cho học sinh..."
                      className="rounded-xl"
                    />
                  </Form.Item>
                </Form>

                {/* Grader Images Upload */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Ảnh bài đã chấm ({graderImages.length}/{MAX_GRADER_IMAGES})
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => void handleUploadGraderImages(e.target.files)}
                    />
                    <Button
                      size="small"
                      icon={<UploadOutlined />}
                      loading={uploadingImages}
                      disabled={graderImages.length >= MAX_GRADER_IMAGES}
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-lg"
                    >
                      Tải ảnh chấm
                    </Button>
                  </div>
                  <Text type="secondary" className="text-[11px] block">
                    Hỗ trợ dán ảnh trực tiếp bằng <strong>Ctrl + V</strong> (tối đa {MAX_GRADER_IMAGES} ảnh, ≤ 10MB, cạnh ngắn ≥ {MIN_SHORT_EDGE_PX}px).
                  </Text>

                  {graderImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {graderImages.map((img, idx) => (
                        <div
                          key={img.id}
                          className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                        >
                          <SecureImage
                            src={img.url}
                            alt={`Ảnh chấm ${idx + 1}`}
                            previewable
                            maskText="Xem"
                            className="w-full h-20 object-cover"
                          />
                          <Button
                            type="primary"
                            danger
                            size="small"
                            shape="circle"
                            icon={<DeleteOutlined />}
                            onClick={() =>
                              setGraderImages((prev) => prev.filter((item) => item.id !== img.id))
                            }
                            className="!absolute top-1 right-1 shadow-sm"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Divider className="my-3" />

                <div className="flex flex-col gap-2">
                  <Button
                    type="primary"
                    icon={<SaveOutlined />}
                    loading={saving}
                    onClick={handleSaveGrade}
                    block
                    className="rounded-xl font-semibold h-10"
                    style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
                  >
                    Lưu điểm giáo viên
                  </Button>

                  {canTriggerAi && (
                    <Popconfirm
                      title="Yêu cầu AI chấm lại bài này?"
                      description="Điểm cũ (nếu có) sẽ tạm không tính cho tới khi AI chấm xong."
                      okText="Cho AI chấm lại"
                      cancelText="Huỷ"
                      onConfirm={handleTriggerAiGrade}
                    >
                      <Button
                        icon={<RobotOutlined />}
                        loading={regradingAi}
                        block
                        className="rounded-xl font-medium"
                      >
                        Cho AI chấm lại
                      </Button>
                    </Popconfirm>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Spin>
    </Modal>
  );
}
