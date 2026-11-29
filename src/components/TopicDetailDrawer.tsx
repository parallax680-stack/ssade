import React, { useState } from 'react';
import {
  X,
  Clock,
  CheckCircle2,
  Circle,
  Sparkles,
  Lightbulb,
  Copy,
  FilePlus2,
  Trash2,
  Eye,
  Edit3,
  Play,
  AlertCircle,
  CheckSquare,
  Square,
} from 'lucide-react';
import {
  AppSettings,
  CurriculumSubject,
  CurriculumTopic,
  TopicProgress,
  TopicReviews,
  TopicStatus,
} from '../types';
import { formatDuration, formatTurkishDate } from '../utils/dateUtils';
import { MarkdownView } from './MarkdownView';
import {
  generateQuickSummaryAndMemory,
  generateSimpleExplanation,
} from '../services/geminiService';

interface TopicDetailDrawerProps {
  topic: CurriculumTopic | null;
  subject: CurriculumSubject | null;
  progress: TopicProgress | null;
  settings: AppSettings;
  isTimerActiveHere: boolean;
  onClose: () => void;
  onUpdateStatus: (topicId: string, status: TopicStatus) => void;
  onToggleReview: (topicId: string, stage: keyof TopicReviews) => void;
  onUpdateReviewDate: (topicId: string, stage: keyof TopicReviews, date: string) => void;
  onToggleSubtopic: (topicId: string, subtopicId: string) => void;
  onUpdateNote: (topicId: string, note: string) => void;
  onUpdateAiContent: (
    topicId: string,
    field: 'aiSummary' | 'aiSimpleExplanation',
    content: string | null
  ) => void;
  onStartTimer: (topicId: string) => void;
  onApiError: (msg: string | null) => void;
}

const STATUS_OPTIONS: Array<{ value: TopicStatus; label: string }> = [
  { value: 'not_started', label: 'Başlanmadı' },
  { value: 'in_progress', label: 'Çalışılıyor' },
  { value: 'completed_pending_review', label: 'Konu Bitti (Tekrar Bekliyor)' },
  { value: 'mastered', label: 'Tamamen Öğrenildi' },
];

