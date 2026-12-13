import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { DespesaCatalogItem, VoiceParsedResult } from '../types/expenses';
import { CustomDespesaCategory } from '../types/adminConfig';
import { formatBRL, getTodayISO } from '../lib/format';

interface VoiceExpenseRecorderProps {
  mode: 'dia_a_dia' | 'despesa';
  catalogItems?: DespesaCatalogItem[];
  customCategories?: CustomDespesaCategory[];
  onParsed: (result: VoiceParsedResult) => void;
  exampleHint: string;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de áudio.'));
    reader.readAsDataURL(blob);
  });
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export const VoiceExpenseRecorder: React.FC<VoiceExpenseRecorderProps> = ({
  mode,
  catalogItems,
  customCategories,
  onParsed,
  exampleHint,
}) => {
  const [status, setStatus] = useState<'idle' | 'recording' | 'processing' | 'done' | 'error'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<VoiceParsedResult | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);

  const stopTracks = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopTracks();
    };
  }, []);

  const startRecording = async () => {
    setErrorMsg(null);
    setLastResult(null);
    cancelledRef.current = false;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('error');
      setErrorMsg('Seu navegador não suporta gravação de áudio. Use o registro digitado ao lado.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredMime = pickSupportedMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stopTracks();
        if (cancelledRef.current) {
          setStatus('idle');
          setSeconds(0);
          return;
        }

        const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
        const audioBlob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];

        if (audioBlob.size < 400) {
          setStatus('error');
          setErrorMsg('Gravação muito curta. Segure por pelo menos 1 segundo e fale o item e o valor.');
          return;
        }

        setStatus('processing');
        try {
          const audioBase64 = await blobToBase64(audioBlob);
          const response = await fetch('/api/voice-expense', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64,
              mimeType,
              mode,
              todayDate: getTodayISO(),
              catalogItems:
                mode === 'despesa' && catalogItems
                  ? catalogItems.map((c) => ({
                      id: c.id,
                      name: c.name,
                      colorCategory: c.colorCategory,
                    }))
                  : undefined,
              customCategories:
                mode === 'despesa' && customCategories
                  ? customCategories.map((c) => ({
                      code: c.code,
                      label: c.label,
                      colorName: c.colorName,
                      description: c.description,
                    }))
                  : undefined,
            }),
          });

          const payload = (await response.json()) as Partial<VoiceParsedResult> & { error?: string };
          if (!response.ok) {
            throw new Error(payload.error || 'Falha ao interpretar o áudio.');
          }

          const parsed: VoiceParsedResult = {
            transcript: payload.transcript || '',
            description: payload.description || '',
            amount: Number(payload.amount || 0),
            despesaCategory: payload.despesaCategory || 'verde',
            matchedCatalogItemId: payload.matchedCatalogItemId || '',
            date: payload.date || getTodayISO(),
            notes: payload.notes || '',
          };

          setLastResult(parsed);
          setStatus('done');
          onParsed(parsed);
        } catch (err) {
          setStatus('error');
          setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar áudio.');
        }
      };

      recorder.start();
      setSeconds(0);
      setStatus('recording');
      timerRef.current = window.setInterval(() => {
        setSeconds((prev) => {
          if (prev >= 45) {
            if (mediaRecorderRef.current?.state === 'recording') {
              mediaRecorderRef.current.stop();
            }
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      stopTracks();
      setStatus('error');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg('Permissão de microfone negada. Libere o microfone nas configurações do navegador.');
      } else {
        setErrorMsg('Não foi possível acessar o microfone deste dispositivo.');
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    cancelledRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      stopTracks();
      setStatus('idle');
      setSeconds(0);
    }
  };

  const formattedTime = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <div className="bg-[#F8FAFC] border border-[#DFE4EA] rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#142333] flex items-center gap-2">
            <Mic className="w-4 h-4 text-[#1A3147] shrink-0" />
            Registro por Voz (Áudio)
          </p>
          <p className="text-xs text-[#526273] mt-0.5">{exampleHint}</p>
        </div>

        <div className="flex items-center gap-2">
          {status === 'recording' ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-mono font-semibold tabular-nums">
                <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                {formattedTime}
              </span>
              <button
                type="button"
                onClick={cancelRecording}
                className="min-h-[44px] px-3 rounded-lg border border-[#DFE4EA] bg-white text-[#526273] hover:text-[#142333] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                aria-label="Cancelar gravação"
              >
                <X className="w-4 h-4" />
                Cancelar
              </button>
              <button
                type="button"
                onClick={stopRecording}
                className="min-h-[44px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Parar e preencher
              </button>
            </>
          ) : status === 'processing' ? (
            <button
              type="button"
              disabled
              className="min-h-[44px] px-4 rounded-lg bg-[#1A3147]/80 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-wait"
            >
              <Loader2 className="w-4 h-4 animate-spin" />
              Transcrevendo áudio...
            </button>
          ) : (
            <button
              type="button"
              onClick={startRecording}
              className="min-h-[44px] px-4 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              Gravar gasto por voz
            </button>
          )}
        </div>
      </div>

      {status === 'done' && lastResult && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5 min-w-0">
            <p className="font-semibold">
              Áudio reconhecido: “{lastResult.transcript}”
            </p>
            <p className="text-emerald-800">
              Preenchido: <span className="font-semibold">{lastResult.description}</span>
              {lastResult.amount > 0 ? (
                <> — <span className="font-mono font-semibold tabular-nums">{formatBRL(lastResult.amount)}</span></>
              ) : (
                <> — informe o valor abaixo</>
              )}
              . Revise e clique em salvar.
            </p>
          </div>
        </div>
      )}

      {status === 'error' && errorMsg && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
