/**
 * Dwell East design tokens — single source of truth for web (Tailwind theme) and mobile (React Native styles).
 * Dominant feel: warm ivory, natural green, white surfaces, dark type, occasional warm-orange highlights.
 */
export const colors = {
  light: {
    primary: '#164E45',
    primaryDark: '#103A35',
    secondary: '#237060',
    accent: '#F2A65A',
    accentSoft: '#FFE2BF',
    mint: '#C7E9D4',
    background: '#F8F7F2',
    surface: '#FFFFFF',
    text: '#202D2A',
    muted: '#616C67',
    border: '#E7E9E3',
    success: '#1B7049',
    warning: '#D99A32',
    danger: '#B83C3C',
    onPrimary: '#FFFFFF',
    onDanger: '#FFFFFF',
    onAccent: '#202D2A',
  },
  dark: {
    primary: '#5FC4A8',
    primaryDark: '#4DB69C',
    secondary: '#4FB59A',
    accent: '#F4B472',
    accentSoft: '#4A3420',
    mint: '#1F3A30',
    background: '#0F1715',
    surface: '#17221F',
    text: '#EDF1EE',
    muted: '#9AA6A1',
    border: '#26332F',
    success: '#4CC38A',
    warning: '#E8B355',
    danger: '#E57373',
    onPrimary: '#0F1715',
    onDanger: '#0F1715',
    onAccent: '#0F1715',
  },
} as const;

export type ColorScheme = keyof typeof colors;
export type ColorToken = keyof (typeof colors)['light'];

export const typography = {
  fontFamily: { heading: 'Manrope', body: 'Inter' },
  scale: {
    xs: { size: 12, lineHeight: 18 },
    sm: { size: 14, lineHeight: 21 },
    base: { size: 16, lineHeight: 26 },
    lg: { size: 18, lineHeight: 28 },
    xl: { size: 22, lineHeight: 30 },
    '2xl': { size: 28, lineHeight: 36 },
    '3xl': { size: 36, lineHeight: 44 },
    '4xl': { size: 48, lineHeight: 54 },
    '5xl': { size: 64, lineHeight: 68 },
  },
  weight: { regular: '400', medium: '500', semibold: '600', bold: '700', extrabold: '800' },
} as const;

export const radius = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 } as const;
export const spacing = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64, 20: 80 } as const;
export const motion = { fast: 140, base: 220, slow: 360, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' } as const;

export * from './brand';
