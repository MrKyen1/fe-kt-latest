import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Input,
  Popconfirm,
  Space,
  Spin,
  Tag,
  message,
} from "antd";
import {
  CheckCircleOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  KeyOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

// Not type="password" where CSS can mask the text: browsers would offer saved
// passwords and ask to store the key as this site's password. Elsewhere a
// password field, so the key is never shown in clear.
const KeyInput =
  typeof CSS !== "undefined" && CSS.supports("-webkit-text-security", "disc")
    ? Input
    : Input.Password;
import { essayService } from "../../../../../services/essayService";
import { getErrorMessage } from "../../../../../services/apiClient";
import { GeminiApiKeyStatus } from "../../../../../types/essay";

interface GeminiApiKeyCardProps {
  onKeyChanged?: () => void;
}

export function GeminiApiKeyCard({ onKeyChanged }: GeminiApiKeyCardProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<GeminiApiKeyStatus | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");

  const loadKeyStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await essayService.admin.getAiSettings();
      setStatus(res.geminiApiKey);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải trạng thái Gemini API Key"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadKeyStatus();
  }, [loadKeyStatus]);

  const handleSaveKey = async () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      message.warning("Vui lòng nhập Gemini API Key.");
      return;
    }
    if (trimmed.length < 20 || /\s/.test(trimmed)) {
      message.warning("API key không hợp lệ (tối thiểu 20 ký tự và không chứa khoảng trắng).");
      return;
    }

    setSaving(true);
    try {
      const res = await essayService.admin.updateAiSettings(trimmed);
      setStatus(res.geminiApiKey);
      setApiKeyInput("");
      message.success("Đã kiểm tra và lưu Gemini API Key thành công!");
      onKeyChanged?.();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể lưu Gemini API Key"));
    } finally {
      setSaving(false);
    }
  };

  const handleClearWebKey = async () => {
    setSaving(true);
    try {
      const res = await essayService.admin.updateAiSettings(null);
      setStatus(res.geminiApiKey);
      setApiKeyInput("");
      message.success(
        res.geminiApiKey.configured
          ? "Đã xoá key trên web và quay về dùng GEMINI_API_KEY trong .env."
          : "Đã xoá key trên web.",
      );
      onKeyChanged?.();
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể xoá key trên web"));
    } finally {
      setSaving(false);
    }
  };

  const sourceLabel =
    status?.source === "db"
      ? "Nhập trên web"
      : status?.source === "env"
        ? "File .env"
        : null;

  return (
    <Spin spinning={loading}>
      <Card className="rounded-2xl border-slate-200/80 shadow-2xs">
        <div className="flex flex-col gap-3 text-sm text-slate-700">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1.5 text-base font-semibold text-slate-800">
                <KeyOutlined className="text-indigo-600" />
                Gemini API Key
              </span>

              {status?.configured ? (
                <Tag
                  color="success"
                  icon={<CheckCircleOutlined />}
                  className="m-0 rounded-full border-none text-sm"
                >
                  Đang dùng: ••••{status.last4} ({sourceLabel})
                </Tag>
              ) : (
                <Tag
                  color="error"
                  icon={<ExclamationCircleOutlined />}
                  className="m-0 rounded-full border-none text-sm"
                >
                  Chưa có API key
                </Tag>
              )}
            </div>

            {status?.updatedAt && (
              <span className="text-sm text-slate-500">
                Cập nhật: {dayjs(status.updatedAt).format("HH:mm DD/MM/YYYY")}
              </span>
            )}
          </div>

          <p className="m-0 text-sm text-slate-500">
            Dùng chung cho cả Chấm tự luận và Học từ vựng. Hệ thống sẽ kiểm tra key với Google (miễn phí) và mã hoá trước khi lưu.
          </p>

          {status?.savedKeyUnreadable && (
            <Alert
              type="warning"
              showIcon
              className="rounded-xl text-sm"
              message="Key đã lưu trên web không thể giải mã (AI_KEY_SECRET trên server đã thay đổi). Vui lòng nhập lại API key mới."
            />
          )}

          {status && !status.canSaveOnWeb && (
            <Alert
              type="info"
              showIcon
              className="rounded-xl text-sm"
              message="Server chưa cấu hình biến môi trường AI_KEY_SECRET (≥ 32 ký tự) nên tạm khoá nhập key trên web."
            />
          )}

          {/* Input + Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex-1 min-w-0">
              <KeyInput
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                onPressEnter={() => void handleSaveKey()}
                disabled={!status?.canSaveOnWeb || saving}
                name="gemini-api-key"
                autoComplete="off"
                spellCheck={false}
                data-1p-ignore
                data-lpignore="true"
                aria-label="Gemini API key"
                style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
                placeholder={
                  status?.configured
                    ? "Nhập Gemini API key mới để thay thế (AIza...)"
                    : "Nhập Gemini API key (AIza...)"
                }
                className="rounded-xl text-sm"
              />
            </div>

            <Space size="small" className="shrink-0">
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={saving}
                disabled={!status?.canSaveOnWeb || !apiKeyInput.trim()}
                onClick={() => void handleSaveKey()}
                className="rounded-xl text-sm font-medium"
                style={
                  status?.canSaveOnWeb && apiKeyInput.trim()
                    ? { background: "#4f46e5", borderColor: "#4f46e5" }
                    : undefined
                }
              >
                Lưu key
              </Button>

              {status?.source === "db" && (
                <Popconfirm
                  title="Xoá API key đã nhập trên web?"
                  description={
                    status.envConfigured
                      ? "Hệ thống sẽ quay về dùng GEMINI_API_KEY trong file .env."
                      : "File .env không có GEMINI_API_KEY nên các tính năng AI sẽ tạm dừng."
                  }
                  okText="Xoá key"
                  okButtonProps={{ danger: true }}
                  cancelText="Huỷ"
                  onConfirm={handleClearWebKey}
                >
                  <Button
                    danger
                    icon={<DeleteOutlined />}
                    loading={saving}
                    className="rounded-xl text-sm"
                  >
                    Xoá key web
                  </Button>
                </Popconfirm>
              )}
            </Space>
          </div>
        </div>
      </Card>
    </Spin>
  );
}
