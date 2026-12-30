import { Link } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { Button, H1, P, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { usePalette } from '@/lib/theme';

function Row({ href, label }: { href: string; label: string }) {
  const c = usePalette();
  return (
    <Link href={href as never} asChild>
      <Pressable accessibilityRole="link" style={{ paddingVertical: 16, borderBottomWidth: 1, borderColor: c.border, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 17, color: c.text }}>{label}</Text><Text style={{ color: c.muted }}>›</Text>
      </Pressable>
    </Link>
  );
}

function Account() {
  const { me, signOut, can } = useSession();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
      <H1>{me?.profile.displayName}</H1>
      <P muted>{me?.profile.email}</P>
      <View style={{ marginTop: 12 }}>
        {can('lead:read:own') && <><Row href="/agent" label="My leads (agent)" /><Row href="/agent/viewings" label="Customer viewings (agent)" /><Row href="/agent/tasks" label="Tasks (agent)" /></>}
        {can('marketing:work') && <Row href="/marketing" label="Marketing" />}
        <Row href="/account/enquiries" label="Enquiries" />
        <Row href="/account/viewings" label="Viewings" />
        <Row href="/account/payments" label="Payments" />
        <Row href="/account/support" label="Support" />
        <Row href="/account/settings" label="Settings & privacy" />
      </View>
      <View style={{ marginTop: 24 }}><Button variant="secondary" title="Sign out" onPress={() => void signOut()} /></View>
    </ScrollView>
  );
}
export default function AccountTab() {
  return <Screen><RequireAuth><Account /></RequireAuth></Screen>;
}
