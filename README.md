# Think First

A mindful mobile app built with **React Native (Expo SDK 54)** and **TypeScript** that reduces doomscrolling by introducing intentional friction—a quick math challenge—before unlocking distracting apps.

> *"Do I really need to open this app right now?"*

## Screenshots

| Home Dashboard | Protected Apps | Settings |
| :---: | :---: | :---: |
| <img src="docs/screenshots/home-dashboard.jpg" alt="Home Dashboard" width="240" /> | <img src="docs/screenshots/protected-apps.jpg" alt="Protected Apps" width="240" /> | <img src="docs/screenshots/settings.jpg" alt="Settings" width="240" /> |

## Features

- **Protected Apps Manager**: Quick-add common distracting apps (Instagram, TikTok, Reddit, YouTube, X, etc.) or add custom package names, with real-time search and per-app toggles.
- **Math Challenge Lock Screen**: Three difficulty tiers (`Easy`, `Medium`, `Hard`) with motivational feedback and attempt tracking.
- **Timed Unlocks & Cooldowns**: Independent per-app countdown timers (5–30 min) and mindful breathing cooldowns (3–15 min) after max failed attempts.
- **Motivational Dashboard**: Tracks daily blocks, estimated minutes saved, success rate, currently unlocked apps, and all-time progress with automatic local-midnight resets.
- **Guided Onboarding & Settings**: 4-step first-launch setup wizard and configurable challenge/timer settings stored offline via `AsyncStorage`.

## Project Structure

```text
frontend/
├── app/
│   ├── _layout.tsx          # Root Stack layout & startup store hydration
│   ├── index.tsx            # Entry redirect (onboarding vs. main tabs)
│   ├── onboarding.tsx       # 4-step first-launch wizard
│   ├── lock-screen.tsx      # Math challenge & cooldown modal
│   └── (tabs)/
│       ├── _layout.tsx      # Bottom tab navigator
│       ├── index.tsx        # Home motivational dashboard
│       ├── apps.tsx         # Protected apps management
│       └── settings.tsx     # Challenge & timer settings
└── src/
    ├── constants/           # Theme palette, 8pt spacing, suggested apps, messages
    ├── hooks/               # Font loading hooks
    ├── services/            # Math generator, challenge sessions, time & storage helpers
    ├── stores/              # Zustand stores (apps, settings, statistics)
    ├── types/               # TypeScript domain interfaces
    ├── utils/storage/       # Cross-platform AsyncStorage / SecureStore wrapper
    └── __tests__/           # Unit tests for services and stores
```

## Getting Started

### Prerequisites

- **Node.js** 20+ (tested on Node 24) and **npm**
- Expo Go on Android/iOS (for mobile preview) or a modern web browser

### Installation & Development

```bash
cd frontend
npm install

# Start Expo dev server
npm start

# Or launch directly on Web / Android / iOS
npm run web
npm run android
npm run ios
```

### Quality Checks

```bash
cd frontend
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm run lint        # ESLint check
npm test            # Unit test suite
```

## Roadmap

- **Native Android App Interception (Milestone 5)**: Custom Expo Config Plugin + Android `AccessibilityService` / `SYSTEM_ALERT_WINDOW` integration to automatically intercept foreground launches of protected apps on physical Android devices (currently simulated via the `▶️` test button in the Apps tab).
- **Post-MVP Habit Tools**: Scheduled protection windows, focus sessions, weekly streak charts, dark mode, and alternative challenges (breathing exercises, intention prompts).
