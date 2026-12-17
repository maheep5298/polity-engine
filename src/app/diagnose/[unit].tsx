import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { needsDetailCheck } from '@/engine/diagnose';
import type { Answers, McqKind } from '@/engine/types';
import { CONTENT, unitFacts, useStore } from '@/store/useStore';
import { buildQueue, shuffle } from '@/ui/content';
import { AnswerPad, Bar, H2, P, Panel, Screen, useTheme } from '@/ui/kit';

export default function Diagnose() {
  const t = useTheme();
  const { unit, retest } = useLocalSearchParams<{ unit: string; retest?: string }>();
  const u = Number(unit);
  const isRetest = retest === '1';
  const facts = useMemo(() => unitFacts(u), [u]);
  const queue = useMemo(() => buildQueue(facts), [facts]);
  const answer = useStore((x) => x.answer);
  const finish = useStore((x) => x.finishDiagnosis);

  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<number, Answers>>({});
  const [mcq, setMcq] = useState<Record<number, McqKind | undefined>>({});
  const [checks, setChecks] = useState<number[] | null>(null);
  const [ci, setCi] = useState(0);

  const done = (a: Record<number, Answers>, m: Record<number, McqKind | undefined>) => {
    finish(facts, a, m, isRetest);
    router.replace(`/results/${u}`);
  };

  if (checks === null) {
    const { fact, item } = queue[i];
    const onAnswer = (v: boolean, conf: 'sure' | 'think' | 'guess', ms: number) => {
      const correct = v === item.v;
      answer({ kind: isRetest ? 'retest' : 'diag', fact: fact.id, form: item.f, correct, conf, ms });
      const next = { ...answers, [fact.id]: { ...answers[fact.id], [item.f]: { correct, conf } } };
      setAnswers(next);
      if (i + 1 < queue.length) return setI(i + 1);
      const need = facts.filter((f) => needsDetailCheck(f, next[f.id])).map((f) => f.id);
      if (!need.length) return done(next, mcq);
      setChecks(need);
    };
    return (
      <Screen>
        <Stack.Screen options={{ title: isRetest ? 'Retest' : 'Diagnose' }} />
        <P soft>
          {CONTENT.units[u]} · {i + 1} of {queue.length}
        </P>
        <Bar value={i / queue.length} color={t.red} />
        <Panel style={{ minHeight: 150, justifyContent: 'center' }}>
          <Text style={{ color: t.ink, fontSize: 21, lineHeight: 30 }}>{item.t}</Text>
        </Panel>
        <AnswerPad itemKey={`${fact.id}${item.f}`} onAnswer={onAnswer} />
        <P soft style={{ fontSize: 13 }}>
          No feedback until the end: the diagnosis needs your first answer on each form. Tap “Guessing” honestly, it changes the diagnosis.
        </P>
      </Screen>
    );
  }

  // Detail checks: only for facts you missed somewhere, and only where a neighbouring rule exists.
  const fact = CONTENT.facts.find((f) => f.id === checks[ci])!;
  const [q, opts] = fact.mcq!;
  return (
    <Screen>
      <P soft>
        Detail check {ci + 1} of {checks.length}
      </P>
      <H2>{q}</H2>
      <DetailOptions
        key={fact.id}
        opts={opts}
        onPick={(kind, ms) => {
          answer({ kind: isRetest ? 'retest' : 'diag', fact: fact.id, form: 'MCQ', correct: kind === 'right', conf: 'think', ms });
          const m = { ...mcq, [fact.id]: kind };
          setMcq(m);
          if (ci + 1 < checks.length) setCi(ci + 1);
          else done(answers, m);
        }}
      />
    </Screen>
  );
}

function DetailOptions({ opts, onPick }: { opts: [string, McqKind][]; onPick: (k: McqKind, ms: number) => void }) {
  const t = useTheme();
  const shown = useMemo(() => Date.now(), []);
  const order = useMemo(() => shuffle(opts), [opts]);
  return (
    <View style={{ gap: 10 }}>
      {order.map(([label, kind]) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          onPress={() => onPick(kind, Date.now() - shown)}
          style={({ pressed }) => ({ borderWidth: 1.5, borderColor: t.line, borderRadius: 8, padding: 14, backgroundColor: pressed ? t.panel : 'transparent' })}>
          <Text style={{ color: t.ink, fontSize: 17 }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
