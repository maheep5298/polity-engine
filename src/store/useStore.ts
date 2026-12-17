import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import content from '@/content/polity.json';
import { diagnose } from '@/engine/diagnose';
import { bkt, MASTERED, pinDue, review, type StoredCard } from '@/engine/learn';
import type { PlacementRun } from '@/engine/placement';
import type { Answers, Code, Conf, Content, Diagnosis, Fact, Form, McqKind } from '@/engine/types';

export const CONTENT = content as unknown as Content;
export const factById = (id: number) => CONTENT.facts.find((f) => f.id === id)!;
export const unitFacts = (u: number) => CONTENT.facts.filter((f) => f.unit === u);

export type EventKind = 'placement' | 'diag' | 'retest' | 'drill' | 'review';
export interface AnswerEvent { at: number; kind: EventKind; fact: number; form: Form | 'N' | 'MCQ'; correct: boolean; conf: Conf; ms: number }
export type SelfReport = Code | 'E' | 'none';
export interface DiagRecord { at: number; answers: Answers; mcq?: McqKind; result: Diagnosis; self?: SelfReport; arm?: 'matched' | 'plain'; repairedAt?: number }
export interface RetestRecord { at: number; answers: Answers; mcq?: McqKind; result: Diagnosis }

interface State {
  events: AnswerEvent[];
  diag: Record<number, DiagRecord>;
  retest: Record<number, RetestRecord>;
  cards: Record<number, StoredCard>;
  pKnown: Record<number, number>;
  lastForm: Record<number, string>;
  pilot: boolean;
  placements: PlacementRun[];
  savePlacement: (run: PlacementRun) => void;
  answer: (e: Omit<AnswerEvent, 'at'>) => void;
  finishDiagnosis: (facts: Fact[], answers: Record<number, Answers>, mcq: Record<number, McqKind | undefined>, isRetest: boolean) => void;
  setSelf: (fact: number, s: SelfReport) => void;
  markRepaired: (fact: number) => void;
  reviewFact: (fact: number, form: string, correct: boolean, conf: Conf, ms: number) => void;
  setPilot: (on: boolean) => void;
  reset: () => void;
}

const empty = { events: [], diag: {}, retest: {}, cards: {}, pKnown: {}, lastForm: {}, pilot: false, placements: [] as PlacementRun[] };

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...empty,
      answer: (e) =>
        set((s) => ({
          events: [...s.events, { ...e, at: Date.now() }],
          pKnown: e.form === 'N' || e.form === 'MCQ' ? s.pKnown : { ...s.pKnown, [e.fact]: bkt(s.pKnown[e.fact], e.correct, e.conf) },
        })),
      finishDiagnosis: (facts, answers, mcq, isRetest) =>
        set((s) => {
          const now = Date.now();
          if (isRetest) {
            const retest = { ...s.retest };
            for (const f of facts) retest[f.id] = { at: now, answers: answers[f.id], mcq: mcq[f.id], result: diagnose(f, answers[f.id], mcq[f.id]) };
            return { retest };
          }
          const diag = { ...s.diag }, cards = { ...s.cards };
          for (const f of facts) {
            const result = diagnose(f, answers[f.id], mcq[f.id]);
            // Pilot: randomise within the student, fact by fact, between matched repair and a plain re-read (claim 3)
            const arm = s.pilot && result.code !== 'K' ? (Math.random() < 0.5 ? 'matched' : 'plain') : undefined;
            diag[f.id] = { at: now, answers: answers[f.id], mcq: mcq[f.id], result, arm };
            if (result.code === 'K') cards[f.id] = pinDue(undefined, 3, now);
          }
          return { diag, cards };
        }),
      setSelf: (fact, self) => set((s) => ({ diag: { ...s.diag, [fact]: { ...s.diag[fact], self } } })),
      markRepaired: (fact) =>
        set((s) => ({
          diag: { ...s.diag, [fact]: { ...s.diag[fact], repairedAt: Date.now() } },
          cards: { ...s.cards, [fact]: pinDue(s.cards[fact], 1) },
        })),
      reviewFact: (fact, form, correct, conf, ms) => {
        get().answer({ kind: 'review', fact, form: form as Form, correct, conf, ms });
        set((s) => {
          let card = review(s.cards[fact], correct, conf);
          // Misremembered facts keep a fixed ladder for the first retests: 1 day (set at repair), then 3, then 7.
          const d = s.diag[fact];
          if (d?.result.code === 'A' && d.repairedAt && correct && card.reps <= 2) card = pinDue(card, [3, 7][card.reps - 1]);
          return { cards: { ...s.cards, [fact]: card }, lastForm: { ...s.lastForm, [fact]: form } };
        });
      },
      savePlacement: (run) => set((s) => ({ placements: [...s.placements, run] })),
      setPilot: (pilot) => set({ pilot }),
      reset: () => set({ ...empty }),
    }),
    {
      name: 'polity-engine-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 2,
      // v1 had no placement history; keep everything else as it was.
      migrate: (old) => ({ ...(old as object), placements: (old as { placements?: PlacementRun[] }).placements ?? [] }) as State,
    },
  ),
);

export const isMastered = (p?: number) => (p ?? 0) >= MASTERED;
export const dueFacts = (s: Pick<State, 'cards'>, now = Date.now()) =>
  Object.entries(s.cards)
    .filter(([, c]) => c.due <= now)
    .map(([id]) => Number(id));

export function median(xs: number[]) {
  if (!xs.length) return NaN;
  const a = [...xs].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
}
