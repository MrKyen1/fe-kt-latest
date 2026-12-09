import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  Empty,
  Input,
  Pagination,
  Popconfirm,
  Spin,
  Tag,
  message,
} from "antd";
import {
  BookOutlined,
  CheckCircleOutlined,
  EyeOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  StarOutlined,
} from "@ant-design/icons";
import { vocabularyService } from "../../services/vocabularyService";
import { getErrorMessage } from "../../services/apiClient";
import { VocabularyTopicItem } from "../../types/vocabulary";

function ThreeColorProgress({
  total,
  mastered,
  learning,
}: {
  total: number;
  mastered: number;
  learning: number;
}) {
  const safeTotal = total > 0 ? total : 1;
  const masteredPct = Math.min(100, (mastered / safeTotal) * 100);
  const learningPct = Math.min(100 - masteredPct, (learning / safeTotal) * 100);

  return (
    <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden flex">
      {masteredPct > 0 && (
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${masteredPct}%` }}
        />
      )}
      {learningPct > 0 && (
        <div
          className="h-full bg-amber-400 transition-all duration-300"
          style={{ width: `${learningPct}%` }}
        />
      )}
    </div>
  );
}

export default function VocabularyTopicsPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [restartingId, setRestartingId] = useState<string | null>(null);
  const [topics, setTopics] = useState<VocabularyTopicItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(12);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const loadTopics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await vocabularyService.study.listTopics({
        page,
        limit,
        search: search || undefined,
      });
      setTopics(res.data ?? []);
      setTotal(res.meta?.total ?? res.data?.length ?? 0);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải danh sách khóa từ vựng"));
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  useEffect(() => {
    void loadTopics();
  }, [loadTopics]);

  const handleSearch = () => {
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleRestart = async (topicId: string) => {
    setRestartingId(topicId);
    try {
      await vocabularyService.study.restartTopic(topicId);
      message.success("Đã đặt lại tiến độ khóa. Bắt đầu học lại từ đầu!");
      navigate(`/vocabulary/${topicId}`);
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể đặt lại tiến độ khóa"));
    } finally {
      setRestartingId(null);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-slate-50/70 py-6 sm:py-8 px-4 sm:px-6 lg:px-10">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-2xs p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-orange-100 text-orange-600">
                <BookOutlined className="text-lg" />
              </span>
              <h1 className="m-0 text-xl sm:text-2xl font-bold text-slate-800">
                Học từ vựng
              </h1>
            </div>
            <p className="m-0 text-sm text-slate-500">
              Luyện nhớ từ vựng theo thẻ Flashcard thông minh với phát âm giọng Anh, ví dụ và mẹo nhớ.
            </p>
          </div>

          <div className="w-full md:w-72">
            <Input
              allowClear
              size="large"
              placeholder="Tìm kiếm khóa từ vựng..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (!e.target.value) {
                  setPage(1);
                  setSearch("");
                }
              }}
              onPressEnter={handleSearch}
              suffix={
                <SearchOutlined
                  className="text-slate-400 cursor-pointer hover:text-indigo-600"
                  onClick={handleSearch}
                />
              }
              className="rounded-xl text-sm"
            />
          </div>
        </div>

        {/* Topics Grid */}
        <Spin spinning={loading}>
          {topics.length === 0 && !loading ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 py-14">
              <Empty description="Chưa có khóa từ vựng nào được xuất bản" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {topics.map((topic) => {
                const { total: totalWords, mastered, learning, notStarted } = topic.counts;
                const percent =
                  totalWords > 0 ? Math.round((mastered / totalWords) * 100) : 0;

                return (
                  <Card
                    key={topic.id}
                    hoverable
                    className="rounded-2xl border-slate-200/80 shadow-2xs flex flex-col justify-between h-full"
                    styles={{
                      body: {
                        display: "flex",
                        flexDirection: "column",
                        height: "100%",
                        padding: 20,
                      },
                    }}
                  >
                    <div className="space-y-3 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="m-0 text-base font-semibold text-slate-800 line-clamp-2">
                          {topic.title}
                        </h2>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {topic.hasUnseenNewWords && <Badge status="error" />}
                          {topic.completed && (
                            <Tag
                              color="success"
                              icon={<CheckCircleOutlined />}
                              className="m-0 rounded-full border-none text-sm"
                            >
                              Hoàn thành
                            </Tag>
                          )}
                        </div>
                      </div>

                      {topic.description && (
                        <p className="m-0 text-sm text-slate-500 line-clamp-2">
                          {topic.description}
                        </p>
                      )}

                      {topic.newWordsCount > 0 && (
                        <div>
                          <Tag
                            color="orange"
                            className="m-0 rounded-full border-none text-sm font-medium"
                          >
                            +{topic.newWordsCount} từ mới chưa thuộc
                          </Tag>
                        </div>
                      )}

                      {/* 3-color Progress */}
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-600 font-medium">
                            {mastered} / {totalWords} từ đã thuộc
                          </span>
                          <span className="font-semibold text-emerald-600">{percent}%</span>
                        </div>

                        <ThreeColorProgress
                          total={totalWords}
                          mastered={mastered}
                          learning={learning}
                        />

                        <div className="flex items-center gap-3 flex-wrap text-sm text-slate-500">
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                            Thuộc: {mastered}
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                            Đang học: {learning}
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-slate-300 inline-block" />
                            Chưa học: {notStarted}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-4 mt-4 border-t border-slate-100 flex flex-wrap gap-2">
                      {!topic.completed ? (
                        <Button
                          type="primary"
                          icon={<PlayCircleOutlined />}
                          onClick={() => navigate(`/vocabulary/${topic.id}`)}
                          className="w-full rounded-xl text-sm font-medium h-10"
                          style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
                        >
                          {mastered > 0 || learning > 0 ? "Học tiếp" : "Bắt đầu học"}
                        </Button>
                      ) : (
                        <>
                          {topic.newWordsCount > 0 && (
                            <Button
                              type="primary"
                              icon={<StarOutlined />}
                              onClick={() => navigate(`/vocabulary/${topic.id}?mode=new`)}
                              className="w-full rounded-xl text-sm font-medium h-10"
                              style={{ background: "#ea580c", borderColor: "#ea580c" }}
                            >
                              Chỉ học từ mới ({topic.newWordsCount})
                            </Button>
                          )}
                          <Button
                            icon={<EyeOutlined />}
                            onClick={() => navigate(`/vocabulary/${topic.id}?mode=all`)}
                            className="flex-1 rounded-xl text-sm h-9"
                          >
                            Xem lại thẻ
                          </Button>
                          <Popconfirm
                            title="Học lại khóa này từ đầu?"
                            description="Tiến độ từng thẻ sẽ được đặt lại. Trạng thái đã hoàn thành khóa vẫn được giữ nguyên."
                            okText="Học lại"
                            cancelText="Huỷ"
                            onConfirm={() => handleRestart(topic.id)}
                          >
                            <Button
                              icon={<ReloadOutlined />}
                              loading={restartingId === topic.id}
                              className="flex-1 rounded-xl text-sm h-9"
                            >
                              Học lại
                            </Button>
                          </Popconfirm>
                        </>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </Spin>

        {total > limit && (
          <div className="flex justify-center pt-2">
            <Pagination
              current={page}
              pageSize={limit}
              total={total}
              onChange={(p) => setPage(p)}
              showSizeChanger={false}
            />
          </div>
        )}
      </div>
    </div>
  );
}
