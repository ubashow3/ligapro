import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import express from 'express';
import type { Request, Response } from 'express';
import { Pool } from 'pg';
import { createServer as createViteServer } from 'vite';

interface StoredSystemAdmin {
  id: string;
  nome: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  installedAt: string;
}

interface AdminSessionPayload {
  sub: string;
  nome: string;
  email: string;
  role: 'admin_sistema';
  exp: number;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const ADMIN_FILE = path.resolve(DATA_DIR, 'system-admin.json');
const SESSION_SECRET_FILE = path.resolve(DATA_DIR, '.session-secret');
const LEAGUE_PIX_FILE = path.resolve(DATA_DIR, 'league-pix-config.json');
const LEAGUE_BRAND_FILE = path.resolve(DATA_DIR, 'league-brand-config.json');
const MP_PAYMENTS_FILE = path.resolve(DATA_DIR, 'mp-payments.json');
if (
  !ADMIN_FILE.startsWith(`${DATA_DIR}${path.sep}`) ||
  !SESSION_SECRET_FILE.startsWith(`${DATA_DIR}${path.sep}`) ||
  !LEAGUE_PIX_FILE.startsWith(`${DATA_DIR}${path.sep}`) ||
  !LEAGUE_BRAND_FILE.startsWith(`${DATA_DIR}${path.sep}`) ||
  !MP_PAYMENTS_FILE.startsWith(`${DATA_DIR}${path.sep}`)
) {
  throw new Error('Invalid server storage path');
}

const DEFAULT_SUPABASE_URL = 'https://gppghubdzgfkqbwflgzx.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_7WL9LC96Ipn21OreH7uKkg_NeXevgTr';
const STORAGE_BUCKET = 'midia-liga';
const REQUIRED_SUPABASE_TABLES = [
  'perfis',
  'campeonatos',
  'times',
  'atletas',
  'partidas',
  'eventos_partida',
  'posts',
  'comentarios',
] as const;

interface StoredLeagueBrandConfig {
  leagueCity: string;
  leagueName: string;
  updatedAt: string;
}

interface StoredLeaguePixConfig {
  leaguePixKey: string;
  leaguePixReceiverName: string;
  leaguePixCity: string;
  updatedAt: string;
}

interface StoredMpPaymentRecord {
  paymentId: string;
  campeonatoId: string;
  clubId: string;
  clubName: string;
  mode: 'all' | 'taxa' | 'multas';
  round: number | null;
  amount: number;
  status: string;
  statusDetail?: string;
  qrCode?: string;
  qrCodeBase64?: string;
  ticketUrl?: string;
  expiresAt?: string;
  createdAt: string;
  approvedAt?: string;
}

function getOrCreateSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv) return fromEnv;
  try {
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const existing = fs.readFileSync(SESSION_SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(SESSION_SECRET_FILE, generated, {
      encoding: 'utf8',
      mode: 0o600,
    });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = getOrCreateSessionSecret();
const ADMIN_SESSION_COOKIE = 'ligapro_admin_session';
const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 25;
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(req: Request, res: Response): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_ATTEMPTS) {
    res.status(429).json({
      error: 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.',
    });
    return false;
  }
  entry.count += 1;
  return true;
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyScryptPassword(
  password: string,
  salt: string,
  storedHex: string
): boolean {
  const candidate = Buffer.from(hashPasswordScrypt(password, salt), 'hex');
  const expected = Buffer.from(storedHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function getEnvAdminConfig(): {
  nome: string;
  email: string;
  password: string;
} | null {
  const email = process.env.SYSTEM_ADMIN_EMAIL?.trim().toLowerCase() ?? '';
  const password = process.env.SYSTEM_ADMIN_PASSWORD ?? '';
  if (!email || !password) return null;
  const nome = process.env.SYSTEM_ADMIN_NAME?.trim() || 'Administrador Geral';
  return { nome, email, password };
}

function readStoredAdmin(): StoredSystemAdmin | null {
  try {
    if (!fs.existsSync(ADMIN_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredSystemAdmin>;
    if (
      typeof parsed?.id === 'string' &&
      typeof parsed?.nome === 'string' &&
      typeof parsed?.email === 'string' &&
      typeof parsed?.passwordHash === 'string' &&
      typeof parsed?.passwordSalt === 'string'
    ) {
      return parsed as StoredSystemAdmin;
    }
    return null;
  } catch {
    return null;
  }
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

function signAdminToken(payload: AdminSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminToken(token: string): AdminSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as AdminSessionPayload;
    if (
      parsed?.role !== 'admin_sistema' ||
      typeof parsed?.sub !== 'string' ||
      typeof parsed?.email !== 'string' ||
      typeof parsed?.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function buildPublicAdminSession(user: {
  id: string;
  nome: string;
  email: string;
}): {
  user: { id: string; nome: string; email: string; tipo: 'admin_sistema' };
  token: string;
} {
  const token = signAdminToken({
    sub: user.id,
    nome: user.nome,
    email: user.email,
    role: 'admin_sistema',
    exp: Date.now() + ADMIN_SESSION_TTL_MS,
  });
  return {
    user: {
      id: user.id,
      nome: user.nome,
      email: user.email,
      tipo: 'admin_sistema',
    },
    token,
  };
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || forwardedProto === 'https';
}

function readCookieValue(req: Request, name: string): string {
  const raw = req.headers.cookie;
  if (typeof raw !== 'string' || !raw) return '';
  const parts = raw.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eqIndex + 1).trim());
      } catch {
        return part.slice(eqIndex + 1).trim();
      }
    }
  }
  return '';
}

function extractAdminToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) return bearer;
  }
  return readCookieValue(req, ADMIN_SESSION_COOKIE);
}

