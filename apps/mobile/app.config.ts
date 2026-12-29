import type { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * App identifiers below are proposals pending client confirmation (they become permanent once published to the
 * stores). The site URL for universal links comes from EXPO_PUBLIC_SITE_URL; no production domain is assumed.
 */
const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL ?? '';
const host = SITE_URL ? new URL(SITE_URL).host : null;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Dwell East',
  slug: 'dwell-east',
  // Native apps only: the website is the Next.js app (apps/web), not Expo web.
  platforms: ['ios', 'android'],
  scheme: 'dwelleast',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.dwelleast.app',
    supportsTablet: true,
    buildNumber: '1',
    ...(host ? { associatedDomains: [`applinks:${host}`] } : {}),
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: 'com.dwelleast.app',
    versionCode: 1,
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#164E45' },
    permissions: ['POST_NOTIFICATIONS'],
    ...(host
      ? { intentFilters: [{ action: 'VIEW', autoVerify: true, data: ['/property/', '/agent/leads/', '/agent/viewings', '/agent/tasks', '/account/support', '/account/viewings', '/account/payments', '/account/enquiries'].map((pathPrefix) => ({ scheme: 'https', host, pathPrefix })), category: ['BROWSABLE', 'DEFAULT'] }] }
      : {}),
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    ['expo-notifications', { color: '#164E45' }],
    ['expo-splash-screen', { image: './assets/splash.png', backgroundColor: '#164E45', imageWidth: 200 }],
  ],
  experiments: { typedRoutes: true },
  extra: {
    // EAS project id is created with `eas init` by the account owner (not invented here).
    eas: process.env.EAS_PROJECT_ID ? { projectId: process.env.EAS_PROJECT_ID } : undefined,
  },
});
