import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Image02Icon, LinkSquareIcon, PlayIcon, Video01Icon } from '@hugeicons/core-free-icons';
import type { MediaItem } from '../data/types';
import { Skeleton } from './Skeleton';
import { SmoothImage, type SmoothImageProps } from './SmoothImage';
import { CONTROL_SPRING } from './siteMotion';
import {
  extractVideoPreview,
  formatVideoDuration,
  getCachedVideoPreview,
  getVideoSource,
  hasDistinctPosterUrl,
  type VideoPreviewData,
} from './videoPreview';
import './media-preview.css';

export type MediaMeasure = (id: string, width: number, height: number) => void;

export function GalleryImage({ src, fallbackSrc, width, height, alt, ...props }: SmoothImageProps & { fallbackSrc?: string }) {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const sources = [...new Set([src, fallbackSrc].filter((source): source is string => Boolean(source)))];
  const currentSrc = sources.find(source => !failedSources.includes(source));
  if (!currentSrc) {
    return <span className="media-preview__placeholder media-preview__unavailable"
      style={{ aspectRatio: `${width} / ${height}` }}
      role="img" aria-hidden={!alt} aria-label="Изображение недоступно">
      <HugeiconsIcon icon={Image02Icon} size={28} aria-hidden="true" />
    </span>;
  }
  return <SmoothImage {...props} src={currentSrc} width={width} height={height} alt={alt}
    onError={() => setFailedSources(current => current.includes(currentSrc) ? current : [...current, currentSrc])} />;
}

const videoPlayVariants = {
  rest: { scale: 1 },
  hover: { scale: 1.08 },
};

export function MediaPreview({
  item,
  onMeasure,
  decorative = false,
  eager = false,
  className = '',
}: {
  item: MediaItem;
  onMeasure?: MediaMeasure;
  decorative?: boolean;
  eager?: boolean;
  className?: string;
}) {
  const isVideo = item.kind === 'video';
  const videoSrc = isVideo ? getVideoSource(item) : '';
  const distinctPoster = isVideo
    ? item.thumbnailUrl ?? (hasDistinctPosterUrl(item) ? item.image : null)
    : null;

  const containerRef = useRef<HTMLDivElement>(null);
  const [posterFailed, setPosterFailed] = useState(false);
  const [shouldProbe, setShouldProbe] = useState(() => eager || Boolean(videoSrc && getCachedVideoPreview(videoSrc)));
  const [preview, setPreview] = useState<VideoPreviewData | undefined>(() =>
    videoSrc ? getCachedVideoPreview(videoSrc) : undefined,
  );

  useEffect(() => {
    setPosterFailed(false);
    if (!isVideo || !videoSrc) {
      setPreview(undefined);
      setShouldProbe(false);
      return;
    }
    const cached = getCachedVideoPreview(videoSrc);
    setPreview(cached);
    setShouldProbe(eager || Boolean(cached));
  }, [item.id, isVideo, videoSrc, eager]);

  const needsVideoProbe = isVideo && (!distinctPoster || posterFailed) && Boolean(videoSrc);

  useEffect(() => {
    if (!needsVideoProbe || shouldProbe) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShouldProbe(true);
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setShouldProbe(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [needsVideoProbe, shouldProbe]);

  useEffect(() => {
    if (!needsVideoProbe || !shouldProbe || !videoSrc) return;
    let active = true;
    extractVideoPreview(videoSrc).then(result => {
      if (!active) return;
      setPreview(result);
      if (result.width && result.height) {
        onMeasure?.(item.id, result.width, result.height);
      }
    });
    return () => {
      active = false;
    };
  }, [needsVideoProbe, shouldProbe, videoSrc, item.id, onMeasure]);

  const width = preview?.width ?? item.width ?? 1200;
  const height = preview?.height ?? item.height ?? 900;
  const altText = decorative ? '' : item.alt;

  if (!isVideo) {
    return (
      <div className={`media-preview ${className}`.trim()}>
        <GalleryImage
          src={item.thumbnailUrl ?? item.image}
          fallbackSrc={item.image}
          alt={altText}
          width={width}
          height={height}
          loading={eager ? 'eager' : 'lazy'}
          skeletonShape="inherit"
          onLoad={event => onMeasure?.(item.id, event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
        />
        {item.kind === 'link' && (
          <span className="media-badge media-badge--link" aria-hidden="true">
            <HugeiconsIcon icon={LinkSquareIcon} size={15} />
          </span>
        )}
      </div>
    );
  }

  const imageUrl = !posterFailed && distinctPoster ? distinctPoster : preview?.posterUrl ?? null;
  const durationLabel = formatVideoDuration(preview?.duration);
  const probing = needsVideoProbe && !preview;

  return (
    <div ref={containerRef} className={`media-preview media-preview--video ${className}`.trim()}>
      {imageUrl ? (
        <SmoothImage
          src={imageUrl}
          alt={altText}
          width={width}
          height={height}
          loading={eager ? 'eager' : 'lazy'}
          skeletonShape="inherit"
          onLoad={event => {
            const target = event.currentTarget;
            if (target.naturalWidth && target.naturalHeight) {
              onMeasure?.(item.id, target.naturalWidth, target.naturalHeight);
            }
          }}
          onError={() => {
            if (distinctPoster && !posterFailed) setPosterFailed(true);
          }}
        />
      ) : preview?.requiresVideoElement && videoSrc ? (
        <video
          className="media-preview__video"
          src={`${videoSrc}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          width={width}
          height={height}
          aria-hidden="true"
          onLoadedMetadata={event => {
            const target = event.currentTarget;
            if (target.videoWidth && target.videoHeight) {
              onMeasure?.(item.id, target.videoWidth, target.videoHeight);
            }
          }}
        />
      ) : (
        <div
          className="media-preview__placeholder"
          style={{ aspectRatio: `${width} / ${height}` }}
          aria-hidden="true"
        >
          {probing && <Skeleton fill shape="inherit" />}
        </div>
      )}
      <motion.span className="media-video-play" aria-hidden="true" variants={videoPlayVariants} transition={CONTROL_SPRING}>
        <HugeiconsIcon icon={PlayIcon} size={20} fill="currentColor" />
      </motion.span>
      <span className="media-badge media-badge--video" aria-hidden="true">
        <HugeiconsIcon icon={Video01Icon} size={14} />
        <span>{durationLabel || 'Видео'}</span>
      </span>
    </div>
  );
}
