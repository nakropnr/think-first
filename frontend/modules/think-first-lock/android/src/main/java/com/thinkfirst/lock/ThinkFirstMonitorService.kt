package com.thinkfirst.lock

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import java.util.Locale

/**
 * Lightweight Foreground Service that detects protected foreground apps via
 * Android's UsageStatsManager (no AccessibilityService required).
 *
 * Benefits:
 * - Fully compatible with banking and finance apps (does not use AccessibilityService).
 * - Automatically pauses polling when the screen turns off to minimize battery impact.
 * - Re-locks an app automatically as soon as its timed unlock window expires.
 * - Evaluates all rules offline from SharedPreferences with zero network calls.
 */
class ThinkFirstMonitorService : Service() {

  companion object {
    @Volatile
    var isRunning: Boolean = false
      private set

    private const val CHANNEL_ID = "think_first_protection_channel"
    private const val NOTIFICATION_ID = 1042
    private const val POLL_INTERVAL_MS = 450L
    private const val INITIAL_LOOKBACK_MS = 60_000L
    private const val EVENT_OVERLAP_MS = 1_000L
    private const val INTERCEPT_DEBOUNCE_MS = 1_500L
    private const val SYSTEM_CACHE_TTL_MS = 30_000L
    private const val SCHEME = "thinkfirst"

    // UsageEvents.Event.ACTIVITY_RESUMED (API 29+) == MOVE_TO_FOREGROUND (API 21+) == 1
    private const val EVENT_ACTIVITY_RESUMED = 1

    fun start(context: Context): Boolean {
      if (!LockPermissions.canMonitorApps(context)) {
        return false
      }
      val appCtx = context.applicationContext
      val intent = Intent(appCtx, ThinkFirstMonitorService::class.java)
      return try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          appCtx.startForegroundService(intent)
        } else {
          appCtx.startService(intent)
        }
        true
      } catch (_: Exception) {
        false
      }
    }

    fun stop(context: Context): Boolean {
      val appCtx = context.applicationContext
      val intent = Intent(appCtx, ThinkFirstMonitorService::class.java)
      return try {
        appCtx.stopService(intent)
        true
      } catch (_: Exception) {
        false
      }
    }

    /**
     * Keep the service running only while permissions are granted AND at least
     * one protected app is configured.
     */
    fun syncServiceState(context: Context): Boolean {
      val shouldRun = LockPermissions.canMonitorApps(context) &&
        LockRuleStore.hasProtectedApps(context)
      return if (shouldRun) {
        if (isRunning) true else start(context)
      } else {
        if (isRunning) stop(context) else false
      }
    }
  }

  private val handler = Handler(Looper.getMainLooper())
  private var isPolling = false
  private var isScreenInteractive = true

  private var currentForegroundPackage: String? = null
  private var lastProcessedEventTimeMs: Long = 0L
  private var lastInterceptedPackage: String? = null
  private var lastInterceptedAtMs: Long = 0L

  // Cached launcher + IME package lookups so 450ms ticks stay sub-millisecond
  private var cachedDefaultHome: String? = null
  private var cachedImePackages: Set<String> = emptySet()
  private var systemCacheUpdatedAtMs: Long = 0L

  private val pollRunnable = object : Runnable {
    override fun run() {
      if (!isPolling) return

      try {
        checkForegroundApp()
      } catch (_: Exception) {
        // Keep service resilient against transient OEM UsageStatsManager errors
      }

      if (isPolling && isScreenInteractive) {
        handler.postDelayed(this, POLL_INTERVAL_MS)
      }
    }
  }

  private val screenStateReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      when (intent?.action) {
        Intent.ACTION_SCREEN_OFF -> {
          isScreenInteractive = false
          pausePolling()
        }
        Intent.ACTION_SCREEN_ON,
        Intent.ACTION_USER_PRESENT,
        -> {
          isScreenInteractive = true
          // Force fresh foreground lookup after screen wakes up
          lastProcessedEventTimeMs = 0L
          resumePolling()
        }
      }
    }
  }

  override fun onCreate() {
    super.onCreate()
    createNotificationChannel()

    val powerManager = getSystemService(Context.POWER_SERVICE) as? PowerManager
    isScreenInteractive = powerManager?.isInteractive ?: true

    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_OFF)
      addAction(Intent.ACTION_SCREEN_ON)
      addAction(Intent.ACTION_USER_PRESENT)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      registerReceiver(screenStateReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      registerReceiver(screenStateReceiver, filter)
    }
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // Always call startForeground before any early stopSelf() to satisfy
    // Android 8+ startForegroundService() contract and avoid ForegroundServiceDidNotStartInTimeException.
    val notification = buildNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }

    if (!LockPermissions.canMonitorApps(this) || !LockRuleStore.hasProtectedApps(this)) {
      isRunning = false
      stopSelf()
      return START_NOT_STICKY
    }

    isRunning = true
    if (isScreenInteractive) {
      resumePolling()
    }
    return START_STICKY
  }

  override fun onDestroy() {
    isRunning = false
    pausePolling()
    try {
      unregisterReceiver(screenStateReceiver)
    } catch (_: Exception) {
      // Ignore if receiver was not registered
    }
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun resumePolling() {
    if (isPolling) return
    isPolling = true
    handler.removeCallbacks(pollRunnable)
    handler.post(pollRunnable)
  }

  private fun pausePolling() {
    isPolling = false
    handler.removeCallbacks(pollRunnable)
  }

  private fun checkForegroundApp() {
    if (!LockPermissions.canMonitorApps(this)) {
      stopSelf()
      return
    }

    val usageStatsManager =
      getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return

    val now = System.currentTimeMillis()
    val queryStart = if (lastProcessedEventTimeMs > 0L) {
      maxOf(lastProcessedEventTimeMs - EVENT_OVERLAP_MS, now - 15_000L)
    } else {
      now - INITIAL_LOOKBACK_MS
    }

    val usageEvents = usageStatsManager.queryEvents(queryStart, now) ?: return
    val event = UsageEvents.Event()

    var latestPackage: String? = null
    var latestTimestamp = lastProcessedEventTimeMs

    while (usageEvents.hasNextEvent()) {
      usageEvents.getNextEvent(event)
      if (event.eventType == EVENT_ACTIVITY_RESUMED && event.timeStamp >= latestTimestamp) {
        val pkg = event.packageName?.trim()?.lowercase(Locale.ROOT)
        if (!pkg.isNullOrEmpty()) {
          latestPackage = pkg
          latestTimestamp = event.timeStamp
        }
      }
    }

    if (latestPackage != null && latestTimestamp > lastProcessedEventTimeMs) {
      currentForegroundPackage = latestPackage
      lastProcessedEventTimeMs = latestTimestamp

      // Once user transitions to Think First or Home, allow immediate re-intercept on re-launch
      if (isIgnoredPackage(latestPackage, now)) {
        lastInterceptedPackage = null
      }
    }

    val activePackage = currentForegroundPackage ?: return
    if (isIgnoredPackage(activePackage, now)) {
      return
    }

    val lockedRule = LockRuleStore.findLockedApp(this, activePackage, now) ?: return

    if (
      lastInterceptedPackage == activePackage &&
      now - lastInterceptedAtMs < INTERCEPT_DEBOUNCE_MS
    ) {
      return
    }

    lastInterceptedPackage = activePackage
    lastInterceptedAtMs = now
    launchLockScreen(lockedRule.appId, activePackage)
  }

  private fun isIgnoredPackage(packageName: String, nowMs: Long): Boolean {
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

    refreshSystemCachesIfNeeded(nowMs)

    if (cachedDefaultHome != null && packageName == cachedDefaultHome) {
      return true
    }

    if (cachedImePackages.contains(packageName)) {
      return true
    }

    return false
  }

  private fun refreshSystemCachesIfNeeded(nowMs: Long) {
    if (systemCacheUpdatedAtMs != 0L && nowMs - systemCacheUpdatedAtMs < SYSTEM_CACHE_TTL_MS) {
      return
    }
    systemCacheUpdatedAtMs = nowMs
    cachedDefaultHome = queryDefaultHomePackage()
    cachedImePackages = queryImePackages()
  }

  private fun queryDefaultHomePackage(): String? {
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

  private fun queryImePackages(): Set<String> {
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
      // Avoid crashing the monitor service if Android blocks activity launch
    }
  }

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        getString(R.string.think_first_channel_name),
        NotificationManager.IMPORTANCE_LOW,
      ).apply {
        description = getString(R.string.think_first_channel_description)
        setShowBadge(false)
      }
      val manager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      manager?.createNotificationChannel(channel)
    }
  }

  private fun buildNotification(): Notification {
    val openAppIntent = packageManager.getLaunchIntentForPackage(packageName)
    val contentPendingIntent = if (openAppIntent != null) {
      PendingIntent.getActivity(
        this,
        0,
        openAppIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    } else {
      null
    }

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }

    val smallIcon = if (applicationInfo.icon != 0) {
      applicationInfo.icon
    } else {
      android.R.drawable.ic_lock_idle_lock
    }

    builder
      .setContentTitle(getString(R.string.think_first_notification_title))
      .setContentText(getString(R.string.think_first_notification_text))
      .setSmallIcon(smallIcon)
      .setOngoing(true)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
    }

    if (contentPendingIntent != null) {
      builder.setContentIntent(contentPendingIntent)
    }

    return builder.build()
  }
}
