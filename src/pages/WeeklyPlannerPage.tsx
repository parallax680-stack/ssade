import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  ArrowRight,
  Sparkles,
  AlertCircle,
  Check,
} from 'lucide-react';
import {
  AppSettings,
  CurriculumData,
  TopicProgress,
  WeeklyDayConfig,
  WeeklyPlanItem,
} from '../types';
import {
  TURKISH_WEEKDAYS,
  addDaysISO,
  formatTurkishDate,
  getMondayOfWeekISO,
} from '../utils/dateUtils';
import { collectReviewItems } from '../utils/progressStats';
import { generateWeeklyPlanSuggestion } from '../services/geminiService';
import { MarkdownView } from '../components/MarkdownView';

interface WeeklyPlannerPageProps {
  curriculum: CurriculumData;
  progressMap: Record<string, TopicProgress>;
  weeklyPlans: WeeklyPlanItem[];
  weeklyDayConfigs: Record<string, WeeklyDayConfig>;
  settings: AppSettings;
  onAddPlanItem: (item: Omit<WeeklyPlanItem, 'id' | 'createdAt'>) => void;
  onUpdatePlanItem: (id: string, patch: Partial<WeeklyPlanItem>) => void;
  onDeletePlanItem: (id: string) => void;
  onSetDayConfig: (weekStart: string, dayIndex: number, targetMinutes: number, note: string) => void;
  onApiError: (msg: string | null) => void;
}

interface AiSuggestedItem {
  dayIndex: number;
  topicTitle: string;
  plannedMinutes: number;
  note: string;
}

