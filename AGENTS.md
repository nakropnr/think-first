# Think First — Workspace Rules

## Project Overview
Think First is an offline-first **Expo SDK 54 / React Native 0.81 (TypeScript)** mobile app located in `frontend/`. It reduces mindless scrolling by placing a math challenge and timed unlock window in front of distracting apps.

## Architecture & Data-Flow Invariants
- **Strict MVVM layering**: Keep flow unidirectional across `src/types/` → `src/services/` → `src/stores/` → `app/` routes.
- **Storage boundary**: Never import `@react-native-async-storage/async-storage` directly in screens or stores. Route all persistence through `StorageService` (`frontend/src/services/storage.service.ts`), which owns JSON serialization, schema-default merging, per-key FIFO write queues, atomic `updateChallengeSessions()`, and a full `clearAllData()` barrier.
- **Startup hydration**: Global stores hydrate via `useLifecycleStore.getState().hydrateAll()` (`frontend/src/stores/lifecycle.store.ts`), called from `frontend/app/_layout.tsx` before hiding the splash screen. Any new persisted store must be registered inside `lifecycle.store.ts` (`hydrateAll` and `clearAllAndReset`).
- **Local timezone dates**: Always use `getLocalDateString()` from `frontend/src/services/time.service.ts` for daily reset/streak boundaries—never `new Date().toISOString().split('T')[0]` (which resets at UTC midnight).
- **Stats semantics**: Increment `timeSavedMinutes` only when a block deters access (user exits the lock screen without unlocking or hits cooldown)—never when the user solves the challenge to unlock an app.

## UI & Styling Conventions
- **React Native primitives only**: Use `View`, `Text`, `TouchableOpacity`, `TextInput`, `Modal`, and `StyleSheet.create`—never HTML elements or `className`.
- **Design tokens**: Import `Colors`, `Typography`, `Spacing` (8pt grid), and `BorderRadius` from `@/src/constants` rather than hardcoding hex values or pixel magic numbers.
- **Testability**: Add deterministic `testID` props to interactive buttons, inputs, modals, and status indicators so automated Web/Android UI verification can target them reliably.

## Commands & Verification (Windows-Safe)
Run all frontend commands from repo root with `--prefix frontend` (avoid POSIX-only shell chains or `./script.sh` assumptions):
- **Unit tests**: `npm --prefix frontend test` (Node 24 native test runner with `src/__tests__/test-loader.mjs` TS/alias hook; keep `src/__tests__` excluded from `tsconfig.json` unless `@types/node` is added).
- **Type check**: `npm --prefix frontend run typecheck` (`tsc --noEmit`).
- **Lint**: `npm --prefix frontend run lint` (`eslint .` — prefer this over `expo lint` in sandboxed shells since `@expo/cli` writes telemetry outside the workspace).
- **Before finishing any code change**: Run `typecheck`, `lint`, and `test`, and add unit tests in `frontend/src/__tests__/` for new service or store logic.

## Execution Discipline
- **No blind retries (3-attempt cap)**: Never run the same failing command or import fix a 3rd time without new evidence. After 3 failed variations on the same blocker, stop, state what failed, and ask the user.
- **Read before editing**: Read target files before modifying them, and verify each change (`typecheck` / `test`) before stacking unrelated edits.
