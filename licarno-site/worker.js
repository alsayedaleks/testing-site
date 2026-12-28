// Licarno site: preview password, staff logins, shared content, files and client requests.
// Bindings (wrangler.jsonc): DB = D1, FILES = KV, EMAIL = send_email, ASSETS = ./public.
// SITE_PASSWORD is a secret set in the Cloudflare dashboard. Until it is set, nothing opens.
const GATE = '__Host-licarno', STAFF = '__Host-licarno-staff', DAYS = 30, STAFF_DAYS = 14, MIN = 12;
const MAX_PDF = 24 * 1048576, MAX_IMG = 5 * 1048576, MAX_SYNC = 1800000;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const rnd = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async t => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
const sign = async (pw, text) => hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(pw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(text)));
// Compares fixed-length signatures, so timing does not reveal the value
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const guard = (h, closed = true) => { if (closed) { h.set('X-Robots-Tag', 'noindex, nofollow'); if (!h.has('X-Keep-Cache')) h.set('Cache-Control', 'private, no-store'); } h.delete('X-Keep-Cache'); h.set('Referrer-Policy', 'same-origin'); h.set('X-Frame-Options', 'DENY'); h.set('X-Content-Type-Options', 'nosniff'); h.set('Content-Security-Policy', CSP); return h; };
const page = (status, body) => new Response(`<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Вхід</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;color:#1c2122;background:#f4f5f5}main{width:min(340px,calc(100vw - 40px))}h1{font-size:24px;margin:0 0 16px}label{display:block;margin-bottom:6px}input,button{box-sizing:border-box;width:100%;padding:12px;font:inherit;border-radius:6px}input{border:1px solid #7b8486;background:#fff}button{margin-top:12px;border:0;background:#b14a0b;color:#fff;font-weight:600;cursor:pointer}.e{color:#a1200d}</style></head><body><main>${body}</main></body></html>`, { status, headers: guard(new Headers({ 'Content-Type': 'text/html; charset=utf-8' })) });
const form = (status, err = '') => page(status, `<h1>Закритий перегляд</h1><form method="post" action="/login"><label for="p">Пароль</label><input id="p" name="password" type="password" autocomplete="current-password" required autofocus>${err && `<p class="e" role="alert">${err}</p>`}<button>Увійти</button></form>`);

