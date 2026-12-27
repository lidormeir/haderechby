// לוגיקה טהורה: נרמול, בדיקת מחירים, סיכומים. בלי גישה למסך או לשרת.
const L = {};
L.num = v => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let s = String(v).replace(/[^\d.,\-]/g, '').replace(/,/g, '');
  if (/^[^-]+-$/.test(s)) s = '-' + s.slice(0, -1);
  const n = parseFloat(s);
  return isFinite(n) ? n : null;
};
L.r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
L.money = n => n === null || n === undefined ? '—' : (n < 0 ? '-' : '') + '₪' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
L.norm = s => String(s || '').toLowerCase().replace(/בע["״'׳]*מ/g, ' ').replace(/["'״׳`]/g, '').replace(/[^\p{L}\p{N}%.]+/gu, ' ').trim().replace(/\s+/g, ' ');
L.unit = s => {
  const u = L.norm(s).replace(/\./g, '');
  if (!u) return '';
  if (/^(יח|יחידה|יחידות|יחי|unit|pcs?)$/.test(u)) return 'יחידה';
  if (/^(קג|קילו|קילוגרם|ק ג|kg)$/.test(u)) return 'ק״ג';
  if (/^(קר|קרט|קרטון|קרטונים|קרטונ)$/.test(u)) return 'קרטון';
  if (/^(ארגז|ארגזים|ארג)$/.test(u)) return 'ארגז';
  if (/^(חב|חבילה|חבילות)$/.test(u)) return 'חבילה';
  if (/^(ליטר|ל|ליטרים)$/.test(u)) return 'ליטר';
  if (/^(מארז|מארזים)$/.test(u)) return 'מארז';
  return u;
};
const pad = n => String(n).padStart(2, '0');
L.ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
L.dmy = s => s ? s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(2, 4) : '—';
L.addMonths = (m, k) => { const d = new Date(+m.slice(0, 4), +m.slice(5) - 1 + k, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
L.lastDay = m => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
const MON = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
L.monthName = m => MON[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
L.TYPES = { invoice: 'חשבונית', delivery: 'תעודת משלוח', credit: 'זיכוי', consolidated: 'חשבונית מרכזת', receipt: 'קבלה', other: 'מסמך אחר' };
L.sign = t => t === 'credit' ? -1 : (t === 'invoice' || t === 'delivery') ? 1 : 0;

// מה שחזר מהקריאה -> מבנה קבוע
L.clean = r => {
  r = r && typeof r === 'object' ? r : {};
  const str = v => v === null || v === undefined ? '' : String(v).trim().slice(0, 200);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(r.date) && !isNaN(new Date(r.date)) ? r.date : '';
  return {
    supplier: str(r.supplier), taxId: str(r.taxId).replace(/\D/g, ''), type: L.TYPES[r.type] ? r.type : 'invoice',
    number: str(r.number), date,
    lines: (Array.isArray(r.lines) ? r.lines : []).slice(0, 200).map((l, i) => ({
      id: str(l.id) || 'l' + (i + 1), code: str(l.code), name: str(l.name), qty: L.num(l.qty), unit: str(l.unit), pack: str(l.pack),
      price: L.num(l.price), disc: L.num(l.disc) || 0, total: L.num(l.total), cartons: L.num(l.cartons)
    })),
    discount: L.num(r.discount) || 0, subtotal: L.num(r.subtotal), vat: L.num(r.vat), total: L.num(r.total),
    vatInLines: !!r.vatInLines, page: L.num(r.page), readable: r.readable !== false, multiple: !!r.multiple,
    unclear: (Array.isArray(r.unclear) ? r.unclear : []).slice(0, 10).map(str).filter(Boolean)
  };
};

// בדיקות חשבון על מסמך אחד
L.mathIssues = d => {
  const out = [];
  for (const l of d.lines) {
    if (l.qty === null || l.price === null || l.total === null) continue;
    const exp = l.qty * l.price * (1 - l.disc / 100);
    if (Math.abs(Math.abs(exp) - Math.abs(l.total)) > 0.05 + Math.abs(l.qty) * 0.006)
      out.push({ line: l.id, text: `${l.name}: ${l.qty} × ${L.money(l.price)}${l.disc ? ` פחות ${l.disc}%` : ''} = ${L.money(L.r2(exp))}, אבל בשורה רשום ${L.money(l.total)}` });
  }
  // שורה בלי מחיר ובלי סכום (משטח, בונוס) לא מפריעה לבדיקת הסכום
  const priced = d.lines.filter(l => l.total !== null);
  if (priced.length && d.lines.every(l => l.total !== null || !l.price)) {
    const gross = L.r2(priced.reduce((a, l) => a + l.total, 0)), dn = L.r2(gross - Math.abs(d.discount)), up = L.r2(gross + Math.abs(d.discount));
    const target = d.vatInLines ? d.total : (d.subtotal ?? (d.vat === null ? d.total : L.r2(d.total - d.vat)));
    // "הנחה" שלילית היא עיגול כלפי מעלה, לכן בודקים את שני הכיוונים
    const off = v => Math.abs(Math.abs(v) - Math.abs(target)), sum = target !== null && off(up) < off(dn) ? up : dn;
    if (target !== null && off(sum) > 0.6)
      out.push({ text: `סכום השורות הוא ${L.money(sum)}, אבל בחשבונית רשום ${L.money(target)}` });
  }
  if (d.subtotal !== null && d.vat !== null && d.total !== null && Math.abs(d.subtotal + d.vat - d.total) > 0.6)
    out.push({ text: `לפני מע״מ ועוד מע״מ יוצא ${L.money(L.r2(d.subtotal + d.vat))}, אבל הסה״כ הוא ${L.money(d.total)}` });
  return out;
};

// עמודים שנקראו בנפרד -> מסמכים. אותו ספק ואותו מספר = אותה חשבונית, גם אם העמודים לא לפי הסדר
L.mergePages = pages => {
  const g = new Map();
  pages.forEach((p, i) => {
    const d = p.d, k = d.number ? (d.taxId || L.norm(d.supplier)) + '|' + L.norm(d.number) : 'p' + i;
    if (!g.has(k)) g.set(k, []); g.get(k).push(p);
  });
  return [...g.values()].map(ps => {
    ps.sort((a, b) => (a.d.page || 99) - (b.d.page || 99));
    const first = f => ps.map(p => p.d[f]).find(v => v !== null && v !== '' && v !== undefined), last = f => ps.map(p => p.d[f]).filter(v => v !== null && v !== undefined).at(-1) ?? null;
    const lines = ps.flatMap(p => p.d.lines).map((l, i) => ({ ...l, id: 'l' + (i + 1) }));
    return { pages: ps, d: { ...ps[0].d, supplier: first('supplier') || '', taxId: first('taxId') || '', date: first('date') || '', number: first('number') || '', lines, discount: ps.map(p => p.d.discount).find(Boolean) || 0, subtotal: last('subtotal'), vat: last('vat'), total: last('total'), readable: ps.every(p => p.d.readable), multiple: ps.some(p => p.d.multiple), unclear: ps.flatMap(p => p.d.unclear) } };
  });
};

const packNum = s => { const m = String(s || '').match(/\d+(\.\d+)?/); return m ? +m[0] : null; };

/* invs: [{id, createdAt, status, data, deleted}], decs: {id:{ok,notDup,lines:{lid:'ok'|'dispute'}}}
   agreed: [{supplier,code,name,unit,list:[{price,from}]}], suppliers: [{name,aliases}] */
// הערות קריאה שלא מעניינות: יתרה בכרטיס, עיגול אגורות, עמודת קרטונים שלא שימשה ככמות
L.noise = t => /יתר[הת]\s+(ב?כרטיס|ה?לקוח|קודמת|ב?חשבון|לתשלום)/.test(t) || /עיגול/.test(t) || (/קרטונים/.test(t) && /(לא|אינ[הו])\s+(שימש|נכלל|כולל)/.test(t));

// מצב תשלום: paid שולם, debit ירד בהוראת קבע, open נשאר לשלם
L.METHODS = { transfer: 'העברה', debit: 'הוראת קבע', card: 'אשראי', cash: 'מזומן', other: 'אחר' };
L.payment = (x, term, today) => {
  if (!L.sign(x.type) || x.dup) return { state: 'none' };
  const p = x.dec.pay;
  if (p && p.method !== 'debit' && L.METHODS[p.method]) return { state: 'paid', method: p.method, date: p.date || '', ref: p.ref || '' };
  if (p?.method === 'debit') return { state: p.date && p.date <= today ? 'paid' : 'debit', method: 'debit', date: p.date || '', ref: p.ref || '' };
  if (p?.method !== 'none' && term && x.date >= term.from) return { state: 'debit', method: 'debit', date: '', ref: '', auto: true, day: term.day };
  return { state: 'open' };
};
L.payText = p => p.state === 'paid' ? ('שולם' + (p.method === 'other' ? '' : ` ב${L.METHODS[p.method]}`) + (p.date ? ' ' + L.dmy(p.date) : '')) : p.state === 'debit' ? 'הוראת קבע' + (p.date ? `, חיוב ${L.dmy(p.date)}` : p.day ? `, חיוב ב-${p.day} לחודש` : '') : p.state === 'open' ? 'לא שולם' : '';

L.analyze = (invs, decs, agreed, suppliers, terms = [], cartons = []) => {
  const alias = new Map();
  for (const s of suppliers) for (const a of [s.name, ...(s.aliases || [])]) alias.set(L.norm(a), s.name);
  const display = new Map(), byTax = new Map();
  const resolve = (name, tax) => {
    const n = L.norm(name);
    if (alias.has(n)) return alias.get(n);
    if (tax && tax.length >= 8 && byTax.has(tax)) return byTax.get(tax);
    if (!display.has(n)) display.set(n, String(name || '').trim() || 'ספק לא מזוהה');
    const v = display.get(n);
    if (tax && tax.length >= 8 && n) byTax.set(tax, v);
    return v;
  };
  // יחידות בקרטון לפי ספק ומק״ט
  // ספק שהמחירים שלו זזים כל יום (ירקות): מתריעים רק על קפיצה גדולה מ-loose אחוז, חוץ מפריטי strict
  const loose = new Map(cartons.filter(c => c.loose).map(c => [resolve(c.supplier, c.taxId), { pct: c.loose, strict: new Set((c.strict || []).map(L.norm)) }]));
  const box = new Map(cartons.flatMap(c => Object.entries(c.units || {}).map(([k, v]) => [resolve(c.supplier, c.taxId) + '|' + L.norm(k), v])));
  const agr = new Map();
  for (const a of agreed) {
    const s = resolve(a.supplier);
    if (a.code) agr.set(s + '|c|' + L.norm(a.code) + '|' + L.unit(a.unit), a);
    agr.set(s + '|n|' + L.norm(a.name) + '|' + L.unit(a.unit), a);
  }
  const live = invs.filter(i => !i.deleted && i.data && i.status === 'read');
  const today = L.ymd(new Date());
  const docs = live.map(i => {
    const d = i.data, scan = L.ymd(new Date(i.createdAt));
    return { inv: i, id: i.id, d, date: d.date || scan, supplier: resolve(d.supplier, d.taxId), type: d.type, flags: [], dec: decs[i.id] || {}, scan, diff: 0, dup: false };
  }).sort((a, b) => a.date.localeCompare(b.date) || a.inv.createdAt - b.inv.createdAt);

  const items = new Map(), seenNum = new Map(), seenSum = new Map(), changes = [], supSeen = new Map();
  for (const x of docs) {
    const { d, dec } = x, flag = (kind, sev, text, extra) => x.flags.push({ kind, sev, text, ...extra });
    const sg = L.sign(x.type);
    // סכום לתשלום
    const base = d.total ?? (d.subtotal !== null ? L.r2(d.subtotal + (d.vat || 0)) : null);
    x.amount = sg * Math.abs(base || 0);
    if (!dec.ok) {
      if (!d.readable) flag('unclear', 'bad', 'הצילום לא ברור. כדאי לצלם שוב או לתקן ידנית');
      if (d.multiple) flag('unclear', 'bad', 'נראה שצולם יותר ממסמך אחד יחד');
      if (sg && base === null) flag('missing', 'bad', x.type === 'delivery' ? 'תעודת משלוח בלי סכום, ולכן לא נכנסת לחישוב' : 'לא נמצא סכום לתשלום');
      if (!d.supplier) flag('missing', 'bad', 'שם הספק לא זוהה');
      if (!d.date) flag('date', 'warn', 'התאריך לא נקרא. נרשם לפי יום הסריקה');
      else if (d.date > today) flag('date', 'warn', 'התאריך בחשבונית הוא בעתיד');
      else if (!x.inv.batch && (new Date(x.scan) - new Date(d.date)) / 864e5 > 45) flag('date', 'warn', 'התאריך ישן ביותר מחודש וחצי. כדאי לוודא שנקרא נכון');
      if (sg && base !== null && d.vat === null) flag('vat', 'info', 'לא מופיע מע״מ במסמך. הסכום נרשם כמו שהוא');
      for (const m of L.mathIssues(d)) flag('math', 'warn', m.text, { line: m.line });
      if (sg === 1) for (const l of d.lines) {
        const per = box.get(x.supplier + '|' + L.norm(l.code)), want = per * l.cartons;
        if (per && l.cartons > 0 && l.qty !== null && Math.abs(want - Math.abs(l.qty)) > 0.001)
          flag('carton', 'bad', `${l.name}: רשומים ${l.cartons} קרטונים, שהם ${want.toLocaleString('en-US')} יחידות, אבל חויבת על ${Math.abs(l.qty).toLocaleString('en-US')}${l.price ? `. הפרש ${L.money(L.r2((Math.abs(l.qty) - want) * l.price))} לפני מע״מ` : ''}`, { line: l.id });
      }
      for (const u of d.unclear) if (!L.noise(u)) flag('unclear', 'warn', 'לא ברור בצילום: ' + u);
    }
    // כפילויות
    if (d.number) {
      const k = x.supplier + '|' + x.type + '|' + L.norm(d.number), p = seenNum.get(k);
      if (p && !dec.notDup) {
        const same = Math.abs(p.amount - x.amount) < 0.01;
        flag('dup', 'bad', `מספר ${d.number} כבר נסרק (${L.dmy(p.date)}). ${same ? 'לא נספרה שוב' : 'הסכומים שונים, כדאי לבדוק'}`, { of: p.id });
        if (same) { x.dup = true; x.amount = 0; }
      } else if (!p) seenNum.set(k, x);
    }
    if (!x.dup && sg === 1 && base) {
      const k = x.supplier + '|' + x.date + '|' + base.toFixed(2), p = seenSum.get(k);
      if (p && !dec.notDup) flag('dup', 'warn', `יש מסמך נוסף מאותו יום ובאותו סכום (${L.TYPES[p.type]} ${p.d.number || ''}). אולי תעודה וחשבונית של אותה אספקה`, { of: p.id });
      else if (!p) seenSum.set(k, x);
    }
    // מחירים
    if (sg !== 1 || x.dup) continue;
    if (!items.has(x.supplier)) items.set(x.supplier, { byCode: new Map(), byName: new Map(), all: [] });
    const S = items.get(x.supplier), prevDocs = supSeen.get(x.supplier) || 0;
    const rate = d.vatInLines ? (d.vat && d.subtotal ? 1 + d.vat / d.subtotal : 1.18) : 1;
    for (const l of d.lines) {
      const c = L.norm(l.code), n = L.norm(l.name);
      if (!c && !n) continue;
      let it = c ? S.byCode.get(c) : null;
      if (!it) { const bn = S.byName.get(n); if (bn && (!c || !bn.code || L.norm(bn.code) === c)) it = bn; }
      const isNew = !it;
      if (!it) { it = { supplier: x.supplier, code: l.code, name: l.name || l.code, refs: {}, hist: [], unit: null, pack: null }; S.all.push(it); }
      if (c) { it.code = it.code || l.code; S.byCode.set(c, it); }
      if (n && !S.byName.has(n)) S.byName.set(n, it);
      let eff = l.total !== null && l.qty ? Math.abs(l.total / l.qty) : l.price !== null ? l.price * (1 - l.disc / 100) : null;
      if (eff === null || (eff === 0 && !l.price)) continue; // בונוס או שורה בלי מחיר
      eff /= rate;
      const u = L.unit(l.unit), pk = packNum(l.pack), v = (dec.lines || {})[l.id];
      if (isNew && prevDocs) flag('new', 'info', `פריט חדש מהספק: ${l.name} (${L.money(eff)})`, { line: l.id });
      const unitCh = !isNew && it.unit !== null && ((u && it.unit && u !== it.unit) || (pk && it.pack && pk !== it.pack && u === it.unit));
      const uk = u || it.unit || '';
      const entry = { x, l, item: it, eff, unit: uk, qty: Math.abs(l.qty || 0), decision: v || 'open' };
      if (unitCh) {
        const was = (it.unit || '') + (it.pack ? ' ' + it.pack : ''), now = (u || '') + (pk ? ' ' + pk : '');
        Object.assign(entry, { kind: 'unit', was, now, ref: it.hist.at(-1).price, diff: 0 });
        changes.push(entry);
        if (v !== 'ok') flag('unit', v ? 'info' : 'bad', `${l.name}: האריזה השתנתה מ-${was || '?'} ל-${now || '?'}`, { line: l.id });
        it.refs = {};
      }
      const a = (it.code && agr.get(x.supplier + '|c|' + L.norm(it.code) + '|' + uk)) || agr.get(x.supplier + '|n|' + L.norm(it.name) + '|' + uk) || agr.get(x.supplier + '|n|' + n + '|' + uk);
      const ag = a && (a.list || []).filter(e => e.from <= x.date).sort((p, q) => p.from.localeCompare(q.from)).at(-1);
      const lo = loose.get(x.supplier), soft = lo && !lo.strict.has(c) ? lo.pct : 0, base = it.refs[uk + '@'] || '';
      let ref = ag && (!soft || ag.from > base) ? ag.price : it.refs[uk];
      if (ref === undefined) ref = it.refs[uk] = eff;
      const tol = 0.004 + 0.005 / Math.max(Math.abs(l.qty || 1), 0.01);
      if (soft && ag && ag.from > base) { it.refs[uk] = ag.price; it.refs[uk + '@'] = ag.from; }
      if (soft ? Math.abs(eff / ref - 1) * 100 > soft : Math.abs(eff - ref) > tol) {
        const e = { ...entry, decision: v === 'dispute' ? 'dispute' : 'open', kind: 'price', ref, diff: (eff - ref) * entry.qty, pct: ref ? (eff / ref - 1) * 100 : 0 };
        changes.push(e); x.diff += e.diff;
        flag('price', v === 'dispute' ? 'info' : 'bad', `${l.name}: ${eff > ref ? 'עלה' : 'ירד'} מ-${L.money(ref)} ל-${L.money(eff)}${soft ? ` (${Math.round(Math.abs(e.pct))}%)` : ''}${v === 'dispute' ? ' (בבירור)' : ''}`, { line: l.id });
        if (soft) { it.refs[uk] = eff; it.refs[uk + '@'] = x.date; }
      }
      else if (v === 'ok' && it.ref !== undefined && !unitCh && Math.abs(eff - it.ref) > tol) // שינוי שאושר: נשאר בדוח, בלי הפרש
        changes.push({ ...entry, kind: 'price', ref: it.ref, diff: 0, pct: it.ref ? (eff / it.ref - 1) * 100 : 0 });
      it.ref = ref; it.last = eff; it.lastDate = x.date;
      if (u) it.unit = u; else if (it.unit === null) it.unit = '';
      if (pk) it.pack = pk;
      it.hist.push({ date: x.date, price: eff, id: x.id, unit: uk });
    }
    supSeen.set(x.supplier, prevDocs + 1);
  }
  const term = new Map(terms.map(t => [resolve(t.supplier), t]));
  for (const x of docs) x.pay = L.payment(x, term.get(x.supplier), today);
  for (const x of docs) x.open = x.flags.some(f => f.sev !== 'info');
  return { docs, changes, term, box, items: [...items.values()].flatMap(s => s.all), resolve, suppliers: [...new Set([...suppliers.map(s => s.name), ...docs.map(x => x.supplier)])].sort((a, b) => a.localeCompare(b, 'he')) };
};

// האם המסמך שנקרא עכשיו כבר קיים: אותו ספק, אותו סוג, אותו מספר
L.findDup = (A, d, id) => {
  if (!A || !d.number) return null;
  const n = L.norm(d.number), s = A.resolve(d.supplier, d.taxId);
  return A.docs.find(x => x.id !== id && x.type === d.type && L.norm(x.d.number) === n && x.supplier === s) || null;
};

L.period = (m, half) => ({ m, half, from: m + '-01', to: m + '-' + (half ? '15' : pad(L.lastDay(m))), label: half ? `אמצע חודש, 1–15 ${L.monthName(m)}` : L.monthName(m), file: half ? `אמצע חודש ${m}` : `חודש ${m}` });

L.summary = (A, p, only) => {
  const docs = A.docs.filter(x => x.date >= p.from && x.date <= p.to && (!only || x.supplier === only));
  const map = new Map();
  for (const x of docs) {
    if (!map.has(x.supplier)) map.set(x.supplier, { name: x.supplier, docs: [], charge: 0, credit: 0, h1: 0, h2: 0, total: 0, paid: 0, debit: 0, left: 0, count: 0, consolidated: null, open: 0, diff: 0 });
    const s = map.get(x.supplier); s.docs.push(x);
    if (x.open) s.open++;
    if (x.type === 'consolidated') s.consolidated = (s.consolidated || 0) + Math.abs(x.d.total || 0);
    if (!L.sign(x.type) || x.dup) continue;
    s.count++; x.amount < 0 ? s.credit += x.amount : s.charge += x.amount;
    x.date.slice(8) <= '15' ? s.h1 += x.amount : s.h2 += x.amount;
    s.total += x.amount; s[{ paid: 'paid', debit: 'debit', open: 'left' }[x.pay.state]] += x.amount;
  }
  const changes = A.changes.filter(c => c.x.date >= p.from && c.x.date <= p.to && (!only || c.x.supplier === only));
  for (const c of changes) map.get(c.x.supplier).diff += c.diff;
  const sup = [...map.values()].sort((a, b) => b.total - a.total);
  for (const s of sup) for (const k of ['charge', 'credit', 'h1', 'h2', 'total', 'paid', 'debit', 'left', 'diff']) s[k] = L.r2(s[k]);
  const add = k => L.r2(sup.reduce((a, s) => a + s[k], 0));
  return { p, docs, sup, changes, total: add('total'), paid: add('paid'), debit: add('debit'), left: add('left'), credit: add('credit'), count: sup.reduce((a, s) => a + s.count, 0), open: docs.filter(x => x.open).length, diff: L.r2(changes.reduce((a, c) => a + c.diff, 0)) };
};
if (typeof module !== 'undefined') module.exports = L;
