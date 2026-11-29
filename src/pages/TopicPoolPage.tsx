import React, { useState } from 'react';
import {
  Search,
  Plus,
  Trash2,
  Edit3,
  Clock,
  CheckCircle2,
  ArrowRightLeft,
  Info,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AppSettings,
  CurriculumData,
  CurriculumSubject,
  CurriculumTopic,
  ExamPool,
  TopicProgress,
  TopicStatus,
} from '../types';
import { formatDuration } from '../utils/dateUtils';

interface TopicPoolPageProps {
  curriculum: CurriculumData;
  progressMap: Record<string, TopicProgress>;
  settings: AppSettings;
  onSelectTopic: (topic: CurriculumTopic) => void;
  onUpdateTopicStatus: (topicId: string, status: TopicStatus) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddSubject: (pool: ExamPool, name: string, weightPercent?: number, description?: string) => void;
  onUpdateSubject: (subjectId: string, patch: Partial<CurriculumSubject>) => void;
  onDeleteSubject: (subjectId: string) => void;
  onAddTopic: (pool: ExamPool, subjectId: string, title: string, subtopics: string[]) => void;
  onUpdateTopic: (topicId: string, patch: Partial<CurriculumTopic>) => void;
  onMoveTopic: (topicId: string, targetPool: ExamPool, targetSubjectId: string) => void;
  onDeleteTopic: (topicId: string) => void;
}

const STATUS_STYLES: Record<TopicStatus, string> = {
  not_started:
    'bg-[#f3f1f2] text-[#767676] border-[#e2e2e2] dark:bg-[#1e1e1e] dark:text-[#8f8f8f] dark:border-[#2c2c2c]',
  in_progress:
    'bg-[#ecb944]/15 text-[#8a6100] border-[#ecb944]/40 dark:bg-[#ecb944]/15 dark:text-[#ecb944] dark:border-[#ecb944]/30',
  completed_pending_review:
    'bg-[#00e0a0]/15 text-[#008a63] border-[#008a63]/30 dark:bg-[#00e0a0]/10 dark:text-[#00e0a0] dark:border-[#00e0a0]/30',
  mastered:
    'bg-[#1b1818] text-[#00e0a0] border-[#1b1818] dark:bg-[#00e0a0] dark:text-[#0b0b0b] dark:border-[#00e0a0]',
};

