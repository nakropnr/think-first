const { withAndroidManifest } = require('@expo/config-plugins');

const MAIN_ACTION = 'android.intent.action.MAIN';
const LAUNCHER_CATEGORY = 'android.intent.category.LAUNCHER';

const REQUIRED_PERMISSIONS = [
  {
    name: 'android.permission.PACKAGE_USAGE_STATS',
    toolsIgnore: 'ProtectedPermissions',
  },
  { name: 'android.permission.SYSTEM_ALERT_WINDOW' },
  { name: 'android.permission.FOREGROUND_SERVICE' },
  { name: 'android.permission.FOREGROUND_SERVICE_SPECIAL_USE' },
  { name: 'android.permission.POST_NOTIFICATIONS' },
  { name: 'android.permission.RECEIVE_BOOT_COMPLETED' },
];

function hasLauncherQuery(queriesList) {
  return queriesList.some((queriesEntry) => {
    const intents = Array.isArray(queriesEntry.intent) ? queriesEntry.intent : [];
    return intents.some((intent) => {
      const actions = Array.isArray(intent.action) ? intent.action : [];
      const categories = Array.isArray(intent.category) ? intent.category : [];
      const hasMain = actions.some((a) => a?.$?.['android:name'] === MAIN_ACTION);
      const hasLauncher = categories.some(
        (c) => c?.$?.['android:name'] === LAUNCHER_CATEGORY
      );
      return hasMain && hasLauncher;
    });
  });
}

function ensurePermission(manifest, { name, toolsIgnore }) {
  if (!Array.isArray(manifest['uses-permission'])) {
    manifest['uses-permission'] = [];
  }

  const existing = manifest['uses-permission'].find(
    (entry) => entry?.$?.['android:name'] === name
  );
  if (existing) {
    if (toolsIgnore && existing.$) {
      existing.$['tools:ignore'] = toolsIgnore;
    }
    return;
  }

  const attrs = { 'android:name': name };
  if (toolsIgnore) {
    attrs['tools:ignore'] = toolsIgnore;
  }
  manifest['uses-permission'].push({ $: attrs });
}

/**
 * Expo Config Plugin for Think First Android App Lock (Milestone 5).
 *
 * Ensures generated AndroidManifest.xml remains reproducible across
 * `npx expo prebuild --clean`:
 * 1. Mirrors UsageStats + Overlay + Foreground Service permissions explicitly
 *    in the main app manifest (zero AccessibilityService usage).
 * 2. Declares `<queries>` launcher intent (avoids QUERY_ALL_PACKAGES).
 * 3. Sets `MainActivity` to `android:launchMode="singleTask"` so
 *    ThinkFirstMonitorService deep links reuse the single activity cleanly.
 */
function withThinkFirstLock(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;

    // 1. Ensure xmlns:tools + required permissions in main app manifest
    if (!manifest.$) {
      manifest.$ = {};
    }
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }
    for (const perm of REQUIRED_PERMISSIONS) {
      ensurePermission(manifest, perm);
    }

    // 2. Add <queries> launcher intent if not already present
    if (!Array.isArray(manifest.queries)) {
      manifest.queries = [];
    }

    if (!hasLauncherQuery(manifest.queries)) {
      const targetQueries = manifest.queries[0] || {};
      if (!manifest.queries[0]) {
        manifest.queries.push(targetQueries);
      }
      if (!Array.isArray(targetQueries.intent)) {
        targetQueries.intent = [];
      }
      targetQueries.intent.push({
        action: [{ $: { 'android:name': MAIN_ACTION } }],
        category: [{ $: { 'android:name': LAUNCHER_CATEGORY } }],
      });
    }

    // 3. Ensure MainActivity uses singleTask launchMode
    const application = Array.isArray(manifest.application)
      ? manifest.application[0]
      : null;
    if (application && Array.isArray(application.activity)) {
      const mainActivity = application.activity.find((activity) => {
        const name = activity?.$?.['android:name'];
        return name === '.MainActivity' || name?.endsWith('.MainActivity');
      });
      if (mainActivity && mainActivity.$) {
        mainActivity.$['android:launchMode'] = 'singleTask';
      }
    }

    return modConfig;
  });
}

module.exports = withThinkFirstLock;
