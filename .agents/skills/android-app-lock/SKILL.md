---
name: android-app-lock
description: >-
  Guides native Android app-launch interception, installed-app enumeration, and
  permission flows for Think First (Milestone 5). Use this skill whenever working
  on frontend/src/services/app-lock.service.ts, Expo Config Plugins, Android
  AccessibilityService / UsageStats / overlay permissions, or building and testing
  real app-blocking on an Android emulator or physical device.
---

# Android App Lock (Milestone 5 Runbook)

Implements real Android app interception for **Think First** while preserving safe fallbacks on Web, iOS, and Expo Go.

## 1. Non-Negotiable Architecture Rules

1. **Never hand-edit `frontend/android/` without a Config Plugin or local Expo Module.**
   - `npx expo prebuild --clean` regenerates `frontend/android/`. Put Kotlin code inside a local Expo Module (`frontend/modules/think-first-lock/`) and manifest changes in an Expo Config Plugin registered in `frontend/app.json`.
2. **Preserve Web & Expo Go fallback.**
   - `frontend/src/services/app-lock.service.ts` must guard native module imports (`Platform.OS === 'android'` + optional module resolution). When running in Web or Expo Go, `checkPermissions()` must resolve all flags to `false` without throwing so the manual `▶️` test button in `apps.tsx` keeps working.
3. **Evaluate lock state natively (do not rely on a sleeping JS thread).**
   - Sync protected package rules (`packageName -> { appId, isProtected, unlockUntil }`) from `useAppsStore` into Android `SharedPreferences`.
   - Inside `AccessibilityService.onAccessibilityEvent`, check `SharedPreferences` synchronously in Kotlin (<5ms) so interception still works when React Native's JS runtime is backgrounded or killed.

## 2. Android Manifest & Google Play Policy Guardrails

- **Prefer `<queries>` launcher intent over `QUERY_ALL_PACKAGES`:**
  To list user-launchable apps without triggering Google Play's `QUERY_ALL_PACKAGES` restriction, declare in `AndroidManifest.xml` via Config Plugin:
  ```xml
  <queries>
    <intent>
      <action android:name="android.intent.action.MAIN" />
      <category android:name="android.intent.category.LAUNCHER" />
    </intent>
  </queries>
  ```
- **Accessibility Service prominent disclosure:**
  Before linking the user to `Settings.ACTION_ACCESSIBILITY_SETTINGS`, show an in-app disclosure screen stating *what* event is read (`TYPE_WINDOW_STATE_CHANGED` package name only), *why* (to display the Think First math challenge when a user-selected app opens), and that *no screen text, passwords, or personal data are collected or transmitted*.

## 3. Infinite-Loop Prevention Checklist

When `TYPE_WINDOW_STATE_CHANGED` fires for `packageName`, **ignore** the event if ANY of the following hold:
- `packageName == "com.thinkfirst.app"` (Think First itself)
- `packageName == "com.android.systemui"` or `packageName.startsWith("com.android.settings")`
- `packageName` belongs to the current default home launcher or active input-method keyboard (IME) — otherwise the user cannot type their math answer on the lock screen!
- `isProtected == false` or `unlockUntil > System.currentTimeMillis()`

## 4. Interception & Unlock Handoff Flow

1. **Intercept**: When a locked package is detected, launch `MainActivity` (`launchMode="singleTask"`) with deep-link URI `thinkfirst://lock-screen?appId=<id>&targetPackage=<pkg>` (or kick user to home first if dismissing back).
2. **Solve & Unlock**: In `frontend/app/lock-screen.tsx`:
   - `unlockApp(app.id, settings.unlockDuration)` updates Zustand → syncs `unlockUntil` to native `SharedPreferences` **before** launching the target app.
   - If `targetPackage` param is present and native module is available, call `AppLockService.launchApp(targetPackage)` (`PackageManager.getLaunchIntentForPackage`); otherwise call `router.back()`.
3. **Abandon / Cooldown**: If the user taps Close (`X`), presses Android Back in native mode, or enters cooldown, navigate to the Android Home launcher (`Intent.ACTION_MAIN` + `Intent.CATEGORY_HOME`) rather than returning into the blocked app!

## 5. Build & Verification Workflow

Use the `android-cli` and `android-device-hub` skills when verifying on an emulator or device:

1. Check connected devices / AVDs: `adb devices` or `android emulator list`.
2. Generate native project and install dev build:
   `npx expo run:android` (from `frontend/`, outside sandbox if Gradle needs network/SDK).
3. Verify with `android layout --device <serial> --pretty` and `adb`:
   - Grant Accessibility permission via the in-app setup flow.
   - Toggle protection ON for a test app (e.g., Chrome or YouTube).
   - Launch the protected app → confirm Think First's lock screen intercepts within 500ms and soft keyboard opens cleanly without re-triggering a loop.
   - Solve the math problem → confirm target app opens and stays accessible until `unlockDuration` expires.
4. Re-run `npm --prefix frontend run typecheck`, `npm --prefix frontend run lint`, and `npm --prefix frontend test` to confirm Web/JS checks remain green.