export const TopicPoolPage: React.FC<TopicPoolPageProps> = ({
  curriculum,
  progressMap,
  settings,
  onSelectTopic,
  onUpdateTopicStatus,
  onUpdateSettings,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onAddTopic,
  onUpdateTopic,
  onMoveTopic,
  onDeleteTopic,
}) => {
  const [pool, setPool] = useState<ExamPool>('common');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TopicStatus>('all');
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjWeight, setNewSubjWeight] = useState('');
  const [showAddSubj, setShowAddSubj] = useState(false);

  const [addingTopicForSubj, setAddingTopicForSubj] = useState<string | null>(null);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newSubtopicsText, setNewSubtopicsText] = useState('');

  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [editTopicTitle, setEditTopicTitle] = useState('');
  const [movingTopicId, setMovingTopicId] = useState<string | null>(null);
  const [moveTargetSubjId, setMoveTargetSubjId] = useState<string>('');

  const poolSubjects = curriculum.subjects
    .filter((s) => s.pool === pool)
    .filter((s) => (pool === 'ags' ? settings.oabtEnabled || !s.isOabt : true))
    .sort((a, b) => a.order - b.order);

  const agsTotalWeight = curriculum.subjects
    .filter((s) => (s.pool === 'common' || s.pool === 'ags') && (settings.oabtEnabled || !s.isOabt))
    .reduce((acc, s) => acc + (s.weightPercent ?? 0), 0);

  const subtitle =
    pool === 'common'
      ? 'Her iki sınavda da ortak olduğu doğrulanan konular. Tek kayıttan yönetilir ve hem ALES hem MEB-AGS ilerlemesine yansır.'
      : pool === 'ales'
      ? 'Yalnızca ALES kapsamına özgü ileri cebir, sayma/olasılık, geometri ve akademik metin pratikleri.'
      : 'Yalnızca MEB-AGS-P1 kapsamındaki Eğitim Bilimleri, Tarih, Türkiye Coğrafyası, Mevzuat ve isteğe bağlı ÖABT dersleri.';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono-tech text-[10px] font-medium uppercase tracking-widest text-[#008a63] dark:text-[#00e0a0]">
            MÜFREDAT // KONU YÖNETİMİ
          </span>
          <h2 className="text-xl font-bold tracking-tight text-[#1b1818] dark:text-[#ededed]">
            Müfredat ve Konu Takibi
          </h2>
          <p className="mt-0.5 max-w-2xl text-xs text-[#767676] dark:text-[#8f8f8f]">
            {subtitle}
          </p>
        </div>

        <button
          onClick={() => setShowAddSubj((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1a1a1a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-black dark:bg-[#00e0a0] dark:text-[#0b0b0b] dark:hover:bg-[#00c98f]"
        >
          <Plus className="h-4 w-4" /> Yeni Ders Ekle
        </button>
      </div>

      {/* 3 Kompakt Havuz Sekmesi */}
      <div className="inline-flex flex-wrap gap-1 rounded-[12px] border border-[#e6e6e6] bg-white p-1 dark:border-[#232323] dark:bg-[#151515]">
        {[
          { id: 'common', label: 'Ortak Konular Havuzu' },
          { id: 'ales', label: 'ALES Özel' },
          { id: 'ags', label: 'MEB-AGS-P1 Özel' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setPool(tab.id as ExamPool)}
            className={`rounded-[8px] px-4 py-2 text-xs font-semibold transition ${
              pool === tab.id
                ? 'bg-[#1a1a1a] text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]'
                : 'text-[#434343] hover:bg-[#efefef] dark:text-[#9a9a9a] dark:hover:bg-[#1e1e1e]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* MEB-AGS-P1 Ağırlık & ÖABT Kontrol Çubuğu */}
      {pool === 'ags' && (
        <div className="grid gap-4 rounded-[16px] border border-[#e6e6e6] bg-white p-4 md:grid-cols-2 dark:border-[#232323] dark:bg-[#151515]">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#008a63] dark:text-[#00e0a0]" />
            <div className="text-xs text-[#434343] dark:text-[#9a9a9a]">
              <div className="font-semibold text-[#1b1818] dark:text-[#ededed]">
                MEB-AGS-P1 Puan Ağırlığı Toplamı: %{Math.round(agsTotalWeight * 100) / 100}
              </div>
              <p className="mt-0.5">
                Resmî P1 dağılımı: Eğitim Bilimleri %25 • Ortak Sözel %20 • Ortak Sayısal %20 • Tarih %15 • Coğrafya %10 • Mevzuat %10.
              </p>
              {Math.abs(agsTotalWeight - 100) > 0.1 && (
                <p className="mt-1 font-semibold text-[#e06551]">
                  Uyarı: Ağırlıkların toplamı şu an %100 değil ({agsTotalWeight}%).
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-2.5 rounded-[12px] border border-[#e6e6e6] bg-[#fafafa] p-3 dark:border-[#232323] dark:bg-[#111111]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1b1818] dark:text-[#ededed]">
                ÖABT Alan Sınavı Modülü (P2 Branşları)
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.oabtEnabled}
                onClick={() => onUpdateSettings({ oabtEnabled: !settings.oabtEnabled })}
                className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  settings.oabtEnabled ? 'bg-[#00e0a0]' : 'bg-[#d4d4d4] dark:bg-[#333333]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                    settings.oabtEnabled ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
            {settings.oabtEnabled && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#767676]">Branş:</span>
                <input
                  type="text"
                  value={settings.oabtBranchName}
                  onChange={(e) => onUpdateSettings({ oabtBranchName: e.target.value })}
                  placeholder="Branş adı..."
                  className="flex-1 rounded-[8px] border border-[#e2e2e2] bg-white px-2.5 py-1 text-xs text-[#1b1818] dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-[#ededed]"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Yeni Ders Ekleme Formu */}
      {showAddSubj && (
        <div className="rounded-[16px] border border-[#008a63]/40 bg-white p-4 dark:border-[#00e0a0]/30 dark:bg-[#151515]">
          <h3 className="text-sm font-semibold text-[#1b1818] dark:text-[#ededed]">
            Yeni Ders Kategorisi Ekle
          </h3>
          <div className="mt-3 flex flex-wrap gap-3">
            <input
              type="text"
              value={newSubjName}
              onChange={(e) => setNewSubjName(e.target.value)}
              placeholder="Ders adı..."
              className="min-w-[220px] flex-1 rounded-[8px] border border-[#e2e2e2] bg-[#fafafa] px-3 py-2 text-sm dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-white"
            />
            {pool === 'ags' && (
              <input
                type="number"
                step="0.25"
                value={newSubjWeight}
                onChange={(e) => setNewSubjWeight(e.target.value)}
                placeholder="Ağırlık (%)"
                className="w-32 rounded-[8px] border border-[#e2e2e2] bg-[#fafafa] px-3 py-2 text-sm dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-white"
              />
            )}
            <button
              onClick={() => {
                if (!newSubjName.trim()) return;
                onAddSubject(
                  pool,
                  newSubjName.trim(),
                  newSubjWeight ? Number(newSubjWeight) : undefined
                );
                setNewSubjName('');
                setNewSubjWeight('');
                setShowAddSubj(false);
              }}
              className="rounded-[8px] bg-[#1a1a1a] px-4 py-2 text-xs font-semibold text-white hover:bg-black dark:bg-[#00e0a0] dark:text-[#0b0b0b]"
            >
              Kaydet
            </button>
          </div>
        </div>
      )}

      {/* Arama ve Filtre */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#767676]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Konu veya alt başlık ara..."
            className="w-full rounded-[10px] border border-[#e6e6e6] bg-white py-2 pr-3 pl-9 text-sm text-[#1b1818] focus:border-[#008a63] focus:outline-none dark:border-[#232323] dark:bg-[#151515] dark:text-[#ededed] dark:focus:border-[#00e0a0]"
          />
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#767676]" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | TopicStatus)}
            className="rounded-[10px] border border-[#e6e6e6] bg-white px-3 py-2 text-sm text-[#1b1818] dark:border-[#232323] dark:bg-[#151515] dark:text-[#ededed]"
          >
            <option value="all">Tüm Durumlar</option>
            <option value="not_started">Başlanmadı</option>
            <option value="in_progress">Çalışılıyor</option>
            <option value="completed_pending_review">Tekrar Bekliyor</option>
            <option value="mastered">Tamamen Öğrenildi</option>
          </select>
        </div>
      </div>

      {/* Dersler ve Konu Listeleri */}
      <div className="space-y-4">
        {poolSubjects.map((subject) => {
          const subjectTopics = curriculum.topics
            .filter((t) => t.subjectId === subject.id)
            .filter((t) => {
              const prog = progressMap[t.id];
              const st = prog?.status ?? 'not_started';
              if (statusFilter !== 'all' && st !== statusFilter) return false;
              if (!search.trim()) return true;
              const q = search.toLowerCase();
              return (
                t.title.toLowerCase().includes(q) ||
                t.subtopics.some((sub) => sub.title.toLowerCase().includes(q))
              );
            })
            .sort((a, b) => a.order - b.order);

          const completedCount = curriculum.topics
            .filter((t) => t.subjectId === subject.id)
            .filter((t) => {
              const st = progressMap[t.id]?.status;
              return st === 'completed_pending_review' || st === 'mastered';
            }).length;
          const totalCount = curriculum.topics.filter((t) => t.subjectId === subject.id).length;

          return (
            <div
              key={subject.id}
              className="rounded-[20px] border border-[#e6e6e6] bg-white p-5 dark:border-[#232323] dark:bg-[#151515]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f0f0f0] pb-3.5 dark:border-[#232323]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#1b1818] dark:text-[#ededed]">
                      {subject.isOabt && settings.oabtBranchName
                        ? `${subject.name} (${settings.oabtBranchName})`
                        : subject.name}
                    </h3>
                    {typeof subject.weightPercent === 'number' && !subject.isOabt && (
                      <span className="font-mono-tech rounded-[4px] bg-[#00e0a0]/20 px-2 py-0.5 text-[11px] font-semibold text-[#008a63] dark:bg-[#00e0a0]/15 dark:text-[#00e0a0]">
                        P1: %{subject.weightPercent}
                      </span>
                    )}
                    <span className="font-mono-tech rounded-[4px] bg-[#f3f1f2] px-2 py-0.5 text-[11px] font-medium text-[#434343] dark:bg-[#232323] dark:text-[#9a9a9a]">
                      {completedCount}/{totalCount}
                    </span>
                  </div>
                  {subject.description && (
                    <p className="mt-1 text-xs text-[#767676] dark:text-[#8f8f8f]">
                      {subject.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {(pool === 'ags' || pool === 'common') && !subject.isOabt && (
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-[#767676]">Ağırlık %:</span>
                      <input
                        type="number"
                        step="0.25"
                        value={subject.weightPercent ?? 0}
                        onChange={(e) =>
                          onUpdateSubject(subject.id, {
                            weightPercent: Number(e.target.value) || 0,
                          })
                        }
                        className="font-mono-tech w-16 rounded-[6px] border border-[#e2e2e2] bg-[#fafafa] px-2 py-1 text-xs dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-[#ededed]"
                      />
                    </div>
                  )}

                  <button
                    onClick={() =>
                      setAddingTopicForSubj(addingTopicForSubj === subject.id ? null : subject.id)
                    }
                    className="inline-flex items-center gap-1 rounded-[8px] border border-[#e2e2e2] px-2.5 py-1.5 text-xs font-medium text-[#1b1818] hover:bg-[#efefef] dark:border-[#2c2c2c] dark:text-[#ededed] dark:hover:bg-[#1e1e1e]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Konu Ekle
                  </button>

                  {subject.isCustom && (
                    <button
                      onClick={() => {
                        if (
                          window.confirm(
                            `"${subject.name}" dersini ve içindeki konuları silmek istiyor musunuz?`
                          )
                        ) {
                          onDeleteSubject(subject.id);
                        }
                      }}
                      className="rounded-[8px] p-1.5 text-[#e06551] hover:bg-[#e06551]/10"
                      title="Dersi Sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {addingTopicForSubj === subject.id && (
                <div className="mt-4 space-y-2 rounded-[12px] border border-[#e2e2e2] bg-[#fafafa] p-3 dark:border-[#2c2c2c] dark:bg-[#111111]">
                  <input
                    type="text"
                    value={newTopicTitle}
                    onChange={(e) => setNewTopicTitle(e.target.value)}
                    placeholder="Yeni konu başlığı..."
                    className="w-full rounded-[8px] border border-[#e2e2e2] bg-white px-3 py-1.5 text-sm dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-white"
                  />
                  <input
                    type="text"
                    value={newSubtopicsText}
                    onChange={(e) => setNewSubtopicsText(e.target.value)}
                    placeholder="Alt başlıklar (virgülle ayırın, isteğe bağlı)..."
                    className="w-full rounded-[8px] border border-[#e2e2e2] bg-white px-3 py-1.5 text-xs dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-white"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        if (!newTopicTitle.trim()) return;
                        onAddTopic(
                          pool,
                          subject.id,
                          newTopicTitle.trim(),
                          newSubtopicsText.split(',')
                        );
                        setNewTopicTitle('');
                        setNewSubtopicsText('');
                        setAddingTopicForSubj(null);
                      }}
                      className="rounded-[8px] bg-[#1a1a1a] px-3 py-1.5 text-xs font-semibold text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]"
                    >
                      Ekle
                    </button>
                    <button
                      onClick={() => setAddingTopicForSubj(null)}
                      className="rounded-[8px] px-3 py-1.5 text-xs text-[#767676] hover:bg-[#efefef] dark:hover:bg-[#1e1e1e]"
                    >
                      Vazgeç
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-3.5 space-y-1.5">
                {subjectTopics.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#767676]">
                    Filtreye uygun konu bulunamadı.
                  </p>
                ) : (
                  subjectTopics.map((topic) => {
                    const prog = progressMap[topic.id];
                    const status: TopicStatus = prog?.status ?? 'not_started';
                    const studySec = prog?.totalStudySeconds ?? 0;
                    const doneSubCount = prog?.completedSubtopics?.length ?? 0;

                    return (
                      <div
                        key={topic.id}
                        className="group flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#e6e6e6] bg-[#fafafa] px-3.5 py-2.5 transition hover:bg-[#efefef] dark:border-[#232323] dark:bg-[#111111] dark:hover:bg-[#1e1e1e]"
                      >
                        <div
                          className="min-w-0 flex-1 cursor-pointer"
                          onClick={() => onSelectTopic(topic)}
                        >
                          {editingTopicId === topic.id ? (
                            <div
                              className="flex items-center gap-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="text"
                                value={editTopicTitle}
                                onChange={(e) => setEditTopicTitle(e.target.value)}
                                className="flex-1 rounded-[6px] border border-[#008a63] bg-white px-2.5 py-1 text-sm dark:bg-[#0b0b0b] dark:text-white"
                              />
                              <button
                                onClick={() => {
                                  if (editTopicTitle.trim()) {
                                    onUpdateTopic(topic.id, { title: editTopicTitle.trim() });
                                  }
                                  setEditingTopicId(null);
                                }}
                                className="rounded-[6px] bg-[#1a1a1a] px-2.5 py-1 text-xs text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]"
                              >
                                Kaydet
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center gap-2">
                                {status === 'mastered' && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#008a63] dark:text-[#00e0a0]" />
                                )}
                                <span className="text-sm font-semibold text-[#1b1818] group-hover:text-[#008a63] dark:text-[#ededed] dark:group-hover:text-[#00e0a0]">
                                  {topic.title}
                                </span>
                                {topic.subtopics.length > 0 && doneSubCount > 0 && (
                                  <span className="font-mono-tech text-[11px] font-medium text-[#767676]">
                                    ({doneSubCount}/{topic.subtopics.length})
                                  </span>
                                )}
                              </div>
                              {topic.subtopics.length > 0 && (
                                <p className="mt-0.5 truncate text-xs text-[#767676] dark:text-[#8f8f8f]">
                                  {topic.subtopics.map((s) => s.title).join(' • ')}
                                </p>
                              )}
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {studySec > 0 && (
                            <span className="font-mono-tech inline-flex items-center gap-1 text-[11px] text-[#767676]">
                              <Clock className="h-3.5 w-3.5" />
                              {formatDuration(studySec)}
                            </span>
                          )}

                          <select
                            value={status}
                            onChange={(e) =>
                              onUpdateTopicStatus(topic.id, e.target.value as TopicStatus)
                            }
                            aria-label="Konu durumu"
                            className={`cursor-pointer rounded-[6px] border px-2 py-1 text-[11px] font-semibold focus:outline-none ${STATUS_STYLES[status]}`}
                          >
                            <option value="not_started">Başlanmadı</option>
                            <option value="in_progress">Çalışılıyor</option>
                            <option value="completed_pending_review">Tekrar Bekliyor</option>
                            <option value="mastered">Öğrenildi</option>
                          </select>

                          <div className="flex items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                            <button
                              onClick={() => {
                                setEditingTopicId(topic.id);
                                setEditTopicTitle(topic.title);
                              }}
                              className="rounded-[6px] p-1.5 text-[#767676] hover:bg-white hover:text-[#1b1818] dark:hover:bg-[#282829] dark:hover:text-white"
                              title="Düzenle"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                setMovingTopicId(movingTopicId === topic.id ? null : topic.id);
                                setMoveTargetSubjId(subject.id);
                              }}
                              className="rounded-[6px] p-1.5 text-[#767676] hover:bg-white hover:text-[#1b1818] dark:hover:bg-[#282829] dark:hover:text-white"
                              title="Başka Derse/Havuza Taşı"
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                if (
                                  window.confirm(`"${topic.title}" konusunu silmek istiyor musunuz?`)
                                ) {
                                  onDeleteTopic(topic.id);
                                }
                              }}
                              className="rounded-[6px] p-1.5 text-[#767676] hover:bg-[#e06551]/10 hover:text-[#e06551]"
                              title="Sil"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {movingTopicId === topic.id && (
                          <div className="mt-2 flex w-full flex-wrap items-center gap-2 border-t border-[#e6e6e6] pt-2 dark:border-[#232323]">
                            <span className="text-xs text-[#767676]">Hedef Ders:</span>
                            <select
                              value={moveTargetSubjId}
                              onChange={(e) => setMoveTargetSubjId(e.target.value)}
                              className="flex-1 rounded-[6px] border border-[#e2e2e2] bg-white px-2 py-1 text-xs dark:border-[#2c2c2c] dark:bg-[#0b0b0b] dark:text-white"
                            >
                              {curriculum.subjects.map((s) => (
                                <option key={s.id} value={s.id}>
                                  [{s.pool.toUpperCase()}] {s.name}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => {
                                const targetSubj = curriculum.subjects.find(
                                  (s) => s.id === moveTargetSubjId
                                );
                                if (targetSubj) {
                                  onMoveTopic(topic.id, targetSubj.pool, targetSubj.id);
                                }
                                setMovingTopicId(null);
                              }}
                              className="rounded-[6px] bg-[#1a1a1a] px-3 py-1 text-xs font-semibold text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]"
                            >
                              Taşı
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
