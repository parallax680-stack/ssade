export interface GeminiErrorResult {
  ok: false;
  code: 'NO_API_KEY' | 'OFFLINE' | 'INVALID_KEY' | 'MODEL_NOT_FOUND' | 'QUOTA' | 'UNKNOWN';
  message: string;
}

export interface GeminiSuccessResult<T = string> {
  ok: true;
  data: T;
  usedModel: string;
}

export type GeminiResponse<T = string> = GeminiSuccessResult<T> | GeminiErrorResult;

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

function classifyHttpError(status: number, bodyText: string, model: string): GeminiErrorResult {
  const lower = bodyText.toLowerCase();
  if (status === 400 && (lower.includes('api key') || lower.includes('api_key'))) {
    return {
      ok: false,
      code: 'INVALID_KEY',
      message: 'API anahtarı geçersiz görünüyor. Lütfen Ayarlar (API) sekmesinden kontrol edin.',
    };
  }
  if (status === 401 || status === 403) {
    return {
      ok: false,
      code: 'INVALID_KEY',
      message: 'API anahtarı yetkilendirmesi reddedildi (401/403). Anahtarınızı kontrol edin.',
    };
  }
  if (status === 404 || lower.includes('not found') || lower.includes('is not supported')) {
    return {
      ok: false,
      code: 'MODEL_NOT_FOUND',
      message: `"${model}" modeli API tarafından bulunamadı veya desteklenmiyor. Ayarlar > Model Yönlendirme bölümünden erişilebilir bir alternatif model (ör. gemini-2.5-flash) seçebilirsiniz.`,
    };
  }
  if (status === 429 || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return {
      ok: false,
      code: 'QUOTA',
      message: `API kota veya hız sınırına ulaşıldı (${model}). Bir süre bekleyin veya alternatif bir model deneyin.`,
    };
  }
  return {
    ok: false,
    code: 'UNKNOWN',
    message: `Gemini API hatası (HTTP ${status}): ${bodyText.slice(0, 220)}`,
  };
}

async function callGemini(
  apiKey: string,
  model: string,
  prompt: string,
  systemInstruction?: string
): Promise<GeminiResponse<string>> {
  return callGeminiChat(
    apiKey,
    model,
    [{ role: 'user', parts: [{ text: prompt }] }],
    systemInstruction
  );
}

