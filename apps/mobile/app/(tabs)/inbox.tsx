import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { Button, Empty, ErrorBox, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';
import { dateTime } from '@/lib/format';
import { mobileRouteForLink } from '@/lib/links';

function Inbox() {
  const c = usePalette();
  const { api } = useSession();
  const state = useApi(() => api.me.notifications(), [api]);
  useFocusEffect(useCallback(() => { void state.reload(); }, [state.reload]));
  const unread = (state.data ?? []).filter((n) => !n.readAt).map((n) => n.id);
  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={state.data ?? []}
      keyExtractor={(n) => n.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={<View style={{ gap: 8 }}>{state.error && <ErrorBox message={state.error} onRetry={state.reload} />}{unread.length > 0 && <Button small variant="secondary" title="Mark all as read" onPress={async () => { await api.me.markNotificationsRead(unread); await state.reload(); }} />}</View>}
      renderItem={({ item: n }) => (
        <Pressable accessibilityRole="button" onPress={async () => {
          if (!n.readAt) await api.me.markNotificationsRead([n.id]).catch(() => undefined);
          const target = mobileRouteForLink(n.link);
          if (target && target !== '/inbox') router.push(target as never);
          else void state.reload();
        }} style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: n.readAt ? c.border : c.accent, padding: 14, gap: 4 }}>
          <Text style={{ fontWeight: '700', color: c.text }}>{n.title}</Text>
          <Text style={{ color: c.muted }}>{n.body}</Text>
          <Text style={{ color: c.muted, fontSize: 12 }}>{dateTime(n.createdAt)}</Text>
        </Pressable>
      )}
      ListEmptyComponent={state.data ? <Empty title="You're all caught up" body="Replies, viewing updates and payment confirmations land here." /> : undefined}
    />
  );
}
export default function InboxTab() {
  return <Screen><RequireAuth><Inbox /></RequireAuth></Screen>;
}
