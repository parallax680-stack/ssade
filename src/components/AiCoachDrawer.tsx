import React, { useEffect, useState } from 'react';
import { X, Bot, Send, Sparkles, AlertCircle, Trash2 } from 'lucide-react';
import {
  AppSettings,
  CurriculumData,
  StudyLogEntry,
  TopicProgress,
  WeeklyPlanItem,
} from '../types';
import { askStudyCoach, CoachHistoryMessage } from '../services/geminiService';
import {
  calculateExamStats,
  collectReviewItems,
  isTopicCompleted,
} from '../utils/progressStats';
import {
  daysUntil,
  formatDuration,
  formatTurkishDate,
  getMondayOfWeekISO,
  getTodayISO,
} from '../utils/dateUtils';
import { MarkdownView } from './MarkdownView';

interface AiCoachDrawerProps {
  open: boolean;
  onClose: () => void;
  curriculum: CurriculumData;
  progressMap: Record<string, TopicProgress>;
  logs: StudyLogEntry[];
  weeklyPlans: WeeklyPlanItem[];
  settings: AppSettings;
  onApiError: (msg: string | null) => void;
}

interface ChatMsg extends CoachHistoryMessage {
  id: string;
}

const COACH_CHAT_STORAGE_KEY = 'ales_ags_kokpit_coach_chat_v1';

const QUICK_PROMPTS = [
  'Bugünkü verilerime göre neye odaklanmalıyım?',
  '2027 ALES/1 ve MEB-AGS-P1 arasında nasıl denge kurayım?',
  'Gecikmiş veya bekleyen tekrarlarımı nasıl toparlarım?',
  'En az çalıştığım dersler için nasıl bir program izlemeliyim?',
];

