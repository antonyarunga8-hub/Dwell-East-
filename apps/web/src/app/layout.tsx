import type { Metadata, Viewport } from 'next';
import { Inter, Manrope } from 'next/font/google';
import './globals.css';
import { SessionProvider } from '@/lib/session';
import { ToastProvider } from '@/components/ui';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { CaptureAttribution } from '@/components/marketing/capture-attribution';
import { CmsBlocks } from '@/components/cms/blocks';
import { getSiteChrome } from '@/server/public-data';
import { siteUrl } from '@/lib/site';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', weight: ['600', '700', '800'], display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'Dwell East — Homes to rent and buy in Nairobi', template: '%s | Dwell East' },
  applicationName: 'Dwell East',
  description: 'Search homes to rent and buy across Nairobi neighbourhoods. Talk to agents, book viewings and keep track of the places you love.',
  openGraph: { type: 'website', siteName: 'Dwell East', locale: 'en_KE' },
  twitter: { card: 'summary_large_image' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#F8F7F2' }, { media: '(prefers-color-scheme: dark)', color: '#0F1715' }],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { banner, navigation, footer } = await getSiteChrome();
  return (
    <html lang="en-KE" className={`${inter.variable} ${manrope.variable}`}>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary">Skip to content</a>
        <SessionProvider>
          <ToastProvider>
            <CaptureAttribution />
            <SiteHeader extraLinks={navigation} />
            {banner && <aside aria-label="Announcement" className="container-page pt-4"><CmsBlocks blocks={[banner]} /></aside>}
            <main id="main">{children}</main>
            <SiteFooter extraLinks={footer} />
          </ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
