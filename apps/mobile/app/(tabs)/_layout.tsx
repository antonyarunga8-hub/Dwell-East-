import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { usePalette } from '@/lib/theme';
import { useSession } from '@/lib/session';

// U+FE0E asks for the plain text form: without it iPhone draws some of these, such as the envelope, as emoji.
const icon = (glyph: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 20 }} accessibilityElementsHidden>{`${glyph}\uFE0E`}</Text>;

export default function TabsLayout() {
  const c = usePalette();
  const { can } = useSession();
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: c.primary, tabBarInactiveTintColor: c.muted, tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border }, headerStyle: { backgroundColor: c.background }, headerTitleStyle: { color: c.text, fontWeight: '800' } }}>
      <Tabs.Screen name="index" options={{ title: 'Discover', tabBarIcon: icon('⌂'), headerShown: false }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: icon('⌕') }} />
      <Tabs.Screen name="saved" options={{ title: 'Saved', tabBarIcon: icon('♡') }} />
      <Tabs.Screen name="inbox" options={{ title: 'Inbox', tabBarIcon: icon('✉') }} />
      <Tabs.Screen name="account" options={{ title: can('lead:read:own') ? 'Me & work' : 'Account', tabBarIcon: icon('◉') }} />
    </Tabs>
  );
}
