import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Code, Conf } from '@/engine/types';

const light = { bg: '#ffffff', ink: '#121212', soft: '#4d5a61', panel: '#e3ecf0', line: '#cfdbe1', red: '#e3120b', slate: '#2e6f8e', ok: '#1f7a4d', okBg: '#e2f2e9', badBg: '#fbe4e2' };
const dark = { bg: '#10191e', ink: '#eef3f5', soft: '#a7b6bd', panel: '#1b2a33', line: '#2b3d47', red: '#ff5a4f', slate: '#6fb3d2', ok: '#5fd39a', okBg: '#173326', badBg: '#3a1d1b' };
export type Palette = typeof light;
export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

const serif = Platform.select({ web: "Georgia, 'Times New Roman', serif", ios: 'Georgia', default: 'serif' });

export const CODE_COLOR: Record<Code, string> = { K: '#2e6f8e', A: '#e3120b', B: '#b86e00', C: '#6b7780', D: '#00897b' };

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const inner = <View style={[s.inner, { paddingBottom: 32 + insets.bottom }]}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {scroll ? <ScrollView contentContainerStyle={{ flexGrow: 1 }}>{inner}</ScrollView> : inner}
    </View>
  );
}

export function H1({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Text style={[s.h1, { color: t.ink, fontFamily: serif }]}>{children}</Text>;
}
export function H2({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const t = useTheme();
  return <Text style={[s.h2, { color: t.ink, fontFamily: serif }, style]}>{children}</Text>;
}
export function P({ children, soft, style }: { children: ReactNode; soft?: boolean; style?: TextStyle }) {
  const t = useTheme();
  return <Text style={[s.p, { color: soft ? t.soft : t.ink }, style]}>{children}</Text>;
}
export function Panel({ children, style, tone }: { children: ReactNode; style?: ViewStyle; tone?: 'ok' | 'bad' }) {
  const t = useTheme();
  const bg = tone === 'ok' ? t.okBg : tone === 'bad' ? t.badBg : t.panel;
  return <View style={[s.panel, { backgroundColor: bg }, style]}>{children}</View>;
}

export function Button({ label, onPress, kind = 'primary', disabled, style }: { label: string; onPress: () => void; kind?: 'primary' | 'quiet'; disabled?: boolean; style?: ViewStyle }) {
  const t = useTheme();
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: primary ? t.red : 'transparent', borderColor: primary ? t.red : t.line, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }, style]}>
      <Text style={[s.btnText, { color: primary ? '#fff' : t.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ code, label }: { code: Code; label?: string }) {
  return (
    <View style={[s.badge, { backgroundColor: CODE_COLOR[code] }]}>
      <Text style={s.badgeText}>{label ?? code}</Text>
    </View>
  );
}

export function Bar({ value, color }: { value: number; color?: string }) {
  const t = useTheme();
  return (
    <View style={[s.bar, { backgroundColor: t.line }]}>
      <View style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`, height: '100%', backgroundColor: color ?? t.slate, borderRadius: 4 }} />
    </View>
  );
}

export function Stat({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  return (
    <View style={s.stat}>
      <Text style={[s.statValue, { color: t.ink, fontFamily: serif }]}>{value}</Text>
      <Text style={[s.small, { color: t.soft }]}>{label}</Text>
    </View>
  );
}

// One tap gives both the answer and how sure you are; the time to that tap is recorded.
export function AnswerPad({ onAnswer, disabled, itemKey }: { onAnswer: (v: boolean, conf: Conf, ms: number) => void; disabled?: boolean; itemKey: string }) {
  const t = useTheme();
  const shown = useRef(0);
  useEffect(() => {
    shown.current = Date.now();
  }, [itemKey]);
  const rows: [Conf, string][] = [['sure', 'Sure'], ['think', 'Think so'], ['guess', 'Guessing']];
  return (
    <View style={s.pad}>
      {[true, false].map((v) => (
        <View key={String(v)} style={s.padCol}>
          <Text style={[s.padHead, { color: v ? t.slate : t.red }]}>{v ? 'True' : 'False'}</Text>
          {rows.map(([c, label]) => (
            <Pressable
              key={c}
              disabled={disabled}
              accessibilityLabel={`${v ? 'True' : 'False'}, ${label}`}
              onPress={() => onAnswer(v, c, Date.now() - shown.current)}
              style={({ pressed }) => [s.padBtn, { borderColor: v ? t.slate : t.red, backgroundColor: pressed ? t.panel : 'transparent', borderWidth: c === 'sure' ? 2 : 1 }]}>
              <Text style={[s.padBtnText, { color: t.ink, fontWeight: c === 'sure' ? '700' : '500' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

export const s = StyleSheet.create({
  inner: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 18, gap: 14 },
  h1: { fontSize: 34, lineHeight: 38, fontWeight: '600' },
  h2: { fontSize: 22, lineHeight: 27, fontWeight: '600', marginTop: 6 },
  p: { fontSize: 16, lineHeight: 24 },
  small: { fontSize: 13, lineHeight: 18 },
  panel: { borderRadius: 10, padding: 14, gap: 8 },
  btn: { minHeight: 46, borderRadius: 8, borderWidth: 1.5, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '600' },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  badgeText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden', width: '100%' },
  stat: { flex: 1, minWidth: 110, gap: 2 },
  statValue: { fontSize: 30, lineHeight: 34, fontWeight: '600' },
  pad: { flexDirection: 'row', gap: 12 },
  padCol: { flex: 1, gap: 8 },
  padHead: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  padBtn: { minHeight: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  padBtnText: { fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
});
