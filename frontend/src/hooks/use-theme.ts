import { useColorScheme } from 'react-native';
import { ColorPalette, DarkColors, LightColors } from '@/src/constants';
import { useSettingsStore } from '@/src/stores/settings.store';
import { ThemeMode } from '@/src/types';

export function useTheme(): {
  colors: ColorPalette;
  isDark: boolean;
  themeMode: ThemeMode;
} {
  const themeMode = useSettingsStore((state) => state.settings.theme);
  const systemScheme = useColorScheme();

  const isDark =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark');

  return {
    colors: isDark ? DarkColors : LightColors,
    isDark,
    themeMode,
  };
}
