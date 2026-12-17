import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { CODE_INFO } from '@/engine/diagnose';
import type { Code } from '@/engine/types';
import { CONTENT, unitFacts, useStore, type SelfReport } from '@/store/useStore';
import { trueItem } from '@/ui/content';
import { Badge, Bar, Button, CODE_COLOR, H1, P, Panel, s, Screen, useTheme } from '@/ui/kit';

const SELF: [SelfReport, string][] = [
  ['none', 'I knew it'],
  ['A', 'Remembered a different detail'],
  ['B', 'Mixed it with a similar rule'],
  ['C', 'Hadn’t learned it'],
  ['D', 'Misread a word'],
  ['E', 'I think the key is wrong'],
];

export default function Results() {
  const t = useTheme();
  const u = Number(useLocalSearchParams<{ unit: string }>().unit);
  const st = useStore();
  const facts = unitFacts(u).filter((f) => st.diag[f.id]);
  const order: Code[] = ['B', 'A', 'D', 'C', 'K'];
  facts.sort((a, b) => order.indexOf(st.diag[a.id].result.code) - order.indexOf(st.diag[b.id].result.code));
  const counts = order.map((c) => [c, facts.filter((f) => st.diag[f.id].result.code === c).length] as const).filter(([, n]) => n);

  return (
    <Screen>
      <H1>{CONTENT.units[u]}</H1>
      <View style={s.row}>
        {counts.map(([c, n]) => (
          <Badge key={c} code={c} label={`${n} ${CODE_INFO[c].name.toLowerCase()}`} />
        ))}
      </View>
      {!facts.length && <Button label="Start the diagnosis" onPress={() => router.replace(`/diagnose/${u}`)} />}
      {facts.map((f) => {
        const d = st.diag[f.id];
        const r = d.result;
        const re = st.retest[f.id];
        const needsRepair = r.code !== 'K' && !d.repairedAt;
        return (
          <Panel key={f.id} style={{ borderLeftWidth: 5, borderLeftColor: CODE_COLOR[r.code] }}>
            <View style={s.row}>
              <Badge code={r.code} label={`${r.code} · ${CODE_INFO[r.code].name}`} />
              <Text style={{ color: t.soft, fontSize: 13 }}>{Math.round(r.sure * 100)}% sure</Text>
              {d.arm && <Text style={{ color: t.soft, fontSize: 13 }}>pilot arm: {d.arm === 'plain' ? 'plain re-read' : 'matched repair'}</Text>}
            </View>
            <Text style={{ color: t.ink, fontSize: 17, lineHeight: 25, fontWeight: '600' }}>{trueItem(f).t}</Text>
            {r.why.map((w) => (
              <Text key={w} style={{ color: t.soft, fontSize: 14, lineHeight: 20 }}>
                • {w}
              </Text>
            ))}
            <Text style={{ color: t.soft, fontSize: 13, fontStyle: 'italic', lineHeight: 19 }}>{f.quote}</Text>
            <View style={{ gap: 4 }}>
              <Text style={{ color: t.soft, fontSize: 12 }}>How sure the engine is of each cause</Text>
              {(['A', 'B', 'C', 'D', 'K'] as Code[])
                .filter((c) => r.post[c] > 0.02)
                .map((c) => (
                  <View key={c} style={[s.row, { flexWrap: 'nowrap' }]}>
                    <Text style={{ color: t.soft, width: 18, fontSize: 12 }}>{c}</Text>
                    <View style={{ flex: 1 }}>
                      <Bar value={r.post[c]} color={CODE_COLOR[c]} />
                    </View>
                  </View>
                ))}
            </View>
            {r.code !== 'K' && (
              <>
                <Text style={{ color: t.soft, fontSize: 12 }}>What happened, in your words? (optional, it checks the engine)</Text>
                <View style={s.row}>
                  {SELF.map(([k, label]) => (
                    <Pressable
                      key={k}
                      onPress={() => st.setSelf(f.id, k)}
                      style={{ borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, borderColor: d.self === k ? t.red : t.line, backgroundColor: d.self === k ? t.badBg : 'transparent' }}>
                      <Text style={{ color: t.ink, fontSize: 13 }}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
            {re && (
              <Text style={{ color: re.result.code === r.code ? t.ok : t.red, fontSize: 13 }}>
                Retest gave {re.result.code} ({CODE_INFO[re.result.code].name}): {re.result.code === r.code ? 'same diagnosis' : 'different diagnosis'}
              </Text>
            )}
            {needsRepair && <Button label="Repair this" onPress={() => router.push(`/repair/${f.id}`)} />}
            {d.repairedAt && <Text style={{ color: t.ok, fontSize: 13 }}>Repaired. It comes back for review on schedule.</Text>}
          </Panel>
        );
      })}
      {!!facts.length && (
        <View style={{ gap: 8 }}>
          <P soft style={{ fontSize: 13 }}>
            Retest a week later, before reviews settle it, to check the diagnosis is stable (claim 1: reliable).
          </P>
          <Button kind="quiet" label="Retest this unit" onPress={() => router.push(`/diagnose/${u}?retest=1`)} />
        </View>
      )}
    </Screen>
  );
}
