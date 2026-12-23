import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, RefreshControl } from 'react-native';
import { PropertyCard } from '@/components/property-card';
import { RequireAuth } from '@/components/require-auth';
import { Empty, ErrorBox, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';

function Saved() {
  const c = usePalette();
  const { api } = useSession();
  const state = useApi(() => api.me.favourites(), [api]);
  useFocusEffect(useCallback(() => { void state.reload(); }, [state.reload]));
  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      data={state.data ?? []}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <PropertyCard p={item} />}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={state.error ? <ErrorBox message={state.error} onRetry={state.reload} /> : undefined}
      ListEmptyComponent={state.data ? <Empty title="Nothing saved yet" body="Tap the heart on a home to keep it here — it syncs with the website." /> : undefined}
    />
  );
}
export default function SavedTab() {
  return <Screen><RequireAuth title="Your shortlist" body="Sign in to save homes across your phone and the web."><Saved /></RequireAuth></Screen>;
}
