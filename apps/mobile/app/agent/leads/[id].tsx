import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { LEAD_TRANSITIONS } from '@dwell-east/domain';
import { RequireAuth } from '@/components/require-auth';
import { Badge, Button, Card, ErrorBox, H1, H2, Input, Loading, Screen } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';
import { dateTime, humanise } from '@/lib/format';

const TYPES = ['CALL', 'WHATSAPP', 'SMS', 'EMAIL', 'MEETING', 'NOTE'] as const;

function Lead() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = usePalette();
  const { api } = useSession();
  const state = useApi(() => api.crm.lead(id), [api, id]);
  const [type, setType] = useState<(typeof TYPES)[number]>('CALL');
  const [summary, setSummary] = useState('');
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);

  if (state.loading && !state.data) return <Loading />;
  if (state.error || !state.data) return <ErrorBox message={state.error ?? 'Not found'} onRetry={state.reload} />;
  const { lead, activities, tasks } = state.data;
  const next = LEAD_TRANSITIONS[lead.stage].filter((s) => s !== lead.stage && s !== 'ASSIGNED' && s !== 'LOST');

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try { await fn(); await state.reload(); } catch (e) { Alert.alert('Could not update', errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
      <H1>{lead.name}</H1>
      <View style={{ flexDirection: 'row', gap: 6 }}><Badge tone="mint" label={humanise(lead.stage)} /><Badge label={`${lead.scoreBand} · ${lead.score}`} /></View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {lead.phone && <Button small title="Call" onPress={() => Linking.openURL(`tel:+${lead.phone}`)} />}
        {lead.phone && <Button small variant="secondary" title="WhatsApp" onPress={() => Linking.openURL(`https://wa.me/${lead.phone}`)} />}
        {lead.email && <Button small variant="secondary" title="Email" onPress={() => Linking.openURL(`mailto:${lead.email}`)} />}
      </View>
      <Card style={{ gap: 10 }}>
        <H2>Log activity</H2>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {TYPES.map((t) => (
            <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: t === type }} onPress={() => setType(t)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: t === type ? c.primary : c.background }}>
              <Text style={{ color: t === type ? c.onPrimary : c.text, fontWeight: '600' }}>{humanise(t)}</Text>
            </Pressable>
          ))}
        </View>
        <Input label="Summary" value={summary} onChangeText={setSummary} placeholder="e.g. Called, wants to view on Saturday" />
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: shared }} onPress={() => setShared(!shared)}><Text style={{ color: c.text }}>{shared ? '☑' : '☐'} Visible to the customer</Text></Pressable>
        <Button title="Save activity" loading={busy} disabled={summary.trim().length < 3} onPress={() => run(async () => { await api.crm.logActivity(id, { type, summary, customerVisible: shared }); setSummary(''); })} />
      </Card>
      {next.length > 0 && (
        <Card style={{ gap: 8 }}>
          <H2>Move stage</H2>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{next.map((s) => <Button key={s} small variant="secondary" title={humanise(s)} onPress={() => run(() => api.crm.changeStage(id, { to: s }))} />)}</View>
          {LEAD_TRANSITIONS[lead.stage].includes('LOST') && <Button small variant="ghost" title="Mark lost (not responsive)" onPress={() => run(() => api.crm.changeStage(id, { to: 'LOST', lostReason: 'NOT_RESPONSIVE' }))} />}
        </Card>
      )}
      {tasks.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length > 0 && (
        <Card style={{ gap: 8 }}>
          <H2>Open tasks</H2>
          {tasks.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').map((t) => (
            <View key={t.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: c.text, flex: 1 }}>{t.title}{'\n'}<Text style={{ color: c.muted, fontSize: 12 }}>Due {dateTime(t.dueAt)}</Text></Text>
              <Button small title="Done" onPress={() => run(() => api.crm.updateTask(t.id, { status: 'DONE' }))} />
            </View>
          ))}
        </Card>
      )}
      <H2>Timeline</H2>
      {activities.map((a) => (
        <View key={a.id} style={{ borderLeftWidth: 2, borderColor: c.mint, paddingLeft: 12 }}>
          <Text style={{ color: c.muted, fontSize: 12 }}>{humanise(a.type)} · {dateTime(a.at)}</Text>
          <Text style={{ color: c.text, fontWeight: '600' }}>{a.summary}</Text>
          {a.body ? <Text style={{ color: c.muted }}>{a.body}</Text> : null}
        </View>
      ))}
    </ScrollView>
  );
}
export default function Page() { return <Screen><RequireAuth><Lead /></RequireAuth></Screen>; }
