/* The public site: routing, search, cart, comparison, requests and PDF files */
window.Site = (() => {
  const root = $('#site'), MAX = 3, VKEY = 'licarno-visit-v3';
  /* got[product:file] is the id of the visitor's request in S.reqs, so the staff decision opens or refuses the file */
  let got = {}, active = null, only = false, sort = '', gate = null, last = null, shown = false, photo = 0;
  const load = () => { VIS = { cart: {}, cmp: [], F: {}, q: '' }; got = {}; try { const v = JSON.parse(localStorage.getItem(VKEY)); if (v) { VIS.cart = v.cart || {}; VIS.cmp = v.cmp || []; got = v.got || {}; } } catch {} tidy(); };
  const tidy = () => { VIS.cmp = VIS.cmp.filter(id => prod(id)?.status === 'live'); for (const id in VIS.cart) if (prod(id)?.status !== 'live' || !priced(prod(id))) delete VIS.cart[id]; };
  const keep = () => { try { localStorage.setItem(VKEY, JSON.stringify({ cart: VIS.cart, cmp: VIS.cmp, got })); } catch {} };
  let tt; const toast = m => { const t = $('#stoast'); t.textContent = m; clearTimeout(tt); tt = setTimeout(() => t.textContent = '', 5000); };
  const here = () => { try { return decodeURIComponent(location.hash.slice(1)) || 'home'; } catch { return 'not-found'; } };
  const nav = h => { if (here() === h) draw(true); else location.hash = h; };

  /* files */
  const state = (d, f) => { if (f.access === 'open') return 'ok'; const r = S.reqs.find(x => x.id === got[d.id + ':' + f.id]); return !r ? '' : r.st === 'wait' ? 'wait' : r.st === 'no' ? 'no' : 'ok'; };
  const doc = (d, f) => { const s = state(d, f), a = `data-id="${d.id}"`, t = esc(f.title || f.n);
    return `<div class="doc"><div><h3>${t}</h3><p>${esc(f.type)}, ${esc(f.size)}</p><p class="acc">${s === 'wait' ? 'Заявку перевіряє фахівець' : s === 'no' ? 'У доступі відмовлено. Зателефонуйте нам.' : f.access !== 'open' && s === 'ok' ? 'Доступ відкрито' : ACC[f.access]}</p></div><div class="acts">${s === 'ok' ? `<button class="btn main" data-dl="${esc(f.id)}" ${a} aria-label="Завантажити: ${t}">Завантажити</button>${f.gen ? `<button class="txt" data-pv="${esc(f.id)}" ${a} aria-label="Переглянути: ${t}">Переглянути</button>` : ''}` : s ? '' : `<button class="btn line" data-gate="${esc(f.id)}" ${a} aria-label="Надіслати заявку: ${t}">Надіслати заявку</button>`}</div></div>`; };

  /* live parts of the system pages */
  const found = q => { q = q.trim().toLowerCase(); return !q ? [] : live().filter(d => [d.name, d.cat, topCat(catOf(d.cat))?.n, d.maker].join(' ').toLowerCase().includes(q)); };
  const empty = (h, p, b) => `<div class="empty"><h2>${h}</h2><p>${p}</p><div class="acts">${b}</div></div>`;
  const listing = (L, cat) => { const t = topCat(cat), S2 = [...L]; if (sort) S2.sort((a, b) => (priced(b) - priced(a)) || (sort === 'up' ? num(a) - num(b) : num(b) - num(a)));
    const chip = (h, n, on) => `<a href="#${h}" ${on ? 'aria-current="true"' : ''}>${esc(n)}</a>`;
    return `<div class="wrap"><div class="chips" role="group" aria-label="Напрям">${chip('catalog', 'Усі', !cat && !VIS.q)}${mains().map(c => chip('cat-' + c.id, c.n, t === c)).join('')}</div>
    ${t && subs(t).length ? `<div class="chips sub" role="group" aria-label="Тип">${chip('cat-' + t.id, 'Усі типи', t === cat)}${subs(t).map(c => chip('cat-' + c.id, c.n, c === cat)).join('')}</div>` : ''}
    ${L.length ? `<div class="hd bar"><p>${L.length} ${plural(L.length, 'модель', 'моделі', 'моделей')}</p><label>Порядок <select id="sort"><option value="">Спершу нові</option><option value="up" ${sort === 'up' ? 'selected' : ''}>Спершу дешевші</option><option value="down" ${sort === 'down' ? 'selected' : ''}>Спершу дорожчі</option></select></label></div><div class="grid">${S2.map(card).join('')}</div>`
      : empty('Підберемо під ваш запит', 'Розкажіть, що потрібно вашому закладу, і фахівець запропонує моделі.', '<a class="btn main" href="#request">Залишити запит</a><a class="btn line" href="#catalog">Усе обладнання</a>')}</div>`; };
  const thanks = (h, p) => `<div class="wrap">${empty(h, p, `<a class="btn main" href="#catalog">До каталогу</a>`)}</div>`;
  const groups = () => { const g = {}; for (const id of VIS.cmp) { const d = prod(id); (g[d.cat] ||= []).push(d); } return g; };
  const rowsOf = L => { const ks = []; for (const d of L) for (const s of d.specs) if (s.k && !ks.includes(s.k)) ks.push(s.k); return ks.map(k => { const v = L.map(d => d.specs.find(s => s.k === k)?.v || ''); return { k, v, diff: new Set(v.filter(Boolean)).size > 1 }; }); };
  const auto = {
    catalog: () => listing(VIS.q ? found(VIS.q) : live(), null),
    compare: () => { const g = groups(), names = Object.keys(g); if (!g[active]) active = names[0];
      if (!active) return `<div class="wrap">${empty('Тут ще немає моделей', 'Натисніть «Порівняти» на картці обладнання. Можна обрати до трьох моделей однієї категорії.', `<button class="btn main" data-demo>Показати на прикладі моніторів</button><a class="btn line" href="#catalog">Обрати в каталозі</a>`)}</div>`;
      const L = g[active], R = rowsOf(L).filter(r => !only || r.diff), free = live().filter(d => d.cat === active && !L.includes(d)), cols = L.length + (free.length && L.length < MAX ? 1 : 0), blank = cols > L.length ? '<div role="cell"></div>' : '';
      return `<div class="wrap">${names.length > 1 ? `<div class="chips" role="group" aria-label="Категорія">${names.map(n => `<button data-tab="${esc(n)}" ${n === active ? 'aria-current="true"' : ''}>${esc(n)} (${g[n].length})</button>`).join('')}</div>` : ''}
      <div class="tools"><button class="btn main" data-dlc ${L.length < 2 ? 'disabled' : ''}>Завантажити порівняння (PDF)</button><button class="txt" data-pvc>Переглянути</button><label class="chk"><input type="checkbox" id="only" ${only ? 'checked' : ''}><span>Лише відмінності</span></label>${S.bot.on && L.length > 1 ? '<button class="btn line" data-botcmp>Запитати помічника, що обрати</button>' : ''}<button class="txt" data-clear>Очистити</button></div>
      <div class="cmp" role="table" aria-label="Порівняння" style="--n:${cols}"><div class="row head" role="row"><div role="columnheader">${esc(active)}</div>${L.map(d => `<div role="columnheader">${pic(d)}<h3><a href="#item-${d.id}">${esc(d.name)}</a></h3><p class="price">${money(d)}</p>${order(d)}<button class="txt" data-cmp="${d.id}" aria-label="Прибрати: ${esc(d.name)}">Прибрати</button></div>`).join('')}${blank && `<div class="slot" role="cell"><b>Додати модель</b>${free.slice(0, 4).map(d => `<button data-cmp="${d.id}">${esc(d.name)}</button>`).join('')}</div>`}</div>
      ${R.map(r => `<div class="row ${r.diff ? 'diff' : ''}" role="row"><div role="rowheader">${esc(r.k)}</div>${r.v.map(v => `<div role="cell">${v ? rich(v) : '<span class="ph">Уточнити</span>'}</div>`).join('')}${blank}</div>`).join('') || '<p class="none">Серед заповнених даних відмінностей немає.</p>'}</div></div>`; },
    cart: () => { const ids = Object.keys(VIS.cart), sum = ids.reduce((a, id) => a + num(prod(id)) * VIS.cart[id], 0);
      if (!ids.length) return `<div class="wrap">${empty('Кошик порожній', 'Додайте обладнання з ціною. Для решти надішліть запит.', '<a class="btn main" href="#catalog">Перейти в каталог</a>')}</div>`;
      return `<div class="wrap two"><section>${ids.map(prod).map(d => `<div class="line-item">${pic(d)}<div><h3><a href="#item-${d.id}">${esc(d.name)}</a></h3><p class="price">${fmt(num(d) * VIS.cart[d.id])}</p><div class="qty"><button data-less="${d.id}" aria-label="Менше: ${esc(d.name)}">−</button><output>${VIS.cart[d.id]}</output><button data-more="${d.id}" aria-label="Більше: ${esc(d.name)}">+</button><button class="txt" data-del="${d.id}" aria-label="Прибрати: ${esc(d.name)}">Прибрати</button></div></div></div>`).join('')}<p class="sum">Разом <b>${fmt(sum)}</b></p></section><section class="fcard grey"><h2>Ваші контакти</h2>${leadForm({ kind: 'order', short: 1, btn: 'Оформити замовлення' })}</section></div>`; },
    request: () => `<div class="wrap">${gate ? `<p class="gate"><b>${esc(gate.f.title)}</b>${esc(gate.d.name)}. ${gate.f.access === 'form' ? 'Файл відкриється одразу після заявки.' : 'Фахівець перевірить заявку, перш ніж відкрити файл.'}</p>` : ''}<div class="fcard grey narrow">${leadForm({ kind: gate ? 'file' : 'price' })}</div></div>`
  };
  const phead = (title, text, crumb = '') => `<section class="s-phead"><svg class="pipe" viewBox="0 0 520 300" aria-hidden="true"><path d="M150 -40V110a90 90 0 0 0 90 90H560" fill="none" stroke="currentColor" stroke-width="62"/></svg><div class="wrap">${crumb}<h1>${esc(title)}</h1>${text ? `<p>${rich(text)}</p>` : ''}</div></section>`;
  const body = h => {
    if (h === 'done' && last) return phead(last.title, last.text) + `<section class="s-live">${last.file ? `<div class="wrap"><div class="empty">${doc(last.d, last.f)}<a class="btn line" href="#item-${last.d.id}">Повернутися до пристрою</a></div></div>` : thanks('Що далі', 'Наш фахівець зателефонує за номером, який ви залишили.')}</section>`;
    if (h.startsWith('item-')) { const d = prod(h.slice(5)); if (d?.status === 'live') return devPage(d, { doc, photo }); }
    if (h.startsWith('cat-')) { const c = S.cats.find(x => x.id === h.slice(4)); if (c) return phead(c.n, c.sub, `<p class="crumb"><a href="#catalog">Каталог</a>${c.parent ? ` / <a href="#cat-${c.parent}">${esc(topCat(c).n)}</a>` : ''}</p>`) + `<section class="s-live">${listing(inCat(c), c)}</section>`; }
    const p = pageById(h);
    if (p?.live && p.id !== 'header') { if (h === 'catalog' && VIS.q) return phead(`Результати пошуку: ${VIS.q}`, '') + `<section class="s-live">${auto.catalog()}</section>`;
      const more = p.kind === 'article' ? articles().filter(x => x !== p).slice(0, 3) : []; return sections(p.pub, false, null, auto[h]) + (more.length ? `<section class="s-news"><div class="wrap"><h2>Читайте також</h2><div class="grid">${more.map(newsCard).join('')}</div></div></section>` : ''); }
    return phead('Сторінку не знайдено', 'Можливо, її перемістили або прибрали з сайту.') + `<section class="s-live"><div class="wrap"><div class="acts"><a class="btn main" href="#home">На головну</a><a class="btn line" href="#catalog">До каталогу</a></div></div></section>`;
  };
  const titleOf = h => h.startsWith('item-') ? prod(h.slice(5))?.name : h.startsWith('cat-') ? S.cats.find(c => c.id === h.slice(4))?.n : pageById(h)?.name;
  const draw = top => { const h = here(), pg = h === 'home' ? '' : h; tidy();
    const n = VIS.cmp.length;
    root.innerHTML = hdr(pg) + `<main tabindex="-1">${body(h)}</main>` + ftr() + (n && !['compare', 'cart', 'request', 'done'].includes(h) ? `<div class="tray"><div class="wrap"><p>У порівнянні: <b>${n} ${plural(n, 'модель', 'моделі', 'моделей')}</b></p><button class="txt" data-clearall>Очистити</button><a class="btn main" href="#compare">Порівняти</a></div></div>` : '');
    document.title = h === 'home' ? 'Licarno, медичне обладнання' : (titleOf(h) || 'Licarno') + ' | Licarno';
    if (top) { scrollTo(0, 0); $('main', root).focus({ preventScroll: true }); } };
  const focus = s => $(s, root)?.focus({ preventScroll: true });

  /* PDF files */
  const plain = s => String(s).replace(/\[\[|\]\]/g, ''), TODO = 'Уточнити';
  const specPage = d => async p => { let y = p.text('Характеристики', p.M, p.y, 46, { w: 600 }); y = p.text(d.name, p.M, y + 4, 27, { c: '#5d6466' }) + 24;
    for (const { k, v } of d.specs.filter(x => x.k)) { const a = p.text(k, p.M, y + 8, 25, { max: 460, c: '#5d6466' }), b = p.text(v || TODO, 600, y + 8, 25, { w: v ? 600 : 400, max: 550, c: v ? '#1c2122' : '#b14a0b' }); y = Math.max(a, b) + 8; p.rect(p.M, y, p.W - 2 * p.M, 2, '#d9dddd'); } };
  const listPage = (t, L) => d => async p => { let y = p.text(t, p.M, p.y, 46, { w: 600 }); y = p.text(d.name, p.M, y + 4, 27, { c: '#5d6466' }) + 24; for (const [k, v] of L) { y = p.text(k, p.M, y + 14, 27, { w: 600 }); y = p.text(v || TODO, p.M, y + 4, 25, { c: v ? '#1c2122' : '#b14a0b' }) + 14; p.rect(p.M, y, p.W - 2 * p.M, 2, '#d9dddd'); } };
  const cover = d => async p => { let y = p.text(d.cat, p.M, p.y + 10, 26, { c: '#5d6466' }); y = p.text(d.name, p.M, y + 4, 56, { w: 600 }); y = p.text(plain(d.desc), p.M, y + 8, 28); if (d.photos[0]) { await p.pic(d.photos[0].src, p.M, y + 24, p.W - 2 * p.M, 560); y += 610; }
    y = p.text(money(d), p.M, y, 40, { w: 600 }) + 24; const fs = d.feats.filter(x => x.trim()); if (fs.length) y = p.text('Головні переваги', p.M, y, 34, { w: 600 }) + 14; for (const [a, b] of fs.map(feat)) { p.rect(p.M, y + 6, 16, 16, '#ee7b30'); y = p.text(plain(a), p.M + 36, y - 2, 27, { w: 600 }); if (b) y = p.text(plain(b), p.M + 36, y, 24, { max: 1000 }); y += 16; } };
  const GEN = { catalogue: d => [cover(d), specPage(d)], sheet: d => [specPage(d)], full: d => [cover(d), specPage(d), listPage('Комплектація та аксесуари', [['Стандартна комплектація'], ['Додаткові аксесуари'], ['Витратні матеріали'], ['Сервіс і навчання']])(d)],
    service: d => [listPage('Сервісна документація', [['Встановлення'], ['Планове обслуговування'], ['Діагностика несправностей'], ['Контакти сервісної служби', conf().service]])(d)],
    compare: L => [async p => { let y = p.text('Порівняння обладнання', p.M, p.y, 46, { w: 600 }); y = p.text(L[0].cat, p.M, y, 27, { c: '#5d6466' }) + 20; const x0 = 380, w = (p.W - p.M - x0) / L.length; let e = y;
      for (let n = 0; n < L.length; n++) { if (L[n].photos[0]) await p.pic(L[n].photos[0].src, x0 + n * w, y, w - 24, 190); let z = p.text(L[n].name, x0 + n * w, y + 200, 23, { w: 600, max: w - 24 }); z = p.text(money(L[n]), x0 + n * w, z + 4, 23, { max: w - 24 }); e = Math.max(e, z); } y = e + 20;
      for (const r of rowsOf(L)) { const run = () => Math.max(p.text(r.k, p.M + 10, y + 8, 21, { max: x0 - p.M - 30, c: '#4b5254' }), ...r.v.map((q, n) => p.text(q || TODO, x0 + n * w, y + 8, 21, { w: q ? 600 : 400, max: w - 24, c: q ? '#1c2122' : '#b14a0b' }))), end = run() + 8; if (r.diff) { p.rect(p.M, y + 1, p.W - 2 * p.M, end - y - 1, '#fbe3d2'); run(); } y = end; p.rect(p.M, y, p.W - 2 * p.M, 2, '#d9dddd'); } }] };
  const job = (id, fid) => { const d = prod(id), f = d.docs.find(x => x.id === fid); return { title: f.title, name: f.gen ? `licarno-${d.id}-${f.gen}.pdf` : f.n, up: f.gen ? null : () => Store.file(d.id, f.id, got[d.id + ':' + f.id]), pages: () => GEN[f.gen || 'catalogue'](d) }; };
  const cmpJob = () => ({ title: 'Порівняння', name: 'licarno-porivniannia.pdf', pages: () => GEN.compare(groups()[active]) });
  const inClaude = !!window.claude?.use, dlP = inClaude ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
  let cur;
  const download = async (j, b) => { const old = b.textContent; b.disabled = true; b.textContent = 'Готуємо PDF…';
    try { const blob = j.up ? await j.up() : Pdf.file(await Pdf.pages(j.pages())), d = await Promise.race([dlP, new Promise(r => setTimeout(r, 15000, null))]);
      if (d) { await d.save({ filename: j.name, data: blob }); toast('Файл передано на збереження: ' + j.name); }
      else if (!inClaude) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = j.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); toast('Файл завантажується: ' + j.name); }
      else toast('У цьому вікні зберегти файл не можна. Скористайтеся кнопкою «Переглянути».');
    } catch (e) { toast(e?.code === 'file' ? e.error || 'Не вдалося завантажити файл. Спробуйте ще раз.' : e?.code === 'declined' ? 'Завантаження скасовано.' : e?.code === 'rate_limited' ? 'Зачекайте кілька секунд і спробуйте ще раз.' : 'Не вдалося зберегти файл. Скористайтеся кнопкою «Переглянути».'); }
    b.disabled = false; b.textContent = old; };
  const preview = async j => { cur = j; $('#sdt').textContent = j.title; $('#spages').textContent = 'Готуємо перегляд…'; $('#sdlg').showModal(); try { const u = await Pdf.pages(j.pages()); if (cur === j) $('#spages').innerHTML = u.map((s, n) => `<img src="${s}" alt="${esc(j.title)}, сторінка ${n + 1}">`).join(''); } catch { $('#spages').textContent = 'Не вдалося підготувати перегляд.'; } };
  $('#sdx').onclick = () => $('#sdlg').close(); $('#sds').onclick = e => download(cur, e.currentTarget);

  const setCmp = (id, on) => { const d = prod(id), l = VIS.cmp.filter(x => prod(x).cat === d.cat); active = d.cat; if (!on) VIS.cmp = VIS.cmp.filter(x => x !== id); else if (l.length >= MAX) { toast('Можна порівняти до трьох моделей. Приберіть одну з них.'); return; } else VIS.cmp.push(id); };
  root.addEventListener('click', e => {
    const b = e.target.closest('button,a'); if (!b) { if (VIS.menu && !e.target.closest('header')) { VIS.menu = false; draw(); } return; } const d = b.dataset;
    if (b.tagName === 'A' && b.hash && b.getAttribute('href')[0] === '#') { VIS.menu = false; VIS.q = ''; if (b.hash === '#request' && !d.keep) gate = null; if (decodeURIComponent(b.hash.slice(1)) === here()) { e.preventDefault(); draw(true); } return; }
    if ('menu' in d) { VIS.menu = !VIS.menu; draw(); focus('[data-menu]'); }
    else if (d.cmp) { setCmp(d.cmp, !VIS.cmp.includes(d.cmp)); keep(); draw(); focus(`[data-cmp="${d.cmp}"]`); }
    else if (d.buy) { VIS.cart[d.buy] = 1; keep(); draw(); toast('Додано в кошик'); focus(`[data-in="${d.buy}"]`); }
    else if (d.ask) { gate = null; VIS.F.text = 'Цікавить: ' + prod(d.ask).name; nav('request'); }
    else if (d.gate) { const p = prod(d.id), f = p.docs.find(x => x.id === d.gate); gate = { d: p, f }; VIS.F.text = `${f.title}: ${p.name}`; nav('request'); }
    else if (d.more || d.less || d.del) { const id = d.more || d.less || d.del, c = VIS.cart; c[id] = d.del ? 0 : Math.min(99, c[id] + (d.more ? 1 : -1)); if (!c[id]) delete c[id]; keep(); draw(); focus(`[data-${d.more ? 'more' : 'less'}="${id}"]`); }
    else if (d.all) { const p = prod(d.all); VIS.cmp = VIS.cmp.filter(x => prod(x).cat !== p.cat).concat([p, ...inCat(catOf(p.cat)).filter(x => x !== p && x.cat === p.cat)].slice(0, MAX).map(x => x.id)); active = p.cat; keep(); nav('compare'); }
    else if ('demo' in d) { const l = live().filter(x => x.cat === 'Монітори пацієнта').slice(0, 3); VIS.cmp = l.map(x => x.id); keep(); draw(); }
    else if (d.tab) { active = d.tab; draw(); }
    else if ('clear' in d) { VIS.cmp = VIS.cmp.filter(x => prod(x).cat !== active); keep(); draw(); }
    else if ('clearall' in d) { VIS.cmp = []; keep(); draw(); }
    else if (d.photo) { photo = +d.photo; draw(); focus(`[data-photo="${photo}"]`); }
    else if ('again' in d) { VIS.sent = false; draw(); }
    else if (d.dl) download(job(d.id, d.dl), b);
    else if (d.pv) preview(job(d.id, d.pv));
    else if ('botcmp' in d) Bot.ask('Порівняйте ці моделі та поясніть, для яких завдань краще підходить кожна: ' + groups()[active].map(x => x.name).join('; '));
    else if ('dlc' in d) download(cmpJob(), b);
    else if ('pvc' in d) preview(cmpJob());
  });
  const suggest = q => { const L = found(q), s = $('.sug', root); s.hidden = !q.trim(); s.innerHTML = L.slice(0, 5).map(d => `<a href="#item-${d.id}">${esc(d.name)}<small>${esc(d.cat)}</small></a>`).join('') + (L.length > 5 ? `<button class="txt">Усі результати: ${L.length}</button>` : L.length ? '' : '<p>Нічого не знайдено. <a href="#request">Опишіть, що вам потрібно</a>, і ми підберемо варіант.</p>'); };
  root.addEventListener('input', e => { const t = e.target; if (t.id === 'q') { VIS.q = ''; suggest(t.value); } else if (t.closest('.lead')) VIS.F[t.name] = t.type === 'checkbox' ? t.checked : t.value; });
  root.addEventListener('change', e => { if (e.target.id === 'sort') { sort = e.target.value; draw(); focus('#sort'); } if (e.target.id === 'only') { only = e.target.checked; draw(); focus('#only'); } });
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { if (VIS.menu) { VIS.menu = false; draw(); focus('[data-menu]'); } const s = $('.sug', root); if (s) s.hidden = true; } });
  root.addEventListener('submit', async e => { e.preventDefault(); const f = e.target;
    if (f.classList.contains('search')) { const q = $('#q').value.trim(); if (!q) return; VIS.q = q; VIS.menu = false; return here() === 'catalog' ? draw(true) : (location.hash = 'catalog'); }
    const v = Object.fromEntries(new FormData(f)), kind = f.dataset.lead, g = kind === 'file' ? gate : null, err = $('.lerr', f), b = $('.btn', f); if (b.disabled) return;
    err.textContent = !v.name.trim() ? 'Впишіть ім’я або назву закладу.' : v.phone.replace(/\D/g, '').length < 9 ? 'Перевірте номер: потрібно щонайменше 9 цифр.' : ''; if (err.textContent) return $(v.name.trim() ? '#lf-phone' : '#lf-name', f).focus();
    b.disabled = true; let r;
    try { r = await Store.lead({ kind, name: v.name, phone: v.phone, text: v.text, web: v.web, ...(g ? { p: g.d.id, d: g.f.id } : {}), ...(kind === 'order' ? { cart: VIS.cart } : {}) }); } catch (x) { b.disabled = false; err.textContent = x.error + ' Заявку не надіслано.'; return; }
    if (g) { const { d, f: x } = g, ap = r.st === 'wait'; if (!Store.me) S.reqs.unshift({ id: r.id, st: r.st }); got[d.id + ':' + x.id] = r.id; last = { d, f: x, file: 1, title: ap ? 'Заявку отримано' : 'Файл відкрито', text: ap ? 'Фахівець перевірить заявку, і після схвалення файл відкриється на сторінці пристрою в цьому браузері.' : 'Дякуємо! Файл можна завантажити просто зараз.' }; gate = null; }
    else if (kind === 'order') { VIS.cart = {}; last = { title: 'Дякуємо за замовлення', text: 'Менеджер зателефонує, щоб підтвердити замовлення та спосіб оплати.' }; }
    else { last = { title: 'Дякуємо за заявку', text: '' }; if (kind === 'question') { VIS.sent = true; VIS.F = {}; return draw(); } }
    VIS.F = {}; keep(); if (Store.me) await Store.load().catch(() => {}); nav('done'); });
  load();
  return { async ready() { load(); await Store.access(Object.values(got)).catch(() => {}); }, compared: () => groups()[active] || [], compare(ids) { const c = prod(ids[0]).cat; VIS.cmp = VIS.cmp.filter(x => prod(x).cat !== c).concat(ids.slice(0, MAX)); active = c; only = false; keep(); nav('compare'); }, show() { if (!shown) { shown = true; } VIS.sent = false; VIS.menu = false; if (here() !== 'request') gate = null; if (here() !== 'catalog') VIS.q = ''; photo = 0; $('#stoast').textContent = ''; draw(true); }, hide() { shown = false; root.innerHTML = ''; VIS.menu = false; }, reset() { try { localStorage.removeItem(VKEY); } catch {} load(); keep(); },
    snap: () => ({ F: VIS.F, gate: gate && { d: gate.d.id, f: gate.f.id } }), restore(d) { if (d?.F) VIS.F = d.F; if (d?.gate && prod(d.gate.d)) { const p = prod(d.gate.d); gate = { d: p, f: p.docs.find(x => x.id === d.gate.f) }; } } };
})();
