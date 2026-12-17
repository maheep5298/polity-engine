import { useState } from 'react';
import { Platform, Share, Switch, Text, TextInput, View } from 'react-native';

import { CODE_INFO, kappa } from '@/engine/diagnose';
import type { Code } from '@/engine/types';
import { CONTENT, isMastered, median, useStore } from '@/store/useStore';
import { Badge, Button, H1, H2, P, Panel, s, Screen, Stat, useTheme } from '@/ui/kit';

const pct = (x: number) => (Number.isNaN(x) ? '–' : `${Math.round(x * 100)}%`);
const secs = (x: number) => (Number.isNaN(x) ? '–' : `${(x / 1000).toFixed(1)}s`);

export default function Progress() {
  const t = useTheme();
  const st = useStore();
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState('');

  // Knowledge
  const mastered = CONTENT.facts.filter((f) => isMastered(st.pKnown[f.id])).length;
  const diagIds = Object.keys(st.diag).map(Number);
  const codes = (['K', 'A', 'B', 'C', 'D'] as Code[]).map((c) => [c, diagIds.filter((id) => st.diag[id].result.code === c).length] as const);

  // Speed: time per statement and accuracy, first 40 answers against the latest 40
  const tf = st.events.filter((e) => e.form !== 'MCQ');
  const first = tf.slice(0, 40), last = tf.length > 40 ? tf.slice(-40) : [];
  const acc = (xs: typeof tf) => (xs.length ? xs.filter((e) => e.correct).length / xs.length : NaN);

  // Claim 1: same diagnosis on retest
  const retested = Object.keys(st.retest).map(Number).filter((id) => st.diag[id]);
  const pairs = retested.map((id) => [st.diag[id].result.code, st.retest[id].result.code] as [string, string]);
  const k = kappa(pairs, ['K', 'A', 'B', 'C', 'D']);
  const nonK = pairs.filter(([a, b]) => a !== 'K' || b !== 'K');
  const kNon = kappa(nonK, ['K', 'A', 'B', 'C', 'D']);

  // Self-report against the engine
  const selfs = diagIds.filter((id) => st.diag[id].self && st.diag[id].self !== 'E' && st.diag[id].result.code !== 'K');
  const selfAgree = selfs.filter((id) => st.diag[id].self === st.diag[id].result.code).length;
  const disputes = diagIds.filter((id) => st.diag[id].self === 'E');

  // Claim 3 (pilot): reviews after repair, by arm
  const arm = (a: 'matched' | 'plain') => {
    const ids = new Set(diagIds.filter((id) => st.diag[id].arm === a && st.diag[id].repairedAt));
    const ev = st.events.filter((e) => e.kind === 'review' && ids.has(e.fact) && e.at > (st.diag[e.fact].repairedAt ?? 0));
    return { n: ids.size, reviews: ev.length, acc: acc(ev) };
  };
  const m = arm('matched'), p = arm('plain');

  const exportJson = JSON.stringify({ app: 'polity-engine', version: 1, exportedAt: new Date().toISOString(), events: st.events, diag: st.diag, retest: st.retest, pilot: st.pilot });
  const doExport = async () => {
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(exportJson);
        setCopied('Copied to the clipboard.');
      } else {
        await Share.share({ message: exportJson });
      }
    } catch {
      setCopied('Copy was blocked. Select the text below and copy it.');
    }
  };

  return (
    <Screen>
        <H1>Progress and proof</H1>
        <P soft>The three claims the engine has to earn, measured on your own answers. With one person these are a demo of the measurement; the pilot runs the same numbers across 40 aspirants.</P>

        <H2>Knowledge</H2>
        <View style={[s.row, { gap: 18 }]}>
          <Stat value={`${mastered}/${CONTENT.facts.length}`} label="facts mastered (P ≥ 0.95)" />
          <Stat value={String(diagIds.length)} label="facts diagnosed" />
        </View>
        <View style={s.row}>
          {codes.filter(([, n]) => n).map(([c, n]) => (
            <Badge key={c} code={c} label={`${n} ${CODE_INFO[c].name.toLowerCase()}`} />
          ))}
        </View>

        <H2>Speed</H2>
        <View style={[s.row, { gap: 18 }]}>
          <Stat value={secs(median(first.map((e) => e.ms)))} label={`per statement, first ${first.length}`} />
          <Stat value={secs(median(last.map((e) => e.ms)))} label="per statement, latest 40" />
          <Stat value={`${pct(acc(first))} → ${pct(acc(last))}`} label="accuracy, first → latest" />
        </View>

        <H2>Claim 1: reliable</H2>
        <Panel>
          <Text style={{ color: t.ink, fontSize: 16 }}>
            {retested.length ? `${retested.length} facts retested. Same diagnosis on ${pct(k.po)} (kappa ${Number.isNaN(k.k) ? '–' : k.k.toFixed(2)}). Among facts not known both times: ${pct(kNon.po)} of ${nonK.length}.` : 'No retests yet. Open a diagnosed unit and choose “Retest this unit” about a week later.'}
          </Text>
          <Text style={{ color: t.soft, fontSize: 13 }}>Gate: at least 80% the same on facts that were not simply known. In simulation, four forms per fact reach about 72%; six forms reach about 81%.</Text>
        </Panel>

        <H2>Engine against your own account</H2>
        <Panel>
          <Text style={{ color: t.ink, fontSize: 16 }}>
            {selfs.length ? `On ${selfs.length} facts where you said what happened, the engine agreed ${pct(selfAgree / selfs.length)} of the time.` : 'Tell the engine what happened on the diagnosis screen to see how often it agrees with you.'}
          </Text>
          {!!disputes.length && <Text style={{ color: t.red, fontSize: 14 }}>{disputes.length} answer key{disputes.length > 1 ? 's' : ''} disputed (code E): facts {disputes.join(', ')} go back for source review.</Text>}
        </Panel>

        <H2>Claim 3: useful (pilot mode)</H2>
        <Panel>
          <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'nowrap' }]}>
            <Text style={{ color: t.ink, fontSize: 16, flex: 1 }}>Pilot mode: each fact that needs repair is randomly given the matched repair or a plain re-read.</Text>
            <Switch value={st.pilot} onValueChange={st.setPilot} accessibilityLabel="Pilot mode" />
          </View>
          <Text style={{ color: t.soft, fontSize: 14 }}>
            Matched: {m.n} facts, {m.reviews} reviews, {pct(m.acc)} right. Plain: {p.n} facts, {p.reviews} reviews, {pct(p.acc)} right.
          </Text>
        </Panel>

        <H2>Your data</H2>
        <P soft>Everything stays on this device. Export it for the pilot analysis.</P>
        <View style={s.row}>
          <Button label={Platform.OS === 'web' ? 'Copy data as JSON' : 'Share data as JSON'} onPress={doExport} />
          <Button kind="quiet" label={confirm ? 'Tap again to erase everything' : 'Erase my data'} onPress={() => (confirm ? (st.reset(), setConfirm(false)) : setConfirm(true))} />
        </View>
        {!!copied && <P soft>{copied}</P>}
        {copied.startsWith('Copy was blocked') && <TextInput value={exportJson} multiline editable={false} style={{ color: t.ink, borderColor: t.line, borderWidth: 1, borderRadius: 8, padding: 8, height: 160, fontSize: 12 }} />}
    </Screen>
  );
}

