import type {
  ActivityBody, EnquiryBody, ManualLeadBody, OwnerEnquiryBody, SavedSearchBody, TaskCreateBody, LeadAssignBody, LeadStageChangeBody, PaymentInitiateBody, ProfileUpdateBody,
  RegistrationCompleteBody, TaskUpdateBody, ViewingActionBody, ViewingRequestBody,
} from '@dwell-east/validation';
import type { ApiResponse, Page, PublicProperty, PropertyDetail, SearchSuggestion, EnquiryResult, PaymentStatusView, MeResponse, LeadDetail, AgentDashboardSummary, CustomerEnquiry, CustomerEnquiryDetail, CustomerViewing } from '@dwell-east/contracts';
import type { SavedSearch, Lead, Viewing, Notification, CrmTask } from '@dwell-east/domain';

export class ApiClientError extends Error {
  constructor(public readonly code: string, message: string, public readonly status: number, public readonly fields?: Record<string, string>) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  /** Returns a fresh Firebase ID token, or null when signed out. */
  getToken?: () => Promise<string | null>;
  /** Extra headers per request (e.g. development identity header in local dev). */
  getHeaders?: () => Promise<Record<string, string>> | Record<string, string>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

type Query = Record<string, string | number | boolean | string[] | undefined | null>;

function toQuery(q?: Query): string {
  if (!q) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === '') continue;
    p.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** Typed client shared by the web app's client components and the Expo mobile app. */
export function createApiClient(opts: ApiClientOptions) {
  const doFetch = opts.fetchImpl ?? fetch;

  async function send(method: string, path: string, body?: unknown, query?: Query, timeoutMs?: number): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
    const token = await opts.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
    Object.assign(headers, await opts.getHeaders?.());
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs ?? opts.timeoutMs ?? (isForm ? 120_000 : 20_000));
    try {
      return await doFetch(`${opts.baseUrl}${path}${toQuery(query)}`, { method, headers, body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body), signal: controller.signal });
    } catch (e) {
      throw new ApiClientError('NETWORK_ERROR', (e as Error).name === 'AbortError' ? 'The request timed out. Check your connection.' : 'Network unavailable. Check your connection.', 0);
    } finally {
      clearTimeout(timer);
    }
  }

  async function request<T>(method: string, path: string, body?: unknown, query?: Query, timeoutMs?: number): Promise<T> {
    const res = await send(method, path, body, query, timeoutMs);
    let json: ApiResponse<T>;
    try {
      json = (await res.json()) as ApiResponse<T>;
    } catch {
      throw new ApiClientError('INTERNAL', `Unexpected response (${res.status})`, res.status);
    }
    if (!json.ok) throw new ApiClientError(json.error.code, json.error.message, res.status, json.error.fields);
    return json.data;
  }

  /** Fetch a permission-checked file. Errors use the same envelope as `request`. */
  async function download(path: string): Promise<Blob> {
    const res = await send('GET', path);
    if (res.ok) return res.blob();
    const json = (await res.json().catch(() => null)) as ApiResponse<never> | null;
    throw new ApiClientError(json && !json.ok ? json.error.code : 'INTERNAL', json && !json.ok ? json.error.message : `Download failed (${res.status})`, res.status);
  }

  return {
    request,
    download,
    properties: {
      search: (q: Query) => request<Page<PublicProperty>>('GET', '/api/v1/properties', undefined, q),
      get: (idOrSlug: string) => request<PropertyDetail>('GET', `/api/v1/properties/${encodeURIComponent(idOrSlug)}`),
      suggestions: (q: string) => request<SearchSuggestion[]>('GET', '/api/v1/search/suggestions', undefined, { q }),
    },
    slots: (propertyId: string, date: string) => request<{ slots: string[] }>('GET', `/api/v1/properties/${encodeURIComponent(propertyId)}/slots`, undefined, { date }),
    ownerEnquiry: (input: OwnerEnquiryBody) => request<{ reference: string }>('POST', '/api/v1/sourcing/owner-enquiries', input),
    enquiries: {
      create: (input: EnquiryBody) => request<EnquiryResult>('POST', '/api/v1/enquiries', input),
    },
    viewings: {
      request: (input: ViewingRequestBody) => request<{ viewing: Viewing; leadId: string }>('POST', '/api/v1/viewings', input),
      action: (id: string, input: ViewingActionBody) => request<{ viewing: Viewing }>('POST', `/api/v1/viewings/${id}/actions`, input),
    },
    me: {
      get: () => request<MeResponse>('GET', '/api/v1/me'),
      update: (input: ProfileUpdateBody) => request<MeResponse>('PATCH', '/api/v1/me', input),
      completeRegistration: (input: RegistrationCompleteBody) => request<MeResponse>('POST', '/api/v1/me/registration', input),
      favourites: () => request<PublicProperty[]>('GET', '/api/v1/me/favourites'),
      addFavourite: (propertyId: string) => request<{ saved: true }>('POST', '/api/v1/me/favourites', { propertyId }),
      removeFavourite: (propertyId: string) => request<{ saved: false }>('DELETE', '/api/v1/me/favourites', undefined, { propertyId }),
      savedSearches: () => request<SavedSearch[]>('GET', '/api/v1/me/saved-searches'),
      saveSearch: (input: SavedSearchBody) => request<SavedSearch>('POST', '/api/v1/me/saved-searches', input),
      setSearchAlerts: (id: string, alertsEnabled: boolean) => request<SavedSearch>('PATCH', `/api/v1/me/saved-searches/${id}`, { alertsEnabled }),
      deleteSearch: (id: string) => request<{ ok: true }>('DELETE', `/api/v1/me/saved-searches/${id}`),
      enquiries: () => request<CustomerEnquiry[]>('GET', '/api/v1/me/enquiries'),
      enquiry: (id: string) => request<CustomerEnquiryDetail>('GET', `/api/v1/me/enquiries/${id}`),
      viewings: () => request<CustomerViewing[]>('GET', '/api/v1/me/viewings'),
      payments: () => request<PaymentStatusView[]>('GET', '/api/v1/me/payments'),
      notifications: () => request<Notification[]>('GET', '/api/v1/me/notifications'),
      markNotificationsRead: (ids: string[]) => request<{ updated: number }>('POST', '/api/v1/me/notifications', { ids }),
      requestDeletion: (reason?: string) => request<{ status: string }>('POST', '/api/v1/me/deletion-request', { reason }),
      registerPushToken: (token: string, platform: 'ios' | 'android') => request<{ ok: true }>('POST', '/api/v1/me/push-tokens', { token, platform }),
    },
    payments: {
      initiate: (input: PaymentInitiateBody) => request<PaymentStatusView>('POST', '/api/v1/payments/stk-push', input),
      status: (paymentId: string) => request<PaymentStatusView>('GET', `/api/v1/payments/${paymentId}`),
    },
    crm: {
      dashboard: () => request<AgentDashboardSummary>('GET', '/api/v1/crm/dashboard'),
      leads: (q?: Query) => request<Page<Lead>>('GET', '/api/v1/crm/leads', undefined, q),
      lead: (id: string) => request<LeadDetail>('GET', `/api/v1/crm/leads/${id}`),
      createLead: (input: ManualLeadBody) => request<Lead>('POST', '/api/v1/crm/leads', input),
      changeStage: (id: string, input: LeadStageChangeBody) => request<Lead>('POST', `/api/v1/crm/leads/${id}/stage`, input),
      assign: (id: string, input: LeadAssignBody) => request<Lead>('POST', `/api/v1/crm/leads/${id}/assign`, input),
      logActivity: (id: string, input: ActivityBody) => request<unknown>('POST', `/api/v1/crm/leads/${id}/activities`, input),
      tasks: (q?: Query) => request<CrmTask[]>('GET', '/api/v1/crm/tasks', undefined, q),
      createTask: (input: TaskCreateBody) => request<CrmTask>('POST', '/api/v1/crm/tasks', input),
      viewings: (q?: Query) => request<Viewing[]>('GET', '/api/v1/viewings', undefined, q),
      updateTask: (id: string, input: TaskUpdateBody) => request<CrmTask>('PATCH', `/api/v1/crm/tasks/${id}`, input),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
