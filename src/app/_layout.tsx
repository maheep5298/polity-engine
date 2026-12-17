import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

export default function Layout() {
  const dark = useColorScheme() === 'dark';
  const base = dark ? DarkTheme : DefaultTheme;
  const bg = dark ? '#10191e' : '#ffffff';
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, background: bg, card: bg, primary: '#e3120b' } }}>
      <Stack screenOptions={{ headerShadowVisible: false, headerBackTitle: 'Back' }}>
        <Stack.Screen name="index" options={{ title: 'Polity' }} />
        <Stack.Screen name="placement" options={{ title: 'Placement' }} />
        <Stack.Screen name="map" options={{ title: 'Your level' }} />
        <Stack.Screen name="diagnose/[unit]" options={{ title: 'Diagnose' }} />
        <Stack.Screen name="results/[unit]" options={{ title: 'Diagnosis' }} />
        <Stack.Screen name="repair/[fact]" options={{ title: 'Repair' }} />
        <Stack.Screen name="review" options={{ title: 'Review' }} />
        <Stack.Screen name="progress" options={{ title: 'Progress and proof' }} />
      </Stack>
    </ThemeProvider>
  );
}
