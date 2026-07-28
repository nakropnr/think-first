/**
 * App Lock Service (Milestone 5)
 * 
 * This service integrates with react-native-app-lock (or similar native modules)
 * to detect when protected apps are launched and trigger the lock screen.
 * 
 * ⚠️ IMPORTANT LIMITATIONS:
 * 
 * This functionality REQUIRES a native Android build. It CANNOT work in:
 * - Expo Go
 * - The web preview
 * - iOS Simulator (uses Screen Time API instead)
 * 
 * To use this in production:
 * 1. Click "Publish" in Emergent (top right)
 * 2. Deploy the app
 * 3. Generate an Android build
 * 4. Install on a real Android device
 * 5. User grants Accessibility Service permission
 * 6. User grants "Draw over other apps" permission
 * 
 * How it works (when in a native build):
 * - AccessibilityService monitors app launches
 * - When a protected app is detected, launches Think First's lock screen
 * - Lock screen appears as an overlay via SYSTEM_ALERT_WINDOW
 * - After correct answer, unlocks the app for the set duration
 * 
 * For preview/testing:
 * - Users can tap the "play" button on any protected app to simulate
 *   the lock screen and test the full flow.
 */

import { Platform } from 'react-native';

/**
 * Check if the required permissions are granted
 * 
 * In a real native build, this would check:
 * - AccessibilityService enabled
 * - SYSTEM_ALERT_WINDOW permission granted
 * - QUERY_ALL_PACKAGES permission
 */
export async function checkPermissions(): Promise<{
  accessibilityEnabled: boolean;
  overlayPermissionGranted: boolean;
  canDetectApps: boolean;
}> {
  // In preview mode, we return false for everything
  // In a native build, these would call actual permission-check APIs
  return {
    accessibilityEnabled: false,
    overlayPermissionGranted: false,
    canDetectApps: false,
  };
}

/**
 * Request required permissions from the user
 * 
 * In a real native build, this would:
 * 1. Open Android Accessibility Settings
 * 2. Guide user to enable Think First service
 * 3. Open overlay permission settings
 * 4. Return when user completes both
 */
export async function requestPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    console.warn('App detection only supported on Android');
    return false;
  }

  // Placeholder - in real build this would call native APIs
  console.log('[AppLockService] Permission request requires native build');
  return false;
}

/**
 * Start monitoring for protected app launches
 * 
 * Called when app starts, after permissions are granted.
 * The native service will call back to our JS code when it detects
 * a protected app being launched.
 */
export function startAppMonitoring(
  protectedPackages: string[],
  onAppLaunched: (packageName: string) => void
): () => void {
  console.log(
    '[AppLockService] Would monitor packages:',
    protectedPackages
  );
  console.log(
    '[AppLockService] App monitoring requires native build — see comments in app-lock.service.ts'
  );

  // Return cleanup function (no-op in preview)
  return () => {
    console.log('[AppLockService] Cleanup called');
  };
}

/**
 * Get list of installed apps on the device
 * 
 * In a native build, this queries the Android PackageManager.
 * In preview, we return an empty array (users use the Suggested Apps
 * or Custom Add flow instead).
 */
export async function getInstalledApps(): Promise<
  { name: string; packageName: string; icon: string | null }[]
> {
  if (Platform.OS !== 'android') {
    return [];
  }

  // In real build: use react-native-installed-apps or similar
  // For preview: return empty (users can add custom apps manually)
  return [];
}

/**
 * Launch a specific app by package name
 * 
 * Called after user solves the challenge to open the app they wanted.
 * In native build, this uses Android Intent to launch the app.
 */
export async function launchApp(packageName: string): Promise<boolean> {
  console.log(
    `[AppLockService] Would launch app: ${packageName} (requires native build)`
  );
  return false;
}

/**
 * Check if app monitoring is currently active
 */
export function isMonitoringActive(): boolean {
  return false; // Not active in preview
}
