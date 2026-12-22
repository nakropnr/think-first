/**
 * Reusable AppIcon component that renders either a real Android app icon
 * (data:image/png;base64,... or URI) or an emoji fallback.
 */

import { Image, Text, StyleSheet } from 'react-native';
import { BorderRadius } from '@/src/constants';

interface AppIconProps {
  icon: string | null | undefined;
  size?: number;
  emojiSize?: number;
}

export function isImageIconUri(icon: string | null | undefined): icon is string {
  if (!icon) return false;
  return (
    icon.startsWith('data:image/') ||
    icon.startsWith('file://') ||
    icon.startsWith('http://') ||
    icon.startsWith('https://')
  );
}

export function AppIcon({ icon, size = 32, emojiSize }: AppIconProps) {
  if (isImageIconUri(icon)) {
    return (
      <Image
        source={{ uri: icon }}
        style={[
          styles.image,
          {
            width: size,
            height: size,
            borderRadius: Math.min(BorderRadius.sm, Math.round(size * 0.22)),
          },
        ]}
        resizeMode="contain"
      />
    );
  }

  return (
    <Text style={{ fontSize: emojiSize ?? Math.round(size * 0.75) }}>
      {icon || '📱'}
    </Text>
  );
}

const styles = StyleSheet.create({
  image: {
    overflow: 'hidden',
  },
});