export const AiCoachDrawer: React.FC<AiCoachDrawerProps> = ({
  open,
  onClose,
  curriculum,
  progressMap,
  logs,
  weeklyPlans,
  settings,
  onApiError,
}) => {
  const [messages, setMessages] = useState<ChatMsg[]>(() => {
    try {
      const raw = localStorage.getItem(COACH_CHAT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ChatMsg[]) : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(COACH_CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore storage quota
    }
  }, [messages]);

  if (!open) return null;

  const stats = calculateExamStats(curriculum, progressMap, settings.oabtEnabled);
  const reviews = collectReviewItems(curriculum, progressMap, settings.oabtEnabled);
  const overdueReviews = reviews
    .filter((r) => r.category === 'overdue')
    .map((r) => r.topic.title);
  const todayReviews = reviews
    .filter((r) => r.category === 'today')
    .map((r) => r.topic.title);

  const inProgressTopics = curriculum.topics
    .filter((t) => progressMap[t.id]?.status === 'in_progress')
    .map((t) => t.title);

  const notedTopicsCount = Object.values(progressMap).filter((p) => p.note?.trim()).length;

  const visibleSubjects = curriculum.subjects.filter(
    (s) => settings.oabtEnabled || !s.isOabt
  );
  const subjectBreakdown = visibleSubjects.map((subj) => {
    const subjTopics = curriculum.topics.filter((t) => t.subjectId === subj.id);
    const done = subjTopics.filter((t) => isTopicCompleted(progressMap[t.id])).length;
    const sec = logs
      .filter((l) => l.subjectId === subj.id)
      .reduce((a, b) => a + b.durationSeconds, 0);
    const weightInfo = subj.weightPercent ? ` (P1: %${subj.weightPercent})` : '';
    return `${subj.name}${weightInfo}: ${done}/${subjTopics.length} konu, ${formatDuration(sec)}`;
  });

  const recentLogsSummary = logs.slice(0, 5).map(
    (l) =>
      `${formatTurkishDate(l.date)} | ${l.topicTitle} (${formatDuration(l.durationSeconds)}, ${l.evaluation})`
  );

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
  const todayPlanTopics = weeklyPlans
    .filter((p) => p.weekStart === weekStart && p.dayIndex === todayIdx && !p.completed)
    .map((p) => curriculum.topics.find((t) => t.id === p.topicId)?.title ?? '')
    .filter(Boolean);

  const handleSend = async (questionText?: string) => {
    const q = (questionText ?? input).trim();
    if (!q || loading) return;

    setError(null);
    const prevHistory = messages.map(({ role, text }) => ({ role, text }));
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: 'user', text: q };
    setMessages((prev) => [...prev, userMsg]);
    if (!questionText) setInput('');
    setLoading(true);

    const res = await askStudyCoach(
      {
        question: q,
        history: prevHistory,
        alesDaysLeft: daysUntil(settings.alesDate),
        agsDaysLeft: daysUntil(settings.agsDate),
        alesPercent: stats.alesPercent,
        agsWeightedPercent: stats.agsWeightedPercent,
        dailyTargetMinutes: settings.dailyTargetMinutes,
        subjectBreakdown,
        recentLogsSummary,
        inProgressTopics,
        overdueReviewTopics: overdueReviews,
        todayReviewTopics: todayReviews,
        todayPlanTopics,
        notedTopicsCount,
      },
      settings.geminiApiKey,
      settings.geminiModels.planner
    );

    setLoading(false);
    if (!res.ok) {
      setError(res.message);
      onApiError(res.message);
      return;
    }

    onApiError(null);
    setMessages((prev) => [
      ...prev,
      { id: `a-${Date.now()}`, role: 'assistant', text: res.data },
    ]);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#e6e6e6] bg-white shadow-2xl dark:border-[#232323] dark:bg-[#151515]">
        <div className="flex items-center justify-between border-b border-[#e6e6e6] px-5 py-4 dark:border-[#232323]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#0b0b0b] text-[#00e0a0]">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#1b1818] dark:text-[#ededed]">
                AI Çalışma Koçu
              </h2>
              <p className="font-mono-tech text-[10px] text-[#767676] dark:text-[#8f8f8f]">
                {settings.geminiModels.planner} • Tam Kokpit Bağlamı
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                onClick={() => setMessages([])}
                className="rounded-[8px] p-1.5 text-[#767676] hover:bg-[#efefef] hover:text-[#e06551] dark:hover:bg-[#1e1e1e]"
                title="Sohbeti Temizle"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-[8px] p-1.5 text-[#767676] hover:bg-[#efefef] dark:hover:bg-[#1e1e1e]"
              aria-label="Kapat"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="space-y-3">
              <div className="rounded-[12px] border border-[#232323] bg-[#0b0b0b] p-3.5 text-xs text-[#ededed]">
                <div className="font-mono-tech flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#00e0a0]">
                  <Sparkles className="h-3.5 w-3.5" /> Tüm Kokpit Verileri Bağlı
                </div>
                <p className="mt-1.5 text-[#9a9a9a]">
                  ALES: <strong className="text-white">%{stats.alesPercent}</strong> ({daysUntil(settings.alesDate)} gün) •
                  MEB-AGS-P1: <strong className="text-white">%{stats.agsWeightedPercent}</strong> ({daysUntil(settings.agsDate)} gün) •
                  Günlük Kayıt: <strong className="text-[#00e0a0]">{logs.length}</strong> •
                  Tekrar: <strong className="text-[#00e0a0]">{overdueReviews.length + todayReviews.length}</strong>
                </p>
              </div>

              <div className="space-y-2">
                <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-widest text-[#767676]">
                  Hızlı Sorular
                </span>
                <div className="flex flex-col gap-2">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      onClick={() => handleSend(qp)}
                      className="rounded-[10px] border border-[#e6e6e6] bg-[#fafafa] px-3.5 py-2.5 text-left text-xs font-medium text-[#1b1818] transition hover:border-[#008a63] hover:bg-[#efefef] dark:border-[#232323] dark:bg-[#111111] dark:text-[#ededed] dark:hover:border-[#00e0a0]"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-[12px] p-3.5 text-xs ${
                m.role === 'user'
                  ? 'ml-8 bg-[#1a1a1a] text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]'
                  : 'mr-4 border border-[#e6e6e6] bg-[#fafafa] dark:border-[#232323] dark:bg-[#111111]'
              }`}
            >
              {m.role === 'user' ? (
                <p className="font-medium">{m.text}</p>
              ) : (
                <MarkdownView content={m.text} />
              )}
            </div>
          ))}

          {loading && (
            <div className="mr-4 rounded-[12px] border border-[#e6e6e6] bg-[#fafafa] p-3.5 text-xs text-[#767676] dark:border-[#232323] dark:bg-[#111111]">
              Kokpit verilerin inceleniyor, yanıt hazırlanıyor...
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#e06551]/40 bg-[#e06551]/10 p-3 text-xs text-[#e06551]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="border-t border-[#e6e6e6] p-4 dark:border-[#232323]">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Çalışma planın veya önceliklerin hakkında sor..."
              className="flex-1 rounded-[10px] border border-[#e2e2e2] bg-[#fafafa] px-3.5 py-2 text-xs text-[#1b1818] focus:border-[#008a63] focus:outline-none dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-white"
            />
            <button
              onClick={() => handleSend()}
              disabled={loading || !input.trim()}
              className="inline-flex items-center justify-center rounded-[10px] bg-[#1a1a1a] px-3.5 py-2 text-white transition hover:bg-black disabled:opacity-50 dark:bg-[#00e0a0] dark:text-[#0b0b0b]"
              aria-label="Gönder"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
