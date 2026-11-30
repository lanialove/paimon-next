import { HugeiconsIcon } from '@hugeicons/react';
import { GameController01Icon } from '@hugeicons/core-free-icons';

const gameAvatars: Record<string, string> = {
  'Genshin Impact': '/assets/games/genshin.webp',
  'Honkai: Star Rail': '/assets/games/hsr.webp',
  'Wuthering Waves': '/assets/games/wuwa.webp',
};

export function GameMark({ name }: { name: string }) {
  const src = gameAvatars[name];
  if (name === 'Zenless Zone Zero') return <span className="calendar-menu-avatar calendar-zzz-mark" aria-hidden="true">ZZZ</span>;
  if (!src) return <HugeiconsIcon icon={GameController01Icon} size={15} className="calendar-menu-icon" aria-hidden="true" />;
  return <span className="calendar-menu-avatar" aria-hidden="true"><img src={src} alt="" /></span>;
}
