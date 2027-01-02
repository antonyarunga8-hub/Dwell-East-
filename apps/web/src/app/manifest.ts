import type { MetadataRoute } from 'next';
import { brandColors } from '@dwell-east/design-tokens';

/** Name, colours and icons for people who add the site to their home screen. There is no offline mode. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Dwell East',
    short_name: 'Dwell East',
    description: 'Homes to rent and buy in Nairobi.',
    start_url: '/',
    display: 'minimal-ui',
    background_color: brandColors.ivory,
    theme_color: brandColors.green,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