function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSeconds = Math.floor(ADMIN_SESSION_TTL_MS / 1000);
  const attrs = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
    isHttpsRequest(req) ? 'SameSite=None; Secure' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearAdminSessionCookie(req: Request, res: Response): void {
  const attrs = [
    `${ADMIN_SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttpsRequest(req) ? 'SameSite=None; Secure' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function getMpAccessToken(): string {
  return process.env.MERCADOPAGO_ACCESS_TOKEN?.trim() || '';
}

function getMpWebhookSecret(): string {
  return process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim() || '';
}

function resolvePublicAppUrl(req: Request): string | null {
  const envUrl = process.env.APP_URL?.trim();
  if (
    envUrl &&
    envUrl.startsWith('https://') &&
    !envUrl.includes('MY_APP_URL') &&
    !envUrl.includes('localhost')
  ) {
    return envUrl.replace(/\/+$/, '');
  }
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = Array.isArray(protoHeader)
    ? protoHeader[0]
    : protoHeader?.split(',')[0]?.trim();
  const host = req.headers.host;
  if (proto === 'https' && host && !host.includes('localhost')) {
    return `https://${host}`;
  }
  return null;
}

function isMercadoPagoCredentialLike(value: string): boolean {
  const upper = value.trim().toUpperCase();
  return upper.startsWith('APP_USR-') || upper.startsWith('TEST-');
}

function getDefaultLeagueCity(): string {
  return process.env.LEAGUE_CITY?.trim().slice(0, 50) || 'Ubatuba';
}

function getDefaultLeagueName(): string {
  const city = getDefaultLeagueCity();
  return (
    process.env.LEAGUE_NAME?.trim().slice(0, 80) ||
    (city.toLowerCase() === 'ubatuba'
      ? 'Liga Ubatubense de Futebol'
      : `Liga de Futebol de ${city}`)
  );
}

