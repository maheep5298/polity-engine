# Polity Engine (prototype)

A diagnostic engine for UPSC Prelims polity. Each of 50 sourced facts is asked in four forms (statement, false or true twin, and a reworded pair) with a confidence tap on every answer. A small latent-class model turns that pattern into a cause (A misremembered, B neighbouring rule, C not learned, D misread, K known), the app gives the repair that fits, and FSRS-6 plus per-fact BKT schedule review until mastery.

One codebase: web today, iOS and Android later (Expo SDK 58, Expo Router, React Native Web).

## Run it

```bash
npm install
npx expo start --web        # web, hot reload
npx expo start              # scan the QR with Expo Go to try it on a phone
npx expo export -p web      # static web build in dist/ (Vercel builds this on every push)
npx tsc --noEmit            # typecheck
```

## Where things live

- `src/engine/diagnose.ts`  diagnosis from answers (latent-class posterior), kappa for test-retest
- `src/engine/learn.ts`     FSRS-6 scheduling (ts-fsrs) and BKT mastery
- `src/content/polity.json` the 50 facts: four forms each, source quote, trap word, neighbour rule, detail check
- `src/store/useStore.ts`   local-first state (zustand + AsyncStorage), events log for the pilot
- `src/app/`                screens: units, diagnose, results, repair, review, progress and proof
- `sim/`                    simulation of 400 students through the same engine, and pilot power analysis

## Status

Local-only: data stays on the device and exports as JSON. Supabase sync, sign-in and the pilot backend come next (see the build plan).
The reworded twins, the 20 edited twins, the detail checks and the six neighbour statements were drafted by AI and need checking against the bare Act before any student sees them.
