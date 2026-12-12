import type { MediaItem } from '../data/types';

export interface VideoPreviewData {
  posterUrl: string | null;
  width?: number;
  height?: number;
  duration?: number;
  requiresVideoElement?: boolean;
}

const previewCache = new Map<string, VideoPreviewData>();
const MAX_POSTERS = 48;
function storePreview(key: string, preview: VideoPreviewData) {
  previewCache.set(key, preview);
  if (previewCache.size > MAX_POSTERS) previewCache.delete(previewCache.keys().next().value!);
}
const inflight = new Map<string, Promise<VideoPreviewData>>();

type QueueTask = () => void;
const queue: QueueTask[] = [];
let activeCount = 0;
const MAX_CONCURRENT = 3;

function scheduleExtraction<T>(work: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      activeCount += 1;
      work()
        .then(resolve, reject)
        .finally(() => {
          activeCount -= 1;
          const next = queue.shift();
          if (next) next();
        });
    };
    if (activeCount < MAX_CONCURRENT) run();
    else queue.push(run);
  });
}

export function getVideoSource(item: MediaItem): string {
  return item.sourceUrl || item.image;
}

export function hasDistinctPosterUrl(item: MediaItem): boolean {
  if (item.kind !== 'video') return Boolean(item.image);
  if (!item.image) return false;
  if (item.sourceUrl && item.image === item.sourceUrl) return false;
  if (/\/media\/files\/\d+(?:[?#]|$)/i.test(item.image)) return false;
  if (/\.(mp4|webm|mov|m4v|ogv)(?:[?#]|$)/i.test(item.image)) return false;
  return true;
}

export function formatVideoDuration(seconds?: number): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return '';
  const rounded = Math.floor(seconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function getCachedVideoPreview(videoUrl: string): VideoPreviewData | undefined {
  return previewCache.get(videoUrl);
}

function captureFrameToUrl(video: HTMLVideoElement): Promise<string | null> {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) return Promise.resolve(null);

  const maxSide = 720;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  try {
    ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
    return new Promise<string | null>(resolve => {
      canvas.toBlob(
        blob => {
          if (blob) {
            // Data URLs follow the lifetime of the cache entry and mounted
            // players. Eviction cannot revoke a frame still used elsewhere.
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
            return;
          }
          try {
            resolve(canvas.toDataURL('image/jpeg', 0.85));
          } catch {
            resolve(null);
          }
        },
        'image/webp',
        0.86,
      );
    });
  } catch {
    return Promise.resolve(null);
  }
}

function probeVideo(videoUrl: string, useCors: boolean): Promise<VideoPreviewData> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    if (useCors) video.crossOrigin = 'anonymous';

    let settled = false;
    let seekStarted = false;

    const cleanup = () => {
      window.clearTimeout(timer);
      video.onloadedmetadata = null;
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
    };

    const finish = (data: VideoPreviewData) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(data);
    };

    const fail = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Video preview probe failed'));
    };

    const timer = window.setTimeout(() => {
      if (useCors && video.readyState >= 2 && video.videoWidth && video.videoHeight) {
        void captureCurrentFrame();
      } else if (video.videoWidth && video.videoHeight && !useCors) {
        finish({
          posterUrl: null,
          width: video.videoWidth,
          height: video.videoHeight,
          duration: Number.isFinite(video.duration) ? video.duration : undefined,
          requiresVideoElement: true,
        });
      } else {
        fail();
      }
    }, 8000);

    const captureCurrentFrame = async () => {
      if (settled) return;
      const posterUrl = useCors ? await captureFrameToUrl(video) : null;
      const hasVideoDimensions = Boolean(video.videoWidth && video.videoHeight);
      finish({
        posterUrl,
        width: video.videoWidth || undefined,
        height: video.videoHeight || undefined,
        duration: Number.isFinite(video.duration) ? video.duration : undefined,
        requiresVideoElement: !posterUrl && hasVideoDimensions,
      });
    };

    video.onloadedmetadata = () => {
      if (!useCors) {
        const hasVideoDimensions = Boolean(video.videoWidth && video.videoHeight);
        finish({
          posterUrl: null,
          width: video.videoWidth || undefined,
          height: video.videoHeight || undefined,
          duration: Number.isFinite(video.duration) ? video.duration : undefined,
          requiresVideoElement: hasVideoDimensions,
        });
        return;
      }

      const duration = video.duration;
      const targetTime = Number.isFinite(duration) && duration > 0
        ? Math.min(0.4, Math.max(0.05, duration * 0.1))
        : 0.1;

      if (Number.isFinite(duration) && duration <= 0.08) {
        if (video.readyState >= 2) {
          void captureCurrentFrame();
        }
        return;
      }

      seekStarted = true;
      try {
        video.currentTime = targetTime;
      } catch {
        seekStarted = false;
      }
    };

    video.onseeked = () => {
      void captureCurrentFrame();
    };

    video.onloadeddata = () => {
      if (!seekStarted && useCors) {
        void captureCurrentFrame();
      }
    };

    video.onerror = () => fail();

    video.src = videoUrl;
  });
}

export function extractVideoPreview(videoUrl: string): Promise<VideoPreviewData> {
  const cached = previewCache.get(videoUrl);
  if (cached) return Promise.resolve(cached);

  const pending = inflight.get(videoUrl);
  if (pending) return pending;

  const task = scheduleExtraction(async () => {
    try {
      const result = await probeVideo(videoUrl, true);
      storePreview(videoUrl, result);
      return result;
    } catch {
      try {
        const fallback = await probeVideo(videoUrl, false);
        storePreview(videoUrl, fallback);
        return fallback;
      } catch {
        const empty: VideoPreviewData = { posterUrl: null };
        storePreview(videoUrl, empty);
        return empty;
      }
    }
  }).finally(() => {
    inflight.delete(videoUrl);
  });

  inflight.set(videoUrl, task);
  return task;
}

export function clearVideoPreviewCacheForTests() {
  previewCache.clear();
  inflight.clear();
}
