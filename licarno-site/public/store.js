/* Keeps S in step with the server. Staff change S and call save(); this file finds what changed and sends only that.
   Visitors get published content only and never write here: their requests go through Store.lead. */
window.Store = (() => {
  let base = new Map(), revs = new Map(), inb = new Map(), me = null, setup = false, closed = true, empty = false, timer, running = null, trouble = '', mailError = '', onState = () => {}, onReload = () => {}, onLogin = () => {};
  const J = JSON.stringify;
  const call = async (path, o) => { let r; try { r = await fetch('/api/' + path, o === undefined ? {} : o instanceof Blob ? { method: 'POST', body: o } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: J(o) }); } catch { throw { status: 0, error: 'Немає зв’язку. Перевірте інтернет.' }; }
    let d = {}; try { d = await r.json(); } catch {} if (!r.ok) throw { status: r.status, error: d.error || 'Помилка сервера. Спробуйте ще раз.' }; return d; };
  const note = t => { trouble = t; onState(t); };

  /* ---------- S as separate records ---------- */
  const rank = L => { L.forEach((x, i) => { if (x.o == null) { const a = i ? L[i - 1].o : null, b = L.slice(i + 1).find(y => y.o != null)?.o; x.o = a == null ? (b == null ? 0 : b - 1) : b == null ? a + 1 : (a + b) / 2; } }); };
  const records = () => { rank(S.products); rank(S.pages); const m = new Map(), put = (k, d) => m.set(k, J(d));
    for (const p of S.products) put('product/' + p.id, p);
    for (const p of S.pages) { const { blocks, from, ...d } = p; put('page/' + p.id, d); if (J(blocks) !== J(p.pub)) { p.from ??= revs.get('page/' + p.id) || 0; put(`pd/${me}.${p.id}`, { blocks, from: p.from }); } else delete p.from; }
    for (const f of S.files) put('file/' + f.id, f); for (const x of S.queue) put('queue/' + x.id, x);
    put('cats/all', S.cats); put('bot/all', S.bot); if (S.mail) put('mail/all', S.mail); if (S.draft) put('draft/' + me, S.draft); return m; };
  const marks = () => { const m = new Map(); for (const x of S.leads) m.set('lead/' + x.id, x.st + '|'); for (const x of S.reqs) m.set('req/' + x.id, x.st + '|' + (x.note || '')); return m; };
  const by = o => (a, b) => (a.o ?? 0) - (b.o ?? 0);
  const take = r => { const g = k => r.docs.filter(d => d.k === k).map(d => d.data), one = k => g(k)[0];
    base = new Map(r.docs.map(d => [`${d.k}/${d.id}`, J(d.data)])); revs = new Map(r.docs.map(d => [`${d.k}/${d.id}`, d.rev])); me = r.me || null; setup = !!r.setup; closed = r.closed; mailError = r.mailError || '';
    empty = !one('cats');
    if (empty) S = fresh(); else { const pd = new Map(r.docs.filter(d => d.k === 'pd').map(d => [d.id.split('.')[1], d.data]));
      S = { ...fresh(), cats: one('cats'), bot: one('bot'), mail: one('mail') || null, products: g('product').sort(by()), pages: g('page').sort(by()).map(p => { const d = pd.get(p.id); return { hist: [], ...p, blocks: d ? d.blocks : clone(p.pub), ...(d ? { from: d.from } : {}) }; }), files: g('file').sort((a, b) => (b.at || 0) - (a.at || 0)), queue: g('queue').sort((a, b) => b.at - a.at), draft: one('draft') || null }; }
    Object.assign(S, { me, staff: r.staff || [], log: (r.log || []).map(x => ({ ...x, s: 1 })), leads: r.leads || [], reqs: r.reqs || [] }); inb = marks(); };
  const load = async () => { take(await call('boot')); };

  /* ---------- sending ---------- */
  const changes = () => { const now = records(), ops = []; for (const [k, j] of now) if (base.get(k) !== j) ops.push([k, j]); for (const k of base.keys()) if (!now.has(k)) ops.push([k, null]);
    const im = marks(), box = [...im].filter(([k, v]) => inb.get(k) !== v), logs = S.log.filter(x => !x.s); return { now, ops, im, box, logs }; };
  const send = async () => { const c = changes(); if (!c.ops.length && !c.box.length && !c.logs.length) return 'ok';
    const ops = c.ops.map(([k, j]) => { const i = k.indexOf('/'); return `{"k":${J(k.slice(0, i))},"id":${J(k.slice(i + 1))},"rev":${revs.get(k) || 0},"data":${j}}`; });
    const box = c.box.slice(0, 10).map(([k, v]) => { const [t, id] = k.split('/'), i = v.indexOf('|'); return { t, id, st: v.slice(0, i), note: v.slice(i + 1) }; }), logs = c.logs.slice(0, 10);
    try { await call('sync', new Blob([`{"ops":[${ops.join()}],"log":${J(logs.map(x => x.t).reverse())},"inbox":${J(box)}}`], { type: 'application/json' })); }
    catch (e) {
      if (e.status === 409 || e.status === 403) { await reload(c.ops.map(x => x[0])); note(''); return e.status === 409 ? 'conflict' : 'denied'; }
      if (e.status === 401) { note('Вхід завершився. Увійдіть ще раз, щоб зберегти зміни.'); onLogin(); return 'login'; }
      note(e.status === 0 ? 'Зміни ще не збережено: немає зв’язку. Не закривайте сторінку.' : 'Зміни не збережено: ' + e.error); clearTimeout(timer); timer = setTimeout(flush, 8000); return 'net'; }
    for (const [k, j] of c.ops) { if (j === null) { base.delete(k); revs.delete(k); } else { base.set(k, j); revs.set(k, (revs.get(k) || 0) + 1); } }
    for (const [k, v] of c.box.slice(0, 10)) inb.set(k, v); logs.forEach(x => x.s = 1); empty = false; note('');
    return send(); };
  const flush = () => { if (!me) return Promise.resolve('ok'); clearTimeout(timer); return running = (running || Promise.resolve()).then(send).catch(() => { note('Зміни ще не збережено. Оновіть сторінку.'); return 'net'; }); };
  /* Someone else was faster: take the server's version, but keep what this person was writing as their drafts */
  const reload = async keys => { const old = S, ids = new Set(keys.filter(k => k.startsWith('page/') || k.startsWith('pd/')).map(k => k.startsWith('pd/') ? k.split('.')[1] : k.slice(5))), was = old.draft;
    await load(); for (const p of S.pages) { const o = ids.has(p.id) && old.pages.find(x => x.id === p.id); if (o && J(o.blocks) !== J(p.pub)) { p.blocks = o.blocks; p.from = o.from ?? 0; } }
    if (was) S.draft = was; onReload(); };
  const dirty = () => { if (!me) return false; const c = changes(); return !!(c.ops.length || c.box.length || c.logs.length); };
  addEventListener('beforeunload', e => { if (dirty()) { flush(); e.preventDefault(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  /* ---------- logins ---------- */
  const key = async (pw, salt) => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']); return [...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 600000 }, k, 256))].map(x => x.toString(16).padStart(2, '0')).join(''); };
  const salt = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
  const enter = async (path, o) => { await call(path, o); await load(); if (me && empty) { S.mail = null; const r = await flush(); if (r !== 'ok') throw { error: 'Вхід виконано, але початковий вміст не збережено. Оновіть сторінку.' }; } };
  return {
    load, flush, dirty, call, rev: id => revs.get('page/' + id) || 0, get me() { return me; }, get setup() { return setup; }, get closed() { return closed; }, get trouble() { return trouble; }, get mailError() { return mailError; }, set mailError(v) { mailError = v; },
    touch() { if (!me) return; clearTimeout(timer); timer = setTimeout(flush, 700); },
    on(o) { onState = o.state; onReload = o.reload; onLogin = o.login; },
    async login(l, pw) { const s = await call('salt', { login: l }); await enter('login', { login: l, key: await key(pw, s.salt) }); },
    async first(o) { const s = salt(); await enter('setup', { code: o.code, name: o.name, login: o.login, salt: s, key: await key(o.pw, s) }); },
    async join(t, pw) { const s = salt(); await enter('invite', { t, salt: s, key: await key(pw, s) }); },
    async logout() { await flush(); await call('logout', {}); me = null; await load(); },
    async upload(blob, name, doc) { const f = await call(`files?t=${doc ? 'doc' : 'img'}&n=${encodeURIComponent(name)}`, blob); S.files.unshift(f); base.set('file/' + f.id, J(f)); revs.set('file/' + f.id, 1); return f; },
    async poll() { if (!me || dirty()) return false; const r = await call('inbox'); if (dirty()) return false; const was = J([S.leads, S.reqs]); S.leads = r.leads; S.reqs = r.reqs; inb = marks(); return was !== J([S.leads, S.reqs]); },
    lead: o => call('lead', o),
    async access(ids) { if (me || !ids.length) return; const r = await call('reqs?ids=' + ids.join()); S.reqs = r; },
    async file(p, d, r) { const x = await fetch(`/api/doc?p=${encodeURIComponent(p)}&d=${encodeURIComponent(d)}&r=${encodeURIComponent(r || '')}`); if (!x.ok) throw { code: 'file', error: (await x.json().catch(() => ({}))).error }; return x.blob(); }
  };
})();
