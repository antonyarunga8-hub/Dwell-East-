import { router, Stack } from 'expo-router';
import { View } from 'react-native';
import { Button, Empty } from '@/components/ui';
import { usePalette } from '@/lib/theme';

/** Unknown deep links (e.g. a web-only page) land here instead of a blank screen. */
export default function NotFound() {
  const c = usePalette();
  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: c.background }}>
      <Stack.Screen options={{ title: 'Not found' }} />
      <Empty title="This page isn't in the app" body="It may only be available on the Dwell East website." action={<Button title="Go to Discover" onPress={() => router.replace('/')} />} />
    </View>
  );
}
