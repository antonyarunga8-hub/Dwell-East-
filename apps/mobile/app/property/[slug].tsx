import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Dimensions, FlatList, Linking, Modal, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { AMENITY_LABELS, upcomingViewingDates, viewingSlotOptions } from '@dwell-east/domain';
import { PropertyCard } from '@/components/property-card';
import { Badge, Button, Card, ErrorBox, H1, H2, Input, Loading, P } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';
import { humanise, priceLabel } from '@/lib/format';
import { SITE_URL } from '@/lib/env';

const W = Dimensions.get('window').width;

export default function PropertyScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const c = usePalette();
  const { api, status, me } = useSession();
  const state = useApi(() => api.properties.get(slug), [api, slug]);
  const [sheet, setSheet] = useState<'enquiry' | 'viewing' | null>(null);
  const [saved, setSaved] = useState<boolean | null>(null);

  if (state.loading && !state.data) return <Loading />;
  if (state.error || !state.data) return <ErrorBox message={state.error ?? 'Not found'} onRetry={state.reload} />;
  const { property: p, agent, agency, similar } = state.data;
  const available = p.status === 'AVAILABLE';

  async function toggleSave() {
    if (status !== 'signed-in') return router.push('/sign-in');
    try {
      if (saved) { await api.me.removeFavourite(p.id); setSaved(false); }
      else { await api.me.addFavourite(p.id); setSaved(true); }
    } catch (e) { Alert.alert('Could not save', errorMessage(e)); }
  }

  return (
    <>
      <Stack.Screen options={{ title: p.reference, headerRight: () => (
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Share" onPress={() => Share.share({ message: `${p.title} — ${SITE_URL}/property/${p.slug}` })}><Text style={{ fontSize: 20, color: c.primary }}>⇪</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={saved ? 'Remove from saved' : 'Save home'} onPress={toggleSave}><Text style={{ fontSize: 22, color: c.accent }}>{saved ? '♥' : '♡'}</Text></Pressable>
        </View>
      ) }} />
      <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: 120 }}>
        <FlatList
          horizontal pagingEnabled showsHorizontalScrollIndicator={false}
          data={p.media} keyExtractor={(m) => m.id}
          renderItem={({ item }) => <Image source={{ uri: item.url }} alt={item.alt} style={{ width: W, height: W * 0.75 }} contentFit="cover" />}
          ListEmptyComponent={<View style={{ width: W, height: W * 0.5, backgroundColor: c.mint }} />}
        />
        <View style={{ padding: 16, gap: 14 }}>
          {!available && <Badge tone="orange" label={humanise(p.status)} />}
          <Text style={{ fontSize: 26, fontWeight: '800', color: c.text }}>{priceLabel(p)}</Text>
          <H1>{p.title}</H1>
          <P muted>{p.locationLabel}{p.estate ? ` · ${p.estate}` : ''}</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Badge label={`${p.bedrooms} bed`} /><Badge label={`${p.bathrooms} bath`} />{p.sizeSqm ? <Badge label={`${p.sizeSqm} m²`} /> : null}<Badge label={humanise(p.furnishing)} />
            {p.verification === 'VERIFIED' && <Badge tone="green" label="Verified listing" />}
          </View>
          <P>{p.description}</P>
          {p.amenities.length > 0 && (
            <Card><H2>Amenities</H2><P muted style={{ marginTop: 6 }}>{p.amenities.map((a) => AMENITY_LABELS[a]).join(' · ')}</P></Card>
          )}
          {agent && (
            <Card style={{ gap: 6 }}>
              <H2>{agent.displayName}</H2>
              {agency && <P muted>{agency.name}</P>}
              {available && agent.phone && <Button small variant="secondary" title={`Call +${agent.phone}`} onPress={() => Linking.openURL(`tel:+${agent.phone}`)} />}
            </Card>
          )}
          {similar.length > 0 && <><H2>Similar homes</H2>{similar.slice(0, 3).map((s) => <PropertyCard key={s.id} p={s} />)}</>}
        </View>
      </ScrollView>
      {available && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, padding: 16, paddingBottom: 28, backgroundColor: c.surface, borderTopWidth: 1, borderColor: c.border }}>
          <View style={{ flex: 1 }}><Button variant="secondary" title="Enquire" onPress={() => setSheet('enquiry')} /></View>
          <View style={{ flex: 1 }}><Button title="Book viewing" onPress={() => setSheet('viewing')} /></View>
        </View>
      )}
      <Modal visible={!!sheet} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSheet(null)}>
        {sheet && <ContactSheet kind={sheet} propertyId={p.id} defaults={{ name: me?.profile.displayName ?? '', phone: me?.profile.phone ?? '', email: me?.profile.email ?? '' }} onClose={() => setSheet(null)} />}
      </Modal>
    </>
  );
}

