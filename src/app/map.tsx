import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { calibration, overall, unitLevels, type Level } from '@/engine/placement';
import { CONTENT, useStore } from '@/store/useStore';
import { Bar, Button, H1, H2, P, Panel, s, Screen, Stat, useTheme } from '@/ui/kit';

const LEVEL: Record<Level, { label: string; color: string }> = {
  strong: { label: 'Strong', color: '#2e6f8e' },
  patchy: { label: 'Patchy', color: '#b86e00' },
  weak: { label: 'Weak', color: '#e3120b' },
};

export default function KnowledgeMap() {
  const t = useTheme();
  const runs = useStore((x) => x.placements);
  const diag = useStore((x) => x.diag);
  if (!runs.length) {
    return (
      <Screen>
        <H1>No level yet</H1>
        <P soft>Take the 3-minute placement first.</P>
        <Button label="Find your level" onPress={() => router.replace('/placement')} />
      </Screen>
    );
  }
  const run = runs[runs.length - 1];
  const prev = runs.length > 1 ? runs[runs.length - 2] : null;
  const levels = unitLevels(CONTENT, run);
  const prevLevels = prev ? unitLevels(CONTENT, prev) : null;
  const o = overall(CONTENT, run);
  const po = prev ? overall(CONTENT, prev) : null;
  const cal = calibration(run);
  const sureRate = cal.sure.n ? cal.sure.right / cal.sure.n : NaN;
  const order = [...levels].filter((l) => l.level !== 'strong').sort((a, b) => b.priority - a.priority);
  const first = order[0] ?? [...levels].sort((a, b) => a.score - b.score)[0];
  const startUnit = (u: number) => router.push(CONTENT.facts.some((f) => f.unit === u && diag[f.id]) ? `/results/${u}` : `/diagnose/${u}`);

  return (
    <Screen>
      <H1>Your polity map</H1>
      <View style={[s.row, { gap: 18 }]}>
        <Stat value={`≈${o.est}/${o.total}`} label={po ? `facts likely known (was ≈${po.est})` : 'facts likely known'} />
        <Stat value={Number.isNaN(sureRate) ? '–' : `${Math.round(sureRate * 100)}%`} label={`right when you tapped Sure (${cal.sure.n})`} />
        <Stat value={Number.isNaN(o.medianMs) ? '–' : `${(o.medianMs / 1000).toFixed(1)}s`} label={po && !Number.isNaN(po.medianMs) ? `per statement (was ${(po.medianMs / 1000).toFixed(1)}s)` : 'per statement'} />
      </View>
      <P soft style={{ fontSize: 13 }}>
        An estimate from {o.asked} statements, {o.right} answered right; a guessed right answer counts for a quarter, a sure one in full. The unit diagnosis then checks every fact properly.
      </P>

      <Panel tone={sureRate < 0.85 ? 'bad' : 'ok'}>
        <Text style={{ color: t.ink, fontSize: 16, lineHeight: 23 }}>
          {Number.isNaN(sureRate)
            ? 'You never tapped Sure, so there is nothing to check your confidence against yet.'
            : sureRate >= 0.9
              ? 'When you are sure, you are almost always right. In the exam, your sure answers are safe to mark.'
              : sureRate >= 0.75
                ? 'When you are sure, you are wrong about one time in five or more. With negative marking, some of your “sure” answers are costing marks.'
                : 'Your “Sure” is often wrong. Before marking answers you feel sure of, the diagnosis will show which beliefs are wrong.'}
        </Text>
        <Text style={{ color: t.soft, fontSize: 13 }}>
          Think so: {cal.think.n ? `${Math.round((cal.think.right / cal.think.n) * 100)}% right of ${cal.think.n}` : 'none'} · Guessing: {cal.guess.n ? `${Math.round((cal.guess.right / cal.guess.n) * 100)}% right of ${cal.guess.n}` : 'none'}
        </Text>
      </Panel>

      {first && (
        <Panel>
          <Text style={{ color: t.soft, fontSize: 13 }}>Start here</Text>
          <Text style={{ color: t.ink, fontSize: 19, fontWeight: '700' }}>{first.name}</Text>
          <Text style={{ color: t.soft, fontSize: 14 }}>
            {LEVEL[first.level].label} here{first.sureWrong ? `, with ${first.sureWrong} confident ${first.sureWrong > 1 ? 'errors' : 'error'}` : ''}, and its Articles came up {first.yield} times in 2012 to 2026 papers. Weak, often asked and confidently wrong comes first.
          </Text>
          <Button label="Diagnose this unit" onPress={() => startUnit(first.unit)} />
        </Panel>
      )}

      <H2>By unit, what to study first at the top</H2>
      {[...levels]
        .sort((a, b) => (a.level === 'strong' ? 1 : 0) - (b.level === 'strong' ? 1 : 0) || b.priority - a.priority)
        .map((l) => {
          const was = prevLevels?.find((p) => p.unit === l.unit);
          return (
            <Pressable key={l.unit} accessibilityRole="button" onPress={() => startUnit(l.unit)} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
              <Panel style={{ borderLeftWidth: 5, borderLeftColor: LEVEL[l.level].color }}>
                <View style={[s.row, { justifyContent: 'space-between' }]}>
                  <Text style={{ color: t.ink, fontSize: 16, fontWeight: '600', flexShrink: 1 }}>{l.name}</Text>
                  <Text style={{ color: LEVEL[l.level].color, fontWeight: '700' }}>{LEVEL[l.level].label}</Text>
                </View>
                <Bar value={l.score} color={LEVEL[l.level].color} />
                <Text style={{ color: t.soft, fontSize: 13 }}>
                  ≈{l.estKnown} of {l.facts} facts · asked {l.yield} times in past papers{was ? ` · was ${LEVEL[was.level].label.toLowerCase()}` : ''}
                </Text>
              </Panel>
            </Pressable>
          );
        })}
      <Button kind="quiet" label="Retake placement later to see your growth" onPress={() => router.push('/placement')} />
    </Screen>
  );
}
