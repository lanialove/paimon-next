import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  FullScreenIcon,
  Loading03Icon,
  MinimizeScreenIcon,
  PauseIcon,
  PictureInPictureExitIcon,
  PictureInPictureOnIcon,
  PlayIcon,
  RepeatIcon,
  ReplayIcon,
  VolumeHighIcon,
  VolumeLowIcon,
  VolumeMute01Icon,
} from '@hugeicons/core-free-icons';
import { extractVideoPreview, formatVideoDuration, getCachedVideoPreview } from './videoPreview';
import './video-player.css';

const VOLUME_STORAGE_KEY = 'paimon:player-volume';
const MUTED_STORAGE_KEY = 'paimon:player-muted';
const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

function readStoredVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw === null) return 0.85;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0.85;
  } catch {
    return 0.85;
  }
}

function readStoredMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export interface VideoPlayerProps {
  src: string;
  poster?: string;
  title: string;
  width?: number;
  height?: number;
  variant?: 'card' | 'viewer';
  autoFocus?: boolean;
  onMeasure?: (width: number, height: number) => void;
}

export function VideoPlayer({
  src,
  poster,
  title,
  width,
  height,
  variant = 'card',
  autoFocus = false,
  onMeasure,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const speedWrapRef = useRef<HTMLDivElement>(null);
  const speedButtonRef = useRef<HTMLButtonElement>(null);
  const speedMenuRef = useRef<HTMLDivElement>(null);
  const speedFocusPending = useRef(false);
  const hideTimerRef = useRef<number | undefined>(undefined);
  const speedMenuId = useId();

  const [resolvedPoster, setResolvedPoster] = useState<string | undefined>(() =>
    poster || getCachedVideoPreview(src)?.posterUrl || undefined,
  );
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [duration, setDuration] = useState(() => getCachedVideoPreview(src)?.duration ?? 0);
  const [currentTime, setCurrentTime] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [seekingTime, setSeekingTime] = useState<number | null>(null);
  const [hoverSeek, setHoverSeek] = useState<{ ratio: number; time: number } | null>(null);
  const [volume, setVolume] = useState(readStoredVolume);
  const [muted, setMuted] = useState(readStoredMuted);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [loop, setLoop] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPip, setIsPip] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const pipSupported = typeof document !== 'undefined'
    && 'pictureInPictureEnabled' in document
    && Boolean(document.pictureInPictureEnabled);

  useEffect(() => {
    if (!speedMenuOpen || !speedFocusPending.current) return;
    speedFocusPending.current = false;
    requestAnimationFrame(() => {
      const items = Array.from(speedMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
      const active = items.find(item => item.getAttribute('aria-checked') === 'true') ?? items[0];
      active?.focus({ preventScroll: true });
    });
  }, [speedMenuOpen]);

  useEffect(() => {
    setPlaying(false);
    setEnded(false);
    setBuffering(false);
    setHasError(false);
    setCurrentTime(0);
    setBufferedEnd(0);
    setSeekingTime(null);
    setSpeedMenuOpen(false);
    setHasInteracted(false);
    setControlsVisible(true);

    const cached = getCachedVideoPreview(src);
    setResolvedPoster(poster || cached?.posterUrl || undefined);
    setDuration(cached?.duration ?? 0);

    if (!poster && !cached?.posterUrl) {
      let active = true;
      extractVideoPreview(src).then(preview => {
        if (!active) return;
        if (preview.posterUrl) setResolvedPoster(preview.posterUrl);
        if (preview.duration && Number.isFinite(preview.duration)) {
          setDuration(current => current || preview.duration!);
        }
        if (preview.width && preview.height) {
          onMeasure?.(preview.width, preview.height);
        }
      });
      return () => {
        active = false;
      };
    }
  }, [src, poster, onMeasure]);

  useEffect(() => {
    if (autoFocus) containerRef.current?.focus({ preventScroll: true });
  }, [autoFocus, src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = muted;
  }, [volume, muted]);

  useEffect(() => {
    const video = videoRef.current;
    if (video) video.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const video = videoRef.current;
    if (video) video.loop = loop;
  }, [loop]);

  const scheduleHide = useCallback(() => {
    window.clearTimeout(hideTimerRef.current);
    if (!playing || speedMenuOpen) {
      setControlsVisible(true);
      return;
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 2600);
  }, [playing, speedMenuOpen]);

  useEffect(() => {
    if (!playing || speedMenuOpen) {
      window.clearTimeout(hideTimerRef.current);
      setControlsVisible(true);
    } else {
      scheduleHide();
    }
    return () => window.clearTimeout(hideTimerRef.current);
  }, [playing, speedMenuOpen, scheduleHide]);

  // Smooth 60fps progress updates while playing
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const sync = () => {
      const video = videoRef.current;
      if (video && seekingTime === null) {
        setCurrentTime(video.currentTime);
      }
      frame = window.requestAnimationFrame(sync);
    };
    frame = window.requestAnimationFrame(sync);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, seekingTime]);

  useEffect(() => {
    const onFullscreenChange = () => {
      const fsEl = document.fullscreenElement
        ?? (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement;
      setIsFullscreen(Boolean(fsEl && containerRef.current && (fsEl === containerRef.current || containerRef.current.contains(fsEl))));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    const video = videoRef.current;
    const onEnterPip = () => setIsPip(true);
    const onLeavePip = () => setIsPip(false);
    video?.addEventListener('enterpictureinpicture', onEnterPip);
    video?.addEventListener('leavepictureinpicture', onLeavePip);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
      video?.removeEventListener('enterpictureinpicture', onEnterPip);
      video?.removeEventListener('leavepictureinpicture', onLeavePip);
    };
  }, []);

  useEffect(() => {
    if (!speedMenuOpen) return;
    const handlePointerDown = (event: globalThis.PointerEvent) => {
      if (!speedWrapRef.current?.contains(event.target as Node)) {
        setSpeedMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [speedMenuOpen]);

  useEffect(() => {
    return () => {
      window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    scheduleHide();
  }, [scheduleHide]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || hasError) return;
    setHasInteracted(true);
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => { /* Browser playback rejection is surfaced by media events. */ });
      }
    } else {
      video.pause();
    }
    revealControls();
  }, [hasError, revealControls]);

  const toggleMute = useCallback(() => {
    setMuted(prev => {
      const next = !prev;
      try { localStorage.setItem(MUTED_STORAGE_KEY, next ? '1' : '0'); } catch { /* ignore */ }
      if (!next && volume === 0) {
        setVolume(0.6);
        try { localStorage.setItem(VOLUME_STORAGE_KEY, '0.6'); } catch { /* ignore */ }
      }
      return next;
    });
    revealControls();
  }, [volume, revealControls]);

  const updateVolume = useCallback((nextVolume: number) => {
    const clamped = Math.min(1, Math.max(0, nextVolume));
    setVolume(clamped);
    const shouldMute = clamped === 0;
    setMuted(shouldMute);
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
      localStorage.setItem(MUTED_STORAGE_KEY, shouldMute ? '1' : '0');
    } catch { /* ignore */ }
    revealControls();
  }, [revealControls]);

  const seekBy = useCallback((deltaSeconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    const maxTime = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : duration;
    const next = Math.min(maxTime || 0, Math.max(0, video.currentTime + deltaSeconds));
    video.currentTime = next;
    setCurrentTime(next);
    setEnded(false);
    revealControls();
  }, [duration, revealControls]);

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current;
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!container) return;

    const fsEl = document.fullscreenElement
      ?? (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement;

    try {
      if (fsEl) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else (document as Document & { webkitExitFullscreen?: () => void }).webkitExitFullscreen?.();
      } else if (container.requestFullscreen) {
        await container.requestFullscreen();
      } else if ((container as HTMLDivElement & { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen) {
        (container as HTMLDivElement & { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen?.();
      } else if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    } catch { /* Fullscreen rejected by browser policy */ }
    revealControls();
  }, [revealControls]);

  const togglePip = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !pipSupported) return;
    try {
      if (document.pictureInPictureElement === video) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch { /* PiP rejected */ }
    revealControls();
  }, [pipSupported, revealControls]);

  function handleSurfacePointerUp(event: PointerEvent<HTMLVideoElement>) {
    if (event.button !== 0) return;
    if (event.pointerType === 'mouse') {
      togglePlay();
      return;
    }
    // Touch: first tap reveals controls; tapping while controls are visible toggles playback when paused
    if (!controlsVisible && playing) {
      revealControls();
    } else {
      togglePlay();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement;

    if (event.key === 'Escape' && speedMenuOpen) {
      event.preventDefault();
      event.stopPropagation();
      setSpeedMenuOpen(false);
      speedButtonRef.current?.focus({ preventScroll: true });
      return;
    }

    if (event.key === 'k' || event.key === 'K') {
      event.preventDefault();
      togglePlay();
      return;
    }

    if (event.key === ' ' && (target === containerRef.current || target.classList.contains('vp-seek'))) {
      event.preventDefault();
      togglePlay();
      return;
    }

    if (event.key === 'm' || event.key === 'M') {
      event.preventDefault();
      toggleMute();
      return;
    }

    if (event.key === 'f' || event.key === 'F') {
      event.preventDefault();
      void toggleFullscreen();
      return;
    }

    if (event.key === 'ArrowLeft' || event.key === 'j' || event.key === 'J') {
      if (target.classList.contains('vp-volume')) return;
      event.preventDefault();
      event.stopPropagation();
      seekBy(-5);
      return;
    }

    if (event.key === 'ArrowRight' || event.key === 'l' || event.key === 'L') {
      if (target.classList.contains('vp-volume')) return;
      event.preventDefault();
      event.stopPropagation();
      seekBy(5);
      return;
    }

    if (event.key === 'ArrowUp' && !target.closest('[role="menu"]')) {
      event.preventDefault();
      updateVolume((muted ? 0 : volume) + 0.1);
      return;
    }

    if (event.key === 'ArrowDown' && !target.closest('[role="menu"]')) {
      event.preventDefault();
      updateVolume((muted ? 0 : volume) - 0.1);
    }
  }

  function updateBuffered() {
    const video = videoRef.current;
    if (!video || !video.buffered.length) return;
    try {
      const end = video.buffered.end(video.buffered.length - 1);
      setBufferedEnd(end);
    } catch { /* ignore */ }
  }

  const displayTime = seekingTime ?? currentTime;
  const maxDuration = duration > 0 ? duration : 0;
  const progressPercent = maxDuration > 0 ? Math.min(100, Math.max(0, (displayTime / maxDuration) * 100)) : 0;
  const bufferedPercent = maxDuration > 0 ? Math.min(100, Math.max(0, (bufferedEnd / maxDuration) * 100)) : 0;
  const effectiveVolume = muted ? 0 : volume;
  const volumeIcon = effectiveVolume === 0 ? VolumeMute01Icon : effectiveVolume < 0.5 ? VolumeLowIcon : VolumeHighIcon;
  const showCenterPlay = !hasError && !buffering && (!playing || !hasInteracted || ended);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="region"
      aria-label={`Видеоплеер: ${title}`}
      className={`video-player video-player--${variant}${playing ? ' is-playing' : ''}${controlsVisible ? ' has-controls' : ''}${isFullscreen ? ' is-fullscreen' : ''}`}
      onKeyDown={handleKeyDown}
      onPointerMove={() => {
        if (playing) revealControls();
      }}
      onPointerLeave={() => {
        if (playing && !speedMenuOpen) {
          window.clearTimeout(hideTimerRef.current);
          hideTimerRef.current = window.setTimeout(() => setControlsVisible(false), 900);
        }
      }}
      onFocusCapture={() => {
        setControlsVisible(true);
      }}
    >
      <video
        ref={videoRef}
        className="vp-video"
        src={src}
        poster={resolvedPoster}
        width={width}
        height={height}
        playsInline
        preload="metadata"
        onClick={event => event.stopPropagation()}
        onPointerUp={handleSurfacePointerUp}
        onDoubleClick={event => {
          event.stopPropagation();
          void toggleFullscreen();
        }}
        onLoadedMetadata={event => {
          const v = event.currentTarget;
          setHasError(false);
          if (Number.isFinite(v.duration) && v.duration > 0) setDuration(v.duration);
          if (v.videoWidth && v.videoHeight) onMeasure?.(v.videoWidth, v.videoHeight);
          updateBuffered();
        }}
        onTimeUpdate={event => {
          if (seekingTime === null) setCurrentTime(event.currentTarget.currentTime);
        }}
        onProgress={updateBuffered}
        onPlay={() => {
          setPlaying(true);
          setEnded(false);
          setHasInteracted(true);
          scheduleHide();
        }}
        onPause={() => {
          setPlaying(false);
          setBuffering(false);
          setControlsVisible(true);
        }}
        onEnded={() => {
          setPlaying(false);
          setEnded(true);
          setBuffering(false);
          setControlsVisible(true);
        }}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => {
          setBuffering(false);
          setPlaying(true);
        }}
        onCanPlay={() => setBuffering(false)}
        onError={() => {
          setHasError(true);
          setPlaying(false);
          setBuffering(false);
          setControlsVisible(true);
        }}
      />

      {buffering && !hasError && (
        <div className="vp-status-overlay" aria-live="polite">
          <span className="vp-spinner" aria-label="Загрузка видео">
            <HugeiconsIcon icon={Loading03Icon} size={28} />
          </span>
        </div>
      )}

      {hasError && (
        <div className="vp-error-overlay" role="alert">
          <p>Не удалось воспроизвести видео</p>
          <div className="vp-error-actions">
            <button
              type="button"
              className="vp-error-btn"
              onClick={() => {
                setHasError(false);
                videoRef.current?.load();
              }}
            >
              Повторить
            </button>
            <a className="vp-error-link" href={src} download>
              Скачать файл
            </a>
          </div>
        </div>
      )}

      {showCenterPlay && (
        <button
          type="button"
          className="vp-center-play"
          onClick={togglePlay}
          aria-label={ended ? 'Повторить видео' : 'Воспроизвести видео'}
        >
          <HugeiconsIcon
            icon={ended ? ReplayIcon : PlayIcon}
            size={28}
            fill={ended ? 'none' : 'currentColor'}
          />
        </button>
      )}

      <div className="vp-controls" onClick={event => event.stopPropagation()}>
        <div
          className="vp-seek-wrap"
          onPointerMove={event => {
            if (!maxDuration) return;
            const rect = event.currentTarget.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width)));
            setHoverSeek({ ratio, time: ratio * maxDuration });
          }}
          onPointerLeave={() => setHoverSeek(null)}
        >
          {hoverSeek && maxDuration > 0 && (
            <span
              className="vp-seek-tooltip"
              style={{ left: `${hoverSeek.ratio * 100}%` }}
              aria-hidden="true"
            >
              {formatVideoDuration(hoverSeek.time)}
            </span>
          )}
          <input
            type="range"
            className="vp-seek"
            min={0}
            max={maxDuration || 100}
            step="any"
            value={maxDuration ? displayTime : 0}
            disabled={!maxDuration}
            aria-label="Перемотка видео"
            aria-valuetext={`${formatVideoDuration(displayTime) || '0:00'} из ${formatVideoDuration(maxDuration) || '0:00'}`}
            style={{
              '--attr-min': 0,
              '--attr-max': maxDuration || 100,
              '--control-value': maxDuration ? displayTime : 0,
              '--vp-progress': `${progressPercent}%`,
              '--vp-buffered': `${bufferedPercent}%`,
            } as CSSProperties}
            onInput={event => {
              const next = Number(event.currentTarget.value);
              setSeekingTime(next);
              if (videoRef.current) videoRef.current.currentTime = next;
              setCurrentTime(next);
              setEnded(false);
              revealControls();
            }}
            onChange={() => {
              setSeekingTime(null);
            }}
          />
        </div>

        <div className="vp-bar">
          <div className="vp-group vp-group--left">
            <button
              type="button"
              className="vp-btn vp-btn--play"
              onClick={togglePlay}
              aria-label={ended ? 'Повторить' : playing ? 'Пауза' : 'Воспроизвести'}
              title={ended ? 'Повторить' : playing ? 'Пауза (K)' : 'Воспроизвести (K)'}
            >
              <HugeiconsIcon
                icon={ended ? ReplayIcon : playing ? PauseIcon : PlayIcon}
                size={19}
                fill={ended ? 'none' : 'currentColor'}
              />
            </button>

            <div className="vp-volume-wrap">
              <button
                type="button"
                className="vp-btn"
                onClick={toggleMute}
                aria-label={effectiveVolume === 0 ? 'Включить звук' : 'Выключить звук'}
                aria-pressed={effectiveVolume === 0}
                title={effectiveVolume === 0 ? 'Включить звук (M)' : 'Выключить звук (M)'}
              >
                <HugeiconsIcon icon={volumeIcon} size={19} />
              </button>
              <input
                type="range"
                className="vp-volume"
                min={0}
                max={1}
                step={0.02}
                value={effectiveVolume}
                aria-label="Громкость"
                aria-valuetext={`${Math.round(effectiveVolume * 100)}%`}
                style={{
                  '--attr-min': 0,
                  '--attr-max': 1,
                  '--control-value': effectiveVolume,
                  '--vp-volume-fill': `${effectiveVolume * 100}%`,
                } as CSSProperties}
                onInput={event => updateVolume(Number(event.currentTarget.value))}
                onChange={event => updateVolume(Number(event.currentTarget.value))}
              />
            </div>

            <span className="vp-time" aria-live="off">
              <span>{formatVideoDuration(displayTime) || '0:00'}</span>
              <span className="vp-time-sep" aria-hidden="true">/</span>
              <span className="vp-time-total">{formatVideoDuration(maxDuration) || '0:00'}</span>
            </span>
          </div>

          <div className="vp-group vp-group--right">
            <div className="vp-speed-wrap" ref={speedWrapRef}>
              <button
                ref={speedButtonRef}
                type="button"
                className={`vp-btn vp-btn--speed${playbackRate !== 1 ? ' is-active' : ''}`}
                aria-label="Скорость воспроизведения"
                aria-haspopup="menu"
                aria-expanded={speedMenuOpen}
                aria-controls={speedMenuId}
                onKeyDown={event => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    event.stopPropagation();
                    if (!speedMenuOpen) {
                      speedFocusPending.current = true;
                      setSpeedMenuOpen(true);
                    } else {
                      const items = Array.from(speedMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
                      const targetItem = items.find(item => item.getAttribute('aria-checked') === 'true') ?? items[0];
                      targetItem?.focus({ preventScroll: true });
                    }
                    revealControls();
                  } else if (event.key === 'Enter' || event.key === ' ') {
                    if (!speedMenuOpen) speedFocusPending.current = true;
                  }
                }}
                onClick={() => {
                  setSpeedMenuOpen(open => !open);
                  revealControls();
                }}
              >
                {playbackRate}×
              </button>
              {speedMenuOpen && (
                <div
                  ref={speedMenuRef}
                  id={speedMenuId}
                  className="vp-speed-menu surface-panel"
                  role="menu"
                  aria-label="Скорость"
                  onKeyDown={event => {
                    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
                    if (!items.length) return;
                    if (event.key === 'Tab') {
                      setSpeedMenuOpen(false);
                      return;
                    }
                    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
                    event.preventDefault();
                    event.stopPropagation();
                    const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
                    const nextIndex = event.key === 'Home' ? 0
                      : event.key === 'End' ? items.length - 1
                      : currentIndex < 0 ? 0
                      : (currentIndex + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
                    items[nextIndex]?.focus({ preventScroll: true });
                  }}
                >
                  {SPEED_OPTIONS.map(rate => (
                    <button
                      key={rate}
                      type="button"
                      role="menuitemradio"
                      aria-checked={playbackRate === rate}
                      className={playbackRate === rate ? 'is-selected' : ''}
                      onClick={() => {
                        setPlaybackRate(rate);
                        setSpeedMenuOpen(false);
                        speedButtonRef.current?.focus({ preventScroll: true });
                        revealControls();
                      }}
                    >
                      {rate}×
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className={`vp-btn vp-btn--loop${loop ? ' is-active' : ''}`}
              aria-label="Повтор видео"
              aria-pressed={loop}
              title="Повтор видео"
              onClick={() => {
                setLoop(current => !current);
                revealControls();
              }}
            >
              <HugeiconsIcon icon={RepeatIcon} size={18} />
            </button>

            {pipSupported && (
              <button
                type="button"
                className={`vp-btn vp-btn--pip${isPip ? ' is-active' : ''}`}
                aria-label={isPip ? 'Выйти из режима картинка в картинке' : 'Картинка в картинке'}
                aria-pressed={isPip}
                title="Картинка в картинке"
                onClick={() => void togglePip()}
              >
                <HugeiconsIcon icon={isPip ? PictureInPictureExitIcon : PictureInPictureOnIcon} size={18} />
              </button>
            )}

            <button
              type="button"
              className="vp-btn"
              aria-label={isFullscreen ? 'Выйти из полноэкранного режима' : 'Во весь экран'}
              title={isFullscreen ? 'Выйти из полноэкранного режима (F)' : 'Во весь экран (F)'}
              onClick={() => void toggleFullscreen()}
            >
              <HugeiconsIcon icon={isFullscreen ? MinimizeScreenIcon : FullScreenIcon} size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
