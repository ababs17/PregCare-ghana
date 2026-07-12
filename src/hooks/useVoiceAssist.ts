import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { ChatbotLanguage } from '@/i18n';

interface TranscribeResult {
  text: string;
}

const blobToBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      resolve(dataUrl.slice(dataUrl.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const pickMimeType = (): string => {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
};

export type VoiceErrorCode = 'mic_denied' | 'model_loading' | 'transcribe_failed' | 'speak_failed';

export const useVoiceAssist = (onError: (code: VoiceErrorCode) => void) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    return () => {
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
      audioRef.current?.pause();
    };
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      onError('mic_denied');
    }
  }, [onError]);

  const stopRecording = useCallback(
    (language: ChatbotLanguage): Promise<string | null> =>
      new Promise((resolve) => {
        const recorder = recorderRef.current;
        if (!recorder || recorder.state === 'inactive') {
          setIsRecording(false);
          resolve(null);
          return;
        }

        recorder.onstop = async () => {
          recorder.stream.getTracks().forEach((track) => track.stop());
          recorderRef.current = null;
          setIsRecording(false);

          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          chunksRef.current = [];
          if (blob.size < 1000) {
            resolve(null);
            return;
          }

          setIsTranscribing(true);
          try {
            const audio = await blobToBase64(blob);
            const { data, error } = await supabase.functions.invoke<TranscribeResult>('voice-assist', {
              body: {
                action: 'transcribe',
                audio,
                contentType: blob.type,
                language,
              },
            });
            if (error || !data) throw error ?? new Error('empty response');
            resolve(data.text || null);
          } catch (err: unknown) {
            const message = err instanceof Error ? err.message : '';
            onError(message.includes('model_loading') ? 'model_loading' : 'transcribe_failed');
            resolve(null);
          } finally {
            setIsTranscribing(false);
          }
        };

        recorder.stop();
      }),
    [onError]
  );

  const stopPlayback = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlayingId(null);
  }, []);

  const speak = useCallback(
    async (id: string, text: string, language: ChatbotLanguage) => {
      // Toggle off if this message is already playing
      if (playingId === id) {
        stopPlayback();
        return;
      }
      stopPlayback();

      try {
        const cacheKey = `${language}:${id}`;
        let src = audioCacheRef.current.get(cacheKey);

        if (!src) {
          setPlayingId(id);
          const { data, error } = await supabase.functions.invoke<{
            audio: string;
            contentType: string;
          }>('voice-assist', {
            body: { action: 'speak', text, language },
          });
          if (error || !data?.audio) throw error ?? new Error('empty response');
          src = `data:${data.contentType};base64,${data.audio}`;
          audioCacheRef.current.set(cacheKey, src);
        }

        const audio = new Audio(src);
        audioRef.current = audio;
        setPlayingId(id);
        audio.onended = () => setPlayingId((current) => (current === id ? null : current));
        await audio.play();
      } catch (err: unknown) {
        setPlayingId(null);
        const message = err instanceof Error ? err.message : '';
        onError(message.includes('model_loading') ? 'model_loading' : 'speak_failed');
      }
    },
    [playingId, stopPlayback, onError]
  );

  return {
    isRecording,
    isTranscribing,
    playingId,
    startRecording,
    stopRecording,
    speak,
    stopPlayback,
  };
};