export const TopicDetailDrawer: React.FC<TopicDetailDrawerProps> = ({
  topic,
  subject,
  progress,
  settings,
  isTimerActiveHere,
  onClose,
  onUpdateStatus,
  onToggleReview,
  onUpdateReviewDate,
  onToggleSubtopic,
  onUpdateNote,
  onUpdateAiContent,
  onStartTimer,
  onApiError,
}) => {
  const [drawerTab, setDrawerTab] = useState<'overview' | 'notes' | 'ai'>('overview');
  const [noteMode, setNoteMode] = useState<'edit' | 'preview'>('edit');
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingSimple, setLoadingSimple] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!topic || !progress) return null;

  const examLabel =
    topic.pool === 'common'
      ? 'ALES + MEB-AGS Ortak'
      : topic.pool === 'ales'
      ? 'ALES Özel'
      : 'MEB-AGS Özel';

  const completedSubtopics = progress.completedSubtopics ?? [];

  const handleGenerateSummary = async () => {
    setLocalError(null);
    setLoadingSummary(true);
    const res = await generateQuickSummaryAndMemory(
      {
        topicTitle: topic.title,
        subjectName: subject?.name ?? '',
        subtopics: topic.subtopics.map((s) => s.title),
        examLabel,
      },
      settings.geminiApiKey,
      settings.geminiModels.summary
    );
    setLoadingSummary(false);
    if (!res.ok) {
      setLocalError(res.message);
      onApiError(res.message);
    } else {
      onApiError(null);
      onUpdateAiContent(topic.id, 'aiSummary', res.data);
    }
  };

  const handleGenerateSimple = async () => {
    setLocalError(null);
    setLoadingSimple(true);
    const res = await generateSimpleExplanation(
      {
        topicTitle: topic.title,
        subjectName: subject?.name ?? '',
        subtopics: topic.subtopics.map((s) => s.title),
        examLabel,
      },
      settings.geminiApiKey,
      settings.geminiModels.explain
    );
    setLoadingSimple(false);
    if (!res.ok) {
      setLocalError(res.message);
      onApiError(res.message);
    } else {
      onApiError(null);
      onUpdateAiContent(topic.id, 'aiSimpleExplanation', res.data);
    }
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const appendToNotes = (text: string, heading: string) => {
    const prefix = progress.note.trim() ? `${progress.note.trim()}\n\n---\n\n` : '';
    onUpdateNote(topic.id, `${prefix}### ${heading}\n${text}`);
    setDrawerTab('notes');
  };

  const reviewRows: Array<{ key: keyof TopicReviews; title: string; offsetHint: string }> = [
    { key: 'r1', title: '1. Tekrar', offsetHint: '+3 gün' },
    { key: 'r2', title: '2. Tekrar', offsetHint: '+7 gün' },
    { key: 'r3', title: '3. Tekrar', offsetHint: '+30 gün' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-[#e6e6e6] bg-white shadow-2xl dark:border-[#232323] dark:bg-[#151515]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#e6e6e6] px-6 py-4 dark:border-[#232323]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tech rounded-[4px] bg-[#00e0a0]/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#008a63] dark:bg-[#00e0a0]/15 dark:text-[#00e0a0]">
                {examLabel}
              </span>
              {subject && (
                <span className="truncate text-xs text-[#767676] dark:text-[#8f8f8f]">
                  {subject.name}
                </span>
              )}
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-[#1b1818] dark:text-[#ededed]">
              {topic.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-[8px] p-1.5 text-[#767676] hover:bg-[#efefef] dark:hover:bg-[#1e1e1e]"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3 Clean Segmented Tabs */}
        <div className="flex gap-1 border-b border-[#e6e6e6] bg-[#fafafa] px-6 py-2 dark:border-[#232323] dark:bg-[#111111]">
          {[
            { id: 'overview', label: 'Durum & Tekrar' },
            { id: 'notes', label: `Notlarım${progress.note.trim() ? ' •' : ''}` },
            { id: 'ai', label: 'AI Asistan' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setDrawerTab(t.id as typeof drawerTab)}
              className={`rounded-[8px] px-3.5 py-1.5 text-xs font-semibold transition ${
                drawerTab === t.id
                  ? 'bg-[#1a1a1a] text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]'
                  : 'text-[#434343] hover:bg-[#efefef] dark:text-[#9a9a9a] dark:hover:bg-[#1e1e1e]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {drawerTab === 'overview' && (
            <>
              {topic.subtopics.length > 0 && (
                <div className="rounded-[12px] border border-[#e6e6e6] bg-[#fafafa] p-4 dark:border-[#232323] dark:bg-[#111111]">
                  <div className="flex items-center justify-between">
                    <h3 className="font-mono-tech text-[10px] font-medium uppercase tracking-widest text-[#767676] dark:text-[#8f8f8f]">
                      Alt Konu Başlıkları
                    </h3>
                    <span className="font-mono-tech text-xs font-medium text-[#008a63] dark:text-[#00e0a0]">
                      {completedSubtopics.length}/{topic.subtopics.length} tamamlandı
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-2">
                    {topic.subtopics.map((st) => {
                      const checked = completedSubtopics.includes(st.id);
                      return (
                        <li key={st.id}>
                          <button
                            onClick={() => onToggleSubtopic(topic.id, st.id)}
                            className="flex w-full items-start gap-2.5 text-left text-sm transition hover:text-[#008a63] dark:hover:text-[#00e0a0]"
                          >
                            {checked ? (
                              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#008a63] dark:text-[#00e0a0]" />
                            ) : (
                              <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#767676]" />
                            )}
                            <span
                              className={
                                checked
                                  ? 'line-through text-[#767676]'
                                  : 'text-[#1b1818] dark:text-[#ededed]'
                              }
                            >
                              {st.title}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-[12px] border border-[#e6e6e6] p-4 dark:border-[#232323]">
                  <label className="font-mono-tech block text-[10px] font-medium uppercase tracking-widest text-[#767676] dark:text-[#8f8f8f]">
                    Konu Durumu
                  </label>
                  <select
                    value={progress.status}
                    onChange={(e) => onUpdateStatus(topic.id, e.target.value as TopicStatus)}
                    className="mt-2 w-full rounded-[8px] border border-[#e2e2e2] bg-[#fafafa] px-3 py-2 text-sm font-medium text-[#1b1818] focus:border-[#008a63] focus:outline-none dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-[#ededed]"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {progress.completedAt && (
                    <p className="mt-2 text-xs text-[#767676] dark:text-[#8f8f8f]">
                      Tamamlanma: {formatTurkishDate(progress.completedAt)}
                    </p>
                  )}
                </div>

                <div className="flex flex-col justify-between rounded-[12px] border border-[#e6e6e6] p-4 dark:border-[#232323]">
                  <div>
                    <span className="font-mono-tech text-[10px] font-medium uppercase tracking-widest text-[#767676] dark:text-[#8f8f8f]">
                      Toplam Çalışma Süresi
                    </span>
                    <div className="tabular-nums mt-1 flex items-center gap-2 text-lg font-bold text-[#1b1818] dark:text-[#ededed]">
                      <Clock className="h-4 w-4 text-[#008a63] dark:text-[#00e0a0]" />
                      {formatDuration(progress.totalStudySeconds)}
                    </div>
                  </div>
                  <button
                    onClick={() => onStartTimer(topic.id)}
                    disabled={isTimerActiveHere}
                    className="mt-3 inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#1a1a1a] px-3 py-2 text-xs font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#00e0a0] dark:text-[#0b0b0b]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {isTimerActiveHere ? 'Kronometre Aktif' : 'Kronometreyi Başlat'}
                  </button>
                </div>
              </div>

              <div className="rounded-[12px] border border-[#e6e6e6] p-4 dark:border-[#232323]">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#1b1818] dark:text-[#ededed]">
                    Akıllı Tekrar Sayacı (3 - 7 - 30 Gün)
                  </h3>
                  <span className="text-xs text-[#767676] dark:text-[#8f8f8f]">
                    Tarihler düzenlenebilir
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {reviewRows.map(({ key, title, offsetHint }) => {
                    const st = progress.reviews[key];
                    return (
                      <div
                        key={key}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#e6e6e6] bg-[#fafafa] px-3 py-2.5 dark:border-[#232323] dark:bg-[#111111]"
                      >
                        <button
                          onClick={() => onToggleReview(topic.id, key)}
                          className="flex items-center gap-2.5 text-left"
                        >
                          {st.completed ? (
                            <CheckCircle2 className="h-5 w-5 text-[#008a63] dark:text-[#00e0a0]" />
                          ) : (
                            <Circle className="h-5 w-5 text-[#767676]" />
                          )}
                          <div>
                            <div className="text-sm font-medium text-[#1b1818] dark:text-[#ededed]">
                              {title}{' '}
                              <span className="font-mono-tech text-xs font-normal text-[#767676]">
                                ({offsetHint})
                              </span>
                            </div>
                            {st.completed && st.completedAt && (
                              <div className="text-xs text-[#008a63] dark:text-[#00e0a0]">
                                Yapıldı: {formatTurkishDate(st.completedAt)}
                              </div>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-2">
                          <label className="text-xs text-[#767676]">Plan:</label>
                          <input
                            type="date"
                            value={st.dueDate ?? ''}
                            onChange={(e) => onUpdateReviewDate(topic.id, key, e.target.value)}
                            className="font-mono-tech rounded-[6px] border border-[#e2e2e2] bg-white px-2 py-1 text-[11px] text-[#1b1818] dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-[#ededed]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {drawerTab === 'notes' && (
            <div className="rounded-[12px] border border-[#e6e6e6] p-4 dark:border-[#232323]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#1b1818] dark:text-[#ededed]">
                    Kişisel Ders Notum (Markdown)
                  </h3>
                  <p className="text-xs text-[#767676] dark:text-[#8f8f8f]">
                    Otomatik kaydedilir. AI çıktıları notlarınızın üzerine yazmaz.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setNoteMode('edit')}
                    className={`inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-xs font-medium ${
                      noteMode === 'edit'
                        ? 'bg-[#1a1a1a] text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]'
                        : 'text-[#767676] hover:bg-[#efefef] dark:hover:bg-[#1e1e1e]'
                    }`}
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Düzenle
                  </button>
                  <button
                    onClick={() => setNoteMode('preview')}
                    className={`inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-xs font-medium ${
                      noteMode === 'preview'
                        ? 'bg-[#1a1a1a] text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]'
                        : 'text-[#767676] hover:bg-[#efefef] dark:hover:bg-[#1e1e1e]'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" /> Önizle
                  </button>
                  {progress.note && (
                    <button
                      onClick={() => {
                        if (window.confirm('Bu konuya ait kişisel notu silmek istiyor musunuz?')) {
                          onUpdateNote(topic.id, '');
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-[8px] px-2 py-1.5 text-xs text-[#e06551] hover:bg-[#e06551]/10"
                      title="Notu Sil"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {noteMode === 'edit' ? (
                <textarea
                  rows={12}
                  value={progress.note}
                  onChange={(e) => onUpdateNote(topic.id, e.target.value)}
                  placeholder="Konuyla ilgili kendi notlarınızı, formülleri veya püf noktalarını Markdown formatında buraya yazın..."
                  className="mt-3 w-full rounded-[8px] border border-[#e2e2e2] bg-[#fafafa] p-3 text-sm text-[#1b1818] placeholder:text-[#767676] focus:border-[#008a63] focus:outline-none dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-[#ededed]"
                />
              ) : (
                <div className="mt-3 min-h-[240px] rounded-[8px] border border-[#e6e6e6] bg-[#fafafa] p-3 dark:border-[#232323] dark:bg-[#0b0b0b]">
                  {progress.note.trim() ? (
                    <MarkdownView content={progress.note} />
                  ) : (
                    <p className="text-sm italic text-[#767676]">Henüz kişisel not eklenmemiş.</p>
                  )}
                </div>
              )}
            </div>
          )}

          {drawerTab === 'ai' && (
            <div className="rounded-[12px] border border-[#e6e6e6] p-4 dark:border-[#232323]">
              <h3 className="text-sm font-semibold text-[#1b1818] dark:text-[#ededed]">
                AI Konu Öğrenme Asistanı
              </h3>
              <p className="mt-0.5 text-xs text-[#767676] dark:text-[#8f8f8f]">
                Yalnızca konu öğrenme ve hafıza teknikleri içindir (soru üretmez).
              </p>

              {localError && (
                <div className="mt-3 flex items-start gap-2 rounded-[8px] border border-[#e06551]/40 bg-[#e06551]/10 p-3 text-xs text-[#e06551]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{localError}</span>
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={handleGenerateSummary}
                  disabled={loadingSummary}
                  className="inline-flex items-center gap-2 rounded-[8px] bg-[#1a1a1a] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-black disabled:opacity-50 dark:bg-[#00e0a0] dark:text-[#0b0b0b]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {loadingSummary
                    ? 'Oluşturuluyor...'
                    : `Hızlı Özet & Hafıza Şifresi (${settings.geminiModels.summary})`}
                </button>

                <button
                  onClick={handleGenerateSimple}
                  disabled={loadingSimple}
                  className="inline-flex items-center gap-2 rounded-[8px] border border-[#e2e2e2] bg-[#fafafa] px-3.5 py-2 text-xs font-semibold text-[#1b1818] transition hover:bg-[#efefef] disabled:opacity-50 dark:border-[#2c2c2c] dark:bg-[#111111] dark:text-[#ededed] dark:hover:bg-[#1e1e1e]"
                >
                  <Lightbulb className="h-3.5 w-3.5 text-[#008a63] dark:text-[#00e0a0]" />
                  {loadingSimple
                    ? 'Açıklanıyor...'
                    : `Bana Basitçe Anlat (${settings.geminiModels.explain})`}
                </button>
              </div>

              {progress.aiSummary && (
                <div className="mt-4 rounded-[12px] border border-[#e6e6e6] bg-[#fafafa] p-4 dark:border-[#232323] dark:bg-[#111111]">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] font-semibold uppercase text-[#008a63] dark:text-[#00e0a0]">
                      Hızlı Özet & Hafıza Şifresi
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => copyText(progress.aiSummary!, 'summary')}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[#767676] hover:bg-white dark:hover:bg-[#1e1e1e]"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedField === 'summary' ? 'Kopyalandı' : 'Kopyala'}
                      </button>
                      <button
                        onClick={() =>
                          appendToNotes(progress.aiSummary!, 'AI Hızlı Özet & Hafıza Şifresi')
                        }
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[#1a1a1a] px-2.5 py-1 text-xs font-medium text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]"
                      >
                        <FilePlus2 className="h-3 w-3" /> Notlarıma Ekle
                      </button>
                    </div>
                  </div>
                  <MarkdownView content={progress.aiSummary} />
                </div>
              )}

              {progress.aiSimpleExplanation && (
                <div className="mt-4 rounded-[12px] border border-[#e6e6e6] bg-[#fafafa] p-4 dark:border-[#232323] dark:bg-[#111111]">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] font-semibold uppercase text-[#008a63] dark:text-[#00e0a0]">
                      Basitçe Anlatım
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => copyText(progress.aiSimpleExplanation!, 'simple')}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[#767676] hover:bg-white dark:hover:bg-[#1e1e1e]"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedField === 'simple' ? 'Kopyalandı' : 'Kopyala'}
                      </button>
                      <button
                        onClick={() =>
                          appendToNotes(progress.aiSimpleExplanation!, 'AI Basitçe Anlatım')
                        }
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[#1a1a1a] px-2.5 py-1 text-xs font-medium text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]"
                      >
                        <FilePlus2 className="h-3 w-3" /> Notlarıma Ekle
                      </button>
                    </div>
                  </div>
                  <MarkdownView content={progress.aiSimpleExplanation} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
