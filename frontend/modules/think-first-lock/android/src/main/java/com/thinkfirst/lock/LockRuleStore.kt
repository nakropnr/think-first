package com.thinkfirst.lock

import android.content.Context
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

data class LockRule(
  val appId: String,
  val packageName: String,
  val isProtected: Boolean,
  val unlockUntil: Long?,
)

/**
 * Synchronous SharedPreferences store for protected-app rules and schedule.
 *
 * Read directly from ThinkFirstMonitorService's foreground poll loop
 * so interception works reliably (<5ms) even when the React Native JS
 * runtime is backgrounded or killed.
 */
object LockRuleStore {
  private const val PREFS_NAME = "think_first_lock_rules"
  private const val KEY_RULES_JSON = "protected_rules_json"
  private const val KEY_SCHEDULE_JSON = "protection_schedule_json"

  /**
   * Persist serialized package rules synchronously via commit() so
   * unlockUntil is guaranteed visible before launching a target app.
   */
  fun syncRules(context: Context, rulesJson: String): Boolean {
    // Validate JSON structure before overwriting persisted rules
    JSONObject(rulesJson)
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    return prefs.edit().putString(KEY_RULES_JSON, rulesJson).commit()
  }

  /**
   * Persist optional protection schedule ({ enabled, startMinutes, endMinutes }) synchronously.
   */
  fun syncSchedule(context: Context, scheduleJson: String): Boolean {
    JSONObject(scheduleJson)
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    return prefs.edit().putString(KEY_SCHEDULE_JSON, scheduleJson).commit()
  }

  /**
   * Returns true if at least one app is currently marked isProtected = true.
   */
  fun hasProtectedApps(context: Context): Boolean {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val rawJson = prefs.getString(KEY_RULES_JSON, null) ?: return false

    val root = try {
      JSONObject(rawJson)
    } catch (_: Exception) {
      return false
    }

    val keys = root.keys()
    while (keys.hasNext()) {
      val key = keys.next()
      val entry = root.optJSONObject(key)
      if (entry != null && entry.optBoolean("isProtected", false)) {
        return true
      }
    }
    return false
  }

  /**
   * Check whether local wall-clock time falls inside the active schedule.
   * Returns true if no schedule is configured or if schedule.enabled == false.
   */
  fun isWithinSchedule(context: Context, nowMs: Long = System.currentTimeMillis()): Boolean {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val rawSchedule = prefs.getString(KEY_SCHEDULE_JSON, null) ?: return true

    val schedule = try {
      JSONObject(rawSchedule)
    } catch (_: Exception) {
      return true
    }

    if (!schedule.optBoolean("enabled", false)) return true

    val start = ((schedule.optInt("startMinutes", 0) % 1440) + 1440) % 1440
    val end = ((schedule.optInt("endMinutes", 0) % 1440) + 1440) % 1440
    if (start == end) return true

    val cal = Calendar.getInstance().apply { timeInMillis = nowMs }
    val currentMinutes = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)

    return if (start < end) {
      currentMinutes in start until end
    } else {
      currentMinutes >= start || currentMinutes < end
    }
  }

  /**
   * Look up a package and return its LockRule ONLY if the schedule is active,
   * the app is protected, and it is NOT inside an active unlock window.
   */
  fun findLockedApp(
    context: Context,
    rawPackageName: String,
    nowMs: Long = System.currentTimeMillis(),
  ): LockRule? {
    if (!isWithinSchedule(context, nowMs)) return null

    val normalizedPackage = rawPackageName.trim().lowercase(Locale.ROOT)
    if (normalizedPackage.isEmpty()) return null

    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val rawJson = prefs.getString(KEY_RULES_JSON, null) ?: return null

    val root = try {
      JSONObject(rawJson)
    } catch (_: Exception) {
      return null
    }

    val entry = root.optJSONObject(normalizedPackage) ?: return null
    val isProtected = entry.optBoolean("isProtected", false)
    if (!isProtected) return null

    val unlockUntil: Long? = if (entry.isNull("unlockUntil")) {
      null
    } else {
      val parsed = entry.optLong("unlockUntil", 0L)
      if (parsed > 0L) parsed else null
    }

    if (unlockUntil != null && unlockUntil > nowMs) {
      return null
    }

    val appId = entry.optString("appId", "").trim()
    if (appId.isEmpty()) return null

    return LockRule(
      appId = appId,
      packageName = normalizedPackage,
      isProtected = true,
      unlockUntil = unlockUntil,
    )
  }
}
