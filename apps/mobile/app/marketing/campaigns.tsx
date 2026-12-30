import { FlatList, RefreshControl } from 'react-native';
import type { Campaign } from '@dwell-east/domain';
import { RequireAuth } from '@/components/require-auth';
import { ReviewButtons } from '@/components/review-buttons';
import { Badge, Card, Empty, ErrorBox, H2, P, Screen } from '@/components/ui';
import { humanise, money } from '@/lib/format';
import { useSession } from '@/lib/session';
import { usePalette } from '@/lib/theme';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

function Campaigns() {
  const c = usePalette();
  const { api } = useSession();
  const { run, busy } = useRun();
  const state = useApi(() => api.request<Campaign[]>('GET', '/api/v1/marketing/campaigns'), [api]);
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={(state.data ?? []).filter((x) => x.status !== 'ARCHIVED')}
      keyExtractor={(x) => x.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={state.error ? <ErrorBox message={state.error} onRetry={state.reload} /> : undefined}
      renderItem={({ item: x }) => (
        <Card style={{ gap: 8 }}>
          <H2>{x.name}</H2>
          <Badge label={humanise(x.status)} tone={x.status === 'ACTIVE' ? 'green' : x.status === 'IN_REVIEW' ? 'orange' : 'neutral'} />
          <P muted>{x.startsOn} to {x.endsOn}. {x.budgetMinor ? `Budget ${money(x.budgetMinor)}` : 'No paid budget'}.</P>
          <P>{x.audience}</P>
          {x.reviewNote ? <P muted>Returned: {x.reviewNote}</P> : null}
          <ReviewButtons status={x.status} authorUid={x.ownerUid} busy={busy === x.id} send={async (body) => { const ok = await run(x.id, () => api.request('POST', `/api/v1/marketing/campaigns/${x.id}/actions`, body)); if (ok) await state.reload(); return ok; }} />
        </Card>
      )}
      ListEmptyComponent={state.data ? <Empty title="No campaigns yet" body="Campaigns are created on the website and appear here." /> : undefined}
    />
  );
}
export default function Page() { return <Screen><RequireAuth><Campaigns /></RequireAuth></Screen>; }
