import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Play,
  Pause,
  Square,
  RotateCcw,
  AlertTriangle,
  Sparkles,
  BookOpen,
  CalendarCheck2,
} from 'lucide-react';
import {
  ActiveTimerState,
  AppSettings,
  CurriculumData,
  CurriculumTopic,
  StudyLogEntry,
  TopicProgress,
  TopicReviews,
  WeeklyPlanItem,
} from '../types';
import {
  daysUntil,
  formatDuration,
  formatStopwatch,
  formatTurkishDate,
  getMondayOfWeekISO,
  getTodayISO,
} from '../utils/dateUtils';
import {
  calculateExamStats,
  collectReviewItems,
} from '../utils/progressStats';

interface DashboardPageProps {
  curriculum: CurriculumData;
  progressMap: Record<string, TopicProgress>;
  weeklyPlans: WeeklyPlanItem[];
  settings: AppSettings;
  timer: ActiveTimerState;
  elapsedSeconds: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onStartTimer: (topicId: string) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onFinishTimer: (desc: string, evaluation: StudyLogEntry['evaluation']) => void;
  onDiscardTimer: () => void;
  onToggleReview: (topicId: string, stageKey: keyof TopicReviews) => void;
  onUpdateReviewDate: (topicId: string, stageKey: keyof TopicReviews, date: string) => void;
  onSelectTopic: (topic: CurriculumTopic) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  curriculum,
  progressMap,
  weeklyPlans,
  settings,
  timer,
  elapsedSeconds,
  onUpdateSettings,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onFinishTimer,
  onDiscardTimer,
  onToggleReview,
  onUpdateReviewDate,
  onSelectTopic,
}) => {
  const [selectedTimerTopicId, setSelectedTimerTopicId] = useState<string>(
    timer.topicId ?? curriculum.topics[0]?.id ?? ''
  );
  const [finishDesc, setFinishDesc] = useState('');
  const [finishEval, setFinishEval] = useState<StudyLogEntry['evaluation']>('Verimli');
  const [reviewTab, setReviewTab] = useState<'today' | 'overdue' | 'upcoming' | 'completed'>(
    'today'
  );

  const stats = calculateExamStats(curriculum, progressMap, settings.oabtEnabled);
  const allReviews = collectReviewItems(curriculum, progressMap, settings.oabtEnabled);

  const overdueReviews = allReviews.filter((r) => r.category === 'overdue');
  const todayReviews = allReviews.filter((r) => r.category === 'today');
  const upcomingReviews = allReviews.filter((r) => r.category === 'upcoming');
  const completedReviews = allReviews.filter((r) => r.category === 'completed');

  const activeReviews =
    reviewTab === 'overdue'
      ? overdueReviews
      : reviewTab === 'today'
      ? todayReviews
      : reviewTab === 'upcoming'
      ? upcomingReviews
      : completedReviews;

  const alesDays = daysUntil(settings.alesDate);
  const agsDays = daysUntil(settings.agsDate);

  const activeTimerTopic = timer.topicId
    ? curriculum.topics.find((t) => t.id === timer.topicId)
    : null;

  const visibleTopics = curriculum.topics.filter((t) => {
    const subj = curriculum.subjects.find((s) => s.id === t.subjectId);
    return subj && (settings.oabtEnabled || !subj.isOabt);
  });

  const weekStart = getMondayOfWeekISO();
  const todayISO = getTodayISO();
  const todayIdx = Math.max(
    0,
    Math.min(
      6,
      Math.round(
        (new Date(todayISO).getTime() - new Date(weekStart).getTime()) / (1000 * 60 * 60 * 24)
      )
    )
  );
  const todayPlanItems = weeklyPlans.filter(
    (p) => p.weekStart === weekStart && p.dayIndex === todayIdx
  );

  return (
    <div className="space-y-5">
      {/* Kompakt Üst Başlık + Durum Şeridi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono-tech text-[10px] font-medium uppercase tracking-widest text-[#008a63] dark:text-[#00e0a0]">
            ÇALIŞMA KOKPİTİ // GENEL BAKIŞ
          </span>
          <h2 className="text-xl font-bold tracking-tight text-[#1b1818] dark:text-[#ededed]">
            Genel Bakış ve Tekrar Merkezi
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="whitespace-nowrap rounded-[8px] border border-[#e6e6e6] bg-white px-2.5 py-1 font-medium text-[#1b1818] dark:border-[#232323] dark:bg-[#151515] dark:text-[#ededed]">
            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#00e0a0]" />
            Biten: <strong className="tabular-nums">{stats.totalCompleted}</strong>
          </span>
          <span className="whitespace-nowrap rounded-[8px] border border-[#e6e6e6] bg-white px-2.5 py-1 font-medium text-[#1b1818] dark:border-[#232323] dark:bg-[#151515] dark:text-[#ededed]">
            Çalışılan: <strong className="tabular-nums">{stats.totalInProgress}</strong>
          </span>
          <span className="whitespace-nowrap rounded-[8px] border border-[#e6e6e6] bg-white px-2.5 py-1 font-medium text-[#767676] dark:border-[#232323] dark:bg-[#151515] dark:text-[#8f8f8f]">
            Başlanmamış: <strong className="tabular-nums">{stats.totalNotStarted}</strong>
          </span>
          <span className="whitespace-nowrap rounded-[8px] border border-[#e6e6e6] bg-white px-2.5 py-1 font-medium text-[#008a63] dark:border-[#232323] dark:bg-[#151515] dark:text-[#00e0a0]">
            Tekrar Bekleyen: <strong className="tabular-nums">{stats.totalPendingReview}</strong>
          </span>
        </div>
      </div>

      {/* Birleştirilmiş Sınav Sayaç & İlerleme Kartları */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* ALES Kartı */}
        <div className="rounded-[20px] border border-[#e6e6e6] bg-white p-5 transition-colors hover:border-[#008a63]/40 dark:border-[#232323] dark:bg-[#151515] dark:hover:border-[#00e0a0]/40">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-mono-tech inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#767676] dark:text-[#8f8f8f]">
                <CalendarClock className="h-3.5 w-3.5 text-[#008a63] dark:text-[#00e0a0]" /> 2027 ALES/1
              </span>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="tabular-nums text-3xl font-bold tracking-tight text-[#1b1818] dark:text-[#ededed]">
                  {alesDays >= 0 ? `${alesDays} gün` : 'Tarih Geçti'}
                </span>
                <span className="text-xs text-[#767676] dark:text-[#8f8f8f]">kaldı</span>
              </div>
            </div>
            <div className="text-right">
              <span
                className={`font-mono-tech inline-block rounded-[4px] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                  settings.alesDateEstimated
                    ? 'bg-[#efefef] text-[#434343] dark:bg-[#232323] dark:text-[#9a9a9a]'
                    : 'bg-[#00e0a0]/20 text-[#008a63] dark:bg-[#00e0a0]/15 dark:text-[#00e0a0]'
                }`}
              >
                {settings.alesDateEstimated ? 'Tahmini' : 'ÖSYM 2027'}
              </span>
              <div className="tabular-nums mt-1 text-lg font-bold text-[#008a63] dark:text-[#00e0a0]">
                %{stats.alesPercent}
              </div>
            </div>
          </div>

          <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[#f3f1f2] dark:bg-[#232323]">
            <div
              className="h-full w-full origin-left rounded-full bg-[#1b1818] transition-transform duration-300 ease-out dark:bg-[#00e0a0]"
              style={{ transform: `scaleX(${stats.alesPercent / 100})` }}
            />
          </div>

          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#f0f0f0] pt-3 text-xs dark:border-[#232323]">
            <span className="text-[#767676] dark:text-[#8f8f8f]">
              {stats.alesCompleted}/{stats.alesTotal} konu (Ortak {stats.commonCompleted}/{stats.commonTotal} • Özel {stats.alesOnlyCompleted}/{stats.alesOnlyTotal})
            </span>
            <input
              type="date"
              value={settings.alesDate}
              onChange={(e) =>
                onUpdateSettings({ alesDate: e.target.value, alesDateEstimated: true })
              }
              className="font-mono-tech shrink-0 rounded-[6px] border border-[#e2e2e2] bg-[#fafafa] px-2 py-1 text-[11px] text-[#1b1818] dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-[#ededed]"
            />
          </div>
        </div>

        {/* MEB-AGS-P1 Kartı */}
        <div className="rounded-[20px] border border-[#e6e6e6] bg-white p-5 transition-colors hover:border-[#008a63]/40 dark:border-[#232323] dark:bg-[#151515] dark:hover:border-[#00e0a0]/40">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-mono-tech inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#767676] dark:text-[#8f8f8f]">
                <CalendarClock className="h-3.5 w-3.5 text-[#008a63] dark:text-[#00e0a0]" /> 2027 MEB-AGS-P1
              </span>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="tabular-nums text-3xl font-bold tracking-tight text-[#1b1818] dark:text-[#ededed]">
                  {agsDays >= 0 ? `${agsDays} gün` : 'Tarih Geçti'}
                </span>
                <span className="text-xs text-[#767676] dark:text-[#8f8f8f]">kaldı</span>
              </div>
            </div>
            <div className="text-right">
              <span
                className={`font-mono-tech inline-block rounded-[4px] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                  settings.agsDateEstimated
                    ? 'bg-[#efefef] text-[#434343] dark:bg-[#232323] dark:text-[#9a9a9a]'
                    : 'bg-[#00e0a0]/20 text-[#008a63] dark:bg-[#00e0a0]/15 dark:text-[#00e0a0]'
                }`}
              >
                {settings.agsDateEstimated ? 'Tahmini' : 'ÖSYM 2027'}
              </span>
              <div className="tabular-nums mt-1 text-lg font-bold text-[#008a63] dark:text-[#00e0a0]">
                %{stats.agsWeightedPercent}
              </div>
            </div>
          </div>

          <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[#f3f1f2] dark:bg-[#232323]">
            <div
              className="h-full w-full origin-left rounded-full bg-[#008a63] transition-transform duration-300 ease-out dark:bg-[#00e0a0]"
              style={{ transform: `scaleX(${stats.agsWeightedPercent / 100})` }}
            />
          </div>

          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#f0f0f0] pt-3 text-xs dark:border-[#232323]">
            <span className="text-[#767676] dark:text-[#8f8f8f]">
              {stats.agsCompleted}/{stats.agsTotal} konu (Ortak {stats.commonCompleted}/{stats.commonTotal} • Özel {stats.agsOnlyCompleted}/{stats.agsOnlyTotal})
            </span>
            <input
              type="date"
              value={settings.agsDate}
              onChange={(e) =>
                onUpdateSettings({ agsDate: e.target.value, agsDateEstimated: true })
              }
              className="font-mono-tech shrink-0 rounded-[6px] border border-[#e2e2e2] bg-[#fafafa] px-2 py-1 text-[11px] text-[#1b1818] dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-[#ededed]"
            />
          </div>
        </div>
      </div>

      {/* 2 Sütunlu Odak Alanı: Obsidian Terminal Kronometre + Bugünün Odağı */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Obsidian Odak Kronometresi (awwwards-mcp .tool-output stili) */}
        <div className="flex flex-col justify-between overflow-hidden rounded-[16px] border border-[#232323] bg-[#0b0b0b] text-[#ededed]">
          <div className="flex items-center justify-between border-b border-[#232323] bg-[#151515] px-4 py-2.5">
            <span className="font-mono-tech flex items-center gap-2 text-[10px] font-medium uppercase tracking-widest text-[#9a9a9a]">
              <span className={`h-2 w-2 rounded-full ${timer.isRunning ? 'animate-pulse bg-[#00e0a0]' : 'bg-[#008a63]'}`} />
              ODAK KRONOMETRESİ
            </span>
            <span className="font-mono-tech text-[10px] text-[#767676]">OTOMATİK GÜNLÜK</span>
          </div>

          <div className="flex flex-1 flex-col justify-between p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-[#9a9a9a]">Geçen Çalışma Süresi</div>
                <div className="font-mono-tech tabular-nums mt-0.5 text-3xl font-bold tracking-tight text-[#00e0a0]">
                  {formatStopwatch(elapsedSeconds)}
                </div>
              </div>
              <Clock className="h-7 w-7 text-[#2c2c2c]" />
            </div>

            <div className="mt-4 border-t border-[#232323] pt-3.5">
              {!timer.topicId ? (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedTimerTopicId}
                    onChange={(e) => setSelectedTimerTopicId(e.target.value)}
                    className="min-w-[180px] flex-1 rounded-[8px] border border-[#2c2c2c] bg-[#151515] px-3 py-2 text-xs text-[#ededed] focus:border-[#00e0a0] focus:outline-none"
                  >
                    {visibleTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        [{t.pool === 'common' ? 'ORTAK' : t.pool.toUpperCase()}] {t.title}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => selectedTimerTopicId && onStartTimer(selectedTimerTopicId)}
                    className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#00e0a0] px-4 py-2 text-xs font-semibold text-[#0b0b0b] transition hover:bg-[#00c98f]"
                  >
                    <Play className="h-3.5 w-3.5" /> Başlat
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[#232323] bg-[#151515] px-3 py-2 text-xs">
                    <span className="flex items-center gap-1.5 truncate font-medium text-[#ededed]">
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#00e0a0]" />
                      <span className="truncate">{activeTimerTopic?.title ?? 'Seçili Konu'}</span>
                    </span>
                    <span className="font-mono-tech shrink-0 text-[11px] text-[#8f8f8f]">
                      Toplam: {formatDuration((progressMap[timer.topicId]?.totalStudySeconds ?? 0) + elapsedSeconds)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {timer.isRunning ? (
                      <button
                        onClick={onPauseTimer}
                        className="inline-flex items-center gap-1 rounded-[8px] bg-[#ecb944] px-3 py-1.5 text-xs font-semibold text-[#0b0b0b] hover:opacity-90"
                      >
                        <Pause className="h-3.5 w-3.5" /> Duraklat
                      </button>
                    ) : (
                      <button
                        onClick={onResumeTimer}
                        className="inline-flex items-center gap-1 rounded-[8px] bg-[#00e0a0] px-3 py-1.5 text-xs font-semibold text-[#0b0b0b] hover:bg-[#00c98f]"
                      >
                        <Play className="h-3.5 w-3.5" /> Devam
                      </button>
                    )}

                    <input
                      type="text"
                      value={finishDesc}
                      onChange={(e) => setFinishDesc(e.target.value)}
                      placeholder="Kısa not..."
                      className="min-w-[110px] flex-1 rounded-[8px] border border-[#2c2c2c] bg-[#151515] px-2.5 py-1.5 text-xs text-[#ededed] placeholder:text-[#767676]"
                    />

                    <select
                      value={finishEval}
                      onChange={(e) => setFinishEval(e.target.value as StudyLogEntry['evaluation'])}
                      className="rounded-[8px] border border-[#2c2c2c] bg-[#151515] px-2 py-1.5 text-xs text-[#ededed]"
                    >
                      <option value="Verimli">Verimli</option>
                      <option value="Orta">Orta</option>
                      <option value="Zorlayıcı">Zorlayıcı</option>
                    </select>

                    <button
                      onClick={() => {
                        onFinishTimer(finishDesc.trim() || 'Odak sayacı oturumu', finishEval);
                        setFinishDesc('');
                      }}
                      className="inline-flex items-center gap-1 rounded-[8px] bg-white px-3 py-1.5 text-xs font-semibold text-[#0b0b0b] hover:bg-[#efefef]"
                    >
                      <Square className="h-3 w-3" /> Bitir
                    </button>

                    <button
                      onClick={onDiscardTimer}
                      className="rounded-[8px] border border-[#2c2c2c] p-1.5 text-[#8f8f8f] hover:bg-[#1e1e1e] hover:text-white"
                      title="İptal Et"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bugünün Planlanan Konuları */}
        <div className="flex flex-col justify-between rounded-[20px] border border-[#e6e6e6] bg-white p-5 dark:border-[#232323] dark:bg-[#151515]">
          <div className="flex items-center justify-between border-b border-[#f0f0f0] pb-3 dark:border-[#232323]">
            <div className="flex items-center gap-2">
              <CalendarCheck2 className="h-4 w-4 text-[#008a63] dark:text-[#00e0a0]" />
              <h3 className="text-sm font-bold text-[#1b1818] dark:text-[#ededed]">
                Bugünün Planlanan Konuları
              </h3>
            </div>
            <span className="font-mono-tech text-[11px] text-[#767676] dark:text-[#8f8f8f]">
              {todayPlanItems.filter((p) => p.completed).length}/{todayPlanItems.length} TAMAMLANDI
            </span>
          </div>

          <div className="mt-3 flex-1 space-y-2">
            {todayPlanItems.length === 0 ? (
              <div className="flex h-full min-h-[100px] items-center justify-center rounded-[10px] border border-dashed border-[#e2e2e2] text-xs text-[#767676] dark:border-[#2c2c2c] dark:text-[#8f8f8f]">
                Bugün için haftalık plana eklenmiş konu yok.
              </div>
            ) : (
              todayPlanItems.slice(0, 4).map((p) => {
                const t = curriculum.topics.find((x) => x.id === p.topicId);
                return (
                  <div
                    key={p.id}
                    onClick={() => t && onSelectTopic(t)}
                    className="flex cursor-pointer items-center justify-between rounded-[10px] border border-[#e6e6e6] bg-[#fafafa] px-3 py-2 text-xs transition hover:bg-[#efefef] dark:border-[#232323] dark:bg-[#111111] dark:hover:bg-[#1e1e1e]"
                  >
                    <span
                      className={`truncate font-medium ${
                        p.completed
                          ? 'line-through text-[#767676]'
                          : 'text-[#1b1818] dark:text-[#ededed]'
                      }`}
                    >
                      {t?.title ?? 'Konu'}
                    </span>
                    <span className="font-mono-tech shrink-0 text-[11px] text-[#767676]">
                      {p.plannedMinutes} dk
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Akıllı Tekrar Merkezi */}
      <div className="rounded-[20px] border border-[#e6e6e6] bg-white p-5 dark:border-[#232323] dark:bg-[#151515]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono-tech text-[10px] font-medium uppercase tracking-widest text-[#767676] dark:text-[#8f8f8f]">
              3 — 7 — 30 GÜN DÖNGÜSÜ
            </span>
            <h3 className="text-base font-bold text-[#1b1818] dark:text-[#ededed]">
              Akıllı Tekrar Merkezi
            </h3>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'today', label: `Bugün (${todayReviews.length})` },
              { id: 'overdue', label: `Gecikmiş (${overdueReviews.length})` },
              { id: 'upcoming', label: `Yaklaşan (${upcomingReviews.length})` },
              { id: 'completed', label: `Tamamlanan (${completedReviews.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setReviewTab(t.id as typeof reviewTab)}
                className={`rounded-[8px] px-3 py-1.5 text-xs font-semibold transition ${
                  reviewTab === t.id
                    ? 'bg-[#1a1a1a] text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]'
                    : 'bg-[#f3f1f2] text-[#434343] hover:bg-[#efefef] dark:bg-[#1e1e1e] dark:text-[#9a9a9a] dark:hover:bg-[#282829]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {activeReviews.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[#e2e2e2] py-8 text-center text-sm text-[#767676] dark:border-[#2c2c2c] dark:text-[#8f8f8f]">
              <Sparkles className="mx-auto mb-2 h-5 w-5 text-[#008a63] dark:text-[#00e0a0]" />
              Bu kategoride gösterilecek tekrar kaydı yok.
            </div>
          ) : (
            activeReviews.map((item) => (
              <div
                key={`${item.topic.id}-${item.stageKey}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#e6e6e6] bg-[#fafafa] px-4 py-3 transition hover:bg-[#efefef] dark:border-[#232323] dark:bg-[#111111] dark:hover:bg-[#1e1e1e]"
              >
                <div
                  className="min-w-0 flex-1 cursor-pointer"
                  onClick={() => onSelectTopic(item.topic)}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {item.category === 'overdue' && (
                      <AlertTriangle className="h-4 w-4 text-[#e06551]" />
                    )}
                    <span className="truncate text-sm font-semibold text-[#1b1818] dark:text-[#ededed]">
                      {item.topic.title}
                    </span>
                    <span className="font-mono-tech rounded-[4px] bg-[#efefef] px-2 py-0.5 text-[10px] font-medium text-[#434343] dark:bg-[#232323] dark:text-[#9a9a9a]">
                      {item.stageLabel}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#767676] dark:text-[#8f8f8f]">
                    {item.subjectName} • Planlanan: {formatTurkishDate(item.dueDate)}
                    {item.completedAt && ` • Yapıldı: ${formatTurkishDate(item.completedAt)}`}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={item.dueDate}
                    onChange={(e) =>
                      onUpdateReviewDate(item.topic.id, item.stageKey, e.target.value)
                    }
                    className="font-mono-tech rounded-[6px] border border-[#e2e2e2] bg-white px-2 py-1 text-[11px] text-[#1b1818] dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-[#ededed]"
                    title="Tekrar tarihini değiştir"
                  />
                  {item.category !== 'completed' && (
                    <button
                      onClick={() => onToggleReview(item.topic.id, item.stageKey)}
                      className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#1a1a1a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-black dark:bg-[#00e0a0] dark:text-[#0b0b0b] dark:hover:bg-[#00c98f]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Tekrar Edildi
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
