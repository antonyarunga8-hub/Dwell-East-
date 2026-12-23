import { useState } from 'react';
import { Alert, FlatList, RefreshControl, Text, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import type { CustomerViewing, PaymentStatusView } from '@dwell-east/contracts';
import { RequireAuth } from '@/components/require-auth';
import { Badge, Button, Empty, ErrorBox, Input, Screen } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';
import { dateTime, money } from '@/lib/format';

const STATUS: Record<string, [string, 'green' | 'orange' | 'red' | 'neutral' | 'mint']> = {
  REQUESTED: ['Awaiting agent', 'orange'], CONFIRMED: ['Confirmed', 'green'], RESCHEDULE_PROPOSED: ['New time proposed', 'mint'], COMPLETED: ['Completed', 'neutral'], NO_SHOW: ['Missed', 'red'], CANCELLED: ['Cancelled', 'neutral'], DECLINED: ['Declined', 'red'],
};
const TERMINAL = ['SUCCESSFUL', 'FAILED', 'CANCELLED', 'EXPIRED', 'REVERSED', 'RECONCILIATION_REQUIRED'];

/** M-Pesa viewing deposit. Success is only shown when the server reports SUCCESSFUL (verified Daraja callback). */
function Deposit({ v, amountMinor }: { v: CustomerViewing; amountMinor: number }) {
  const c = usePalette();
  const { api, me } = useSession();
  const [phone, setPhone] = useState(me?.profile.phone ?? '');
  const [key] = useState(() => Crypto.randomUUID());
  const [payment, setPayment] = useState<PaymentStatusView | null>(null);
  const [busy, setBusy] = useState(false);
  async function poll(id: string, tries = 0): Promise<void> {
    const p = await api.payments.status(id).catch(() => null);
    if (p) setPayment(p);
    if ((!p || !TERMINAL.includes(p.status)) && tries < 40) { await new Promise((r) => setTimeout(r, 3000)); return poll(id, tries + 1); }
  }
  async function pay() {
    setBusy(true);
    try { const p = await api.payments.initiate({ purpose: 'VIEWING_DEPOSIT', propertyId: v.propertyId, viewingId: v.id, phone, idempotencyKey: key }); setPayment(p); void poll(p.paymentId); }
    catch (e) { Alert.alert('Payment not started', errorMessage(e)); } finally { setBusy(false); }
  }
  if (payment) {
    const s = payment.status;
    return <Text accessibilityLiveRegion="polite" style={{ color: s === 'SUCCESSFUL' ? c.success : c.text, fontWeight: '600' }}>
      {s === 'SUCCESSFUL' ? `Paid — receipt ${payment.mpesaReceiptNumber}` : s === 'PENDING' || s === 'INITIATED' ? 'Check your phone and enter your M-Pesa PIN…' : s === 'RECONCILIATION_REQUIRED' ? 'We are confirming this payment with M-Pesa — please don’t pay again.' : `${payment.failureReason ?? 'Payment did not complete'}. No money was taken.`}
    </Text>;
  }
  return (
    <View style={{ gap: 8 }}>
      <Input label={`M-Pesa number for ${money(amountMinor)} deposit`} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Button small title="Send M-Pesa prompt" loading={busy} onPress={pay} />
    </View>
  );
}

function Viewings() {
  const c = usePalette();
  const { api } = useSession();
  const state = useApi(() => api.me.viewings(), [api]);
  const config = useApi(() => api.request<{ enabled: boolean; viewingDepositMinor: number | null }>('GET', '/api/v1/payments/config'), [api]);
  const [paying, setPaying] = useState<string | null>(null);
  const deposit = config.data?.enabled ? config.data.viewingDepositMinor : null;

  function cancel(v: CustomerViewing) {
    Alert.alert('Cancel viewing?', 'The agent will be notified and the slot released.', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Cancel viewing', style: 'destructive', onPress: async () => { try { await api.viewings.action(v.id, { action: 'CANCEL', reason: 'Cancelled by the customer in the app' }); await state.reload(); } catch (e) { Alert.alert('Could not cancel', errorMessage(e)); } } },
    ]);
  }

  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={state.data ?? []}
      keyExtractor={(v) => v.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={state.error ? <ErrorBox message={state.error} onRetry={state.reload} /> : undefined}
      renderItem={({ item: v }) => {
        const [label, tone] = STATUS[v.status] ?? [v.status, 'neutral'];
        const active = ['REQUESTED', 'CONFIRMED', 'RESCHEDULE_PROPOSED'].includes(v.status) && new Date(v.startsAt) > new Date();
        return (
          <View style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border, padding: 14, gap: 8 }}>
            <Text style={{ fontWeight: '700', color: c.text }}>{v.property?.title ?? 'Viewing'}</Text>
            <Text style={{ color: c.muted }}>{dateTime(v.startsAt)}</Text>
            <Badge tone={tone} label={label} />
            {active && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {v.status === 'RESCHEDULE_PROPOSED' && <Button small title="Accept new time" onPress={async () => { try { await api.viewings.action(v.id, { action: 'CONFIRM' }); await state.reload(); } catch (e) { Alert.alert('Error', errorMessage(e)); } }} />}
                {deposit && v.status !== 'RESCHEDULE_PROPOSED' && paying !== v.id && <Button small variant="secondary" title="Pay deposit" onPress={() => setPaying(v.id)} />}
                <Button small variant="ghost" title="Cancel" onPress={() => cancel(v)} />
              </View>
            )}
            {paying === v.id && deposit && <Deposit v={v} amountMinor={deposit} />}
          </View>
        );
      }}
      ListEmptyComponent={state.data ? <Empty title="No viewings yet" body="Book a viewing from any listing." /> : undefined}
    />
  );
}
export default function Page() { return <Screen><RequireAuth><Viewings /></RequireAuth></Screen>; }
