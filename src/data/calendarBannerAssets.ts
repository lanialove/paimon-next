import type { CalendarBannerItem } from './types';

const starRailResources = 'https://cdn.jsdelivr.net/gh/Mar-7th/StarRailRes@master';
const zenlessAssets = 'https://static.nanoka.cc/assets/zzz';
const zenlessCatalog = (import.meta.env.VITE_API_BASE_URL ?? 'https://murrlestia.ru/api/v1').replace(/\/$/, '') + '/calendar/zenless-catalog';

// Stable 5★ signature IDs from hsr-databank/references/mapping-char2lc.md.
// An unknown cone stays in its own banner until its association is known.
const signatureCones: Record<string, number> = {
  1003: 23000, 1004: 23004, 1005: 23006, 1006: 23007, 1014: 23045, 1015: 23046,
  1101: 23003, 1102: 23001, 1104: 23005, 1107: 23002, 1112: 23016,
  1203: 23008, 1204: 23010, 1205: 23009, 1208: 23011, 1209: 23012,
  1211: 23013, 1212: 23014, 1213: 23015, 1217: 23017, 1218: 23029,
  1220: 23031, 1221: 23030, 1222: 23032, 1225: 23035,
  1302: 23018, 1303: 23019, 1304: 23023, 1305: 23020, 1306: 23021,
  1307: 23022, 1308: 23024, 1309: 23026, 1310: 23025, 1313: 23034,
  1314: 23028, 1315: 23027, 1317: 23033, 1321: 23050,
  1401: 23037, 1402: 23036, 1403: 23038, 1404: 23039, 1405: 23041,
  1406: 23043, 1407: 23040, 1408: 23044, 1409: 23042, 1410: 23047,
  1412: 23048, 1413: 23049, 1414: 23051, 1415: 23052,
  1501: 23053, 1502: 23054, 1503: 23055, 1504: 23056, 1505: 23058,
  1506: 23057, 1507: 23059, 1508: 23061, 1509: 23062, 1510: 23060,
  1511: 23065, 1512: 23063, 1513: 23064,
};

const localStarRailSplashes = new Set(['1204', '1213', '1308', '1511']);
const localZenlessSplashes = new Set(['1401', '1601', '1651', '1661']);

export function starRailBannerAssets(item: CalendarBannerItem): CalendarBannerItem {
  if (!/^\d+$/.test(item.id)) return item;
  if (item.kind === 'light_cone') {
    const icon = `${starRailResources}/icon/light_cone/${item.id}.png`;
    return { ...item, image: item.image ?? icon, imageFallback: item.image ? icon : undefined };
  }
  if (item.kind !== 'character') return item;
  const remote = `${starRailResources}/image/character_portrait/${item.id}.png`;
  const signature = signatureCones[item.id];
  return {
    ...item,
    signatureId: signature ? String(signature) : undefined,
    illustration: localStarRailSplashes.has(item.id) ? `/assets/calendar/characters/hsr-${item.id}.webp` : remote,
    illustrationFallback: localStarRailSplashes.has(item.id) ? remote : undefined,
  };
}

type ZenlessAvatar = { Name?: unknown; Image?: unknown; WeaponId?: unknown };
type ZenlessWeapon = { ImagePath?: unknown };

async function loadIndex<T>(name: string): Promise<Record<string, T>> {
  try {
    const response = await fetch(`${zenlessCatalog}/${name}`, { signal: AbortSignal.timeout(4500) });
    const data: unknown = response.ok ? await response.json() : null;
    if (data && typeof data === 'object' && !Array.isArray(data)) return data as Record<string, T>;
  } catch { /* The public calendar feed remains usable without the catalog. */ }
  return {};
}

export async function loadZenlessBannerAssets(items: CalendarBannerItem[]) {
  const [avatars, weapons, languages] = await Promise.all([
    items.some(item => item.kind === 'character') ? loadIndex<ZenlessAvatar>('avatars') : undefined,
    items.some(item => item.kind === 'w_engine') ? loadIndex<ZenlessWeapon>('weapons') : undefined,
    items.some(item => item.kind === 'character' && item.name === 'Агент') ? loadIndex<Record<string, unknown>>('locs') : undefined,
  ]);
  const russian = languages?.ru;
  return {
    retry: items.some(item => item.kind === 'character' && /^\d+$/.test(item.id) && !avatars?.[item.id]) || (!!languages && !russian),
    enrich(item: CalendarBannerItem): CalendarBannerItem {
      if (!/^\d+$/.test(item.id)) return item;
      if (item.kind === 'w_engine') {
        const path = weapons?.[item.id]?.ImagePath;
        const file = typeof path === 'string' ? /^\/ui\/zzz\/(Weapon_\w+)\.png$/.exec(path)?.[1] : undefined;
        if (!file) return item;
        const icon = `${zenlessAssets}/${file}.webp`;
        return { ...item, image: icon, imageFallback: item.image };
      }
      if (item.kind !== 'character') return item;
      const avatar = avatars?.[item.id];
      const path = avatar?.Image;
      const role = typeof path === 'string' ? /^\/ui\/zzz\/(IconRole\w+)\.png$/.exec(path)?.[1] : undefined;
      const remote = `${zenlessAssets}/${role ?? `IconRole${item.id}`}.webp`;
      const name = typeof avatar?.Name === 'string' ? russian?.[avatar.Name] : undefined;
      return {
        ...item,
        name: item.name === 'Агент' && typeof name === 'string' && name.trim() ? name : item.name,
        signatureId: typeof avatar?.WeaponId === 'number' && avatar.WeaponId > 0 ? String(avatar.WeaponId) : undefined,
        illustration: localZenlessSplashes.has(item.id) ? `/assets/calendar/characters/zzz-${item.id}.webp` : remote,
        illustrationFallback: localZenlessSplashes.has(item.id) ? remote : role ? `https://enka.network${path}` : undefined,
      };
    },
  };
}
