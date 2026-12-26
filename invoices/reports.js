// הפקת דוחות: אקסל (נפתח גם ב-Google Sheets) ו-PDF
const R = {};
R.load = src => R[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete R[src]; no(new Error('load')); }; document.head.append(s); });
R.dec = c => c.decision === 'dispute' ? 'בבירור מול הספק' : c.decision === 'ok' ? 'אושר' : 'טרם טופל';
R.PAY = { paid: 'שולם', debit: 'הוראת קבע', open: 'לא שולם', none: '' };
R.status = x => x.dup ? 'כפולה, לא נספרה' : !L.sign(x.type) ? 'להשוואה בלבד' : x.open ? 'דורש בדיקה' : 'תקין';

R.xlsx = async S => {
  await R.load('https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
  const wb = new ExcelJS.Workbook(), M = '#,##0.00 "₪";[Red]-#,##0.00 "₪"', D = 'dd.mm.yyyy';
  const day = s => new Date(s + 'T00:00:00Z');
  const sheet = (name, cols, title) => {
    const ws = wb.addWorksheet(name, { views: [{ rightToLeft: true, state: 'frozen', ySplit: 3, showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    cols.forEach((c, i) => { const k = ws.getColumn(i + 1); k.width = c[1]; if (c[2]) k.numFmt = c[2]; });
    ws.getCell('A1').value = title; ws.getCell('A1').font = { bold: true, size: 15 };
    const h = ws.getRow(3); cols.forEach((c, i) => { const x = h.getCell(i + 1); x.value = c[0]; x.font = { bold: true, color: { argb: 'FFFFFFFF' } }; x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A1410' } }; x.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true }; });
    h.height = 32; return ws;
  };
  const t = S.p.label, full = !S.p.half;
  const n = S.docs.length + 3;
  const s1 = sheet('סיכום ספקים', [['ספק', 30], ['מסמכים', 11, '0'], ...(full ? [['1–15 לחודש', 16, M], ['16 עד סוף החודש', 18, M]] : []), ['סה״כ חשבוניות', 18, M], ['שולם', 16, M], ['הוראת קבע', 16, M], ['נשאר לשלם', 16, M], ['הפרשי מחיר (לפני מע״מ)', 20, M], ['חשבונית מרכזת של הספק', 20, M], ['פער מול המרכזת', 18, M], ['דורש בדיקה', 12, '0']], 'סיכום לתשלום לפי ספק: ' + t);
  const s2 = sheet('חשבוניות', [['ספק', 28], ['תאריך', 13, D], ['סוג', 16], ['מספר', 16], ['לפני מע״מ', 15, M], ['מע״מ', 14, M], ['סה״כ במסמך', 16, M], ['נספר לחישוב', 16, M], ['מצב', 20], ['מצב תשלום', 14], ['אמצעי תשלום', 14], ['תאריך תשלום', 13, D], ['אסמכתא', 16], ['הערות', 70]], 'חשבוניות לפי ספק ותאריך: ' + t);
  const s3 = sheet('שינויי מחיר', [['ספק', 26], ['תאריך', 13, D], ['חשבונית', 15], ['פריט', 34], ['מחיר קודם', 14, M], ['מחיר חדש', 14, M], ['שינוי', 11, '0.0%;[Red]-0.0%'], ['כמות', 10, '#,##0.##'], ['הפרש (לפני מע״מ)', 17, M], ['טיפול', 20]], 'שינויי מחיר ואריזה: ' + t);
  const s4 = sheet('פריטים', [['ספק', 26], ['תאריך', 13, D], ['חשבונית', 15], ['מק״ט', 14], ['פריט', 36], ['כמות', 10, '#,##0.##'], ['יחידה', 11], ['מחיר יחידה', 14, M], ['הנחה %', 10, '0.##'], ['סה״כ שורה', 15, M]], 'כל הפריטים: ' + t);
  const rng = c => `'חשבוניות'!$${c}$4:$${c}$${Math.max(n, 4)}`;
  const T = full ? 'E' : 'C', G = full ? 'J' : 'H', mid = +(S.p.m.slice(0, 4)), mm = +S.p.m.slice(5);
  S.sup.forEach((s, i) => {
    const r = i + 4, sum = x => `SUMIFS(${rng('H')},${rng('A')},A${r}${x})`;
    const f = (formula, result) => ({ formula, result });
    s1.addRow([s.name, s.count, ...(full ? [f(sum(`,${rng('B')},"<="&DATE(${mid},${mm},15)`), s.h1), f(sum(`,${rng('B')},">"&DATE(${mid},${mm},15)`), s.h2)] : []), f(sum(''), s.total), ...[['שולם', s.paid], ['הוראת קבע', s.debit], ['לא שולם', s.left]].map(([k, v]) => f(sum(`,${rng('J')},"${k}"`), v)), s.diff, s.consolidated, s.consolidated === null ? null : f(`${G}${r}-${T}${r}`, L.r2(s.consolidated - s.total)), s.open || null]);
  });
  if (S.sup.length) {
    const e = S.sup.length + 3, row = s1.addRow(['סה״כ']), c4 = full ? ['F', 'G', 'H', 'I'] : ['D', 'E', 'F', 'G'], tot = { B: S.count, [T]: S.total, [c4[0]]: S.paid, [c4[1]]: S.debit, [c4[2]]: S.left, [c4[3]]: S.diff };
    if (full) { tot.C = L.r2(S.sup.reduce((a, s) => a + s.h1, 0)); tot.D = L.r2(S.sup.reduce((a, s) => a + s.h2, 0)); }
    for (const c in tot) row.getCell(c).value = { formula: `SUM(${c}4:${c}${e})`, result: tot[c] };
    row.eachCell(c => { c.font = { bold: true }; c.border = { top: { style: 'medium' } }; });
  }
  for (const s of S.sup) for (const x of s.docs) {
    const sg = x.type === 'credit' ? -1 : 1, v = k => x.d[k] === null ? null : sg * Math.abs(x.d[k]);
    s2.addRow([s.name, day(x.date), L.TYPES[x.type], x.d.number, v('subtotal'), v('vat'), v('total'), x.amount, R.status(x), R.PAY[x.pay.state], L.METHODS[x.pay.method] || '', x.pay.date ? day(x.pay.date) : null, x.pay.ref || '', x.flags.map(f => f.text).join(' | ')]);
    for (const l of x.d.lines) s4.addRow([s.name, day(x.date), x.d.number, l.code, l.name, l.qty, l.unit, l.price, l.disc || null, l.total]);
  }
  for (const c of S.changes) s3.addRow([c.x.supplier, day(c.x.date), c.x.d.number, c.item.name + (c.kind === 'unit' ? ` (אריזה: ${c.was} ← ${c.now})` : ''), c.ref, L.r2(c.eff), c.kind === 'price' ? c.pct / 100 : null, c.qty, c.kind === 'price' ? L.r2(c.diff) : null, R.dec(c)]);
  for (const ws of [s1, s2, s3, s4]) {
    ws.eachRow((r, i) => { if (i > 3) r.eachCell(c => { c.alignment = { horizontal: 'right', vertical: 'top', wrapText: true }; c.border = { ...c.border, bottom: { style: 'hair', color: { argb: 'FFCBBFAE' } } }; }); });
    if (ws !== s1 && ws.rowCount > 3) ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: ws.rowCount, column: ws.columnCount } };
  }
  return new Blob([await wb.xlsx.writeBuffer()]);
};

// PDF מצויר על קנבס כדי שהעברית תצא נכון מימין לשמאל
R.pdf = async (S, only) => {
  await R.load('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  await Promise.all(['400 20px Heebo', '700 20px Heebo'].map(f => document.fonts.load(f, 'אב12'))).catch(() => {});
  const W = 1240, H = 1754, P = 80, pages = [];
  let g, y;
  const font = (s, b) => g.font = `${b ? 700 : 400} ${s}px Heebo, Arial, sans-serif`;
  const page = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillStyle = '#1a1410'; pages.push(c); y = P; };
  const need = h => { if (y + h > H - 90) { page(); return true; } };
  const wrap = (s, w) => { const o = []; let c = ''; for (const k of String(s).split(' ')) { const t = c ? c + ' ' + k : k; if (g.measureText(t).width > w && c) { o.push(c); c = k; } else c = t; } o.push(c); return o; };
  const text = (s, x, yy, sz, b, col) => { font(sz, b); g.fillStyle = col || '#1a1410'; g.fillText(s, x, yy); };
  const ltr = s => '\u2066' + s + '\u2069';
  const m = v => v === null ? '' : ltr(L.money(v));
  // cols: [כותרת, משקל רוחב]
  const table = (cols, rows, foot, fs = 21) => {
    const tw = cols.reduce((a, c) => a + c[1], 0), ws = cols.map(c => c[1] / tw * (W - 2 * P));
    const row = (cells, o = {}) => {
      font(fs, o.b); const w = cells.map((c, i) => wrap(c ?? '', ws[i] - 18)), h = Math.max(...w.map(a => a.length)) * 28 + 16;
      if (need(h) && !o.head) head();
      if (o.bg) { g.fillStyle = o.bg; g.fillRect(P, y, W - 2 * P, h); }
      let x = W - P;
      w.forEach((a, i) => { a.forEach((s, k) => text(s, x - 9, y + 30 + k * 28, fs, o.b, o.col)); x -= ws[i]; });
      y += h; g.strokeStyle = o.b ? '#1a1410' : '#ddd3c4'; g.lineWidth = 1; g.beginPath(); g.moveTo(P, y); g.lineTo(W - P, y); g.stroke();
    };
    const head = () => row(cols.map(c => c[0]), { head: 1, b: 1, bg: '#1a1410', col: '#fff' });
    need(150); head(); rows.forEach(r => row(r)); if (foot) row(foot, { b: 1, bg: '#f4e6c8' }); y += 34;
  };
  const h2 = s => { need(210); text(s, W - P, y + 30, 30, 1); y += 52; };
  page();
  try { const im = await R.img('logo.png'); g.drawImage(im, P, P - 20, 230, 230 * im.height / im.width); } catch { }
  text(only ? 'ריכוז חשבוניות: ' + only : 'ריכוז חשבוניות ספקים', W - P, y + 42, 42, 1);
  text(S.p.label, W - P, y + 84, 26); text('הופק ב-' + ltr(L.dmy(L.ymd(new Date()))), W - P, y + 118, 20, 0, '#7b6f63'); y += 165;
  text('נשאר לשלם', W - P, y + 24, 24); text(m(S.left), W - P, y + 88, 62, 1); y += 118;
  if (S.paid || S.debit || S.credit) { text([`סה״כ חשבוניות ${m(S.total)}`, S.credit && `כולל זיכויים ${m(S.credit)}`, S.paid && `שולם ${m(S.paid)}`, S.debit && `בהוראת קבע ${m(S.debit)}`].filter(Boolean).join('   |   '), W - P, y + 14, 23); y += 44; }
  y += 12;
  const full = !S.p.half;
  if (S.open) { text(`${S.open} מסמכים עדיין דורשים בדיקה ומסומנים ברשימה`, W - P, y, 22, 0, '#a3341f'); y += 40; }
  if (!only) {
    h2('לתשלום לפי ספק');
    table([['ספק', 26], ['מסמכים', 11], ...(full ? [['1–15', 16], ['16 עד סוף החודש', 16]] : []), ['סה״כ', 16], ['שולם', 16], ['הוראת קבע', 16], ['נשאר לשלם', 16]],
      S.sup.map(s => [s.name, String(s.count), ...(full ? [m(s.h1), m(s.h2)] : []), m(s.total), s.paid ? m(s.paid) : '', s.debit ? m(s.debit) : '', m(s.left)]),
      ['סה״כ', String(S.count), ...(full ? [m(L.r2(S.sup.reduce((a, s) => a + s.h1, 0))), m(L.r2(S.sup.reduce((a, s) => a + s.h2, 0)))] : []), m(S.total), m(S.paid), m(S.debit), m(S.left)], 18);
  }
  for (const s of S.sup) {
    h2(only ? 'חשבוניות לפי תאריך' : s.name);
    table([['תאריך', 12], ['סוג', 17], ['מספר', 17], ['לפני מע״מ', 15], ['מע״מ', 14], ['סכום', 15], ['תשלום', 32]],
      s.docs.map(x => [ltr(L.dmy(x.date)), L.TYPES[x.type], ltr(x.d.number || '—'), m(x.d.subtotal), m(x.d.vat), L.sign(x.type) ? m(x.amount) : m(x.d.total), [x.dup || !L.sign(x.type) ? R.status(x) : L.payText(x.pay), x.pay.ref && `אסמכתא ${ltr(x.pay.ref)}`, x.open && !x.dup && 'דורש בדיקה'].filter(Boolean).join(', ')]),
      ['סה״כ', '', '', '', '', m(s.total), '']);
    if (s.consolidated !== null) { y -= 14; const d = L.r2(s.consolidated - s.total); text(`חשבונית מרכזת של הספק: ${m(s.consolidated)}. ${Math.abs(d) < 1 ? 'תואם לסריקות' : 'פער מול הסריקות: ' + m(d)}`, W - P, y + 12, 21); y += 50; }
  }
  if (S.changes.length) {
    h2('שינויי מחיר ואריזה (מחירים לפני מע״מ)');
    table([['תאריך', 12], ...(only ? [] : [['ספק', 19]]), ['פריט', 30], ['קודם', 14], ['חדש', 14], ['כמות', 9], ['הפרש', 14], ['טיפול', 17]],
      S.changes.map(c => [ltr(L.dmy(c.x.date)), ...(only ? [] : [c.x.supplier]), c.item.name + (c.kind === 'unit' ? ` (אריזה: ${c.was}, עכשיו ${c.now})` : ''), m(c.ref), m(c.eff), String(c.qty), c.kind === 'price' ? m(L.r2(c.diff)) : '', R.dec(c)]));
  }
  const pdf = new jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  pages.forEach((c, i) => { g = c.getContext('2d'); g.textAlign = 'center'; text(`עמוד ${i + 1} מתוך ${pages.length}`, W / 2, H - 45, 18, 0, '#7b6f63'); if (i) pdf.addPage(); pdf.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, 210, 297); });
  return pdf.output('blob');
};
R.img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

R.text = (S, only) => [`${only || 'ריכוז חשבוניות ספקים'}, ${S.p.label}`, '', ...(only ? S.sup[0]?.docs.filter(x => L.sign(x.type) && !x.dup).map(x => `${L.dmy(x.date)}  ${L.TYPES[x.type]} ${x.d.number}: ${L.money(x.amount)} (${L.payText(x.pay)})`) || [] : S.sup.map(s => `${s.name} (${s.count} מסמכים): ${L.money(s.total)}${s.paid || s.debit ? `, נשאר לשלם ${L.money(s.left)}` : ''}`)), '', `סה״כ חשבוניות: ${L.money(S.total)}`, ...(S.credit ? [`כולל זיכויים: ${L.money(S.credit)}`] : []), ...(S.paid ? [`שולם: ${L.money(S.paid)}`] : []), ...(S.debit ? [`בהוראת קבע: ${L.money(S.debit)}`] : []), `נשאר לשלם: ${L.money(S.left)}`, ...(S.diff ? [`מתוכם הפרשי מחיר לבירור (לפני מע״מ): ${L.money(S.changes.filter(c => c.decision !== 'ok').reduce((a, c) => a + c.diff, 0))}`] : []), ...(S.open ? [`${S.open} מסמכים עדיין בבדיקה`] : [])].join('\n');
