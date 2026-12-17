import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text } from 'react-native';

import { CODE_INFO } from '@/engine/diagnose';
import type { Conf, Fact } from '@/engine/types';
import { CONTENT, factById, useStore } from '@/store/useStore';
import { falseItem, neighbour, shuffle, trueItem } from '@/ui/content';
import { AnswerPad, Badge, Button, H1, H2, P, Panel, Screen, useTheme } from '@/ui/kit';

interface Drill { t: string; v: boolean; fact: number; form: string; quote: string }

export default function Repair() {
  const t = useTheme();
  const id = Number(useLocalSearchParams<{ fact: string }>().fact);
  const f = factById(id);
  const st = useStore();
  const d = st.diag[id];
  const code = d?.result.code ?? 'C';
  const plain = d?.arm === 'plain';
  const nb = neighbour(f);
  const drills = useMemo(() => buildDrills(f, plain ? 'plain' : code), [f, code, plain]);
  const [step, setStep] = useState(0); // 0 = the lesson, then the drills
  const [fb, setFb] = useState<{ ok: boolean; d: Drill } | null>(null);

  const finish = () => {
    st.markRepaired(id);
    router.back();
  };

  if (step === 0) {
    return (
      <Screen>
        <Badge code={plain ? 'C' : code} label={plain ? 'Re-read' : `${code} · ${CODE_INFO[code].name}`} />
        <H1>{plain ? 'Read the source again' : lessonTitle(code)}</H1>
        {(plain || code === 'C') && <Source f={f} />}
        {!plain && code === 'A' && (
          <>
            <Panel tone="ok">
              <Text style={{ color: t.soft, fontSize: 13 }}>The source says</Text>
              <Text style={{ color: t.ink, fontSize: 18, lineHeight: 26, fontWeight: '600' }}>{trueItem(f).t}</Text>
            </Panel>
            <Panel tone="bad">
              <Text style={{ color: t.soft, fontSize: 13 }}>The version you held</Text>
              <Text style={{ color: t.ink, fontSize: 18, lineHeight: 26, textDecorationLine: 'line-through' }}>{heldVersion(f, d?.answers)}</Text>
            </Panel>
            <QuoteLine q={f.quote} />
            <P soft>It comes back in 1 day, then 3, then 7, before normal spacing takes over.</P>
          </>
        )}
        {!plain && code === 'B' && nb && (
          <>
            <Panel tone="ok">
              <Text style={{ color: t.soft, fontSize: 13 }}>This rule</Text>
              <Text style={{ color: t.ink, fontSize: 18, lineHeight: 26, fontWeight: '600' }}>{trueItem(f).t}</Text>
              <QuoteLine q={f.quote} />
            </Panel>
            <Panel>
              <Text style={{ color: t.soft, fontSize: 13 }}>The neighbouring rule it gets mixed with</Text>
              <Text style={{ color: t.ink, fontSize: 18, lineHeight: 26, fontWeight: '600' }}>{nb.t}</Text>
              <QuoteLine q={nb.quote} />
            </Panel>
            <P soft>Then a mixed drill of both, so you practise telling them apart.</P>
          </>
        )}
        {!plain && code === 'D' && (
          <>
            <Panel>
              <Text style={{ color: t.soft, fontSize: 13 }}>The statement turned on one word</Text>
              <Highlighted text={f.items.find((i) => i.f === 'S')!.t} word={f.trapword ?? ''} />
              <Text style={{ color: t.soft, fontSize: 14 }}>
                It is {f.items.find((i) => i.f === 'S')!.v ? 'true' : 'false'}. Before you answer, find words like “only”, “not”, “all”, “both”, “cannot”: they decide the answer.
              </Text>
            </Panel>
            <P soft>Then three other statements that turn on a small word.</P>
          </>
        )}
        <Button label={drills.length ? 'Start the drill' : 'Done'} onPress={() => (drills.length ? setStep(1) : finish())} />
      </Screen>
    );
  }

  const cur = drills[step - 1];
  if (fb) {
    return (
      <Screen>
        <Panel tone={fb.ok ? 'ok' : 'bad'}>
          <Text style={{ color: t.ink, fontSize: 18, fontWeight: '700' }}>{fb.ok ? 'Right' : 'Not quite'}</Text>
          <Text style={{ color: t.ink, fontSize: 17, lineHeight: 25 }}>
            “{fb.d.t}” is {fb.d.v ? 'true' : 'false'}.
          </Text>
          <QuoteLine q={fb.d.quote} />
        </Panel>
        <Button
          label={step < drills.length ? 'Next' : 'Finish repair'}
          onPress={() => {
            setFb(null);
            if (step < drills.length) setStep(step + 1);
            else finish();
          }}
        />
      </Screen>
    );
  }
  return (
    <Screen>
      <P soft>
        Drill {step} of {drills.length}
      </P>
      <Panel style={{ minHeight: 130, justifyContent: 'center' }}>
        <Text style={{ color: t.ink, fontSize: 21, lineHeight: 30 }}>{cur.t}</Text>
      </Panel>
      <AnswerPad
        itemKey={`${step}`}
        onAnswer={(v: boolean, conf: Conf, ms: number) => {
          const ok = v === cur.v;
          st.answer({ kind: 'drill', fact: cur.fact, form: cur.form as never, correct: ok, conf, ms });
          setFb({ ok, d: cur });
        }}
      />
    </Screen>
  );
}

