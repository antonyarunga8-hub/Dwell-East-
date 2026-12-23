'use client';

import { PageHeader } from '@/components/layout/portal';
import { ListingForm } from '@/components/agent/listing-form';

export default function NewListingPage() {
  return (
    <>
      <PageHeader title="Add a listing" subtitle="Saved as a private draft until you submit it for review." />
      <ListingForm />
    </>
  );
}
