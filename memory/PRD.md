# Think First - Product Requirements Document

## Product Vision
A React Native mobile app that reduces mindless social media usage by introducing intentional friction through math challenges before accessing distracting apps.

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
- **Framework**: React Native with Expo (custom development build)
- **Language**: TypeScript
- **UI Library**: React Native core components + motivational design system
- **Navigation**: expo-router (file-based routing)
- **State Management**: Zustand (lightweight, TypeScript-first)
- **Storage**: MMKV (fast, synchronous key-value storage)
- **App Detection**: react-native-app-lock (AccessibilityService on Android)

### Architecture
- **Pattern**: MVVM (Model-View-ViewModel)
- **Data Flow**: Unidirectional with Zustand stores
- **Storage**: Local-only (no backend, offline-first)

---

## Features

### MVP Features (Phase 1)

#### 1. Protected Apps Management
- View suggested common distracting apps (Instagram, TikTok, Facebook, Reddit, X, YouTube, Snapchat)
- Search and select from ALL installed apps
- Toggle protection on/off for each app
- Visual indication of protection status

#### 2. Math Challenge Lock Screen
- **Difficulty Levels**: Easy, Medium, Hard (user configurable)
  - Easy: Addition/Subtraction (single digit, e.g., 7 + 5)
  - Medium: Multiplication/Division (e.g., 8 × 6)
  - Hard: Mixed operations with larger numbers (e.g., 15 × 4 - 12)
- Random problem generation
- Clean, focused UI with motivational messages
- Answer validation with feedback

#### 3. Per-App Unlock Timer
- Each app has independent unlock timer
- Default: 10 minutes (user configurable: 5, 10, 15, 30 minutes)
- Timer countdown visible in app
- Auto-lock when timer expires
- Background timer tracking

#### 4. Cooldown System
- Track failed attempts per session
- Default: 3 wrong answers = 5 minute cooldown (configurable)
- Cooldown UI with countdown timer
- Motivational message during cooldown ("Take a breath, you've got this!")

#### 5. Settings
- Math difficulty level
- Unlock duration per app
- Max attempts before cooldown
- Cooldown duration
- Reset statistics

#### 6. Motivational Dashboard
- Apps blocked today
- Estimated time saved
- Success rate percentage
- Encouraging messages
- Visual progress indicators

---

## User Flow

### First Time Setup
1. Welcome screen with app explanation
2. Grant necessary permissions (Accessibility, Overlay)
3. Select apps to protect (suggested + custom)
4. Configure initial settings (difficulty, timer)
5. Ready screen with "Start Protecting" button

### Daily Usage Flow
1. User attempts to open Instagram
2. Lock screen appears immediately
3. Math challenge displayed: "Solve to unlock: 7 × 8 = ?"
4. **Correct answer**: 
   - "Great job! 🎉" → Instagram unlocks for 10 minutes
   - Timer starts, Instagram opens automatically
5. **Wrong answer**:
   - "Not quite, try again!" → New problem appears
   - Attempt counter increments
6. **After 3 wrong answers**:
   - "Let's take a 5-minute break 🧘" → Cooldown screen
   - Countdown timer visible
   - App remains locked during cooldown

### Managing Protected Apps
1. Open Think First app
2. Navigate to "Protected Apps" tab
3. See list of all protected apps with status
4. Toggle protection on/off
5. Add new apps via search
6. View per-app unlock status

---

## Data Models

### ProtectedApp
```typescript
{
  id: string;
  name: string;
  packageName: string; // com.instagram.android
  icon: string; // base64 or URI
  isProtected: boolean;
  unlockUntil: number | null; // timestamp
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
  cooldownUntil: number | null; // timestamp
  lastAttempt: number; // timestamp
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
  lastResetDate: string;
}
```

---

## Navigation Structure

```
app/
├── (tabs)/
│   ├── _layout.tsx           # Tab navigator
│   ├── index.tsx             # Home/Dashboard (stats)
│   ├── apps.tsx              # Protected Apps management
│   └── settings.tsx          # Settings
├── lock-screen.tsx           # Math challenge overlay
├── onboarding.tsx            # First-time setup
└── _layout.tsx               # Root layout
```

---

## Permissions Required

### Android
- `BIND_ACCESSIBILITY_SERVICE` - Detect when apps are opened
- `SYSTEM_ALERT_WINDOW` - Show lock screen overlay over other apps
- `QUERY_ALL_PACKAGES` - Get list of installed apps

### iOS
- Screen Time API integration (via react-native-app-lock)

---

## Development Milestones

### Milestone 1: Foundation (Current)
- Project setup and navigation structure
- Storage utilities and data models
- Basic UI shell with tabs

### Milestone 2: Protected Apps UI
- Display installed apps list
- Suggested apps section
- Search and filter
- Toggle protection
- Save to storage

### Milestone 3: Math Challenge System
- Lock screen UI design
- Math problem generator (3 difficulty levels)
- Answer validation
- Motivational feedback

### Milestone 4: Timer & Cooldown Logic
- Per-app unlock timer implementation
- Failed attempt tracking
- Cooldown mechanism
- Background timer management

### Milestone 5: App Detection Integration
- Install react-native-app-lock
- Configure native permissions
- Connect lock screen trigger
- Handle app launch interception

### Milestone 6: Dashboard & Statistics
- Stats calculation
- Motivational dashboard UI
- Progress visualization
- Daily reset logic

### Milestone 7: Settings & Polish
- Settings screen implementation
- Onboarding flow
- Testing and refinement
- Performance optimization

---

## Success Metrics (Internal)
- Lock screen appears within 500ms of app launch
- Math problems generate correctly for all difficulty levels
- Timers accurate within 1 second
- No crashes during normal usage
- Smooth animations (60fps)

---

## Future Enhancements (Post-MVP)
- Custom challenge types (typing quotes, breathing exercises)
- App usage analytics and charts
- Scheduled protection (e.g., protect 9am-5pm only)
- Emergency bypass code
- Export statistics
- Themes and customization
