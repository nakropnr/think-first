package com.thinkfirst.lock

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Base64
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.util.Locale

class ThinkFirstLockModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ThinkFirstLock")

    // Pure read-only permission and service status check (no hidden side effects)
    AsyncFunction("checkPermissions") {
      val usageStatsGranted = LockPermissions.isUsageStatsGranted(context)
      val overlayGranted = LockPermissions.isOverlayGranted(context)
      val batteryIgnored = LockPermissions.isIgnoringBatteryOptimizations(context)
      val canDetect = usageStatsGranted && overlayGranted

      mapOf(
        "usageStatsGranted" to usageStatsGranted,
        "overlayPermissionGranted" to overlayGranted,
        "batteryOptimizationIgnored" to batteryIgnored,
        "isMonitoringActive" to ThinkFirstMonitorService.isRunning,
        "canDetectApps" to canDetect,
        "isNativeSupported" to true,
      )
    }

    // Explicitly reconcile foreground monitor service with current permissions + protected apps
    AsyncFunction("reconcileMonitoring") {
      ThinkFirstMonitorService.syncServiceState(context)
    }

    Function("isMonitoringActive") {
      ThinkFirstMonitorService.isRunning
    }

    AsyncFunction("startMonitoring") {
      ThinkFirstMonitorService.start(context)
    }

    AsyncFunction("stopMonitoring") {
      ThinkFirstMonitorService.stop(context)
    }

    AsyncFunction("syncProtectedApps") { rulesJson: String ->
      val saved = LockRuleStore.syncRules(context, rulesJson)
      if (saved) {
        ThinkFirstMonitorService.syncServiceState(context)
      }
      saved
    }

    AsyncFunction("syncSchedule") { scheduleJson: String ->
      LockRuleStore.syncSchedule(context, scheduleJson)
    }

    AsyncFunction("getInstalledApps") {
      queryLaunchableApps(context)
    }

    AsyncFunction("openUsageAccessSettings") {
      openSettingsWithFallback(
        primary = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          Intent(
            Settings.ACTION_USAGE_ACCESS_SETTINGS,
            Uri.parse("package:${context.packageName}"),
          )
        } else {
          Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
        },
        fallback = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS),
      )
    }

    AsyncFunction("openOverlaySettings") {
      val primary = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Intent(
          Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
          Uri.parse("package:${context.packageName}"),
        )
      } else {
        Intent(
          Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
          Uri.parse("package:${context.packageName}"),
        )
      }
      val fallback = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION)
      } else {
        Intent(
          Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
          Uri.parse("package:${context.packageName}"),
        )
      }
      openSettingsWithFallback(primary, fallback)
    }

    AsyncFunction("openBatteryOptimizationSettings") {
      val appDetails = Intent(
        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
        Uri.parse("package:${context.packageName}"),
      )
      val primary = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
      } else {
        appDetails
      }
      openSettingsWithFallback(primary, appDetails)
    }

    AsyncFunction("launchApp") { packageName: String ->
      val launchIntent = context.packageManager.getLaunchIntentForPackage(packageName)
      if (launchIntent == null) {
        false
      } else {
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(launchIntent)
        true
      }
    }

    AsyncFunction("goToHome") {
      val homeIntent = Intent(Intent.ACTION_MAIN).apply {
        addCategory(Intent.CATEGORY_HOME)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(homeIntent)
      true
    }
  }

  private fun openSettingsWithFallback(primary: Intent, fallback: Intent): Boolean {
    return try {
      primary.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(primary)
      true
    } catch (_: Exception) {
      try {
        fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(fallback)
        true
      } catch (_: Exception) {
        false
      }
    }
  }

  private fun queryLaunchableApps(ctx: Context): List<Map<String, String>> {
    val pm = ctx.packageManager
    val launcherIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)

    val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      pm.queryIntentActivities(launcherIntent, PackageManager.ResolveInfoFlags.of(0L))
    } else {
      @Suppress("DEPRECATION")
      pm.queryIntentActivities(launcherIntent, 0)
    }

    val selfPackage = ctx.packageName.lowercase(Locale.ROOT)
    val seenPackages = HashSet<String>()
    val apps = mutableListOf<Map<String, String>>()

    for (info in resolved) {
      val activityInfo = info.activityInfo ?: continue
      val pkg = activityInfo.packageName ?: continue
      val normalizedPkg = pkg.lowercase(Locale.ROOT)
      if (normalizedPkg == selfPackage || !seenPackages.add(normalizedPkg)) {
        continue
      }

      val label = info.loadLabel(pm)?.toString()?.trim().orEmpty()
      val displayName = if (label.isNotEmpty()) label else pkg
      val iconDataUri = try {
        encodeDrawableToDataUri(info.loadIcon(pm))
      } catch (_: Exception) {
        ""
      }

      apps.add(
        mapOf(
          "name" to displayName,
          "packageName" to pkg,
          "icon" to iconDataUri,
        ),
      )
    }

    return apps.sortedBy { it["name"]?.lowercase(Locale.ROOT) ?: "" }
  }

  private fun encodeDrawableToDataUri(drawable: Drawable?): String {
    if (drawable == null) return ""
    return try {
      val size = 64
      val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
      val canvas = Canvas(bitmap)
      drawable.setBounds(0, 0, size, size)
      drawable.draw(canvas)

      val output = ByteArrayOutputStream()
      bitmap.compress(Bitmap.CompressFormat.PNG, 85, output)
      bitmap.recycle()

      val bytes = output.toByteArray()
      if (bytes.isEmpty()) {
        ""
      } else {
        "data:image/png;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
      }
    } catch (_: Exception) {
      ""
    }
  }
}
