// Lightweight Supabase REST Cloud Sync (zero external SDK required)

const SYNC_CONFIG_KEY = 'bilancio_supabase_cfg_v1';

export const SUPABASE_SETUP_SQL = `create table if not exists bilancio_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);
grant select, insert, update, delete on table public.bilancio_state to anon, authenticated;
alter table bilancio_state enable row level security;
create policy "public_rw" on bilancio_state for all using (true) with check (true);`;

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

export function isSyncConfigured(cfg = loadSyncConfig()) {
  return Boolean(cfg && cfg.url && cfg.anonKey && cfg.profileId);
}

function normalizeUrl(url) {
  return url
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/i, '');
}

function buildHeaders(anonKey, extra = {}) {
  const key = anonKey.trim();
  const headers = {
    apikey: key,
    ...extra
  };
  // Legacy anon keys are JWTs (eyJ...); new sb_publishable_ keys must NOT be sent as Bearer tokens
  if (key.startsWith('eyJ')) {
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

export async function pullFromSupabase(cfg = loadSyncConfig()) {
  if (!isSyncConfigured(cfg)) return null;
  const baseUrl = normalizeUrl(cfg.url);
  const endpoint = `${baseUrl}/rest/v1/bilancio_state?id=eq.${encodeURIComponent(cfg.profileId)}&select=data,updated_at`;

  const res = await fetch(endpoint, {
    headers: buildHeaders(cfg.anonKey)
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
  const baseUrl = normalizeUrl(cfg.url);
  const endpoint = `${baseUrl}/rest/v1/bilancio_state?on_conflict=id`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: buildHeaders(cfg.anonKey, {
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal'
    }),
    body: JSON.stringify({
      id: cfg.profileId.trim(),
      data: stateData,
      updated_at: new Date().toISOString()
    })
  });

  if (!res.ok) {
    await parseError(res, 'push');
  }
  return true;
}
