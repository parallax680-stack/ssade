import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  BarChart3,
  Clock,
  BookOpen,
  TrendingUp,
} from 'lucide-react';
import {
  AppSettings,
  CurriculumData,
  StudyLogEntry,
  TopicProgress,
} from '../types';
import {
  addDaysISO,
  formatDuration,
  formatTurkishDate,
  getMondayOfWeekISO,
  getTodayISO,
} from '../utils/dateUtils';
import { calculateExamStats, isTopicCompleted } from '../utils/progressStats';

interface JournalAnalyticsPageProps {
  curriculum: CurriculumData;
  progressMap: Record<string, TopicProgress>;
  logs: StudyLogEntry[];
  settings: AppSettings;
  onAddLog: (entry: Omit<StudyLogEntry, 'id' | 'createdAt'>) => void;
  onUpdateLog: (id: string, patch: Partial<StudyLogEntry>) => void;
  onDeleteLog: (id: string) => void;
}

export const JournalAnalyticsPage: React.FC<JournalAnalyticsPageProps> = ({
  curriculum,
  progressMap,
  logs,
  settings,
  onAddLog,
  onUpdateLog,
  onDeleteLog,
}) => {
  const [subTab, setSubTab] = useState<'analytics' | 'journal'>('analytics');
  const [showAddForm, setShowAddForm] = useState(false);
  const [logDate, setLogDate] = useState(getTodayISO());
  const [logTopicId, setLogTopicId] = useState(curriculum.topics[0]?.id ?? '');
  const [logMinutes, setLogMinutes] = useState(45);
  const [logDesc, setLogDesc] = useState('');
  const [logEval, setLogEval] = useState<StudyLogEntry['evaluation']>('Verimli');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editMinutes, setEditMinutes] = useState(30);

  const visibleSubjects = curriculum.subjects.filter(
    (s) => settings.oabtEnabled || !s.isOabt
  );
  const visibleTopics = curriculum.topics.filter((t) =>
    visibleSubjects.some((s) => s.id === t.subjectId)
  );

  const stats = calculateExamStats(curriculum, progressMap, settings.oabtEnabled);
  const today = getTodayISO();
  const weekStart = getMondayOfWeekISO();

  const todaySeconds = useMemo(
    () => logs.filter((l) => l.date === today).reduce((a, b) => a + b.durationSeconds, 0),
    [logs, today]
  );

  const weekSeconds = useMemo(() => {
    const weekEnd = addDaysISO(weekStart, 6);
    return logs
      .filter((l) => l.date >= weekStart && l.date <= weekEnd)
      .reduce((a, b) => a + b.durationSeconds, 0);
  }, [logs, weekStart]);

  const reviewedCount = useMemo(
    () =>
      Object.values(progressMap).filter(
        (p) => p.reviews.r1.completed || p.reviews.r2.completed || p.reviews.r3.completed
      ).length,
    [progressMap]
  );

  // Ders bazlı süre ve ilerleme
  const subjectStats = useMemo(() => {
    return visibleSubjects.map((subj) => {
      const subjTopics = visibleTopics.filter((t) => t.subjectId === subj.id);
      const completed = subjTopics.filter((t) => isTopicCompleted(progressMap[t.id])).length;
      const totalSeconds = logs
        .filter((l) => l.subjectId === subj.id)
        .reduce((a, b) => a + b.durationSeconds, 0);
      return {
        subject: subj,
        completed,
        total: subjTopics.length,
        percent: subjTopics.length > 0 ? Math.round((completed / subjTopics.length) * 100) : 0,
        totalSeconds,
      };
    });
  }, [visibleSubjects, visibleTopics, progressMap, logs]);

  const sortedByStudyTime = useMemo(
    () => [...subjectStats].sort((a, b) => b.totalSeconds - a.totalSeconds),
    [subjectStats]
  );

  // Haftalık 7 günlük grafik verisi (gerçek kayıtlardan)
  const weeklyChart = useMemo(() => {
    const labels = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
    const days = labels.map((label, idx) => {
      const d = addDaysISO(weekStart, idx);
      const sec = logs.filter((l) => l.date === d).reduce((a, b) => a + b.durationSeconds, 0);
      return { label, date: d, minutes: Math.round(sec / 60) };
    });
    const maxMin = Math.max(60, ...days.map((d) => d.minutes));
    return { days, maxMin };
  }, [logs, weekStart]);

  // Aylık (son 4 hafta) grafik verisi
  const monthlyChart = useMemo(() => {
    const weeks = [3, 2, 1, 0].map((offset) => {
      const ws = addDaysISO(weekStart, -offset * 7);
      const we = addDaysISO(ws, 6);
      const sec = logs
        .filter((l) => l.date >= ws && l.date <= we)
        .reduce((a, b) => a + b.durationSeconds, 0);
      return {
        label: `${formatTurkishDate(ws).slice(0, 6)}`,
        minutes: Math.round(sec / 60),
      };
    });
    const maxMin = Math.max(60, ...weeks.map((w) => w.minutes));
    return { weeks, maxMin };
  }, [logs, weekStart]);

  const handleSaveNewLog = () => {
    const topic = curriculum.topics.find((t) => t.id === logTopicId);
    const subj = curriculum.subjects.find((s) => s.id === topic?.subjectId);
    if (!topic) return;
    onAddLog({
      date: logDate,
      exam: topic.pool === 'ales' ? 'ALES' : topic.pool === 'ags' ? 'AGS' : 'ORTAK',
      subjectId: subj?.id ?? '',
      subjectName: subj?.name ?? 'Genel',
      topicId: topic.id,
      topicTitle: topic.title,
      durationSeconds: Math.max(1, logMinutes) * 60,
      description: logDesc.trim() || 'Manuel çalışma kaydı',
      evaluation: logEval,
      source: 'manual',
    });
    setLogDesc('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#1b1818] dark:text-[#ededed]">
            Çalışma Günlüğü ve İlerleme Analizi
          </h2>
          <p className="text-sm text-[#767676] dark:text-[#8f8f8f]">
            Tüm grafikler ve istatistikler yalnızca sizin gerçek çalışma kayıtlarınızdan oluşturulur.
          </p>
        </div>

        <button
          onClick={() => {
            setSubTab('journal');
            setShowAddForm((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1a1a1a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-black dark:bg-[#00e0a0] dark:text-[#0b0b0b] dark:hover:bg-[#00c98f]"
        >
          <Plus className="h-4 w-4" /> Manuel Kayıt Ekle
        </button>
      </div>

      {/* 2 Kompakt Sekme: İlerleme Analizi | Çalışma Günlüğü */}
      <div className="inline-flex gap-1 rounded-2xl border border-[#e6e6e6] bg-white p-1.5 shadow-2xs dark:border-[#232323] dark:bg-[#151515]">
        {[
          { id: 'analytics', label: 'İlerleme Analizi' },
          { id: 'journal', label: `Çalışma Günlüğü (${logs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              subTab === t.id
                ? 'bg-[#1a1a1a] dark:bg-[#00e0a0] dark:text-[#0b0b0b] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'analytics' && (
        <>

      {/* Özet Kartlar */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#e6e6e6] bg-white p-4 dark:border-[#232323] dark:bg-[#151515]">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Clock className="h-4 w-4 text-[#008a63] dark:text-[#00e0a0]" /> Bugünkü Çalışma
          </div>
          <div className="mt-1 text-2xl font-bold text-[#1b1818] dark:text-[#ededed]">
            {formatDuration(todaySeconds)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e6e6e6] bg-white p-4 dark:border-[#232323] dark:bg-[#151515]">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <TrendingUp className="h-4 w-4 text-emerald-500" /> Bu Haftaki Çalışma
          </div>
          <div className="mt-1 text-2xl font-bold text-[#1b1818] dark:text-[#ededed]">
            {formatDuration(weekSeconds)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e6e6e6] bg-white p-4 dark:border-[#232323] dark:bg-[#151515]">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <BookOpen className="h-4 w-4 text-amber-500" /> Konu Özeti
          </div>
          <div className="mt-1 text-sm font-semibold text-[#1b1818] dark:text-[#ededed]">
            {stats.totalCompleted} Bitti • {stats.totalInProgress} Çalışılıyor • {reviewedCount}{' '}
            Tekrar Edildi
          </div>
        </div>
        <div className="rounded-2xl border border-[#e6e6e6] bg-white p-4 dark:border-[#232323] dark:bg-[#151515]">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <BarChart3 className="h-4 w-4 text-sky-500" /> Sınav Tamamlama
          </div>
          <div className="mt-1 text-sm font-semibold text-[#1b1818] dark:text-[#ededed]">
            ALES %{stats.alesPercent} • AGS %{stats.agsWeightedPercent}
          </div>
        </div>
      </div>

      {/* Haftalık & Aylık Grafikler */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#e6e6e6] bg-white p-5 dark:border-[#232323] dark:bg-[#151515]">
          <h3 className="text-sm font-bold text-[#1b1818] dark:text-[#ededed]">
            Haftalık Çalışma Grafiği (Dakika)
          </h3>
          <div className="mt-4 flex h-44 items-end gap-3">
            {weeklyChart.days.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500">{d.minutes} dk</span>
                <div className="flex h-28 w-full items-end rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  <div
                    className="w-full origin-bottom rounded-md bg-[#1a1a1a] dark:bg-[#00e0a0] dark:text-[#0b0b0b] transition-transform duration-300 ease-out"
                    style={{
                      height: '100%',
                      transform: `scaleY(${Math.max(0.02, d.minutes / weeklyChart.maxMin)})`,
                    }}
                  />
                </div>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {d.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e6e6e6] bg-white p-5 dark:border-[#232323] dark:bg-[#151515]">
          <h3 className="text-sm font-bold text-[#1b1818] dark:text-[#ededed]">
            Aylık Trend (Son 4 Hafta - Dakika)
          </h3>
          <div className="mt-4 flex h-44 items-end gap-4">
            {monthlyChart.weeks.map((w, idx) => (
              <div key={idx} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500">{w.minutes} dk</span>
                <div className="flex h-28 w-full items-end rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  <div
                    className="w-full origin-bottom rounded-md bg-[#008a63] dark:bg-[#00e0a0] dark:text-[#0b0b0b] transition-transform duration-300 ease-out"
                    style={{
                      height: '100%',
                      transform: `scaleY(${Math.max(0.02, w.minutes / monthlyChart.maxMin)})`,
                    }}
                  />
                </div>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {w.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Ders Bazlı İlerleme + En Çok / En Az Çalışılanlar */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#e6e6e6] bg-white p-5 lg:col-span-2 dark:border-[#232323] dark:bg-[#151515]">
          <h3 className="text-sm font-bold text-[#1b1818] dark:text-[#ededed]">
            Ders Bazlı Konu İlerlemesi
          </h3>
          <div className="mt-4 space-y-3">
            {subjectStats.map((s) => (
              <div key={s.subject.id}>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {s.subject.name}
                  </span>
                  <span className="text-slate-500">
                    {s.completed}/{s.total} (%{s.percent}) • {formatDuration(s.totalSeconds)}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full w-full origin-left rounded-full bg-[#1a1a1a] dark:bg-[#00e0a0] dark:text-[#0b0b0b] transition-transform duration-300 ease-out"
                    style={{ transform: `scaleX(${s.percent / 100})` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e6e6e6] bg-white p-5 dark:border-[#232323] dark:bg-[#151515]">
          <h3 className="text-sm font-bold text-[#1b1818] dark:text-[#ededed]">
            En Çok & En Az Çalışılan Dersler
          </h3>
          <div className="mt-4 space-y-4 text-xs">
            <div>
              <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                En Çok Çalışılanlar
              </div>
              <ul className="mt-1.5 space-y-1">
                {sortedByStudyTime.slice(0, 3).map((s) => (
                  <li key={s.subject.id} className="flex justify-between text-slate-700 dark:text-slate-300">
                    <span className="truncate pr-2">{s.subject.name}</span>
                    <span className="shrink-0 font-semibold">{formatDuration(s.totalSeconds)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="font-semibold text-amber-600 dark:text-amber-400">
                En Az Çalışılanlar
              </div>
              <ul className="mt-1.5 space-y-1">
                {[...sortedByStudyTime]
                  .reverse()
                  .slice(0, 3)
                  .map((s) => (
                    <li
                      key={s.subject.id}
                      className="flex justify-between text-slate-700 dark:text-slate-300"
                    >
                      <span className="truncate pr-2">{s.subject.name}</span>
                      <span className="shrink-0 font-semibold">
                        {formatDuration(s.totalSeconds)}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Manuel Kayıt Formu */}
        </>
      )}

      {subTab === 'journal' && (
        <>
      {showAddForm && (
        <div className="rounded-2xl border border-[#e6e6e6] bg-[#fafafa] p-4 dark:border-[#232323] dark:bg-[#111111]">
          <h3 className="text-sm font-semibold text-[#1b1818] dark:text-[#ededed]">
            Yeni Çalışma Günlüğü Kaydı
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="date"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <select
              value={logTopicId}
              onChange={(e) => setLogTopicId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {visibleTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={logMinutes}
              onChange={(e) => setLogMinutes(Number(e.target.value) || 1)}
              placeholder="Süre (dk)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <select
              value={logEval}
              onChange={(e) => setLogEval(e.target.value as StudyLogEntry['evaluation'])}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="Verimli">Verimli</option>
              <option value="Orta">Orta</option>
              <option value="Zorlayıcı">Zorlayıcı</option>
            </select>
          </div>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={logDesc}
              onChange={(e) => setLogDesc(e.target.value)}
              placeholder="Çalışma açıklaması / notlar..."
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <button
              onClick={handleSaveNewLog}
              className="rounded-xl bg-[#1a1a1a] dark:bg-[#00e0a0] dark:text-[#0b0b0b] px-4 py-2 text-xs font-semibold text-white hover:bg-black dark:hover:bg-[#00c98f]"
            >
              Kaydet
            </button>
          </div>
        </div>
      )}

      {/* Çalışma Geçmişi Tablosu */}
      <div className="rounded-2xl border border-[#e6e6e6] bg-white p-5 dark:border-[#232323] dark:bg-[#151515]">
        <h3 className="text-sm font-bold text-[#1b1818] dark:text-[#ededed]">
          Çalışma Geçmişi ({logs.length} kayıt)
        </h3>
        {logs.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Henüz çalışma kaydı yok. Kronometreyi kullanın veya manuel kayıt ekleyin.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-xs dark:border-[#232323] dark:bg-slate-800/40"
              >
                {editingId === log.id ? (
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      value={editMinutes}
                      onChange={(e) => setEditMinutes(Number(e.target.value) || 1)}
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      onClick={() => {
                        onUpdateLog(log.id, {
                          durationSeconds: editMinutes * 60,
                          description: editDesc,
                        });
                        setEditingId(null);
                      }}
                      className="rounded-lg bg-[#1a1a1a] dark:bg-[#00e0a0] dark:text-[#0b0b0b] px-3 py-1 font-semibold text-white"
                    >
                      Kaydet
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#1b1818] dark:text-[#ededed]">
                          {log.topicTitle}
                        </span>
                        <span className="rounded bg-[#00e0a0]/20 px-2 py-0.5 text-[11px] font-semibold text-[#008a63] dark:bg-[#00e0a0]/15 dark:text-[#00e0a0]">
                          {log.exam}
                        </span>
                        <span className="rounded bg-slate-200 px-2 py-0.5 text-[11px] text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                          {log.evaluation}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[#767676] dark:text-[#8f8f8f]">
                        {formatTurkishDate(log.date)} • {log.subjectName} • {log.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {formatDuration(log.durationSeconds)}
                      </span>
                      <button
                        onClick={() => {
                          setEditingId(log.id);
                          setEditDesc(log.description);
                          setEditMinutes(Math.max(1, Math.round(log.durationSeconds / 60)));
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteLog(log.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
};
