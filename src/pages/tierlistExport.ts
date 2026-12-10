import type { TierList } from '../data/types';
import type { TierListRow } from './tierlistCatalog';

type ExportCharacter = { name: string; source: string };
type ExportRow = { tier: string; description: string; characters: ExportCharacter[] };

const TIER_COLORS: Record<string, string> = {
  S: '#955821', A: '#5d458a', B: '#19637f', C: '#246742', D: '#2a2e37',
};

export function safeTierListFilename(title: string) {
  const cleaned = Array.from(title).filter(character => character.charCodeAt(0) >= 32).join('');
  return cleaned.replace(/[<>:"/\\|?*]/g, '').trim() || 'tierlist';
}

function exportRows(rows: TierListRow[], descriptions: Record<string, string>): ExportRow[] {
  return rows.map(row => ({
    tier: row.tier,
    description: descriptions[row.tier] ?? '',
    characters: row.entries.flatMap(entry => entry.character
      ? [{ name: entry.character.name, source: new URL(entry.character.image, document.baseURI).href }]
      : []),
  }));
}

async function loadImage(source: string) {
  const imageUrl = new URL(source);
  const useDevProxy = import.meta.env.DEV && imageUrl.origin === 'https://murrlestia.ru'
    && imageUrl.pathname.startsWith('/static/tierlists/characters/');
  const response = await fetch(useDevProxy ? imageUrl.pathname + imageUrl.search : source, { headers: { Accept: 'image/*' } });
  if (!response.ok) throw new Error('Image unavailable');
  const url = URL.createObjectURL(await response.blob());
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.addEventListener('load', () => resolve(image), { once: true });
      image.addEventListener('error', () => reject(new Error('Image unavailable')), { once: true });
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function textLines(context: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 2) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (context.measureText(candidate).width <= maxWidth || !line) line = candidate;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const visible = lines.slice(0, maxLines);
  visible[maxLines - 1] = visible[maxLines - 1].replace(/[.,;:]?$/, '') + '…';
  return visible;
}

function roundedImage(context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, size: number) {
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  context.save();
  context.beginPath();
  context.roundRect(x, y, size, size, 12);
  context.clip();
  context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
    side, side, x, y, size, size);
  context.restore();
}

export async function exportTierListAsPng(tierlist: TierList, rows: TierListRow[]) {
  const data = exportRows(rows, tierlist.tierDescriptions ?? {});
  if (!data.length) throw new Error('No visible tiers');
  const sources = [...new Set(data.flatMap(row => row.characters.map(character => character.source)))];
  const loaded = await Promise.all(sources.map(async source => [source, await loadImage(source)] as const));
  const images = new Map(loaded);

  const margin = 32;
  const headerHeight = 164;
  const tierWidth = 88;
  const columns = 8;
  const cellWidth = 112;
  const cellHeight = 122;
  const width = margin * 2 + tierWidth + columns * cellWidth;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.scale(2, 2);
  context.font = '600 15px "Onest Variable", sans-serif';

  const layout = data.map(row => {
    const descriptionLines = row.description
      ? textLines(context, row.description, width - margin * 2 - tierWidth - 24, 4) : [];
    const descriptionHeight = descriptionLines.length * 21 + (descriptionLines.length ? 12 : 0);
    return {
      ...row,
      descriptionLines,
      descriptionHeight,
      height: Math.max(118, descriptionHeight + Math.ceil(row.characters.length / columns) * cellHeight + 20),
    };
  });
  const height = headerHeight + layout.reduce((sum, row) => sum + row.height + 10, 0) + margin;
  canvas.height = height * 2;
  context.scale(2, 2);
  context.fillStyle = '#070709';
  context.fillRect(0, 0, width, height);

  context.fillStyle = '#fb983f';
  context.font = '700 13px "Onest Variable", sans-serif';
  context.fillText(tierlist.games.join(', ').toLocaleUpperCase('ru'), margin, 36);
  context.fillStyle = '#f7f7f9';
  context.font = '34px "Onest Variable", sans-serif';
  textLines(context, tierlist.title, width - margin * 2, 2)
    .forEach((line, index) => context.fillText(line, margin, 76 + index * 34));
  context.fillStyle = '#9a9da5';
  context.font = '15px "Onest Variable", sans-serif';
  context.fillText(`Автор: ${tierlist.owner.name}`, margin, 146);

  let rowY = headerHeight;
  for (const row of layout) {
    context.fillStyle = '#090a0b';
    context.fillRect(margin, rowY, width - margin * 2, row.height);
    context.fillStyle = TIER_COLORS[row.tier] ?? TIER_COLORS.D;
    context.fillRect(margin, rowY, tierWidth, row.height);
    context.strokeStyle = 'rgba(255, 255, 255, .04)';
    context.strokeRect(margin + 0.5, rowY + 0.5, width - margin * 2 - 1, row.height - 1);
    context.fillStyle = '#f7f7f9';
    context.font = '30px "Onest Variable", sans-serif';
    context.textAlign = 'center';
    context.fillText(row.tier, margin + tierWidth / 2, rowY + 48);
    context.textAlign = 'left';
    context.font = '600 15px "Onest Variable", sans-serif';
    row.descriptionLines.forEach((line, index) => {
      context.fillText(line, margin + tierWidth + 12, rowY + 23 + index * 21);
    });

    row.characters.forEach((character, index) => {
      const column = index % columns;
      const line = Math.floor(index / columns);
      const x = margin + tierWidth + column * cellWidth + 12;
      const y = rowY + row.descriptionHeight + 10 + line * cellHeight;
      const image = images.get(character.source);
      if (image) roundedImage(context, image, x, y, 86);
      context.fillStyle = '#f7f7f9';
      context.font = '12px "Onest Variable", sans-serif';
      textLines(context, character.name, 92, 2).forEach((nameLine, lineIndex) => {
        context.fillText(nameLine, x - 2, y + 102 + lineIndex * 14);
      });
    });
    rowY += row.height + 10;
  }

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG unavailable');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeTierListFilename(tierlist.title) + '.png';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
