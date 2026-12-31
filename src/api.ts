/** Minimal CPFHub REST client used by the MCP tools. Base https://api.cpfhub.io, header x-api-key. */

export const BASE_URL = 'https://api.cpfhub.io';
export const DEFAULT_TIMEOUT_MS = 30_000;
/** Receita Federal can take longer than the other calls. */
export const REALTIME_TIMEOUT_MS = 60_000;

export class CPFHubApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = 'CPFHubApiError';
  }
}

export interface ApiOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof fetch;
  userAgent?: string;
  timeoutMs?: number;
  realtimeTimeoutMs?: number;
}

/** Reads the message from both API error formats. */
export function errorMessage(body: unknown, status: number): string {
  if (body && typeof body === 'object') {
    const b = body as { error?: unknown; message?: unknown };
    if (b.error && typeof b.error === 'object' && typeof (b.error as { message?: unknown }).message === 'string') {
      return (b.error as { message: string }).message;
    }
    if (typeof b.message === 'string') return b.message;
    if (typeof b.error === 'string') return b.error;
  }
  return `CPFHub API returned HTTP ${status}`;
}

export function normalizeCpf(cpf: unknown): string {
  const digits = String(cpf ?? '').replace(/\D/g, '');
  if (digits.length !== 11) throw new CPFHubApiError('Invalid CPF: it must have 11 digits.', 0);
  return digits;
}

export function normalizeBirthDate(value: unknown): string {
  const s = String(value ?? '').trim();
  let m = /^(\d{2})\/?(\d{2})\/?(\d{4})$/.exec(s);
  if (m) return `${m[1]}/${m[2]}/${m[3]}`;
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  throw new CPFHubApiError('Invalid birth_date: use DD/MM/AAAA or DDMMAAAA.', 0);
}

export async function callApi(
  opts: ApiOptions,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  realtime = false,
): Promise<unknown> {
  if (!opts.apiKey) {
    throw new CPFHubApiError(
      'CPFHUB_API_KEY is not set. Create a free key at https://app.cpfhub.io and add it to the MCP server env.',
      0,
    );
  }
  const f = opts.fetch ?? globalThis.fetch;
  const timeoutMs = realtime ? (opts.realtimeTimeoutMs ?? REALTIME_TIMEOUT_MS) : (opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  let text: string;
  try {
    res = await f(`${(opts.baseUrl ?? BASE_URL).replace(/\/+$/, '')}${path}`, {
      method,
      headers: {
        'x-api-key': opts.apiKey,
        accept: 'application/json',
        'user-agent': opts.userAgent ?? 'cpfhub-mcp',
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      // fetch keeps custom headers on a cross-origin redirect: following one would leak x-api-key.
      redirect: 'manual',
    });
    text = await res.text();
  } catch {
    if (controller.signal.aborted) {
      throw new CPFHubApiError(
        realtime
          ? `Real-time lookup timed out after ${timeoutMs / 1000}s. It may have completed and been billed: do not retry; check get_quota_info first.`
          : `Request timed out after ${timeoutMs / 1000}s.`,
        0,
      );
    }
    // The original message may contain the URL, which has the CPF.
    throw new CPFHubApiError('Could not reach the CPFHub.io API.', 0);
  } finally {
    clearTimeout(timer);
  }
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = text;
  }
  if (!res.ok) {
    const ra = res.headers.get('retry-after');
    const retryAfter = ra && Number.isFinite(Number(ra)) ? Math.ceil(Number(ra)) : undefined;
    throw new CPFHubApiError(errorMessage(json, res.status), res.status, retryAfter);
  }
  if (json && typeof json === 'object' && 'data' in json) return (json as { data: unknown }).data;
  return json;
}

export const lookupCpf = (opts: ApiOptions, cpf: unknown) => callApi(opts, 'GET', `/cpf/${normalizeCpf(cpf)}`);

export async function lookupCpfRealtime(opts: ApiOptions, cpf: unknown, birthDate: unknown) {
  const body = { cpf: normalizeCpf(cpf), birthDate: normalizeBirthDate(birthDate) };
  const data = (await callApi(opts, 'POST', '/cpf/realtime', body, true)) as Record<string, unknown>;
  if (data && typeof data === 'object' && data.deathYear === undefined) data.deathYear = null;
  return data;
}

export const getQuota = (opts: ApiOptions) => callApi(opts, 'GET', '/quota');
