import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from '@/lib/session';
import { usePalette } from '@/lib/theme';
import { usePushRegistration } from '@/lib/push';
import { OfflineBanner } from '@/components/offline-banner';

void SplashScreen.preventAutoHideAsync();

function Root() {
  const { status } = useSession();
  const c = usePalette();
  usePushRegistration();
  useEffect(() => {
    if (status !== 'loading') void SplashScreen.hideAsync();
  }, [status]);
  return (
    <>
      <StatusBar style="auto" />
      <OfflineBanner />
      <Stack screenOptions={{ headerTintColor: c.primary, headerStyle: { backgroundColor: c.background }, headerTitleStyle: { fontWeight: '700', color: c.text }, contentStyle: { backgroundColor: c.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="property/[slug]" options={{ title: '' }} />
        <Stack.Screen name="sign-in" options={{ title: 'Sign in', presentation: 'modal' }} />
        <Stack.Screen name="complete-registration" options={{ title: 'Finish sign-up' }} />
        <Stack.Screen name="account/enquiries" options={{ title: 'Enquiries' }} />
        <Stack.Screen name="account/viewings" options={{ title: 'Viewings' }} />
        <Stack.Screen name="account/payments" options={{ title: 'Payments' }} />
        <Stack.Screen name="account/settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="account/support" options={{ title: 'Support' }} />
        <Stack.Screen name="agent/tasks" options={{ title: 'Tasks' }} />
        <Stack.Screen name="agent/viewings" options={{ title: 'Viewings' }} />
        <Stack.Screen name="agent/index" options={{ title: 'Leads' }} />
        <Stack.Screen name="agent/leads/[id]" options={{ title: 'Lead' }} />
        <Stack.Screen name="marketing/index" options={{ title: 'Marketing' }} />
        <Stack.Screen name="marketing/calendar" options={{ title: 'Marketing calendar' }} />
        <Stack.Screen name="marketing/campaigns" options={{ title: 'Campaigns' }} />
        <Stack.Screen name="marketing/tasks" options={{ title: 'Marketing tasks' }} />
        <Stack.Screen name="marketing/results" options={{ title: 'Results' }} />
        <Stack.Screen name="marketing/assistant" options={{ title: 'AI assistant' }} />
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SessionProvider>
          <Root />
        </SessionProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
