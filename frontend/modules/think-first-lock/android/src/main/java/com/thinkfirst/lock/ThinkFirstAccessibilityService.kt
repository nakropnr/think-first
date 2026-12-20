package com.thinkfirst.lock

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.inputmethod.InputMethodManager
import java.util.Locale

/**
 * Intercepts foreground app launches for user-selected distracting apps.
 *
 * Privacy guarantee:
 * - Reads ONLY TYPE_WINDOW_STATE_CHANGED package names.
 * - canRetrieveWindowContent="false" (never accesses screen text or inputs).
 * - Evaluates lock rules locally from SharedPreferences with zero network calls.
 */
class ThinkFirstAccessibilityService : AccessibilityService() {

  companion object {
    @Volatile
    var isRunning: Boolean = false
      private set

    private const val INTERCEPT_DEBOUNCE_MS = 1200L
    private const val SCHEME = "thinkfirst"
  }

  private var lastInterceptedPackage: String? = null
  private var lastInterceptedAtMs: Long = 0L

  override fun onServiceConnected() {
    super.onServiceConnected()
    isRunning = true
  }

  override fun onUnbind(intent: Intent?): Boolean {
    isRunning = false
    return super.onUnbind(intent)
  }

  override fun onDestroy() {
    isRunning = false
    super.onDestroy()
  }

  override fun onInterrupt() {
    // No ongoing feedback/speech to interrupt
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
      return
    }

    val packageName = event.packageName?.toString()?.trim()?.lowercase(Locale.ROOT)
    if (packageName.isNullOrEmpty()) return

    // Infinite-loop prevention: never intercept Think First, SystemUI, Settings,
    // permission dialogs, default launcher, or active input-method keyboards (IME).
    if (isIgnoredPackage(packageName)) {
      return
    }

    val now = System.currentTimeMillis()
    val lockedRule = LockRuleStore.findLockedApp(this, packageName, now) ?: return

    // Debounce rapid duplicate window-state events for the same package
    if (
      lastInterceptedPackage == packageName &&
      now - lastInterceptedAtMs < INTERCEPT_DEBOUNCE_MS
    ) {
      return
    }
    lastInterceptedPackage = packageName
    lastInterceptedAtMs = now

    launchLockScreen(lockedRule.appId, packageName)
  }

  private fun isIgnoredPackage(packageName: String): Boolean {
    val selfPackage = applicationContext.packageName.lowercase(Locale.ROOT)
    if (packageName == selfPackage) return true

    if (
      packageName == "android" ||
      packageName == "com.android.systemui" ||
      packageName.startsWith("com.android.settings") ||
      packageName == "com.android.permissioncontroller" ||
      packageName == "com.google.android.permissioncontroller"
    ) {
      return true
    }

    val defaultHome = getDefaultHomePackage()
    if (defaultHome != null && packageName == defaultHome) {
      return true
    }

    if (getImePackages().contains(packageName)) {
      return true
    }

    return false
  }

  private fun getDefaultHomePackage(): String? {
    return try {
      val homeIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
      val resolveInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        packageManager.resolveActivity(
          homeIntent,
          PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_DEFAULT_ONLY.toLong()),
        )
      } else {
        @Suppress("DEPRECATION")
        packageManager.resolveActivity(homeIntent, PackageManager.MATCH_DEFAULT_ONLY)
      }
      resolveInfo?.activityInfo?.packageName?.lowercase(Locale.ROOT)
    } catch (_: Exception) {
      null
    }
  }

  private fun getImePackages(): Set<String> {
    val packages = mutableSetOf<String>()
    try {
      val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
      imm?.enabledInputMethodList?.forEach { info ->
        info.packageName?.lowercase(Locale.ROOT)?.let { packages.add(it) }
      }
    } catch (_: Exception) {
      // Ignore if IME service cannot be queried
    }

    try {
      val defaultIme = Settings.Secure.getString(
        contentResolver,
        Settings.Secure.DEFAULT_INPUT_METHOD,
      )
      val pkg = defaultIme?.substringBefore('/')?.trim()?.lowercase(Locale.ROOT)
      if (!pkg.isNullOrEmpty()) {
        packages.add(pkg)
      }
    } catch (_: Exception) {
      // Ignore settings read errors
    }

    return packages
  }

  private fun launchLockScreen(appId: String, targetPackage: String) {
    val uri = Uri.Builder()
      .scheme(SCHEME)
      .authority("lock-screen")
      .appendQueryParameter("appId", appId)
      .appendQueryParameter("targetPackage", targetPackage)
      .build()

    val intent = Intent(Intent.ACTION_VIEW, uri).apply {
      setPackage(applicationContext.packageName)
      addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_SINGLE_TOP or
          Intent.FLAG_ACTIVITY_CLEAR_TOP,
      )
    }

    try {
      startActivity(intent)
    } catch (_: Exception) {
      // Avoid crashing the AccessibilityService if the activity cannot be launched
    }
  }
}
