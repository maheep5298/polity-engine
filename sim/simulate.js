// Simulated aspirants answer the real polity items through the real engine.
// Checks: (1) does diagnosis-from-answers recover the true cause; (2) split-half reliability;
// (3) pilot size for claim 3 (matched vs plain repair), within-student vs between-student.
const E = require('./engine.js');
const data = require('../src/content/polity.json');
let seed = 42; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = ps => { let u = rnd(), c = 0; for (const [v, p] of ps) { c += p; if (u < c) return v; } return ps[ps.length - 1][0]; };
const normal = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());

function sim(P) {
  const truthCodes = ['K', 'A', 'B', 'C', 'D'], conf = {}, halves = [], fullVsTruth = [], retest = [];
  const mcq2 = (st, f) => !f.mcq ? undefined : st === 'B' ? pick([['neighbour', .75], ['other', .1], ['right', .15]]) : st === 'A' ? pick([['other', .6], ['neighbour', .2], ['right', .2]]) : st === 'C' ? pick([['right', .25], ['neighbour', .25], ['other', .5]]) : pick([['right', .95], ['other', .05]]);
  for (const t of truthCodes) conf[t] = { K: 0, A: 0, B: 0, C: 0, D: 0 };
  for (let s = 0; s < P.students; s++) {
    for (const f of data.facts) {
      let st = pick(P.prior);
      if (st === 'B' && !f.mcq) st = 'A';
      if (st === 'D' && !f.trapword) st = 'K';
      const answerAll = () => { const r = {};
      for (const it of (P.sixForms ? [...f.items, {f:'S3'}, {f:'K3'}] : f.items)) {
        let correct, c;
        if (st === 'K' || (st === 'D' && it.f !== 'S')) {
          correct = rnd() > P.slip; c = correct ? pick([['sure', .7], ['think', .25], ['guess', .05]]) : pick([['think', .5], ['guess', .5]]);
        } else if (st === 'D') { // misreads the trap wording
          correct = rnd() > P.misread; c = pick([['sure', .6], ['think', .35], ['guess', .05]]);
        } else if (st === 'A' || st === 'B') { // holds a wrong version: answers it consistently
          correct = rnd() < P.flip; c = pick([['sure', .4], ['think', .45], ['guess', .15]]);
        } else { // C: never learned
          correct = rnd() < .5; c = pick(P.cConf);
        }
        r[it.f] = { correct, conf: c };
      } return r; };
      const r = answerAll(), r2 = answerAll();
      let mcq;
      if (f.mcq) mcq = st === 'B' ? pick([['neighbour', .75], ['other', .1], ['right', .15]])
        : st === 'A' ? pick([['other', .6], ['neighbour', .2], ['right', .2]])
        : st === 'C' ? pick([['right', .25], ['neighbour', .25], ['other', .5]])
        : pick([['right', .95], ['other', .05]]);
      const d = E.diagnose(f, r, mcq).code;
      const d2 = E.diagnose(f, r2, mcq2(st, f)).code;
      retest.push([d, d2]);
      conf[st][d]++;
      const collapse = x => x === 'K' || x === 'D' ? 'K' : x === 'C' ? 'C' : 'M';
      halves.push([E.halfCode(r.S, r.K), E.halfCode(r.Sr, r.Kr)]);
      fullVsTruth.push([collapse(st), collapse(d)]);
    }
  }
  const tot = Object.values(conf).reduce((a, row) => a + Object.values(row).reduce((x, y) => x + y, 0), 0);
  const acc = truthCodes.reduce((a, t) => a + conf[t][t], 0) / tot;
  const recall = {}, precision = {};
  for (const t of truthCodes) {
    const rowSum = Object.values(conf[t]).reduce((x, y) => x + y, 0);
    const colSum = truthCodes.reduce((a, u) => a + conf[u][t], 0);
    recall[t] = rowSum ? conf[t][t] / rowSum : NaN; precision[t] = colSum ? conf[t][t] / colSum : NaN;
  }
  return { conf, acc, recall, precision, split: E.kappa(halves, ['K', 'M', 'C']), retest: E.kappa(retest, truthCodes), retestNonK: E.kappa(retest.filter(([a,b])=>a!=='K'||b!=='K'), truthCodes), threeWay: E.kappa(fullVsTruth, ['K', 'M', 'C']) };
}

