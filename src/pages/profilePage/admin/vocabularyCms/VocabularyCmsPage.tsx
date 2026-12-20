import { useState } from "react";
import { Segmented } from "antd";
import {
  BookOutlined,
  HistoryOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { useAuth } from "../../../../contexts/AuthContext";
import { AiUsagePanel } from "../learningCms/components/AiUsagePanel";
import { VocabularyTopicsAdminTab } from "./components/VocabularyTopicsAdminTab";
import { VocabularyTopicDetailView } from "./components/VocabularyTopicDetailView";
import { VocabularyAiSettingsTab } from "./components/VocabularyAiSettingsTab";

type VocabAdminTab = "topics" | "ai-settings" | "ai-usage";

export default function VocabularyCmsPage() {
  const { hasPermission, hasRole } = useAuth();
  const isAdmin = hasRole("admin") || hasPermission("learning.manage");

  const [activeTab, setActiveTab] = useState<VocabAdminTab>("topics");
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  return (
    <div className="space-y-4 text-sm text-slate-700">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-xl font-bold text-slate-800">
            Quản lý Từ vựng (Flashcard + AI)
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Tạo khóa từ vựng, nhập từ hàng loạt, tạo nội dung bằng AI, duyệt và xuất bản.
          </p>
        </div>

        {isAdmin && (
          // Three tabs are wider than a phone: scroll instead of spilling out.
          <div className="max-w-full overflow-x-auto">
            <Segmented
              value={activeTab}
              onChange={(val) => {
                setActiveTab(val as VocabAdminTab);
                if (val !== "topics") setSelectedTopicId(null);
              }}
              options={[
                {
                  value: "topics",
                  label: (
                    <span className="inline-flex items-center gap-1.5 px-1 text-sm">
                      <BookOutlined />
                      Khóa từ vựng
                    </span>
                  ),
                },
                {
                  value: "ai-settings",
                  label: (
                    <span className="inline-flex items-center gap-1.5 px-1 text-sm">
                      <SettingOutlined />
                      Cài đặt AI
                    </span>
                  ),
                },
                {
                  value: "ai-usage",
                  label: (
                    <span className="inline-flex items-center gap-1.5 px-1 text-sm">
                      <HistoryOutlined />
                      Lịch sử AI
                    </span>
                  ),
                },
              ]}
            />
          </div>
        )}
      </div>

      {/* Content */}
      {activeTab === "ai-settings" && isAdmin ? (
        <VocabularyAiSettingsTab />
      ) : activeTab === "ai-usage" && isAdmin ? (
        <AiUsagePanel scope="vocabulary" />
      ) : selectedTopicId ? (
        <VocabularyTopicDetailView
          topicId={selectedTopicId}
          onBack={() => setSelectedTopicId(null)}
        />
      ) : (
        <VocabularyTopicsAdminTab onOpenTopic={(id) => setSelectedTopicId(id)} />
      )}
    </div>
  );
}
