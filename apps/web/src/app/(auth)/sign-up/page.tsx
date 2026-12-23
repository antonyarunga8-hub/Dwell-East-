import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SignUpForm } from './sign-up-form';

export const metadata: Metadata = { title: 'Create your account', robots: { index: false } };
export default function Page() {
  return <Suspense><SignUpForm /></Suspense>;
}
