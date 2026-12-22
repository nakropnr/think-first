/**
 * Apps Screen - Protected Apps Management (Milestone 2 + 5 + Phase 4)
 * 
 * Users can:
 * - Enable native Android auto-blocking (Usage Access + Display Over Other Apps)
 * - Browse suggested apps and installed Android device apps
 * - Toggle protection on/off, view daily block count & active unlock timers
 * - Search/filter apps and add custom apps manually
 */

import { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  Modal,
  KeyboardAvoidingView,
  Platform,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import {
  ColorPalette,
  Typography,
  Spacing,
  BorderRadius,
  SUGGESTED_APPS,
} from '@/src/constants';
import { useTheme } from '@/src/hooks/use-theme';
import { useAppsStore } from '@/src/stores/apps.store';
import { useSettingsStore } from '@/src/stores/settings.store';
import { AppLockPermissions, InstalledApp, ProtectedApp } from '@/src/types';
import { formatCountdown } from '@/src/services/time.service';
import { HapticsService } from '@/src/services/haptics.service';
import {
  checkPermissions,
  getInstalledApps,
  openBatteryOptimizationSettings,
  openOverlaySettings,
  openUsageAccessSettings,
  requestNotificationPermission,
  startMonitoring,
} from '@/src/services/app-lock.service';
import { AppIcon } from '@/src/components/AppIcon';
import { AppLockSetupModal } from '@/src/components/AppLockSetupModal';
import { useRouter } from 'expo-router';

function generateId(): string {
  return `app_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function AppsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { apps, addApp, removeApp, toggleProtection, lockApp, checkAndUpdateTimers } = useAppsStore();
  const hapticsEnabled = useSettingsStore((state) => state.settings.hapticsEnabled);
  const protectedCount = useMemo(
    () => apps.filter((a) => a.isProtected).length,
    [apps]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPackage, setCustomPackage] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const [appToDelete, setAppToDelete] = useState<ProtectedApp | null>(null);
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [permissions, setPermissions] = useState<AppLockPermissions | null>(null);
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);
  const [showSetupModal, setShowSetupModal] = useState(false);

  // Check native Android permissions and installed apps on mount & foreground return
  useEffect(() => {
    let active = true;
    const refreshNativeStatus = async () => {
      const perms = await checkPermissions();
      if (!active) return;
      setPermissions(perms);

      if (perms.isNativeSupported) {
        const deviceApps = await getInstalledApps();
        if (active) {
          setInstalledApps(deviceApps);
        }
      }
    };

    void refreshNativeStatus();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshNativeStatus();
      }
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const hasActiveTimers = useMemo(
    () => apps.some((a) => a.unlockUntil !== null),
    [apps]
  );

  // Tick every second only while at least one app has an active unlock timer
  useEffect(() => {
    if (!hasActiveTimers) return;

    setCurrentTime(Date.now());
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
      void checkAndUpdateTimers();
    }, 1000);
    return () => clearInterval(interval);
  }, [hasActiveTimers, checkAndUpdateTimers]);

  const availableSuggestions = useMemo(() => {
    const addedPackages = new Set(apps.map((a) => a.packageName.trim().toLowerCase()));
    return SUGGESTED_APPS.filter((s) => !addedPackages.has(s.packageName.toLowerCase()));
  }, [apps]);

  const availableInstalledApps = useMemo(() => {
    if (installedApps.length === 0) return [];
    const excludedPackages = new Set([
      ...apps.map((a) => a.packageName.trim().toLowerCase()),
      ...SUGGESTED_APPS.map((s) => s.packageName.toLowerCase()),
    ]);
    return installedApps.filter(
      (item) => !excludedPackages.has(item.packageName.trim().toLowerCase())
    );
  }, [apps, installedApps]);

  const filteredApps = useMemo(() => {
    if (!searchQuery.trim()) return apps;
    const query = searchQuery.toLowerCase();
    return apps.filter((app) => app.name.toLowerCase().includes(query));
  }, [apps, searchQuery]);

  const filteredSuggestions = useMemo(() => {
    if (!searchQuery.trim()) return availableSuggestions;
    const query = searchQuery.toLowerCase();
    return availableSuggestions.filter((s) => s.name.toLowerCase().includes(query));
  }, [availableSuggestions, searchQuery]);

  const filteredInstalledApps = useMemo(() => {
    if (!searchQuery.trim()) return availableInstalledApps;
    const query = searchQuery.toLowerCase();
    return availableInstalledApps.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.packageName.toLowerCase().includes(query)
    );
  }, [availableInstalledApps, searchQuery]);

  const handleAddSuggested = async (suggestion: typeof SUGGESTED_APPS[0]) => {
    void HapticsService.selection(hapticsEnabled);
    const newApp: ProtectedApp = {
      id: generateId(),
      name: suggestion.name,
      packageName: suggestion.packageName,
      icon: suggestion.icon,
      isProtected: true,
      unlockUntil: null,
      blockedCount: 0,
    };
    await addApp(newApp);
  };

  const handleAddInstalled = async (installed: InstalledApp) => {
    void HapticsService.selection(hapticsEnabled);
    const newApp: ProtectedApp = {
      id: generateId(),
      name: installed.name,
      packageName: installed.packageName,
      icon: installed.icon || '📱',
      isProtected: true,
      unlockUntil: null,
      blockedCount: 0,
    };
    await addApp(newApp);
    if (permissions?.isNativeSupported) {
      const updated = await checkPermissions();
      setPermissions(updated);
    }
  };

  const handleOpenSetupModal = () => {
    void requestNotificationPermission();
    setShowSetupModal(true);
  };

  const handleOpenUsageAccessSettings = async () => {
    await openUsageAccessSettings();
  };

  const handleOpenOverlaySettings = async () => {
    await openOverlaySettings();
  };

  const handleOpenBatterySettings = async () => {
    await openBatteryOptimizationSettings();
  };

  const handleRestartMonitoring = async () => {
    void HapticsService.selection(hapticsEnabled);
    await requestNotificationPermission();
    await startMonitoring();
    const updated = await checkPermissions();
    setPermissions(updated);
  };

  const handleRelockNow = async (appId: string) => {
    void HapticsService.selection(hapticsEnabled);
    await lockApp(appId);
  };

  const handleAddCustom = async () => {
    const name = customName.trim();
    const pkg = customPackage.trim();
    if (!name) return;

    const newApp: ProtectedApp = {
      id: generateId(),
      name,
      packageName: pkg || `custom.${name.toLowerCase().replace(/\s+/g, '.')}`,
      icon: '📱',
      isProtected: true,
      unlockUntil: null,
      blockedCount: 0,
    };
    const added = await addApp(newApp);
    if (!added) {
      setCustomError('An app with this package name is already protected.');
      return;
    }

    void HapticsService.selection(hapticsEnabled);
    setCustomName('');
    setCustomPackage('');
    setCustomError(null);
    setShowAddModal(false);
  };

  const handleCloseAddModal = () => {
    setCustomError(null);
    setShowAddModal(false);
  };

  const handleConfirmDelete = async () => {
    if (!appToDelete) return;
    void HapticsService.selection(hapticsEnabled);
    await removeApp(appToDelete.id);
    setAppToDelete(null);
  };

  const handleToggle = (appId: string) => {
    void HapticsService.selection(hapticsEnabled);
    void toggleProtection(appId);
  };

  const handleTestLock = (appId: string) => {
    router.push({
      pathname: '/lock-screen',
      params: { appId },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Protected Apps</Text>
          <Text style={styles.headerSubtitle}>
            {apps.filter((a) => a.isProtected).length} of {apps.length} protected
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowAddModal(true)}
          testID="add-app-button"
        >
          <MaterialIcons name="add" size={24} color={colors.onPrimary} />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <MaterialIcons name="search" size={20} color={colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search apps..."
          placeholderTextColor={colors.textLight}
          value={searchQuery}
          onChangeText={setSearchQuery}
          testID="search-apps-input"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <MaterialIcons name="close" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Native Android Auto-Blocking Status Banner */}
        {permissions?.isNativeSupported && !permissions.canDetectApps && (
          <View style={styles.permissionBanner} testID="enable-auto-block-card">
            <View style={styles.permissionBannerHeader}>
              <MaterialIcons name="shield" size={24} color={colors.warning} />
              <View style={styles.permissionBannerTextWrap}>
                <Text style={styles.permissionBannerTitle}>
                  Enable Automatic App Blocking
                </Text>
                <Text style={styles.permissionBannerSubtitle}>
                  {permissions.usageStatsGranted || permissions.overlayPermissionGranted
                    ? '1 of 2 permissions granted — finish setup to start automatic blocking.'
                    : 'Grant Usage Access and Display over other apps to intercept protected apps automatically (banking-app friendly).'}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.permissionBannerButton}
              onPress={handleOpenSetupModal}
              testID="enable-auto-block-button"
            >
              <Text style={styles.permissionBannerButtonText}>Set Up Protection</Text>
            </TouchableOpacity>
          </View>
        )}

        {permissions?.isNativeSupported &&
          permissions.canDetectApps &&
          protectedCount > 0 &&
          !permissions.isMonitoringActive && (
            <View style={styles.permissionBanner} testID="monitor-paused-banner">
              <View style={styles.permissionBannerHeader}>
                <MaterialIcons name="pause-circle-outline" size={24} color={colors.warning} />
                <View style={styles.permissionBannerTextWrap}>
                  <Text style={styles.permissionBannerTitle}>
                    Protection Service Paused
                  </Text>
                  <Text style={styles.permissionBannerSubtitle}>
                    Android paused background monitoring. Tap Restart to resume automatic blocking.
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.permissionBannerButton}
                onPress={handleRestartMonitoring}
                testID="restart-protection-button"
              >
                <Text style={styles.permissionBannerButtonText}>Restart Protection</Text>
              </TouchableOpacity>
            </View>
          )}

        {permissions?.isNativeSupported &&
          permissions.canDetectApps &&
          (protectedCount === 0 || permissions.isMonitoringActive) && (
            <View style={styles.activeBanner} testID="auto-block-active-badge">
              <MaterialIcons name="verified-user" size={18} color={colors.success} />
              <Text style={styles.activeBannerText}>
                {protectedCount === 0
                  ? 'Permissions granted · Add an app to activate blocking'
                  : 'Automatic app blocking is active'}
              </Text>
            </View>
          )}

        {/* Empty state - no apps at all */}
        {apps.length === 0 && filteredSuggestions.length > 0 && (
          <View style={styles.welcomeCard}>
            <Text style={styles.welcomeEmoji}>👋</Text>
            <Text style={styles.welcomeTitle}>Get Started</Text>
            <Text style={styles.welcomeText}>
              Tap any suggested app below to start protecting it
            </Text>
          </View>
        )}

        {/* My Protected Apps Section */}
        {filteredApps.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>My Apps</Text>
            {filteredApps.map((app) => (
              <AppItem
                key={app.id}
                app={app}
                currentTime={currentTime}
                colors={colors}
                styles={styles}
                onToggle={() => handleToggle(app.id)}
                onRemove={() => setAppToDelete(app)}
                onTest={() => handleTestLock(app.id)}
                onRelock={() => handleRelockNow(app.id)}
              />
            ))}
          </View>
        )}

        {/* Suggested Apps Section */}
        {filteredSuggestions.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {apps.length === 0 ? 'Suggested Apps' : 'Add More Apps'}
            </Text>
            {filteredSuggestions.map((suggestion) => (
              <SuggestionItem
                key={suggestion.packageName}
                name={suggestion.name}
                icon={suggestion.icon}
                colors={colors}
                styles={styles}
                onAdd={() => handleAddSuggested(suggestion)}
              />
            ))}
          </View>
        )}

        {/* Installed Device Apps Section (Android native builds) */}
        {filteredInstalledApps.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Installed on This Device</Text>
            {filteredInstalledApps.map((deviceApp) => (
              <SuggestionItem
                key={deviceApp.packageName}
                name={deviceApp.name}
                icon={deviceApp.icon || '📱'}
                colors={colors}
                styles={styles}
                onAdd={() => handleAddInstalled(deviceApp)}
              />
            ))}
          </View>
        )}

        {/* No results */}
        {searchQuery.length > 0 &&
          filteredApps.length === 0 &&
          filteredSuggestions.length === 0 &&
          filteredInstalledApps.length === 0 && (
          <View style={styles.emptyState}>
            <MaterialIcons name="search-off" size={48} color={colors.textLight} />
            <Text style={styles.emptyText}>No apps found</Text>
            <Text style={styles.emptySubtext}>Try a different search or add a custom app</Text>
          </View>
        )}
      </ScrollView>

      {/* Add Custom App Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent
        onRequestClose={handleCloseAddModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={handleCloseAddModal}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Custom App</Text>
              <TouchableOpacity onPress={handleCloseAddModal}>
                <MaterialIcons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>App Name *</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g., LinkedIn"
              placeholderTextColor={colors.textLight}
              value={customName}
              onChangeText={(text) => {
                setCustomName(text);
                if (customError) setCustomError(null);
              }}
              testID="custom-app-name-input"
            />

            <Text style={styles.modalLabel}>Package Name (optional)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g., com.linkedin.android"
              placeholderTextColor={colors.textLight}
              value={customPackage}
              onChangeText={(text) => {
                setCustomPackage(text);
                if (customError) setCustomError(null);
              }}
              autoCapitalize="none"
              testID="custom-app-package-input"
            />

            {customError ? (
              <Text style={styles.modalError} testID="custom-app-error">
                {customError}
              </Text>
            ) : (
              <Text style={styles.modalHint}>
                Package name helps identify the app on Android. Leave blank if unsure.
              </Text>
            )}

            <TouchableOpacity
              style={[
                styles.modalButton,
                !customName.trim() && styles.modalButtonDisabled,
              ]}
              onPress={handleAddCustom}
              disabled={!customName.trim()}
              testID="add-custom-app-button"
            >
              <Text style={styles.modalButtonText}>Add App</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete App Confirmation Modal */}
      <Modal
        visible={appToDelete !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setAppToDelete(null)}
      >
        <View style={styles.confirmOverlay} testID="delete-app-confirm-modal">
          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <MaterialIcons name="delete-outline" size={36} color={colors.error} />
            </View>
            <Text style={styles.confirmTitle}>Remove App?</Text>
            <Text style={styles.confirmMessage}>
              Remove {appToDelete?.name} from your protected apps list? Any active unlock timer or cooldown for it will also be cleared.
            </Text>
            <View style={styles.confirmButtons}>
              <TouchableOpacity
                style={[styles.confirmButton, styles.confirmButtonCancel]}
                onPress={() => setAppToDelete(null)}
                testID="delete-app-cancel"
              >
                <Text style={styles.confirmButtonCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, styles.confirmButtonDanger]}
                onPress={handleConfirmDelete}
                testID="delete-app-confirm"
              >
                <Text style={styles.confirmButtonDangerText}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <AppLockSetupModal
        visible={showSetupModal}
        permissions={permissions}
        onClose={() => setShowSetupModal(false)}
        onGrantUsageAccess={handleOpenUsageAccessSettings}
        onGrantOverlay={handleOpenOverlaySettings}
        onGrantBattery={handleOpenBatterySettings}
      />
    </SafeAreaView>
  );
}

interface AppItemProps {
  app: ProtectedApp;
  currentTime: number;
  colors: ColorPalette;
  styles: ReturnType<typeof createStyles>;
  onToggle: () => void;
  onRemove: () => void;
  onTest: () => void;
  onRelock: () => void;
}

function AppItem({
  app,
  currentTime,
  colors,
  styles,
  onToggle,
  onRemove,
  onTest,
  onRelock,
}: AppItemProps) {
  const remaining = app.unlockUntil ? Math.max(0, app.unlockUntil - currentTime) : 0;
  const unlocked = remaining > 0;

  return (
    <View style={styles.appItem} testID={`app-item-${app.id}`}>
      <View style={styles.appIcon}>
        <AppIcon icon={app.icon} size={32} emojiSize={24} />
      </View>
      <View style={styles.appInfo}>
        <Text style={styles.appName}>{app.name}</Text>
        {unlocked ? (
          <Text style={styles.appStatusUnlocked}>
            🔓 Unlocked · {formatCountdown(remaining)}
          </Text>
        ) : app.isProtected ? (
          <Text style={styles.appStatusProtected}>🛡️ Protected</Text>
        ) : (
          <Text style={styles.appStatusInactive}>Protection paused</Text>
        )}
        {app.blockedCount > 0 && (
          <Text style={styles.appBlockedCount} testID={`app-blocked-count-${app.id}`}>
            {app.blockedCount} {app.blockedCount === 1 ? 'block' : 'blocks'} today
          </Text>
        )}
      </View>
      <View style={styles.appActions}>
        {unlocked && (
          <TouchableOpacity
            onPress={onRelock}
            style={styles.iconButton}
            testID={`relock-app-${app.id}`}
          >
            <MaterialIcons name="lock" size={20} color={colors.warning} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={onTest}
          style={styles.iconButton}
          testID={`test-lock-${app.id}`}
        >
          <MaterialIcons name="play-circle-outline" size={22} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onRemove}
          style={styles.iconButton}
          testID={`remove-app-${app.id}`}
        >
          <MaterialIcons name="delete-outline" size={22} color={colors.error} />
        </TouchableOpacity>
        <Switch
          value={app.isProtected}
          onValueChange={onToggle}
          trackColor={{ false: colors.border, true: colors.primaryLight }}
          thumbColor={app.isProtected ? colors.primary : colors.textLight}
          testID={`toggle-${app.id}`}
        />
      </View>
    </View>
  );
}

interface SuggestionItemProps {
  name: string;
  icon: string;
  colors: ColorPalette;
  styles: ReturnType<typeof createStyles>;
  onAdd: () => void;
}

function SuggestionItem({ name, icon, colors, styles, onAdd }: SuggestionItemProps) {
  return (
    <TouchableOpacity
      style={styles.suggestionItem}
      onPress={onAdd}
      testID={`suggestion-${name}`}
    >
      <View style={styles.appIcon}>
        <AppIcon icon={icon} size={32} emojiSize={24} />
      </View>
      <View style={styles.appInfo}>
        <Text style={styles.appName}>{name}</Text>
        <Text style={styles.suggestionSubtext}>Tap to protect</Text>
      </View>
      <View style={styles.addIcon}>
        <MaterialIcons name="add-circle-outline" size={28} color={colors.primary} />
      </View>
    </TouchableOpacity>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: Spacing.md,
      paddingTop: Spacing.lg,
      paddingBottom: Spacing.md,
    },
    headerTitle: {
      fontSize: Typography.sizes['3xl'],
      fontWeight: Typography.weights.bold,
      color: colors.text,
    },
    headerSubtitle: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      marginTop: 2,
    },
    addButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.primaryDark,
      justifyContent: 'center',
      alignItems: 'center',
    },
    searchContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      marginHorizontal: Spacing.md,
      marginBottom: Spacing.md,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.lg,
      gap: Spacing.sm,
    },
    searchInput: {
      flex: 1,
      paddingVertical: Spacing.md,
      fontSize: Typography.sizes.base,
      color: colors.text,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: Spacing.md,
      paddingBottom: Spacing.xl,
    },
    welcomeCard: {
      backgroundColor: colors.primaryLight + '25',
      padding: Spacing.xl,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
      marginBottom: Spacing.lg,
    },
    welcomeEmoji: {
      fontSize: 48,
      marginBottom: Spacing.sm,
    },
    welcomeTitle: {
      fontSize: Typography.sizes.xl,
      fontWeight: Typography.weights.bold,
      color: colors.text,
      marginBottom: Spacing.xs,
    },
    welcomeText: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    permissionBanner: {
      backgroundColor: colors.warningLight,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.md,
      gap: Spacing.md,
    },
    permissionBannerHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: Spacing.sm,
    },
    permissionBannerTextWrap: {
      flex: 1,
    },
    permissionBannerTitle: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.bold,
      color: colors.text,
      marginBottom: 2,
    },
    permissionBannerSubtitle: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      lineHeight: 19,
    },
    permissionBannerButton: {
      backgroundColor: colors.primaryDark,
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.md,
      alignItems: 'center',
    },
    permissionBannerButtonText: {
      color: colors.onPrimary,
      fontSize: Typography.sizes.sm,
      fontWeight: Typography.weights.semibold,
    },
    activeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
      backgroundColor: colors.successLight,
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.lg,
      marginBottom: Spacing.md,
    },
    activeBannerText: {
      fontSize: Typography.sizes.sm,
      fontWeight: Typography.weights.semibold,
      color: colors.success,
    },
    section: {
      marginBottom: Spacing.lg,
    },
    sectionTitle: {
      fontSize: Typography.sizes.lg,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
      marginBottom: Spacing.md,
      marginTop: Spacing.sm,
    },
    appItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      padding: Spacing.md,
      borderRadius: BorderRadius.lg,
      marginBottom: Spacing.sm,
    },
    appIcon: {
      width: 44,
      height: 44,
      borderRadius: BorderRadius.md,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: Spacing.md,
    },
    appInfo: {
      flex: 1,
      justifyContent: 'center',
    },
    appName: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
      marginBottom: 2,
    },
    appStatusProtected: {
      fontSize: Typography.sizes.sm,
      color: colors.primary,
      fontWeight: Typography.weights.medium,
    },
    appStatusUnlocked: {
      fontSize: Typography.sizes.sm,
      color: colors.warning,
      fontWeight: Typography.weights.medium,
    },
    appStatusInactive: {
      fontSize: Typography.sizes.sm,
      color: colors.textLight,
    },
    appBlockedCount: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
      marginTop: 2,
    },
    appActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.xs,
    },
    iconButton: {
      padding: Spacing.xs,
    },
    suggestionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.background,
      padding: Spacing.md,
      borderRadius: BorderRadius.lg,
      marginBottom: Spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    suggestionSubtext: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
    },
    addIcon: {
      padding: Spacing.xs,
    },
    emptyState: {
      alignItems: 'center',
      padding: Spacing.xl,
      marginTop: Spacing.xl,
    },
    emptyText: {
      fontSize: Typography.sizes.lg,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
      marginTop: Spacing.md,
    },
    emptySubtext: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      marginTop: Spacing.xs,
      textAlign: 'center',
    },
    // Modal styles
    modalOverlay: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    modalBackdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: colors.overlay,
    },
    modalContent: {
      backgroundColor: colors.background,
      borderTopLeftRadius: BorderRadius.xl,
      borderTopRightRadius: BorderRadius.xl,
      padding: Spacing.xl,
      paddingBottom: Spacing['2xl'],
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.lg,
    },
    modalTitle: {
      fontSize: Typography.sizes.xl,
      fontWeight: Typography.weights.bold,
      color: colors.text,
    },
    modalLabel: {
      fontSize: Typography.sizes.sm,
      fontWeight: Typography.weights.semibold,
      color: colors.textSecondary,
      marginBottom: Spacing.xs,
      marginTop: Spacing.sm,
    },
    modalInput: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.md,
      padding: Spacing.md,
      fontSize: Typography.sizes.base,
      color: colors.text,
      marginBottom: Spacing.sm,
    },
    modalHint: {
      fontSize: Typography.sizes.xs,
      color: colors.textLight,
      marginBottom: Spacing.lg,
      fontStyle: 'italic',
    },
    modalError: {
      fontSize: Typography.sizes.sm,
      color: colors.error,
      marginBottom: Spacing.lg,
      fontWeight: Typography.weights.medium,
    },
    modalButton: {
      backgroundColor: colors.primaryDark,
      padding: Spacing.md,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
      marginTop: Spacing.sm,
    },
    modalButtonDisabled: {
      backgroundColor: colors.textLight,
    },
    modalButtonText: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.onPrimary,
    },
    // Delete Confirmation Modal
    confirmOverlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: Spacing.xl,
    },
    confirmCard: {
      backgroundColor: colors.background,
      borderRadius: BorderRadius.xl,
      padding: Spacing.xl,
      width: '100%',
      maxWidth: 360,
      alignItems: 'center',
    },
    confirmIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.errorLight,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: Spacing.md,
    },
    confirmTitle: {
      fontSize: Typography.sizes.xl,
      fontWeight: Typography.weights.bold,
      color: colors.text,
      marginBottom: Spacing.sm,
      textAlign: 'center',
    },
    confirmMessage: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: Spacing.xl,
      lineHeight: 22,
    },
    confirmButtons: {
      flexDirection: 'row',
      gap: Spacing.md,
      width: '100%',
    },
    confirmButton: {
      flex: 1,
      paddingVertical: Spacing.md,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
    },
    confirmButtonCancel: {
      backgroundColor: colors.surface,
    },
    confirmButtonCancelText: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
    },
    confirmButtonDanger: {
      backgroundColor: colors.error,
    },
    confirmButtonDangerText: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.onPrimary,
    },
  });
