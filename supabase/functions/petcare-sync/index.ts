// Same-project fallback for mobile connections that lose the main API hostname.
// Auth validates refresh tokens. User requests go through Auth and PostgREST
// with the caller's bearer token, so the existing RLS and revision checks apply.
const project = Deno.env.get('SUPABASE_URL')!;
const origins = new Set([
  'https://my-petcare.ru', 'https://stormman745.github.io',
  'https://localhost', 'capacitor://localhost', 'ionic://localhost', 'petcare://localhost'
]);
const rpc = new Set([
  'petcare_profile_part', 'petcare_profile_updates', 'petcare_sync_delta',
  'petcare_sync_profile', 'petcare_upload_receipt', 'petcare_family_roster', 'petcare_care_profile'
]);
const refreshPath = 'auth/v1/token?grant_type=refresh_token';

function allowed(path: string, method: string, uid: string) {
  const [route, query] = path.split('?');
  if (route.startsWith('rest/v1/rpc/')) return method === 'POST' && !path.includes('?') && rpc.has(route.slice(12));
  if (route === 'rest/v1/petcare_documents' && method === 'POST') return !query || query === 'select=id';
  if (!query || !['GET', 'PATCH'].includes(method)) return false;
  const params = new URLSearchParams(query);
  const own = params.get('user_id') === 'eq.' + uid;
  const fields = params.get('select');
  const seen = new Set<string>();
  for (const [k,v] of params) {
    if (seen.has(k) || !v || v.length > 256) return false;
    seen.add(k);
  }
  if (!own) return false;
  if (route === 'rest/v1/petcare_data') {
    return method === 'GET' && seen.size === 3 && params.get('limit') === '1' &&
      (fields === 'revision' || fields === 'data,revision');
  }
  if (route !== 'rest/v1/petcare_documents') return false;
  for (const [k,v] of params) {
    if (k === 'user_id') continue;
    if (k === 'select' && ['*','id','id,storage_path,file_size,deleted_at'].includes(v)) continue;
    if (k === 'order' && method === 'GET' && v === 'document_date.desc') continue;
    if (['id','pet_id','revision'].includes(k) && /^eq\.[\w-]+$/.test(v)) continue;
    if (k === 'deleted_at' && v === 'is.null') continue;
    return false;
  }
  return method === 'GET' || (params.has('pet_id') && (!fields || fields === 'id'));
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') || '';
  const headers = new Headers({
    'Cache-Control': 'no-store', 'Content-Type': 'application/json',
    'X-Content-Type-Options': 'nosniff', 'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-petcare-object',
    'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Expose-Headers': 'Retry-After, X-PetCare-Source'
  });
  const fail = (status: number) => new Response('{"error":"unavailable"}', {status, headers});
  if (!origins.has(origin)) return fail(403);
  headers.set('Access-Control-Allow-Origin', origin);
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers});
  if (req.method === 'GET') return new Response('{"service":"petcare-sync"}', {headers});
  if (req.method !== 'POST') return fail(405);
  const apikey = req.headers.get('apikey') || '';
  if (!/^sb_publishable_[\w-]{10,180}$/.test(apikey)) return fail(401);
  const object = req.headers.get('x-petcare-object');
  const mime = (req.headers.get('content-type') || '').split(';')[0];
  if (!object && mime !== 'application/json') return fail(415);
  const auth = req.headers.get('authorization') || '';
  const limit = object ? 25 * 1024 * 1024 : auth ? 24 * 1024 * 1024 : 8192;
  const length = Number(req.headers.get('content-length'));
  if (length > limit) return fail(413);
  if (object && (!length || !req.body)) return fail(411);
  let input;
  if (!object) try {
    let size = 0;
    const reader = req.body!.getReader(), parts: Uint8Array[] = [];
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); return fail(413); }
      parts.push(value);
    }
    input = JSON.parse(await new Blob(parts).text());
  } catch { return fail(400); }
  const {path, method, body, rows} = input || {};
  if (!object && (typeof path !== 'string' || path.split('?').length > 2 || path.length > 1024 || /[\\#\s\x00-\x1f]/.test(path) ||
      !['GET','POST','PATCH'].includes(method))) return fail(400);
  const upstream = new Headers({'Content-Type': 'application/json', apikey});
  const options = {redirect:'error' as const, signal:AbortSignal.timeout(20000), headers:upstream};
  try {
    if (path === refreshPath) {
      // Only the SDK's session renewal is supported. Never forward a password.
      if (method !== 'POST' || typeof body?.refresh_token !== 'string' || !body.refresh_token ||
          body.refresh_token.length > 4096 || Object.keys(body).length !== 1) return fail(400);
    } else {
      if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/i.test(auth)) return fail(401);
      upstream.set('Authorization', auth);
      const check = await fetch(project + '/auth/v1/user', options);
      if (!check.ok) {
        await check.body?.cancel();
        return fail(check.status === 401 || check.status === 403 ? 401 : 503);
      }
      const user = await check.json();
      if (!user?.id) return fail(403);
      if (object) {
        // Only create objects owned by this user in the two private buckets.
        // Never buffer media, set an elevated key or overwrite a stored file.
        const [bucket, owner, ...parts] = object.split('/');
        if (owner !== user.id || !parts.length || object.length > 1024 ||
            parts.some(p => !/^[\w.-]+$/.test(p) || p === '.' || p === '..')) return fail(403);
        if (bucket === 'petcare-documents') {
          if (length > 10 * 1024 * 1024) return fail(413);
          if (!['application/pdf','image/jpeg','image/webp','image/png'].includes(mime)) return fail(415);
        } else if (bucket === 'petcare-stories') {
          if (!['video/webm','video/mp4','image/jpeg'].includes(mime)) return fail(415);
        } else return fail(403);
        upstream.set('Content-Type',mime);
        upstream.set('x-upsert','false');
        const result = await fetch(project + '/storage/v1/object/' + object, {
          ...options,method:'POST',signal:AbortSignal.timeout(90000),body:req.body,duplex:'half'
        } as RequestInit);
        headers.set('X-PetCare-Source','storage');
        return new Response(result.body,{headers,status:result.status});
      }
      if (!allowed(path,method,user.id)) return fail(403);
      if (method !== 'GET' && (!body || typeof body !== 'object' || Array.isArray(body))) return fail(400);
      if (method === 'POST' && path.startsWith('rest/v1/petcare_documents') && body.user_id !== user.id) return fail(403);
      if (rows === true) upstream.set('Prefer','return=representation');
    }
    const result = await fetch(project + '/' + path, {...options,method,
      body:method === 'GET' ? undefined : JSON.stringify(body)});
    headers.set('X-PetCare-Source','api');
    const retry = result.headers.get('retry-after');
    if (retry) headers.set('Retry-After',retry);
    return new Response(result.body,{headers,status:result.status});
  } catch { return fail(503); }
});
