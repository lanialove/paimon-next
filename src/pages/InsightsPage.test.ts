import { describe, expect, it, vi } from 'vitest';
import type { InsightEdge, InsightNode, InsightsResponse } from '../data/types';
import { defaultInsightWord, insightNeighbours } from './InsightsPage';
import {
  buildClusterSummary,
  clusterColorIndex,
  computeInsightsHighlights,
  formatConnectionCount,
  formatMessages,
  formatSharePercent,
  formatWordCount,
} from './insightsAnalytics';
import { loadInsights } from './loadInsights';

const node = (
  word: string,
  count: number,
  related: InsightNode['related'] = [],
  community?: number,
): InsightNode => ({ word, count, x: 0, y: 0, related, community });
const relation = (word: string, count: number, score: number) => ({ word, count, score });
const edge = (source: string, target: string, count: number, score: number, strength?: number): InsightEdge => ({
  source,
  target,
  count,
  score,
  strength,
});

describe('карта чата', () => {
  it('prefers геншин, otherwise the most frequent connected word and then any word', () => {
    const nodes = [node('one', 100), node('two', 20, [relation('one', 2, .2)]), node('геншин', 1)];
    expect(defaultInsightWord(nodes)?.word).toBe('геншин');
    expect(defaultInsightWord(nodes.slice(0, 2))?.word).toBe('two');
    expect(defaultInsightWord(nodes.slice(0, 1))?.word).toBe('one');
    expect(defaultInsightWord([])).toBeUndefined();
  });
  it('orders neighbours by score and limits them to words on the map', () => {
    const nodes = ['а','б','в','г','д','е','ж'].map((word, i) => node(word, i));
    const center = node('x', 1, [...nodes.map((n, i) => relation(n.word, i, i / 10)), relation('нет на карте', 99, 2)]);
    expect(insightNeighbours(center, nodes).map(n => n.word)).toEqual(['ж','е','д','г','в','б']);
  });
  it('ranks largest cluster first with color index 0 and summarizes top words', () => {
    const nodes = [
      node('утро', 500, [], 2),
      node('сюжет', 300, [], 5),
      node('хср', 400, [], 5),
      node('геншин', 450, [], 5),
    ];
    const { orderMap, clusters } = buildClusterSummary(nodes);
    expect(clusters.map(c => c.id)).toEqual([5, 2]);
    expect(clusterColorIndex(5, orderMap)).toBe(0);
    expect(clusterColorIndex(2, orderMap)).toBe(1);
    expect(clusterColorIndex(undefined, orderMap)).toBe(0);
    expect(clusters[0].label).toBe('геншин, хср');
    expect(clusters[1].label).toBe('утро');
  });
  it('computes strongest pair, main hub, ranks and shares', () => {
    const nodes = [node('геншин', 200), node('хср', 150), node('доброе', 500), node('утро', 490)];
    const edges = [
      edge('геншин', 'хср', 40, 0.05, 0.05),
      edge('геншин', 'доброе', 5, 0.01, 0.01),
      edge('доброе', 'утро', 460, 0.85, 0.85),
    ];
    const highlights = computeInsightsHighlights(nodes, edges);
    expect(highlights.strongestPair).toEqual({ source: 'доброе', target: 'утро', count: 460, strength: 0.85 });
    expect(highlights.mainHub).toEqual({ word: 'доброе', degree: 2, count: 500 });
    expect(highlights.rankMap.get('доброе')).toBe(1);
    expect(highlights.rankMap.get('геншин')).toBe(3);
    expect(formatSharePercent(90, 2269)).toBe('4%');
    expect(formatSharePercent(1, 1000)).toBe('< 1%');
    expect(formatSharePercent(2269, 884333, true)).toBe('0,26%');
    expect(formatWordCount(1)).toBe('1 слово');
    expect(formatWordCount(3)).toBe('3 слова');
    expect(formatWordCount(48)).toBe('48 слов');
    expect(formatConnectionCount(2)).toBe('2 связи');
    expect(formatMessages(1, true)).toBe('1 общее сообщение');
    expect(formatMessages(4, true)).toBe('4 общих сообщения');
  });
  it('ignores a previous period after a faster new response, including errors', async () => {
    let resolveOld!: (value: InsightsResponse) => void;
    let rejectOld!: (reason: Error) => void;
    const old = new Promise<InsightsResponse>((resolve, reject) => { resolveOld = resolve; rejectOld = reject; });
    const value = { years: [], selected_period: '2026', insights: { date_range: '', first_date: null, last_date: null, map: { nodes: [], edges: [] } } };
    const success = vi.fn(); const error = vi.fn();
    const cancel = loadInsights('2025', () => old, success, error);
    cancel(); loadInsights('2026', async () => value, success, error);
    await Promise.resolve(); resolveOld(value); await Promise.resolve(); rejectOld(new Error('late'));
    expect(success).toHaveBeenCalledTimes(1); expect(error).not.toHaveBeenCalled();
    let fail!: (reason: Error) => void;
    const lateFailure = new Promise<InsightsResponse>((_, reject) => { fail = reject; });
    const cancelFailure = loadInsights('2025', () => lateFailure, success, error); cancelFailure(); fail(new Error('late')); await Promise.resolve();
    expect(error).not.toHaveBeenCalled();
  });
});
