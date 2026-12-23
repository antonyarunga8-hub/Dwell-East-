import { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Switch, Text, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { Button, H2, Input, Screen } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { usePalette } from '@/lib/theme';
import { SITE_URL } from '@/lib/env';

function Settings() {
  const c = usePalette();
  const { me, api, refresh } = useSession();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [prefs, setPrefs] = useState({ EMAIL: true, PUSH: true, marketing: false });
  const [wa, setWa] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!me) return;
    setName(me.profile.displayName); setPhone(me.profile.phone ?? '');
    setPrefs({ EMAIL: me.profile.notificationPreferences.EMAIL, PUSH: me.profile.notificationPreferences.PUSH, marketing: me.profile.notificationPreferences.marketing });
    setWa(me.profile.whatsappOptIn.granted);
  }, [me]);
  async function save() {
    setBusy(true); setErrors({});
    try { await api.me.update({ displayName: name, phone: phone || null, notificationPreferences: prefs, whatsappOptIn: wa }); await refresh(); Alert.alert('Saved'); }
    catch (e) { setErrors(fieldErrorsOf(e)); Alert.alert('Could not save', errorMessage(e)); } finally { setBusy(false); }
  }
  const row = (label: string, value: boolean, onChange: (v: boolean) => void) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 }}>
      <Text style={{ color: c.text, flex: 1, paddingRight: 12 }}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: c.secondary }} />
    </View>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Input label="Name" value={name} onChangeText={setName} error={errors.displayName} />
      <Input label="Phone" value={phone} onChangeText={setPhone} error={errors.phone} keyboardType="phone-pad" />
      <H2>Notifications</H2>
      {row('Email updates', prefs.EMAIL, (v) => setPrefs({ ...prefs, EMAIL: v }))}
      {row('Push notifications', prefs.PUSH, (v) => setPrefs({ ...prefs, PUSH: v }))}
      {row('New homes and guides (marketing)', prefs.marketing, (v) => setPrefs({ ...prefs, marketing: v }))}
      {row('I agree to receive viewing and enquiry updates on WhatsApp', wa, setWa)}
      <Button title="Save" loading={busy} onPress={save} />
      <H2>Your data</H2>
      <Button variant="secondary" title="Privacy policy" onPress={() => Linking.openURL(`${SITE_URL}/privacy`)} />
      <Button variant="danger" title={me?.profile.status === 'DELETION_REQUESTED' ? 'Deletion requested' : 'Delete my account'} disabled={me?.profile.status === 'DELETION_REQUESTED'} onPress={() => Alert.alert('Delete account?', 'Your profile, saved homes and preferences will be deleted. Records we must keep by law are retained for the required period.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Request deletion', style: 'destructive', onPress: async () => { try { await api.me.requestDeletion(); await refresh(); } catch (e) { Alert.alert('Error', errorMessage(e)); } } },
      ])} />
    </ScrollView>
  );
}
export default function Page() { return <Screen><RequireAuth><Settings /></RequireAuth></Screen>; }
