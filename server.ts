import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getGenAIClient(apiVersion?: 'v1beta' | 'v1alpha'): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      ...(apiVersion ? { apiVersion } : {}),
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  let raw = err instanceof Error ? err.message : String(err);
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string } };
      if (parsed?.error?.message) {
        raw = parsed.error.message;
      }
    } catch {
      // keep raw string
    }
  }
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message: 'La clave del servicio de IA no está configurada en el servidor.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Error de autenticación con el servicio de IA. Revisa la configuración de claves.',
    };
  }
  if (
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('429') ||
    raw.toLowerCase().includes('quota')
  ) {
    return {
      status: 429,
      message: 'Se alcanzó el límite temporal de solicitudes. Espera unos segundos e intenta de nuevo.',
    };
  }
  if (raw.includes('UNAVAILABLE') || raw.includes('503') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'El servicio de voz está muy solicitado en este momento. Intenta de nuevo en unos segundos.',
    };
  }
  return {
    status: 500,
    message: raw || 'Ocurrió un error inesperado al conectar con el servicio de voz.',
  };
}

function isTransientDemandError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const ttsServerCache = new Map<string, { audioBase64: string; mimeType: string }>();
  const MAX_SERVER_TTS_CACHE = 180;
  const ALLOWED_GEMINI_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);

  // Native Text-to-Speech pronunciation audio (gemini-3.8-flash-lite-tts -> gemini-3.8-flash-tts)
  app.post('/api/tts', async (req, res) => {
    try {
      const { text, voiceName, geminiVoice, accent, language, mode, style } = req.body as {
        text?: string;
        voiceName?: string;
        geminiVoice?: string;
        accent?: 'en-US' | 'en-GB' | 'es-MX' | 'es-ES';
        language?: 'en' | 'es';
        slow?: boolean;
        mode?: 'conversation' | 'phonetics';
        style?: string;
      };

      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'text is required.' });
        return;
      }

      const normalizedText = text.trim().replace(/\s+/g, ' ');
      const ttsMode = mode === 'phonetics' ? 'phonetics' : 'conversation';
      const isSpanish = language === 'es' || accent === 'es-MX' || accent === 'es-ES';
      const prebuiltVoice =
        geminiVoice && ALLOWED_GEMINI_VOICES.has(geminiVoice)
          ? geminiVoice
          : voiceName && ALLOWED_GEMINI_VOICES.has(voiceName)
            ? voiceName
            : 'Kore';
      const resolvedAccent = isSpanish
        ? accent === 'es-ES'
          ? 'es-ES'
          : 'es-MX'
        : accent === 'en-GB' || voiceName === 'KoreUK'
          ? 'en-GB'
          : 'en-US';
      const customStyle = typeof style === 'string' ? style.trim().slice(0, 220) : '';
      const cacheKey = `${prebuiltVoice}|${resolvedAccent}|${ttsMode}|${customStyle.slice(0, 60)}|${normalizedText}`;

      const cachedClip = ttsServerCache.get(cacheKey);
      if (cachedClip) {
        ttsServerCache.delete(cacheKey);
        ttsServerCache.set(cacheKey, cachedClip);
        res.json({ ...cachedClip, cached: true });
        return;
      }

      const ai = getGenAIClient('v1beta');
      const styleInstruction = customStyle
        ? customStyle
        : resolvedAccent === 'es-ES'
          ? 'Speak in natural, crystal-clear Peninsular Spanish (Spain) with crisp articulation and steady conversational rhythm.'
          : resolvedAccent === 'es-MX'
            ? 'Speak in natural, warm, crystal-clear Latin American Spanish with crisp articulation and natural cadence so every syllable is easy for a language learner to hear.'
            : resolvedAccent === 'en-GB'
              ? ttsMode === 'phonetics'
                ? 'Speak like a crystal-clear native British English (UK, London / Modern Received Pronunciation) phonetics tutor. Use authentic British English vowels, natural non-rhotic British pronunciation, crisp consonants, and short natural pauses between words.'
                : 'Speak with an authentic, natural British English (UK, London / Modern Received Pronunciation) accent, crystal-clear articulation, and crisp British intonation so every syllable is easy for a language learner to hear.'
              : ttsMode === 'phonetics'
                ? 'Speak like a crystal-clear native General American English (US) phonetics tutor. Enunciate each American vowel and consonant crisply at a steady, clear pace with short natural pauses between words.'
                : 'Speak with an authentic, natural General American English (US) accent, crisp clear articulation, and natural warmth so every syllable is easy for a language learner to hear.';

      const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
      let response: Awaited<ReturnType<GoogleGenAI['models']['generateContent']>> | null = null;
      let lastErr: unknown = null;

      for (const modelName of ttsModels) {
        const maxAttempts = modelName === 'gemini-3.8-flash-lite-tts' ? 2 : 1;
        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
          try {
            try {
              response = await ai.models.generateContent({
                model: modelName,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: normalizedText,
                        speechMetadata: {
                          style: styleInstruction,
                        },
                      },
                    ],
                  },
                ],
                config: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: prebuiltVoice },
                    },
                  },
                },
              });
            } catch (primaryErr) {
              const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
              if (msg.includes('speechMetadata')) {
                response = await ai.models.generateContent({
                  model: modelName,
                  contents: [
                    {
                      role: 'user',
                      parts: [{ text: normalizedText }],
                    },
                  ],
                  config: {
                    responseModalities: ['AUDIO'],
                    speechConfig: {
                      voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: prebuiltVoice },
                      },
                    },
                  },
                });
              } else {
                throw primaryErr;
              }
            }
            break;
          } catch (modelErr) {
            lastErr = modelErr;
            const m = modelErr instanceof Error ? modelErr.message : String(modelErr);
            const canTryNext =
              isTransientDemandError(modelErr) ||
              m.toLowerCase().includes('quota') ||
              m.includes('404') ||
              m.includes('NOT_FOUND');
            if (!canTryNext) {
              throw modelErr;
            }
            if (attempt < maxAttempts) {
              await new Promise((resolve) => setTimeout(resolve, 650));
            }
          }
        }
        if (response) break;
      }

      if (!response) {
        throw lastErr ?? new Error('El servicio de voz no está disponible en este momento.');
      }

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;
      const mimeType = inlineData?.mimeType || 'audio/wav';

      if (!base64Audio) {
        throw new Error('El servicio de voz no devolvió datos de audio.');
      }

      const clip = { audioBase64: base64Audio, mimeType };
      ttsServerCache.set(cacheKey, clip);
      if (ttsServerCache.size > MAX_SERVER_TTS_CACHE) {
        const oldest = ttsServerCache.keys().next().value;
        if (oldest) ttsServerCache.delete(oldest);
      }

      res.json(clip);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      const { status, message } = formatApiError(err);
      res.status(status).json({
        error: message,
        ...(status === 429 ? { code: 'TTS_QUOTA_EXCEEDED', rawHint: rawMsg.slice(0, 400) } : {}),
      });
    }
  });

  const server = http.createServer(app);

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: {
          server,
          path: '/__vite_ws',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Parlour server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Parlour server:', err);
  process.exit(1);
});