/* ---------- small helpers ---------- */
class Stop extends Error { constructor(status, error, more) { super(error); this.status = status; this.body = { error, ...more }; } }
const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
const cookie = (req, name) => (req.headers.get('Cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1) || '';
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const ip = req => req.headers.get('CF-Connecting-IP') || 'local';
const limited = async (rl, key) => { if (rl && !(await rl.limit({ key })).success) throw new Stop(429, 'Забагато спроб. Зачекайте хвилину.'); };
const body = async (req, max = 100000) => { const t = await req.text(); if (t.length > max) throw new Stop(413, 'Забагато даних за один раз.'); try { const o = JSON.parse(t); if (o && typeof o === 'object') return o; } catch {} throw new Stop(400, 'Неправильний запит.'); };

/* ---------- database ---------- */
const TABLES = [
  'CREATE TABLE IF NOT EXISTS docs (kind TEXT NOT NULL, id TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, data TEXT NOT NULL, at INTEGER NOT NULL, by TEXT, PRIMARY KEY (kind, id))',
  'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, login TEXT NOT NULL UNIQUE, pub INTEGER NOT NULL DEFAULT 0, boss INTEGER NOT NULL DEFAULT 0, salt TEXT, hash TEXT, invite TEXT, invite_exp INTEGER)',
  'CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user TEXT NOT NULL, exp INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS leads (id TEXT PRIMARY KEY, kind TEXT, client TEXT, phone TEXT, text TEXT, at INTEGER, st TEXT, by TEXT)',
  'CREATE TABLE IF NOT EXISTS reqs (id TEXT PRIMARY KEY, client TEXT, phone TEXT, file TEXT, product TEXT, doc TEXT, mode TEXT, at INTEGER, st TEXT, note TEXT, by TEXT)',
  'CREATE TABLE IF NOT EXISTS log (n INTEGER PRIMARY KEY AUTOINCREMENT, t TEXT, at INTEGER, by TEXT)',
  'CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)',
  // A NULL written here breaks the whole batch: that is how a stale edit is refused without saving half of it
  'CREATE TABLE IF NOT EXISTS guard (x INTEGER NOT NULL)'];
let ready;
const db = env => ready ||= env.DB.batch(TABLES.map(t => env.DB.prepare(t))).catch(e => { ready = null; throw e; });
const all = async (env, sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results;
const one = (env, sql, ...a) => env.DB.prepare(sql).bind(...a).first();
const run = (env, sql, ...a) => env.DB.prepare(sql).bind(...a).run();
const getDoc = async (env, kind, id) => { const r = await one(env, 'SELECT data FROM docs WHERE kind=? AND id=?', kind, id); return r && JSON.parse(r.data); };

/* ---------- staff ---------- */
const whoIs = async (req, env) => { const t = cookie(req, STAFF); if (!/^[0-9a-f]{64}$/.test(t)) return null;
  return one(env, 'SELECT u.id, u.name, u.login, u.pub, u.boss FROM sessions s JOIN users u ON u.id = s.user WHERE s.id = ? AND s.exp > ?', await sha(t), Date.now()); };
const startSession = async (env, user) => { const t = rnd(32);
  await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE exp < ?').bind(Date.now()), env.DB.prepare('INSERT INTO sessions (id, user, exp) VALUES (?, ?, ?)').bind(await sha(t), user, Date.now() + STAFF_DAYS * 864e5)]);
  return json({ ok: true }, 200, { 'Set-Cookie': `${STAFF}=${t}; Path=/; Max-Age=${STAFF_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` }); };
// The browser turns the password into a 256-bit key with 600 000 PBKDF2 rounds: that is too slow for a free Worker.
// Only a hash of the key is stored, so a leaked database does not open the panel.
const keyOk = (b) => { if (!/^[0-9a-f]{64}$/.test(b.key || '') || !/^[0-9a-f]{32}$/.test(b.salt || '')) throw new Stop(400, 'Неправильний запит.'); };
const stored = (key, id) => sha(`${id}:${key}`);
const loginOk = l => { const v = str(l, 60).toLowerCase(); if (!/^[a-z0-9._@+-]{3,60}$/.test(v)) throw new Stop(400, 'Логін: від 3 символів, латинські літери, цифри, крапка або пошта.'); return v; };
const nameOk = n => { const v = str(n, 80); if (!v) throw new Stop(400, 'Впишіть ім’я.'); return v; };
const inviteFor = async t => sha('invite:' + t);

async function auth(path, req, env, url) {
  if (path === 'invite' && req.method === 'GET') {
    const u = await one(env, 'SELECT name, login FROM users WHERE invite = ? AND invite_exp > ?', await inviteFor(url.searchParams.get('t') || ''), Date.now());
    if (!u) throw new Stop(404, 'Запрошення вже використане або застаріле. Попросіть керівника створити нове.'); return json(u); }
  if (req.method !== 'POST') return null;
  if (path === 'salt') { const l = str((await body(req)).login, 60).toLowerCase(), u = await one(env, 'SELECT salt FROM users WHERE login = ?', l);
    if (u?.salt) return json({ salt: u.salt });
    // An unknown login gets a steady made-up salt, so the answer does not reveal who works here
    await run(env, 'INSERT OR IGNORE INTO meta (k, v) VALUES (?, ?)', 'key', rnd(32));
    return json({ salt: (await sign((await one(env, 'SELECT v FROM meta WHERE k = ?', 'key')).v, l)).slice(0, 32) }); }
  if (path === 'login') { await limited(env.LOGIN_LIMIT, 'staff:' + ip(req)); const b = await body(req), u = await one(env, 'SELECT id, hash FROM users WHERE login = ?', str(b.login, 60).toLowerCase());
    if (!/^[0-9a-f]{64}$/.test(b.key || '') || !u?.hash || !same(u.hash, await stored(b.key, u.id))) throw new Stop(401, 'Неправильний логін або пароль.');
    return startSession(env, u.id); }
  if (path === 'setup') { await limited(env.LOGIN_LIMIT, 'staff:' + ip(req)); const b = await body(req); keyOk(b);
    if (!same(await sign(env.SITE_PASSWORD, 'setup:' + b.code), await sign(env.SITE_PASSWORD, 'setup:' + env.SITE_PASSWORD))) throw new Stop(401, 'Неправильний пароль сайту.');
    const id = 'u' + rnd(8), r = await run(env, 'INSERT INTO users (id, name, login, pub, boss, salt, hash) SELECT ?, ?, ?, 1, 1, ?, ? WHERE NOT EXISTS (SELECT 1 FROM users)', id, nameOk(b.name), loginOk(b.login), b.salt, await stored(b.key, id));
    if (!r.meta.changes) throw new Stop(409, 'Керівника вже створено. Увійдіть зі своїм логіном.'); return startSession(env, id); }
  if (path === 'invite') { await limited(env.LOGIN_LIMIT, 'staff:' + ip(req)); const b = await body(req); keyOk(b); const h = await inviteFor(str(b.t, 80)), u = await one(env, 'SELECT id FROM users WHERE invite = ? AND invite_exp > ?', h, Date.now());
    const r = u && await run(env, 'UPDATE users SET salt = ?, hash = ?, invite = NULL, invite_exp = NULL WHERE id = ? AND invite = ?', b.salt, await stored(b.key, u.id), u.id, h);
    if (!r?.meta.changes) throw new Stop(404, 'Запрошення вже використане або застаріле. Попросіть керівника створити нове.'); return startSession(env, u.id); }
  if (path === 'logout') { const t = cookie(req, STAFF); if (t) await run(env, 'DELETE FROM sessions WHERE id = ?', await sha(t));
    return json({ ok: true }, 200, { 'Set-Cookie': `${STAFF}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` }); }
  return null;
}

async function staffEdit(req, env, me) {
  if (!me.boss) throw new Stop(403, 'Працівників змінює лише керівник.');
  const b = await body(req), t = rnd(24), exp = Date.now() + 7 * 864e5, h = await inviteFor(t);
  if (b.op === 'add') { const r = await run(env, 'INSERT OR IGNORE INTO users (id, name, login, pub, invite, invite_exp) VALUES (?, ?, ?, ?, ?, ?)', 'u' + rnd(8), nameOk(b.name), loginOk(b.login), b.pub ? 1 : 0, h, exp);
    if (!r.meta.changes) throw new Stop(409, 'Такий логін уже є.'); return json({ invite: t, staff: await staffList(env, me) }); }
  const u = await one(env, 'SELECT id, boss FROM users WHERE id = ?', str(b.id, 60)); if (!u) throw new Stop(404, 'Такого працівника вже немає.');
  if (u.boss) throw new Stop(403, 'Доступ керівника тут не змінюють.');
  if (b.op === 'perm') await run(env, 'UPDATE users SET pub = ? WHERE id = ?', b.pub ? 1 : 0, u.id);
  else if (b.op === 'remove') await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE user = ?').bind(u.id), env.DB.prepare('DELETE FROM users WHERE id = ?').bind(u.id)]);
  else if (b.op === 'invite') { await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE user = ?').bind(u.id), env.DB.prepare('UPDATE users SET hash = NULL, salt = NULL, invite = ?, invite_exp = ? WHERE id = ?').bind(h, exp, u.id)]); return json({ invite: t, staff: await staffList(env, me) }); }
  else throw new Stop(400, 'Неправильний запит.');
  return json({ staff: await staffList(env, me) });
}
const staffList = async (env, me) => (await all(env, 'SELECT id, name, login, pub, boss, hash IS NULL AS wait FROM users ORDER BY boss DESC, name')).map(u => ({ id: u.id, name: u.name, pub: !!u.pub, boss: !!u.boss, ...(me.boss ? { login: u.login, wait: !!u.wait } : {}) }));

/* ---------- content ---------- */
const inbox = async env => { const [l, r] = await env.DB.batch(['SELECT id, kind, client, phone, text, at, st, by FROM leads ORDER BY st = \'new\' DESC, at DESC LIMIT 300', 'SELECT id, client, phone, file, mode, at, st, note, by FROM reqs ORDER BY st = \'wait\' DESC, at DESC LIMIT 300'].map(s => env.DB.prepare(s))); return { leads: l.results, reqs: r.results }; };
async function boot(req, env, me, closed) {
  if (!me) { // visitors get only what is published
    const [d, u] = await env.DB.batch([env.DB.prepare("SELECT kind, id, CASE kind WHEN 'page' THEN json_remove(data, '$.hist') ELSE data END AS data FROM docs WHERE kind IN ('cats', 'bot') OR (kind = 'product' AND data->>'$.status' = 'live') OR (kind = 'page' AND data->>'$.live' = 1)"), env.DB.prepare('SELECT 1 FROM users LIMIT 1')]);
    return json({ closed, setup: !u.results.length, docs: d.results.map(x => ({ k: x.kind, id: x.id, data: JSON.parse(x.data) })) }); }
  const [d, g] = await env.DB.batch([env.DB.prepare("SELECT kind, id, rev, data FROM docs WHERE kind NOT IN ('draft', 'pd') OR (kind = 'draft' AND id = ?1) OR (kind = 'pd' AND id LIKE ?1 || '.%')").bind(me.id), env.DB.prepare('SELECT t, at, by FROM log ORDER BY n DESC LIMIT 30')]);
  const err = me.boss ? (await one(env, 'SELECT v FROM meta WHERE k = ?', 'mail_error'))?.v : '';
  return json({ closed, me: me.id, staff: await staffList(env, me), log: g.results, mailError: err || '', ...(await inbox(env)), docs: d.results.filter(x => x.kind !== 'mail' || me.boss).map(x => ({ k: x.kind, id: x.id, rev: x.rev, data: JSON.parse(x.data) })) });
}

const ID = /^[\w.-]{1,90}$/, KINDS = ['product', 'page', 'cats', 'bot', 'file', 'queue', 'mail', 'draft', 'pd'];
// Ids go into links and attributes of the pages, so no other characters are let in at any depth
const safe = (o, k = '') => { if (Array.isArray(o)) return o.every(x => safe(x, k)); if (o && typeof o === 'object') return Object.entries(o).every(([a, v]) => safe(v, a)); return !['id', 'ids', 'gen', 'ref', 'qid', 'parent', 'by', 'access', 'type_'].includes(k) || o == null || o === '' || ID.test(String(o)); };
async function sync(req, env, me) {
  const b = await body(req, MAX_SYNC), ops = Array.isArray(b.ops) ? b.ops.slice(0, 500) : [], no = () => { throw new Stop(403, 'На цю зміну немає дозволу.'); };
  for (const o of ops) {
    if (!o || !KINDS.includes(o.k) || !ID.test(o.id || '') || (o.data !== null && (typeof o.data !== 'object' || !safe(o.data)))) throw new Stop(400, 'Неправильні дані.');
    const mine = o.k === 'draft' ? o.id === me.id : o.k === 'pd' && o.id.startsWith(me.id + '.');
    if (o.k === 'draft' || o.k === 'pd') { if (!mine) no(); o.chk = 0; continue; }
    o.chk = 1;
    if (o.k === 'mail') { if (!me.boss) no(); continue; }
    if (me.pub || me.boss) continue;
    // Without the right to publish: only a page that is not on the site yet, and one's own items for review
    if (o.k === 'page') { if (o.rev || !o.data || o.data.live || o.data.pub?.length || o.data.hist?.length) no(); }
    else if (o.k === 'queue') { const old = await getDoc(env, 'queue', o.id); if ((old && old.by !== me.id) || (o.data && (o.data.by !== me.id || o.data.st !== 'wait'))) no(); }
    else no();
  }
  const now = Date.now(), put = JSON.stringify(ops), P = s => env.DB.prepare(s), list = [];
  if (ops.length) list.push(
    P(`INSERT INTO guard (x) SELECT CASE WHEN count(*) = 0 THEN 1 END FROM json_each(?) j LEFT JOIN docs d ON d.kind = j.value->>'$.k' AND d.id = j.value->>'$.id' WHERE j.value->>'$.chk' = 1 AND coalesce(d.rev, 0) <> coalesce(j.value->>'$.rev', 0)`).bind(put),
    P(`INSERT INTO docs (kind, id, rev, data, at, by) SELECT j.value->>'$.k', j.value->>'$.id', 1, j.value->'$.data', ?2, ?3 FROM json_each(?1) j WHERE j.value->>'$.data' IS NOT NULL ON CONFLICT (kind, id) DO UPDATE SET rev = docs.rev + 1, data = excluded.data, at = excluded.at, by = excluded.by`).bind(put, now, me.id),
    P(`DELETE FROM docs WHERE EXISTS (SELECT 1 FROM json_each(?) j WHERE j.value->>'$.k' = docs.kind AND j.value->>'$.id' = docs.id AND j.value->>'$.data' IS NULL)`).bind(put),
    P('DELETE FROM guard'));
  for (const t of (Array.isArray(b.log) ? b.log : []).slice(0, 10)) list.push(P('INSERT INTO log (t, at, by) VALUES (?, ?, ?)').bind(str(t, 300), now, me.name));
  for (const x of (Array.isArray(b.inbox) ? b.inbox : []).slice(0, 10)) {
    if (x.t === 'lead' && ['new', 'done'].includes(x.st)) list.push(P('UPDATE leads SET st = ?, by = ? WHERE id = ?').bind(x.st, me.name, str(x.id, 60)));
    else if (x.t === 'req' && ['wait', 'ok', 'no'].includes(x.st)) list.push(P("UPDATE reqs SET st = ?, note = ?, by = ? WHERE id = ? AND st <> 'auto'").bind(x.st, str(x.note, 500), x.st === 'wait' ? '' : me.name, str(x.id, 60)));
  }
  if (list.length) try { await env.DB.batch(list); } catch (e) { if (/guard/.test(String(e))) throw new Stop(409, 'Це щойно змінив інший працівник.'); throw e; }
  return json({ ok: true });
}

/* ---------- photos and PDF ---------- */
async function upload(req, env, me, url) {
  const kind = url.searchParams.get('t') === 'doc' ? 'doc' : 'img', max = kind === 'doc' ? MAX_PDF : MAX_IMG;
  if (+req.headers.get('Content-Length') > max) throw new Stop(413, kind === 'doc' ? 'PDF більший за 24 МБ. Зменште його та спробуйте ще раз.' : 'Фото завелике.');
  const buf = await req.arrayBuffer(), h = new Uint8Array(buf, 0, Math.min(8, buf.byteLength)), sig = String.fromCharCode(...h);
  if (buf.byteLength > max) throw new Stop(413, 'Файл завеликий.');
  const type = kind === 'doc' ? sig.startsWith('%PDF') && 'application/pdf' : h[0] === 255 && h[1] === 216 ? 'image/jpeg' : sig.startsWith('\x89PNG') && 'image/png';
  if (!type) throw new Stop(415, kind === 'doc' ? 'Цей файл не є PDF.' : 'Потрібне фото JPG або PNG.');
  const id = (kind === 'doc' ? 'd' : 'i') + rnd(12), n = str(url.searchParams.get('n'), 150) || 'file', kb = buf.byteLength / 1024;
  const f = { id, n, kind, at: Date.now(), ...(kind === 'doc' ? { size: kb > 1024 ? (kb / 1024).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(kb)) + ' КБ' } : { src: `/media/${id}` }) };
  await env.FILES.put(id, buf, { metadata: { type, n } });
  await run(env, 'INSERT INTO docs (kind, id, rev, data, at, by) VALUES (?, ?, 1, ?, ?, ?)', 'file', id, JSON.stringify(f), Date.now(), me.id);
  return json(f);
}
async function media(id, env) {
  if (!/^i[0-9a-f]{24}$/.test(id)) return new Response('Not found', { status: 404 }); // PDF ids begin with d and open only through /api/doc
  const f = await env.FILES.getWithMetadata(id, 'stream'); if (!f.value) return new Response('Not found', { status: 404 });
  return new Response(f.value, { headers: { 'Content-Type': f.metadata.type, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Keep-Cache': '1' } });
}
async function doc(env, me, q) {
  const p = await getDoc(env, 'product', q.get('p') || ''), f = p?.docs?.find(x => x.id === q.get('d'));
  if (!f || (p.status !== 'live' && !me)) throw new Stop(404, 'Файл не знайдено.');
  if (!me && f.access !== 'open') { const r = await one(env, 'SELECT st FROM reqs WHERE id = ? AND product = ? AND doc = ?', q.get('r') || '', p.id, f.id); if (!['ok', 'auto'].includes(r?.st)) throw new Stop(403, 'Доступ до файлу ще не відкрито.'); }
  if (!/^d[0-9a-f]{24}$/.test(f.id)) throw new Stop(404, 'Файл не знайдено.');
  const v = await env.FILES.get(f.id, 'stream'); if (!v) throw new Stop(404, 'Файл не знайдено.');
  return new Response(v, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.n).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}` } });
}

/* ---------- client requests ---------- */
const price = s => { const m = String(s ?? '').replace(/[^\d.,]/g, '').match(/^(.*?)(?:[.,](\d{1,2}))?$/); return +(m[1].replace(/\D/g, '') + '.' + (m[2] || 0)); };
const uah = n => n.toFixed(2).replace(/\.00$/, '').replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₴';
const KIND = { call: 'Зателефонувати', order: 'Замовлення', price: 'Запит ціни', question: 'Запитання', file: 'Запит на файл' };
async function lead(req, env, ctx, url) {
  const b = await body(req, 20000); if (b.web) return json({ id: rnd(12), st: 'new' }); // hidden field: only bots fill it
  await limited(env.LEAD_LIMIT, 'lead:' + ip(req));
  const kind = KIND[b.kind] ? b.kind : 'question', phone = str(b.phone, 40), digits = phone.replace(/\D/g, '').length, client = str(b.name, 120) || (kind === 'call' ? 'Клієнт із чату' : '');
  if (!client) throw new Stop(400, 'Впишіть ім’я або назву закладу.');
  if (digits < 9 || digits > 15) throw new Stop(400, 'Перевірте номер: потрібно щонайменше 9 цифр.');
  const id = rnd(16), at = Date.now(); let text = str(b.text, 3000), st = 'new';
  if (kind === 'file') { const p = await getDoc(env, 'product', str(b.p, 90)), f = p?.status === 'live' && p.docs.find(x => x.id === b.d); if (!f) throw new Stop(404, 'Файл не знайдено. Оновіть сторінку.');
    st = f.access === 'approve' ? 'wait' : 'auto'; text = `${f.title || f.n}, ${p.name}` + (text ? `\n${text}` : '');
    await run(env, 'INSERT INTO reqs (id, client, phone, file, product, doc, mode, at, st, note, by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', id, client, phone, text, p.id, f.id, f.access, at, st, '', ''); }
  else { if (kind === 'order') { let sum = 0; const lines = []; // names and prices come from the catalogue, not from the browser
      for (const [pid, n] of Object.entries(b.cart || {}).slice(0, 50)) { const p = await getDoc(env, 'product', pid), k = Math.min(99, Math.max(1, n | 0)); if (p?.status !== 'live') continue; sum += price(p.price) * k; lines.push(`${p.name} × ${k}`); }
      if (!lines.length) throw new Stop(400, 'Кошик порожній або товарів уже немає на сайті.'); text = lines.join('; ') + `. Разом ${uah(sum)}`; }
    await run(env, 'INSERT INTO leads (id, kind, client, phone, text, at, st, by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, kind, client, phone, text || 'Без повідомлення', at, st, ''); }
  ctx.waitUntil(mail(env, `${KIND[kind]}: ${client}`, `${KIND[kind]}\n\nКлієнт: ${client}\nТелефон: ${phone}\n\n${text || 'Без повідомлення'}\n\nВідкрити в панелі: ${url.origin}/#admin-requests`));
  return json({ id, st });
}
// The request is already saved, so a mail failure is noted for the manager and does not disturb the client
async function mail(env, subject, text) {
  const to = String((await getDoc(env, 'mail', 'all'))?.to || '').split(/[,;\s]+/).filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)).slice(0, 10); if (!to.length) return 'Адресу для листів не вказано.';
  let err = ''; if (!env.EMAIL || !env.MAIL_FROM) err = 'Надсилання листів не налаштовано в Cloudflare.';
  else for (const x of to) try { await env.EMAIL.send({ to: x, from: { email: env.MAIL_FROM, name: 'Сайт Licarno' }, subject: subject.replace(/[\r\n]+/g, ' ').slice(0, 200), text }); } catch (e) { err += `${x}: ${e.code || e.message}. `; }
  await run(env, 'INSERT INTO meta (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = ?2', 'mail_error', err); return err;
}

async function api(req, env, ctx, url, closed) {
  if (req.method !== 'GET' && req.headers.get('Origin') !== url.origin) throw new Stop(403, 'Неправильне джерело запиту.');
  await db(env); const path = url.pathname.slice(5), post = req.method === 'POST';
  const a = await auth(path, req, env, url); if (a) return a;
  if (post && path === 'lead') return lead(req, env, ctx, url);
  if (path === 'reqs') { const ids = (url.searchParams.get('ids') || '').split(',').filter(x => /^[0-9a-f]{32}$/.test(x)).slice(0, 50); return json(ids.length ? await all(env, 'SELECT id, st FROM reqs WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(ids)) : []); }
  const me = await whoIs(req, env);
  if (path === 'boot') return boot(req, env, me, closed);
  if (path === 'doc') return doc(env, me, url.searchParams);
  if (!me) throw new Stop(401, 'Увійдіть у панель ще раз.');
  if (path === 'inbox') return json(await inbox(env));
  if (post && path === 'sync') return sync(req, env, me);
  if (post && path === 'files') return upload(req, env, me, url);
  if (post && path === 'staff') return staffEdit(req, env, me);
  if (post && path === 'mailtest') { if (!me.boss) throw new Stop(403, 'Листи налаштовує лише керівник.'); return json({ error: await mail(env, 'Перевірка листів із сайту', 'Якщо ви бачите цей лист, заявки із сайту надходитимуть на цю адресу.') }); }
  throw new Stop(404, 'Не знайдено.');
}

export default {
  async fetch(req, env, ctx) {
    const pw = env.SITE_PASSWORD, url = new URL(req.url), closed = env.PUBLIC !== 'true';
    if (typeof pw !== 'string' || pw.length < MIN) return page(503, '<h1>Сайт ще закритий</h1><p>Власник має задати пароль щонайменше з 12 символів.</p>');
    if (closed) {
      if (url.pathname === '/login' && req.method === 'POST') {
        if (!(await env.LOGIN_LIMIT.limit({ key: ip(req) })).success) return form(429, 'Забагато спроб. Зачекайте хвилину.');
        let given = ''; try { given = String((await req.formData()).get('password') ?? ''); } catch {}
        if (!same(await sign(pw, 'login:' + given), await sign(pw, 'login:' + pw))) return form(401, 'Неправильний пароль.');
        const exp = Date.now() + DAYS * 864e5;
        return new Response(null, { status: 303, headers: guard(new Headers({ Location: '/', 'Set-Cookie': `${GATE}=${exp}.${await sign(pw, 'session:' + exp)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` })) });
      }
      const [, exp, sig] = cookie(req, GATE).match(/^(\d+)\.([0-9a-f]{64})$/) || [];
      if (!exp || +exp < Date.now() || !same(sig, await sign(pw, 'session:' + exp))) return url.pathname.startsWith('/api/') ? json({ error: 'Увійдіть на сайт ще раз: оновіть сторінку.' }, 401) : form(401);
    }
    let r;
    try { r = url.pathname.startsWith('/api/') ? await api(req, env, ctx, url, closed) : url.pathname.startsWith('/media/') ? await media(url.pathname.slice(7), env) : await env.ASSETS.fetch(req); }
    catch (e) { if (!(e instanceof Stop)) console.error(e); r = e instanceof Stop ? json(e.body, e.status) : json({ error: 'Помилка сервера. Спробуйте ще раз.' }, 500); }
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: guard(new Headers(r.headers), closed) });
  },
};
