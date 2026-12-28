/* Draws A4 pages on a canvas and wraps them into a real PDF file. No library needed. */
window.Pdf = (() => {
  const W = 1240, H = 1754, M = 90, F = "'Onest',Arial,sans-serif";
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = window.IMG?.[src] || src; });
  async function pages(draws) {
    await Promise.all(['400', '600'].map(w => document.fonts.load(`${w} 30px 'Onest'`, 'Аа').catch(() => {})));
    const mark = await load(logo()), out = [];
    for (let n = 0; n < draws.length; n++) {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d');
      const p = { x, W, H, M, y: 230, load,
        text(s, px, py, size, o = {}) { // wraps, returns the y under the text
          x.font = `${o.w || 400} ${size}px ${F}`; x.fillStyle = o.c || '#1c2122';
          let line = ''; const max = o.max || W - 2 * M, lh = size * 1.3;
          for (const word of String(s).split(' ')) {
            if (line && x.measureText(line + ' ' + word).width > max) { x.fillText(line, px, py + size); py += lh; line = word; }
            else line = line ? line + ' ' + word : word;
          }
          x.fillText(line, px, py + size); return py + lh;
        },
        rect(a, b, w, h, col) { x.fillStyle = col; x.fillRect(a, b, w, h); },
        async pic(src, a, b, w, h) { const i = await load(src), k = Math.min(w / i.width, h / i.height); x.drawImage(i, a + (w - i.width * k) / 2, b + (h - i.height * k) / 2, i.width * k, i.height * k); } };
      p.rect(0, 0, W, H, '#fff');
      x.drawImage(mark, M, 60, 220, 220 * mark.height / mark.width);
      p.text(conf().sales.split(',')[0].trim(), 800, 84, 24, { w: 600 }); p.text(conf().smail, 800, 118, 24);
      p.rect(0, 190, W, 8, '#ee7b30');
      await draws[n](p);
      p.rect(0, H - 100, W, 100, '#fbe3d2');
      p.text('Зразок документа. Дані не підтверджені, не використовуйте для закупівлі.', M, H - 66, 23, { max: 940 });
      p.text(`${n + 1} / ${draws.length}`, W - M - 50, H - 66, 23);
      out.push(c.toDataURL('image/jpeg', .9));
    }
    return out;
  }
  function file(jpgs) {
    const enc = new TextEncoder(), parts = [], off = []; let len = 0;
    const put = b => { b = typeof b === 'string' ? enc.encode(b) : b; parts.push(b); len += b.length; };
    const obj = (n, s) => { off[n] = len; put(`${n} 0 obj\n${s}\nendobj\n`); };
    put('%PDF-1.4\n');
    obj(1, '<</Type/Catalog/Pages 2 0 R>>');
    obj(2, `<</Type/Pages/Count ${jpgs.length}/Kids[${jpgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
    jpgs.forEach((j, i) => {
      const a = 3 + i * 3, b = Uint8Array.from(atob(j.split(',')[1]), c => c.charCodeAt(0)), s = 'q 595 0 0 842 0 0 cm /I Do Q';
      obj(a, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${a + 1} 0 R>>>>/Contents ${a + 2} 0 R>>`);
      off[a + 1] = len; put(`${a + 1} 0 obj\n<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>stream\n`); put(b); put('\nendstream\nendobj\n');
      obj(a + 2, `<</Length ${s.length}>>stream\n${s}\nendstream`);
    });
    const at = len, n = off.length;
    put(`xref\n0 ${n}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${at}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  return { pages, file };
})();
