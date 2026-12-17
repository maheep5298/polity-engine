// Spacing (FSRS-6 via ts-fsrs) and mastery (Bayesian Knowledge Tracing per fact).
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';
import type { Conf } from './types';

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, learning_steps: [], relearning_steps: [], request_retention: 0.9 }));

export type StoredCard = Omit<Card, 'due' | 'last_review'> & { due: number; last_review?: number };

const toCard = (c: StoredCard): Card => ({ ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined });
const fromCard = (c: Card): StoredCard => ({ ...c, due: c.due.getTime(), last_review: c.last_review?.getTime() });

export function gradeOf(correct: boolean, conf: Conf): Grade {
  if (!correct) return Rating.Again;
  return conf === 'guess' ? Rating.Hard : conf === 'think' ? Rating.Good : Rating.Easy;
}

export function review(card: StoredCard | undefined, correct: boolean, conf: Conf, now = Date.now()): StoredCard {
  const c = card ? toCard(card) : createEmptyCard(new Date(now));
  return fromCard(scheduler.next(c, new Date(now), gradeOf(correct, conf)).card);
}

// A repair fixes the first retests (A: 1, 3, 7 days); FSRS takes over after that.
export function pinDue(card: StoredCard | undefined, days: number, now = Date.now()): StoredCard {
  const c = card ?? fromCard(createEmptyCard(new Date(now)));
  return { ...c, due: now + days * 864e5 };
}

const BKT = { init: 0.3, learn: 0.15, slip: 0.08, guess: { sure: 0.12, think: 0.3, guess: 0.5 } as Record<Conf, number> };
export const MASTERED = 0.95;

// A guessed right answer is weak evidence; a sure right answer is strong.
export function bkt(p: number | undefined, correct: boolean, conf: Conf) {
  const prior = p ?? BKT.init;
  const g = BKT.guess[conf], s = BKT.slip;
  const post = correct ? (prior * (1 - s)) / (prior * (1 - s) + (1 - prior) * g) : (prior * s) / (prior * s + (1 - prior) * (1 - g));
  return post + (1 - post) * BKT.learn;
}
