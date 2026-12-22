const { withAndroidManifest } = require('@expo/config-plugins');

const MAIN_ACTION = 'android.intent.action.MAIN';
const LAUNCHER_CATEGORY = 'android.intent.category.LAUNCHER';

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

/**
 * Expo Config Plugin for Think First Android App Lock (Milestone 5).
 *
 * Ensures generated AndroidManifest.xml remains reproducible across
 * `npx expo prebuild --clean`:
 * 1. Declares `<queries>` launcher intent (avoids QUERY_ALL_PACKAGES).
 * 2. Sets `MainActivity` to `android:launchMode="singleTask"` so
 *    ThinkFirstMonitorService deep links reuse the single activity cleanly.
 *
 * Note: UsageStats + Overlay + Foreground Service permissions and
 * ThinkFirstMonitorService are declared in the local `think-first-lock`
 * Android library manifest and merged automatically by Gradle (with zero
 * AccessibilityService usage, keeping banking/finance apps unaffected).
 */
function withThinkFirstLock(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;

    // 1. Add <queries> launcher intent if not already present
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

    // 2. Ensure MainActivity uses singleTask launchMode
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
