import type { Metadata } from 'next';
import { SearchResults } from '@/components/property/search-results';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export const metadata: Metadata = {
  title: 'Homes to rent in Nairobi',
  description: 'Apartments, townhouses and houses to rent across Nairobi — filter by neighbourhood, rent, bedrooms and amenities.',
  alternates: { canonical: '/properties/for-rent' },
};
export default async function ForRentPage({ searchParams }: Props) {
  return <SearchResults searchParams={await searchParams} fixed={{ listingType: 'RENT' }} heading="Homes to rent in Nairobi" intro="Monthly rentals reviewed by our team before they go live." />;
}