function lessonTitle(code: string) {
  return code === 'A' ? 'Put the right detail beside yours' : code === 'B' ? 'Two rules, side by side' : code === 'D' ? 'Read every word' : 'Learn it from the source';
}

function heldVersion(f: Fact, answers?: Record<string, { correct: boolean }>) {
  // The false form you accepted as true, if any; otherwise the false twin.
  const accepted = f.items.find((i) => !i.v && answers?.[i.f] && !answers[i.f].correct);
  return (accepted ?? falseItem(f)).t;
}

function buildDrills(f: Fact, mode: string): Drill[] {
  const own = (forms: string[]) => f.items.filter((i) => forms.includes(i.f)).map((i) => ({ t: i.t, v: i.v, fact: f.id, form: i.f, quote: f.quote }));
  if (mode === 'plain') return [];
  if (mode === 'A') return own(['Sr', 'Kr']);
  if (mode === 'C') return shuffle(own(['K', 'Sr', 'Kr']));
  if (mode === 'B') {
    const nb = neighbour(f);
    const extra: Drill[] = [];
    if (nb?.fact) extra.push(...nb.fact.items.filter((i) => i.f === 'Sr' || i.f === 'Kr').map((i) => ({ t: i.t, v: i.v, fact: nb.fact!.id, form: i.f, quote: nb.fact!.quote })));
    else if (nb) extra.push({ t: nb.t, v: true, fact: f.id, form: 'N', quote: nb.quote });
    return shuffle([...own(['Sr', 'Kr']), ...extra]);
  }
  if (mode === 'D') {
    const others = shuffle(CONTENT.facts.filter((g) => g.trapword && g.id !== f.id)).slice(0, 3);
    return others.map((g) => {
      const i = g.items.find((x) => x.f === 'S')!;
      return { t: i.t, v: i.v, fact: g.id, form: 'S', quote: g.quote };
    });
  }
  return [];
}

function Source({ f }: { f: Fact }) {
  const t = useTheme();
  return (
    <Panel>
      <Text style={{ color: t.ink, fontSize: 18, lineHeight: 26, fontWeight: '600' }}>{trueItem(f).t}</Text>
      <Text style={{ color: t.ink, fontSize: 16, lineHeight: 24, fontStyle: 'italic' }}>{f.quote}</Text>
      {f.pastq !== 'none since 2012' && <Text style={{ color: t.soft, fontSize: 13 }}>Asked around this Article: {f.pastq}</Text>}
    </Panel>
  );
}

function QuoteLine({ q }: { q: string }) {
  const t = useTheme();
  return <Text style={{ color: t.soft, fontSize: 13, lineHeight: 19, fontStyle: 'italic' }}>{q}</Text>;
}

function Highlighted({ text, word }: { text: string; word: string }) {
  const t = useTheme();
  const i = word ? text.toLowerCase().indexOf(word.toLowerCase()) : -1;
  if (i < 0) return <H2>{text}</H2>;
  return (
    <Text style={{ color: t.ink, fontSize: 20, lineHeight: 29 }}>
      {text.slice(0, i)}
      <Text style={{ backgroundColor: '#ffe08a', color: '#121212', fontWeight: '700' }}>{text.slice(i, i + word.length)}</Text>
      {text.slice(i + word.length)}
    </Text>
  );
}
