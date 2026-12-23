import { useColorScheme } from 'react-native';
import { colors, typography, radius } from '@dwell-east/design-tokens';

export type Palette = (typeof colors)['light'] | (typeof colors)['dark'];
export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? colors.dark : colors.light;
}
export { typography, radius };
