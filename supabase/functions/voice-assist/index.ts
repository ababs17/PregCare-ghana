
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

// Voice assistant backend: speech-to-text and text-to-speech for
// English, Akan-Twi, and French, using free open-source models served
// through the Hugging Face Inference API.
//
// Required secret:
//   HUGGING_FACE_ACCESS_TOKEN - free token from https://huggingface.co/settings/tokens
//
// Optional secrets to swap models without redeploying code:
//   ASR_MODEL_TWI / ASR_MODEL_ENGLISH / ASR_MODEL_FRENCH
//   TTS_MODEL_TWI / TTS_MODEL_ENGLISH / TTS_MODEL_FRENCH

const hfToken = Deno.env.get('HUGGING_FACE_ACCESS_TOKEN');

const HF_BASE = 'https://router.huggingface.co/hf-inference/models';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPPORTED_LANGUAGES = ['english', 'twi', 'french'] as const;
type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

// Meta MMS covers Akan/Twi; Whisper is stronger for English and French.
const ASR_MODELS: Record<SupportedLanguage, string> = {
  twi: Deno.env.get('ASR_MODEL_TWI') ?? 'facebook/mms-1b-all',
  english: Deno.env.get('ASR_MODEL_ENGLISH') ?? 'openai/whisper-large-v3-turbo',
  french: Deno.env.get('ASR_MODEL_FRENCH') ?? 'openai/whisper-large-v3-turbo',
};

const TTS_MODELS: Record<SupportedLanguage, string> = {
  twi: Deno.env.get('TTS_MODEL_TWI') ?? 'facebook/mms-tts-aka',
  english: Deno.env.get('TTS_MODEL_ENGLISH') ?? 'facebook/mms-tts-eng',
  french: Deno.env.get('TTS_MODEL_FRENCH') ?? 'facebook/mms-tts-fra',
};

// ~1.5 MB of raw audio (base64 inflates by ~4/3)
const MAX_AUDIO_BASE64_LENGTH = 2_000_000;
const MAX_TTS_TEXT_LENGTH = 800;

// Simple in-memory rate limit (per instance)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 20;

function isRateLimited(req: Request): boolean {
  const forwarded = req.headers.get('x-forwarded-for');
  const key = forwarded ? forwarded.split(',')[0] : 'unknown';
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || now > entry.resetTime) {
    rateLimitStore.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return false;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) return true;
  entry.count++;
  return false;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function hfRequest(model: string, init: RequestInit): Promise<Response> {
  const response = await fetch(`${HF_BASE}/${model}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${hfToken}`,
      ...(init.headers ?? {}),
    },
  });
  return response;
}

async function transcribe(
  audioBase64: string,
  contentType: string,
  language: SupportedLanguage,
): Promise<Response> {
  const audioBytes = base64ToBytes(audioBase64);
  const model = ASR_MODELS[language];

  const response = await hfRequest(model, {
    method: 'POST',
    headers: { 'Content-Type': contentType || 'audio/webm' },
    body: audioBytes,
  });

  if (response.status === 503) {
    // Model is cold-loading on the free tier
    await response.body?.cancel();
    return jsonResponse(
      { error: 'model_loading', message: 'The speech model is warming up. Please try again in ~20 seconds.' },
      503,
    );
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error(`ASR error (${model}):`, response.status, detail.slice(0, 300));
    return jsonResponse({ error: 'Transcription failed. Please try again.' }, 502);
  }

  const data = await response.json();
  const text: string = (data.text ?? '').trim();
  return jsonResponse({ text, model });
}

async function speak(text: string, language: SupportedLanguage): Promise<Response> {
  const model = TTS_MODELS[language];

  const response = await hfRequest(model, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inputs: text }),
  });

  if (response.status === 503) {
    await response.body?.cancel();
    return jsonResponse(
      { error: 'model_loading', message: 'The voice model is warming up. Please try again in ~20 seconds.' },
      503,
    );
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error(`TTS error (${model}):`, response.status, detail.slice(0, 300));
    return jsonResponse({ error: 'Speech synthesis failed. Please try again.' }, 502);
  }

  const audioBuffer = new Uint8Array(await response.arrayBuffer());
  const audioContentType = response.headers.get('Content-Type') ?? 'audio/flac';

  return jsonResponse({
    audio: bytesToBase64(audioBuffer),
    contentType: audioContentType,
    model,
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!hfToken) {
      return jsonResponse(
        { error: 'Voice service is not configured (missing HUGGING_FACE_ACCESS_TOKEN).' },
        500,
      );
    }

    if (isRateLimited(req)) {
      return jsonResponse({ error: 'Rate limit exceeded. Please try again later.', retryAfter: 60 }, 429);
    }

    const { action, language = 'english', audio, contentType, text } = await req.json();

    if (typeof language !== 'string' ||
        !SUPPORTED_LANGUAGES.includes(language.toLowerCase() as SupportedLanguage)) {
      return jsonResponse({ error: 'Language must be one of "english", "twi", or "french"' }, 400);
    }
    const normalizedLanguage = language.toLowerCase() as SupportedLanguage;

    if (action === 'transcribe') {
      if (typeof audio !== 'string' || audio.length === 0) {
        return jsonResponse({ error: 'audio (base64) is required for transcribe' }, 400);
      }
      if (audio.length > MAX_AUDIO_BASE64_LENGTH) {
        return jsonResponse({ error: 'Audio is too long. Please keep recordings under ~30 seconds.' }, 400);
      }
      return await transcribe(audio, typeof contentType === 'string' ? contentType : '', normalizedLanguage);
    }

    if (action === 'speak') {
      if (typeof text !== 'string' || text.trim().length === 0) {
        return jsonResponse({ error: 'text is required for speak' }, 400);
      }
      return await speak(text.trim().slice(0, MAX_TTS_TEXT_LENGTH), normalizedLanguage);
    }

    return jsonResponse({ error: 'action must be "transcribe" or "speak"' }, 400);
  } catch (error) {
    console.error('Error in voice-assist function:', error);
    return jsonResponse({ error: 'Service temporarily unavailable. Please try again later.' }, 500);
  }
});
