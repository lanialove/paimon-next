import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MediaItem } from '../data/types';
import { MediaPreview } from './MediaPreview';
import { VideoPlayer } from './VideoPlayer';
import { formatVideoDuration, getVideoSource, hasDistinctPosterUrl } from './videoPreview';

const apiVideoItem: MediaItem = {
  id: '355',
  kind: 'video',
  image: 'https://murrlestia.ru/media/files/355',
  thumbnailUrl: 'https://murrlestia.ru/media/files/355/thumbnail',
  alt: 'Материал: сандроне',
  tags: ['мем', 'сандроне'],
  publishedAt: '2026-11-30',
  sourceUrl: 'https://murrlestia.ru/media/files/355',
};

const customPosterVideoItem: MediaItem = {
  id: '999',
  kind: 'video',
  image: 'https://example.com/poster.webp',
  alt: 'Видео с отдельной обложкой',
  width: 1920,
  height: 1080,
  tags: ['концерт'],
  publishedAt: '2026-12-01',
  sourceUrl: 'https://example.com/clip.mp4',
};

describe('videoPreview helpers', () => {
  it('formats durations across seconds, minutes, and hours', () => {
    expect(formatVideoDuration(undefined)).toBe('');
    expect(formatVideoDuration(-1)).toBe('');
    expect(formatVideoDuration(0)).toBe('0:00');
    expect(formatVideoDuration(14.8)).toBe('0:14');
    expect(formatVideoDuration(65)).toBe('1:05');
    expect(formatVideoDuration(3661)).toBe('1:01:01');
  });

  it('recognizes when a video has no separate poster image', () => {
    expect(hasDistinctPosterUrl(apiVideoItem)).toBe(false);
    expect(getVideoSource(apiVideoItem)).toBe('https://murrlestia.ru/media/files/355');
    expect(hasDistinctPosterUrl(customPosterVideoItem)).toBe(true);
    expect(getVideoSource(customPosterVideoItem)).toBe('https://example.com/clip.mp4');
  });
});

describe('MediaPreview', () => {
  it('renders clear video play and badge affordances without broken img when API image equals video URL', () => {
    const html = renderToStaticMarkup(<MediaPreview item={apiVideoItem} />);
    expect(html).toContain('media-preview--video');
    expect(html).toContain('media-video-play');
    expect(html).toContain('media-badge--video');
    expect(html).toContain('Видео');
    expect(html).toContain('src="https://murrlestia.ru/media/files/355/thumbnail"');
    expect(html).not.toContain('src="https://murrlestia.ru/media/files/355"');
  });

  it('uses a thumbnail for gallery photos', () => {
    const html = renderToStaticMarkup(<MediaPreview item={{
      ...apiVideoItem,
      kind: 'photo',
      sourceUrl: undefined,
    }} />);
    expect(html).toContain('src="https://murrlestia.ru/media/files/355/thumbnail"');
    expect(html).not.toContain('src="https://murrlestia.ru/media/files/355"');
  });

  it('renders distinct poster image directly when provided', () => {
    const html = renderToStaticMarkup(<MediaPreview item={customPosterVideoItem} />);
    expect(html).toContain('src="https://example.com/poster.webp"');
    expect(html).toContain('media-video-play');
    expect(html).toContain('media-badge--video');
  });
});

describe('VideoPlayer', () => {
  it('renders accessible custom player controls without native browser controls attribute', () => {
    const html = renderToStaticMarkup(
      <VideoPlayer
        src="https://murrlestia.ru/media/files/355"
        poster="https://example.com/poster.webp"
        title="Материал: сандроне"
        width={720}
        height={1280}
      />,
    );
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Видеоплеер: Материал: сандроне"');
    expect(html).toContain('poster="https://example.com/poster.webp"');
    expect(html).toContain('aria-label="Перемотка видео"');
    expect(html).toContain('aria-label="Громкость"');
    expect(html).toContain('aria-label="Скорость воспроизведения"');
    expect(html).toContain('aria-label="Повтор видео"');
    expect(html).toContain('aria-label="Во весь экран"');
    expect(html).not.toMatch(/<video[^>]*\scontrols(?:=|\s|>)/);
  });
});
