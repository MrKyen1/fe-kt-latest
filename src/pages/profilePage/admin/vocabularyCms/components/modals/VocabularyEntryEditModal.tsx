import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Divider,
  Form,
  Image,
  Input,
  Modal,
  Radio,
  Select,
  Space,
  Spin,
  Tag,
  Upload,
  message,
} from "antd";
import {
  DeleteOutlined,
  RobotOutlined,
  SoundOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { vocabularyService } from "../../../../../../services/vocabularyService";
import { learningCmsService } from "../../../../../../services/learningCmsService";
import { getErrorMessage, resolveMediaUrl } from "../../../../../../services/apiClient";
import {
  AdminVocabularyWord,
  PART_OF_SPEECH_OPTIONS,
  UpdateVocabularyEntryRequest,
  VocabularyFieldKey,
  VocabularyPartOfSpeech,
} from "../../../../../../types/vocabulary";

interface VocabularyEntryEditModalProps {
  open: boolean;
  entryId: string | null;
  topicId: string;
  onClose: () => void;
  onSaved: () => void;
}

export function VocabularyEntryEditModal({
  open,
  entryId,
  topicId,
  onClose,
  onSaved,
}: VocabularyEntryEditModalProps) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [regenLoading, setRegenLoading] = useState<string | null>(null);

  const [entry, setEntry] = useState<AdminVocabularyWord | null>(null);
  const [scope, setScope] = useState<"all" | "topic">("all");
  const [audioAssetId, setAudioAssetId] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [imageAssetId, setImageAssetId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const loadEntry = useCallback(async () => {
    if (!open || !entryId) return;
    setLoading(true);
    try {
      const data = await vocabularyService.admin.getEntry(entryId);
      setEntry(data);
      setScope("all");
      setAudioAssetId(data.audioAssetId);
      setAudioUrl(data.audioUrl);
      setImageAssetId(data.imageAssetId);
      setImageUrl(data.imageUrl);
      form.setFieldsValue({
        term: data.term,
        meaningVi: data.meaningVi ?? "",
        partOfSpeech: data.partOfSpeech ?? undefined,
        ipa: data.ipa ?? "",
        mnemonic: data.mnemonic ?? "",
        example1En: data.examples?.[0]?.en ?? "",
        example1Vi: data.examples?.[0]?.vi ?? "",
        example2En: data.examples?.[1]?.en ?? "",
        example2Vi: data.examples?.[1]?.vi ?? "",
      });
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải chi tiết từ vựng"));
      onClose();
    } finally {
      setLoading(false);
    }
  }, [open, entryId, form, onClose]);

  useEffect(() => {
    void loadEntry();
  }, [loadEntry]);

  const handleUploadImageFile = useCallback(async (file: File) => {
    setUploadingImage(true);
    try {
      const asset = await learningCmsService.mediaAssets.upload(
        file,
        undefined,
        undefined,
        "vocabulary",
      );
      setImageAssetId(asset.id);
      setImageUrl(asset.url);
      message.success("Đã tải ảnh minh hoạ!");
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải ảnh minh hoạ"));
    } finally {
      setUploadingImage(false);
    }
  }, []);

  const handleUploadAudioFile = async (file: File) => {
    setUploadingAudio(true);
    try {
      const asset = await learningCmsService.mediaAssets.upload(
        file,
        undefined,
        undefined,
        "vocabulary",
      );
      setAudioAssetId(asset.id);
      setAudioUrl(asset.url);
      message.success("Đã tải file âm thanh!");
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải file âm thanh"));
    } finally {
      setUploadingAudio(false);
    }
    return false;
  };

  // Support Ctrl+V paste image directly inside the modal
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleUploadImageFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [open, handleUploadImageFile]);

  const handleRegenerate = async (groupKey: string, fields: VocabularyFieldKey[]) => {
    if (!entryId) return;
    setRegenLoading(groupKey);
    try {
      await vocabularyService.admin.generateEntries({
        entryIds: [entryId],
        fields,
        mode: "overwrite",
        topicId,
      });
      message.success("Đã gửi yêu cầu tạo lại bằng AI (đang chạy nền).");
      onSaved();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tạo lại bằng AI"));
    } finally {
      setRegenLoading(null);
    }
  };

  const handleSave = async () => {
    if (!entryId) return;
    try {
      const values = await form.validateFields();
      const examples = [
        { en: (values.example1En || "").trim(), vi: (values.example1Vi || "").trim() },
        { en: (values.example2En || "").trim(), vi: (values.example2Vi || "").trim() },
      ].filter((ex) => ex.en || ex.vi);

      const payload: UpdateVocabularyEntryRequest = {
        term: values.term?.trim() || undefined,
        meaningVi: values.meaningVi?.trim() || null,
        partOfSpeech: (values.partOfSpeech as VocabularyPartOfSpeech) || null,
        ipa: values.ipa?.trim() || null,
        mnemonic: values.mnemonic?.trim() || null,
        examples,
        audioAssetId,
        imageAssetId,
      };

      if ((entry?.usedInTopics ?? 1) > 1) {
        payload.scope = scope;
        if (scope === "topic") {
          payload.topicId = topicId;
        }
      }

      setSaving(true);
      await vocabularyService.admin.updateEntry(entryId, payload);
      message.success("Đã lưu thay đổi từ vựng!");
      onSaved();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(getErrorMessage(err, "Không thể lưu từ vựng"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={handleSave}
      confirmLoading={saving}
      okText="Lưu từ vựng"
      cancelText="Huỷ"
      width={760}
      title={
        <span className="text-base font-semibold text-slate-800">
          Chỉnh sửa từ: {entry?.term || "..."}
        </span>
      }
    >
      <Spin spinning={loading}>
        <div className="space-y-4 pt-2 text-sm">
          {(entry?.usedInTopics ?? 1) > 1 && (
            <Alert
              type="warning"
              showIcon
              className="rounded-xl text-sm"
              message={`Từ này đang dùng chung ở ${entry?.usedInTopics} khóa`}
              description={
                <Radio.Group
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  className="mt-1.5 flex flex-col gap-1.5"
                >
                  <Radio value="all" className="text-sm">
                    Sửa cho tất cả các khóa đang dùng từ này
                  </Radio>
                  <Radio value="topic" className="text-sm">
                    Chỉ sửa cho khóa hiện tại (tách thành bản riêng, giữ tiến độ học sinh)
                  </Radio>
                </Radio.Group>
              }
            />
          )}

          <Form form={form} layout="vertical">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Form.Item
                name="term"
                label={<span className="text-sm font-medium">Từ tiếng Anh</span>}
                rules={[{ required: true, message: "Nhập từ tiếng Anh" }]}
              >
                <Input className="rounded-lg text-sm" />
              </Form.Item>

              <Form.Item
                name="partOfSpeech"
                label={<span className="text-sm font-medium">Loại từ</span>}
              >
                <Select
                  allowClear
                  showSearch
                  options={PART_OF_SPEECH_OPTIONS}
                  placeholder="Chọn loại từ"
                  className="text-sm"
                />
              </Form.Item>

              <Form.Item
                name="ipa"
                label={<span className="text-sm font-medium">Phiên âm (IPA)</span>}
                rules={[{ max: 200, message: "Tối đa 200 ký tự" }]}
              >
                <Input placeholder="/ˈæp.əl/" className="rounded-lg text-sm" />
              </Form.Item>
            </div>

            <Form.Item
              name="meaningVi"
              label={
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Nghĩa tiếng Việt</span>
                  <Button
                    size="small"
                    type="link"
                    icon={<RobotOutlined />}
                    loading={regenLoading === "text"}
                    onClick={() =>
                      void handleRegenerate("text", [
                        "meaning",
                        "partOfSpeech",
                        "ipa",
                        "mnemonic",
                        "examples",
                      ])
                    }
                    className="p-0 h-auto text-sm"
                  >
                    AI tạo lại phần chữ
                  </Button>
                </div>
              }
              rules={[{ max: 500, message: "Tối đa 500 ký tự" }]}
            >
              <Input placeholder="VD: quả táo" className="rounded-lg text-sm" />
            </Form.Item>

            <Form.Item
              name="mnemonic"
              label={<span className="text-sm font-medium">Mẹo nhớ</span>}
              rules={[{ max: 1000, message: "Tối đa 1.000 ký tự" }]}
            >
              <Input.TextArea rows={2} placeholder="Mẹo ghi nhớ..." className="rounded-lg text-sm" />
            </Form.Item>

            <Divider className="my-3" />

            {/* 2 Examples */}
            <div className="space-y-2">
              <div className="text-sm font-semibold text-slate-800">
                2 câu ví dụ (bắt buộc đủ 2 câu để sẵn sàng)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Form.Item name="example1En" label="Ví dụ 1 (Tiếng Anh)" className="mb-2">
                  <Input placeholder="I eat an apple every day." className="rounded-lg text-sm" />
                </Form.Item>
                <Form.Item name="example1Vi" label="Dịch 1 (Tiếng Việt)" className="mb-2">
                  <Input placeholder="Tớ ăn một quả táo mỗi ngày." className="rounded-lg text-sm" />
                </Form.Item>
                <Form.Item name="example2En" label="Ví dụ 2 (Tiếng Anh)" className="mb-2">
                  <Input placeholder="This red apple is sweet." className="rounded-lg text-sm" />
                </Form.Item>
                <Form.Item name="example2Vi" label="Dịch 2 (Tiếng Việt)" className="mb-2">
                  <Input placeholder="Quả táo đỏ này rất ngọt." className="rounded-lg text-sm" />
                </Form.Item>
              </div>
            </div>

            <Divider className="my-3" />

            {/* Audio & Image */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Audio */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-800">Âm thanh phát âm</span>
                  <Button
                    size="small"
                    type="link"
                    icon={<RobotOutlined />}
                    loading={regenLoading === "audio"}
                    onClick={() => void handleRegenerate("audio", ["audio"])}
                    className="p-0 h-auto text-sm"
                  >
                    AI tạo lại
                  </Button>
                </div>

                {audioUrl ? (
                  <div className="space-y-2">
                    <audio controls src={resolveMediaUrl(audioUrl)} className="w-full h-9" />
                    <Space size="small">
                      <Upload
                        accept="audio/*"
                        showUploadList={false}
                        beforeUpload={handleUploadAudioFile}
                      >
                        <Button
                          size="small"
                          icon={<UploadOutlined />}
                          loading={uploadingAudio}
                          className="rounded-lg text-sm"
                        >
                          Đổi file
                        </Button>
                      </Upload>
                      <Button
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => {
                          setAudioAssetId(null);
                          setAudioUrl(null);
                        }}
                        className="rounded-lg text-sm"
                      >
                        Gỡ
                      </Button>
                    </Space>
                  </div>
                ) : (
                  <Upload
                    accept="audio/*"
                    showUploadList={false}
                    beforeUpload={handleUploadAudioFile}
                  >
                    <Button
                      icon={<SoundOutlined />}
                      loading={uploadingAudio}
                      className="rounded-xl text-sm"
                    >
                      Tải file âm thanh
                    </Button>
                  </Upload>
                )}
              </div>

              {/* Image */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-800">
                    Ảnh minh hoạ (hỗ trợ Ctrl+V)
                  </span>
                  <Button
                    size="small"
                    type="link"
                    icon={<RobotOutlined />}
                    loading={regenLoading === "image"}
                    onClick={() => void handleRegenerate("image", ["image"])}
                    className="p-0 h-auto text-sm"
                  >
                    AI tạo lại
                  </Button>
                </div>

                {imageUrl ? (
                  <div className="flex items-start gap-3">
                    <Image
                      src={resolveMediaUrl(imageUrl)}
                      alt={entry?.term || "vocab"}
                      width={72}
                      height={72}
                      className="rounded-xl object-cover border border-slate-200 bg-white"
                    />
                    <Space direction="vertical" size="small">
                      <Upload
                        accept="image/*"
                        showUploadList={false}
                        beforeUpload={(file) => {
                          void handleUploadImageFile(file);
                          return false;
                        }}
                      >
                        <Button
                          size="small"
                          icon={<UploadOutlined />}
                          loading={uploadingImage}
                          className="rounded-lg text-sm"
                        >
                          Đổi ảnh
                        </Button>
                      </Upload>
                      <Button
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => {
                          setImageAssetId(null);
                          setImageUrl(null);
                        }}
                        className="rounded-lg text-sm"
                      >
                        Gỡ ảnh
                      </Button>
                    </Space>
                  </div>
                ) : (
                  <Upload
                    accept="image/*"
                    showUploadList={false}
                    beforeUpload={(file) => {
                      void handleUploadImageFile(file);
                      return false;
                    }}
                  >
                    <Button
                      icon={<UploadOutlined />}
                      loading={uploadingImage}
                      className="rounded-xl text-sm"
                    >
                      Tải ảnh lên (hoặc Ctrl+V)
                    </Button>
                  </Upload>
                )}
              </div>
            </div>

            {entry?.topics && entry.topics.length > 0 && (
              <div className="pt-2 flex items-center gap-1.5 flex-wrap">
                <span className="text-sm text-slate-500">Đang dùng trong khóa:</span>
                {entry.topics.map((t) => (
                  <Tag key={t.id} className="m-0 rounded-full border-none text-sm">
                    {t.title}
                  </Tag>
                ))}
              </div>
            )}
          </Form>
        </div>
      </Spin>
    </Modal>
  );
}
