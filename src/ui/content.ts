import type { Fact, Item } from '@/engine/types';
import { CONTENT, factById } from '@/store/useStore';

export const trueItem = (f: Fact) => f.items.find((i) => i.f === 'S' && i.v) ?? f.items.find((i) => i.f === 'K')!;
export const falseItem = (f: Fact) => f.items.find((i) => i.f === 'S' && !i.v) ?? f.items.find((i) => i.f === 'K')!;

// The neighbouring rule a fact gets confused with: another bank fact, or a sourced extra statement.
export function neighbour(f: Fact): { t: string; quote: string; fact?: Fact } | null {
  if (!f.neigh) return null;
  if (f.neigh.startsWith('N')) return CONTENT.newN[f.neigh] ?? null;
  const g = factById(Number(f.neigh));
  return { t: trueItem(g).t, quote: g.quote, fact: g };
}

export function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// Forms of one fact are spread through the run so a twin never sits next to its pair.
export function buildQueue(facts: Fact[]): { fact: Fact; item: Item }[] {
  const order = ['S', 'Kr', 'Sr', 'K'] as const;
  return order.flatMap((form) => shuffle(facts).map((fact) => ({ fact, item: fact.items.find((i) => i.f === form)! })));
}
