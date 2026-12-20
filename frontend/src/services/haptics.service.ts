/**
 * Tactile Haptics Service (Phase 4)
 *
 * Wraps `expo-haptics` with safe Web/unsupported-platform guards
 * and respects the user's `hapticsEnabled` setting.
 */

import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

function canUseHaptics(enabled: boolean): boolean {
  return enabled && Platform.OS !== 'web';
}

export const HapticsService = {
  success: async (enabled: boolean): Promise<void> => {
    if (!canUseHaptics(enabled)) return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // Ignore on devices/simulators without haptics hardware
    }
  },

  error: async (enabled: boolean): Promise<void> => {
    if (!canUseHaptics(enabled)) return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } catch {
      // Ignore on devices/simulators without haptics hardware
    }
  },

  warning: async (enabled: boolean): Promise<void> => {
    if (!canUseHaptics(enabled)) return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch {
      // Ignore on devices/simulators without haptics hardware
    }
  },

  selection: async (enabled: boolean): Promise<void> => {
    if (!canUseHaptics(enabled)) return;
    try {
      await Haptics.selectionAsync();
    } catch {
      // Ignore on devices/simulators without haptics hardware
    }
  },
};
