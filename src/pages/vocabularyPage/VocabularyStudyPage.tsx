import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Button,
  Dropdown,
  Empty,
  Popconfirm,
  Spin,
  Tag,
  Tooltip,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  BookOutlined,
  BulbOutlined,
  CheckCircleOutlined,
  DownOutlined,
  EyeOutlined,
  FontSizeOutlined,
  ReloadOutlined,
  SoundOutlined,
  StarOutlined,
  TrophyOutlined,
} from "@ant-design/icons";
import { Volume2, VolumeX, Gauge } from "lucide-react";
import logoImg from "../../assets/logo/logo.png";
import { resolveMediaUrl, getErrorMessage } from "../../services/apiClient";
import { vocabularyService } from "../../services/vocabularyService";
import {
  VocabularyRating,
  VocabularyStudyCounts,
  VocabularyStudyMode,
  VocabularyStudyWord,
  VocabularyTopicItem,
  getPartOfSpeechLabel,
} from "../../types/vocabulary";

type BackTab = "meaning" | "example" | "mnemonic";

/**
 * Selects the next flashcard according to the Backend spec:
 * 1. Earliest due card (dueAt <= now, not mastered)
 * 2. Next new card (progress == null) by position
 * 3. No new cards left → earliest dueAt among remaining unmastered cards immediately
 * 4. None left → completed
 */
function pickNextWord(
  words: VocabularyStudyWord[],
  nowMs: number,
  excludeId?: string,
): VocabularyStudyWord | null {
  const unmastered = words.filter((w) => !w.progress?.masteredAt);
  if (unmastered.length === 0) return null;

  const due = unmastered
    .filter((w) => w.progress?.dueAt && Date.parse(w.progress.dueAt) <= nowMs)
    .sort((a, b) => {
      const diff = Date.parse(a.progress!.dueAt!) - Date.parse(b.progress!.dueAt!);
      return diff !== 0 ? diff : a.position - b.position;
    });
  if (due.length > 0) return due[0];

  const newCards = unmastered
    .filter((w) => !w.progress)
    .sort((a, b) => a.position - b.position);
  if (newCards.length > 0) return newCards[0];

  const remaining = [...unmastered].sort((a, b) => {
    const aDue = a.progress?.dueAt ? Date.parse(a.progress.dueAt) : Number.MAX_SAFE_INTEGER;
    const bDue = b.progress?.dueAt ? Date.parse(b.progress.dueAt) : Number.MAX_SAFE_INTEGER;
    if (aDue !== bDue) return aDue - bDue;
    return a.position - b.position;
  });

  if (remaining.length > 1 && excludeId && remaining[0].id === excludeId) {
    return remaining[1];
  }
  return remaining[0];
}

