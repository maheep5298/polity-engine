import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text } from 'react-native';

import type { Conf, Item } from '@/engine/types';
import { dueFacts, factById, useStore } from '@/store/useStore';
import { shuffle } from '@/ui/content';
import { AnswerPad, Button, H1, P, Panel, Screen, useTheme } from '@/ui/kit';

export default function Review() {
  const t = useTheme();
  const st = useStore();
  // The list is fixed when the session opens; each fact is asked in a form you did not see last time.
  const session = useMemo(
    () =>
      shuffle(dueFacts(useStore.getState())).map((id) => {
        const f = factById(id);
        const last = useStore.getState().lastForm[id];
        const forms = f.items.filter((i) => i.f !== last);
        return { f, item: forms[Math.floor(Math.random() * forms.length)] as Item };
      }),
    [],
  );
  const [i, setI] = useState(0);
  const [fb, setFb] = useState<boolean | null>(null);

  if (!session.length || i >= session.length) {
    const next = Object.values(st.cards).map((c) => c.due).filter((d) => d > Date.now()).sort((a, b) => a - b)[0];
    return (
      <Screen>
        <H1>{session.length ? 'Review done' : 'Nothing due'}</H1>
        <P soft>{next ? `Next review is due ${new Date(next).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}.` : 'Diagnose a unit to start your schedule.'}</P>
        <Button label="Back to units" onPress={() => router.back()} />
      </Screen>
    );
  }
  const { f, item } = session[i];
  if (fb !== null) {
    return (
      <Screen>
        <Panel tone={fb ? 'ok' : 'bad'}>
          <Text style={{ color: t.ink, fontSize: 18, fontWeight: '700' }}>{fb ? 'Right' : 'Not quite'}</Text>
          <Text style={{ color: t.ink, fontSize: 17, lineHeight: 25 }}>
            “{item.t}” is {item.v ? 'true' : 'false'}.
          </Text>
          <Text style={{ color: t.soft, fontSize: 13, lineHeight: 19, fontStyle: 'italic' }}>{f.quote}</Text>
        </Panel>
        <Button
          label="Next"
          onPress={() => {
            setFb(null);
            setI(i + 1);
          }}
        />
      </Screen>
    );
  }
  return (
    <Screen>
      <P soft>
        Review {i + 1} of {session.length}
      </P>
      <Panel style={{ minHeight: 130, justifyContent: 'center' }}>
        <Text style={{ color: t.ink, fontSize: 21, lineHeight: 30 }}>{item.t}</Text>
      </Panel>
      <AnswerPad
        itemKey={`${f.id}${item.f}${i}`}
        onAnswer={(v: boolean, conf: Conf, ms: number) => {
          const ok = v === item.v;
          st.reviewFact(f.id, item.f, ok, conf, ms);
          setFb(ok);
        }}
      />
    </Screen>
  );
}
