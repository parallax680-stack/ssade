import React, { useRef, useState } from 'react';
import {
  KeyRound,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Download,
  Upload,
  Trash2,
  ExternalLink,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  AppSettings,
  CurriculumData,
  FullBackupPayload,
  UserAppState,
} from '../types';
import { listAvailableModels } from '../services/geminiService';
import { buildBackupPayload, validateBackupPayload } from '../utils/storage';

interface SettingsPageProps {
  curriculum: CurriculumData;
  userState: UserAppState;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRestoreBackup: (payload: FullBackupPayload) => void;
  onResetCurriculum: () => void;
  onClearUserData: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  curriculum,
  userState,
  onUpdateSettings,
  onRestoreBackup,
  onResetCurriculum,
  onClearUserData,
}) => {
  const { settings } = userState;
  const [settingsTab, setSettingsTab] = useState<'general' | 'ai' | 'backup'>('general');
  const [showKey, setShowKey] = useState(false);
  const [checkingApi, setCheckingApi] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [apiCheckMsg, setApiCheckMsg] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCheckConnection = async () => {
    setCheckingApi(true);
    setApiCheckMsg(null);
    const res = await listAvailableModels(settings.geminiApiKey);
    setCheckingApi(false);
    if (!res.ok) {
      setApiCheckMsg(`Hata: ${res.message}`);
      onUpdateSettings({ lastApiError: res.message });
    } else {
      setAvailableModels(res.data);
      onUpdateSettings({ lastApiError: null });
      setApiCheckMsg(
        `Bağlantı başarılı! Hesabınızda ${res.data.length} adet erişilebilir model bulundu.`
      );
    }
  };

  const handleExportJson = () => {
    const payload = buildBackupPayload(curriculum, userState);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ales-ags-kokpit-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg('Tüm verileriniz JSON olarak indirildi.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validation = validateBackupPayload(parsed);
      if (!validation.valid) {
        setBackupMsg(`Hata: ${validation.error}`);
        return;
      }
      const confirmed = window.confirm(
        `Yedek dosyası doğrulandı (${validation.data.exportedAt.slice(0, 10)}). Mevcut tüm ilerleme, notlar ve ayarların üzerine yazılacak. Onaylıyor musunuz?`
      );
      if (confirmed) {
        onRestoreBackup(validation.data);
        setBackupMsg('Yedek başarıyla geri yüklendi.');
      }
    } catch {
      setBackupMsg('Hata: Seçilen dosya geçerli bir JSON değil.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1b1818] dark:text-[#ededed]">
          Ayarlar (API) ve Uygulama Yönetimi
        </h2>
        <p className="text-sm text-[#767676] dark:text-[#8f8f8f]">
          Gemini API yapılandırması, sınav tarihleri, JSON yedekleme ve müfredat kaynakları.
        </p>
      </div>

      {/* 3 Temiz Sekme */}
      <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-[#e6e6e6] bg-white p-1.5 shadow-2xs dark:border-[#232323] dark:bg-[#151515]">
        {[
          { id: 'general', label: 'Genel & Sınavlar' },
          { id: 'ai', label: 'Gemini AI (API)' },
          { id: 'backup', label: 'Yedekleme & Kaynaklar' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSettingsTab(t.id as typeof settingsTab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              settingsTab === t.id
                ? 'bg-[#1a1a1a] dark:bg-[#00e0a0] dark:text-[#0b0b0b] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {settingsTab === 'ai' && (
        <>

      {/* Güvenlik Uyarısı */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div>
          <div className="font-bold">Yerel Kullanım ve API Anahtarı Güvenliği</div>
          <p className="mt-1">
            Bu uygulama kişisel yerel kullanım için tasarlanmıştır. Girdiğiniz Gemini API anahtarı
            yalnızca tarayıcınızın <code>localStorage</code> alanında saklanır ve doğrudan Google
            Gemini API sunucularına istek atar. Ortak veya kamuya açık bilgisayarlarda işiniz
            bittiğinde anahtarınızı silmeniz önerilir.
          </p>
        </div>
      </div>

      {/* Gemini API Ayarları */}
      <div className="rounded-2xl border border-[#e6e6e6] bg-white p-5 space-y-4 dark:border-[#232323] dark:bg-[#151515]">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#008a63] dark:text-[#00e0a0]" />
          <h3 className="text-base font-bold text-[#1b1818] dark:text-[#ededed]">
            Gemini API ve Akıllı Model Yönlendirici
          </h3>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[260px] flex-1">
            <input
              type={showKey ? 'text' : 'password'}
              value={settings.geminiApiKey}
              onChange={(e) => onUpdateSettings({ geminiApiKey: e.target.value })}
              placeholder="Gemini API Anahtarınızı girin (AIza...)"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-10 pl-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <button
            onClick={handleCheckConnection}
            disabled={checkingApi}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1a1a1a] dark:bg-[#00e0a0] dark:text-[#0b0b0b] px-4 py-2 text-xs font-semibold text-white hover:bg-black dark:hover:bg-[#00c98f] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingApi ? 'animate-spin' : ''}`} />
            Bağlantıyı ve Modelleri Kontrol Et
          </button>

          {settings.geminiApiKey && (
            <button
              onClick={() => onUpdateSettings({ geminiApiKey: '', lastApiError: null })}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" /> Anahtarı Sil
            </button>
          )}
        </div>

        {apiCheckMsg && (
          <div
            className={`flex items-start gap-2 rounded-xl p-3 text-xs ${
              apiCheckMsg.startsWith('Hata')
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
            }`}
          >
            {apiCheckMsg.startsWith('Hata') ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{apiCheckMsg}</span>
          </div>
        )}

        {settings.lastApiError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            <strong>Son API Hatası:</strong> {settings.lastApiError}
          </div>
        )}

        {/* Model Yönlendirme */}
        <div className="grid gap-3 pt-2 md:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Hızlı Özet & Hafıza Tekniği Modeli
            </label>
            <input
              type="text"
              value={settings.geminiModels.summary}
              onChange={(e) =>
                onUpdateSettings({
                  geminiModels: { ...settings.geminiModels, summary: e.target.value },
                })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Haftalık Plan Oluşturucu Modeli
            </label>
            <input
              type="text"
              value={settings.geminiModels.planner}
              onChange={(e) =>
                onUpdateSettings({
                  geminiModels: { ...settings.geminiModels, planner: e.target.value },
                })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Bana Basitçe Anlat Modeli
            </label>
            <input
              type="text"
              value={settings.geminiModels.explain}
              onChange={(e) =>
                onUpdateSettings({
                  geminiModels: { ...settings.geminiModels, explain: e.target.value },
                })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        {/* Erişilebilir modeller veya hızlı alternatif */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Hızlı Alternatif Ata (tüm görevler):</span>
          {['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'].map((m) => (
            <button
              key={m}
              onClick={() =>
                onUpdateSettings({
                  geminiModels: { summary: m, planner: m, explain: m },
                })
              }
              className="rounded-lg border border-slate-200 px-2.5 py-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {m}
            </button>
          ))}
        </div>

        {availableModels.length > 0 && (
          <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/50">
            <div className="font-semibold text-slate-700 dark:text-slate-200">
              API Anahtarınızla Erişilebilen Modeller:
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {availableModels.slice(0, 12).map((m) => (
                <span
                  key={m}
                  className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700 shadow-2xs dark:bg-slate-900 dark:text-slate-300"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Genel Uygulama Ayarları */}
        </>
      )}

      {settingsTab === 'general' && (
      <div className="rounded-2xl border border-[#e6e6e6] bg-white p-5 space-y-4 dark:border-[#232323] dark:bg-[#151515]">
        <h3 className="text-base font-bold text-[#1b1818] dark:text-[#ededed]">
          Genel Uygulama Ayarları
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Tema
            </label>
            <select
              value={settings.theme}
              onChange={(e) => onUpdateSettings({ theme: e.target.value as 'light' | 'dark' })}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="dark">Karanlık Tema</option>
              <option value="light">Aydınlık Tema</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              2027 ALES Tarihi
            </label>
            <input
              type="date"
              value={settings.alesDate}
              onChange={(e) =>
                onUpdateSettings({ alesDate: e.target.value, alesDateEstimated: true })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              2027 MEB-AGS Tarihi
            </label>
            <input
              type="date"
              value={settings.agsDate}
              onChange={(e) =>
                onUpdateSettings({ agsDate: e.target.value, agsDateEstimated: true })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Günlük Çalışma Hedefi (dk)
            </label>
            <input
              type="number"
              min={30}
              step={15}
              value={settings.dailyTargetMinutes}
              onChange={(e) =>
                onUpdateSettings({ dailyTargetMinutes: Number(e.target.value) || 120 })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>
      </div>
      )}

      {/* JSON Yedekleme ve Veri Yönetimi */}
      {settingsTab === 'backup' && (
        <>
      <div className="rounded-2xl border border-[#e6e6e6] bg-white p-5 space-y-4 dark:border-[#232323] dark:bg-[#151515]">
        <h3 className="text-base font-bold text-[#1b1818] dark:text-[#ededed]">
          JSON Yedekleme ve Veri Yönetimi
        </h3>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-xl bg-[#008a63] dark:bg-[#00e0a0] dark:text-[#0b0b0b] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" /> Tüm Verileri JSON Dışa Aktar
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Upload className="h-4 w-4" /> JSON Yedekten Geri Yükle
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            onClick={() => {
              if (
                window.confirm(
                  'Varsayılan resmi müfredat geri yüklenecek. Kişisel notlarınız, çalışma süreleriniz ve tekrar geçmişiniz SİLİNMEYECEK. Devam edilsin mi?'
                )
              ) {
                onResetCurriculum();
                setBackupMsg('Müfredat varsayılan haline güncellendi; kişisel verileriniz korundu.');
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Müfredatı Varsayılana Sıfırla
          </button>

          <button
            onClick={() => {
              if (
                window.confirm(
                  'DİKKAT: Tüm çalışma ilerlemeniz, notlarınız, günlük ve haftalık planlarınız kalıcı olarak silinecek. Emin misiniz?'
                )
              ) {
                onClearUserData();
                setBackupMsg('Tüm kullanıcı çalışma verileri sıfırlandı.');
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <Trash2 className="h-4 w-4" /> Kullanıcı Verilerini Temizle
          </button>
        </div>

        {backupMsg && (
          <p className="text-xs font-medium text-[#008a63] dark:text-[#00e0a0]">{backupMsg}</p>
        )}
      </div>

      {/* Müfredat Kaynakları */}
      <div className="rounded-2xl border border-[#e6e6e6] bg-white p-5 dark:border-[#232323] dark:bg-[#151515]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#1b1818] dark:text-[#ededed]">
            Müfredat Kaynakları ve Güncellik
          </h3>
          <span className="text-xs text-slate-500">
            Sürüm: {curriculum.version} • Son Güncelleme: {curriculum.lastUpdated}
          </span>
        </div>
        <div className="mt-3 space-y-2.5">
          {curriculum.sources.map((src) => (
            <div
              key={src.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-[#232323] dark:bg-slate-800/40"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#1b1818] dark:text-[#ededed]">
                  {src.title} ({src.organization} • {src.year})
                </span>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Resmî Site <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-300">{src.note}</p>
            </div>
          ))}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
