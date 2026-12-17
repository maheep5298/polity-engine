// Diagnosis from the student's own answers.
// Each fact is asked in several forms: the original statement (S), its false or true twin (K),
// and a reworded pair (Sr, Kr). Every answer carries a confidence tap. Where a neighbouring rule
// exists, a detail check records which value the student picks.
// A small latent-class model asks, for each possible cause, how likely this exact pattern is.
// The parameters are starting values; the pilot re-estimates them from real answers (EM).
import type { Answer, Answers, Code, Conf, Diagnosis, Fact, Form, McqKind } from './types';

type ConfDist = Record<Conf, number>;
export interface Params {
  prior: Record<Code, number>;
  pRight: Record<'K' | 'A' | 'B' | 'C', number>;
  dMisread: number;
  confRight: Record<Code, ConfDist>;
  confWrong: Record<Code, ConfDist>;
  mcq: Record<Code, Record<McqKind, number>>;
}

const holds: ConfDist = { sure: 0.4, think: 0.45, guess: 0.15 };
const knows: ConfDist = { sure: 0.7, think: 0.25, guess: 0.05 };
const blind: ConfDist = { sure: 0.1, think: 0.3, guess: 0.6 };

export const PARAMS: Params = {
  prior: { K: 0.45, A: 0.2, B: 0.1, C: 0.2, D: 0.05 },
  pRight: { K: 0.95, A: 0.15, B: 0.15, C: 0.5 },
  dMisread: 0.7,
  confRight: { K: knows, D: knows, A: holds, B: holds, C: blind },
  confWrong: { K: { sure: 0.05, think: 0.45, guess: 0.5 }, D: { sure: 0.6, think: 0.35, guess: 0.05 }, A: holds, B: holds, C: blind },
  mcq: {
    K: { right: 0.95, neighbour: 0.025, other: 0.025 },
    D: { right: 0.95, neighbour: 0.025, other: 0.025 },
    A: { right: 0.2, neighbour: 0.2, other: 0.6 },
    B: { right: 0.15, neighbour: 0.75, other: 0.1 },
    C: { right: 0.25, neighbour: 0.25, other: 0.5 },
  },
};

export const CODES: Code[] = ['K', 'A', 'B', 'C', 'D'];
export const FORMS: Form[] = ['S', 'K', 'Sr', 'Kr', 'S3', 'K3'];
const PAIRS: [Form, Form][] = [['S', 'K'], ['Sr', 'Kr'], ['S3', 'K3']];

const confidentWrong = (x?: Answer) => !!x && !x.correct && x.conf !== 'guess';

function pairState(a?: Answer, b?: Answer) {
  if (!a || !b) return null;
  const g = Number(a.conf === 'guess') + Number(b.conf === 'guess');
  if (a.correct && b.correct) return g ? 'lucky' : 'know';
  if (!a.correct && !b.correct) return g === 2 ? 'unstable' : 'wrong';
  return 'unstable';
}

export function posterior(fact: Fact, r: Answers, mcq?: McqKind, P: Params = PARAMS) {
  const post = {} as Record<Code, number>;
  for (const c of CODES) {
    let p = P.prior[c];
    if (c === 'B' && !fact.mcq) p = 0;
    if (c === 'D' && !fact.trapword) p = 0;
    for (const f of FORMS) {
      const x = r[f];
      if (!x) continue;
      const pr = c === 'D' ? (f === 'S' ? 1 - P.dMisread : P.pRight.K) : P.pRight[c];
      const cc: Code = c === 'D' && f !== 'S' ? 'K' : c;
      p *= x.correct ? pr * P.confRight[cc][x.conf] : (1 - pr) * P.confWrong[cc][x.conf];
    }
    if (mcq && fact.mcq) p *= P.mcq[c][mcq];
    post[c] = p;
  }
  const z = CODES.reduce((a, c) => a + post[c], 0) || 1;
  for (const c of CODES) post[c] /= z;
  return post;
}

export function diagnose(fact: Fact, r: Answers, mcq?: McqKind, P: Params = PARAMS): Diagnosis {
  const post = posterior(fact, r, mcq, P);
  const code = CODES.reduce((a, b) => (post[b] > post[a] ? b : a), 'K' as Code);
  const forms = FORMS.filter((f) => r[f]);
  const right = forms.filter((f) => r[f]!.correct).length;
  const confWrong = forms.filter((f) => confidentWrong(r[f])).length;
  const guesses = forms.filter((f) => r[f]!.conf === 'guess').length;
  const pairs = PAIRS.filter(([a, b]) => r[a] && r[b]).map(([a, b]) => pairState(r[a], r[b]));
  const why = [
    `Right on ${right} of ${forms.length} forms` +
      (guesses ? `, ${guesses} tapped as a guess` : '') +
      (confWrong ? `, ${confWrong} wrong with confidence` : '') +
      '.',
  ];
  const coherent = pairs.filter((p) => p === 'wrong').length;
  const contradict = pairs.filter((p) => p === 'unstable').length;
  if (coherent) why.push(`In ${coherent} twin pair${coherent > 1 ? 's' : ''} you accepted the false version and rejected the true one: a consistent wrong belief.`);
  if (contradict) why.push(`In ${contradict} twin pair${contradict > 1 ? 's' : ''} you accepted both versions or rejected both: no stable belief there.`);
  if (code === 'D') why.push(`Only the original wording, which turns on “${fact.trapword}”, went wrong.`);
  if (mcq)
    why.push(
      mcq === 'neighbour'
        ? 'In the detail check you picked the value that belongs to a neighbouring rule.'
        : mcq === 'other'
          ? 'In the detail check you picked a wrong value that belongs to no neighbouring rule.'
          : 'In the detail check you picked the right value.',
    );
  return { code, post, sure: post[code], why };
}

// Detail checks are only worth asking when something went wrong: it keeps the test fast.
export function needsDetailCheck(fact: Fact, r: Answers) {
  return !!fact.mcq && FORMS.some((f) => r[f] && !r[f]!.correct);
}

// Cohen's kappa for test-retest agreement (claim 1).
export function kappa(pairs: [string, string][], cats: string[]) {
  const n = pairs.length;
  if (!n) return { po: NaN, k: NaN, n };
  let agree = 0;
  const ca: Record<string, number> = {}, cb: Record<string, number> = {};
  for (const [a, b] of pairs) {
    if (a === b) agree++;
    ca[a] = (ca[a] || 0) + 1;
    cb[b] = (cb[b] || 0) + 1;
  }
  const po = agree / n;
  let pe = 0;
  for (const c of cats) pe += ((ca[c] || 0) / n) * ((cb[c] || 0) / n);
  return { po, k: pe === 1 ? 1 : (po - pe) / (1 - pe), n };
}

export const CODE_INFO: Record<Code, { name: string; repair: string }> = {
  K: { name: 'Known', repair: 'Spaced review only.' },
  A: { name: 'Misremembered', repair: 'Contrast card: the right detail beside the one you held, then retests at 1, 3 and 7 days.' },
  B: { name: 'Neighbouring rule', repair: 'The two rules side by side, then a mixed drill of both.' },
  C: { name: 'Not learned yet', repair: 'Read the source, then three statements on the same fact.' },
  D: { name: 'Misread', repair: 'A wording drill on the word you missed.' },
};
