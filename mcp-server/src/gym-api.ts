import { AuthClient, type Session } from '@supabase/auth-js';
import type { ZodType } from 'zod';

const timeoutMs = 10_000;

export class GymProgressError extends Error {}

function serviceUrl(value: string, name: string) {
  const url = URL.canParse(value) ? new URL(value) : null;
  const localHttp =
    url?.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    !url ||
    (url.protocol !== 'https:' && !localHttp) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new GymProgressError(`Preverite naslov v ${name}. Uporabite HTTPS ali lokalni HTTP.`);
  }
  return url.href.replace(/\/+$/, '');
}

function readSetting(env: NodeJS.ProcessEnv, name: string) {
  const value = env[name];
  if (!value?.trim()) throw new GymProgressError(`Manjka okoljska spremenljivka ${name}.`);
  return value;
}

async function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit) {
  return fetch(input, { ...init, redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
}

export class GymApi {
  private readonly baseUrl: string;
  private readonly auth: InstanceType<typeof AuthClient>;
  private readonly email: string;
  private readonly password: string;
  private session?: Session;
  private login?: Promise<Session>;

  constructor(env: NodeJS.ProcessEnv) {
    this.baseUrl = serviceUrl(readSetting(env, 'GYMPROGRESS_API_URL'), 'GYMPROGRESS_API_URL');
    const url = serviceUrl(
      readSetting(env, 'GYMPROGRESS_SUPABASE_URL'),
      'GYMPROGRESS_SUPABASE_URL',
    );
    this.email = readSetting(env, 'GYMPROGRESS_AGENT_EMAIL').trim();
    this.password = readSetting(env, 'GYMPROGRESS_AGENT_PASSWORD');
    const key = readSetting(env, 'GYMPROGRESS_SUPABASE_PUBLISHABLE_KEY');
    this.auth = new AuthClient({
      url: `${url}/auth/v1`,
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      fetch: async (input, init) => {
        try {
          return await fetchWithTimeout(input, init);
        } catch {
          return new Response(null, { status: 503 });
        }
      },
    });
  }

  private async signIn() {
    try {
      const { data, error } = await this.auth.signInWithPassword({
        email: this.email,
        password: this.password,
      });
      if (!error && data.session) return data.session;
    } catch {
      // SDK errors can include the upstream response.
    }
    throw new GymProgressError('Prijava razvojnega računa GymProgress ni uspela.');
  }

  private async accessToken(rejected?: string) {
    if (
      this.session &&
      this.session.access_token !== rejected &&
      (this.session.expires_at ?? 0) * 1000 > Date.now() + 30_000
    ) {
      return this.session.access_token;
    }
    this.login ??= this.signIn()
      .then((session) => {
        this.session = session;
        return session;
      })
      .finally(() => {
        this.login = undefined;
      });
    return (await this.login).access_token;
  }

  async request<T>(path: '/exercises' | '/programs', output: ZodType<T>, payload?: unknown) {
    const send = async (token: string) => {
      try {
        return await fetchWithTimeout(`${this.baseUrl}${path}`, {
          method: payload === undefined ? 'GET' : 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
          },
          body: payload === undefined ? undefined : JSON.stringify(payload),
        });
      } catch {
        throw new GymProgressError('API GymProgress ni dosegljiv ali se ni pravočasno odzval.');
      }
    };

    const token = await this.accessToken();
    let response = await send(token);
    if (response.status === 401) {
      // Express zavrne neveljavno sejo pred izvajanjem poslovne operacije.
      await response.body?.cancel();
      response = await send(await this.accessToken(token));
    }
    if (!response.ok) {
      await response.body?.cancel();
      const messages: Record<number, string> = {
        400: 'API GymProgress je zavrnil podatke. Preverite vnos in ID-je vaj.',
        401: 'API GymProgress je zavrnil sejo razvojnega računa.',
        403: 'Razvojni račun nima dostopa za to dejanje.',
        429: 'API GymProgress je omejil število zahtev. Poskusite pozneje.',
      };
      throw new GymProgressError(
        messages[response.status] ?? `Napaka API-ja GymProgress (HTTP ${response.status}).`,
      );
    }

    const data: unknown = await response.json().catch(() => undefined);
    const result = output.safeParse(data);
    if (!result.success) throw new GymProgressError('API GymProgress je vrnil neveljaven odgovor.');
    return result.data;
  }
}