export default function VocabularyStudyPage() {
  const { topicId } = useParams<{ topicId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const modeParam = (searchParams.get("mode") as VocabularyStudyMode) || "learn";
  const mode: VocabularyStudyMode =
    modeParam === "new" || modeParam === "all" ? modeParam : "learn";

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [restarting, setRestarting] = useState(false);

  const [topicTitle, setTopicTitle] = useState("");
  const [allTopics, setAllTopics] = useState<VocabularyTopicItem[]>([]);
  const [words, setWords] = useState<VocabularyStudyWord[]>([]);
  const [counts, setCounts] = useState<VocabularyStudyCounts>({
    total: 0,
    mastered: 0,
    learning: 0,
    notStarted: 0,
  });
  const [topicCompleted, setTopicCompleted] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);

  const [currentWordId, setCurrentWordId] = useState<string | null>(null);
  const [browseIndex, setBrowseIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [activeBackTab, setActiveBackTab] = useState<BackTab>("meaning");
  const [exampleIdx, setExampleIdx] = useState(0);

  // Study preferences
  const [autoPlay, setAutoPlay] = useState(true);
  const [slowMode, setSlowMode] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const clockOffsetRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loopTimerRef = useRef<number | null>(null);

  const stopAudio = useCallback(() => {
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
  }, []);

  // Load topic list for quick switcher
  useEffect(() => {
    vocabularyService.study
      .listTopics({ page: 1, limit: 50 })
      .then((res) => setAllTopics(res.data ?? []))
      .catch(() => undefined);
  }, []);

  const loadStudySession = useCallback(async () => {
    if (!topicId) return;
    stopAudio();
    setLoading(true);
    setJustCompleted(false);
    setRevealed(false);
    setActiveBackTab("meaning");

    try {
      const data = await vocabularyService.study.getStudySession(topicId, mode);
      const offset = data.serverNow ? Date.parse(data.serverNow) - Date.now() : 0;
      clockOffsetRef.current = Number.isFinite(offset) ? offset : 0;

      setTopicTitle(data.topic.title);
      setWords(data.words ?? []);
      setCounts(data.counts);
      setTopicCompleted(data.completed);
      setBrowseIndex(0);

      if (mode === "all") {
        setCurrentWordId(data.words?.[0]?.id ?? null);
      } else {
        const next = pickNextWord(data.words ?? [], Date.now() + clockOffsetRef.current);
        setCurrentWordId(next?.id ?? null);
      }
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải khóa từ vựng"));
      navigate("/vocabulary");
    } finally {
      setLoading(false);
    }
  }, [topicId, mode, navigate, stopAudio]);

  useEffect(() => {
    void loadStudySession();
  }, [loadStudySession]);

  const currentWord = useMemo(() => {
    if (mode === "all") {
      return words[browseIndex] ?? null;
    }
    if (!currentWordId) return null;
    return words.find((w) => w.id === currentWordId) ?? null;
  }, [mode, words, browseIndex, currentWordId]);

  // Pick a random example index whenever current word changes
  useEffect(() => {
    if (currentWord?.examples?.length) {
      setExampleIdx(Math.floor(Math.random() * currentWord.examples.length));
    } else {
      setExampleIdx(0);
    }
    setRevealed(false);
    setActiveBackTab("meaning");
  }, [currentWord?.id]);

  // Play audio helper
  const playCurrentAudio = useCallback(
    (loopAfter: boolean) => {
      if (!currentWord?.audioUrl) return;
      stopAudio();

      const audio = new Audio(resolveMediaUrl(currentWord.audioUrl));
      audio.playbackRate = slowMode ? 0.75 : 1;
      audioRef.current = audio;
      setIsPlaying(true);

      audio.onended = () => {
        setIsPlaying(false);
        if (loopAfter) {
          loopTimerRef.current = window.setTimeout(() => {
            playCurrentAudio(true);
          }, 2500);
        }
      };
      audio.onerror = () => {
        setIsPlaying(false);
      };

      void audio.play().catch(() => {
        setIsPlaying(false);
      });
    },
    [currentWord?.audioUrl, slowMode, stopAudio],
  );

  // Auto-play and repeat on card change
  useEffect(() => {
    if (!loading && currentWord && autoPlay) {
      playCurrentAudio(true);
    } else {
      stopAudio();
    }
    return () => {
      stopAudio();
    };
  }, [loading, currentWord?.id, autoPlay, slowMode, playCurrentAudio, stopAudio]);

  const handleRate = useCallback(
    async (rating: VocabularyRating) => {
      if (!topicId || !currentWord || mode === "all" || submitting) return;
      stopAudio();
      setSubmitting(true);
      try {
        const res = await vocabularyService.study.submitReview(
          topicId,
          currentWord.id,
          rating,
        );
        if (res.serverNow) {
          const offset = Date.parse(res.serverNow) - Date.now();
          if (Number.isFinite(offset)) clockOffsetRef.current = offset;
        }
        setCounts(res.counts);
        setTopicCompleted(res.completed);

        const nextWords = words.map((w) =>
          w.id === res.entryId ? { ...w, progress: res.progress } : w,
        );
        setWords(nextWords);

        if (res.justCompleted) {
          setJustCompleted(true);
          setCurrentWordId(null);
          return;
        }

        const next = pickNextWord(
          nextWords,
          Date.now() + clockOffsetRef.current,
          currentWord.id,
        );
        setCurrentWordId(next?.id ?? null);
      } catch (err) {
        message.error(getErrorMessage(err, "Không thể lưu kết quả đánh giá"));
      } finally {
        setSubmitting(false);
      }
    },
    [topicId, currentWord, mode, submitting, stopAudio, words],
  );

  const handleRestart = async () => {
    if (!topicId) return;
    setRestarting(true);
    try {
      await vocabularyService.study.restartTopic(topicId);
      message.success("Đã đặt lại tiến độ. Bắt đầu học lại từ đầu!");
      if (mode !== "learn") {
        setSearchParams({});
      } else {
        await loadStudySession();
      }
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể đặt lại tiến độ"));
    } finally {
      setRestarting(false);
    }
  };

  // Keyboard shortcuts: Space (audio), Enter (reveal), 1-4 (rate), Left/Right (browse mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (!currentWord) return;

      if (e.code === "Space") {
        e.preventDefault();
        playCurrentAudio(autoPlay);
        return;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        setRevealed((prev) => !prev);
        return;
      }

      if (mode === "all") {
        if (e.key === "ArrowLeft" && browseIndex > 0) {
          setBrowseIndex((i) => i - 1);
        } else if (e.key === "ArrowRight" && browseIndex < words.length - 1) {
          setBrowseIndex((i) => i + 1);
        }
        return;
      }

      if (e.key === "1") void handleRate("forgot");
      else if (e.key === "2") void handleRate("vague");
      else if (e.key === "3") void handleRate("almost");
      else if (e.key === "4") void handleRate("remembered");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentWord, playCurrentAudio, autoPlay, mode, browseIndex, words.length, handleRate]);

  // Lightweight 1s ticker while there are learning cards so countdown & due indicator stay live
  useEffect(() => {
    if (mode === "all" || counts.learning <= 0 || !currentWord) return;
    setNowTick(Date.now());
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, counts.learning, currentWord?.id]);

  const nowMs = nowTick + clockOffsetRef.current;
  const isDueNow = Boolean(
    currentWord?.progress?.dueAt && Date.parse(currentWord.progress.dueAt) <= nowMs,
  );
  const isNewCard = !currentWord?.progress;

  const { dueNowCount, otherDueFirst, nextDueInSec } = useMemo(() => {
    if (mode === "all") {
      return { dueNowCount: 0, otherDueFirst: null as VocabularyStudyWord | null, nextDueInSec: null as number | null };
    }
    const learningWords = words.filter((w) => w.progress && !w.progress.masteredAt && w.progress.dueAt);
    const dueSorted = learningWords
      .filter((w) => Date.parse(w.progress!.dueAt!) <= nowMs)
      .sort((a, b) => Date.parse(a.progress!.dueAt!) - Date.parse(b.progress!.dueAt!));

    const otherDue = dueSorted.find((w) => w.id !== currentWord?.id) ?? null;

    let minFutureMs: number | null = null;
    for (const w of learningWords) {
      if (w.id === currentWord?.id) continue;
      const diff = Date.parse(w.progress!.dueAt!) - nowMs;
      if (diff > 0 && (minFutureMs === null || diff < minFutureMs)) {
        minFutureMs = diff;
      }
    }

    return {
      dueNowCount: dueSorted.length,
      otherDueFirst: otherDue,
      nextDueInSec: minFutureMs !== null ? Math.ceil(minFutureMs / 1000) : null,
    };
  }, [mode, words, nowMs, currentWord?.id]);

  const formatCountdown = (sec: number) => {
    if (sec < 60) return `${sec}s`;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return s > 0 ? `${m}p ${s}s` : `${m}p`;
  };

  const safeTotal = counts.total > 0 ? counts.total : 1;
  const masteredPct = Math.min(100, (counts.mastered / safeTotal) * 100);
  const learningPct = Math.min(100 - masteredPct, (counts.learning / safeTotal) * 100);
  const overallPercent = counts.total > 0 ? Math.round((counts.mastered / counts.total) * 100) : 0;

  const activeTopicItem = allTopics.find((t) => t.id === topicId);
  const hasNewWordsToStudy = (activeTopicItem?.newWordsCount ?? 0) > 0;

  const topicSwitcherItems = allTopics.map((t) => ({
    key: t.id,
    label: (
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="truncate max-w-[220px]">{t.title}</span>
        <span className="text-slate-400 shrink-0">
          {t.counts.mastered}/{t.counts.total}
        </span>
      </div>
    ),
    onClick: () => navigate(`/vocabulary/${t.id}`),
  }));

  const currentExample = currentWord?.examples?.[exampleIdx] ?? currentWord?.examples?.[0];

  const isSessionFinished = !loading && mode !== "all" && !currentWord;

  return (
    <div className="h-[100dvh] overflow-hidden flex flex-col bg-gradient-to-b from-amber-50/40 via-white to-slate-50">
      {/* Top Study Header */}
      <header className="shrink-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200/80 px-4 sm:px-6 lg:px-10 py-2">
        <div className="max-w-5xl mx-auto space-y-1.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {/* Left: Back + Logo + Topic Switcher */}
            <div className="flex items-center gap-2 min-w-0">
              <Button
                type="text"
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate("/vocabulary")}
                className="rounded-xl text-slate-600 shrink-0"
              />
              <img
                src={logoImg}
                alt="KATA"
                className="h-7 sm:h-8 object-contain hidden sm:block shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[11px] leading-tight font-bold uppercase tracking-wide text-orange-600">
                  Siêu trí nhớ từ vựng
                </div>
                {allTopics.length > 1 ? (
                  <Dropdown menu={{ items: topicSwitcherItems }} trigger={["click"]}>
                    <button
                      type="button"
                      className="flex items-center gap-1.5 text-sm sm:text-base leading-tight font-semibold text-slate-800 hover:text-indigo-600 transition-colors bg-transparent border-0 p-0 cursor-pointer max-w-[200px] sm:max-w-xs"
                    >
                      <span className="truncate">{topicTitle || "Đang tải..."}</span>
                      <DownOutlined className="text-xs text-orange-500 shrink-0" />
                    </button>
                  </Dropdown>
                ) : (
                  <div className="text-sm sm:text-base leading-tight font-semibold text-slate-800 truncate max-w-[200px] sm:max-w-xs">
                    {topicTitle || "Đang tải..."}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Controls */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {mode === "new" && (
                <Tag color="orange" className="m-0 rounded-full border-none text-sm font-medium">
                  Từ mới
                </Tag>
              )}
              {mode === "all" && (
                <Tag color="blue" className="m-0 rounded-full border-none text-sm font-medium">
                  Xem lại
                </Tag>
              )}

              <Tooltip title={largeText ? "Tắt cỡ chữ lớn" : "Bật cỡ chữ lớn"}>
                <Button
                  size="small"
                  type={largeText ? "primary" : "default"}
                  icon={<FontSizeOutlined />}
                  onClick={() => setLargeText((v) => !v)}
                  className="rounded-full text-sm h-8 px-2.5"
                  style={largeText ? { background: "#4f46e5", borderColor: "#4f46e5" } : undefined}
                >
                  <span className="hidden sm:inline">Chữ lớn</span>
                </Button>
              </Tooltip>

              <Tooltip title={slowMode ? "Đang đọc chậm 0.75x" : "Chuyển sang đọc chậm 0.75x"}>
                <Button
                  size="small"
                  type={slowMode ? "primary" : "default"}
                  icon={<Gauge size={14} />}
                  onClick={() => setSlowMode((v) => !v)}
                  className="rounded-full text-sm h-8 px-2.5 inline-flex items-center gap-1"
                  style={slowMode ? { background: "#ea580c", borderColor: "#ea580c" } : undefined}
                >
                  0.75x
                </Button>
              </Tooltip>

              <Tooltip title={autoPlay ? "Tắt tự phát âm thanh" : "Bật tự phát âm thanh"}>
                <Button
                  size="small"
                  type={autoPlay ? "default" : "dashed"}
                  icon={autoPlay ? <Volume2 size={15} /> : <VolumeX size={15} />}
                  onClick={() => setAutoPlay((v) => !v)}
                  className="rounded-full text-sm h-8 px-2.5 inline-flex items-center gap-1"
                >
                  <span className="hidden sm:inline">{autoPlay ? "Âm: Bật" : "Âm: Tắt"}</span>
                </Button>
              </Tooltip>
            </div>
          </div>

          {/* 3-color Progress Strip */}
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600 shrink-0 font-medium">
              Tiến độ: <b className="text-orange-600">{counts.mastered}</b> / {counts.total} từ
            </span>
            <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden flex">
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
            <span className="text-sm font-semibold text-slate-700 shrink-0 w-10 text-right">
              {overallPercent}%
            </span>
          </div>
        </div>
      </header>

      {/* Main Content — Always fits remaining viewport height without clipping */}
      <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-3 sm:px-6 py-2 sm:py-3 overflow-hidden">
        {loading ? (
          <Spin size="large" />
        ) : words.length === 0 ? (
          <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-8 text-center space-y-4">
            <Empty
              description={
                mode === "new"
                  ? "Không còn từ mới nào chưa thuộc trong khóa này!"
                  : "Khóa từ vựng này chưa có thẻ nào sẵn sàng."
              }
            />
            <Button
              type="primary"
              onClick={() => navigate("/vocabulary")}
              className="rounded-xl text-sm"
              style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
            >
              Quay lại danh sách khóa
            </Button>
          </div>
        ) : isSessionFinished ? (
          /* Completion / Celebration Card */
          <div className="max-w-lg w-full bg-white rounded-3xl border border-emerald-200 shadow-sm p-6 sm:p-8 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <TrophyOutlined className="text-3xl" />
            </div>

            <div className="space-y-1.5">
              <h2 className="m-0 text-xl font-bold text-slate-800">
                {justCompleted
                  ? "Chúc mừng! Bạn đã hoàn thành khóa từ vựng!"
                  : mode === "new"
                    ? "Tuyệt vời! Bạn đã thuộc hết các từ mới!"
                    : "Bạn đã thuộc tất cả từ trong khóa này!"}
              </h2>
              <p className="m-0 text-sm text-slate-500">
                {topicTitle} • {counts.mastered} / {counts.total} từ đã thuộc
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              {topicCompleted && hasNewWordsToStudy && mode !== "new" && (
                <Button
                  type="primary"
                  icon={<StarOutlined />}
                  onClick={() => setSearchParams({ mode: "new" })}
                  className="flex-1 rounded-xl text-sm h-10 font-medium"
                  style={{ background: "#ea580c", borderColor: "#ea580c" }}
                >
                  Chỉ học từ mới
                </Button>
              )}

              <Button
                type="primary"
                icon={<EyeOutlined />}
                onClick={() => setSearchParams({ mode: "all" })}
                className="flex-1 rounded-xl text-sm h-10 font-medium"
                style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
              >
                Xem lại thẻ
              </Button>

              <Popconfirm
                title="Học lại khóa này từ đầu?"
                description="Tiến độ từng thẻ sẽ đặt lại về chưa học. Thành tích hoàn thành khóa vẫn được giữ."
                okText="Học lại"
                cancelText="Huỷ"
                onConfirm={handleRestart}
              >
                <Button
                  icon={<ReloadOutlined />}
                  loading={restarting}
                  className="flex-1 rounded-xl text-sm h-10"
                >
                  Học lại từ đầu
                </Button>
              </Popconfirm>
            </div>

            <Button
              type="link"
              onClick={() => navigate("/vocabulary")}
              className="text-sm text-slate-500"
            >
              ← Về danh sách khóa từ vựng
            </Button>
          </div>
        ) : currentWord ? (
          <div className="w-full max-w-2xl h-full max-h-[580px] flex flex-col min-h-0 gap-2 sm:gap-3">
            {/* 3 Status Dots Strip (Always visible + live due countdown) */}
            <div className="shrink-0 flex items-center justify-center gap-4 sm:gap-5 flex-wrap text-sm font-medium text-slate-700">
              {otherDueFirst ? (
                <Tooltip title="Thẻ đã đến hạn ôn lại — sẽ tự hiện ở thẻ kế tiếp hoặc bấm Ôn ngay">
                  <span className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse inline-block" />
                    <span>Cần ôn ngay: {dueNowCount}</span>
                    <button
                      type="button"
                      onClick={() => {
                        stopAudio();
                        setCurrentWordId(otherDueFirst.id);
                      }}
                      className="px-2 py-0.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                    >
                      Ôn ngay
                    </button>
                  </span>
                </Tooltip>
              ) : (
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                  <span>
                    Đang học: {counts.learning}
                    {nextDueInSec !== null && (
                      <span className="text-slate-400 font-normal ml-1">
                        (ôn sau {formatCountdown(nextDueInSec)})
                      </span>
                    )}
                  </span>
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500 inline-block" />
                Từ mới: {counts.notStarted}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                Đã nhớ: {counts.mastered}
              </span>
            </div>

            {/* Central Flashcard — Flex column filling available height */}
            <div className="flex-1 min-h-0 bg-white rounded-3xl border border-amber-200/80 shadow-sm px-4 sm:px-7 py-3.5 sm:py-5 flex flex-col gap-3 sm:gap-4">
              {/* Top Card Badges */}
              <div className="shrink-0 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  {mode === "all" ? (
                    <Tag color="blue" className="m-0 rounded-full border-none px-3 py-0.5 text-sm">
                      Xem lại
                    </Tag>
                  ) : isDueNow ? (
                    <Tag color="error" className="m-0 rounded-full border-none px-3 py-0.5 text-sm">
                      Ôn lại ngay
                    </Tag>
                  ) : isNewCard ? (
                    <Tag color="processing" className="m-0 rounded-full border-none px-3 py-0.5 text-sm">
                      Từ mới
                    </Tag>
                  ) : (
                    <Tag color="warning" className="m-0 rounded-full border-none px-3 py-0.5 text-sm">
                      Đang học
                    </Tag>
                  )}

                  {currentWord.partOfSpeech && (
                    <Tag className="m-0 rounded-full border-none bg-slate-100 text-slate-600 px-3 py-0.5 text-sm italic">
                      {getPartOfSpeechLabel(currentWord.partOfSpeech)}
                    </Tag>
                  )}
                </div>

                <Tag className="m-0 rounded-full border-none bg-orange-50 text-orange-700 px-3 py-0.5 text-sm font-medium">
                  {mode === "all"
                    ? `Từ ${browseIndex + 1} / ${words.length}`
                    : `Từ #${currentWord.position} / ${counts.total}`}
                </Tag>
              </div>

              {/* Front: Term + Audio (fluid responsive font size, always big & crisp) */}
              <div className="shrink-0 text-center space-y-2.5 py-0.5">
                <div
                  className="font-extrabold text-orange-500 tracking-tight break-words leading-tight"
                  style={{
                    fontSize: largeText
                      ? "clamp(2.5rem, 6.8vh, 4rem)"
                      : "clamp(2.1rem, 5.5vh, 3.25rem)",
                  }}
                >
                  {currentWord.term}
                </div>

                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => playCurrentAudio(autoPlay)}
                    className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border-0 cursor-pointer transition-all text-sm font-semibold ${
                      isPlaying
                        ? "bg-orange-500 text-white shadow-sm"
                        : "bg-orange-100/80 text-orange-700 hover:bg-orange-200/80"
                    }`}
                  >
                    <SoundOutlined />
                    Nghe phát âm
                  </button>
                  <span className="text-sm text-slate-400 hidden sm:inline">
                    (Phím Cách)
                  </span>
                </div>
              </div>

              {/* 3 Content Tabs */}
              <div className="shrink-0 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRevealed(true);
                    setActiveBackTab("meaning");
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-sm font-medium cursor-pointer transition-all ${
                    revealed && activeBackTab === "meaning"
                      ? "bg-amber-50 border-amber-300 text-amber-800 shadow-2xs"
                      : "bg-amber-50/40 border-amber-200/60 text-slate-700 hover:bg-amber-50"
                  }`}
                >
                  <BookOutlined />
                  <span className="truncate">Nghĩa & Phiên âm</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRevealed(true);
                    setActiveBackTab("example");
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-sm font-medium cursor-pointer transition-all ${
                    revealed && activeBackTab === "example"
                      ? "bg-sky-50 border-sky-300 text-sky-800 shadow-2xs"
                      : "bg-sky-50/40 border-sky-200/60 text-slate-700 hover:bg-sky-50"
                  }`}
                >
                  <BulbOutlined />
                  <span>Ví dụ</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRevealed(true);
                    setActiveBackTab("mnemonic");
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-sm font-medium cursor-pointer transition-all ${
                    revealed && activeBackTab === "mnemonic"
                      ? "bg-purple-50 border-purple-300 text-purple-800 shadow-2xs"
                      : "bg-purple-50/40 border-purple-200/60 text-slate-700 hover:bg-purple-50"
                  }`}
                >
                  <StarOutlined />
                  <span>Mẹo nhớ</span>
                </button>
              </div>

              {/* Back Content Box — flex-1 fills remaining card space cleanly */}
              {!revealed ? (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="flex-1 min-h-0 w-full rounded-2xl border-2 border-dashed border-amber-200 bg-amber-50/20 hover:bg-amber-50/50 transition-colors p-4 sm:p-6 flex flex-col items-center justify-center text-center cursor-pointer gap-1.5"
                >
                  <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
                    <EyeOutlined className="text-base" />
                  </div>
                  <div className="text-base font-semibold text-slate-800">
                    Bấm để hiện Nghĩa & Phiên âm
                  </div>
                  <div className="text-sm text-slate-500">
                    Hãy thử nhớ lại nghĩa trong đầu trước khi bấm xem nhé! (Phím Enter)
                  </div>
                </button>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 sm:p-5 flex flex-col justify-center">
                  {activeBackTab === "meaning" && (
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      {currentWord.imageUrl && (
                        <img
                          src={resolveMediaUrl(currentWord.imageUrl)}
                          alt={currentWord.term}
                          className="w-24 h-24 sm:w-28 sm:h-28 object-cover rounded-2xl border border-slate-200 bg-white shrink-0 shadow-2xs"
                        />
                      )}
                      <div className="flex-1 text-center sm:text-left space-y-1.5 min-w-0">
                        <div
                          className={`font-bold text-slate-800 leading-snug ${
                            largeText ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"
                          }`}
                        >
                          {currentWord.meaningVi}
                        </div>
                        {currentWord.ipa && (
                          <div
                            className={`text-indigo-600 font-medium ${
                              largeText ? "text-lg" : "text-base"
                            }`}
                          >
                            {currentWord.ipa}
                          </div>
                        )}
                        {currentWord.partOfSpeech && (
                          <div className="text-sm text-slate-500">
                            Loại từ: {getPartOfSpeechLabel(currentWord.partOfSpeech)}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {activeBackTab === "example" && (
                    <div className="space-y-2">
                      {currentExample ? (
                        <>
                          <div
                            className={`font-semibold text-slate-800 leading-relaxed ${
                              largeText ? "text-xl" : "text-lg"
                            }`}
                          >
                            &ldquo;{currentExample.en}&rdquo;
                          </div>
                          <div
                            className={`text-slate-600 leading-relaxed ${
                              largeText ? "text-base" : "text-sm sm:text-base"
                            }`}
                          >
                            {currentExample.vi}
                          </div>
                          {currentWord.examples.length > 1 && (
                            <div>
                              <Button
                                size="small"
                                type="link"
                                className="p-0 text-sm text-indigo-600"
                                onClick={() =>
                                  setExampleIdx((i) => (i + 1) % currentWord.examples.length)
                                }
                              >
                                Xem ví dụ khác ({exampleIdx + 1}/{currentWord.examples.length})
                              </Button>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-sm text-slate-500 text-center">
                          Chưa có câu ví dụ
                        </div>
                      )}
                    </div>
                  )}

                  {activeBackTab === "mnemonic" && (
                    <div className="space-y-1.5">
                      <div className="text-sm font-semibold text-purple-700 flex items-center gap-1.5">
                        <StarOutlined />
                        Mẹo ghi nhớ nhanh
                      </div>
                      <div
                        className={`text-slate-700 leading-relaxed whitespace-pre-wrap ${
                          largeText ? "text-lg" : "text-base"
                        }`}
                      >
                        {currentWord.mnemonic || "Chưa có mẹo nhớ"}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </main>

      {/* Bottom Rating / Navigation Bar */}
      {!loading && currentWord && (
        <footer className="shrink-0 z-30 bg-white/95 backdrop-blur-xs border-t border-slate-200/80 px-3 sm:px-6 py-2.5 sm:py-3">
          <div className="max-w-3xl mx-auto">
            {mode === "all" ? (
              <div className="flex items-center justify-between gap-3">
                <Button
                  icon={<ArrowLeftOutlined />}
                  disabled={browseIndex === 0}
                  onClick={() => setBrowseIndex((i) => Math.max(0, i - 1))}
                  className="rounded-xl h-10 px-5 text-sm font-medium"
                >
                  Thẻ trước
                </Button>
                <Button
                  type="default"
                  onClick={() => setRevealed((v) => !v)}
                  className="rounded-xl h-10 px-6 text-sm font-medium"
                >
                  {revealed ? "Ẩn mặt sau" : "Hiện mặt sau"}
                </Button>
                <Button
                  type="primary"
                  icon={<ArrowRightOutlined />}
                  iconPosition="end"
                  disabled={browseIndex >= words.length - 1}
                  onClick={() => setBrowseIndex((i) => Math.min(words.length - 1, i + 1))}
                  className="rounded-xl h-10 px-5 text-sm font-medium"
                  style={{ background: "#4f46e5", borderColor: "#4f46e5" }}
                >
                  Thẻ tiếp
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRate("forgot")}
                  className="rounded-2xl border-0 py-2.5 px-3 bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white cursor-pointer transition-all shadow-xs disabled:opacity-60 text-center"
                >
                  <div className="text-sm sm:text-base font-bold leading-tight">CHƯA NHỚ</div>
                  <div className="text-xs text-rose-100 mt-0.5">
                    Lặp lại 1 phút <span className="hidden sm:inline opacity-85">• Phím 1</span>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRate("vague")}
                  className="rounded-2xl border-0 py-2.5 px-3 bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-white cursor-pointer transition-all shadow-xs disabled:opacity-60 text-center"
                >
                  <div className="text-sm sm:text-base font-bold leading-tight">HƠI NHỚ</div>
                  <div className="text-xs text-amber-50 mt-0.5">
                    Lặp lại 3 phút <span className="hidden sm:inline opacity-85">• Phím 2</span>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRate("almost")}
                  className="rounded-2xl border-0 py-2.5 px-3 bg-indigo-500 hover:bg-indigo-600 active:scale-[0.98] text-white cursor-pointer transition-all shadow-xs disabled:opacity-60 text-center"
                >
                  <div className="text-sm sm:text-base font-bold leading-tight">KHÁ NHỚ</div>
                  <div className="text-xs text-indigo-100 mt-0.5">
                    Lặp lại 10 phút <span className="hidden sm:inline opacity-85">• Phím 3</span>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRate("remembered")}
                  className="rounded-2xl border-0 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white cursor-pointer transition-all shadow-xs disabled:opacity-60 text-center"
                >
                  <div className="text-sm sm:text-base font-bold leading-tight flex items-center justify-center gap-1">
                    <CheckCircleOutlined />
                    ĐÃ NHỚ
                  </div>
                  <div className="text-xs text-emerald-100 mt-0.5">
                    Đã thuộc <span className="hidden sm:inline opacity-85">• Phím 4</span>
                  </div>
                </button>
              </div>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
