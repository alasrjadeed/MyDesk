// Read-only access to the owner's MyDesk store for Terry (Muse).
//
// Deploy with JWT verification DISABLED, because this function does its own
// authentication via the x-mydesk-read-key header:
//
//   supabase functions deploy mydesk-read --no-verify-jwt
//
// Required function secrets (see docs/SYNC_SETUP.md):
//   MYDESK_READ_KEY       long random string; caller must send it as the
//                         x-mydesk-read-key header
//   MYDESK_OWNER_USER_ID  auth user id whose store may be read
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
//
// This function only ever reads one row and never returns any keys.

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Constant-time-ish string comparison (lengths are not secret here). */
function safeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  let diff = aBytes.length ^ bBytes.length;
  const length = Math.max(aBytes.length, bBytes.length);
  for (let i = 0; i < length; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'GET') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  const readKey = Deno.env.get('MYDESK_READ_KEY');
  const ownerUserId = Deno.env.get('MYDESK_OWNER_USER_ID');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!readKey || !ownerUserId || !supabaseUrl || !serviceRoleKey) {
    return json({ error: 'Read access is not configured.' }, 500);
  }

  const presentedKey = req.headers.get('x-mydesk-read-key') ?? '';
  if (!safeEqual(presentedKey, readKey)) {
    return json({ error: 'Unauthorized.' }, 401);
  }

  const url =
    `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/mydesk_stores` +
    `?select=store,updated_at&user_id=eq.${encodeURIComponent(ownerUserId)}`;
  const res = await fetch(url, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
  });
  if (!res.ok) {
    return json({ error: 'Could not read the MyDesk store.' }, 502);
  }

  const rows = (await res.json()) as { store?: unknown; updated_at?: unknown }[];
  if (!Array.isArray(rows) || rows.length === 0) {
    return json({ error: 'No MyDesk store has been synced yet.' }, 404);
  }

  return json({
    store: rows[0].store ?? null,
    updated_at: rows[0].updated_at ?? null,
  });
});
