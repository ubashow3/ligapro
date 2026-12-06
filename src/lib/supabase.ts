import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const DEFAULT_SUPABASE_URL = 'https://gppghubdzgfkqbwflgzx.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY =
  'sb_publishable_7WL9LC96Ipn21OreH7uKkg_NeXevgTr';
export const STORAGE_BUCKET = 'midia-liga';

export interface PublicRuntimeConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  storageBucket: string;
  usingCustomSupabase: boolean;
  leagueCity: string;
  leagueName: string;
}

let activeUrl = DEFAULT_SUPABASE_URL;
let activeAnonKey = DEFAULT_SUPABASE_ANON_KEY;
let usingCustomProject = false;
let _supabaseClient: SupabaseClient = createClient(activeUrl, activeAnonKey);
let initPromise: Promise<PublicRuntimeConfig> | null = null;

export function configureSupabaseClient(url: string, anonKey: string, isCustom = false): void {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();
  if (!cleanUrl || !cleanKey) return;
  usingCustomProject = isCustom;
  if (cleanUrl !== activeUrl || cleanKey !== activeAnonKey) {
    activeUrl = cleanUrl;
    activeAnonKey = cleanKey;
    _supabaseClient = createClient(activeUrl, activeAnonKey);
  }
}

export async function ensureSupabaseReady(): Promise<PublicRuntimeConfig> {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const res = await fetch('/api/config/public');
        if (res.ok) {
          const payload = (await res.json()) as Partial<PublicRuntimeConfig>;
          const nextUrl =
            typeof payload.supabaseUrl === 'string' && payload.supabaseUrl.trim()
              ? payload.supabaseUrl.trim()
              : DEFAULT_SUPABASE_URL;
          const nextKey =
            typeof payload.supabaseAnonKey === 'string' && payload.supabaseAnonKey.trim()
              ? payload.supabaseAnonKey.trim()
              : DEFAULT_SUPABASE_ANON_KEY;
          const isCustom = Boolean(payload.usingCustomSupabase);
          configureSupabaseClient(nextUrl, nextKey, isCustom);
          return {
            supabaseUrl: activeUrl,
            supabaseAnonKey: activeAnonKey,
            storageBucket: payload.storageBucket || STORAGE_BUCKET,
            usingCustomSupabase: isCustom,
            leagueCity:
              typeof payload.leagueCity === 'string' && payload.leagueCity.trim()
                ? payload.leagueCity.trim()
                : 'Ubatuba',
            leagueName:
              typeof payload.leagueName === 'string' && payload.leagueName.trim()
                ? payload.leagueName.trim()
                : 'Liga Ubatubense de Futebol',
          };
        }
      } catch {
        // Fall back to default client if running without Express backend
      }
      return {
        supabaseUrl: activeUrl,
        supabaseAnonKey: activeAnonKey,
        storageBucket: STORAGE_BUCKET,
        usingCustomSupabase: usingCustomProject,
        leagueCity: 'Ubatuba',
        leagueName: 'Liga Ubatubense de Futebol',
      };
    })();
  }
  return initPromise;
}

export function getActiveSupabaseInfo(): {
  url: string;
  usingCustomSupabase: boolean;
} {
  return {
    url: activeUrl,
    usingCustomSupabase: usingCustomProject,
  };
}

export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const value = Reflect.get(_supabaseClient, prop, _supabaseClient);
    return typeof value === 'function' ? value.bind(_supabaseClient) : value;
  },
});
