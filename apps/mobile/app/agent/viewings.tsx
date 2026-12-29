import { useState } from 'react';
import { Alert, FlatList, Linking, RefreshControl, Text, View } from 'react-native';
import type { Viewing } from '@dwell-east/domain';
import type { ViewingActionBody } from '@dwell-east/validation';
import { RequireAuth } from '@/components/require-auth';
import { Segments } from '@/components/segments';
import { SlotPicker } from '@/components/slot-picker';
import { Badge, Button, Empty, ErrorBox, Input, Screen } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';
import { dateTime, humanise } from '@/lib/format';

type Step = { id: string; kind: 'DECLINE' | 'CANCEL' | 'COMPLETE' | 'PROPOSE' } | null;
type Outcome = Extract<ViewingActionBody, { action: 'COMPLETE' }>['outcome'];
const TONE = { REQUESTED: 'orange', CONFIRMED: 'green', RESCHEDULE_PROPOSED: 'mint', COMPLETED: 'neutral', NO_SHOW: 'red', CANCELLED: 'neutral', DECLINED: 'red' } as const;

function Viewings() {
  const c = usePalette();
  const { api, can } = useSession();
  const [scope, setScope] = useState<'own' | 'agency'>('own');
  const [show, setShow] = useState<'todo' | 'past'>('todo');
  const state = useApi(() => api.crm.viewings({ scope }), [api, scope]);
  const [step, setStep] = useState<Step>(null);
  const [text, setText] = useState('');
  const [slot, setSlot] = useState('');
  const [outcome, setOutcome] = useState<Outcome>('INTERESTED');
  const [busy, setBusy] = useState(false);
  const todo = (v: Viewing) => ['REQUESTED', 'CONFIRMED', 'RESCHEDULE_PROPOSED'].includes(v.status);
  const items = (state.data ?? []).filter((v) => todo(v) === (show === 'todo')).sort((a, b) => (show === 'todo' ? 1 : -1) * a.startsAt.localeCompare(b.startsAt));

  async function act(v: Viewing, body: ViewingActionBody) {
    setBusy(true);
    try { await api.viewings.action(v.id, body); setStep(null); await state.reload(); } catch (e) { Alert.alert('Could not update', errorMessage(e)); } finally { setBusy(false); }
  }
  const start = (v: Viewing, kind: NonNullable<Step>['kind']) => { setText(''); setSlot(''); setOutcome('INTERESTED'); setStep({ id: v.id, kind }); };

  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      keyboardShouldPersistTaps="handled"
      data={items}
      keyExtractor={(v) => v.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={
        <View style={{ gap: 10 }}>
          {can('viewing:manage:agency') && <Segments value={scope} onChange={setScope} items={[['own', 'Mine'], ['agency', 'Agency']]} />}
          <Segments value={show} onChange={setShow} items={[['todo', 'To do'], ['past', 'Last 7 days']]} />
          {state.error && <ErrorBox message={state.error} onRetry={state.reload} />}
        </View>
      }
      renderItem={({ item: v }) => {
        const started = new Date(v.startsAt) <= new Date();
        const kind = step?.id === v.id ? step.kind : null;
        return (
          <View style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border, padding: 14, gap: 10 }}>
            <Text style={{ color: c.text, fontWeight: '800', fontSize: 17 }}>{dateTime(v.startsAt)}</Text>
            <Text style={{ color: c.text }}>{v.customerName}</Text>
            <Badge tone={TONE[v.status]} label={humanise(v.status)} />
            {v.outcome && <Text style={{ color: c.muted }}>Outcome: {humanise(v.outcome)}</Text>}
            {!kind && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {v.customerPhone && <Button small variant="secondary" title="Call" onPress={() => Linking.openURL(`tel:+${v.customerPhone}`)} />}
                {v.status === 'REQUESTED' && !started && <Button small title="Confirm" loading={busy} onPress={() => act(v, { action: 'CONFIRM' })} />}
                {(v.status === 'REQUESTED' || v.status === 'CONFIRMED') && !started && <Button small variant="secondary" title="New time" onPress={() => start(v, 'PROPOSE')} />}
                {v.status === 'REQUESTED' && <Button small variant="ghost" title="Decline" onPress={() => start(v, 'DECLINE')} />}
                {v.status === 'CONFIRMED' && started && <Button small title="Record outcome" onPress={() => start(v, 'COMPLETE')} />}
                {v.status === 'CONFIRMED' && started && <Button small variant="ghost" title="No-show" loading={busy} onPress={() => act(v, { action: 'NO_SHOW' })} />}
                {v.status === 'CONFIRMED' && !started && <Button small variant="ghost" title="Cancel" onPress={() => start(v, 'CANCEL')} />}
              </View>
            )}
            {kind === 'PROPOSE' && <SlotPicker propertyId={v.propertyId} value={slot} onChange={setSlot} />}
            {kind === 'COMPLETE' && <Segments value={outcome} onChange={setOutcome} items={[['INTERESTED', 'Interested'], ['NEEDS_FOLLOW_UP', 'Follow up'], ['NOT_INTERESTED', 'Not interested']]} />}
            {kind && kind !== 'PROPOSE' && <Input label={kind === 'COMPLETE' ? 'Notes (internal, optional)' : 'Reason (the customer sees this)'} value={text} onChangeText={setText} multiline />}
            {kind && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button small title="Save" loading={busy} disabled={kind === 'PROPOSE' ? !slot : kind !== 'COMPLETE' && text.trim().length < 3} onPress={() => act(v, kind === 'PROPOSE' ? { action: 'PROPOSE_RESCHEDULE', startsAt: slot } : kind === 'COMPLETE' ? { action: 'COMPLETE', outcome, notes: text || undefined } : { action: kind, reason: text })} />
                <Button small variant="ghost" title="Back" onPress={() => setStep(null)} />
              </View>
            )}
          </View>
        );
      }}
      ListEmptyComponent={state.data ? <Empty title="No viewings" body={show === 'todo' ? 'New requests from customers appear here.' : 'Finished and cancelled viewings appear here.'} /> : undefined}
    />
  );
}
export default function Page() { return <Screen><RequireAuth><Viewings /></RequireAuth></Screen>; }
