import type { Metadata } from 'next';
import { SearchResults } from '@/components/property/search-results';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export const metadata: Metadata = {
  title: 'Homes for sale in Nairobi',
  description: 'Apartments, houses and land for sale in Nairobi and surrounding areas, listed by agents and reviewed by Dwell East.',
  alternates: { canonical: '/properties/for-sale' },
};
export default async function ForSalePage({ searchParams }: Props) {
  return <SearchResults searchParams={await searchParams} fixed={{ listingType: 'SALE' }} heading="Homes for sale in Nairobi" intro="Homes and land for sale, from agents who know the area." />;
}