function readLeagueBrandConfig(): StoredLeagueBrandConfig {
  const fallbackCity = getDefaultLeagueCity();
  const fallbackName = getDefaultLeagueName();
  try {
    if (!fs.existsSync(LEAGUE_BRAND_FILE)) {
      return {
        leagueCity: fallbackCity,
        leagueName: fallbackName,
        updatedAt: '',
      };
    }
    const raw = fs.readFileSync(LEAGUE_BRAND_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredLeagueBrandConfig>;
    const city =
      typeof parsed.leagueCity === 'string' && parsed.leagueCity.trim()
        ? parsed.leagueCity.trim().slice(0, 50)
        : fallbackCity;
    const name =
      typeof parsed.leagueName === 'string' && parsed.leagueName.trim()
        ? parsed.leagueName.trim().slice(0, 80)
        : fallbackName;
    return {
      leagueCity: city,
      leagueName: name,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return {
      leagueCity: fallbackCity,
      leagueName: fallbackName,
      updatedAt: '',
    };
  }
}

function writeLeagueBrandConfig(config: StoredLeagueBrandConfig): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(LEAGUE_BRAND_FILE, JSON.stringify(config, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function readLeaguePixConfig(): StoredLeaguePixConfig {
  const brand = readLeagueBrandConfig();
  const defaultReceiver = brand.leagueName.toUpperCase().slice(0, 60) || 'LIGA UBATUBENSE DE FUTEBOL';
  const defaultCity = brand.leagueCity.toUpperCase().slice(0, 30) || 'UBATUBA';
  try {
    if (!fs.existsSync(LEAGUE_PIX_FILE)) {
      return {
        leaguePixKey: '',
        leaguePixReceiverName: defaultReceiver,
        leaguePixCity: defaultCity,
        updatedAt: '',
      };
    }
    const raw = fs.readFileSync(LEAGUE_PIX_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredLeaguePixConfig>;
    const rawStoredKey =
      typeof parsed.leaguePixKey === 'string' ? parsed.leaguePixKey : '';
    return {
      leaguePixKey: isMercadoPagoCredentialLike(rawStoredKey) ? '' : rawStoredKey,
      leaguePixReceiverName:
        typeof parsed.leaguePixReceiverName === 'string' && parsed.leaguePixReceiverName
          ? parsed.leaguePixReceiverName
          : defaultReceiver,
      leaguePixCity:
        typeof parsed.leaguePixCity === 'string' && parsed.leaguePixCity
          ? parsed.leaguePixCity
          : defaultCity,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return {
      leaguePixKey: '',
      leaguePixReceiverName: defaultReceiver,
      leaguePixCity: defaultCity,
      updatedAt: '',
    };
  }
}

function writeLeaguePixConfig(config: StoredLeaguePixConfig): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(LEAGUE_PIX_FILE, JSON.stringify(config, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

const SUPABASE_BOOTSTRAP_SQL = `CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.perfis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  email text NOT NULL,
  tipo text NOT NULL DEFAULT 'torcedor',
  avatar_url text,
  time_favorito_id uuid,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.campeonatos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  temporada text NOT NULL DEFAULT '2026',
  formato text NOT NULL DEFAULT 'pontos_corridos',
  status text NOT NULL DEFAULT 'em_andamento',
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.times (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campeonato_id uuid REFERENCES public.campeonatos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  sigla text NOT NULL,
  escudo_url text,
  aprovado boolean NOT NULL DEFAULT true,
  taxa_paga boolean NOT NULL DEFAULT false,
  pontos integer NOT NULL DEFAULT 0,
  jogos integer NOT NULL DEFAULT 0,
  vitorias integer NOT NULL DEFAULT 0,
  empates integer NOT NULL DEFAULT 0,
  derrotas integer NOT NULL DEFAULT 0,
  gols_pro integer NOT NULL DEFAULT 0,
  gols_contra integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.atletas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  perfil_id uuid REFERENCES public.perfis(id) ON DELETE SET NULL,
  time_id uuid REFERENCES public.times(id) ON DELETE CASCADE,
  nome text NOT NULL,
  numero_camisa integer NOT NULL DEFAULT 0,
  posicao text NOT NULL DEFAULT 'Meio-campo',
  foto_url text,
  gols integer NOT NULL DEFAULT 0,
  assistencias integer NOT NULL DEFAULT 0,
  cartoes_amarelos integer NOT NULL DEFAULT 0,
  cartoes_vermelhos integer NOT NULL DEFAULT 0,
  suspenso boolean NOT NULL DEFAULT false,
  craque_jogo integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.partidas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campeonato_id uuid REFERENCES public.campeonatos(id) ON DELETE CASCADE,
  rodada integer NOT NULL DEFAULT 1,
  time_casa_id uuid NOT NULL REFERENCES public.times(id) ON DELETE CASCADE,
  time_fora_id uuid NOT NULL REFERENCES public.times(id) ON DELETE CASCADE,
  gols_casa integer NOT NULL DEFAULT 0,
  gols_fora integer NOT NULL DEFAULT 0,
  data_hora timestamptz,
  local_campo text,
  status text NOT NULL DEFAULT 'agendado',
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.eventos_partida (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partida_id uuid NOT NULL REFERENCES public.partidas(id) ON DELETE CASCADE,
  atleta_id uuid REFERENCES public.atletas(id) ON DELETE SET NULL,
  time_id uuid REFERENCES public.times(id) ON DELETE SET NULL,
  tipo text NOT NULL,
  minuto integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  autor_nome text NOT NULL,
  autor_tipo text NOT NULL,
  conteudo text NOT NULL,
  imagem_url text,
  curtidas integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.comentarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  autor_nome text NOT NULL,
  texto text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['perfis','campeonatos','times','atletas','partidas','eventos_partida','posts','comentarios']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "liga_public_all" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "liga_public_all" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);', tbl);
  END LOOP;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES ('midia-liga', 'midia-liga', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "midia_liga_public_all" ON storage.objects;
CREATE POLICY "midia_liga_public_all" ON storage.objects
  FOR ALL TO anon, authenticated
  USING (bucket_id = 'midia-liga')
  WITH CHECK (bucket_id = 'midia-liga');`;

function getSupabaseServerConfig() {
  const envUrl = process.env.SUPABASE_URL?.trim() || '';
  const envAnonKey = process.env.SUPABASE_ANON_KEY?.trim() || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  const dbUrl = process.env.SUPABASE_DB_URL?.trim() || '';
  const validEnvUrl = envUrl.startsWith('https://') || envUrl.startsWith('http://');
  const usingCustomSupabase = Boolean(validEnvUrl && envAnonKey);
  return {
    url: validEnvUrl ? envUrl.replace(/\/+$/, '') : DEFAULT_SUPABASE_URL,
    anonKey: usingCustomSupabase ? envAnonKey : DEFAULT_SUPABASE_ANON_KEY,
    serviceRoleKey,
    dbUrl,
    usingCustomSupabase,
  };
}

interface SupabaseBootstrapStatus {
  configured: boolean;
  usingCustomSupabase: boolean;
  supabaseUrl: string;
  serviceRoleConfigured: boolean;
  dbUrlConfigured: boolean;
  schemaReady: boolean;
  bucketReady: boolean;
  tablesFound: number;
  totalTables: number;
  lastError: string | null;
  lastBootstrapAt: string | null;
}

let lastBootstrapAt: string | null = null;
let lastBootstrapError: string | null = null;
let bootstrapPromise: Promise<SupabaseBootstrapStatus & { message: string }> | null = null;

async function checkSupabaseSchemaStatus(): Promise<SupabaseBootstrapStatus> {
  const cfg = getSupabaseServerConfig();
  let tablesFound = 0;
  let bucketReady = false;
  let checkError: string | null = lastBootstrapError;

  if (cfg.dbUrl && /^postgres(ql)?:\/\//i.test(cfg.dbUrl)) {
    const isLocalDb = /localhost|127\.0\.0\.1/i.test(cfg.dbUrl);
    const pool = new Pool({
      connectionString: cfg.dbUrl,
      ssl: isLocalDb ? undefined : { rejectUnauthorized: false },
      connectionTimeoutMillis: 8000,
    });
    try {
      const tblRes = await pool.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ANY($1::text[])`,
        [Array.from(REQUIRED_SUPABASE_TABLES)]
      );
      tablesFound = tblRes.rows.length;

      const bucketRes = await pool.query<{ id: string }>(
        `SELECT id FROM storage.buckets WHERE id = $1 LIMIT 1`,
        [STORAGE_BUCKET]
      );
      bucketReady = bucketRes.rows.length > 0;
      checkError = null;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const rawMsg = err instanceof Error ? err.message : 'Erro ao verificar PostgreSQL.';
      checkError =
        code === 'ENETUNREACH' || /ENETUNREACH/i.test(rawMsg)
          ? 'Conexão direta IPv6 inacessível. No Supabase, clique em Connect e copie a URI do Session Pooler (IPv4).'
          : rawMsg;
    } finally {
      await pool.end().catch(() => {});
    }
  }

  if (tablesFound === 0 && cfg.url && cfg.anonKey) {
    try {
      const client = createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const checks = await Promise.all(
        REQUIRED_SUPABASE_TABLES.map((tbl) =>
          client.from(tbl).select('id', { head: true, count: 'exact' }).limit(1)
        )
      );
      tablesFound = checks.filter((r) => !r.error).length;
      if (tablesFound === REQUIRED_SUPABASE_TABLES.length) {
        checkError = null;
      } else {
        const firstErr = checks.find((r) => r.error)?.error?.message;
        if (firstErr && !checkError) {
          checkError = firstErr;
        }
      }
      if (!bucketReady) {
        const { error: listErr } = await client.storage.from(STORAGE_BUCKET).list('', { limit: 1 });
        bucketReady = !listErr;
      }
    } catch {
      // Ignore transient network errors during status check
    }
  }

  if (!bucketReady && cfg.serviceRoleKey && cfg.url) {
    try {
      const admin = createClient(cfg.url, cfg.serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data } = await admin.storage.getBucket(STORAGE_BUCKET);
      if (data) bucketReady = true;
    } catch {
      // Ignore
    }
  }

  return {
    configured: Boolean(cfg.url && cfg.anonKey),
    usingCustomSupabase: cfg.usingCustomSupabase,
    supabaseUrl: cfg.url,
    serviceRoleConfigured: Boolean(cfg.serviceRoleKey),
    dbUrlConfigured: Boolean(cfg.dbUrl),
    schemaReady: tablesFound === REQUIRED_SUPABASE_TABLES.length,
    bucketReady,
    tablesFound,
    totalTables: REQUIRED_SUPABASE_TABLES.length,
    lastError: checkError,
    lastBootstrapAt,
  };
}

async function bootstrapSupabaseDatabase(): Promise<
  SupabaseBootstrapStatus & { message: string }
> {
  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    const cfg = getSupabaseServerConfig();
    lastBootstrapError = null;
    const messages: string[] = [];

    if (cfg.dbUrl) {
      if (!/^postgres(ql)?:\/\//i.test(cfg.dbUrl)) {
        lastBootstrapError =
          'SUPABASE_DB_URL inválida. Deve começar com postgresql:// ou postgres://.';
      } else {
        const isLocalDb = /localhost|127\.0\.0\.1/i.test(cfg.dbUrl);
        const pool = new Pool({
          connectionString: cfg.dbUrl,
          ssl: isLocalDb ? undefined : { rejectUnauthorized: false },
          connectionTimeoutMillis: 12000,
        });
        try {
          const client = await pool.connect();
          try {
            await client.query(SUPABASE_BOOTSTRAP_SQL);
            lastBootstrapAt = new Date().toISOString();
            messages.push(
              'Tabelas, políticas de acesso e bucket midia-liga criados/verificados com sucesso.'
            );
          } finally {
            client.release();
          }
        } catch (err) {
          const code = (err as { code?: string })?.code;
          const rawMsg = err instanceof Error ? err.message : 'Falha ao conectar no PostgreSQL.';
          lastBootstrapError =
            code === 'ENETUNREACH' || /ENETUNREACH/i.test(rawMsg)
              ? 'Host direto do Supabase usa IPv6. Use a string do Session Pooler (aws-0-...pooler.supabase.com) em SUPABASE_DB_URL ou execute o SQL abaixo no SQL Editor.'
              : rawMsg;
        } finally {
          await pool.end().catch(() => {});
        }
      }
    }

    if (cfg.serviceRoleKey && cfg.url) {
      try {
        const admin = createClient(cfg.url, cfg.serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: existingBucket } = await admin.storage.getBucket(STORAGE_BUCKET);
        if (!existingBucket) {
          const { error: createErr } = await admin.storage.createBucket(STORAGE_BUCKET, {
            public: true,
          });
          if (!createErr) {
            messages.push('Bucket público midia-liga criado via Service Role.');
          }
        } else if (!existingBucket.public) {
          await admin.storage.updateBucket(STORAGE_BUCKET, { public: true });
        }
      } catch {
        // Non-fatal if bucket check fails
      }
    }

    const status = await checkSupabaseSchemaStatus();
    if (!cfg.dbUrl && !status.schemaReady) {
      messages.push(
        'Adicione SUPABASE_DB_URL nos Secrets para criação automática ou copie o SQL de instalação para rodar no SQL Editor do Supabase.'
      );
    }

    return {
      ...status,
      message:
        lastBootstrapError ||
        messages.join(' ') ||
        (status.schemaReady
          ? 'Estrutura completa do Supabase verificada e pronta para uso.'
          : 'Aguardando criação das tabelas no Supabase.'),
    };
  })().finally(() => {
    bootstrapPromise = null;
  });

  return bootstrapPromise;
}

function readMpPaymentsMap(): Record<string, StoredMpPaymentRecord> {
  try {
    if (!fs.existsSync(MP_PAYMENTS_FILE)) return {};
    const raw = fs.readFileSync(MP_PAYMENTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, StoredMpPaymentRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeMpPaymentsMap(map: Record<string, StoredMpPaymentRecord>): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(MP_PAYMENTS_FILE, JSON.stringify(map, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function verifyMercadoPagoSignature(req: Request, dataId: string): boolean {
  const secret = getMpWebhookSecret();
  if (!secret) return true;

  const signatureHeader = req.headers['x-signature'];
  const requestIdHeader = req.headers['x-request-id'];
  if (typeof signatureHeader !== 'string' || typeof requestIdHeader !== 'string') {
    return false;
  }

  let ts = '';
  let v1 = '';
  signatureHeader.split(',').forEach((part) => {
    const [rawKey, rawVal] = part.split('=');
    const k = rawKey?.trim();
    const v = rawVal?.trim();
    if (k === 'ts' && v) ts = v;
    if (k === 'v1' && v) v1 = v;
  });

  if (!ts || !v1) return false;
  const manifest = `id:${dataId};request-id:${requestIdHeader};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  const sigBuf = Buffer.from(v1, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

interface MercadoPagoPaymentApiResponse {
  id?: number | string;
  status?: string;
  status_detail?: string;
  transaction_amount?: number;
  date_approved?: string | null;
  date_of_expiration?: string | null;
  external_reference?: string | null;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
      ticket_url?: string;
    };
  };
}

async function fetchMercadoPagoPayment(
  paymentId: string,
  accessToken: string
): Promise<MercadoPagoPaymentApiResponse | null> {
  const response = await fetch(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    }
  );
  if (!response.ok) return null;
  return (await response.json()) as MercadoPagoPaymentApiResponse;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/system-admin/status', (_req: Request, res: Response) => {
    const envAdmin = getEnvAdminConfig();
    if (envAdmin) {
      res.json({
        configured: true,
        nome: envAdmin.nome,
        emailMasked: maskEmail(envAdmin.email),
      });
      return;
    }
    const stored = readStoredAdmin();
    if (stored) {
      res.json({
        configured: true,
        nome: stored.nome,
        emailMasked: maskEmail(stored.email),
      });
      return;
    }
    res.json({
      configured: false,
      nome: null,
      emailMasked: null,
    });
  });

  app.post('/api/system-admin/install', (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;

    if (getEnvAdminConfig() || readStoredAdmin()) {
      res.status(409).json({
        error: 'O Administrador Geral já foi instalado neste servidor. Use o botão Entrar.',
      });
      return;
    }

    const rawNome = req.body?.nome;
    const rawEmail = req.body?.email;
    const rawPassword = req.body?.password;

    if (
      typeof rawNome !== 'string' ||
      typeof rawEmail !== 'string' ||
      typeof rawPassword !== 'string'
    ) {
      res.status(400).json({ error: 'Dados inválidos para instalação.' });
      return;
    }

    const cleanNome = rawNome.trim();
    const cleanEmail = rawEmail.trim().toLowerCase();

    if (cleanNome.length < 2 || cleanNome.length > 80) {
      res.status(400).json({ error: 'Informe um nome entre 2 e 80 caracteres.' });
      return;
    }
    if (!cleanEmail.includes('@') || /\s/.test(cleanEmail) || cleanEmail.length > 120) {
      res.status(400).json({ error: 'Informe um e-mail válido para recuperação.' });
      return;
    }
    if (rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({ error: 'A senha deve ter entre 6 e 128 caracteres.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(rawPassword, salt);
    const record: StoredSystemAdmin = {
      id: `sys-admin-${crypto.randomUUID()}`,
      nome: cleanNome,
      email: cleanEmail,
      passwordHash: hash,
      passwordSalt: salt,
      installedAt: new Date().toISOString(),
    };

    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(ADMIN_FILE, JSON.stringify(record, null, 2), {
        encoding: 'utf8',
        flag: 'wx',
        mode: 0o600,
      });
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'EEXIST') {
        res.status(409).json({
          error: 'O Administrador Geral já foi instalado neste servidor.',
        });
        return;
      }
      res.status(500).json({ error: 'Falha ao salvar configuração inicial no servidor.' });
      return;
    }

    const session = buildPublicAdminSession(record);
    setAdminSessionCookie(req, res, session.token);
    res.status(201).json(session);
  });

  app.post('/api/system-admin/login', (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;

    const rawEmail = req.body?.email;
    const rawPassword = req.body?.password;

    if (typeof rawEmail !== 'string' || typeof rawPassword !== 'string') {
      res.status(400).json({ error: 'Preencha e-mail e senha para entrar.' });
      return;
    }

    const cleanEmail = rawEmail.trim().toLowerCase();
    if (!cleanEmail || !rawPassword || rawPassword.length > 128) {
      res.status(401).json({ error: 'Credenciais inválidas.' });
      return;
    }

    const envAdmin = getEnvAdminConfig();
    if (envAdmin) {
      const emailOk = constantTimeStringEqual(cleanEmail, envAdmin.email);
      const passOk = constantTimeStringEqual(rawPassword, envAdmin.password);
      if (emailOk && passOk) {
        const session = buildPublicAdminSession({
          id: 'sys-admin-env',
          nome: envAdmin.nome,
          email: envAdmin.email,
        });
        setAdminSessionCookie(req, res, session.token);
        res.json(session);
        return;
      }
      res.status(401).json({ error: 'Credenciais inválidas.' });
      return;
    }

    const stored = readStoredAdmin();
    if (!stored) {
      res.status(401).json({ error: 'Credenciais inválidas.' });
      return;
    }

    const emailOk = constantTimeStringEqual(cleanEmail, stored.email.toLowerCase());
    const passOk = verifyScryptPassword(
      rawPassword,
      stored.passwordSalt,
      stored.passwordHash
    );
    if (!emailOk || !passOk) {
      res.status(401).json({ error: 'Credenciais inválidas.' });
      return;
    }

    const session = buildPublicAdminSession(stored);
    setAdminSessionCookie(req, res, session.token);
    res.json(session);
  });

  app.post('/api/system-admin/logout', (req: Request, res: Response) => {
    clearAdminSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/system-admin/me', (req: Request, res: Response) => {
    const token = extractAdminToken(req);
    if (!token) {
      res.status(401).json({ error: 'Sessão administrativa ausente.' });
      return;
    }
    const payload = verifyAdminToken(token);
    if (!payload) {
      clearAdminSessionCookie(req, res);
      res.status(401).json({ error: 'Sessão administrativa expirada ou inválida.' });
      return;
    }
    res.json({
      user: {
        id: payload.sub,
        nome: payload.nome,
        email: payload.email,
        tipo: payload.role,
      },
    });
  });

  app.get('/api/config/public', (_req: Request, res: Response) => {
    const supabaseCfg = getSupabaseServerConfig();
    const brand = readLeagueBrandConfig();
    res.json({
      supabaseUrl: supabaseCfg.url,
      supabaseAnonKey: supabaseCfg.anonKey,
      storageBucket: STORAGE_BUCKET,
      usingCustomSupabase: supabaseCfg.usingCustomSupabase,
      leagueCity: brand.leagueCity,
      leagueName: brand.leagueName,
    });
  });

  app.get('/api/league-brand-config', (_req: Request, res: Response) => {
    res.json(readLeagueBrandConfig());
  });

  app.post('/api/league-brand-config', (req: Request, res: Response) => {
    const rawCity =
      typeof req.body?.leagueCity === 'string' ? req.body.leagueCity.trim() : '';
    const rawName =
      typeof req.body?.leagueName === 'string' ? req.body.leagueName.trim() : '';

    if (!rawCity || rawCity.length < 2 || rawCity.length > 50) {
      res.status(400).json({ error: 'Informe o nome da cidade (2 a 50 caracteres).' });
      return;
    }

    const cleanCity = rawCity.slice(0, 50);
    const cleanName =
      rawName.slice(0, 80) ||
      (cleanCity.toLowerCase() === 'ubatuba'
        ? 'Liga Ubatubense de Futebol'
        : `Liga de Futebol de ${cleanCity}`);

    const nextBrand: StoredLeagueBrandConfig = {
      leagueCity: cleanCity,
      leagueName: cleanName,
      updatedAt: new Date().toISOString(),
    };
    try {
      writeLeagueBrandConfig(nextBrand);
      res.json(nextBrand);
    } catch {
      res.status(500).json({ error: 'Não foi possível salvar a cidade e o nome da liga.' });
    }
  });

  app.get('/api/supabase/status', async (_req: Request, res: Response) => {
    const status = await checkSupabaseSchemaStatus();
    res.json({
      ...status,
      sqlSnippet: SUPABASE_BOOTSTRAP_SQL,
    });
  });

  app.post('/api/supabase/bootstrap', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    const adminInstalled = Boolean(getEnvAdminConfig() || readStoredAdmin());
    if (adminInstalled) {
      const token = extractAdminToken(req);
      const validAdmin = token ? verifyAdminToken(token) : null;
      const currentStatus = await checkSupabaseSchemaStatus();
      if (currentStatus.schemaReady || !validAdmin) {
        res.status(403).json({
          error:
            'Sistema já instalado. A estrutura do banco de dados fica bloqueada após a instalação para segurança.',
        });
        return;
      }
    }
    const result = await bootstrapSupabaseDatabase();
    res.status(result.lastError && !result.schemaReady ? 500 : 200).json({
      ...result,
      sqlSnippet: SUPABASE_BOOTSTRAP_SQL,
    });
  });

  app.get('/api/league-pix-config', (_req: Request, res: Response) => {
    res.json(readLeaguePixConfig());
  });

  app.post('/api/league-pix-config', (req: Request, res: Response) => {
    const rawKey = typeof req.body?.leaguePixKey === 'string' ? req.body.leaguePixKey : '';
    const rawReceiver =
      typeof req.body?.leaguePixReceiverName === 'string'
        ? req.body.leaguePixReceiverName
        : '';
    const rawCity =
      typeof req.body?.leaguePixCity === 'string' ? req.body.leaguePixCity : '';

    const cleanKey = rawKey.trim().slice(0, 120);
    if (isMercadoPagoCredentialLike(cleanKey)) {
      res.status(400).json({
        error:
          'Este código é um token secreto do Mercado Pago (APP_USR-...) e não uma Chave PIX. Configure-o apenas como MERCADOPAGO_ACCESS_TOKEN nos Secrets do AI Studio.',
      });
      return;
    }
    const brand = readLeagueBrandConfig();
    const cleanReceiver =
      rawReceiver.trim().toUpperCase().slice(0, 60) ||
      brand.leagueName.toUpperCase().slice(0, 60) ||
      'LIGA UBATUBENSE DE FUTEBOL';
    const cleanCity =
      rawCity.trim().toUpperCase().slice(0, 30) ||
      brand.leagueCity.toUpperCase().slice(0, 30) ||
      'UBATUBA';

    const nextConfig: StoredLeaguePixConfig = {
      leaguePixKey: cleanKey,
      leaguePixReceiverName: cleanReceiver,
      leaguePixCity: cleanCity,
      updatedAt: new Date().toISOString(),
    };
    try {
      writeLeaguePixConfig(nextConfig);
      res.json(nextConfig);
    } catch {
      res.status(500).json({ error: 'Não foi possível salvar a chave PIX no servidor.' });
    }
  });

  app.get('/api/payments/mercadopago/status', (req: Request, res: Response) => {
    const publicBase = resolvePublicAppUrl(req);
    res.json({
      configured: Boolean(getMpAccessToken()),
      webhookSecretConfigured: Boolean(getMpWebhookSecret()),
      webhookUrl: publicBase
        ? `${publicBase}/api/webhooks/mercadopago`
        : '/api/webhooks/mercadopago',
    });
  });

  app.get('/api/payments/mercadopago/recent', (_req: Request, res: Response) => {
    const map = readMpPaymentsMap();
    const approved = Object.values(map)
      .filter((item) => item.status === 'approved')
      .map((item) => ({
        paymentId: item.paymentId,
        campeonatoId: item.campeonatoId,
        clubId: item.clubId,
        mode: item.mode,
        round: item.round,
        amount: item.amount,
        status: item.status,
        approvedAt: item.approvedAt ?? null,
      }));
    res.json({ payments: approved });
  });

  app.post('/api/payments/mercadopago/pix', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;

    const accessToken = getMpAccessToken();
    if (!accessToken) {
      res.status(503).json({
        error:
          'MERCADOPAGO_ACCESS_TOKEN não configurado no servidor. Configure nos Secrets para gerar QR Codes automáticos do Mercado Pago.',
      });
      return;
    }

    const campeonatoId =
      typeof req.body?.campeonatoId === 'string'
        ? req.body.campeonatoId.trim().slice(0, 80)
        : '';
    const clubId =
      typeof req.body?.clubId === 'string' ? req.body.clubId.trim().slice(0, 80) : '';
    const clubName =
      typeof req.body?.clubName === 'string'
        ? req.body.clubName.trim().slice(0, 80)
        : 'Clube';
    const rawMode = req.body?.mode;
    const mode: 'all' | 'taxa' | 'multas' =
      rawMode === 'taxa' || rawMode === 'multas' ? rawMode : 'all';
    const round =
      typeof req.body?.round === 'number' && Number.isFinite(req.body.round)
        ? Math.floor(req.body.round)
        : null;
    const rawAmount = Number(req.body?.amount);
    const amount = Number.isFinite(rawAmount) ? Number(rawAmount.toFixed(2)) : 0;
    const brand = readLeagueBrandConfig();
    const description =
      typeof req.body?.description === 'string'
        ? req.body.description.trim().slice(0, 140)
        : `LigaPro ${brand.leagueCity} - ${clubName}`;
    const rawEmail =
      typeof req.body?.payerEmail === 'string' ? req.body.payerEmail.trim() : '';
    const payerEmail =
      rawEmail.includes('@') && rawEmail.length <= 120
        ? rawEmail.toLowerCase()
        : 'financeiro@ligapro.com.br';

    if (!campeonatoId || !clubId || amount <= 0 || amount > 100000) {
      res.status(400).json({ error: 'Dados inválidos para gerar pagamento PIX.' });
      return;
    }

    const publicBase = resolvePublicAppUrl(req);
    const externalReference = JSON.stringify({
      campeonatoId,
      clubId,
      mode,
      round,
    });

    const bodyPayload: Record<string, unknown> = {
      transaction_amount: amount,
      description,
      payment_method_id: 'pix',
      external_reference: externalReference,
      payer: {
        email: payerEmail,
        first_name: clubName.slice(0, 40) || 'Clube',
      },
    };
    if (publicBase) {
      bodyPayload.notification_url = `${publicBase}/api/webhooks/mercadopago`;
    }

    try {
      const mpRes = await fetch('https://api.mercadopago.com/v1/payments', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify(bodyPayload),
      });

      const mpData = (await mpRes.json()) as MercadoPagoPaymentApiResponse & {
        message?: string;
      };
      if (!mpRes.ok || !mpData?.id) {
        res.status(502).json({
          error:
            mpData?.message ||
            'Não foi possível criar a cobrança PIX no Mercado Pago.',
        });
        return;
      }

      const paymentId = String(mpData.id);
      const txData = mpData.point_of_interaction?.transaction_data;
      const qrCode = txData?.qr_code ?? '';
      const qrCodeBase64 = txData?.qr_code_base64 ?? '';
      const ticketUrl = txData?.ticket_url ?? '';
      const status = mpData.status ?? 'pending';
      const approved = status === 'approved';

      const paymentsMap = readMpPaymentsMap();
      paymentsMap[paymentId] = {
        paymentId,
        campeonatoId,
        clubId,
        clubName,
        mode,
        round,
        amount,
        status,
        statusDetail: mpData.status_detail,
        qrCode,
        qrCodeBase64,
        ticketUrl,
        expiresAt: mpData.date_of_expiration ?? undefined,
        createdAt: new Date().toISOString(),
        approvedAt: mpData.date_approved ?? (approved ? new Date().toISOString() : undefined),
      };
      writeMpPaymentsMap(paymentsMap);

      res.status(201).json({
        paymentId,
        status,
        approved,
        qrCode,
        qrCodeBase64,
        ticketUrl,
        expiresAt: mpData.date_of_expiration ?? null,
      });
    } catch {
      res.status(502).json({
        error: 'Falha de comunicação com o servidor do Mercado Pago.',
      });
    }
  });

  app.get(
    '/api/payments/mercadopago/pix/:paymentId',
    async (req: Request, res: Response) => {
      const paymentId = String(req.params.paymentId || '').trim();
      if (!/^\d{4,30}$/.test(paymentId)) {
        res.status(400).json({ error: 'ID de pagamento inválido.' });
        return;
      }

      const paymentsMap = readMpPaymentsMap();
      let record = paymentsMap[paymentId];

      const accessToken = getMpAccessToken();
      if (accessToken) {
        try {
          const live = await fetchMercadoPagoPayment(paymentId, accessToken);
          if (live && live.id) {
            const liveStatus = live.status ?? record?.status ?? 'pending';
            let extRef: {
              campeonatoId?: string;
              clubId?: string;
              mode?: 'all' | 'taxa' | 'multas';
              round?: number | null;
            } = {};
            if (typeof live.external_reference === 'string') {
              try {
                extRef = JSON.parse(live.external_reference);
              } catch {
                // Ignore non-JSON external_reference
              }
            }
            record = {
              paymentId,
              campeonatoId: record?.campeonatoId || extRef.campeonatoId || '',
              clubId: record?.clubId || extRef.clubId || '',
              clubName: record?.clubName || 'Clube',
              mode: record?.mode || extRef.mode || 'all',
              round: record?.round ?? extRef.round ?? null,
              amount: record?.amount || Number(live.transaction_amount || 0),
              status: liveStatus,
              statusDetail: live.status_detail,
              qrCode: record?.qrCode,
              qrCodeBase64: record?.qrCodeBase64,
              ticketUrl: record?.ticketUrl,
              expiresAt: live.date_of_expiration ?? record?.expiresAt,
              createdAt: record?.createdAt || new Date().toISOString(),
              approvedAt:
                live.date_approved ??
                record?.approvedAt ??
                (liveStatus === 'approved' ? new Date().toISOString() : undefined),
            };
            paymentsMap[paymentId] = record;
            writeMpPaymentsMap(paymentsMap);
          }
        } catch {
          // Fall back to stored record if transient network failure
        }
      }

      if (!record) {
        res.status(404).json({ error: 'Pagamento não encontrado.' });
        return;
      }

      res.json({
        paymentId: record.paymentId,
        status: record.status,
        statusDetail: record.statusDetail ?? null,
        approved: record.status === 'approved',
        approvedAt: record.approvedAt ?? null,
        campeonatoId: record.campeonatoId,
        clubId: record.clubId,
        mode: record.mode,
        round: record.round,
        amount: record.amount,
      });
    }
  );

  app.post('/api/webhooks/mercadopago', async (req: Request, res: Response) => {
    const queryDataId =
      typeof req.query['data.id'] === 'string'
        ? req.query['data.id']
        : typeof req.query.id === 'string'
        ? req.query.id
        : '';
    const bodyDataId =
      req.body?.data?.id !== undefined && req.body?.data?.id !== null
        ? String(req.body.data.id)
        : '';
    const dataId = (queryDataId || bodyDataId).trim();

    if (dataId && !verifyMercadoPagoSignature(req, dataId)) {
      res.status(401).json({ error: 'Assinatura de webhook inválida.' });
      return;
    }

    const topic =
      (typeof req.query.type === 'string' && req.query.type) ||
      (typeof req.query.topic === 'string' && req.query.topic) ||
      (typeof req.body?.type === 'string' && req.body.type) ||
      '';

    if (
      dataId &&
      /^\d{4,30}$/.test(dataId) &&
      (!topic || topic === 'payment')
    ) {
      const accessToken = getMpAccessToken();
      if (accessToken) {
        try {
          const live = await fetchMercadoPagoPayment(dataId, accessToken);
          if (live && live.id) {
            const paymentsMap = readMpPaymentsMap();
            const existing = paymentsMap[dataId];
            let extRef: {
              campeonatoId?: string;
              clubId?: string;
              mode?: 'all' | 'taxa' | 'multas';
              round?: number | null;
            } = {};
            if (typeof live.external_reference === 'string') {
              try {
                extRef = JSON.parse(live.external_reference);
              } catch {
                // Ignore non-JSON external_reference
              }
            }
            const liveStatus = live.status ?? 'pending';
            paymentsMap[dataId] = {
              paymentId: dataId,
              campeonatoId: existing?.campeonatoId || extRef.campeonatoId || '',
              clubId: existing?.clubId || extRef.clubId || '',
              clubName: existing?.clubName || 'Clube',
              mode: existing?.mode || extRef.mode || 'all',
              round: existing?.round ?? extRef.round ?? null,
              amount: existing?.amount || Number(live.transaction_amount || 0),
              status: liveStatus,
              statusDetail: live.status_detail,
              qrCode: existing?.qrCode,
              qrCodeBase64: existing?.qrCodeBase64,
              ticketUrl: existing?.ticketUrl,
              expiresAt: live.date_of_expiration ?? existing?.expiresAt,
              createdAt: existing?.createdAt || new Date().toISOString(),
              approvedAt:
                live.date_approved ??
                existing?.approvedAt ??
                (liveStatus === 'approved' ? new Date().toISOString() : undefined),
            };
            writeMpPaymentsMap(paymentsMap);
          }
        } catch {
          // Return 200 to prevent storming retries on transient lookup issues
        }
      }
    }

    res.status(200).json({ received: true });
  });

  if (IS_PRODUCTION) {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(indexHtml);
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    const brand = readLeagueBrandConfig();
    console.log(`LigaPro ${brand.leagueCity} server listening on http://0.0.0.0:${PORT}`);
    const supCfg = getSupabaseServerConfig();
    if (supCfg.dbUrl || supCfg.serviceRoleKey) {
      void bootstrapSupabaseDatabase();
    }
  });
}

void startServer();
