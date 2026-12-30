import { useState } from 'react';
import { View } from 'react-native';
import { Button, Input, P } from '@/components/ui';
import { useSession } from '@/lib/session';

/** Send for review, approve or return. The server checks permission again, and nobody approves their own work. */
export function ReviewButtons({ status, authorUid, busy, send }: { status: string; authorUid: string; busy: boolean; send: (body: object) => Promise<boolean> }) {
  const { can, me } = useSession();
  const [note, setNote] = useState<string | null>(null);
  if (status === 'DRAFT') return <Button small title="Send for review" loading={busy} onPress={() => void send({ action: 'SUBMIT' })} />;
  if (status !== 'IN_REVIEW') return null;
  if (!can('marketing:approve')) return <P muted>Waiting for a marketing manager</P>;
  if (authorUid === me?.profile.uid && !can('settings:manage')) return <P muted>Another manager must approve your work</P>;
  if (note !== null) return (
    <View style={{ gap: 8 }}>
      <Input label="What needs to change?" value={note} onChangeText={setNote} multiline />
      <View style={{ flexDirection: 'row', gap: 8 }}><Button small title="Return" loading={busy} disabled={note.trim().length < 3} onPress={async () => { if (await send({ action: 'RETURN', note })) setNote(null); }} /><Button small variant="ghost" title="Cancel" onPress={() => setNote(null)} /></View>
    </View>
  );
  return <View style={{ flexDirection: 'row', gap: 8 }}><Button small title="Approve" loading={busy} onPress={() => void send({ action: 'APPROVE' })} /><Button small variant="secondary" title="Return" onPress={() => setNote('')} /></View>;
}
