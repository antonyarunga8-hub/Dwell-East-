import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text } from 'react-native';
import { Button, H1, Input, P } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { firebaseAuth } from '@/lib/firebase';
import { SITE_URL } from '@/lib/env';
import { usePalette } from '@/lib/theme';

export default function CompleteRegistration() {
  const c = usePalette();
  const { api, refresh, emailVerified, email } = useSession();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (!emailVerified) {
    return (
      <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, gap: 14 }}>
        <H1>Verify your email</H1>
        <P muted>We sent a link to {email ?? 'your inbox'}. Open it, then tap below.</P>
        <Button title="I've verified" loading={busy} onPress={async () => {
          setBusy(true);
          const u = firebaseAuth()?.currentUser;
          await u?.reload(); await u?.getIdToken(true);
          setBusy(false);
          if (u?.emailVerified) await refresh(); else Alert.alert('Not verified yet', 'Open the link in the email first.');
        }} />
      </ScrollView>
    );
  }

  async function submit() {
    if (!terms) { setErrors({ acceptTerms: 'Please accept the Terms and Privacy policy to continue.' }); return; }
    setBusy(true); setErrors({});
    try {
      await api.me.completeRegistration({ displayName: name, phone: phone || undefined, acceptTerms: true, marketingOptIn: marketing });
      await refresh();
      router.replace('/');
    } catch (e) { setErrors(fieldErrorsOf(e)); Alert.alert('Please check your details', errorMessage(e)); } finally { setBusy(false); }
  }
  const check = (on: boolean, set: (v: boolean) => void, label: React.ReactNode) => (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => set(!on)} style={{ flexDirection: 'row', gap: 10 }}>
      <Text style={{ fontSize: 20, color: c.primary }}>{on ? '☑' : '☐'}</Text><Text style={{ flex: 1, color: c.text, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
      <H1>A few details</H1>
      <Input label="Your name" value={name} onChangeText={setName} error={errors.displayName} />
      <Input label="Phone (optional)" value={phone} onChangeText={setPhone} error={errors.phone} keyboardType="phone-pad" />
      {check(terms, setTerms, <>I accept the <Text style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL(`${SITE_URL}/terms`)}>Terms</Text> and <Text style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL(`${SITE_URL}/privacy`)}>Privacy policy</Text>.</>)}
      {errors.acceptTerms && <Text style={{ color: c.danger }}>{errors.acceptTerms}</Text>}
      {check(marketing, setMarketing, 'Send me occasional updates about new homes (optional).')}
      <Button title="Finish" loading={busy} onPress={submit} />
    </ScrollView>
  );
}
