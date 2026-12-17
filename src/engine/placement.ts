// Placement: before any teaching, find the student's current level across the whole subject.
// Three statements per unit, interleaved, one tap each with confidence (about 3 minutes for polity).
// A right answer only counts fully when the student was sure: on a true/false item a guess is right
// half the time, so guessed right answers count for little.
import type { Conf, Content, Fact, Item } from './types';

export interface PlacementAnswer { correct: boolean; conf: Conf; ms: number }
export interface PlacementRun { at: number; answers: Record<number, PlacementAnswer> }

export const PER_UNIT = 3;
const CREDIT: Record<Conf, number> = { sure: 1, think: 0.75, guess: 0.25 };

// How often each fact's Article came up in 2012-2026 papers, from the bank's past-question list.
export function yieldOf(f: Fact) {
  if (!f.pastq || f.pastq.startsWith('none')) return 0;
  const listed = f.pastq.split(',').length;
  const more = /\(\+(\d+)\)/.exec(f.pastq);
  return listed + (more ? Number(more[1]) : 0);
}

export function pickPlacement(content: Content, rand = Math.random): { fact: Fact; item: Item }[] {
  const picked: { fact: Fact; item: Item }[][] = content.units.map((_, u) => {
    const facts = content.facts.filter((f) => f.unit === u);
    // Prefer high-yield facts, with some randomness so retakes differ.
    const ranked = [...facts].sort((a, b) => yieldOf(b) + rand() * 2 - (yieldOf(a) + rand() * 2));
    return ranked.slice(0, PER_UNIT).map((fact) => {
      const forms = fact.items.filter((i) => i.f === 'S' || i.f === 'Sr');
      return { fact, item: forms[Math.floor(rand() * forms.length)] };
    });
  });
  // Interleave units: one from each unit per round.
  const out: { fact: Fact; item: Item }[] = [];
  for (let r = 0; r < PER_UNIT; r++) for (const unit of picked) if (unit[r]) out.push(unit[r]);
  return out;
}

export type Level = 'strong' | 'patchy' | 'weak';
export interface UnitLevel { unit: number; name: string; score: number; level: Level; facts: number; estKnown: number; asked: number; yield: number; priority: number; sureWrong: number }

export function unitLevels(content: Content, run: PlacementRun): UnitLevel[] {
  return content.units.map((name, unit) => {
    const facts = content.facts.filter((f) => f.unit === unit);
    const asked = facts.filter((f) => run.answers[f.id]);
    const score = asked.length ? asked.reduce((a, f) => a + (run.answers[f.id].correct ? CREDIT[run.answers[f.id].conf] : 0), 0) / asked.length : 0;
    const level: Level = score >= 0.8 ? 'strong' : score >= 0.45 ? 'patchy' : 'weak';
    const y = facts.reduce((a, f) => a + yieldOf(f), 0);
    // Confident errors are the misconceptions the engine exists to find, so they raise a unit's priority.
    const sureWrong = asked.filter((f) => !run.answers[f.id].correct && run.answers[f.id].conf === 'sure').length;
    const priority = y * (1 - score) * (1 + (asked.length ? sureWrong / asked.length : 0));
    return { unit, name, score, level, facts: facts.length, estKnown: Math.round(score * facts.length), asked: asked.length, yield: y, priority, sureWrong };
  });
}

// Calibration matters in Prelims because wrong answers cost marks: how often is "Sure" actually right?
export function calibration(run: PlacementRun) {
  const out: Record<Conf, { n: number; right: number }> = { sure: { n: 0, right: 0 }, think: { n: 0, right: 0 }, guess: { n: 0, right: 0 } };
  for (const a of Object.values(run.answers)) {
    out[a.conf].n++;
    if (a.correct) out[a.conf].right++;
  }
  return out;
}

export function overall(content: Content, run: PlacementRun) {
  const levels = unitLevels(content, run);
  const est = levels.reduce((a, l) => a + l.estKnown, 0);
  const answers = Object.values(run.answers);
  const right = answers.filter((a) => a.correct).length;
  const ms = answers.map((a) => a.ms).sort((a, b) => a - b);
  return { est, total: content.facts.length, right, asked: answers.length, medianMs: ms.length ? ms[Math.floor(ms.length / 2)] : NaN };
}
