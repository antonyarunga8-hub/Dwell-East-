import { Link } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { Badge, Empty, ErrorBox, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';
import { dateTime, humanise } from '@/lib/format';

/** Agent lead inbox — the same CRM records as the web workspace. */
function Leads() {
  const c = usePalette();
  const { api, can } = useSession();
  const [scope, setScope] = useState<'mine' | 'agency'>('mine');
  const dash = useApi(() => api.crm.dashboard(), [api]);
  const state = useApi(() => api.crm.leads({ scope, pageSize: 50 }), [api, scope]);
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={state.data?.items ?? []}
      keyExtractor={(l) => l.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={() => { void state.reload(); void dash.reload(); }} tintColor={c.primary} />}
      ListHeaderComponent={
        <View style={{ gap: 10 }}>
          {dash.data && (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[['New', dash.data.newLeads], ['Open', dash.data.openLeads], ['Overdue tasks', dash.data.overdueTasks]].map(([k, v]) => (
                <View key={k as string} style={{ flex: 1, backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border, padding: 12 }}>
                  <Text style={{ color: c.muted, fontSize: 12 }}>{k}</Text><Text style={{ color: c.text, fontSize: 24, fontWeight: '800' }}>{v}</Text>
                </View>
              ))}
            </View>
          )}
          {can('lead:read:agency') && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['mine', 'agency'] as const).map((s) => (
                <Pressable key={s} accessibilityRole="button" accessibilityState={{ selected: scope === s }} onPress={() => setScope(s)} style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: scope === s ? c.primary : c.surface, borderWidth: 1, borderColor: c.border }}>
                  <Text style={{ color: scope === s ? c.onPrimary : c.text, fontWeight: '700' }}>{s === 'mine' ? 'My leads' : 'Agency'}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {state.error && <ErrorBox message={state.error} onRetry={state.reload} />}
        </View>
      }
      renderItem={({ item: l }) => (
        <Link href={`/agent/leads/${l.id}`} asChild>
          <Pressable accessibilityRole="link" style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: l.escalated ? c.danger : c.border, padding: 14, gap: 6 }}>
            <Text style={{ fontWeight: '700', color: c.text }}>{l.name}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}><Badge tone="mint" label={humanise(l.stage)} /><Badge tone={l.scoreBand === 'HOT' ? 'red' : l.scoreBand === 'WARM' ? 'orange' : 'neutral'} label={l.scoreBand} /></View>
            <Text style={{ color: c.muted, fontSize: 12 }}>Last activity {dateTime(l.lastActivityAt)}</Text>
          </Pressable>
        </Link>
      )}
      ListEmptyComponent={state.data ? <Empty title="No leads" body="New enquiries on your listings appear here." /> : undefined}
    />
  );
}
export default function Page() { return <Screen><RequireAuth><Leads /></RequireAuth></Screen>; }
