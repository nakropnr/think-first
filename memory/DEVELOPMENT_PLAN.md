# Think First - Development Plan

## Learning-First Approach

This plan follows a **mentor-teaching-junior** philosophy:
- Each milestone is independently testable
- Concepts are explained before implementation
- Small, focused tasks with clear goals
- Wait for confirmation before moving forward
- Prefer clean, maintainable code over shortcuts

---

## Milestone 1: Foundation & Project Setup ⚡ (CURRENT)

### Goal
Set up the project structure, understand the template, and create the navigation shell.

### Why This Matters
Before writing features, we need:
- A clear folder structure (separation of concerns)
- Navigation framework (how users move between screens)
- Storage utilities (where data lives)
- Type definitions (TypeScript safety)

### Tasks

#### Task 1.1: Understand the Current Template
**What**: Review existing files and structure
**Why**: Know what we're working with before modifying
**Learn**: Expo project structure, expo-router basics

#### Task 1.2: Install Required Dependencies
**What**: Add Zustand (state), MMKV (storage), icons, UI libraries
**Why**: Need these tools before building features
**Learn**: Package management, Expo compatibility

#### Task 1.3: Create Folder Structure
**What**: Set up organized folders for components, stores, utils, types
```
frontend/src/
├── components/       # Reusable UI components
├── stores/          # Zustand state management
├── utils/           # Helper functions
├── types/           # TypeScript definitions
├── constants/       # App constants (colors, sizes)
└── services/        # Math generator, timer logic
```
**Why**: Separation of concerns, easy to find code
**Learn**: Project organization best practices

#### Task 1.4: Set Up Navigation Shell
**What**: Create tab navigation (Home, Apps, Settings)
**Why**: Users need to move between screens
**Learn**: expo-router file-based navigation, tab bars

#### Task 1.5: Create Storage Utilities
**What**: Wrapper functions for saving/loading data
**Why**: Abstract storage logic, easy to test
**Learn**: MMKV usage, async data handling

#### Task 1.6: Define TypeScript Types
**What**: Create interfaces for ProtectedApp, Settings, Stats
**Why**: Type safety prevents bugs, better autocomplete
**Learn**: TypeScript interfaces, type definitions

#### Task 1.7: Create Zustand Stores
**What**: Set up stores for apps, settings, stats, challenge session
**Why**: Centralized state management, reactive UI updates
**Learn**: Zustand store creation, selectors, actions

### Testing Milestone 1
- [ ] App runs without errors
- [ ] Can navigate between all 3 tabs
- [ ] Tabs show placeholder content
- [ ] Storage can save and retrieve a test value
- [ ] Types provide autocomplete in IDE

### Time Estimate: 30-45 minutes

---

## Milestone 2: Protected Apps Management 📱

### Goal
Build the interface where users select which apps to protect.

### Tasks

#### Task 2.1: Get Installed Apps List
**What**: Use React Native API to fetch all installed apps
**Why**: Users need to see what apps they can protect
**Learn**: Native modules, permissions, async operations

#### Task 2.2: Create App List Component
**What**: Scrollable list showing app name, icon, toggle
**Why**: Main UI for app selection
**Learn**: FlatList, performance optimization, images

#### Task 2.3: Build Suggested Apps Section
**What**: Hardcoded list of common distracting apps
**Why**: Quick setup for users
**Learn**: Conditional rendering, app icons

#### Task 2.4: Implement Search/Filter
**What**: Search bar to filter apps by name
**Why**: Hundreds of apps - need easy discovery
**Learn**: Text input, array filtering, debouncing

#### Task 2.5: Toggle Protection Logic
**What**: Turn protection on/off, save to storage
**Why**: User's core action
**Learn**: State updates, storage writes, optimistic UI

#### Task 2.6: Empty States & Loading
**What**: Show appropriate messages when no apps or loading
**Why**: Better UX, user knows what's happening
**Learn**: Conditional rendering, loading indicators

### Testing Milestone 2
- [ ] Installed apps list displays correctly
- [ ] Suggested apps show at the top
- [ ] Search filters apps in real-time
- [ ] Toggle protection updates UI and storage
- [ ] App icons display properly
- [ ] Selections persist after app restart

### Time Estimate: 1-1.5 hours

---

## Milestone 3: Math Challenge System 🧮

### Goal
Create the lock screen with math problems and answer validation.

