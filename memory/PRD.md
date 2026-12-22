# Think First - Product Requirements Document

## Product Vision
A React Native mobile app that reduces mindless social media usage by introducing intentional friction through math challenges before accessing distracting apps.

## Status: ✅ ALL 7 MILESTONES IMPLEMENTED (WEB/EXPO GO VERIFIED · ANDROID NATIVE DEVICE TEST PENDING)

---

## Target Users
- Students
- Professionals
- People preparing for exams
- Anyone trying to reduce doomscrolling
- ADHD users who benefit from external friction

## Core Philosophy
The goal is not to permanently block apps, but to make users ask: "Do I really need to open this app?"

---

## Technical Stack

### Frontend
- **Framework**: React Native with Expo SDK 54
- **Language**: TypeScript
- **Navigation**: expo-router (file-based routing)
- **State Management**: Zustand (lightweight, TypeScript-first)
- **Storage**: AsyncStorage (via @/src/utils/storage wrapper)
- **Icons**: @expo/vector-icons (MaterialIcons)
- **App Detection**: Local Expo Module (`frontend/modules/think-first-lock/`) with Kotlin `UsageStatsManager` + `specialUse` Foreground Service + `SYSTEM_ALERT_WINDOW` + Expo Config Plugin (Milestone 5 — Android-first, banking-app friendly with zero `AccessibilityService` usage)

### Architecture
- **Pattern**: MVVM (Model-View-ViewModel)
- **Data Flow**: Unidirectional with Zustand stores
- **Storage**: Local-only (no backend, offline-first)

---

## ✅ Features Implemented

### Milestone 1: Foundation
- MVVM project structure (types, stores, services, constants, components)
- 3-tab navigation (Home, Apps, Settings)
- Zustand stores + AsyncStorage persistence
- TypeScript type safety
- Motivational purple/indigo design system

### Milestone 2: Protected Apps Management
- Suggested apps section (Instagram, TikTok, Facebook, X, Reddit, YouTube, Snapchat, WhatsApp)
- Add custom apps via bottom sheet modal (name + optional package name)
- Search/filter apps
- Toggle protection on/off with switch
- Remove apps
- Test lock screen button (▶️) per app
- Empty state with welcome card

### Milestone 3: Math Challenge System
- 3 difficulty levels:
  - **Easy**: Addition/subtraction (5+3, 12-7)
  - **Medium**: Multiplication/division (8×6, 24÷4)
  - **Hard**: Mixed operations (15×4-12, 8×7+15)
- Random problem generator with edge-case handling
- Answer validation with input parsing
- 8 success messages (rotates randomly)
- 6 retry messages
- 5 cooldown messages
- Difficulty badge on lock screen
- Attempt counter with visual dots

### Milestone 4: Timer & Cooldown Logic
- Per-app unlock timers (default 10 min, configurable)
- Real-time countdown display on Apps screen and Home
- Auto-lock when timer expires
- Failed attempt tracking per app
- Cooldown after 3 wrong answers (default 5 min)
- Cooldown screen with countdown timer
- Persistent timers across app restarts
- Independent timer per app (unlock Instagram ≠ unlock TikTok)

### Milestone 5: App Detection (Local Expo Module + Config Plugin Implemented)
- Local Kotlin Expo Module (`frontend/modules/think-first-lock/`) autolinked automatically:
  - `ThinkFirstMonitorService` (`UsageStatsManager` foreground polling every ~450ms while screen is on, paused automatically on `ACTION_SCREEN_OFF`, Android 14+ `specialUse` foreground service, loop guards for self/SystemUI/Settings/launcher/IME, zero `AccessibilityService` usage so banking/finance apps stay unaffected)
  - `BootReceiver` auto-restarting protection after device reboot when permissions and protected apps exist
  - `LockRuleStore` synchronous `SharedPreferences` rule & schedule store (`<5ms` check when JS sleeps)
  - `ThinkFirstLockModule` exposing Usage Access & Overlay permissions, monitor start/stop, rule/schedule sync, launchable installed apps (`<queries>` launcher intent), `launchApp`, and `goToHome`
