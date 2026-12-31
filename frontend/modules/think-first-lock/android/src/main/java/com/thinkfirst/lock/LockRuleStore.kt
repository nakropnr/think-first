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

data class ScheduleWindow(
  val enabled: Boolean,
  val startMinutes: Int,
  val endMinutes: Int,
) {
  fun isWithin(nowMs: Long): Boolean {
    if (!enabled) return true

    val start = ((startMinutes % 1440) + 1440) % 1440
    val end = ((endMinutes % 1440) + 1440) % 1440
    if (start == end) return true

    val cal = Calendar.getInstance().apply { timeInMillis = nowMs }
    val currentMinutes = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)

    return if (start < end) {
      currentMinutes in start until end
    } else {
      currentMinutes >= start || currentMinutes < end
    }
  }
}

/**
 * Synchronous SharedPreferences store with an in-memory snapshot cache for
 * protected-app rules and schedule.
 *
 * Hydrates lazily on cold process start and refreshes atomically on syncRules /
 * syncSchedule, so ThinkFirstMonitorService's 450ms poll loop performs O(1)
 * memory lookups with zero repeated SharedPreferences reads or JSON parsing.
 */
object LockRuleStore {
  private const val PREFS_NAME = "think_first_lock_rules"
  private const val KEY_RULES_JSON = "protected_rules_json"
  private const val KEY_SCHEDULE_JSON = "protection_schedule_json"

  private val DEFAULT_SCHEDULE = ScheduleWindow(
    enabled = false,
    startMinutes = 0,
    endMinutes = 0,
  )

  @Volatile
  private var cachedRules: Map<String, LockRule>? = null

  @Volatile
  private var cachedSchedule: ScheduleWindow? = null

  /**
   * Persist serialized package rules synchronously via commit() and refresh
   * the in-memory cache so unlockUntil is guaranteed visible before app launch.
   */
  fun syncRules(context: Context, rulesJson: String): Boolean {
    val parsed = parseRules(rulesJson)
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val saved = prefs.edit().putString(KEY_RULES_JSON, rulesJson).commit()
    if (saved) {
      cachedRules = parsed
    }
    return saved
  }

  /**
   * Persist optional protection schedule ({ enabled, startMinutes, endMinutes }) synchronously
   * and refresh the in-memory cache.
   */
  fun syncSchedule(context: Context, scheduleJson: String): Boolean {
    val parsed = parseSchedule(scheduleJson)
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val saved = prefs.edit().putString(KEY_SCHEDULE_JSON, scheduleJson).commit()
    if (saved) {
      cachedSchedule = parsed
    }
    return saved
  }

  /**
   * Returns true if at least one app is currently marked isProtected = true.
   */
  fun hasProtectedApps(context: Context): Boolean {
    return getRules(context).values.any { it.isProtected }
  }

  /**
   * Check whether local wall-clock time falls inside the active schedule.
   */
  fun isWithinSchedule(context: Context, nowMs: Long = System.currentTimeMillis()): Boolean {
    return getSchedule(context).isWithin(nowMs)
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

    val rule = getRules(context)[normalizedPackage] ?: return null
    if (!rule.isProtected) return null

    if (rule.unlockUntil != null && rule.unlockUntil > nowMs) {
      return null
    }

    return rule
  }

  private fun getRules(context: Context): Map<String, LockRule> {
    cachedRules?.let { return it }

    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val rawJson = prefs.getString(KEY_RULES_JSON, null)
    val loaded = if (rawJson == null) {
      emptyMap()
    } else {
      try {
        parseRules(rawJson)
      } catch (_: Exception) {
        emptyMap()
      }
    }
    cachedRules = loaded
    return loaded
  }

  private fun getSchedule(context: Context): ScheduleWindow {
    cachedSchedule?.let { return it }

    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val rawSchedule = prefs.getString(KEY_SCHEDULE_JSON, null)
    val loaded = if (rawSchedule == null) {
      DEFAULT_SCHEDULE
    } else {
      try {
        parseSchedule(rawSchedule)
      } catch (_: Exception) {
        DEFAULT_SCHEDULE
      }
    }
    cachedSchedule = loaded
    return loaded
  }

  private fun parseRules(rulesJson: String): Map<String, LockRule> {
    val root = JSONObject(rulesJson)
    val map = HashMap<String, LockRule>()
    val keys = root.keys()

    while (keys.hasNext()) {
      val rawKey = keys.next()
      val normalizedPackage = rawKey.trim().lowercase(Locale.ROOT)
      if (normalizedPackage.isEmpty()) continue

      val entry = root.optJSONObject(rawKey) ?: continue
      val appId = entry.optString("appId", "").trim()
      if (appId.isEmpty()) continue

      val isProtected = entry.optBoolean("isProtected", false)
      val unlockUntil: Long? = if (entry.isNull("unlockUntil")) {
        null
      } else {
        val parsed = entry.optLong("unlockUntil", 0L)
        if (parsed > 0L) parsed else null
      }

      map[normalizedPackage] = LockRule(
        appId = appId,
        packageName = normalizedPackage,
        isProtected = isProtected,
        unlockUntil = unlockUntil,
      )
    }

    return map
  }

  private fun parseSchedule(scheduleJson: String): ScheduleWindow {
    val obj = JSONObject(scheduleJson)
    return ScheduleWindow(
      enabled = obj.optBoolean("enabled", false),
      startMinutes = obj.optInt("startMinutes", 0),
      endMinutes = obj.optInt("endMinutes", 0),
    )
  }
}
