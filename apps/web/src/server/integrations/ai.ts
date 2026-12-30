import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { ServerEnv } from '@dwell-east/config';
import type { AiFailure, AiOutput } from '@dwell-east/domain';
import { aiOutputSchema, z } from '@dwell-east/validation';

/**
 * The marketing assistant’s only way out to an AI service. It sends text and gets one checked object back. No tools, no
 * browsing and no database access are ever offered to the model.
 */
/** `costMicros` is set when one request was charged at more than one price. */
export interface AiUse { model: string; inputTokens: number; outputTokens: number; costMicros?: number }
export interface AiAnswer extends AiUse { output: AiOutput }
export interface AiProvider {
  name: string;
  model: string;
  /** Most tokens an answer may use, thinking included. */
  maxOutputTokens: number;
  /** Cost in millionths of a US dollar. */
  cost: (inputTokens: number, outputTokens: number, model?: string) => number;
  /** The most one request can cost, however it ends. This much is held while it runs. */
  maxCost: (inputTokens: number) => number;
  generate: (r: { system: string; user: string }) => Promise<AiAnswer>;
  /** A free request that proves the key and model work. */
  check: () => Promise<void>;
}
/**
 * `usage` is set when the provider charged for an answer we could not use, so that the cost is still recorded. It is
 * 'unknown' when we stopped waiting: the provider may have finished and charged, so the full amount held is counted.
 */
export class AiError extends Error {
  constructor(readonly kind: AiFailure, detail: string, readonly usage: AiUse | 'unknown' | null = null) { super(detail); }
}

export const DEFAULT_ANTHROPIC_MODEL = 'claude-opus-5-6';
/** US dollars per million tokens, input and output, checked 2026-12-29. Other models need AI_INPUT_PRICE_USD and AI_OUTPUT_PRICE_USD. */
const PRICES: Record<string, [number, number]> = { 'claude-opus-5-6': [4, 20], 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-6': [2, 10], 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.5, 2.5], 'claude-opus-5': [5, 25], 'claude-opus-4-8': [5, 25] };
/** The dearest model a declined request can be passed to. Also used for a model we have no price for. */
const FALLBACK_PRICE: [number, number] = [5, 25];
const MAX_OUTPUT = 16_000;
const TIMEOUT_MS = 100_000;

/** Settings still missing for the chosen provider. Names only. */
export function missingAiSettings(env: ServerEnv): string[] {
  if (env.AI_PROVIDER === 'none') return ['AI_PROVIDER'];
  const priced = env.AI_INPUT_PRICE_USD && env.AI_OUTPUT_PRICE_USD;
  if (env.AI_PROVIDER === 'anthropic') return [...(env.ANTHROPIC_API_KEY ? [] : ['ANTHROPIC_API_KEY']), ...(priced || PRICES[env.AI_MODEL ?? DEFAULT_ANTHROPIC_MODEL] ? [] : ['AI_INPUT_PRICE_USD', 'AI_OUTPUT_PRICE_USD'])];
  return (['AI_COMPATIBLE_URL', 'AI_COMPATIBLE_KEY', 'AI_MODEL', 'AI_INPUT_PRICE_USD', 'AI_OUTPUT_PRICE_USD'] as const).filter((k) => !env[k]);
}

function parse(json: unknown, usage: AiUse): AiAnswer {
  const r = aiOutputSchema.safeParse(json);
  if (!r.success) throw new AiError('BAD_OUTPUT', r.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; '), usage);
  return { output: r.data as AiOutput, ...usage };
}
const asJson = (text: string, usage: AiUse) => { try { return JSON.parse(text) as unknown; } catch { throw new AiError('BAD_OUTPUT', 'The answer was not valid JSON', usage); } };

export function createAiProvider(env: ServerEnv, fetchImpl?: typeof fetch): AiProvider | null {
  if (missingAiSettings(env).length) return null;
  const configured: [number, number] | null = env.AI_INPUT_PRICE_USD && env.AI_OUTPUT_PRICE_USD ? [env.AI_INPUT_PRICE_USD, env.AI_OUTPUT_PRICE_USD] : null;
  const pricing = (model: string) => (used?: string): [number, number] => configured ?? PRICES[used ?? model] ?? FALLBACK_PRICE;
  // Dollars per million tokens and millionths of a dollar cancel out.
  const cost = (model: string) => (input: number, output: number, used?: string) => { const [i, o] = pricing(model)(used); return Math.ceil(input * i + output * o); };
  return env.AI_PROVIDER === 'anthropic' ? anthropic(env, cost(env.AI_MODEL ?? DEFAULT_ANTHROPIC_MODEL), fetchImpl) : compatible(env, cost(env.AI_MODEL!), fetchImpl ?? fetch);
}

function anthropic(env: ServerEnv, cost: AiProvider['cost'], fetchImpl?: typeof fetch): AiProvider {
  const model = env.AI_MODEL ?? DEFAULT_ANTHROPIC_MODEL;
  // No silent retries: a second attempt could be charged without being counted.
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: TIMEOUT_MS, maxRetries: 0, ...(fetchImpl ? { fetch: fetchImpl } : {}) });
  const failure = (e: unknown): AiError => {
    if (e instanceof AiError) return e;
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return new AiError('AUTH', `Status ${e.status}`);
    if (e instanceof Anthropic.RateLimitError) return new AiError('RATE_LIMIT', 'Status 429');
    if (e instanceof Anthropic.APIConnectionError) return new AiError('UNAVAILABLE', 'No answer from the provider', 'unknown');
    if (e instanceof Anthropic.APIError) return new AiError((e.status ?? 500) >= 500 ? 'UNAVAILABLE' : 'REJECTED', `Status ${e.status}: ${e.message}`.slice(0, 300));
    return new AiError('UNAVAILABLE', (e as Error).message.slice(0, 300));
  };
  return {
    name: 'Anthropic', model, maxOutputTokens: MAX_OUTPUT, cost,
    // Declined part-way, then answered in full by a second model: both are charged.
    maxCost: (input) => cost(input, MAX_OUTPUT) + cost(input + MAX_OUTPUT, MAX_OUTPUT, 'fallback'),
    async generate({ system, user }) {
      try {
        const res = await client.beta.messages.create({
          model, max_tokens: MAX_OUTPUT, system, messages: [{ role: 'user', content: user }],
          output_config: { effort: 'medium', format: betaZodOutputFormat(aiOutputSchema) },
          // If a safety check declines a harmless request, Anthropic may answer it with another Claude model instead.
          betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        });
        // The totals describe only the last attempt. `iterations` lists every attempt, each at its own model’s price.
        const attempts = (res.usage.iterations?.length ? res.usage.iterations : [res.usage]).map((u) => ({ model: ('model' in u && u.model) || res.model, input: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), output: u.output_tokens }));
        const usage: AiUse = { model: res.model, inputTokens: attempts.reduce((n, a) => n + a.input, 0), outputTokens: attempts.reduce((n, a) => n + a.output, 0), costMicros: attempts.reduce((n, a) => n + cost(a.input, a.output, a.model), 0) };
        if (res.stop_reason === 'refusal') throw new AiError('REFUSED', res.stop_details?.type === 'refusal' ? `Category: ${res.stop_details.category ?? 'not given'}` : 'Refused', usage);
        if (res.stop_reason === 'max_tokens' || res.stop_reason === 'model_context_window_exceeded') throw new AiError('TOO_LONG', res.stop_reason, usage);
        if (res.stop_reason !== 'end_turn') throw new AiError('BAD_OUTPUT', `Stopped: ${res.stop_reason}`, usage);
        return parse(asJson(res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join(''), usage), usage);
      } catch (e) { throw failure(e); }
    },
    check: async () => { await client.models.retrieve(model).catch((e) => { throw failure(e); }); },
  };
}

