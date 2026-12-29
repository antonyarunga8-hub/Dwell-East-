import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, RefreshControl, Text, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { Segments } from '@/components/segments';
import { Badge, Button, Empty, ErrorBox, Screen } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';
import { dateTime, humanise } from '@/lib/format';

const OPEN = ['OPEN', 'IN_PROGRESS'];

function Tasks() {
  const c = usePalette();
  const { api, can } = useSession();
  const [scope, setScope] = useState<'mine' | 'agency'>('mine');
  const [busy, setBusy] = useState<string | null>(null);
  const state = useApi(() => api.crm.tasks({ scope }), [api, scope]);
  const now = new Date().toISOString();
  const open = (state.data ?? []).filter((t) => OPEN.includes(t.status)).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  async function done(id: string) {
    setBusy(id);
    try { await api.crm.updateTask(id, { status: 'DONE' }); await state.reload(); } catch (e) { Alert.alert('Could not update', errorMessage(e)); } finally { setBusy(null); }
  }
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={open}
      keyExtractor={(t) => t.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={<View style={{ gap: 10 }}>{can('task:manage:agency') && <Segments value={scope} onChange={setScope} items={[['mine', 'My tasks'], ['agency', 'Agency']]} />}{state.error && <ErrorBox message={state.error} onRetry={state.reload} />}</View>}
      renderItem={({ item: t }) => {
        const late = t.dueAt < now;
        return (
          <View style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: late ? c.danger : c.border, padding: 14, gap: 8 }}>
            <Text style={{ color: c.text, fontWeight: '700' }}>{t.title}</Text>
            <Text style={{ color: late ? c.danger : c.muted }}>{late ? 'Overdue: ' : 'Due '}{dateTime(t.dueAt)}</Text>
            {(t.priority === 'HIGH' || t.priority === 'URGENT') && <Badge tone={t.priority === 'URGENT' ? 'red' : 'orange'} label={humanise(t.priority)} />}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button small title="Done" loading={busy === t.id} onPress={() => done(t.id)} />
              {t.leadId && <Button small variant="secondary" title="Open lead" onPress={() => router.push(`/agent/leads/${t.leadId}`)} />}
            </View>
          </View>
        );
      }}
      ListEmptyComponent={state.data ? <Empty title="Nothing due" body="Follow-ups you or the system create appear here." /> : undefined}
    />
  );
}
export default function Page() { return <Screen><RequireAuth><Tasks /></RequireAuth></Screen>; }