- Expo Config Plugin (`frontend/plugins/withThinkFirstLock.js`) registered in `frontend/app.json` (`<queries>` launcher intent + `MainActivity` `launchMode="singleTask"`)
- Two-step in-app permission setup modal (`AppLockSetupModal`) + Apps/Settings permission status banners + installed-apps picker
- Safe Web / iOS / Expo Go fallback preserved (`▶️ Test Lock` button continues working without native modules)
- Requires Android dev/preview build (EAS Cloud Build or `npx expo run:android`) for physical/emulator end-to-end testing

### Milestone 6: Motivational Dashboard
- Time-based greeting (morning/afternoon/evening/late night)
- Motivation card with dynamic messages based on daily blocks
- Stat cards: Blocks Today, Min Saved
- Success rate with visual progress bar
- Currently Unlocked apps section with countdowns
- Protection Overview (protected/total apps)
- All-time stats (total blocks, successful unlocks, failed attempts)
- Getting Started card for new users
- Daily reset at midnight

### Milestone 7: Settings & Onboarding
- **Settings screen with 4 configurable options**:
  - Difficulty (Easy/Medium/Hard)
  - Unlock Duration (5/10/15/30 min)
  - Max Attempts (2/3/5)
  - Cooldown Duration (3/5/10/15 min)
- Bottom-sheet modal picker for each setting
- Reset Statistics with confirmation
- Clear All Data with confirmation
- About section with app info
- **Onboarding flow (4 steps)**:
  1. Welcome (with 3 benefit items)
  2. How it works (4-step explanation)
  3. Pick difficulty (interactive selection)
  4. Ready (with pro tip and preview mode notice)
- Progress bar
- Skip button
- Auto-redirects on subsequent launches

---

## Data Models

### ProtectedApp
```typescript
{
  id: string;
  name: string;
  packageName: string;
  icon: string | null;
  isProtected: boolean;
  unlockUntil: number | null; // Unix ms
  blockedCount: number;
}
```

### Settings
```typescript
{
  difficulty: 'easy' | 'medium' | 'hard';
  unlockDuration: number; // minutes
  maxAttempts: number;
  cooldownDuration: number; // minutes
  isFirstLaunch: boolean;
}
```

### ChallengeSession
```typescript
{
  appId: string;
  attempts: number;
  cooldownUntil: number | null;
  lastAttempt: number;
}
```

### Statistics
```typescript
{
  blocksToday: number;
  totalBlocks: number;
  successfulUnlocks: number;
  failedAttempts: number;
  timeSavedMinutes: number;
  lastResetDate: string; // ISO YYYY-MM-DD
}
```

---

## File Structure

```
frontend/
├── app/
│   ├── _layout.tsx              # Root layout with SafeAreaProvider
│   ├── index.tsx                # Entry - routes to onboarding or tabs
│   ├── onboarding.tsx           # 4-step onboarding flow
│   ├── lock-screen.tsx          # Math challenge + cooldown screen
│   └── (tabs)/
│       ├── _layout.tsx          # Tab navigator
│       ├── index.tsx            # Home dashboard
│       ├── apps.tsx             # Protected apps management
│       └── settings.tsx         # Settings screen
└── src/
    ├── types/
    │   └── index.ts             # All TypeScript interfaces
    ├── constants/
    │   └── index.ts             # Colors, Typography, Spacing, messages, suggested apps
    ├── services/
    │   ├── storage.service.ts   # AsyncStorage wrapper
    │   ├── math.service.ts      # Math problem generator
    │   ├── challenge.service.ts # Session tracking
    │   ├── time.service.ts      # Time formatting helpers
    │   └── app-lock.service.ts  # Native integration stub (M5)
    └── stores/
        ├── apps.store.ts        # Protected apps state
        ├── settings.store.ts    # User settings
        └── statistics.store.ts  # Usage stats
```

