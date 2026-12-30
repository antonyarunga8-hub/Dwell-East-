import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { MARKETING_RESPONSIBILITIES, type MarketingTask } from '@dwell-east/domain';
import { RequireAuth } from '@/components/require-auth';
import { Segments } from '@/components/segments';
import { Badge, Button, Card, Empty, ErrorBox, H2, P, Screen } from '@/components/ui';
import { dateTime, humanise } from '@/lib/format';
import { useSession } from '@/lib/session';
import { usePalette } from '@/lib/theme';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

function Tasks() {
  const c = usePalette();
  const { api, me, can } = useSession();
  const { run, busy } = useRun();
  const [show, setShow] = useState<'mine' | 'all'>('mine');
  const state = useApi(() => api.request<MarketingTask[]>('GET', '/api/v1/marketing/tasks', undefined, { open: 'true' }), [api]);
  const uid = me?.profile.uid;
  const update = async (t: MarketingTask, status: string) => { if (await run(t.id, () => api.request('PUT', `/api/v1/marketing/tasks/${t.id}`, { status }))) await state.reload(); };
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={(state.data ?? []).filter((t) => show === 'all' || t.assigneeUid === uid)}
      keyExtractor={(t) => t.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={<View style={{ gap: 10 }}><Segments value={show} onChange={setShow} items={[['mine', 'My tasks'], ['all', 'Everyone']]} />{state.error && <ErrorBox message={state.error} onRetry={state.reload} />}</View>}
      renderItem={({ item: t }) => { const late = new Date(t.dueAt) < new Date(); const mine = can('marketing:approve') || !t.assigneeUid || [t.assigneeUid, t.createdBy].includes(uid ?? ''); return (
        <Card style={{ gap: 8 }}>
          <H2>{t.title}</H2>
          <P muted>{late ? 'Overdue: ' : 'Due '}{dateTime(t.dueAt)}{t.responsibility ? `, ${MARKETING_RESPONSIBILITIES[t.responsibility].title}` : ''}{t.assigneeUid ? '' : ', no owner'}</P>
          <Badge label={humanise(t.status)} tone={late ? 'red' : t.status === 'IN_PROGRESS' ? 'mint' : 'orange'} />
          {t.notes ? <P>{t.notes}</P> : null}
          {t.deliverable ? <P muted>Hand over: {t.deliverable}</P> : null}
          {mine && <View style={{ flexDirection: 'row', gap: 8 }}>{t.status === 'OPEN' && <Button small variant="secondary" title="Start" loading={busy === t.id} onPress={() => void update(t, 'IN_PROGRESS')} />}<Button small title="Done" loading={busy === t.id} onPress={() => void update(t, 'DONE')} /></View>}
        </Card>
      ); }}
      ListEmptyComponent={state.data ? <Empty title={show === 'mine' ? 'You have no open tasks' : 'No open tasks'} body="Marketing tasks appear here when someone or an automatic rule adds them." /> : undefined}
    />
  );
}
export default function Page() { return <Screen><RequireAuth><Tasks /></RequireAuth></Screen>; }
