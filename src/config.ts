export interface Config {
  host: '127.0.0.1' | '0.0.0.0';
  port: number;
  catalogBaseUrl: URL;
  catalogCacheTtlMs: number;
  upstreamTimeoutMs: number;
  allowedOrigins: string[];
  allowedHosts: string[];
}

const LOOPBACK_HOSTS = ['127.0.0.1', 'localhost', '[::1]'];

function invalid(name: string): never {
  throw new Error(`Configuração inválida: ${name}`);
}

function allowedHost(raw: string): string {
  const ipv6 = raw.startsWith('[') && raw.endsWith(']');
  const forbidden = ipv6 ? /[/@?#\\*\s]/ : /[:/@?#\\*\s[\]]/;
  if (forbidden.test(raw)) return invalid('ALLOWED_HOSTS');
  try {
    return new URL(`http://${raw}`).hostname;
  } catch {
    return invalid('ALLOWED_HOSTS');
  }
}

function integer(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  const raw = env[name];
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(raw)) return invalid(name);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) return invalid(name);
  return value;
}

function boolean(env: NodeJS.ProcessEnv, name: string, fallback: boolean): boolean {
  const raw = env[name];
  if (raw === undefined) return fallback;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return invalid(name);
}

function origin(raw: string, name: string): URL {
  let value: URL;
  try {
    value = new URL(raw);
  } catch {
    return invalid(name);
  }
  if (
    !['http:', 'https:'].includes(value.protocol) ||
    value.username !== '' ||
    value.password !== '' ||
    value.pathname !== '/' ||
    value.search !== '' ||
    value.hash !== ''
  ) {
    return invalid(name);
  }
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const host = env.HOST ?? '127.0.0.1';
  if (host !== '127.0.0.1' && host !== '0.0.0.0') return invalid('HOST');

  const allowHttp = boolean(env, 'CATALOG_ALLOW_HTTP', false);
  const catalogBaseUrl = origin(
    env.CATALOG_BASE_URL ?? 'https://tdd-erp.teksystem.com.br',
    'CATALOG_BASE_URL',
  );
  if (catalogBaseUrl.protocol === 'http:' && !allowHttp) return invalid('CATALOG_BASE_URL');

  const allowedOrigins = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      if (item === '*' || item === 'null') return invalid('ALLOWED_ORIGINS');
      return origin(item, 'ALLOWED_ORIGINS').origin;
    });

  const allowedHosts = [
    ...LOOPBACK_HOSTS,
    ...(env.ALLOWED_HOSTS ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .map(allowedHost),
  ];

  return {
    host,
    port: integer(env, 'PORT', 3000, 1, 65_535),
    catalogBaseUrl,
    catalogCacheTtlMs: integer(env, 'CATALOG_CACHE_TTL_SECONDS', 300, 0, 3600) * 1000,
    upstreamTimeoutMs: integer(env, 'UPSTREAM_TIMEOUT_MS', 10_000, 100, 60_000),
    allowedOrigins,
    allowedHosts,
  };
}
