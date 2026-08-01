/**
 * App Lock Service — PREVIEW-ONLY STUB (Milestone 5 Roadmap)
 * 
 * ⚠️ THIS SERVICE IS INTENTIONALLY A NO-OP STUB ⚠️
 * 
 * This file is a placeholder documenting the Milestone 5 roadmap.
 * The current MVP does NOT ship with automatic app detection.
 * 
 * WHAT THE MVP CURRENTLY SHIPS (WORKS TODAY):
 * ✅ Math challenge lock screen (via manual "▶️ Test Lock" button on each app)
 * ✅ 3 difficulty levels with random problem generation
 * ✅ Per-app unlock timers with real-time countdown
 * ✅ Cooldown after failed attempts
 * ✅ Motivational dashboard with statistics
 * ✅ Onboarding, settings, protected apps management
 * 
 * WHAT'S ROADMAPPED FOR FUTURE (M5 — REQUIRES NATIVE BUILD):
 * ❌ Detecting when other apps (Instagram, TikTok, etc.) are opened
 * ❌ Overlaying the lock screen on top of those apps
 * ❌ Auto-launching the target app after correct answer
 * ❌ Enumerating installed apps from PackageManager
 * 
 * To implement M5 you would need to:
 *   1. Install `react-native-app-lock` (or write a custom native module)
 *   2. Add these Android permissions to app.json:
 *      - BIND_ACCESSIBILITY_SERVICE
 *      - SYSTEM_ALERT_WINDOW
 *      - QUERY_ALL_PACKAGES
 *      - PACKAGE_USAGE_STATS
 *   3. Add a config plugin to register the AccessibilityService in AndroidManifest.xml
 *   4. Wire the AccessibilityService callbacks to launch this app's lock screen route
 *   5. Prepare Play Store review documentation justifying accessibility usage
 *   6. Test on a real device (Expo Go CANNOT run these permissions)
 * 
 * Until then, users get the FULL challenge experience by tapping the
 * "▶️ Test Lock" button next to each app in the Apps tab.
 */

/**
 * Placeholder: always reports capabilities as unavailable.
 * The Apps screen and Home dashboard read this to decide whether
 * to show the "▶️ Test Lock" manual trigger vs. relying on auto-detection.
 */
export async function checkPermissions(): Promise<{
  accessibilityEnabled: boolean;
  overlayPermissionGranted: boolean;
  canDetectApps: boolean;
}> {
  return {
    accessibilityEnabled: false,
    overlayPermissionGranted: false,
    canDetectApps: false,
  };
}

/**
 * Placeholder: intentionally does nothing.
 */
export function isMonitoringActive(): boolean {
  return false;
}
