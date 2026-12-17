import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Bar, Button, H1, H2, P, Panel, s, Screen, Stat, useTheme } from '@/ui/kit';
import { CONTENT, dueFacts, isMastered, median, unitFacts, useStore } from '@/store/useStore';

export default function Home() {
  const t = useTheme();
  const st = useStore();
  const mastered = CONTENT.facts.filter((f) => isMastered(st.pKnown[f.id])).length;
  const due = dueFacts(st).length;
  const recent = st.events.filter((e) => e.form !== 'MCQ').slice(-40).map((e) => e.ms);
  const med = median(recent);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ height: 6, backgroundColor: t.red }} />
      <Screen>
        <H1>Polity, one fact at a time</H1>
        <P soft>
          Every fact is asked four ways. The engine works out why you miss it, from your own answers and how sure you were, and gives the repair that fits. Each one is checked against
          the bare text of the Constitution.
        </P>
        <View style={[s.row, { gap: 18 }]}>
          <Stat value={`${mastered}/${CONTENT.facts.length}`} label="facts mastered" />
          <Stat value={String(due)} label="due for review" />
          <Stat value={Number.isNaN(med) ? '–' : `${(med / 1000).toFixed(1)}s`} label="per statement, last 40" />
        </View>
        <View style={[s.row]}>
          <Button label={due ? `Review ${due} due` : 'Nothing due'} disabled={!due} onPress={() => router.push('/review')} />
          <Button kind="quiet" label="Progress and proof" onPress={() => router.push('/progress')} />
        </View>
        <H2>Units</H2>
        {CONTENT.units.map((name, u) => {
          const facts = unitFacts(u);
          const diagnosed = facts.filter((f) => st.diag[f.id]);
          const toRepair = diagnosed.filter((f) => st.diag[f.id].result.code !== 'K' && !st.diag[f.id].repairedAt).length;
          const m = facts.filter((f) => isMastered(st.pKnown[f.id])).length;
          const status = !diagnosed.length ? `${facts.length} facts · not started` : toRepair ? `${toRepair} to repair · ${m}/${facts.length} mastered` : `${m}/${facts.length} mastered`;
          return (
            <Pressable
              key={name}
              accessibilityRole="button"
              onPress={() => router.push(diagnosed.length ? `/results/${u}` : `/diagnose/${u}`)}
              style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
              <Panel>
                <Text style={{ color: t.ink, fontSize: 17, fontWeight: '600' }}>{name}</Text>
                <Text style={{ color: toRepair ? t.red : t.soft, fontSize: 14 }}>{status}</Text>
                <Bar value={m / facts.length} />
              </Panel>
            </Pressable>
          );
        })}
        <P soft style={{ fontSize: 13 }}>
          50 facts from the statement bank, each with its source quote. Reworded twins and detail checks were drafted by AI and still need your check against the bare Act.
        </P>
      </Screen>
    </View>
  );
}

