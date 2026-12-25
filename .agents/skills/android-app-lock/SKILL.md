---
name: android-app-lock
description: >-
  Guides native Android app-launch interception, installed-app enumeration, and
  permission flows for Think First (Milestone 5). Use this skill whenever working
  on frontend/src/services/app-lock.service.ts, Expo Config Plugins, Android
  UsageStats / overlay / Foreground Service permissions, or building and testing
  real app-blocking on an Android emulator or physical device.
---

# Android App Lock (Milestone 5 Runbook)

Implements real Android app interception for **Think First** using **`UsageStatsManager` + `specialUse` Foreground Service + `SYSTEM_ALERT_WINDOW`** (with **zero `AccessibilityService` usage** so banking/finance apps continue working normally) while preserving safe fallbacks on Web, iOS, and Expo Go.

## 1. Non-Negotiable Architecture Rules

1. **Never hand-edit `frontend/android/` without a Config Plugin or local Expo Module.**
   - `npx expo prebuild --clean` regenerates `frontend/android/`. Put Kotlin code inside a local Expo Module (`frontend/modules/think-first-lock/`) and manifest changes in an Expo Config Plugin registered in `frontend/app.json`.
2. **Do NOT add `AccessibilityService` / `BIND_ACCESSIBILITY_SERVICE`.**
   - Banking and finance apps refuse to run when third-party Accessibility Services are active, and Google Play Protect flags sideloaded Accessibility APKs. Always use `PACKAGE_USAGE_STATS` + `SYSTEM_ALERT_WINDOW` + `ThinkFirstMonitorService`.
3. **Preserve Web & Expo Go fallback.**
   - `frontend/src/services/app-lock.service.ts` must guard native module imports (`Platform.OS === 'android'` + optional module resolution). When running in Web or Expo Go, `checkPermissions()` must resolve all flags to `false` without throwing so the manual `▶️` test button in `apps.tsx` keeps working.
4. **Evaluate lock state natively (do not rely on a sleeping JS thread).**
   - Sync protected package rules (`packageName -> { appId, isProtected, unlockUntil }`) and schedule from stores into Android `SharedPreferences` (`LockRuleStore.kt`).
   - Inside `ThinkFirstMonitorService`, check `SharedPreferences` synchronously in Kotlin (<5ms) while screen is ON, and pause polling on `ACTION_SCREEN_OFF`.

## 2. Android Manifest & Google Play Policy Guardrails

- **Prefer `<queries>` launcher intent over `QUERY_ALL_PACKAGES`:**
  To list user-launchable apps without triggering Google Play's `QUERY_ALL_PACKAGES` restriction, declare in `AndroidManifest.xml` via Config Plugin + module manifest:
  ```xml
  <queries>
    <intent>
      <action android:name="android.intent.action.MAIN" />
      <category android:name="android.intent.category.LAUNCHER" />
    </intent>
  </queries>
  ```
- **Android 14+ Foreground Service (`specialUse`)**:
  Declare `FOREGROUND_SERVICE` + `FOREGROUND_SERVICE_SPECIAL_USE`, set `android:foregroundServiceType="specialUse"` on `ThinkFirstMonitorService`, include `<property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" ... />`, and call `startForeground(id, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)` on API 34+.
- **2-Step In-App Permission Setup**:
  Guide users through `AppLockSetupModal` to grant:
  1. **Usage Access** (`Settings.ACTION_USAGE_ACCESS_SETTINGS` — `PACKAGE_USAGE_STATS`)
  2. **Display Over Other Apps** (`Settings.ACTION_MANAGE_OVERLAY_PERMISSION` — `SYSTEM_ALERT_WINDOW`, required on Android 10+ to launch the lock screen Activity from a service).

## 3. Infinite-Loop Prevention Checklist

When `ThinkFirstMonitorService` detects a foreground package via `UsageEvents` (`ACTIVITY_RESUMED`), **ignore** it if ANY of the following hold:
- `packageName == applicationContext.packageName` (Think First itself, e.g., `com.thinkfirst.focus`)
- `packageName == "android"`, `"com.android.systemui"`, `"com.android.permissioncontroller"`, `"com.google.android.permissioncontroller"`, or `packageName.startsWith("com.android.settings")`
- `packageName` belongs to the current default home launcher or active input-method keyboard (IME) — otherwise the user cannot type their math answer on the lock screen!
- `isProtected == false`, outside active schedule, or `unlockUntil > System.currentTimeMillis()`

## 4. Interception & Unlock Handoff Flow

1. **Intercept**: When a locked package is detected, launch `MainActivity` (`launchMode="singleTask"`) with deep-link URI `thinkfirst://lock-screen?appId=<id>&targetPackage=<pkg>`.
2. **Solve & Unlock**: In `frontend/app/lock-screen.tsx`:
   - `unlockApp(app.id, settings.unlockDuration)` updates Zustand → syncs `unlockUntil` to native `SharedPreferences` **before** launching the target app.
   - If `targetPackage` param is present and native module is available, call `AppLockService.launchApp(targetPackage)` (`PackageManager.getLaunchIntentForPackage`); otherwise call `router.back()`.
3. **Abandon / Cooldown**: If the user taps Close (`X`), presses Android Back in native mode, or enters cooldown, navigate to the Android Home launcher (`Intent.ACTION_MAIN` + `Intent.CATEGORY_HOME`) rather than returning into the blocked app!

## 5. Build & Verification Workflow

1. Build Android APK via EAS Cloud Build (`npm --prefix frontend run build:android:preview`) or locally (`npx expo run:android`).
2. Verify autolinking discovers `think-first-lock`:
   `node frontend/node_modules/expo-modules-autolinking/bin/expo-modules-autolinking.js search --platform android --project-root frontend --json`
3. Verify on Android device:
   - Open `Apps` → tap `Set Up Protection` → grant **Usage Access** and **Display Over Other Apps**.
   - Toggle protection ON for a test app (e.g., Chrome or YouTube).
   - Launch the protected app → confirm Think First's lock screen intercepts within ~500ms and soft keyboard opens cleanly without re-triggering a loop.
   - Open a banking/finance app → confirm no Accessibility Service warning appears.
   - Solve the math problem → confirm target app opens and re-locks automatically when `unlockDuration` expires.
4. Re-run `npm --prefix frontend run typecheck`, `npm --prefix frontend run lint`, and `npm --prefix frontend test` to confirm all JS/TS checks pass.