/** Any service with an OpenAI-style chat API and JSON schema answers. */
function compatible(env: ServerEnv, cost: AiProvider['cost'], fetchImpl: typeof fetch): AiProvider {
  const base = env.AI_COMPATIBLE_URL!.replace(/\/$/, '');
  const model = env.AI_MODEL!;
  const schema = z.toJSONSchema(aiOutputSchema, { target: 'draft-7', io: 'input' });
  async function call(path: string, body?: unknown): Promise<Record<string, unknown>> {
    let res: Response;
    // Redirects are refused so that the key can never follow one to another host.
    try { res = await fetchImpl(`${base}${path}`, { method: body ? 'POST' : 'GET', redirect: 'error', headers: { Authorization: `Bearer ${env.AI_COMPATIBLE_KEY}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(TIMEOUT_MS) }); }
    catch { throw new AiError('UNAVAILABLE', 'No answer from the provider', 'unknown'); }
    if (!res.ok) throw new AiError(res.status === 401 || res.status === 403 ? 'AUTH' : res.status === 429 ? 'RATE_LIMIT' : res.status >= 500 ? 'UNAVAILABLE' : 'REJECTED', `Status ${res.status}`);
    return (await res.json().catch(() => { throw new AiError('UNAVAILABLE', 'The provider sent an unreadable answer', 'unknown'); })) as Record<string, unknown>;
  }
  return {
    name: new URL(base).hostname, model, maxOutputTokens: MAX_OUTPUT, cost, maxCost: (input) => cost(input, MAX_OUTPUT),
    async generate({ system, user }) {
      const json = await call('/chat/completions', { model, max_tokens: MAX_OUTPUT, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], response_format: { type: 'json_schema', json_schema: { name: 'marketing_answer', strict: true, schema } } });
      const u = json.usage as { prompt_tokens?: number; completion_tokens?: number } | undefined;
      const choice = (json.choices as { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[] | undefined)?.[0];
      // Without a count, assume the most it could have cost: a limit that undercounts is no limit.
      const usage = { model, inputTokens: u?.prompt_tokens ?? Math.ceil((system.length + user.length) / 2), outputTokens: u?.completion_tokens ?? MAX_OUTPUT };
      if (choice?.message?.refusal) throw new AiError('REFUSED', 'Refused', usage);
      if (choice?.finish_reason === 'length') throw new AiError('TOO_LONG', 'length', usage);
      return parse(asJson(choice?.message?.content ?? '', usage), usage);
    },
    check: async () => { await call('/models'); },
  };
}