const base = { students: 400, prior: [['K', .45], ['A', .2], ['B', .1], ['C', .2], ['D', .05]], slip: .05, misread: .7, flip: .15, cConf: [['guess', .6], ['think', .3], ['sure', .1]] };
const scenarios = {
  'Base assumptions': base,
  'Guessers overconfident (C taps sure/think 70%)': { ...base, cConf: [['guess', .3], ['think', .45], ['sure', .25]] },
  'Wrong beliefs less consistent (30% answered the true way)': { ...base, flip: .3 },
  'More careless slips (12%)': { ...base, slip: .12 },
  'Base, with a third twin pair (6 forms per fact)': { ...base, sixForms: true },
  'Overconfident guessers, 6 forms': { ...base, sixForms: true, cConf: [['guess', .3], ['think', .45], ['sure', .25]] },
};
const out = { diagnosis: {} };
for (const [name, P] of Object.entries(scenarios)) {
  seed = 42; const r = sim(P);
  out.diagnosis[name] = r;
  const f = x => (100 * x).toFixed(0) + '%';
  console.log('\n== ' + name);
  console.log('exact 5-way accuracy', f(r.acc), '| 3-way (known/misbelief/not learned) agreement with truth', f(r.threeWay.po), 'kappa', r.threeWay.k.toFixed(2));
  console.log('split-half agreement (S,K vs Sr,Kr)', f(r.split.po), 'kappa', r.split.k.toFixed(2), '| Spearman-Brown full-length estimate', (2*r.split.k/(1+r.split.k)).toFixed(2));
  console.log('test-retest, full 4-form set twice: same code', f(r.retest.po), 'kappa', r.retest.k.toFixed(2), '| among facts not known both times', f(r.retestNonK.po));
  console.log('recall', Object.entries(r.recall).map(([k, v]) => k + ' ' + f(v)).join(', '));
  console.log('precision', Object.entries(r.precision).map(([k, v]) => k + ' ' + f(v)).join(', '));
  console.log('confusion (row truth -> col diagnosis)'); for (const [t, row] of Object.entries(r.conf)) console.log(' ', t, JSON.stringify(row));
}

// ---------- Claim 3: pilot size ----------
// Each student has M facts that need repair. Outcome: right on a fresh statement a week later.
// Plain re-read gives base rate b; matched repair adds `lift` (percentage points) on the logit scale.
const logit = p => Math.log(p / (1 - p)), inv = x => 1 / (1 + Math.exp(-x));
function tcrit(df) { const t = { 5: 2.571, 8: 2.306, 10: 2.228, 15: 2.131, 20: 2.086, 25: 2.06, 30: 2.042, 40: 2.021, 50: 2.009, 60: 2.0, 80: 1.99, 100: 1.984 }; let best = 1.96; for (const k of Object.keys(t).map(Number).sort((a, b) => a - b)) if (df >= k) best = t[k]; return best; }
function power(N, M, b, lift, design, reps = 1500) {
  let hits = 0; const dl = logit(b + lift) - logit(b);
  for (let r = 0; r < reps; r++) {
    const diffs = [], g1 = [], g0 = [];
    for (let s = 0; s < N; s++) {
      const a = normal() * 0.8; let m1 = 0, n1 = 0, m0 = 0, n0 = 0;
      const studentMatched = s % 2 === 0;
      for (let k = 0; k < M; k++) {
        const matched = design === 'within' ? k % 2 === 0 : studentMatched;
        const p = inv(logit(b) + a + normal() * 0.8 + (matched ? dl : 0));
        const y = rnd() < p ? 1 : 0;
        if (matched) { m1 += y; n1++; } else { m0 += y; n0++; }
      }
      if (design === 'within') diffs.push(m1 / n1 - m0 / n0); else (studentMatched ? g1 : g0).push(studentMatched ? m1 / n1 : m0 / n0);
    }
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length, vr = a => { const m = mean(a); return a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1); };
    let t, df;
    if (design === 'within') { t = mean(diffs) / Math.sqrt(vr(diffs) / N); df = N - 1; }
    else { t = (mean(g1) - mean(g0)) / Math.sqrt(vr(g1) / g1.length + vr(g0) / g0.length); df = N - 2; }
    if (t > tcrit(df)) hits++; // two-sided 5%, counting only the predicted direction
  }
  return hits / reps;
}
out.power = [];
console.log('\n== Claim 3 power (two-sided 5%), 20 repaired facts per student, plain re-read base 55%');
for (const lift of [0.08, 0.12, 0.15]) for (const N of [10, 20, 30, 40, 60]) {
  seed = 7; const w = power(N, 20, 0.55, lift, 'within'); seed = 7; const bw = power(N, 20, 0.55, lift, 'between');
  out.power.push({ lift, N, within: w, between: bw });
  console.log('lift +' + (lift * 100) + 'pp  N=' + N + '  within-student ' + (w * 100).toFixed(0) + '%  between-student ' + (bw * 100).toFixed(0) + '%');
}
require('fs').writeFileSync(__dirname + '/sim_results.json', JSON.stringify(out, null, 1));
