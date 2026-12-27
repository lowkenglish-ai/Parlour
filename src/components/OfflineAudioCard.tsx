import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, Loader2, RefreshCw, X } from 'lucide-react';
import { BUNDLED_PHRASAL_AUDIO_INDEX } from '../data/bundledPhrasalAudio';
import {
  extractBundledAudioAssets,
  formatMegabytesLabel,
  inspectOfflineAudioCache,
  precacheBundledAudios,
  type OfflineAudioDownloadProgress,
} from '../utils/offlineAudioCache';

export function OfflineAudioCard() {
  const assets = useMemo(
    () => extractBundledAudioAssets(BUNDLED_PHRASAL_AUDIO_INDEX),
    [],
  );
  const totalBytes = useMemo(
    () => assets.reduce((sum, item) => sum + item.sizeBytes, 0),
    [assets],
  );
  const totalSizeLabel = useMemo(() => formatMegabytesLabel(totalBytes), [totalBytes]);

  const [supported, setSupported] = useState(true);
  const [progress, setProgress] = useState<OfflineAudioDownloadProgress>({
    status: 'checking',
    totalCount: assets.length,
    totalBytes,
    cachedCount: 0,
    cachedBytes: 0,
    failedCount: 0,
    errorMessage: null,
  });

  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const refreshStatus = useCallback(async () => {
    const snap = await inspectOfflineAudioCache(assets);
    if (!mountedRef.current) return;
    setSupported(snap.supported);
    setProgress({
      status: snap.isComplete ? 'ready' : 'idle',
      totalCount: snap.totalCount,
      totalBytes: snap.totalBytes,
      cachedCount: snap.cachedCount,
      cachedBytes: snap.cachedBytes,
      failedCount: 0,
      errorMessage: null,
    });
  }, [assets]);

  useEffect(() => {
    mountedRef.current = true;
    void refreshStatus();
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, [refreshStatus]);

  const handleDownloadAll = async () => {
    if (progress.status === 'downloading') return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    await precacheBundledAudios({
      assets,
      concurrency: 6,
      signal: controller.signal,
      onProgress: (next) => {
        if (!mountedRef.current) return;
        setProgress(next);
      },
    });
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const pct =
    progress.totalCount > 0
      ? Math.min(100, Math.round((progress.cachedCount / progress.totalCount) * 100))
      : 0;
  const isDownloading = progress.status === 'downloading';
  const isReady = progress.status === 'ready';

  return (
    <section
      aria-label="Estudio sin conexión"
      className="rounded-[20px] bg-white border border-[#C0C9BE] p-5 flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          {isReady ? (
            <CheckCircle2
              className="w-4 h-4 text-[#003E1C] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <Download
              className="w-4 h-4 text-[#003E1C] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-[#191C1B]">
              Estudio sin conexión
            </h2>
            <p className="mt-0.5 text-xs text-[#414941] leading-relaxed">
              Guarda los {progress.totalCount} audios oficiales (Fonética, Shadowing y Phrasal
              verbs · {totalSizeLabel}) en este dispositivo para practicar sin internet.
            </p>
          </div>
        </div>
      </div>

      {/* Live cache coverage bar */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#191C1B] tabular-nums">
            {isDownloading
              ? `Descargando ${progress.cachedCount}/${progress.totalCount}`
              : isReady
                ? `${progress.cachedCount}/${progress.totalCount} audios listos sin conexión`
                : `${progress.cachedCount}/${progress.totalCount} audios guardados`}
          </span>
          <span className="font-stitch-mono text-[#414941] tabular-nums">
            {pct}%
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-[#F2F4F1] overflow-hidden">
          <div
            className="h-2 rounded-full bg-[#003E1C] transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {progress.errorMessage && (
        <p role="alert" className="text-xs text-[#991B1B] leading-relaxed">
          {progress.errorMessage}
        </p>
      )}

      {!supported ? (
        <p className="text-xs text-[#717970]">
          Tu navegador actual no permite almacenamiento sin conexión para audios.
        </p>
      ) : isDownloading ? (
        <div key="downloading-actions" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled
            className="h-9 px-3.5 rounded-xl bg-[#003E1C] text-white opacity-80 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            <span>Guardando audios…</span>
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="h-9 px-3 rounded-xl bg-[#F2F4F1] hover:bg-[#E7ECE6] text-[#191C1B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cancelar</span>
          </button>
        </div>
      ) : isReady ? (
        <div key="ready-actions" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshStatus()}
            className="h-9 px-3.5 rounded-xl bg-[#F2F4F1] hover:bg-[#E7ECE6] text-[#191C1B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Verificar caché offline</span>
          </button>
        </div>
      ) : (
        <button
          key="download-action"
          type="button"
          onClick={() => void handleDownloadAll()}
          className="h-9 px-3.5 rounded-xl bg-[#003E1C] text-white hover:bg-[#1E5631] text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap self-start transition-colors max-w-full"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {progress.cachedCount > 0
              ? 'Completar audios sin conexión'
              : 'Descargar audios para estudiar sin conexión'}
          </span>
        </button>
      )}
    </section>
  );
}
