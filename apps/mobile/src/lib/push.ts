import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useSession } from './session';
import { mobileRouteForLink } from './links';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: true }),
});

/**
 * Registers an Expo push token with the API after sign-in (respecting OS permission). Requires an EAS project id
 * (`eas init`); without it registration is skipped and in-app notifications still work.
 */
export function usePushRegistration() {
  const { status, api } = useSession();
  useEffect(() => {
    if (status !== 'signed-in' || !Device.isDevice) return;
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
    if (!projectId) return;
    void (async () => {
      if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Updates', importance: Notifications.AndroidImportance.DEFAULT });
      let { status: perm } = await Notifications.getPermissionsAsync();
      if (perm !== 'granted') perm = (await Notifications.requestPermissionsAsync()).status;
      if (perm !== 'granted') return;
      const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      await api.me.registerPushToken(token, Platform.OS === 'ios' ? 'ios' : 'android').catch(() => undefined);
    })();
  }, [status, api]);

  // Tapping a notification deep-links to its target (links are app paths like /property/slug).
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const target = mobileRouteForLink(r.notification.request.content.data?.link);
      if (target) router.push(target as never);
    });
    return () => sub.remove();
  }, []);
}