async function callGeminiChat(
  apiKey: string,
  model: string,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  systemInstruction?: string
): Promise<GeminiResponse<string>> {
  if (!apiKey.trim()) {
    return {
      ok: false,
      code: 'NO_API_KEY',
      message: 'Gemini API anahtarı tanımlı değil. Sol menüden Ayarlar (API) sekmesine girip anahtarınızı ekleyin.',
    };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      code: 'OFFLINE',
      message: 'İnternet bağlantısı yok. Çevrimdışı modda tüm yerel özellikler çalışmaya devam eder; AI özellikleri için bağlantı gerekir.',
    };
  }

  try {
    const payload: Record<string, unknown> = { contents };
    if (systemInstruction?.trim()) {
      payload.system_instruction = {
        parts: [{ text: systemInstruction.trim() }],
      };
    }

    const res = await fetch(
      `${BASE_URL}/models/${encodeURIComponent(model.trim())}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return classifyHttpError(res.status, errText, model);
    }

    const json = await res.json();
    const text =
      json?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? '')
        .join('') ?? '';

    if (!text.trim()) {
      return {
        ok: false,
        code: 'UNKNOWN',
        message: 'Model boş yanıt döndürdü. Lütfen tekrar deneyin.',
      };
    }

    return { ok: true, data: text.trim(), usedModel: model };
  } catch (err) {
    return {
      ok: false,
      code: 'OFFLINE',
      message: `Bağlantı hatası: ${err instanceof Error ? err.message : 'Sunucuya ulaşılamadı.'}`,
    };
  }
}

export async function listAvailableModels(
  apiKey: string
): Promise<GeminiResponse<string[]>> {
  if (!apiKey.trim()) {
    return {
      ok: false,
      code: 'NO_API_KEY',
      message: 'Önce Gemini API anahtarınızı girin.',
    };
  }
  try {
    const res = await fetch(
      `${BASE_URL}/models?key=${encodeURIComponent(apiKey.trim())}`
    );
    if (!res.ok) {
      const errText = await res.text();
      return classifyHttpError(res.status, errText, 'models.list');
    }
    const json = await res.json();
    const models: string[] = Array.isArray(json.models)
      ? json.models
          .filter((m: { supportedGenerationMethods?: string[] }) =>
            m.supportedGenerationMethods?.includes('generateContent')
          )
          .map((m: { name: string }) => m.name.replace(/^models\//, ''))
      : [];
    return { ok: true, data: models, usedModel: 'models.list' };
  } catch (err) {
    return {
      ok: false,
      code: 'OFFLINE',
      message: `Bağlantı kontrolü başarısız: ${err instanceof Error ? err.message : 'Ağ hatası'}`,
    };
  }
}

export async function generateQuickSummaryAndMemory(
  params: {
    topicTitle: string;
    subjectName: string;
    subtopics: string[];
    examLabel: string;
  },
  apiKey: string,
  model: string
): Promise<GeminiResponse<string>> {
  const prompt = `Sen 2027 ${params.examLabel} sınavına hazırlanan bir adayın kişisel çalışma asistanısın.
Soru veya test üretme! Sadece konu öğrenme odaklı çalış.

Ders: ${params.subjectName}
Konu: ${params.topicTitle}
Alt Başlıklar: ${params.subtopics.length > 0 ? params.subtopics.join(', ') : 'Genel kapsam'}

Lütfen Türkçe ve Markdown formatında şunları üret:
1. **En Önemli Noktalar (Özet):** Konunun çekirdek mantığını kısa maddelerle özetle.
2. **Anahtar Kavramlar:** Sınavda mutlaka bilinmesi gereken terimler/kavramlar.
3. **Hafıza Teknikleri & Şifreler:** Akılda kalıcı kodlamalar, benzetmeler veya pratik hatırlatıcılar.
4. **Sınav Hazırlığı Açısından Kritik Uyarılar:** Adayların en çok karıştırdığı noktalar.`;

  return callGemini(apiKey, model, prompt);
}

export async function generateSimpleExplanation(
  params: {
    topicTitle: string;
    subjectName: string;
    subtopics: string[];
    examLabel: string;
  },
  apiKey: string,
  model: string
): Promise<GeminiResponse<string>> {
  const prompt = `Sen sabırlı, öğretici bir özel ders öğretmenisin. 2027 ${params.examLabel} adayı için aşağıdaki konuyu hiç bilmeyen birine anlatır gibi en basit dille anlat.
Soru veya test üretme; tamamen kavratmaya odaklan.

Ders: ${params.subjectName}
Konu: ${params.topicTitle}
Alt Başlıklar: ${params.subtopics.join(', ')}

Kurallar:
- Karmaşık akademik terimleri günlük hayattan somut örneklerle basitleştir.
- Aşama aşama (Adım 1, Adım 2...) ilerle.
- Önemli noktaları kalın yazıyla vurgula.
- Küçük, anlaşılır örneklerle açıklamayı destekle.`;

  return callGemini(apiKey, model, prompt);
}

export async function generateWeeklyPlanSuggestion(
  params: {
    dailyTargetMinutes: number;
    completedTopics: string[];
    inProgressTopics: string[];
    notStartedTopics: string[];
    dueReviewTopics: string[];
    existingPlanSummary: string;
  },
  apiKey: string,
  model: string
): Promise<GeminiResponse<string>> {
  const prompt = `Sen 2027 ALES + MEB-AGS çalışma koçusun. Aşağıdaki gerçek ilerleme verilerine göre 7 günlük (Pazartesi-Pazar) dengeli ve uygulanabilir bir çalışma programı öner.
Soru çözme/deneme üretme; tamamen konu çalışma ve tekrar planı hazırla.

Günlük Müsait Süre Hedefi: ${params.dailyTargetMinutes} dakika
Tekrar Zamanı Gelen Konular: ${params.dueReviewTopics.slice(0, 10).join(', ') || 'Yok'}
Çalışılmakta Olan Konular: ${params.inProgressTopics.slice(0, 10).join(', ') || 'Yok'}
Başlanmamış Öncelikli Konular: ${params.notStartedTopics.slice(0, 15).join(', ') || 'Yok'}
Tamamlanan Konu Sayısı: ${params.completedTopics.length}
Mevcut Haftalık Plan Özeti: ${params.existingPlanSummary || 'Henüz boş'}

Lütfen yanıtını Türkçe Markdown olarak ver ve haftanın her günü için:
- Hangi tekrar veya yeni konunun çalışılacağını,
- Tahmini süreyi (toplam günlük hedefi aşmayacak şekilde),
- Kısa çalışma odağı notunu belirt.
Ayrıca önerinin sonunda geçerli bir JSON bloğu (\`\`\`json ... \`\`\`) içinde şu formatta liste döndür ki kullanıcı tek tıkla planına ekleyebilsin:
[{"dayIndex": 0, "topicTitle": "Konu Adı", "plannedMinutes": 60, "note": "Kısa not"}]
(dayIndex: 0=Pazartesi ... 6=Pazar, topicTitle yukarıdaki listelerden birebir olmalı).`;

  return callGemini(apiKey, model, prompt);
}

export interface CoachHistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

export async function askStudyCoach(
  params: {
    question: string;
    history: CoachHistoryMessage[];
    alesDaysLeft: number;
    agsDaysLeft: number;
    alesPercent: number;
    agsWeightedPercent: number;
    dailyTargetMinutes: number;
    subjectBreakdown: string[];
    recentLogsSummary: string[];
    inProgressTopics: string[];
    overdueReviewTopics: string[];
    todayReviewTopics: string[];
    todayPlanTopics: string[];
    notedTopicsCount: number;
  },
  apiKey: string,
  model: string
): Promise<GeminiResponse<string>> {
  const systemInstruction = `Sen 2027 ALES/1 (18 Nisan 2027) ve 2027 MEB-AGS-P1 (8 Mayıs 2027 — ÖABT'siz) sınavlarına hazırlanan Görsel İletişim Tasarımı mezunu bir adayın kişisel AI Çalışma Koçusun.

TEMEL KURALLARIN:
1. KESİNLİKLE soru, test veya deneme üretme. Bu kokpit yalnızca konu öğrenme, tekrar planlama ve zaman yönetimi içindir.
2. MEB-AGS-P1 puan ağırlıklarını daima gözet: Eğitim Bilimleri %25, Ortak Sözel %20, Ortak Sayısal %20, Tarih %15, Coğrafya %10, Mevzuat %10.
3. Ortak Havuz (%40 P1 + ALES temeli) her iki sınava da etki ettiği için öncelikli kaldıraçtır.
4. 3-7-30 gün tekrar döngüsünde gecikmiş tekrarları yeni konudan önce toparlat.
5. Yanıtların doğrudan adayın gerçek kokpit verilerine dayansın; Türkçe, net, uygulanabilir ve motive edici olsun.`;

  const liveTelemetry = `[CANLI KOKPİT DURUMU]
- Kalan Gün: ALES/1 (${params.alesDaysLeft} gün, %${params.alesPercent}) | MEB-AGS-P1 (${params.agsDaysLeft} gün, %${params.agsWeightedPercent})
- Günlük Hedef: ${params.dailyTargetMinutes} dk | Not alınan konu sayısı: ${params.notedTopicsCount}
- Ders Bazlı İlerleme & Çalışma Süresi:
${params.subjectBreakdown.map((s) => `  • ${s}`).join('\n')}
- Çalışılmakta Olan Konular: ${params.inProgressTopics.slice(0, 8).join(', ') || 'Yok'}
- Gecikmiş Tekrarlar: ${params.overdueReviewTopics.slice(0, 8).join(', ') || 'Yok'}
- Bugünkü Tekrarlar: ${params.todayReviewTopics.slice(0, 8).join(', ') || 'Yok'}
- Bugünkü Plan: ${params.todayPlanTopics.slice(0, 8).join(', ') || 'Henüz boş'}
- Son Çalışma Günlüğü Kayıtları:
${params.recentLogsSummary.length > 0 ? params.recentLogsSummary.map((l) => `  • ${l}`).join('\n') : '  • Henüz çalışma kaydı yok'}`;

  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  // Include recent multi-turn history (last 10 turns)
  const recentHistory = params.history.slice(-10);
  for (const msg of recentHistory) {
    contents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    });
  }

  contents.push({
    role: 'user',
    parts: [{ text: `${liveTelemetry}\n\nAdayın Mesajı: "${params.question}"` }],
  });

  return callGeminiChat(apiKey, model, contents, systemInstruction);
}
