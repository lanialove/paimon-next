import type { CatalogMetadata } from '../data/types';

const elementAssets: Record<string, Record<string, string>> = {
  genshin: {
    anemo: 'anemo',
    cryo: 'cryo',
    dendro: 'dendro',
    electro: 'electro',
    geo: 'geo',
    hydro: 'hydro',
    pyro: 'pyro',
  },
  hsr: {
    anemo: 'wind',
    cryo: 'ice',
    electro: 'thunder',
    fire: 'fire',
    ice: 'ice',
    imaginary: 'imaginary',
    physical: 'physical',
    pyro: 'fire',
    quantum: 'quantum',
    thunder: 'thunder',
    wind: 'wind',
  },
  zzz: {
    anemo: 'wind',
    'auric-ether': 'auric-ether',
    cryo: 'ice',
    electric: 'electric',
    electro: 'electric',
    ether: 'ether',
    fire: 'fire',
    'fire-frost': 'fire-frost',
    'genesis-flare': 'genesis-flare',
    ice: 'ice',
    lumen: 'lumen',
    physical: 'physical',
    pyro: 'fire',
    quantum: 'ether',
    wind: 'wind',
  },
};

export function CharacterElementIcon({ game, element, className, decorative = false }: {
  game: string;
  element: CatalogMetadata;
  className?: string;
  decorative?: boolean;
}) {
  const gameKey = game === 'starrail' ? 'hsr' : game === 'zenless' ? 'zzz' : game;
  const asset = elementAssets[gameKey]?.[element.id];
  if (!asset) return null;

  return <img
    className={className ? 'character-element-icon ' + className : 'character-element-icon'}
    src={`/assets/elements/${gameKey}/${asset}.webp`}
    alt={decorative ? '' : element.name}
    title={decorative ? undefined : element.name}
    decoding="async"
  />;
}
