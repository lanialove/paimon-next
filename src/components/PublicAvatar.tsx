import { useState, type ReactNode } from 'react';
import { SmoothImage, type SmoothImageProps } from './SmoothImage';

// Only applies to public portraits. Never put session avatars in this map.
const failures = new Map<string, number>();
const RETRY_AFTER = 60_000;

export function PublicAvatar({ src, fallback, ...props }: Omit<SmoothImageProps, 'onError'> & { fallback: ReactNode }) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src || (failures.get(src) ?? 0) > Date.now()) return fallback;

  return <SmoothImage {...props} src={src} onError={() => {
    failures.delete(src);
    failures.set(src, Date.now() + RETRY_AFTER);
    if (failures.size > 128) failures.delete(failures.keys().next().value!);
    setFailed(src);
  }} />;
}
