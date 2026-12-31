package com.thinkfirst.lock

import java.util.Locale

data class InterceptDecision(
  val appId: String,
  val targetPackage: String,
)

/**
 * Pure foreground interception policy separated from Android's Service lifecycle.
 *
 * Tracks the active foreground package, applies loop-prevention ignore rules
 * (self, system UI, settings, permission controller, default launcher, IMEs),
 * resets debounce on returning to ignored packages, and decides when a
 * locked Protected App should trigger the lock screen.
 */
class InterceptPolicy(
  private val interceptDebounceMs: Long = 1_500L,
) {
  var currentForegroundPackage: String? = null
    private set

  var lastProcessedEventTimeMs: Long = 0L
    private set

  private var lastInterceptedPackage: String? = null
  private var lastInterceptedAtMs: Long = 0L

  fun resetEventWatermark() {
    lastProcessedEventTimeMs = 0L
  }

  fun isIgnoredPackage(
    rawPackageName: String,
    selfPackage: String,
    defaultHomePackage: String?,
    imePackages: Set<String>,
  ): Boolean {
    val packageName = rawPackageName.trim().lowercase(Locale.ROOT)
    if (packageName.isEmpty()) return true
    if (packageName == selfPackage.lowercase(Locale.ROOT)) return true

    if (
      packageName == "android" ||
      packageName == "com.android.systemui" ||
      packageName.startsWith("com.android.settings") ||
      packageName == "com.android.permissioncontroller" ||
      packageName == "com.google.android.permissioncontroller"
    ) {
      return true
    }

    if (defaultHomePackage != null && packageName == defaultHomePackage.lowercase(Locale.ROOT)) {
      return true
    }

    if (imePackages.contains(packageName)) {
      return true
    }

    return false
  }

  fun evaluate(
    latestEventPackage: String?,
    latestEventTimestampMs: Long,
    nowMs: Long,
    selfPackage: String,
    defaultHomePackage: String?,
    imePackages: Set<String>,
    lookupLockedRule: (packageName: String, nowMs: Long) -> LockRule?,
  ): InterceptDecision? {
    val normalizedEventPkg = latestEventPackage?.trim()?.lowercase(Locale.ROOT)
    if (!normalizedEventPkg.isNullOrEmpty() && latestEventTimestampMs > lastProcessedEventTimeMs) {
      currentForegroundPackage = normalizedEventPkg
      lastProcessedEventTimeMs = latestEventTimestampMs

      // Once user transitions to Think First or Home, allow immediate re-intercept on re-launch
      if (isIgnoredPackage(normalizedEventPkg, selfPackage, defaultHomePackage, imePackages)) {
        lastInterceptedPackage = null
      }
    }

    val activePackage = currentForegroundPackage ?: return null
    if (isIgnoredPackage(activePackage, selfPackage, defaultHomePackage, imePackages)) {
      return null
    }

    val lockedRule = lookupLockedRule(activePackage, nowMs) ?: return null

    if (
      lastInterceptedPackage == activePackage &&
      nowMs - lastInterceptedAtMs < interceptDebounceMs
    ) {
      return null
    }

    lastInterceptedPackage = activePackage
    lastInterceptedAtMs = nowMs
    return InterceptDecision(
      appId = lockedRule.appId,
      targetPackage = activePackage,
    )
  }
}
