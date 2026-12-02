import { describe, expect, it, vi } from 'vitest';
import type { InsightNode, InsightsResponse } from '../data/types';
import { defaultInsightWord, insightNeighbours } from './InsightsPage';
import { loadInsights } from './loadInsights';

const node = (word: string, count: number, related: InsightNode['related'] = []): InsightNode => ({ word, count, x: 0, y: 0, related });
const relation = (word: string, count: number, score: number) => ({ word, count, score });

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
