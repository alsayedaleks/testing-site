/* One address for both parts: #admin… opens the panel, anything else is a page of the site */
(async () => {
  let lastSite = 'home';
  const route = () => { const a = /^#admin(-|$)/.test(location.hash);
    $('#strip').hidden = !Store.closed && !Store.me;
    for (const [id, on] of [['#to-site', !a], ['#to-admin', a]]) on ? $(id).setAttribute('aria-current', 'true') : $(id).removeAttribute('aria-current');
    if (!a) lastSite = location.hash.slice(1) || 'home'; $('#to-site').href = '#' + lastSite;
    if ($('#sdlg').open) $('#sdlg').close();
    $('#site').hidden = a; $('#adm').hidden = !a;
    if (a) { Site.hide(); Bot.hide(); Admin.show(); } else { Admin.hide(); Site.show(); Bot.show(); } };
  try { await Store.load(); } catch (e) { $('#site').innerHTML = `<main style="padding:60px 24px;text-align:center"><h1>Сайт не завантажився</h1><p>${esc(e.error || 'Спробуйте ще раз.')}</p><p><button>Оновити сторінку</button></p></main>`; $('#site button').onclick = () => location.reload(); return; }
  await Site.ready(); addEventListener('hashchange', route); route();
})();
