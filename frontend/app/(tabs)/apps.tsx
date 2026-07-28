/**
 * Apps Screen - Manage Protected Apps
 * 
 * This screen will show the list of apps that can be protected.
 * For now, it's a placeholder. We'll build this in Milestone 2.
 */

import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '@/src/constants';

export default function AppsScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        <MaterialIcons name="apps" size={64} color={Colors.textLight} />
        <Text style={styles.title}>Protected Apps</Text>
        <Text style={styles.subtitle}>
          Coming in Milestone 2!
          {"\n\n"}
          You'll be able to:
          {"\n"}
          • Select apps to protect
          {"\n"}
          • Toggle protection on/off
          {"\n"}
          • View unlock timers
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  title: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});