### Tasks

#### Task 3.1: Design Lock Screen UI
**What**: Full-screen overlay with math problem, input, submit
**Why**: User's primary interaction point
**Learn**: Modal/Overlay, styling, safe areas

#### Task 3.2: Build Math Generator Service
**What**: Function that creates problems based on difficulty
- Easy: 5+3, 12-7
- Medium: 8×6, 24÷4  
- Hard: 15×4-12, 48÷6+9
**Why**: Core challenge logic
**Learn**: Algorithms, random generation, edge cases

#### Task 3.3: Answer Validation
**What**: Check if user's answer is correct
**Why**: Determine if app should unlock
**Learn**: Input validation, number parsing, comparison

#### Task 3.4: Motivational Feedback
**What**: Show encouraging messages based on result
- Correct: "Amazing! 🎉", "You've got this! 💪"
- Wrong: "Not quite, try again!", "Close! Give it another shot!"
**Why**: Keep users motivated, not frustrated
**Learn**: Random message selection, animations

#### Task 3.5: Attempt Tracking
**What**: Count wrong answers in current session
**Why**: Needed for cooldown trigger
**Learn**: Local state vs. global state

### Testing Milestone 3
- [ ] Lock screen displays correctly
- [ ] Math problems generate for each difficulty
- [ ] Correct answers show success feedback
- [ ] Wrong answers show new problem
- [ ] Attempt counter increments
- [ ] UI is clean and focused

### Time Estimate: 1 hour

---

## Milestone 4: Timer & Cooldown Logic ⏱️

### Goal
Implement per-app unlock timers and cooldown after failed attempts.

### Tasks

#### Task 4.1: Unlock Timer Service
**What**: Track when each app should re-lock
**Why**: Apps need timed unlock periods
**Learn**: Timestamps, setInterval, background timing

#### Task 4.2: Per-App Timer State
**What**: Store unlockUntil timestamp for each app
**Why**: Each app has independent timer
**Learn**: Object key-value stores, time calculations

#### Task 4.3: Timer Countdown Display
**What**: Show remaining time in app list
**Why**: User knows when app will re-lock
**Learn**: Real-time updates, formatting time

#### Task 4.4: Cooldown Mechanism
**What**: After X wrong answers, block for Y minutes
**Why**: Prevent spam attempts
**Learn**: State machines, time-based blocking

#### Task 4.5: Cooldown UI
**What**: Special lock screen during cooldown
**Why**: User knows why they can't try again
**Learn**: Conditional screen rendering, countdown timers

#### Task 4.6: Background Timer Persistence
**What**: Timers survive app close/reopen
**Why**: Can't cheat by closing the app
**Learn**: Storage persistence, timestamp calculations

### Testing Milestone 4
- [ ] Correct answer unlocks app for set duration
- [ ] Timer counts down accurately
- [ ] Timer persists after app restart
- [ ] 3 wrong answers trigger cooldown
- [ ] Cooldown blocks further attempts
- [ ] Cooldown countdown shows remaining time
- [ ] Multiple apps have independent timers

### Time Estimate: 1 hour

---

## Milestone 5: App Detection Integration 🔌

### Goal
Connect the lock screen to actual app launches using react-native-app-lock.

### Tasks

#### Task 5.1: Research & Install Library
**What**: Install react-native-app-lock
**Why**: Provides AccessibilityService integration
**Learn**: Native module installation, custom dev builds

#### Task 5.2: Configure Android Permissions
**What**: Add required permissions to AndroidManifest.xml
**Why**: Android requires explicit permission declarations
**Learn**: Android permissions, manifest configuration

#### Task 5.3: Request User Permissions
**What**: Guide user to enable Accessibility Service
**Why**: Required for app detection to work
**Learn**: Permission flows, linking to system settings

#### Task 5.4: Implement App Launch Detection
**What**: Listen for when protected app is launched
**Why**: Trigger point for lock screen
**Learn**: Event listeners, native module callbacks

#### Task 5.5: Show Lock Screen on Launch
**What**: Display math challenge when protected app detected
**Why**: Core blocking mechanism
**Learn**: React Native modals, z-index, overlays

#### Task 5.6: Handle Unlock Flow
**What**: On correct answer, allow app to open + start timer
**Why**: Complete the unlock flow
**Learn**: App launching, package names, intents

