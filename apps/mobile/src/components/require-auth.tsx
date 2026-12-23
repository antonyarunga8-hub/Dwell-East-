import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSession } from '@/lib/session';
import { Button, Empty, Loading } from './ui';

/** Gate for signed-in screens; permissions are still enforced by the API. */
export function RequireAuth({ children, title = 'Sign in to continue', body = 'Save homes, follow enquiries and manage viewings.' }: { children: ReactNode; title?: string; body?: string }) {
  const { status } = useSession();
  if (status === 'loading') return <Loading />;
  if (status === 'needs-registration') return <View style={{ flex: 1, justifyContent: 'center' }}><Empty title="Almost there" body="Finish setting up your account." action={<Button title="Continue" onPress={() => router.push('/complete-registration')} />} /></View>;
  if (status !== 'signed-in') return <View style={{ flex: 1, justifyContent: 'center' }}><Empty title={title} body={body} action={<Button title="Sign in" onPress={() => router.push('/sign-in')} />} /></View>;
  return <>{children}</>;
}
