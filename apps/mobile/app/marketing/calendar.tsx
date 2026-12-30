import { useState } from 'react';
import { FlatList, Linking, RefreshControl, View } from 'react-native';
import { postState, type MarketingPost } from '@dwell-east/domain';
import { RequireAuth } from '@/components/require-auth';
import { ReviewButtons } from '@/components/review-buttons';
import { Segments } from '@/components/segments';
import { Badge, Button, Card, Empty, ErrorBox, H2, Input, P, Screen } from '@/components/ui';
import { dateTime, humanise } from '@/lib/format';
import { useSession } from '@/lib/session';
import { usePalette } from '@/lib/theme';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Show = 'all' | 'review' | 'ready' | 'done';
const KEEP: Record<Show, (p: MarketingPost) => boolean> = { all: (p) => !p.archivedAt && p.status !== 'CANCELLED', review: (p) => p.status === 'IN_REVIEW', ready: (p) => p.status === 'APPROVED', done: (p) => ['PUBLISHED', 'FAILED'].includes(p.status) };
const DAY = 86400_000;

function Calendar() {
  const c = usePalette();
  const { api } = useSession();
  const { run, busy } = useRun();
  const [show, setShow] = useState<Show>('all');
  const [link, setLink] = useState<{ id: string; url: string } | null>(null);
  // Two weeks back, so posts that were missed can still be recorded, and four weeks ahead.
  const [range] = useState(() => ({ from: new Date(Date.now() - 14 * DAY).toISOString(), to: new Date(Date.now() + 28 * DAY).toISOString() }));
  const state = useApi(() => api.request<MarketingPost[]>('GET', '/api/v1/marketing/posts', undefined, range), [api, range]);
  const act = async (p: MarketingPost, body: object) => { const ok = await run(p.id, () => api.request('POST', `/api/v1/marketing/posts/${p.id}/actions`, body)); if (ok) await state.reload(); return ok; };
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={(state.data ?? []).filter(KEEP[show])}
      keyExtractor={(p) => p.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={<View style={{ gap: 10 }}><Segments value={show} onChange={setShow} items={[['all', 'All'], ['review', 'To approve'], ['ready', 'To post'], ['done', 'Published or failed']]} />{state.error && <ErrorBox message={state.error} onRetry={state.reload} />}</View>}
      renderItem={({ item: p }) => { const s = postState(p); return (
        <Card style={{ gap: 8 }}>
          <H2>{p.title}</H2>
          <P muted>{dateTime(p.scheduledFor)}, {humanise(p.platform)}</P>
          <Badge label={humanise(s)} tone={s === 'FAILED' ? 'red' : s === 'PUBLISHED' ? 'green' : s === 'APPROVED' || s === 'SCHEDULED' ? 'mint' : 'orange'} />
          <P>{p.text}</P>
          {p.reviewNote ? <P muted>Note: {p.reviewNote}</P> : null}
          <ReviewButtons status={p.status} authorUid={p.authorUid} busy={busy === p.id} send={(b) => act(p, b)} />
          {p.status === 'APPROVED' && (link?.id === p.id
            ? <View style={{ gap: 8 }}><Input label="Link to the live post" autoCapitalize="none" keyboardType="url" value={link.url} onChangeText={(url) => setLink({ id: p.id, url })} /><Button small title="Save" loading={busy === p.id} disabled={!link.url} onPress={async () => { if (await act(p, { action: 'MARK_PUBLISHED', url: link.url.trim() })) setLink(null); }} /></View>
            : <Button small variant="secondary" title="I’ve posted it" onPress={() => setLink({ id: p.id, url: '' })} />)}
          {p.publishedUrl ? <Button small variant="ghost" title="See the live post" onPress={() => void Linking.openURL(p.publishedUrl!)} /> : null}
        </Card>
      ); }}
      ListEmptyComponent={state.data ? <Empty title="No posts here" body="Posts from the last two weeks and the next four appear here. Plan new ones on the website." /> : undefined}
    />
  );
}
export default function Page() { return <Screen><RequireAuth><Calendar /></RequireAuth></Screen>; }
