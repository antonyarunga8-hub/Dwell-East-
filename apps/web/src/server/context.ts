import type { ServerEnv } from '@dwell-east/config';
import type { DocStore } from './store/types';
import type { DarajaGateway } from './integrations/daraja';
import type { WhatsAppGateway } from './integrations/whatsapp';
import type { EmailGateway } from './integrations/email';
import type { PushGateway } from './integrations/push';
import type { MarketingConnectors } from './integrations/marketing';
import type { AiProvider } from './integrations/ai';
import type { BlobStore } from './integrations/blob';

/**
 * Everything a service needs, injected. Production wiring lives in container.ts; tests build a context with the
 * MemoryStore and recording test doubles (clearly named Fake*), never presented as real integrations.
 */
export interface ServiceContext {
  store: DocStore;
  env: ServerEnv;
  now: () => Date;
  integrations: {
    daraja: DarajaGateway | null;
    whatsapp: WhatsAppGateway | null;
    email: EmailGateway | null;
    push: PushGateway | null;
    /** Only the connections whose settings are present. */
    marketing: MarketingConnectors;
    /** null until a provider, its key and its price are set. */
    ai: AiProvider | null;
  };
  /** Uploaded image storage; null when not configured (uploads then fail with INTEGRATION_UNAVAILABLE). */
  blobs: BlobStore | null;
  /** Remove the sign-in identity when an account is erased; null when no identity provider is configured. */
  deleteIdentity: ((uid: string) => Promise<void>) | null;
  /** Invalidate cached public pages (Next.js revalidateTag in the app; recorded in tests). */
  revalidate: (tags: string[]) => void;
}

export const cacheTags = {
  property: (id: string) => `property:${id}`,
  search: 'search',
  sitemap: 'sitemap',
  location: (slug: string) => `location:${slug}`,
  agent: (id: string) => `agent:${id}`,
  cms: (slug: string) => `cms:${slug}`,
  cmsAll: 'cms',
  homepage: 'homepage',
};
