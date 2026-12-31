# Think First — Domain Glossary

Canonical domain language for modules, specs, and architecture reviews in this repository.

## Core Terms

- **Protected App**: An Android (or preview) application selected by the user to be guarded by Think First (`ProtectedApp`), identified by normalized `packageName`, with protection toggle (`isProtected`), optional active **Unlock Window** (`unlockUntil`), and daily `blockedCount`.
- **Challenge Engine**: The deep coordinator module (`frontend/src/stores/challenge.store.ts`) that owns the full lifecycle of a single app-lock interception: starting or resuming a **Challenge Session**, suppressing duplicate **Blocks**, evaluating math answers, triggering and recovering from **Cooldown**, and accounting for **Resisted Blocks**.
- **Challenge Session**: Persisted per-app attempt state (`ChallengeSession`) tracking failed `attempts`, optional `cooldownUntil`, and `lastAttempt` across screen exits and app restarts.
- **Block**: A new interception event recorded when a user hits the lock screen for a **Protected App** that is neither inside an active **Unlock Window** nor already in **Cooldown**. Increments both global daily/total blocks and the app's daily `blockedCount`.
- **Resisted Block (Time Saved)**: A **Block** that successfully deterred access — either the user abandoned the lock screen without unlocking or hit **Cooldown**. Credits estimated `timeSavedMinutes` (+3 min) **at most once per Block**; solving the challenge to unlock never credits time saved.
- **Unlock Window**: A temporary grace period (`unlockDuration` minutes) granted after solving a math challenge, during which the **Protected App** may be opened freely until `unlockUntil` expires or the user re-locks it manually.
- **Cooldown**: A mandatory pause (`cooldownDuration` minutes) entered when failed attempts reach `maxAttempts`. An active **Cooldown** is never extended by duplicate failures and clears automatically once `cooldownUntil` passes.
- **Protection Schedule**: An optional daily local-time window (`ProtectionSchedule`, supporting daytime and overnight ranges) restricting when **Protected Apps** are intercepted.
- **Native Protection**: The deep JS coordinator module (`frontend/src/stores/protection.store.ts`) that owns reactive Android permission state, derived **Protection Status**, single foreground refresh, cached installed-app catalog, and monitor reconciliation above the **Native Lock Adapter** seam.
- **Protection Status**: The single derived protection state (`unsupported`, `setup_required`, `needs_app`, `paused`, `active`) shared across tabs from native support, required permissions, protected app count, and monitor service state.
- **Native Lock Adapter**: The explicit adapter seam (`NativeLockAdapter` in `frontend/src/services/app-lock.service.ts`) satisfied by two real adapters: the Android `ThinkFirstLock` Expo Module in production, and the Web/Expo Go no-op (or test fake) adapter.
- **Intercept Policy**: Pure Kotlin foreground-evaluation logic (`InterceptPolicy.kt`) deciding when a foreground package switch triggers the lock screen (ignore list, home/self reset, debounce, and lock-rule evaluation), separated from Android `Service` lifecycle wiring.
- **Persistence Module**: `StorageService` (`frontend/src/services/storage.service.ts`), the single persistence seam over `AsyncStorage` that owns JSON encoding, schema-default merging, per-key FIFO write queues, atomic keyed-map mutations (`updateChallengeSessions`), and the `clearAllData()` drain barrier.
- **App Lifecycle & Clock**: The deep coordinator module (`frontend/src/stores/lifecycle.store.ts`) that owns cold-start hydration (`hydrateAll`), atomic local midnight rollover + timer maintenance (`runMaintenance`), full data wipe (`clearAllAndReset`), and the single shared 1-second countdown clock (`bindSharedClock` / `tick`) driving unlock timers and cooldown expiry across all screens.
