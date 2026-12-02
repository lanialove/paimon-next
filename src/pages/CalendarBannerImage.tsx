import { useState } from 'react';
import { SmoothImage, type SmoothImageProps } from '../components/SmoothImage';

export function CalendarBannerImage({ sources, ...props }: Omit<SmoothImageProps, 'src' | 'onError'> & {
  sources: Array<string | undefined>;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = sources.find((value): value is string => !!value && !failed.includes(value));
  if (!src) return null;
  return <SmoothImage key={src} {...props} src={src} referrerPolicy="no-referrer"
    onError={() => setFailed(previous => [...previous, src])} />;
}
