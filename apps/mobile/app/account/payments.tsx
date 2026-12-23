import { FlatList, RefreshControl, Text, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { Badge, Empty, ErrorBox, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';
import { dateTime, humanise, money } from '@/lib/format';

function Payments() {
  const c = usePalette();
  const { api } = useSession();
  const state = useApi(() => api.me.payments(), [api]);
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={state.data ?? []}
      keyExtractor={(p) => p.paymentId}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={state.error ? <ErrorBox message={state.error} onRetry={state.reload} /> : undefined}
      renderItem={({ item: p }) => (
        <View style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border, padding: 14, gap: 6 }}>
          <Text style={{ fontWeight: '800', fontSize: 18, color: c.text }}>{money(p.amountMinor)}</Text>
          <Text style={{ color: c.muted }}>{humanise(p.purpose)} · {dateTime(p.initiatedAt)}</Text>
          <Badge tone={p.status === 'SUCCESSFUL' ? 'green' : p.status === 'FAILED' ? 'red' : 'orange'} label={p.status === 'RECONCILIATION_REQUIRED' ? 'Being checked' : humanise(p.status)} />
          {p.mpesaReceiptNumber && <Text style={{ color: c.text }}>Receipt {p.mpesaReceiptNumber}</Text>}
        </View>
      )}
      ListEmptyComponent={state.data ? <Empty title="No payments" body="Payments you make through Dwell East appear here." /> : undefined}
    />
  );
}
export default function Page() { return <Screen><RequireAuth><Payments /></RequireAuth></Screen>; }