---

## Testing Results

**All 8 flows tested and passing (100%)**:
1. ✅ Onboarding: Welcome → Concept → Difficulty → Ready → Tabs
2. ✅ Home dashboard with live countdown and dynamic motivation
3. ✅ Apps screen with suggested + custom app addition
4. ✅ Custom app modal with name/package inputs
5. ✅ Lock screen with math problem, feedback, attempt dots
6. ✅ Cooldown flow after 3 wrong answers
7. ✅ Success flow with celebration and auto-navigation
8. ✅ Settings modals for all 4 options + reset confirmations

---

## Known Limitations

### Preview Environment
- **App auto-detection** (Milestone 5) requires native Android build
- In preview, use the "▶️ Test Lock" button on each app to test the flow
- AsyncStorage may reset in some browser refresh scenarios

### Native Build Required For
- Detecting when other apps (Instagram, TikTok, etc.) are opened
- Overlaying lock screen over other apps
- Auto-launching the target app after unlock
- Full offline functionality on device

### Native Build & Verification Path (Android)
1. Implement local Expo Module (`frontend/modules/think-first-lock/`) + Config Plugin in `frontend/app.json`
2. Build and install on emulator or physical Android device (EAS Cloud Build `npm run build:android:preview` or `npx expo run:android`)
3. User completes 2-step setup granting Usage Access (`PACKAGE_USAGE_STATS`) and Display Over Other Apps (`SYSTEM_ALERT_WINDOW`)
4. Foreground service (`ThinkFirstMonitorService`) intercepts protected package launches natively via `SharedPreferences` sync without using `AccessibilityService`

---

## Design Decisions Explained

### Why React Native + Local Expo Module (Android-first)?
- Expo/React Native enables fast UI iteration and Web preview
- A local Expo Module in Kotlin handles `UsageStatsManager` + Foreground Service interception natively without relying on unmaintained third-party RN wrappers or `AccessibilityService` (avoiding conflicts with banking/finance apps)
- v1 targets Android first (iOS `FamilyControls` system shields do not support embedding custom interactive math keyboards)

### Why Zustand (not Redux)?
- Simpler API for a solo learning project
- Less boilerplate
- TypeScript-first
- Perfect for small-to-medium apps

### Why AsyncStorage (not MMKV)?
- MMKV requires native rebuild (not compatible with Expo Go)
- App template ships with AsyncStorage-based storage util
- Adequate performance for this use case (< 100 items)

### Why 8pt Spacing Grid?
- Industry standard for mobile UI
- Creates visual harmony
- Easy to remember (4, 8, 16, 24, 32, 48, 64)

### Why Motivational Design?
- User explicitly chose this over strict/minimal
- Positive reinforcement builds habits better than punishment
- Green success + amber warning (not harsh red)
- Emoji-forward for personality

---

## Future Enhancements (Post-MVP)

### High Value
- Custom challenges (typing quotes, breathing exercises, gratitude prompts)
- Scheduled protection windows (e.g., protect 9am-5pm)
- Weekly progress reports with charts
- Streaks and achievements

### Medium Value
- Emergency bypass code (for genuine urgent needs)
- Multiple profiles (work/personal)
- Export statistics as CSV
- Dark mode

### Nice-to-Have
- Widget for home screen stats
- Focus session mode (aggressive protection for X minutes)
- Custom motivational message editor
- Habit tracker integration

---

## Business Enhancement Opportunity

**Freemium Model** (post-MVP):
- **Free**: Up to 3 protected apps, Easy/Medium difficulty
- **Premium ($3.99/mo)**: Unlimited apps, Hard difficulty, custom challenges, scheduled protection, statistics export, priority themes
- **Family Plan ($6.99/mo)**: 5 accounts, parent oversight dashboard

Why this works:
- Low friction to start (free is genuinely useful)
- Premium features are aspirational, not artificial limitations
- Family plan targets parents worried about kids' screen time
