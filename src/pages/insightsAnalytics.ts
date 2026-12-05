import type { InsightEdge, InsightNode } from '../data/types';

export const CLUSTER_PALETTE_SIZE = 10;

export interface InsightCluster {
  id: number;
  colorIndex: number;
  label: string;
  leadWord: string;
  words: string[];
  count: number;
  totalMessages: number;
}

export interface InsightsHighlights {
  strongestPair: { source: string; target: string; count: number; strength: number } | null;
  mainHub: { word: string; degree: number; count: number } | null;
  rankMap: Map<string, number>;
  degreeMap: Map<string, number>;
}

const numberFormatter = new Intl.NumberFormat('ru-RU');
const decimalFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
const pluralRules = new Intl.PluralRules('ru');

/** Maps raw API community IDs to ranked palette indices so the largest cluster always gets the brand accent at index 0. */
export function clusterColorIndex(community: number | undefined, orderMap: Map<number, number>): number {
  if (community === undefined) return 0;
  const mapped = orderMap.get(community);
  if (mapped !== undefined) return mapped % CLUSTER_PALETTE_SIZE;
  return Math.abs(community) % CLUSTER_PALETTE_SIZE;
}

/** Groups nodes by API community, ranks clusters by size then total messages, and labels each by top words. */
export function buildClusterSummary(nodes: InsightNode[]): {
  orderMap: Map<number, number>;
  clusters: InsightCluster[];
} {
  const buckets = new Map<number, InsightNode[]>();
  for (const node of nodes) {
    const id = node.community ?? 0;
    const list = buckets.get(id);
    if (list) list.push(node);
    else buckets.set(id, [node]);
  }

  const rawClusters = [...buckets.entries()].map(([id, items]) => {
    const sorted = [...items].sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'ru'));
    const totalMessages = sorted.reduce((sum, item) => sum + item.count, 0);
    const words = sorted.map(item => item.word);
    const leadWord = words[0] ?? '';
    const label = words.slice(0, 2).join(', ');
    return { id, label, leadWord, words, count: sorted.length, totalMessages };
  });

  rawClusters.sort((a, b) => b.count - a.count || b.totalMessages - a.totalMessages || a.id - b.id);

  const orderMap = new Map<number, number>();
  const clusters: InsightCluster[] = rawClusters.map((cluster, index) => {
    const colorIndex = index % CLUSTER_PALETTE_SIZE;
    orderMap.set(cluster.id, colorIndex);
    return { ...cluster, colorIndex };
  });

  return { orderMap, clusters };
}

/** Computes notable entry points (strongest pair, main hub), frequency ranks, and node degrees. */
export function computeInsightsHighlights(nodes: InsightNode[], edges: InsightEdge[]): InsightsHighlights {
  const byWord = new Map(nodes.map(node => [node.word, node]));
  const rankMap = new Map<string, number>();
  const ordered = [...nodes].sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'ru'));
  ordered.forEach((node, index) => rankMap.set(node.word, index + 1));

  const degreeMap = new Map<string, number>();
  for (const node of nodes) degreeMap.set(node.word, 0);

  let strongestPair: InsightsHighlights['strongestPair'] = null;
  for (const edge of edges) {
    if (!byWord.has(edge.source) || !byWord.has(edge.target)) continue;
    degreeMap.set(edge.source, (degreeMap.get(edge.source) ?? 0) + 1);
    if (edge.target !== edge.source) {
      degreeMap.set(edge.target, (degreeMap.get(edge.target) ?? 0) + 1);
      const strength = edge.strength ?? edge.score;
      if (
        !strongestPair
        || strength > strongestPair.strength
        || (strength === strongestPair.strength && edge.count > strongestPair.count)
      ) {
        strongestPair = { source: edge.source, target: edge.target, count: edge.count, strength };
      }
    }
  }

  let mainHub: InsightsHighlights['mainHub'] = null;
  for (const node of nodes) {
    const degree = degreeMap.get(node.word) ?? 0;
    if (degree === 0) continue;
    if (
      !mainHub
      || degree > mainHub.degree
      || (degree === mainHub.degree && node.count > mainHub.count)
    ) {
      mainHub = { word: node.word, degree, count: node.count };
    }
  }

  return { strongestPair, mainHub, rankMap, degreeMap };
}

export function formatCount(count: number): string {
  return numberFormatter.format(count);
}

export function formatMessages(count: number, shared = false): string {
  const form = pluralRules.select(count);
  const noun = form === 'one' ? 'сообщение' : form === 'few' ? 'сообщения' : 'сообщений';
  const adjective = shared ? (form === 'one' ? ' общее' : ' общих') : '';
  return numberFormatter.format(count) + adjective + ' ' + noun;
}

export function formatWordCount(count: number): string {
  const form = pluralRules.select(count);
  const noun = form === 'one' ? 'слово' : form === 'few' ? 'слова' : 'слов';
  return numberFormatter.format(count) + ' ' + noun;
}

export function formatConnectionCount(count: number): string {
  const form = pluralRules.select(count);
  const noun = form === 'one' ? 'связь' : form === 'few' ? 'связи' : 'связей';
  return numberFormatter.format(count) + ' ' + noun;
}

export function formatAuthorCount(count: number): string {
  const form = pluralRules.select(count);
  const noun = form === 'one' ? 'автор' : form === 'few' ? 'автора' : 'авторов';
  return numberFormatter.format(count) + ' ' + noun;
}

export function formatSharePercent(part: number, total: number, precise = false): string {
  if (total <= 0 || part <= 0) return '0%';
  const pct = (part / total) * 100;
  if (precise) {
    if (pct < 0.01) return '< 0,01%';
    if (pct < 1) return decimalFormatter.format(Math.round(pct * 100) / 100) + '%';
    if (pct < 10) return decimalFormatter.format(Math.round(pct * 10) / 10) + '%';
    return Math.round(pct) + '%';
  }
  if (pct < 0.5) return '< 1%';
  return Math.round(pct) + '%';
}