### Testing Milestone 5
- [ ] Accessibility permission can be granted
- [ ] Opening protected app triggers lock screen
- [ ] Lock screen appears immediately (<500ms)
- [ ] Correct answer opens the target app
- [ ] Unprotected apps open normally
- [ ] Timer starts after unlock

### Time Estimate: 1.5-2 hours (includes native setup)

---

## Milestone 6: Dashboard & Statistics 📊

### Goal
Build motivational home screen with usage statistics.

### Tasks

#### Task 6.1: Statistics Calculation Service
**What**: Functions to calculate blocks, time saved, success rate
**Why**: Need data before displaying it
**Learn**: Data aggregation, calculations

#### Task 6.2: Dashboard UI Layout
**What**: Cards showing key metrics with encouraging design
**Why**: Main screen users see
**Learn**: Card layouts, flex design, visual hierarchy

#### Task 6.3: Real-Time Stats Updates
**What**: Stats update as user interacts with app
**Why**: Show immediate impact
**Learn**: Reactive state, useEffect

#### Task 6.4: Motivational Messages
**What**: Contextual encouraging messages based on stats
- "You've blocked 12 apps today! 🎯"
- "That's 47 minutes saved! Keep going! 💪"
**Why**: Positive reinforcement
**Learn**: Conditional rendering, message logic

#### Task 6.5: Progress Visualization
**What**: Simple progress bars or charts
**Why**: Visual feedback is motivating
**Learn**: Custom components, animations

#### Task 6.6: Daily Reset Logic
**What**: Reset daily stats at midnight
**Why**: Fresh start each day
**Learn**: Date handling, background tasks

### Testing Milestone 6
- [ ] Dashboard shows accurate statistics
- [ ] Stats update in real-time
- [ ] Motivational messages appear
- [ ] Visual design is encouraging
- [ ] Daily reset works correctly

### Time Estimate: 45 minutes

---

## Milestone 7: Settings & Polish ⚙️

### Goal
Complete the settings interface and add onboarding flow.

### Tasks

#### Task 7.1: Settings Screen UI
**What**: All configurable options (difficulty, durations, attempts)
**Why**: User customization
**Learn**: Forms, pickers, toggles

#### Task 7.2: Settings Persistence
**What**: Save settings to storage, apply changes
**Why**: Remember user preferences
**Learn**: Settings architecture, validation

#### Task 7.3: Onboarding Flow
**What**: First-time setup wizard
**Why**: Guide new users through setup
**Learn**: Multi-step flows, navigation

#### Task 7.4: Permission Request UI
**What**: Friendly screens explaining why permissions needed
**Why**: Users more likely to grant permissions
**Learn**: UX patterns, system integration

#### Task 7.5: Polish & Animations
**What**: Smooth transitions, loading states, micro-interactions
**Why**: Professional feel
**Learn**: React Native Animated, gestures

#### Task 7.6: Testing & Bug Fixes
**What**: Comprehensive testing of all flows
**Why**: Catch edge cases
**Learn**: Testing strategies, debugging

### Testing Milestone 7
- [ ] All settings can be changed and persist
- [ ] Onboarding completes successfully
- [ ] Permissions are granted properly
- [ ] App feels smooth and polished
- [ ] No crashes in common flows

### Time Estimate: 1-1.5 hours

---

## Total Estimated Time
**6-8 hours** of focused development (can be split across multiple sessions)

---

## Development Principles

### Code Quality
- ✅ TypeScript for all new code
- ✅ Descriptive variable and function names
- ✅ Comments explaining "why", not "what"
- ✅ Small, focused functions (< 50 lines)
- ✅ Reusable components

### Testing Strategy
- ✅ Test each milestone independently
- ✅ Manual testing on real device/emulator
- ✅ Edge case testing (permissions denied, no apps, etc.)
- ✅ Performance testing (smooth 60fps)

### When to Ask Questions
- ❓ Unclear requirements
- ❓ Multiple valid approaches
- ❓ Architectural decisions
- ❓ Trade-offs between options

### When to Move Forward
- ✅ Milestone tests pass
- ✅ Code is clean and commented
- ✅ Feature works on device
- ✅ User confirms understanding

---

## Next Steps

We're currently at **Milestone 1: Foundation & Project Setup**.

Ready to start building? I'll guide you through each task with explanations.
