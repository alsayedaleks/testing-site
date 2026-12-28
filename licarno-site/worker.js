// Password gate in front of every file of the prototype.
// SITE_PASSWORD is a secret set in the Cloudflare dashboard. Until it is set, nothing opens.
const COOKIE = '__Host-licarno', DAYS = 30, MIN = 12;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sign = async (pw, text) => hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(pw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(text)));
// Compares fixed-length signatures, so timing does not reveal the value
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const guard = h => { h.set('X-Robots-Tag', 'noindex, nofollow'); h.set('Cache-Control', 'private, no-store'); h.set('Referrer-Policy', 'same-origin'); h.set('X-Frame-Options', 'DENY'); h.set('X-Content-Type-Options', 'nosniff'); return h; };
const page = (status, body) => new Response(`<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Вхід</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;color:#1c2122;background:#f4f5f5}main{width:min(340px,calc(100vw - 40px))}h1{font-size:24px;margin:0 0 16px}label{display:block;margin-bottom:6px}input,button{box-sizing:border-box;width:100%;padding:12px;font:inherit;border-radius:6px}input{border:1px solid #7b8486;background:#fff}button{margin-top:12px;border:0;background:#b14a0b;color:#fff;font-weight:600;cursor:pointer}.e{color:#a1200d}</style></head><body><main>${body}</main></body></html>`, { status, headers: guard(new Headers({ 'Content-Type': 'text/html; charset=utf-8' })) });
const form = (status, err = '') => page(status, `<h1>Закритий перегляд</h1><form method="post" action="/login"><label for="p">Пароль</label><input id="p" name="password" type="password" autocomplete="current-password" required autofocus>${err && `<p class="e" role="alert">${err}</p>`}<button>Увійти</button></form>`);

export default {
  async fetch(req, env) {
    const pw = env.SITE_PASSWORD, url = new URL(req.url);
    if (typeof pw !== 'string' || pw.length < MIN) return page(503, '<h1>Сайт ще закритий</h1><p>Власник має задати пароль щонайменше з 12 символів.</p>');
    if (url.pathname === '/login' && req.method === 'POST') {
      const ip = req.headers.get('CF-Connecting-IP') || 'local';
      if (!(await env.LOGIN_LIMIT.limit({ key: ip })).success) return form(429, 'Забагато спроб. Зачекайте хвилину.');
      let given = ''; try { given = String((await req.formData()).get('password') ?? ''); } catch {}
      if (!same(await sign(pw, 'login:' + given), await sign(pw, 'login:' + pw))) return form(401, 'Неправильний пароль.');
      const exp = Date.now() + DAYS * 864e5;
      return new Response(null, { status: 303, headers: guard(new Headers({ Location: '/', 'Set-Cookie': `${COOKIE}=${exp}.${await sign(pw, 'session:' + exp)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` })) });
    }
    const [, exp, sig] = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)__Host-licarno=(\d+)\.([0-9a-f]{64})(?:;|$)/) || [];
    if (!exp || +exp < Date.now() || !same(sig, await sign(pw, 'session:' + exp))) return form(401);
    const r = await env.ASSETS.fetch(req);
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: guard(new Headers(r.headers)) });
  },
};
