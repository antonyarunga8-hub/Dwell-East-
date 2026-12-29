import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import type { SavedSearch } from '@dwell-east/domain';
import { PropertyCard } from '@/components/property-card';
import { RequireAuth } from '@/components/require-auth';
import { Segments } from '@/components/segments';
import { Button, Empty, ErrorBox, Screen } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';

function Searches() {
  const c = usePalette();
  const { api } = useSession();
  const state = useApi(() => api.me.savedSearches(), [api]);
  useFocusEffect(useCallback(() => { void state.reload(); }, [state.reload]));
  const run = async (fn: () => Promise<unknown>) => { try { await fn(); await state.reload(); } catch (e) { Alert.alert('Could not update', errorMessage(e)); } };
  const open = (s: SavedSearch) => router.push({ pathname: '/search', params: Object.fromEntries(Object.entries(s.query).map(([k, v]) => [k, String(v)])) });
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={state.data ?? []}
      keyExtractor={(s) => s.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={state.error ? <ErrorBox message={state.error} onRetry={state.reload} /> : undefined}
      renderItem={({ item: s }) => (
        <View style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border, padding: 14, gap: 10 }}>
          <Pressable accessibilityRole="link" onPress={() => open(s)}><Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>{s.name}</Text></Pressable>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small variant="secondary" title={s.alertsEnabled ? 'Alerts on' : 'Alerts off'} onPress={() => run(() => api.me.setSearchAlerts(s.id, !s.alertsEnabled))} />
            <Button small variant="ghost" title="Delete" onPress={() => run(() => api.me.deleteSearch(s.id))} />
          </View>
        </View>
      )}
      ListEmptyComponent={state.data ? <Empty title="No saved searches" body="Search for homes, then tap “Save this search”." /> : undefined}
    />
  );
}

function Saved() {
  const [tab, setTab] = useState<'homes' | 'searches'>('homes');
  return <View style={{ flex: 1 }}><View style={{ padding: 16, paddingBottom: 0 }}><Segments value={tab} onChange={setTab} items={[['homes', 'Homes'], ['searches', 'Searches']]} /></View>{tab === 'homes' ? <Homes /> : <Searches />}</View>;
}

function Homes() {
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
