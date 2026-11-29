import { useEffect, useState } from 'react';
import { GRAMMAR_ITEMS } from './seed';
import type { GrammarItem } from './types';

const GRAMMAR_DATA_URL = '/Gaokao-Academic-Resources/data/vocab/grammar.gk.json';
let grammarPromise: Promise<GrammarItem[]> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function normalizeItem(raw: unknown): GrammarItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.sentence !== 'string') return null;
  if (!Array.isArray(raw.options) || raw.options.length !== 4 || raw.options.some((option) => typeof option !== 'string')) return null;
  if (!Number.isInteger(raw.answerIndex) || (raw.answerIndex as number) < 0 || (raw.answerIndex as number) > 3) return null;
  if (![1, 2, 3].includes(raw.difficulty as number) || !Array.isArray(raw.tags)) return null;
  if (!isRecord(raw.analysis) || typeof raw.analysis.grammar !== 'string' || typeof raw.analysis.sentenceZh !== 'string') return null;
  if (!Array.isArray(raw.analysis.wordGloss)) return null;
  const wordGloss = raw.analysis.wordGloss.flatMap((entry) => {
    if (!isRecord(entry) || typeof entry.en !== 'string' || typeof entry.zh !== 'string') return [];
    return [{ en: entry.en, zh: entry.zh }];
  });
  return {
    id: raw.id,
    sentence: raw.sentence,
    options: raw.options as string[],
    answerIndex: raw.answerIndex as number,
    difficulty: raw.difficulty as number,
    tags: raw.tags.filter((tag): tag is string => typeof tag === 'string'),
    analysis: { grammar: raw.analysis.grammar, sentenceZh: raw.analysis.sentenceZh, wordGloss },
  };
}

export function loadGrammarItems(): Promise<GrammarItem[]> {
  if (!grammarPromise) {
    grammarPromise = (async () => {
      try {
        const response = await fetch(GRAMMAR_DATA_URL);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const data = (await response.json()) as { items?: unknown };
        if (!Array.isArray(data.items)) throw new Error('invalid grammar items');
        const byId = new Map(GRAMMAR_ITEMS.map((item) => [item.id, item]));
        for (const raw of data.items) {
          const item = normalizeItem(raw);
          if (item) byId.set(item.id, item);
        }
        return Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id));
      } catch {
        return GRAMMAR_ITEMS.slice();
      }
    })();
  }
  return grammarPromise;
}

export function useGrammarItems(): { items: GrammarItem[]; ready: boolean } {
  const [state, setState] = useState<{ items: GrammarItem[]; ready: boolean }>({ items: GRAMMAR_ITEMS, ready: false });
  useEffect(() => {
    let alive = true;
    loadGrammarItems().then((items) => {
      if (alive) setState({ items, ready: true });
    });
    return () => { alive = false; };
  }, []);
  return state;
}
