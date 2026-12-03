import type { CatalogMetadata } from '../data/types';

const elementAssets = {
  genshin: new Set(['anemo', 'cryo', 'dendro', 'electro', 'geo', 'hydro', 'pyro']),
  hsr: new Set(['fire', 'ice', 'imaginary', 'physical', 'quantum', 'thunder', 'wind']),
  zzz: new Set(['auric-ether', 'electric', 'ether', 'fire', 'fire-frost', 'genesis-flare', 'ice', 'lumen', 'physical', 'wind']),
};

export function CharacterElementIcon({ game, element, className, decorative = false }: {
  game: string;
  element: CatalogMetadata;
  className?: string;
  decorative?: boolean;
}) {
  const gameKey = game === 'starrail' ? 'hsr' : game === 'zenless' ? 'zzz' : game;
  if (!Object.hasOwn(elementAssets, gameKey) || !elementAssets[gameKey as keyof typeof elementAssets].has(element.id)) return null;

  return <img
    className={className ? 'character-element-icon ' + className : 'character-element-icon'}
    src={`/assets/elements/${gameKey}/${element.id}.webp`}
    alt={decorative ? '' : element.name}
    title={decorative ? undefined : element.name}
    decoding="async"
  />;
}