export const WeeklyPlannerPage: React.FC<WeeklyPlannerPageProps> = ({
  curriculum,
  progressMap,
  weeklyPlans,
  weeklyDayConfigs,
  settings,
  onAddPlanItem,
  onUpdatePlanItem,
  onDeletePlanItem,
  onSetDayConfig,
  onApiError,
}) => {
  const [weekStart, setWeekStart] = useState<string>(() => getMondayOfWeekISO());
  const [addingDay, setAddingDay] = useState<number | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    curriculum.topics[0]?.id ?? ''
  );
  const [plannedMinutes, setPlannedMinutes] = useState<number>(60);
  const [itemNote, setItemNote] = useState<string>('');

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiMarkdown, setAiMarkdown] = useState<string | null>(null);
  const [aiSuggestedItems, setAiSuggestedItems] = useState<AiSuggestedItem[]>([]);

  const visibleTopics = curriculum.topics.filter((t) => {
    const subj = curriculum.subjects.find((s) => s.id === t.subjectId);
    return subj && (settings.oabtEnabled || !subj.isOabt);
  });

  const topicMap = new Map(curriculum.topics.map((t) => [t.id, t]));

  const shiftWeek = (deltaDays: number) => {
    setWeekStart((prev) => addDaysISO(prev, deltaDays));
  };

  const handleGenerateAiPlan = async () => {
    setAiError(null);
    setAiLoading(true);

    const completedTopics: string[] = [];
    const inProgressTopics: string[] = [];
    const notStartedTopics: string[] = [];

    for (const t of visibleTopics) {
      const st = progressMap[t.id]?.status ?? 'not_started';
      if (st === 'mastered' || st === 'completed_pending_review') completedTopics.push(t.title);
      else if (st === 'in_progress') inProgressTopics.push(t.title);
      else notStartedTopics.push(t.title);
    }

    const dueReviews = collectReviewItems(curriculum, progressMap, settings.oabtEnabled)
      .filter((r) => r.category === 'today' || r.category === 'overdue')
      .map((r) => r.topic.title);

    const existingWeekItems = weeklyPlans.filter((p) => p.weekStart === weekStart);
    const existingPlanSummary = existingWeekItems
      .map((p) => `${TURKISH_WEEKDAYS[p.dayIndex]}: ${topicMap.get(p.topicId)?.title ?? ''}`)
      .join('; ');

    const res = await generateWeeklyPlanSuggestion(
      {
        dailyTargetMinutes: settings.dailyTargetMinutes,
        completedTopics,
        inProgressTopics,
        notStartedTopics,
        dueReviewTopics: dueReviews,
        existingPlanSummary,
      },
      settings.geminiApiKey,
      settings.geminiModels.planner
    );

    setAiLoading(false);
    if (!res.ok) {
      setAiError(res.message);
      onApiError(res.message);
      return;
    }

    onApiError(null);
    setAiMarkdown(res.data);

    // Extract optional JSON block for one-click import
    const jsonMatch = res.data.match(/```json\s*([\s\S]*?)```/i);
    if (jsonMatch?.[1]) {
      try {
        const parsed = JSON.parse(jsonMatch[1]) as AiSuggestedItem[];
        if (Array.isArray(parsed)) {
          setAiSuggestedItems(parsed);
        }
      } catch {
        setAiSuggestedItems([]);
      }
    } else {
      setAiSuggestedItems([]);
    }
  };

  const applyAiSuggestions = () => {
    let addedCount = 0;
    for (const item of aiSuggestedItems) {
      const matched = visibleTopics.find(
        (t) =>
          t.title.toLowerCase() === item.topicTitle?.toLowerCase() ||
          t.title.toLowerCase().includes(item.topicTitle?.toLowerCase() ?? '___')
      );
      if (matched && item.dayIndex >= 0 && item.dayIndex <= 6) {
        onAddPlanItem({
          weekStart,
          dayIndex: item.dayIndex,
          topicId: matched.id,
          plannedMinutes: Number(item.plannedMinutes) || 60,
          completed: false,
          note: item.note || 'AI önerisi',
        });
        addedCount++;
      }
    }
    if (addedCount > 0) {
      setAiSuggestedItems([]);
      setAiMarkdown(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#1b1818] dark:text-[#ededed]">
            Haftalık Çalışma Planı
          </h2>
          <p className="text-sm text-[#767676] dark:text-[#8f8f8f]">
            7 günlük çalışma programınızı oluşturun, geçmiş haftaları inceleyin veya AI koçtan öneri alın.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-[#e6e6e6] bg-white px-2 py-1 dark:border-[#232323] dark:bg-[#151515]">
            <button
              onClick={() => shiftWeek(-7)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Önceki Hafta"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
              {formatTurkishDate(weekStart)} — {formatTurkishDate(addDaysISO(weekStart, 6))}
            </span>
            <button
              onClick={() => shiftWeek(7)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Sonraki Hafta"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            onClick={handleGenerateAiPlan}
            disabled={aiLoading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1a1a1a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-black dark:bg-[#00e0a0] dark:text-[#0b0b0b] dark:hover:bg-[#00c98f] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {aiLoading
              ? 'Plan Hazırlanıyor...'
              : `AI Haftalık Plan Öner (${settings.geminiModels.planner})`}
          </button>
        </div>
      </div>

      {aiError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{aiError}</span>
        </div>
      )}

      {/* AI Öneri Önizleme Paneli */}
      {aiMarkdown && (
        <div className="rounded-2xl border border-[#e6e6e6] bg-[#fafafa] p-5 dark:border-[#232323] dark:bg-[#111111]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-indigo-900 dark:text-indigo-200">
                AI Haftalık Plan Önerisi (Onayınızı Bekliyor)
              </h3>
              <p className="text-xs text-indigo-700 dark:text-indigo-300">
                Mevcut planınızın üzerine otomatik yazılmaz. İnceleyip onaylarsanız plana eklenir.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {aiSuggestedItems.length > 0 && (
                <button
                  onClick={applyAiSuggestions}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#008a63] dark:bg-[#00e0a0] dark:text-[#0b0b0b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Check className="h-3.5 w-3.5" /> Onayla ve Plana Ekle ({aiSuggestedItems.length} kayıt)
                </button>
              )}
              <button
                onClick={() => {
                  setAiMarkdown(null);
                  setAiSuggestedItems([]);
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Kapat
              </button>
            </div>
          </div>
          <MarkdownView content={aiMarkdown.replace(/```json[\s\S]*?```/i, '')} />
        </div>
      )}

      {/* 7 Gün Grid */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TURKISH_WEEKDAYS.map((dayName, dayIndex) => {
          const dayISO = addDaysISO(weekStart, dayIndex);
          const dayItems = weeklyPlans.filter(
            (p) => p.weekStart === weekStart && p.dayIndex === dayIndex
          );
          const cfg = weeklyDayConfigs[`${weekStart}_${dayIndex}`] ?? {
            weekStart,
            dayIndex,
            targetMinutes: settings.dailyTargetMinutes,
            note: '',
          };
          const totalPlanned = dayItems.reduce((acc, i) => acc + i.plannedMinutes, 0);

          return (
            <div
              key={dayIndex}
              className="flex flex-col justify-between rounded-2xl border border-[#e6e6e6] bg-white p-4 shadow-xs dark:border-[#232323] dark:bg-[#151515]"
            >
              <div>
                <div className="flex items-center justify-between border-b border-[#f0f0f0] pb-3 dark:border-[#232323]">
                  <div>
                    <h3 className="text-sm font-bold text-[#1b1818] dark:text-[#ededed]">{dayName}</h3>
                    <span className="text-xs text-[#767676] dark:text-[#8f8f8f]">
                      {formatTurkishDate(dayISO)}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-semibold text-[#008a63] dark:text-[#00e0a0]">
                      {totalPlanned} / {cfg.targetMinutes} dk
                    </div>
                    <button
                      onClick={() => setAddingDay(addingDay === dayIndex ? null : dayIndex)}
                      className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
                    >
                      <Plus className="h-3.5 w-3.5" /> Konu Ekle
                    </button>
                  </div>
                </div>

                {/* Günlük Hedef & Not */}
                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={cfg.note}
                    onChange={(e) =>
                      onSetDayConfig(weekStart, dayIndex, cfg.targetMinutes, e.target.value)
                    }
                    placeholder="Günlük not..."
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-[#232323] dark:bg-slate-800/60 dark:text-slate-200"
                  />
                  <input
                    type="number"
                    value={cfg.targetMinutes}
                    onChange={(e) =>
                      onSetDayConfig(
                        weekStart,
                        dayIndex,
                        Number(e.target.value) || 0,
                        cfg.note
                      )
                    }
                    className="w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-[#232323] dark:bg-slate-800/60 dark:text-slate-200"
                    title="Günlük hedef (dk)"
                  />
                </div>

                {/* Yeni Konu Ekleme Kutusu */}
                {addingDay === dayIndex && (
                  <div className="mt-3 space-y-2 rounded-xl border border-[#e6e6e6] bg-[#fafafa] p-3 dark:border-[#232323] dark:bg-[#111111]">
                    <select
                      value={selectedTopicId}
                      onChange={(e) => setSelectedTopicId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {visibleTopics.map((t) => (
                        <option key={t.id} value={t.id}>
                          [{t.pool === 'common' ? 'ORTAK' : t.pool.toUpperCase()}] {t.title}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={10}
                        step={15}
                        value={plannedMinutes}
                        onChange={(e) => setPlannedMinutes(Number(e.target.value) || 30)}
                        className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        placeholder="dk"
                      />
                      <input
                        type="text"
                        value={itemNote}
                        onChange={(e) => setItemNote(e.target.value)}
                        placeholder="Kısa açıklama..."
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                    <button
                      onClick={() => {
                        if (!selectedTopicId) return;
                        onAddPlanItem({
                          weekStart,
                          dayIndex,
                          topicId: selectedTopicId,
                          plannedMinutes,
                          completed: false,
                          note: itemNote.trim(),
                        });
                        setItemNote('');
                        setAddingDay(null);
                      }}
                      className="w-full rounded-lg bg-[#1a1a1a] dark:bg-[#00e0a0] dark:text-[#0b0b0b] py-1.5 text-xs font-semibold text-white hover:bg-black dark:hover:bg-[#00c98f]"
                    >
                      Ekle
                    </button>
                  </div>
                )}

                {/* Planlanan Çalışmalar */}
                <div className="mt-3 space-y-2">
                  {dayItems.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">Planlanan konu yok</p>
                  ) : (
                    dayItems.map((item) => {
                      const topic = topicMap.get(item.topicId);
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            item.completed
                              ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-500/20 dark:bg-emerald-500/5'
                              : 'border-slate-200 bg-slate-50/70 dark:border-[#232323] dark:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              onClick={() =>
                                onUpdatePlanItem(item.id, { completed: !item.completed })
                              }
                              className="flex items-start gap-2 text-left"
                            >
                              {item.completed ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                              ) : (
                                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                              )}
                              <div>
                                <div
                                  className={`font-semibold ${
                                    item.completed
                                      ? 'line-through text-slate-500'
                                      : 'text-slate-900 dark:text-slate-100'
                                  }`}
                                >
                                  {topic?.title ?? 'Konu'}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {item.plannedMinutes} dk {item.note ? `• ${item.note}` : ''}
                                </div>
                              </div>
                            </button>

                            <div className="flex items-center gap-1">
                              {!item.completed && (
                                <button
                                  onClick={() =>
                                    onUpdatePlanItem(item.id, {
                                      dayIndex: (item.dayIndex + 1) % 7,
                                    })
                                  }
                                  className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700"
                                  title="Sonraki Güne Taşı"
                                >
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() => onDeletePlanItem(item.id)}
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                                title="Sil"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
