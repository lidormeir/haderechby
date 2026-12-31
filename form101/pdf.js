/* מצייר את הסימונים על קובץ ה-PDF הרשמי. L = pdf-lib, K = fontkit. sign: תמונת PNG של החתימה, או ריק לחתימה בעט. */
(function (root) {
  async function make({ L, K, tpl, font, marks, sign, spot }) {
    const doc = await L.PDFDocument.load(tpl); doc.registerFontkit(K);
    const f = await doc.embedFont(font, { subset: false }), pages = doc.getPages(), ink = L.rgb(.05, .12, .45), H = 841.89;
    /* עברית מימין לשמאל, מספרים ולועזית משמאל לימין: כל קטע מצויר לבד, מימין */
    const runs = s => (/[\u0590-\u05ff]/.test(s) ? s.match(/[\u0590-\u05ff'"״׳]+(?:[ \-][\u0590-\u05ff'"״׳]+)*|[^\u0590-\u05ff\s,.\/()-]+(?:[.\/-][^\u0590-\u05ff\s,.\/()-]+)*|\s+|./g) : [s]) || [];
    for (const m of marks) {
      const pg = pages[m.p - 1];
      if (m.k === 'chk') {
        const y = H - m.y, line = (a, b, c, d) => pg.drawLine({ start: { x: m.x + a, y: y + b }, end: { x: m.x + c, y: y + d }, thickness: 1.5, color: ink, lineCap: L.LineCapStyle.Round });
        line(-3.2, .2, -.8, -2.8); line(-.8, -2.8, 4, 4.4); continue;
      }
      let size = m.size; const R = runs(m.s), wid = z => R.reduce((a, r) => a + f.widthOfTextAtSize(r, z), 0), room = m.x1 - m.x0;
      while (size > 5.5 && wid(size) > room) size -= .25;
      const w = wid(size); let x = m.a === 'l' ? m.x0 + w : m.a === 'c' ? (m.x0 + m.x1 + w) / 2 : m.x1;
      for (const r of R) { x -= f.widthOfTextAtSize(r, size); pg.drawText(r, { x, y: H - m.y, size, font: f, color: ink }); }
    }
    if (sign) {
      const im = await doc.embedPng(sign), w = spot.x1 - spot.x0, h = spot.y1 - spot.y0, k = Math.min(w / im.width, h / im.height);
      pages[spot.p - 1].drawImage(im, { x: spot.x0 + (w - im.width * k) / 2, y: H - spot.y1, width: im.width * k, height: im.height * k });
    }
    doc.setTitle('טופס 101');
    return doc.save();
  }
  if (typeof module !== 'undefined') module.exports = { make }; else root.F101PDF = { make };
})(typeof self !== 'undefined' ? self : this);
