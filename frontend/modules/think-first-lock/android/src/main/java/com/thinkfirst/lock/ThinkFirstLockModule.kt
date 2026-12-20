package com.thinkfirst.lock

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale

class ThinkFirstLockModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ThinkFirstLock")

    AsyncFunction("checkPermissions") {
      val accessibilityEnabled = isAccessibilityServiceEnabled(context)
      val overlayGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Settings.canDrawOverlays(context)
      } else {
        true
      }

      mapOf(
        "accessibilityEnabled" to accessibilityEnabled,
        "overlayPermissionGranted" to overlayGranted,
        "canDetectApps" to accessibilityEnabled,
        "isNativeSupported" to true,
      )
    }

    Function("isMonitoringActive") {
      ThinkFirstAccessibilityService.isRunning || isAccessibilityServiceEnabled(context)
    }

    AsyncFunction("syncProtectedApps") { rulesJson: String ->
      LockRuleStore.syncRules(context, rulesJson)
    }

    AsyncFunction("syncSchedule") { scheduleJson: String ->
      LockRuleStore.syncSchedule(context, scheduleJson)
    }

    AsyncFunction("getInstalledApps") {
      queryLaunchableApps(context)
    }

    AsyncFunction("openAccessibilitySettings") {
      val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
      true
    }

    AsyncFunction("openOverlaySettings") {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Intent(
          Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
          Uri.parse("package:${context.packageName}"),
        )
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
      }.apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
      true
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

  private fun isAccessibilityServiceEnabled(ctx: Context): Boolean {
    if (ThinkFirstAccessibilityService.isRunning) return true

    val enabledServices = try {
      Settings.Secure.getString(
        ctx.contentResolver,
        Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
      )
    } catch (_: Exception) {
      null
    } ?: return false

    val serviceClassName = ThinkFirstAccessibilityService::class.java.name
    val fullComponent = "${ctx.packageName}/$serviceClassName".lowercase(Locale.ROOT)
    val shortComponent = "${ctx.packageName}/.${ThinkFirstAccessibilityService::class.java.simpleName}"
      .lowercase(Locale.ROOT)

    return enabledServices
      .split(':')
      .map { it.trim().lowercase(Locale.ROOT) }
      .any { it == fullComponent || it == shortComponent }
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

      apps.add(
        mapOf(
          "name" to displayName,
          "packageName" to pkg,
        ),
      )
    }

    return apps.sortedBy { it["name"]?.lowercase(Locale.ROOT) ?: "" }
  }
}
