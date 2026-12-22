package com.thinkfirst.lock

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Restarts ThinkFirstMonitorService automatically after device reboot or app update
 * when Usage Access + Display Over Other Apps permissions are granted and protected apps exist.
 */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context?, intent: Intent?) {
    if (context == null || intent == null) return
    val action = intent.action
    if (
      action == Intent.ACTION_BOOT_COMPLETED ||
      action == Intent.ACTION_MY_PACKAGE_REPLACED
    ) {
      try {
        ThinkFirstMonitorService.syncServiceState(context)
      } catch (_: Exception) {
        // Safely ignore if OEM/Android restricts background FGS start on boot
      }
    }
  }
}
