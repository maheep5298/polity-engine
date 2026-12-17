import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text } from 'react-native';

import { pickPlacement, type PlacementAnswer } from '@/engine/placement';
import type { Conf } from '@/engine/types';
import { CONTENT, useStore } from '@/store/useStore';
import { AnswerPad, Bar, Button, H1, P, Panel, Screen, useTheme } from '@/ui/kit';

export default function Placement() {
  const t = useTheme();
  const queue = useMemo(() => pickPlacement(CONTENT), []);
  const answer = useStore((x) => x.answer);
  const save = useStore((x) => x.savePlacement);
  const retake = useStore((x) => x.placements.length > 0);
  const [started, setStarted] = useState(false);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<number, PlacementAnswer>>({});

  if (!started) {
    return (
      <Screen>
        <H1>{retake ? 'Check your level again' : 'Find your level first'}</H1>
        <P>
          {queue.length} statements, three from each of the {CONTENT.units.length} polity units, about 3 minutes. Mark each True or False and how sure you are.
        </P>
        <P soft>
          Nothing is taught yet and nothing is marked as you go. At the end you get a map of what you already know, how far your “Sure” can be trusted, and which unit to start with.
        </P>
        <Panel>
          <Text style={{ color: t.ink, fontSize: 15, lineHeight: 22 }}>Tap “Guessing” whenever you are guessing. A lucky guess counts for little, so honest taps give you a truer map.</Text>
        </Panel>
        <Button label="Start" onPress={() => setStarted(true)} />
      </Screen>
    );
  }

  const { fact, item } = queue[i];
  const onAnswer = (v: boolean, conf: Conf, ms: number) => {
    const correct = v === item.v;
    answer({ kind: 'placement', fact: fact.id, form: item.f, correct, conf, ms });
    const next = { ...answers, [fact.id]: { correct, conf, ms } };
    setAnswers(next);
    if (i + 1 < queue.length) return setI(i + 1);
    save({ at: Date.now(), answers: next });
    router.replace('/map');
  };
  return (
    <Screen>
      <P soft>
        Placement · {i + 1} of {queue.length} · {CONTENT.units[fact.unit]}
      </P>
      <Bar value={i / queue.length} color={t.red} />
      <Panel style={{ minHeight: 150, justifyContent: 'center' }}>
        <Text style={{ color: t.ink, fontSize: 21, lineHeight: 30 }}>{item.t}</Text>
      </Panel>
      <AnswerPad itemKey={`${fact.id}${item.f}`} onAnswer={onAnswer} />
    </Screen>
  );
}
