// Diagnostic engine core. Shared by the app (browser) and the simulation (node).
// Diagnosis is computed from the student's own answers across four forms of one fact,
// the confidence tapped on each, and (where a neighbour rule exists) which detail they pick.
(function (root) {
  const E = {};

  // ---------- Diagnosis ----------
  // r: {S,K,Sr,Kr} each {correct:bool, conf:'sure'|'think'|'guess'}; mcq: 'right'|'neighbour'|'other'|undefined
  function pairState(a, b) {
    if (!a || !b) return null;
    const g = (a.conf === 'guess') + (b.conf === 'guess');
    if (a.correct && b.correct) return g ? 'lucky' : 'know';
    if (!a.correct && !b.correct) return g === 2 ? 'unstable' : 'wrong';
    return 'unstable';
  }
  const confident = x => x && !x.correct && x.conf !== 'guess';

  // Diagnosis is a small latent-class model: for each possible cause, how likely is this exact
  // pattern of answers and confidence taps? The cause with the highest posterior wins, and the
  // posterior is shown as how sure the engine is. The parameters below are starting values;
  // the pilot re-estimates them from real answers (EM), which is what makes the engine calibratable.
  E.PARAMS = {
    prior: { K: .45, A: .2, B: .1, C: .2, D: .05 },
    pRight: { K: .95, A: .15, B: .15, C: .5 },      // chance of answering a form correctly
    dMisread: .7,                                     // D: chance of misreading the trap-worded original
    confRight: { K: { sure: .7, think: .25, guess: .05 }, D: { sure: .7, think: .25, guess: .05 }, A: { sure: .4, think: .45, guess: .15 }, B: { sure: .4, think: .45, guess: .15 }, C: { sure: .1, think: .3, guess: .6 } },
    confWrong: { K: { sure: .05, think: .45, guess: .5 }, D: { sure: .6, think: .35, guess: .05 }, A: { sure: .4, think: .45, guess: .15 }, B: { sure: .4, think: .45, guess: .15 }, C: { sure: .1, think: .3, guess: .6 } },
    mcq: { K: { right: .95, neighbour: .025, other: .025 }, D: { right: .95, neighbour: .025, other: .025 }, A: { right: .2, neighbour: .2, other: .6 }, B: { right: .15, neighbour: .75, other: .1 }, C: { right: .25, neighbour: .25, other: .5 } },
  };
  E.CODES = ['K', 'A', 'B', 'C', 'D'];
  E.FORMS = ['S', 'K', 'Sr', 'Kr', 'S3', 'K3'];
  E.posterior = function (fact, r, mcq, P = E.PARAMS) {
    const post = {};
    for (const c of E.CODES) {
      let p = P.prior[c];
      if (c === 'B' && !fact.mcq) p = 0;
      if (c === 'D' && !fact.trapword) p = 0;
      for (const f of E.FORMS) {
        const x = r[f]; if (!x) continue;
        let pr = c === 'D' ? (f === 'S' ? 1 - P.dMisread : P.pRight.K) : P.pRight[c];
        const cc = c === 'D' && f !== 'S' ? 'K' : c;
        p *= x.correct ? pr * P.confRight[cc][x.conf] : (1 - pr) * P.confWrong[cc][x.conf];
      }
      if (mcq && fact.mcq) p *= P.mcq[c][mcq];
      post[c] = p;
    }
    const z = Object.values(post).reduce((a, b) => a + b, 0) || 1;
    for (const c of E.CODES) post[c] /= z;
    return post;
  };
  E.diagnose = function (fact, r, mcq, P) {
    const post = E.posterior(fact, r, mcq, P);
    const code = E.CODES.reduce((a, b) => post[b] > post[a] ? b : a, 'K');
    const forms = E.FORMS.filter(f => r[f]);
    const right = forms.filter(f => r[f].correct).length;
    const confWrong = forms.filter(f => confident(r[f])).length;
    const guesses = forms.filter(f => r[f].conf === 'guess').length;
    const pairs = E.PAIRS.filter(([a, b]) => r[a] && r[b]).map(([a, b]) => pairState(r[a], r[b]));
    const why = ['Right on ' + right + ' of ' + forms.length + ' forms' + (guesses ? ', ' + guesses + ' tapped as a guess' : '') + (confWrong ? ', ' + confWrong + ' wrong with confidence' : '') + '.'];
    const coherent = pairs.filter(p => p === 'wrong').length, contradict = pairs.filter(p => p === 'unstable').length;
    if (coherent) why.push('In ' + coherent + ' twin pair' + (coherent > 1 ? 's' : '') + ' you accepted the false version and rejected the true one: a consistent wrong belief.');
    if (contradict) why.push('In ' + contradict + ' twin pair' + (contradict > 1 ? 's' : '') + ' you accepted both versions or rejected both: no stable belief there.');
    if (code === 'D') why.push('Only the original wording, which turns on “' + fact.trapword + '”, went wrong.');
    if (mcq) why.push(mcq === 'neighbour' ? 'In the detail check you picked the value that belongs to a neighbouring rule.' : mcq === 'other' ? 'In the detail check you picked a wrong value that belongs to no neighbouring rule.' : 'In the detail check you picked the right value.');
    return { code, post, sure: post[code], why };
  };
  E.PAIRS = [['S', 'K'], ['Sr', 'Kr'], ['S3', 'K3']];

  // Half-form diagnosis for the reliability check (collapsed to K / M(isbelief) / C)
  E.halfCode = function (a, b) {
    const s = pairState(a, b);
    if (s === 'know') return 'K';
    if (confident(a) || confident(b)) return 'M';
    return 'C';
  };

  E.kappa = function (pairs, cats) {
    const n = pairs.length; if (!n) return { po: NaN, k: NaN, n };
    let agree = 0; const ca = {}, cb = {};
    for (const [a, b] of pairs) { if (a === b) agree++; ca[a] = (ca[a] || 0) + 1; cb[b] = (cb[b] || 0) + 1; }
    const po = agree / n; let pe = 0;
    for (const c of cats) pe += ((ca[c] || 0) / n) * ((cb[c] || 0) / n);
    return { po, k: pe === 1 ? 1 : (po - pe) / (1 - pe), n };
  };

  // ---------- FSRS-4.5 (default weights) ----------
  const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
  const DECAY = -0.5, FACTOR = 19 / 81, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  E.retr = (days, S) => Math.pow(1 + FACTOR * days / S, DECAY);
  E.interval = (S, r = 0.9) => Math.max(1, Math.round(S / FACTOR * (Math.pow(r, 1 / DECAY) - 1)));
  // grade: 1 again, 2 hard, 3 good, 4 easy
  E.grade = (correct, conf) => !correct ? 1 : conf === 'guess' ? 2 : conf === 'think' ? 3 : 4;
  E.fsrs = function (card, g, now) {
    const D0 = x => clamp(W[4] - (x - 3) * W[5], 1, 10);
    if (!card || !card.S) {
      return { S: W[g - 1], D: D0(g), last: now, due: now + E.interval(W[g - 1]) * 864e5, reps: 1, lapses: g === 1 ? 1 : 0 };
    }
    const t = Math.max(0, (now - card.last) / 864e5), R = E.retr(t, card.S);
    const D = clamp(W[7] * D0(3) + (1 - W[7]) * (card.D - W[6] * (g - 3)), 1, 10);
    let S;
    if (g === 1) S = Math.min(card.S, W[11] * Math.pow(D, -W[12]) * (Math.pow(card.S + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R)));
    else S = card.S * (1 + Math.exp(W[8]) * (11 - D) * Math.pow(card.S, -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1));
    return { S, D, last: now, due: now + E.interval(S) * 864e5, reps: card.reps + 1, lapses: card.lapses + (g === 1) };
  };

  // ---------- BKT per fact; unit mastery = share of facts at P(known) >= 0.95 ----------
  // Guess and slip depend on the confidence tapped: a guessed right answer is weak evidence.
  const BKT = { init: 0.3, learn: 0.15, slip: 0.08, guess: { sure: 0.12, think: 0.3, guess: 0.5 } };
  E.bkt = function (p, correct, conf) {
    if (p == null) p = BKT.init;
    const g = BKT.guess[conf] ?? 0.5, s = BKT.slip;
    const post = correct ? p * (1 - s) / (p * (1 - s) + (1 - p) * g) : p * s / (p * s + (1 - p) * (1 - g));
    return post + (1 - post) * BKT.learn;
  };
  E.MASTERED = 0.95;

  if (typeof module !== 'undefined') module.exports = E; else root.Engine = E;
})(this);
