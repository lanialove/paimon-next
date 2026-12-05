import { HugeiconsIcon } from '@hugeicons/react';
import { GameController01Icon } from '@hugeicons/core-free-icons';

const gameAvatars: Record<string, string> = {
  'Genshin Impact': '/assets/games/genshin.webp',
  'Honkai Impact 3rd': '/assets/games/hi3.webp',
  'Honkai: Star Rail': '/assets/games/hsr.webp',
  'Zenless Zone Zero': '/assets/games/zzz.webp',
  'Wuthering Waves': '/assets/games/wuwa.webp',
  'Petit Planet': '/assets/games/petitplanet.webp',
};

export function GameMark({ name }: { name: string }) {
  const src = gameAvatars[name];
  if (!src) return <HugeiconsIcon icon={GameController01Icon} size={15} className="calendar-menu-icon" aria-hidden="true" />;
  return <span className="calendar-menu-avatar" aria-hidden="true"><img src={src} alt="" /></span>;
}
