// Lightweight Supabase REST Cloud Sync + Email/Password Auth (zero external SDK required)

const SYNC_CONFIG_KEY = 'bilancio_supabase_cfg_v1';
const AUTH_SESSION_KEY = 'bilancio_supabase_auth_v1';

export const SUPABASE_SETUP_SQL = `create table if not exists bilancio_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);
grant select, insert, update, delete on table public.bilancio_state to authenticated;
revoke all on table public.bilancio_state from anon;
alter table bilancio_state enable row level security;
drop policy if exists "public_rw" on bilancio_state;
drop policy if exists "owner_only" on bilancio_state;
create policy "owner_only" on bilancio_state
  for all
  to authenticated
  using (auth.uid()::text = id)
  with check (auth.uid()::text = id);`;

export function loadSyncConfig() {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY);
    return raw ? JSON.parse(raw) : { url: '', anonKey: '', profileId: 'principale' };
  } catch {
    return { url: '', anonKey: '', profileId: 'principale' };
  }
}

export function saveSyncConfig(cfg) {
  localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(cfg));
}

export function loadAuthSession() {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(session) {
  if (!session) localStorage.removeItem(AUTH_SESSION_KEY);
  else localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
}

export function signOut() {
  saveAuthSession(null);
}

export function isSyncConfigured(cfg = loadSyncConfig()) {
  return Boolean(cfg && cfg.url && cfg.anonKey);
}

function normalizeUrl(url) {
  return url
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/i, '');
}

function buildAuthHeaders(anonKey, accessToken = null, extra = {}) {
  const key = anonKey.trim();
  const headers = {
    apikey: key,
    ...extra
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  } else if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function parseError(res, action) {
  let detail = '';
  try {
    detail = await res.text();
  } catch {
    detail = '';
  }
  throw new Error(`Supabase ${action} (${res.status}): ${detail || res.statusText}`);
}

export async function signInWithEmail(email, password, cfg = loadSyncConfig()) {
  if (!isSyncConfigured(cfg)) {
    throw new Error('Inserisci prima Supabase Project URL e Anon Key.');
  }
  const baseUrl = normalizeUrl(cfg.url);
  const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: buildAuthHeaders(cfg.anonKey, null, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ email: email.trim(), password })
  });

  if (!res.ok) {
    await parseError(res, 'login');
  }

  const data = await res.json();
  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + ((data.expires_in || 3600) - 60) * 1000,
    user: data.user
  };
  saveAuthSession(session);
  return session;
}

async function getValidSession(cfg) {
  let session = loadAuthSession();
  if (!session || !session.access_token) return null;

  if (Date.now() >= (session.expires_at || 0) && session.refresh_token) {
    const baseUrl = normalizeUrl(cfg.url);
    const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: buildAuthHeaders(cfg.anonKey, null, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ refresh_token: session.refresh_token })
    });
    if (res.ok) {
      const data = await res.json();
      session = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: Date.now() + ((data.expires_in || 3600) - 60) * 1000,
        user: data.user
      };
      saveAuthSession(session);
    } else {
      saveAuthSession(null);
      return null;
    }
  }

  return session;
}

export async function pullFromSupabase(cfg = loadSyncConfig()) {
  if (!isSyncConfigured(cfg)) return null;
  const session = await getValidSession(cfg);
  if (!session || !session.user?.id) {
    throw new Error('Accesso richiesto: effettua il login con Email e Password.');
  }

  const baseUrl = normalizeUrl(cfg.url);
  const rowId = session.user.id;
  const endpoint = `${baseUrl}/rest/v1/bilancio_state?id=eq.${encodeURIComponent(rowId)}&select=data,updated_at`;

  const res = await fetch(endpoint, {
    headers: buildAuthHeaders(cfg.anonKey, session.access_token)
  });

  if (!res.ok) {
    await parseError(res, 'pull');
  }

  const rows = await res.json();
  if (Array.isArray(rows) && rows.length > 0 && rows[0].data) {
    return rows[0];
  }
  return null;
}

export async function pushToSupabase(stateData, cfg = loadSyncConfig()) {
  if (!isSyncConfigured(cfg)) return false;
  const session = await getValidSession(cfg);
  if (!session || !session.user?.id) {
    throw new Error('Accesso richiesto: effettua il login con Email e Password.');
  }

  const baseUrl = normalizeUrl(cfg.url);
  const rowId = session.user.id;
  const endpoint = `${baseUrl}/rest/v1/bilancio_state?on_conflict=id`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: buildAuthHeaders(cfg.anonKey, session.access_token, {
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal'
    }),
    body: JSON.stringify({
      id: rowId,
      data: stateData,
      updated_at: new Date().toISOString()
    })
  });

  if (!res.ok) {
    await parseError(res, 'push');
  }
  return true;
}
