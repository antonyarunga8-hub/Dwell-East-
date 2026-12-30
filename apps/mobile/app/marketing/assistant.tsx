import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { AI_FAILURES, STATEMENT_LABELS, type AiRun, type AiState } from '@dwell-east/domain';
import { RequireAuth } from '@/components/require-auth';
import { Segments } from '@/components/segments';
import { Badge, Button, Card, ErrorBox, H2, Input, Loading, P, Screen } from '@/components/ui';
import { humanise } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Task = 'QUESTION' | 'NEXT_ACTIONS' | 'RESULTS' | 'SOCIAL_POST';
const OFF: Partial<Record<AiState, string>> = { NOT_CONFIGURED: 'No AI provider is connected yet.', OFF: 'The assistant is switched off. The platform owner can switch it on.' };

function Assistant() {
  const { api } = useSession();
  const { run, busy } = useRun();
  const status = useApi(() => api.request<{ state: AiState }>('GET', '/api/v1/marketing/ai'), [api]);
  const [task, setTask] = useState<Task>('QUESTION');
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<AiRun | null>(null);
  // One id per question, so a second tap is answered once and paid for once.
  const [requestId, setRequestId] = useState(() => Crypto.randomUUID());
  const off = status.data && OFF[status.data.state];
  const ask = () => run('ask', async () => { setAnswer(await api.request<AiRun>('POST', '/api/v1/marketing/ai/runs', { requestId, task, instructions: text, platforms: task === 'SOCIAL_POST' ? ['FACEBOOK', 'INSTAGRAM'] : [] }, undefined, 130_000)); setRequestId(Crypto.randomUUID()); });
  const o = answer?.output;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
      <P muted>It writes suggestions only. It cannot publish, send or spend. Do not type customer names or phone numbers.</P>
      {status.error && <ErrorBox message={status.error} onRetry={status.reload} />}
      {!status.data && status.loading && <Loading />}
      {off && <Card><P>{off}</P></Card>}
      {status.data && !off && <>
        <Segments value={task} onChange={setTask} items={[['QUESTION', 'Ask a question'], ['NEXT_ACTIONS', 'What next?'], ['RESULTS', 'Explain results'], ['SOCIAL_POST', 'Write a post']]} />
        <Input label={task === 'QUESTION' ? 'Your question' : 'Anything it should know (optional)'} value={text} onChangeText={setText} multiline />
        <Button title="Ask" loading={busy === 'ask'} disabled={task === 'QUESTION' && text.trim().length < 5} onPress={() => void ask()} />
        {busy === 'ask' && <P muted>This can take a minute or two.</P>}
      </>}
      {answer && !o && <Card><P>{answer.status === 'RUNNING' ? 'Still working. The answer will be on the website shortly.' : AI_FAILURES[answer.failure ?? 'UNAVAILABLE']}</P></Card>}
      {o && <>
        {answer.warnings.length > 0 && <Card><H2>Check first</H2>{answer.warnings.map((w) => <P key={w}>{w}</P>)}</Card>}
        <Card style={{ gap: 10 }}><P>{o.summary}</P>{o.statements.map((s, i) => <View key={i} style={{ gap: 4 }}><Badge label={STATEMENT_LABELS[s.kind]} tone={s.kind === 'VERIFIED_FACT' ? 'green' : s.kind === 'MISSING' ? 'red' : 'neutral'} /><P>{s.text}</P></View>)}</Card>
        {o.drafts.map((d, i) => <Card key={i} style={{ gap: 8 }}><H2>{humanise(d.platform)}: {d.title}</H2><P>{d.text}</P></Card>)}
        {(o.drafts.length > 0 || o.actions.length > 0) && <P muted>To use a draft or a suggested task, open this answer in the AI assistant on the website.</P>}
      </>}
    </ScrollView>
  );
}
export default function Page() { return <Screen><RequireAuth><Assistant /></RequireAuth></Screen>; }
