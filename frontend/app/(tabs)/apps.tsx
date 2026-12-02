/**
 * Apps Screen - Protected Apps Management (Milestone 2)
 * 
 * Users can:
 * - See suggested distracting apps
 * - Toggle protection on/off for each app
 * - Search/filter apps
 * - Add custom apps manually
 * - See unlock timers for each protected app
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, SUGGESTED_APPS } from '@/src/constants';
import { useAppsStore } from '@/src/stores/apps.store';
import { ProtectedApp } from '@/src/types';
import { formatCountdown, getMillisRemaining, isActive } from '@/src/services/time.service';
import { useRouter } from 'expo-router';

/**
 * Generate a unique ID for a new app
 */
function generateId(): string {
  return `app_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function AppsScreen() {
  const router = useRouter();
  const { apps, loadApps, addApp, removeApp, toggleProtection, checkAndUpdateTimers } = useAppsStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPackage, setCustomPackage] = useState('');
  const [currentTime, setCurrentTime] = useState(Date.now());

  // Load apps on mount
  useEffect(() => {
    loadApps();
  }, [loadApps]);

  // Update timers every second
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
      checkAndUpdateTimers();
    }, 1000);
    return () => clearInterval(interval);
  }, [checkAndUpdateTimers]);

  /**
   * Filter suggested apps that haven't been added yet
   */
  const availableSuggestions = useMemo(() => {
    const addedPackages = new Set(apps.map((a) => a.packageName));
    return SUGGESTED_APPS.filter((s) => !addedPackages.has(s.packageName));
  }, [apps]);

  /**
   * Filter apps based on search query
   */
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

  /**
   * Add a suggested app to protected list
   */
  const handleAddSuggested = async (suggestion: typeof SUGGESTED_APPS[0]) => {
    const newApp: ProtectedApp = {
      id: generateId(),
      name: suggestion.name,
      packageName: suggestion.packageName,
      icon: suggestion.icon,
      isProtected: true, // Auto-protect when added
      unlockUntil: null,
      blockedCount: 0,
    };
    await addApp(newApp);
  };

  /**
   * Add a custom app
   */
  const handleAddCustom = async () => {
    const name = customName.trim();
    const pkg = customPackage.trim();
    if (!name) return;

    const newApp: ProtectedApp = {
      id: generateId(),
      name,
      packageName: pkg || `custom.${name.toLowerCase().replace(/\s+/g, '.')}`,
      icon: '📱', // Default icon for custom apps
      isProtected: true,
      unlockUntil: null,
      blockedCount: 0,
    };
    await addApp(newApp);

    // Reset form
    setCustomName('');
    setCustomPackage('');
    setShowAddModal(false);
  };

  /**
   * Test the lock screen manually (Milestone 5 preview)
   */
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
          <MaterialIcons name="add" size={24} color={Colors.background} />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <MaterialIcons name="search" size={20} color={Colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search apps..."
          placeholderTextColor={Colors.textLight}
          value={searchQuery}
          onChangeText={setSearchQuery}
          testID="search-apps-input"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <MaterialIcons name="close" size={20} color={Colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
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
                onToggle={() => toggleProtection(app.id)}
                onRemove={() => removeApp(app.id)}
                onTest={() => handleTestLock(app.id)}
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
                onAdd={() => handleAddSuggested(suggestion)}
              />
            ))}
          </View>
        )}

        {/* No results */}
        {searchQuery.length > 0 && filteredApps.length === 0 && filteredSuggestions.length === 0 && (
          <View style={styles.emptyState}>
            <MaterialIcons name="search-off" size={48} color={Colors.textLight} />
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
        onRequestClose={() => setShowAddModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowAddModal(false)}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Custom App</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <MaterialIcons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>App Name *</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g., LinkedIn"
              placeholderTextColor={Colors.textLight}
              value={customName}
              onChangeText={setCustomName}
              testID="custom-app-name-input"
            />

            <Text style={styles.modalLabel}>Package Name (optional)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g., com.linkedin.android"
              placeholderTextColor={Colors.textLight}
              value={customPackage}
              onChangeText={setCustomPackage}
              autoCapitalize="none"
              testID="custom-app-package-input"
            />

            <Text style={styles.modalHint}>
              Package name helps identify the app on Android. Leave blank if unsure.
            </Text>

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
    </SafeAreaView>
  );
}

/**
 * Individual App Item Component
 */
interface AppItemProps {
  app: ProtectedApp;
  currentTime: number;
  onToggle: () => void;
  onRemove: () => void;
  onTest: () => void;
}

function AppItem({ app, currentTime, onToggle, onRemove, onTest }: AppItemProps) {
  const remaining = getMillisRemaining(app.unlockUntil);
  const unlocked = isActive(app.unlockUntil);

  return (
    <View style={styles.appItem} testID={`app-item-${app.id}`}>
      <View style={styles.appIcon}>
        <Text style={styles.appIconText}>{app.icon || '📱'}</Text>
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
      </View>
      <View style={styles.appActions}>
        <TouchableOpacity
          onPress={onTest}
          style={styles.iconButton}
          testID={`test-lock-${app.id}`}
        >
          <MaterialIcons name="play-circle-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onRemove}
          style={styles.iconButton}
          testID={`remove-app-${app.id}`}
        >
          <MaterialIcons name="delete-outline" size={22} color={Colors.error} />
        </TouchableOpacity>
        <Switch
          value={app.isProtected}
          onValueChange={onToggle}
          trackColor={{ false: Colors.border, true: Colors.primaryLight }}
          thumbColor={app.isProtected ? Colors.primary : Colors.textLight}
          testID={`toggle-${app.id}`}
        />
      </View>
    </View>
  );
}

/**
 * Suggested App Item Component
 */
interface SuggestionItemProps {
  name: string;
  icon: string;
  onAdd: () => void;
}

function SuggestionItem({ name, icon, onAdd }: SuggestionItemProps) {
  return (
    <TouchableOpacity
      style={styles.suggestionItem}
      onPress={onAdd}
      testID={`suggestion-${name}`}
    >
      <View style={styles.appIcon}>
        <Text style={styles.appIconText}>{icon}</Text>
      </View>
      <View style={styles.appInfo}>
        <Text style={styles.appName}>{name}</Text>
        <Text style={styles.suggestionSubtext}>Tap to protect</Text>
      </View>
      <View style={styles.addIcon}>
        <MaterialIcons name="add-circle-outline" size={28} color={Colors.primary} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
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
    color: Colors.text,
  },
  headerSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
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
    color: Colors.text,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  welcomeCard: {
    backgroundColor: Colors.primaryLight + '20',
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
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  welcomeText: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: Spacing.md,
    marginTop: Spacing.sm,
  },
  appItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
  },
  appIcon: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  appIconText: {
    fontSize: 24,
  },
  appInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  appName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: 2,
  },
  appStatusProtected: {
    fontSize: Typography.sizes.sm,
    color: Colors.primary,
    fontWeight: Typography.weights.medium,
  },
  appStatusUnlocked: {
    fontSize: Typography.sizes.sm,
    color: Colors.warning,
    fontWeight: Typography.weights.medium,
  },
  appStatusInactive: {
    fontSize: Typography.sizes.sm,
    color: Colors.textLight,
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
    backgroundColor: Colors.background,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  suggestionSubtext: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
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
    color: Colors.text,
    marginTop: Spacing.md,
  },
  emptySubtext: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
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
    backgroundColor: Colors.overlay,
  },
  modalContent: {
    backgroundColor: Colors.background,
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
    color: Colors.text,
  },
  modalLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    marginTop: Spacing.sm,
  },
  modalInput: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: Typography.sizes.base,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  modalHint: {
    fontSize: Typography.sizes.xs,
    color: Colors.textLight,
    marginBottom: Spacing.lg,
    fontStyle: 'italic',
  },
  modalButton: {
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  modalButtonDisabled: {
    backgroundColor: Colors.textLight,
  },
  modalButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.background,
  },
});
