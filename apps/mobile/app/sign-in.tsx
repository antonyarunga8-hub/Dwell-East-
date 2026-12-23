import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { Button, H1, Input, P } from '@/components/ui';
import { useSession } from '@/lib/session';
import { DEV_AUTH, firebaseConfigured } from '@/lib/env';
import { firebaseAuth } from '@/lib/firebase';
import { usePalette } from '@/lib/theme';

const DEV = [['dev-customer', 'Customer'], ['dev-agent', 'Agent'], ['dev-agency-admin', 'Agency admin']] as const;

function authMessage(code: string) {
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(code)) return 'Email or password is incorrect.';
  if (code === 'auth/email-already-in-use') return 'An account already exists for this email.';
  if (code === 'auth/weak-password') return 'Use at least 8 characters.';
  if (code === 'auth/network-request-failed') return 'Network problem. Check your connection.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Try again shortly.';
  return 'Something went wrong. Please try again.';
}

export default function SignIn() {
  const c = usePalette();
  const { status, setDevUser } = useSession();
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === 'signed-in') router.back();
    if (status === 'needs-registration') router.replace('/complete-registration');
  }, [status]);

  async function submit() {
    const auth = firebaseAuth();
    if (!auth) return;
    setBusy(true);
    try {
      const m = await import('firebase/auth');
      if (mode === 'in') await m.signInWithEmailAndPassword(auth, email.trim(), password);
      else if (mode === 'up') {
        if (password.length < 8) throw Object.assign(new Error(), { code: 'auth/weak-password' });
        const cred = await m.createUserWithEmailAndPassword(auth, email.trim(), password);
        await m.sendEmailVerification(cred.user);
        Alert.alert('Verify your email', 'We sent you a verification link. Open it, then come back to finish sign-up.');
      } else {
        await m.sendPasswordResetEmail(auth, email.trim()).catch((e: { code?: string }) => { if (e.code !== 'auth/user-not-found') throw e; });
        Alert.alert('Check your inbox', 'If an account exists for this email, a reset link is on its way.');
        setMode('in');
      }
    } catch (e) {
      Alert.alert('Sign-in problem', authMessage((e as { code?: string }).code ?? ''));
    } finally { setBusy(false); }
  }

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
      <H1>{mode === 'in' ? 'Welcome back' : mode === 'up' ? 'Create your account' : 'Reset password'}</H1>
      {DEV_AUTH && (
        <View style={{ gap: 8, padding: 14, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: c.warning }}>
          <P muted>Development sign-in (test identities, not real people)</P>
          {DEV.map(([uid, label]) => <Button key={uid} small variant="secondary" title={label} onPress={() => void setDevUser(uid)} />)}
        </View>
      )}
      {firebaseConfigured ? (
        <>
          <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          {mode !== 'reset' && <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />}
          <Button title={mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'} loading={busy} onPress={submit} />
          {mode === 'in' && <Button variant="ghost" title="Forgot password?" onPress={() => setMode('reset')} />}
          <Button variant="ghost" title={mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'} onPress={() => setMode(mode === 'in' ? 'up' : 'in')} />
        </>
      ) : !DEV_AUTH ? <P muted>Sign-in is not configured for this build.</P> : null}
    </ScrollView>
  );
}