function ContactSheet({ kind, propertyId, defaults, onClose }: { kind: 'enquiry' | 'viewing'; propertyId: string; defaults: { name: string; phone: string; email: string }; onClose: () => void }) {
  const c = usePalette();
  const { api } = useSession();
  const [f, setF] = useState({ ...defaults, message: '', note: '' });
  const [consent, setConsent] = useState(false);
  const days = upcomingViewingDates(14);
  const [date, setDate] = useState(days[0]!);
  const [slot, setSlot] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    if (kind === 'enquiry' && !consent) { setErrors({ consentToContact: 'Please agree to be contacted so the agent can reply.' }); return; }
    setBusy(true); setErrors({});
    try {
      if (kind === 'enquiry') await api.enquiries.create({ propertyId, name: f.name, phone: f.phone || undefined, email: f.email || undefined, message: f.message, consentToContact: true, source: 'MOBILE_ENQUIRY' });
      else await api.viewings.request({ propertyId, startsAt: slot, name: f.name, phone: f.phone, email: f.email || undefined, note: f.note || undefined });
      setDone(true);
    } catch (e) { setErrors(fieldErrorsOf(e)); Alert.alert('Please check your details', errorMessage(e)); } finally { setBusy(false); }
  }

  if (done) return (
    <View style={{ flex: 1, padding: 24, gap: 16, justifyContent: 'center', backgroundColor: c.background }}>
      <H1>{kind === 'enquiry' ? 'Enquiry sent' : 'Viewing requested'}</H1>
      <P muted>{kind === 'enquiry' ? 'The agent has been notified and will get back to you.' : 'The agent will confirm your viewing. You can follow it under Account → Viewings.'}</P>
      <Button title="Done" onPress={onClose} />
    </View>
  );
  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><H1>{kind === 'enquiry' ? 'Ask the agent' : 'Book a viewing'}</H1><Button small variant="ghost" title="Close" onPress={onClose} /></View>
      <Input label="Your name" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} error={errors.name} autoComplete="name" />
      <Input label="Phone" value={f.phone} onChangeText={(v) => setF({ ...f, phone: v })} error={errors.phone} keyboardType="phone-pad" autoComplete="tel" />
      <Input label={kind === 'enquiry' ? 'Email (optional if phone given)' : 'Email (optional)'} value={f.email} onChangeText={(v) => setF({ ...f, email: v })} error={errors.email} keyboardType="email-address" autoCapitalize="none" />
      {kind === 'enquiry' ? (
        <>
          <Input label="Message" multiline value={f.message} onChangeText={(v) => setF({ ...f, message: v })} error={errors.message} placeholder="When can I view it? Is parking included?" />
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => setConsent(!consent)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Text style={{ fontSize: 20, color: c.primary }}>{consent ? '☑' : '☐'}</Text>
            <P style={{ flex: 1 }}>I agree to be contacted by the agent about this property.</P>
          </Pressable>
          {errors.consentToContact && <Text style={{ color: c.danger }}>{errors.consentToContact}</Text>}
        </>
      ) : (
        <>
          <Text style={{ fontWeight: '600', color: c.text }}>Day</Text>
          <FlatList horizontal data={days} keyExtractor={(d) => d} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} renderItem={({ item }) => (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: item === date }} onPress={() => { setDate(item); setSlot(''); }} style={{ padding: 10, borderRadius: 14, borderWidth: 1, borderColor: item === date ? c.primary : c.border, backgroundColor: item === date ? c.primary : c.surface }}>
              <Text style={{ color: item === date ? c.onPrimary : c.text, fontWeight: '700' }}>{new Date(`${item}T12:00:00+03:00`).toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' })}</Text>
            </Pressable>
          )} />
          <Text style={{ fontWeight: '600', color: c.text }}>Time (Nairobi)</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {viewingSlotOptions(date).map((s) => (
              <Pressable key={s} accessibilityRole="button" accessibilityState={{ selected: s === slot }} onPress={() => setSlot(s)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: s === slot ? c.primary : c.border, backgroundColor: s === slot ? c.mint : c.surface }}>
                <Text style={{ color: c.text }}>{new Date(s).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi' })}</Text>
              </Pressable>
            ))}
          </View>
          {errors.startsAt && <Text style={{ color: c.danger }}>{errors.startsAt}</Text>}
          <Input label="Note (optional)" multiline value={f.note} onChangeText={(v) => setF({ ...f, note: v })} />
        </>
      )}
      <Button title={kind === 'enquiry' ? 'Send enquiry' : 'Request viewing'} loading={busy} disabled={kind === 'viewing' && !slot} onPress={submit} />
    </ScrollView>
  );
}
