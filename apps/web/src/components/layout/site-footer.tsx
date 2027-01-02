import Link from 'next/link';
import { FEATURED_SEARCH_NEIGHBOURHOODS } from '@dwell-east/domain';
import { slugify } from '@dwell-east/utilities';
import { Logo } from '@/components/brand';

export function SiteFooter({ extraLinks = [] }: { extraLinks?: { label: string; href: string }[] }) {
  return (
    <footer className="mt-24 bg-brand text-[#E9F2EE]">
      <div className="container-page grid gap-10 py-16 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <p className="text-[#F8F7F2]"><Logo className="h-10 w-auto" /><span className="sr-only">Dwell East</span></p>
          <p className="mt-3 max-w-xs text-[15px] text-[#B8CEC6]">Find a place that feels like home in Nairobi — from people who know the neighbourhood.</p>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold text-white">Explore</p>
          <ul className="space-y-2 text-[15px] text-[#B8CEC6]">
            <li><Link href="/properties/for-rent" className="hover:text-white">Homes to rent</Link></li>
            <li><Link href="/properties/for-sale" className="hover:text-white">Homes for sale</Link></li>
            <li><Link href="/neighbourhoods" className="hover:text-white">Neighbourhoods</Link></li>
            <li><Link href="/guides" className="hover:text-white">Guides</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold text-white">Areas</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-[15px] text-[#B8CEC6]">
            {FEATURED_SEARCH_NEIGHBOURHOODS.slice(0, 8).map((n) => (
              <li key={n}><Link href={`/properties?location=${slugify(n)}`} className="hover:text-white">{n}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold text-white">Company</p>
          <ul className="space-y-2 text-[15px] text-[#B8CEC6]">
            <li><Link href="/for-agents" className="hover:text-white">For agents</Link></li>
            <li><Link href="/list-your-property" className="hover:text-white">List your property</Link></li>
            <li><Link href="/support" className="hover:text-white">Help & support</Link></li>
            <li><Link href="/privacy" className="hover:text-white">Privacy policy</Link></li>
            <li><Link href="/terms" className="hover:text-white">Terms of service</Link></li>
            {extraLinks.map((l) => <li key={l.href}><Link href={l.href} className="hover:text-white">{l.label}</Link></li>)}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-6 text-sm text-[#8FAAA0] md:flex-row md:justify-between">
          <p>© {new Date().getFullYear()} Dwell East. Nairobi, Kenya.</p>
          <p>Prices shown in Kenya Shillings unless stated.</p>
        </div>
      </div>
    </footer>
  );
}
