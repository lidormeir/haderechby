{
const $ = s => document.querySelector(s), app = $('#app'), nav = $('#nav');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ls = { get: k => { try { return localStorage.getItem('inv.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('inv.' + k, v); } catch { } } };
const m$ = n => `<bdi dir="ltr">${esc(L.money(n))}</bdi>`, dt = s => `<bdi dir="ltr">${esc(L.dmy(s))}</bdi>`;
const hash = s => { let a = 2166136261, b = 5381; for (const c of s) { const k = c.codePointAt(0); a = Math.imul(a ^ k, 16777619) >>> 0; b = (Math.imul(b, 33) + k) >>> 0; } return a.toString(36) + '-' + b.toString(36); };
const now = new Date(), curM = L.ymd(now).slice(0, 7);
let db, assets, sample, saver, owner = false, A = null, ready = false, dbErr = '';
const raw = { inv: new Map(), dec: new Map(), agreed: [], suppliers: [], terms: [], cartons: [] }, subs = new Set();
const S = { shop: true, tab: 'sum', view: null, m: curM, half: false, pages: [], busy: '', done: null, q: '', filter: 'all', draft: null, confirm: '' };
// ברירת מחדל לפי היום בחודש
if (now.getDate() <= 4) S.m = L.addMonths(curM, -1); else if (now.getDate() >= 15 && now.getDate() <= 19) S.half = true;

let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(tt); tt = setTimeout(() => e.className = '', 3800); };
const ERR = { rate_limited: 'נגמרה כרגע המכסה החינמית של הקריאה. הצילום נשמר ויהיה אפשר לקרוא אותו אחר כך', no_key: 'חסר מפתח Gemini בסקריפט של גוגל', bad_key: 'מפתח ה-Gemini לא תקין. המנהל צריך לבדוק אותו בסקריפט של גוגל', no_server: 'שמירת הצילומים עוד לא חוברה. המנהל צריך להשלים את החיבור לגוגל', images_unavailable: 'אי אפשר לקרוא כרגע. הצילום נשמר', denied: 'אין הרשאה לחשבוניות. המנהל צריך לאשר בדף הבית', 'permission-denied': 'אין הרשאה לחשבוניות. המנהל צריך לאשר בדף הבית', timeout: 'גוגל לא ענה בזמן. כדאי לנסות שוב', server: 'החיבור לגוגל לא הצליח. כדאי לנסות שוב בעוד רגע', too_many_pages: 'יותר מדי עמודים בחשבונית אחת', bad_url: 'הכתובת לא תקינה. היא מתחילה ב-https://script.google.com ומסתיימת ב-/exec', bad_file: 'זה לא קובץ ההעברה של החשבוניות', missing: 'הצילום לא נמצא ב-Drive', bad_image: 'התמונה לא תקינה' };
const errText = e => ERR[e?.code] || 'הפעולה לא הצליחה. כדאי לבדוק את החיבור לאינטרנט ולנסות שוב';

/* ---------- נתונים ---------- */
let rt; const refresh = () => { clearTimeout(rt); rt = setTimeout(() => {
  A = L.analyze([...raw.inv.values()], Object.fromEntries(raw.dec), raw.agreed, raw.suppliers, raw.terms, raw.cartons);
  if (!S.draft && !(document.activeElement?.matches('input:not([type=file]),select,textarea') && app.contains(document.activeElement))) render(); else drawNav();
}, 60); };
const sub = (path, on) => { if (subs.has(path)) return; subs.add(path); db.collection(path).onSnapshot(s => { on(s); if (!s.metadata.fromCache) { ready = true; dbErr = ''; } refresh(); }, e => { dbErr = errText(e); subs.delete(path); refresh(); }); };
const into = (map, m) => s => { for (const c of s.docChanges()) c.type === 'removed' ? map.delete(c.doc.id) : map.set(c.doc.id, { ...c.doc.data(), id: c.doc.id, m }); };
const watch = () => {
  if (!db) return;
  const back = S.shop ? 1 : 5;
  for (let k = -back; k <= 1; k++) { const m = L.addMonths(S.shop ? curM : S.m, k); if (m > curM) break; sub(`months/${m}/invoices`, into(raw.inv, m)); if (owner) sub(`decisions/${m}/items`, into(raw.dec, m)); }
  sub('months', s => S.months = s.docs.map(d => d.id).sort());
  sub('suppliers', s => raw.suppliers = s.docs.map(d => ({ ...d.data(), id: d.id })));
  if (owner) sub('decisions/terms/items', s => raw.terms = s.docs.map(d => ({ ...d.data(), id: d.id })));
  if (owner) sub('decisions/cartons/items', s => raw.cartons = s.docs.map(d => ({ ...d.data(), id: d.id })));
  if (owner) sub('agreed', s => raw.agreed = s.docs.map(d => ({ ...d.data(), id: d.id })));
};
const ref = inv => db.doc(`months/${inv.m}/invoices/${inv.id}`);
const mark = m => S.months?.includes(m) ? null : db.doc('months/' + m).set({ has: true }).catch(() => { });
const decide = async (id, patch) => { const inv = raw.inv.get(id), old = raw.dec.get(id) || {}; const { id: _, m: __, ...body } = old; await db.doc(`decisions/${inv.m}/items/${id}`).set({ ...body, ...patch, lines: { ...(body.lines || {}), ...(patch.lines || {}) } }); };
const agree = async (it, unit, price, from) => {
  const id = hash([it.supplier, L.norm(it.code) || L.norm(it.name), unit].join('|')), old = raw.agreed.find(a => a.id === id);
  await db.doc('agreed/' + id).set({ supplier: it.supplier, code: it.code || '', name: it.name, unit, list: [...(old?.list || []).filter(e => e.from !== from), { price: Math.round(price * 1e4) / 1e4, from }] });
};
const rename = async (from, to) => {
  if (!to || L.norm(from) === L.norm(to)) return;
  const olds = raw.suppliers.filter(s => s.name === from), al = new Set([from, ...olds.flatMap(s => s.aliases || [])]);
  const t = raw.suppliers.find(s => s.name === to); (t?.aliases || []).forEach(a => al.add(a));
  const tid = t?.id || hash(L.norm(to));
  await db.doc('suppliers/' + tid).set({ name: to, aliases: [...al].filter(a => L.norm(a) !== L.norm(to)) });
  for (const o of olds) if (o.id !== tid) await db.doc('suppliers/' + o.id).delete();
};

/* ---------- סריקה וקריאה ---------- */
const readOne = async (inv, srcs) => {
  if (!sample) throw { code: 'images_unavailable' };
  const r = ref(inv);
  const lease = await r.acquire({ holder: 'r' + Math.random().toString(36).slice(2), ttlMs: 420000 }).catch(() => ({ acquired: true }));
  if (!lease.acquired) throw { code: 'busy' };
  try { const data = await Reader.read(sample, srcs || await Promise.all(inv.pages.map(Cloud.photo)), A, t => { S.busy = t; render(); }); if (inv.as === 'credit') data.type = 'credit'; await r.update({ status: 'read', data, readAt: Date.now(), readErr: '' }); mark(inv.m); return data; }
  catch (e) { await r.update({ readErr: String(e?.code || 'error') }).catch(() => { }); throw e; }
};
const send = async () => {
  if (S.busy || !S.pages.length) return;
  if (S.pile && S.pages.length > 1) return sendPile();
  S.done = null; const by = Cloud.name;
  try {
    S.busy = 'שומר את הצילום…'; render();
    for (const p of S.pages) p.id ||= (await assets.upload(p.blob)).id;
    const doc = db.collection(`months/${curM}/invoices`).doc(), inv = { id: doc.id, m: curM, pages: S.pages.map(p => p.id), as: S.as || '' };
    await doc.set({ createdAt: Date.now(), by, pages: inv.pages, as: inv.as, status: 'new', data: null, readErr: '', deleted: false }); mark(curM);
    const srcs = S.pages.map(p => p.url); S.pages = [];
    S.busy = 'קורא את החשבונית… זה לוקח עד דקה'; render();
    try { const d = await readOne(inv, srcs); const o = L.findDup(A, d, inv.id); S.done = { id: inv.id, d, dup: o && { at: o.inv.createdAt, by: o.inv.by || '', total: o.d.total } }; }
    catch (e) { S.done = { err: 'הצילום נשמר, אבל עוד לא נקרא. ' + (ERR[e?.code] || 'המנהל יוכל להשלים את הקריאה') }; }
    srcs.forEach(u => URL.revokeObjectURL(u));
  } catch (e) { toast(errText(e)); }
  S.busy = ''; render();
};
// כמה עמודים יחד: קוראים כל עמוד, מחברים לפי ספק ומספר, ושומרים כל חשבונית בחודש שלה
const store = async (g, by) => {
  let d = g.d; const bad = L.mathIssues(d);
  if (d.readable && (bad.length || (L.sign(d.type) && (d.total === null || !d.date)))) { try { d = await Reader.read(sample, g.pages.map(p => p.url), A); } catch { } }
  if (S.as) d.type = 'credit';
  if (L.findDup(A, d)) S.dups++;
  for (const p of g.pages) p.id ||= (await assets.upload(p.blob)).id;
  const m = d.date && d.date.slice(0, 7) <= curM ? d.date.slice(0, 7) : curM;
  await db.collection(`months/${m}/invoices`).doc().set({ createdAt: Date.now(), by, pages: g.pages.map(p => p.id), status: 'read', data: d, readErr: '', deleted: false, batch: true });
  await mark(m); g.pages.forEach(p => URL.revokeObjectURL(p.url)); return m;
};
const sendPile = async () => {
  if (S.busy) return; const all = S.pages, by = Cloud.name, read = []; let next = 0, stop = null;
  if (!sample) return toast(ERR.images_unavailable);
  S.done = null; S.dups = 0;
  const step = () => { S.busy = `נקראו ${read.length} מתוך ${all.length} עמודים…`; render(); }; step();
  const work = async () => { while (next < all.length && !stop) { const p = all[next++]; try { p.d ||= await Reader.page(sample, p.url, A); read.push(p); step(); } catch (e) { if (['invalid_json', 'refused', 'empty_completion', 'image_rejected'].includes(e?.code)) { p.d = L.clean({ readable: false }); read.push(p); step(); } else stop = e; } } };
  await Promise.all([work(), work()]);
  const months = []; let n = 0, kept = new Set(all.filter(p => !p.d));
  const groups = L.mergePages(all.filter(p => p.d));
  for (const [i, g] of groups.entries()) {
    if (stop && (g.d.total === null || !g.d.date)) { g.pages.forEach(p => kept.add(p)); continue; }
    S.busy = `שומר חשבונית ${i + 1} מתוך ${groups.length}…`; render();
    try { months.push(await store(g, by)); n++; } catch (e) { stop ||= e; g.pages.forEach(p => kept.add(p)); }
  }
  S.pages = all.filter(p => kept.has(p)); S.busy = ''; S.done = { pile: n, left: S.pages.length, dups: S.dups };
  if (stop) toast(errText(stop)); if (months.length) { S.m = months.sort().at(-1); S.half = false; watch(); } render();
};
const readPending = async () => {
  const list = pending(); let ok = 0;
  for (const [i, inv] of list.entries()) {
    S.busy = `קורא ${i + 1} מתוך ${list.length}…`; render();
    try { await readOne(inv); ok++; } catch (e) { if (e?.code === 'busy') continue; toast(errText(e)); if (['rate_limited', 'no_key', 'bad_key', 'no_server', 'denied'].includes(e?.code)) break; }
  }
  S.busy = ''; if (ok) toast(`נקראו ${ok} חשבוניות`); render();
};
const pending = () => [...raw.inv.values()].filter(i => i.status === 'new' && !i.deleted).sort((a, b) => a.createdAt - b.createdAt);

/* ---------- מסכים ---------- */
const cam = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg>';
const scanView = () => {
  const can = db && assets, recent = [...raw.inv.values()].filter(i => !i.deleted && i.pages?.length).sort((a, b) => b.createdAt - a.createdAt).slice(0, 8);
  let h = '';
  if (!can) h += `<p class="note bad">${ready || db ? 'למשתמש במכשיר הזה אין הרשאה לשמור צילומים. בעל האפליקציה צריך לשתף אותו בהרשאת עריכה.' : 'מתחבר…'}</p>`;
  if (S.busy) h += `<div class="band"><b class="big" style="font-size:26px">${esc(S.busy)}</b><p>לא לסגור את המסך</p></div>`;
  else if (S.pages.length) h += `<h2>${S.pages.length === 1 ? 'עמוד אחד' : `${S.pages.length} עמודים`}</h2><p>${S.pile && S.pages.length > 1 ? 'אפשר כמה חשבוניות יחד. האפליקציה תפריד ביניהן לבד לפי הספק ומספר החשבונית.' : 'רואים את כל המספרים ברור? אם לא, למחוק ולצלם שוב.'}</p>
    <div class="thumbs">${S.pages.map((p, i) => `<div><img src="${p.url}" alt="עמוד ${i + 1}" data-a="zoom" data-src="${p.url}"><button data-a="rmpage" data-i="${i}" aria-label="מחיקת עמוד ${i + 1}">✕</button></div>`).join('')}</div>
    <button class="gold" style="width:100%;min-height:64px;font-size:21px" data-a="send">${S.pile && S.pages.length > 1 ? 'קריאת כל העמודים' : S.as ? 'שליחת הזיכוי' : 'שליחת החשבונית'}</button>
    <div class="btns"><label class="pick">יש עוד עמוד ${S.as ? 'לזיכוי' : 'לחשבונית'}<input type="file" accept="image/*" capture="environment" data-f="add"></label></div>`;
  else {
    if (S.done) h += S.done.err ? `<p class="note">${esc(S.done.err)}</p>` : doneCard();
    if (can) h += `<label class="pick gold shoot">${cam}${S.done ? 'צילום חשבונית נוספת' : 'צילום חשבונית'}<input type="file" accept="image/*" capture="environment" data-f="add"></label>
      <div class="btns"><label class="pick">קובץ PDF או תמונות<input type="file" accept="image/*,application/pdf" multiple data-f="add"></label><label class="pick">צילום זיכוי<input type="file" accept="image/*" capture="environment" data-f="add" data-as="credit"></label>${owner && !S.shop ? '<button data-a="manual">חשבונית ידנית</button><button data-a="credit">זיכוי ידני</button>' : ''}</div>
      <p class="mute">חשבונית אחת בכל פעם. להניח על משטח ישר, באור טוב, וכל הדף בתוך התמונה.</p>
      `;
  }
  if (recent.length && !S.pages.length) h += `<h2>נסרקו לאחרונה</h2><div class="list">${recent.map(i => { const x = A?.docs.find(d => d.id === i.id); return `<${S.shop ? 'div' : 'button'} class="item" ${S.shop ? '' : `data-a="inv" data-id="${i.id}"`}><span><b>${x ? esc(x.supplier) : 'ממתינה לקריאה'}</b><small>${dt(L.ymd(new Date(i.createdAt)))} ${new Date(i.createdAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}${i.by ? ', ' + esc(i.by) : ''}</small></span><span class="amt">${x ? m$(x.d.total) : ''}</span></${S.shop ? 'div' : 'button'}>`; }).join('')}</div>`;
  if (owner) h += `<button class="link" data-a="mode">${S.shop ? 'מעבר למסך מנהל' : 'תצוגה כמו אצל עובד'}</button>`;
  if (owner && !S.shop) h += setupBox();
  return h;
};
const setupBox = () => `<details ${Cloud.url ? '' : 'open'}><summary><b>חיבור לגוגל</b>${Cloud.url ? ', מחובר' : ', עוד לא חובר'}</summary><p class="mute">הכתובת של הסקריפט ששומר צילומים ב-Drive וקורא אותם.</p><input id="gurl" dir="ltr" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(Cloud.url)}" aria-label="כתובת הסקריפט" autocomplete="off"><div class="btns"><button class="gold" data-a="connect">בדיקה ושמירה</button>${Cloud.url ? '<label class="pick">העברה מהאפליקציה הישנה<input type="file" accept=".json,application/json" data-f="bring"></label>' : ''}</div></details>`;
const when = t => `${dt(L.ymd(new Date(t)))} בשעה <bdi dir="ltr">${new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</bdi>`;
const dups = () => A ? A.docs.filter(x => x.flags.some(f => f.kind === 'dup')) : [];
const dupCard = x => {
  const f = x.flags.find(f => f.kind === 'dup'), o = A.docs.find(d => d.id === f.of), scan = i => `${when(i.createdAt)}${i.by ? `, ${esc(i.by)}` : ''}`;
  return `<div class="dupcard" role="alert"><b>${f.sev === 'bad' ? 'חשבונית כפולה' : 'אולי חשבונית כפולה'}</b><p>${esc(x.supplier)}, ${L.TYPES[x.type]} ${esc(x.d.number)}, ${m$(x.d.total)}</p><p>${esc(f.text)}.</p>${o ? `<p>סריקה ראשונה: ${scan(o.inv)}<br>סריקה נוספת: ${scan(x.inv)}</p>` : ''}<div class="btns"><button data-a="deldup" data-id="${x.id}">מחיקת הסריקה הנוספת</button><button data-a="notdup" data-id="${x.id}">זו לא כפילות</button><button data-a="inv" data-id="${x.id}">לחשבונית</button></div></div>`;
};
const doneCard = () => {
  if (S.done.pile !== undefined) return `<div class="note ${S.done.dups ? 'bad' : ''}"><b style="font-size:20px">נקלטו ${S.done.pile} חשבוניות</b>${S.done.dups ? `<p><b class="badc">${S.done.dups} מהן כבר נסרקו בעבר.</b> הן מסומנות ככפולות.</p>` : ''}${S.done.left ? `<p>${S.done.left} עמודים עוד לא נקראו ומחכים כאן</p>` : ''}</div>`;
  if (S.done.dup) {
    const { d, dup: o } = S.done, same = o.total === d.total;
    return `<div class="dupcard" role="alert"><b>החשבונית הזו כבר נסרקה</b><p>${esc(d.supplier)}, ${L.TYPES[d.type]} ${esc(d.number)}</p><p>נסרקה ב-${when(o.at)}${o.by ? `, ${esc(o.by)}` : ''}. ${same ? 'היא לא תיספר פעמיים.' : `הסכומים שונים: ${m$(o.total)} אז, ${m$(d.total)} עכשיו.`}</p><div class="btns"><button data-a="discard">מחיקת הסריקה הכפולה</button><button data-a="keepdup">להשאיר לבדיקת המנהל</button></div></div>`;
  }
  const d = S.done.d, bad = !d.readable || d.multiple || (L.sign(d.type) && d.total === null);
  return `<div class="note ${bad ? 'bad' : ''}"><b style="font-size:20px">${bad ? 'הצילום לא מספיק ברור. כדאי לצלם שוב' : d.type === 'credit' ? 'הזיכוי נקלט' : 'החשבונית נקלטה'}</b><p>${esc(d.supplier || 'ספק לא זוהה')}, ${dt(d.date)}, שורות פריטים: ${d.lines.length}, ${m$(d.total)}</p>${bad ? '<button data-a="discard">מחיקה וצילום מחדש</button>' : ''}</div>`;
};

const monthBar = () => `<div class="month"><button data-a="mon" data-k="-1" aria-label="חודש קודם">›</button><b>${L.monthName(S.m)}</b><button data-a="mon" data-k="1" aria-label="חודש הבא" ${S.m >= curM ? 'disabled' : ''}>‹</button></div>`;
const seg = () => `<div class="seg"><button data-a="half" data-k="1" aria-pressed="${S.half}">אמצע חודש (1–15)</button><button data-a="half" data-k="" aria-pressed="${!S.half}">כל החודש</button></div>`;
const chgCard = c => {
  const up = c.eff > c.ref;
  return `<div class="chg"><b class="t">${esc(c.item.name)}</b> <span class="mute">${esc(c.x.supplier)}, ${dt(c.x.date)}</span>
  ${c.kind === 'unit' ? `<div class="pr">האריזה השתנתה: ${esc(c.was || '?')} ← ${esc(c.now || '?')}</div><p class="small mute">מחיר: ${m$(c.ref)} לפני, ${m$(c.eff)} עכשיו</p>` : `<div class="pr"><s>${m$(c.ref)}</s><span class="${up ? 'badc' : 'okc'}">${m$(c.eff)}</span><span class="small ${up ? 'badc' : 'okc'}">${up ? 'עלייה' : 'ירידה'} של <bdi dir="ltr">${Math.abs(c.pct).toFixed(1)}%</bdi></span></div>${c.qty ? `<p class="small mute">${c.qty} × ההפרש = ${m$(L.r2(c.diff))} לפני מע״מ</p>` : ''}`}
  ${c.decision === 'dispute' ? '<p class="small badc">מסומן לבירור מול הספק</p>' : ''}
  <div class="btns"><button data-a="okp" data-id="${c.x.id}" data-l="${esc(c.l.id)}" data-k="${c.kind}">השינוי מאושר</button>${c.decision === 'dispute' ? '' : `<button class="danger" data-a="disp" data-id="${c.x.id}" data-l="${esc(c.l.id)}">לבירור מול הספק</button>`}<button data-a="inv" data-id="${c.x.id}">לחשבונית</button></div></div>`;
};
const reports = only => `<h2>${only ? 'דוח לספק הזה' : 'דוח להנהלת חשבונות'}</h2><p class="mute">${esc(L.period(S.m, S.half).label)}</p><div class="btns">${saver ? `<button class="main" data-a="xlsx">אקסל / Google Sheets</button><button class="main" data-a="pdf">PDF</button>` : ''}<button data-a="copy">העתקת סיכום להודעה</button></div>${S.copy ? `<textarea id="copybox" readonly aria-label="סיכום להעתקה">${esc(S.copy)}</textarea>` : ''}`;
const payCls = { paid: 'okc', debit: '', open: '' };
const totals = s => s.paid || s.debit || s.credit ? `<dl class="tot"><div><dt>סה״כ חשבוניות</dt><dd>${m$(s.total)}</dd></div>${s.credit ? `<div><dt>מתוכם זיכויים</dt><dd>${m$(s.credit)}</dd></div>` : ''}${s.paid ? `<div><dt>שולם</dt><dd>${m$(s.paid)}</dd></div>` : ''}${s.debit ? `<div><dt>בהוראת קבע</dt><dd>${m$(s.debit)}</dd></div>` : ''}</dl>` : '';
const payForm = docs => {
  const p = S.pay, on = docs.filter(x => p.ids.includes(x.id)), sum = L.r2(on.reduce((a, x) => a + x.amount, 0));
  return `<div class="list"><div class="ln"><b class="t">סימון תשלום</b><div class="seg pay">${Object.entries(L.METHODS).map(([k, v]) => `<button data-a="pmethod" data-k="${k}" aria-pressed="${p.method === k}">${v}</button>`).join('')}</div>
  <div class="kv"><label class="f">${p.method === 'transfer' ? 'תאריך ההעברה' : p.method === 'debit' ? 'תאריך חיוב (אפשר להשאיר ריק)' : 'תאריך התשלום (אם ידוע)'}<input id="paydate" data-p="date" type="date" value="${esc(p.date)}"></label><label class="f">אסמכתא (לא חובה)<input id="payref" data-p="ref" value="${esc(p.ref)}" autocomplete="off"></label></div>
  ${docs.length > 1 ? docs.map(x => `<label class="chk"><input type="checkbox" data-pay="${x.id}" ${p.ids.includes(x.id) ? 'checked' : ''}><span>${L.TYPES[x.type]} ${esc(x.d.number)}, ${dt(x.date)}</span><b>${m$(x.amount)}</b></label>`).join('') : ''}
  <div class="btns"><button class="gold" data-a="paysave" ${on.length ? '' : 'disabled'}><span>שמירה (${m$(sum)})</span></button><button data-a="payclose">ביטול</button></div></div></div>`;
};
const docRow = (x, sup) => `<button class="item" data-a="inv" data-id="${x.id}"><span><b>${sup ? esc(x.supplier) : L.TYPES[x.type] + ' ' + esc(x.d.number)}</b><small>${dt(x.date)}${sup ? `, ${L.TYPES[x.type]} ${esc(x.d.number)}` : ''}</small>${x.pay.state !== 'none' && x.pay.state !== 'open' ? `<small class="${payCls[x.pay.state]}">${esc(L.payText(x.pay))}</small>` : ''}${x.open ? `<small class="badc">${esc(x.flags.find(f => f.sev === 'bad')?.text || x.flags.find(f => f.sev === 'warn').text)}</small>` : ''}</span><span class="amt">${L.sign(x.type) ? m$(x.amount) : `<small>להשוואה</small>${m$(x.d.total)}`}</span></button>`;

const sumView = () => {
  const p = L.period(S.m, S.half), s = L.summary(A, p), pend = pending(), open = s.changes.filter(c => c.decision !== 'ok'), d = now.getDate();
  let h = (Cloud.url ? '' : '<button class="item note bad" data-a="tab" data-k="scan"><span><b>החיבור לגוגל עוד לא הושלם</b><small>בלעדיו אי אפשר לסרוק. לוחצים כאן</small></span></button>') + dups().slice(0, 5).map(dupCard).join('') + monthBar() + seg() + `<div class="band"><span>נשאר לשלם לספקים</span><span class="big">${m$(s.left)}</span>${totals(s)}<p>${s.count} מסמכים, ${s.sup.length} ספקים${s.diff ? `. הפרשי מחיר: ${m$(s.diff)} לפני מע״מ` : ''}</p></div>`;
  if (S.busy) h += `<p class="note">${esc(S.busy)}</p>`;
  else if (pend.length) h += `<div class="note"><b>${pend.length} חשבוניות צולמו ועוד לא נקראו</b><div class="btns"><button class="gold" data-a="readall">קריאה עכשיו</button></div></div>`;
  if (d >= 15 && d <= 17 && S.half && S.m === curM) h += '<p class="note">הגיע הזמן להוציא את דוח אמצע החודש.</p>';
  if (d <= 4 && !S.half && S.m === L.addMonths(curM, -1)) h += '<p class="note">הגיע הזמן להוציא את הדוח החודשי.</p>';
  if (s.open) h += `<button class="item note bad" data-a="needs"><span><b>${s.open} מסמכים דורשים בדיקה</b><small>כדאי לעבור עליהם לפני שליחת הדוח</small></span></button>`;
  if (open.length) h += `<h2>שינויי מחיר בלי עדכון (${open.length})</h2><div class="list">${open.slice(0, 5).map(chgCard).join('')}</div>${open.length > 5 ? '<button class="link" data-a="tab" data-k="prices">לכל השינויים</button>' : ''}`;
  if (s.sup.length) h += `<h2>נשאר לשלם לפי ספק</h2><div class="list">${s.sup.map(x => `<button class="item" data-a="sup" data-id="${esc(x.name)}"><span><b>${esc(x.name)}</b><small>${x.count} מסמכים${x.credit ? `, זיכויים ${m$(x.credit)}` : ''}</small>${x.paid ? `<small class="okc">שולם ${m$(x.paid)}</small>` : ''}${x.debit ? `<small>בהוראת קבע ${m$(x.debit)}</small>` : ''}${x.open ? `<small class="badc">${x.open} דורשים בדיקה</small>` : ''}</span><span class="amt">${m$(x.left)}</span></button>`).join('')}</div>` + reports();
  else h += `<div class="empty"><p>אין חשבוניות בתקופה הזו.</p>${(S.months || []).filter(m => m !== S.m).slice(-3).reverse().map(m => `<button data-a="gom" data-k="${esc(m)}">מעבר ל${L.monthName(m)}</button> `).join('')}<br><br><button class="gold" data-a="tab" data-k="scan">סריקת חשבונית</button></div>`;
  return h;
};
const supView = name => {
  const s = L.summary(A, L.period(S.m, S.half), name), x = s.sup[0], open = s.changes.filter(c => c.decision !== 'ok');
  let h = `<button class="link" data-a="back">חזרה</button>` + monthBar() + seg() + `<div class="band"><span>${esc(name)}</span><small>נשאר לשלם</small><span class="big">${m$(s.left)}</span>${totals(s)}<p>${s.count} מסמכים</p></div>`;
  const un = x ? x.docs.filter(d => d.pay.state === 'open' || d.pay.state === 'debit') : [], tm = A.term.get(name);
  h += S.pay ? payForm(un) : `<div class="btns">${un.length ? '<button class="gold" data-a="payopen">סימון תשלום</button>' : ''}<button data-a="credit">הוספת זיכוי</button></div>`;
  if (x?.consolidated != null) { const d = L.r2(x.consolidated - x.total); h += `<p class="note ${Math.abs(d) < 1 ? '' : 'bad'}">חשבונית מרכזת של הספק: ${m$(x.consolidated)}. ${Math.abs(d) < 1 ? 'תואם למה שנסרק.' : `פער של ${m$(d)} מול מה שנסרק.`}</p>`; }
  if (open.length) h += `<h2>שינויי מחיר</h2><div class="list">${open.map(chgCard).join('')}</div>`;
  if (x) h += `<h2>חשבוניות לפי תאריך</h2><div class="list">${x.docs.map(d => docRow(d)).join('')}</div>` + reports(name); else h += '<p class="empty">אין חשבוניות מהספק הזה בתקופה.</p>';
  h += '<h2>הוראת קבע</h2>' + (tm ? `<p class="note">הספק משולם בהוראת קבע${tm.day ? `, חיוב ב-${esc(tm.day)} לחודש` : ''}, על חשבוניות מ-${dt(tm.from)}.</p><div class="btns"><button data-a="termoff">ביטול הוראת הקבע</button></div>`
    : `<p class="mute">אם הספק גובה בהוראת קבע, החשבוניות שלו לא ייספרו בסכום שנשאר לשלם.</p><div class="kv"><label class="f">על חשבוניות מתאריך<input id="tfrom" type="date" value="${S.m}-01"></label><label class="f">יום החיוב בחודש (לא חובה)<input id="tday" inputmode="numeric" maxlength="2"></label></div><div class="btns"><button data-a="termon">הספק בהוראת קבע</button></div>`);
  h += `<h2>שם הספק</h2><p class="mute">אם אותו ספק מופיע בשני שמות, לכתוב כאן את השם הנכון והם יתאחדו.</p><input id="supname" list="sups" value="${esc(name)}" aria-label="שם הספק"><datalist id="sups">${A.suppliers.map(n => `<option value="${esc(n)}">`).join('')}</datalist><div class="btns"><button data-a="rename">שמירת השם</button></div>`;
  return h;
};
const listView = () => {
  const p = L.period(S.m, S.half); let docs = L.summary(A, p).docs.slice().reverse();
  const q = L.norm(S.q), need = docs.filter(x => x.open).length, unp = docs.filter(x => x.pay.state === 'open').length;
  if (S.filter === 'unpaid') docs = docs.filter(x => x.pay.state === 'open');
  if (S.filter === 'open') docs = docs.filter(x => x.open);
  if (q) docs = docs.filter(x => L.norm([x.supplier, x.d.number, ...x.d.lines.map(l => l.name)].join(' ')).includes(q));
  const del = [...raw.inv.values()].filter(i => i.deleted);
  return monthBar() + seg() + `<input id="q" type="search" placeholder="חיפוש ספק, מספר או פריט" value="${esc(S.q)}" aria-label="חיפוש">
  <div class="seg"><button data-a="filter" data-k="all" aria-pressed="${S.filter === 'all'}">הכול</button><button data-a="filter" data-k="unpaid" aria-pressed="${S.filter === 'unpaid'}">לא שולמו (${unp})</button><button data-a="filter" data-k="open" aria-pressed="${S.filter === 'open'}">לבדיקה (${need})</button></div>
  ${docs.length ? `<div class="list">${docs.map(x => docRow(x, 1)).join('')}</div>` : '<p class="empty">אין מה להציג כאן.</p>'}
  ${del.length ? `<details><summary class="mute">נמחקו (${del.length})</summary><div class="list">${del.map(i => `<div class="item"><span><b>${esc(i.data?.supplier || 'לא נקראה')}</b><small>נסרקה ${dt(L.ymd(new Date(i.createdAt)))}</small>${i.deletedAt ? `<small>נמחקה ${when(i.deletedAt)}, ${esc(i.deletedBy)}</small>` : ''}</span><button data-a="restore" data-id="${i.id}">שחזור</button></div>`).join('')}</div></details>` : ''}`;
};
const priceView = () => {
  const open = A.changes.filter(c => c.decision !== 'ok').reverse(), q = L.norm(S.q);
  const its = A.items.filter(i => i.hist.length && (!q || L.norm(i.name + ' ' + i.supplier + ' ' + i.code).includes(q))).sort((a, b) => a.supplier.localeCompare(b.supplier, 'he') || a.name.localeCompare(b.name, 'he'));
  return `${open.length ? `<h2>ממתינים להחלטה (${open.length})</h2><div class="list">${open.slice(0, 40).map(chgCard).join('')}</div>` : ''}<h2>מחירון ספקים</h2><p class="mute">המחיר הראשון שנסרק הוא מחיר הבסיס. ספק הודיע מראש על שינוי? לוחצים על הפריט ומעדכנים.</p><input id="q" type="search" placeholder="חיפוש פריט או ספק" value="${esc(S.q)}" aria-label="חיפוש">
  ${its.length ? `<div class="list">${its.slice(0, 200).map(i => `<button class="item" data-a="item" data-id="${A.items.indexOf(i)}"><span><b>${esc(i.name)}</b><small>${esc(i.supplier)}${i.unit ? ', ' + esc(i.unit) : ''}</small></span><span class="amt">${m$(i.ref)}${Math.abs(i.last - i.ref) > .009 ? `<small class="badc">אחרון: ${m$(i.last)}</small>` : ''}</span></button>`).join('')}</div>` : '<p class="empty">המחירון יתמלא לבד מהחשבוניות שנסרקות.</p>'}`;
};
const findItem = v => A.items.find(i => i.supplier === v.supplier && i.name === v.item);
const itemView = v => {
  const i = findItem(v); if (!i) return '<button class="link" data-a="back">חזרה</button>';
  const ag = raw.agreed.filter(a => A.resolve(a.supplier) === i.supplier && ((a.code && L.norm(a.code) === L.norm(i.code)) || L.norm(a.name) === L.norm(i.name)));
  return `<button class="link" data-a="back">חזרה</button><div class="band"><span>${esc(i.supplier)}</span><b style="display:block;font-size:22px">${esc(i.name)}</b><span class="big">${m$(i.ref)}</span><p>מחיר מאושר לפני מע״מ${i.unit ? ' ל' + esc(i.unit) : ''}${i.code ? `, מק״ט <bdi>${esc(i.code)}</bdi>` : ''}</p></div>
  <h2>עדכון מחיר שסוכם עם הספק</h2><div class="kv"><label class="f">מחיר חדש<input id="np" inputmode="decimal" value=""></label><label class="f">החל מתאריך<input id="nd" type="date" value="${L.ymd(now)}"></label></div><div class="btns"><button class="main" data-a="setprice">שמירת המחיר</button></div>
  ${ag.length ? `<h2>מחירים שאושרו</h2><div class="list">${ag.flatMap(a => a.list.map(e => `<div class="item"><span><b>${m$(e.price)}</b><small>החל מ-${dt(e.from)}</small></span><button data-a="delprice" data-id="${a.id}" data-k="${e.from}">מחיקה</button></div>`)).join('')}</div>` : ''}
  ${i.code ? `<h2>יחידות בקרטון</h2><p class="mute">משמש לבדיקה שהכמות שחויבת תואמת למספר הקרטונים.</p><div class="kv"><label class="f">יחידות בקרטון<input id="nbox" inputmode="numeric" value="${esc(A.box.get(i.supplier + '|' + L.norm(i.code)) ?? '')}"></label></div><div class="btns"><button data-a="setbox">שמירת הכמות</button></div>` : ''}
  <h2>היסטוריה</h2><div class="list">${i.hist.slice().reverse().slice(0, 60).map(e => `<button class="item" data-a="inv" data-id="${e.id}"><span>${dt(e.date)}</span><span class="amt">${m$(e.price)}</span></button>`).join('')}</div>`;
};
const flagsHtml = x => x.flags.length ? `<ul class="flags">${x.flags.map(f => `<li class="${f.sev}">${esc(f.text)}</li>`).join('')}</ul>` : '<p class="okc"><b>כל הבדיקות עברו תקין</b></p>';
const payBox = (x, i) => {
  const p = x.pay, of = i.credFor && A.docs.find(d => d.id === i.credFor), cr = A.docs.filter(d => d.inv.credFor === x.id);
  let h = of ? `<button class="link" data-a="inv" data-id="${of.id}">זיכוי על ${L.TYPES[of.type]} ${esc(of.d.number)}</button>` : '';
  if (cr.length) h += `<div class="list">${cr.map(c => docRow(c)).join('')}</div>`;
  if (p.state === 'none') return h;
  if (S.pay) return h + payForm([x]);
  if (p.state !== 'open') h += `<p class="note"><b class="${payCls[p.state]}">${esc(L.payText(p))}</b>${p.ref ? `, אסמכתא <bdi>${esc(p.ref)}</bdi>` : ''}</p>`;
  return h + `<div class="btns">${p.state === 'open' ? '' : `<button data-a="unpay" data-id="${x.id}">${p.auto ? 'לא בהוראת קבע' : 'ביטול הסימון'}</button>`}${p.state === 'paid' ? '' : `<button class="gold" data-a="payopen" data-id="${x.id}">סימון תשלום</button>`}${x.type === 'credit' ? '' : `<button data-a="credit" data-id="${x.id}">זיכוי על החשבונית</button>`}</div>`;
};
const invView = id => {
  const i = raw.inv.get(id), x = A.docs.find(d => d.id === id), back = '<button class="link" data-a="back">חזרה</button>';
  if (!i) return back;
  const ph = i.pages?.length ? `<div class="thumbs">${i.pages.map((p, k) => `<div><img data-b="${esc(p)}" alt="צילום עמוד ${k + 1}" data-a="zoom"></div>`).join('')}</div>` : '';
  const del = S.confirm === id ? `<button class="danger" data-a="del" data-id="${id}">למחוק? לחיצה נוספת לאישור</button>` : `<button data-a="askdel" data-id="${id}">מחיקה</button>`;
  if (!x) return back + '<h2>ממתינה לקריאה</h2>' + ph + (S.busy ? `<p class="note">${esc(S.busy)}</p>` : `<div class="btns"><button class="gold" data-a="reread" data-id="${id}">קריאה עכשיו</button><button data-a="edit" data-id="${id}">הזנה ידנית</button>${del}</div>`);
  const d = x.d, ch = A.changes.filter(c => c.x === x && c.decision !== 'ok'), needOk = x.flags.some(f => f.sev !== 'info' && !['price', 'unit', 'dup'].includes(f.kind));
  return `${back}<div class="band"><span>${esc(x.supplier)}</span><span class="big">${m$(L.sign(x.type) ? (x.type === 'credit' ? -1 : 1) * Math.abs(d.total ?? d.subtotal ?? 0) : d.total)}</span><p>${L.TYPES[x.type]} ${esc(d.number)}, ${dt(x.date)}${i.by ? `. סרק: ${esc(i.by)}` : ''}</p></div>${payBox(x, i)}${flagsHtml(x)}
  ${S.busy ? `<p class="note">${esc(S.busy)}</p>` : ''}
  ${ch.length ? `<div class="list">${ch.map(chgCard).join('')}</div>` : ''}
  <div class="btns">${needOk ? `<button class="gold" data-a="approve" data-id="${id}">בדקתי, הכול נכון</button>` : ''}${x.flags.some(f => f.kind === 'dup') ? `<button data-a="notdup" data-id="${id}">זו לא כפילות</button>` : ''}<button class="main" data-a="edit" data-id="${id}">תיקון פרטים</button></div>${ph}
  <h2>פירוט פריטים (${d.lines.length})</h2><div class="list">${d.lines.map(l => `<div class="item"><span><b>${esc(l.name)}</b><small>${l.qty ?? '?'} ${esc(l.unit)} × ${m$(l.price)}${l.disc ? ` פחות ${l.disc}%` : ''}${l.pack ? ', ' + esc(l.pack) : ''}${l.cartons ? `, קרטונים: ${l.cartons}` : ''}</small></span><span class="amt">${m$(l.total)}</span></div>`).join('') || '<p class="empty">אין פירוט פריטים</p>'}</div>
  <div class="list"><div class="item"><span>לפני מע״מ</span><span class="amt">${m$(d.subtotal)}</span></div><div class="item"><span>מע״מ</span><span class="amt">${m$(d.vat)}</span></div><div class="item"><span><b>סה״כ</b></span><span class="amt">${m$(d.total)}</span></div></div>
  <div class="btns">${i.pages?.length ? `<button data-a="reread" data-id="${id}">קריאה מחדש</button>` : ''}${del}</div>`;
};
const F = (k, label, v, a = 'inputmode="decimal"') => `<label class="f">${label}<input id="${k}" data-k="${k}" value="${esc(v ?? '')}" ${a}></label>`;
const creditView = () => {
  const { d, forId } = S.draft, of = forId && A.docs.find(x => x.id === forId);
  return `<button class="link" data-a="cancel">ביטול</button><h2 style="margin-top:4px">זיכוי חדש</h2>${of ? `<p>על ${L.TYPES[of.type]} ${esc(of.d.number)} מ-${dt(of.date)}</p>` : ''}<div class="kv">
  ${F('supplier', 'ספק', d.supplier, 'list="sups"')}<datalist id="sups">${A.suppliers.map(n => `<option value="${esc(n)}">`).join('')}</datalist>${F('total', 'סכום הזיכוי כולל מע״מ', d.total)}${F('date', 'תאריך', d.date, 'type="date"')}${F('number', 'מספר מסמך (לא חובה)', d.number, '')}</div>
  <div style="margin-top:10px">${F('why', 'סיבה, למשל סחורה שהוחזרה', d.why, '')}</div><div class="btns"><button class="gold" data-a="crsave">שמירת הזיכוי</button></div>`;
};
const editView = () => {
  const d = S.draft.d;
  return `<button class="link" data-a="cancel">ביטול</button><h2 style="margin-top:4px">${S.draft.id ? 'תיקון פרטים' : 'הזנה ידנית'}</h2><div class="kv" id="ed">
  ${F('supplier', 'ספק', d.supplier, 'list="sups"')}<datalist id="sups">${A.suppliers.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
  <label class="f">סוג מסמך<select id="type" data-k="type">${Object.entries(L.TYPES).map(([k, v]) => `<option value="${k}" ${k === d.type ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  ${F('number', 'מספר', d.number, '')}${F('date', 'תאריך', d.date, 'type="date"')}${F('subtotal', 'לפני מע״מ', d.subtotal)}${F('vat', 'מע״מ', d.vat)}${F('total', 'סה״כ לתשלום', d.total)}${F('discount', 'הנחה כללית (₪)', d.discount || '')}</div>
  <h2>פריטים</h2><div class="list">${d.lines.map((l, i) => `<div class="ln">${F(`l${i}-name`, 'פריט', l.name, '')}<div class="g">${F(`l${i}-qty`, 'כמות', l.qty)}${F(`l${i}-price`, 'מחיר', l.price)}${F(`l${i}-total`, 'סה״כ', l.total)}${F(`l${i}-unit`, 'יחידה', l.unit, '')}${F(`l${i}-disc`, 'הנחה %', l.disc || '')}${F(`l${i}-code`, 'מק״ט', l.code, '')}${F(`l${i}-cartons`, 'קרטונים', l.cartons)}</div><button class="link" data-a="rmline" data-i="${i}">הסרת הפריט</button></div>`).join('')}</div>
  <button data-a="addline">הוספת פריט</button><div class="btns"><button class="gold" data-a="save">שמירה</button></div>`;
};

const drawNav = () => {
  nav.hidden = S.shop || !!S.draft; if (nav.hidden) return;
  const n = A ? L.summary(A, L.period(S.m, S.half)).open : 0, ch = A ? A.changes.filter(c => c.decision === 'open').length : 0;
  nav.innerHTML = [['sum', 'סיכום', pending().length + dups().length], ['list', 'חשבוניות', n], ['prices', 'מחירים', ch], ['scan', 'סריקה', 0]].map(([k, t, c]) => `<button data-a="tab" data-k="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${t}${c ? ` <i>${c}</i>` : ''}</button>`).join('');
};
const render = () => {
  if (!A) return;
  const v = S.view; let h;
  if (S.shop) h = scanView();
  else if (!ready && !dbErr) h = '<p class="empty">טוען נתונים…</p>';
  else if (S.draft) h = S.draft.credit ? creditView() : editView();
  else if (v?.t === 'inv') h = invView(v.id); else if (v?.t === 'sup') h = supView(v.id); else if (v?.t === 'item') h = itemView(v);
  else h = { sum: sumView, list: listView, prices: priceView, scan: scanView }[S.tab]();
  app.innerHTML = (dbErr ? `<p class="note bad">${esc(dbErr)}</p>` : '') + h; drawNav();
};
const go = v => { S.stack ||= []; S.stack.push([S.view, scrollY]); S.view = v; S.copy = ''; S.confirm = ''; S.pay = null; render(); scrollTo(0, 0); };
const report = () => L.summary(A, L.period(S.m, S.half), S.view?.t === 'sup' ? S.view.id : null);
const only = () => S.view?.t === 'sup' ? S.view.id : null;

/* ---------- פעולות ---------- */
const save = async (btn, fn, ext) => {
  btn.disabled = true; const t = btn.textContent; btn.textContent = 'מכין…';
  try { const s = report(), data = await fn(s, only()); await saver.save({ filename: `${(only() || 'חשבוניות ספקים').replace(/[^\p{L}\p{N} _.-]/gu, '')} ${s.p.file}.${ext}`, data }); toast('הדוח מוכן'); }
  catch (e) { if (e?.code !== 'declined') { console.error(e); toast(e?.code === 'host_unavailable' ? 'האפליקציה הזו לא שומרת קבצים. כדאי לפתוח את הדף בדפדפן' : 'הפקת הדוח לא הצליחה. כדאי לנסות שוב'); } }
  btn.disabled = false; btn.textContent = t;
};
// מחיקה רכה, עם רישום מתי ומאיפה
const gone = () => ({ deleted: true, deletedAt: Date.now(), deletedBy: Cloud.name || (owner ? 'מנהל' : 'עובד') });
const act = {
  connect: async b => { b.disabled = true; b.textContent = 'בודק…'; try { const key = await Cloud.connect($('#gurl').value); toast(key ? 'מחובר. אפשר לסרוק' : 'הצילומים מחוברים. חסר עוד מפתח Gemini בסקריפט'); } finally { document.activeElement?.blur(); render(); } },
  payopen: b => { const s = report(), ids = b.dataset.id ? [b.dataset.id] : s.docs.filter(x => x.pay.state === 'open' || x.pay.state === 'debit').map(x => x.id), deb = A.docs.find(x => x.id === ids[0])?.pay.state === 'debit'; S.pay = { ids, method: deb ? 'debit' : 'transfer', date: L.ymd(new Date()), ref: '' }; render(); },
  payclose: () => { S.pay = null; render(); }, pmethod: b => { S.pay.method = b.dataset.k; render(); },
  paysave: async b => {
    const p = S.pay, t = L.ymd(new Date());
    if (p.method === 'transfer' && !p.date) return toast('צריך למלא את תאריך ההעברה');
    if (p.method !== 'debit' && p.date > t) return toast('תאריך התשלום עוד לא הגיע');
    b.disabled = true; document.activeElement?.blur();
    try { for (const id of [...p.ids]) { await decide(id, { pay: { method: p.method, date: p.date, ref: p.ref.trim() } }); p.ids = p.ids.filter(i => i !== id); } S.pay = null; toast('התשלום נשמר'); }
    catch (e) { toast(p.ids.length ? `${p.ids.length} מסמכים לא נשמרו. כדאי ללחוץ שוב על שמירה` : errText(e)); }
    refresh();
  },
  unpay: async b => { const x = A.docs.find(d => d.id === b.dataset.id); await decide(x.id, { pay: x.pay.auto ? { method: 'none' } : null }); toast(x.pay.auto ? 'החשבונית חזרה לתשלום רגיל' : 'הסימון בוטל'); },
  termon: async () => { const f = $('#tfrom').value, d = $('#tday').value.trim(); if (!f) return toast('צריך למלא תאריך התחלה'); if (d && !(+d >= 1 && +d <= 31)) return toast('יום החיוב צריך להיות בין 1 ל-31'); document.activeElement?.blur(); const n = S.view.id; await db.doc('decisions/terms/items/' + hash(L.norm(n))).set({ supplier: n, from: f, day: d ? +d : null }); toast('הספק סומן בהוראת קבע'); refresh(); },
  termoff: async () => { for (const t of raw.terms.filter(t => A.resolve(t.supplier) === S.view.id)) await db.doc('decisions/terms/items/' + t.id).delete(); toast('הוראת הקבע בוטלה'); },
  credit: b => { const x = b.dataset.id && A.docs.find(d => d.id === b.dataset.id); S.draft = { credit: true, forId: x?.id || '', d: { supplier: x?.supplier || only() || '', total: '', date: L.ymd(new Date()), number: '', why: '' } }; render(); scrollTo(0, 0); },
  crsave: async b => {
    const { d, forId } = S.draft, t = L.num(d.total); if (!d.supplier.trim() || !t || !d.date) return toast('צריך למלא ספק, סכום ותאריך');
    const amt = Math.abs(t), m = d.date.slice(0, 7) <= curM ? d.date.slice(0, 7) : curM; b.disabled = true;
    try { await db.collection(`months/${m}/invoices`).doc().set({ createdAt: Date.now(), by: 'הזנה ידנית', pages: [], status: 'read', readErr: '', deleted: false, batch: true, credFor: forId, data: L.clean({ supplier: d.supplier, type: 'credit', number: d.number, date: d.date, total: amt, lines: [{ name: d.why || 'זיכוי', qty: 1, total: amt }] }) }); mark(m); S.draft = null; watch(); toast('הזיכוי נשמר וקוזז מהסכום'); refresh(); }
    catch (e) { b.disabled = false; toast(errText(e)); }
  },
  tab: b => { S.pay = null; S.tab = b.dataset.k; S.view = null; S.stack = []; S.q = ''; S.copy = ''; S.filter = 'all'; render(); scrollTo(0, 0); },
  mon: b => { const m = L.addMonths(S.m, +b.dataset.k); if (m > curM) return; S.m = m; S.copy = ''; S.pay = null; watch(); render(); },
  gom: b => { S.m = b.dataset.k; S.half = false; watch(); render(); },
  half: b => { S.half = !!b.dataset.k; S.copy = ''; S.pay = null; render(); }, filter: b => { S.filter = b.dataset.k; render(); },
  needs: () => { S.tab = 'list'; S.filter = 'open'; render(); scrollTo(0, 0); },
  inv: b => go({ t: 'inv', id: b.dataset.id }), sup: b => go({ t: 'sup', id: b.dataset.id }), item: b => { const i = A.items[+b.dataset.id]; go({ t: 'item', supplier: i.supplier, item: i.name }); },
  back: () => { const [v, y] = S.stack?.pop() || [null, 0]; S.view = v; S.confirm = ''; S.copy = ''; S.pay = null; render(); scrollTo(0, y); },
  mode: () => { S.shop = !S.shop; ls.set('shop', S.shop ? '1' : ''); S.tab = 'sum'; S.view = null; watch(); render(); scrollTo(0, 0); },
  rmpage: b => { const [p] = S.pages.splice(+b.dataset.i, 1); URL.revokeObjectURL(p.url); render(); }, send, readall: readPending,
  discard: async () => { const id = S.done.id; await ref(raw.inv.get(id) || { id, m: curM }).update(gone()); S.done = null; render(); },
  zoom: b => { const p = $('#photo'); p.className = ''; p.innerHTML = '<button data-a="unzoom">סגירה</button>'; const i = new Image(); if (!b.dataset.src) return; i.src = b.dataset.src; i.alt = 'צילום מוגדל'; i.onclick = () => p.classList.toggle('zoom'); p.append(i); p.hidden = false; }, unzoom: () => $('#photo').hidden = true,
  okp: async b => { const c = A.changes.find(c => c.x.id === b.dataset.id && c.l.id === b.dataset.l && c.kind === b.dataset.k); if (c.kind === 'price') await agree(c.item, c.unit, c.eff, c.x.date); await decide(c.x.id, { lines: { [c.l.id]: 'ok' } }); toast('נשמר כמחיר המאושר'); },
  disp: async b => { await decide(b.dataset.id, { lines: { [b.dataset.l]: 'dispute' } }); toast('סומן לבירור ויופיע בדוח'); },
  approve: async b => { await decide(b.dataset.id, { ok: true }); toast('אושר'); }, notdup: async b => { await decide(b.dataset.id, { notDup: true }); },
  deldup: async b => { await ref(raw.inv.get(b.dataset.id)).update(gone()); toast('הסריקה הכפולה נמחקה. אפשר לשחזר ממסך החשבוניות'); }, keepdup: () => { S.done = null; render(); },
  askdel: b => { S.confirm = b.dataset.id; render(); }, del: async b => { await ref(raw.inv.get(b.dataset.id)).update(gone()); act.back(); toast('נמחקה. אפשר לשחזר ממסך החשבוניות'); }, restore: async b => { await ref(raw.inv.get(b.dataset.id)).update({ deleted: false }); },
  reread: async b => { S.busy = 'קורא את החשבונית… זה לוקח עד דקה'; render(); try { await readOne(raw.inv.get(b.dataset.id)); } catch (e) { toast(e?.code === 'busy' ? 'החשבונית כבר נקראת במכשיר אחר' : errText(e)); } S.busy = ''; render(); },
  manual: () => { S.draft = { id: null, d: { ...L.clean({}), date: L.ymd(now), lines: [{ id: 'l1', disc: 0 }] } }; render(); scrollTo(0, 0); },
  edit: b => { const d = raw.inv.get(b.dataset.id).data; S.draft = { id: b.dataset.id, d: d ? structuredClone(d) : { ...L.clean({}), lines: [] } }; render(); scrollTo(0, 0); },
  cancel: () => { S.draft = null; render(); }, addline: () => { S.draft.d.lines.push({ id: 'm' + Date.now().toString(36), disc: 0 }); render(); }, rmline: b => { S.draft.d.lines.splice(+b.dataset.i, 1); render(); },
  save: async b => {
    const { id, d } = S.draft, c = L.clean({ ...d, readable: true, multiple: false, unclear: [] });
    if (!c.supplier || !c.date) return toast('צריך למלא ספק ותאריך');
    c.lines = c.lines.filter(l => l.name || l.total !== null); b.disabled = true;
    try {
      if (id) {
        const inv = raw.inv.get(id), was = inv.data?.supplier;
        await ref(inv).update({ data: c, status: 'read' });
        // תיקון שם שנקרא לא נכון נזכר גם לחשבוניות הבאות
        if (was && L.norm(was) !== L.norm(c.supplier) && ![...raw.inv.values()].some(i => i.id !== id && !i.deleted && L.norm(i.data?.supplier) === L.norm(was))) await rename(was, c.supplier);
      } else await db.collection(`months/${curM}/invoices`).doc().set({ createdAt: Date.now(), by: 'הזנה ידנית', pages: [], status: 'read', data: c, readErr: '', deleted: false });
      S.draft = null; toast('נשמר'); refresh();
    } catch (e) { b.disabled = false; toast(errText(e)); }
  },
  rename: async () => { const to = $('#supname').value.trim(), from = S.view.id; if (!to || to === from) return; await rename(from, to); S.view = { t: 'sup', id: to }; document.activeElement?.blur(); toast('נשמר'); refresh(); },
  setbox: async () => {
    const i = findItem(S.view), v = $('#nbox').value.trim(), n = L.num(v); if (v && !(n > 0)) return toast('צריך למלא מספר גדול מאפס');
    const o = raw.cartons.find(c => A.resolve(c.supplier, c.taxId) === i.supplier), units = { ...(o?.units || {}) };
    for (const k in units) if (L.norm(k) === L.norm(i.code)) delete units[k]; if (n) units[i.code] = n;
    await db.doc('decisions/cartons/items/' + (o?.id || hash(L.norm(i.supplier)))).set({ ...(o?.loose ? { loose: o.loose, strict: o.strict || [] } : {}), supplier: o?.supplier || i.supplier, taxId: o?.taxId || '', units }); document.activeElement?.blur(); toast('הכמות בקרטון נשמרה'); refresh();
  },
  setprice: async () => { const i = findItem(S.view), p = L.num($('#np').value), f = $('#nd').value; if (!p || !f) return toast('צריך למלא מחיר ותאריך'); await agree(i, i.unit || '', p, f); document.activeElement?.blur(); toast('המחיר נשמר'); refresh(); },
  delprice: async b => { const a = raw.agreed.find(a => a.id === b.dataset.id), { id, ...body } = a; body.list = a.list.filter(e => e.from !== b.dataset.k); body.list.length ? await db.doc('agreed/' + id).set(body) : await db.doc('agreed/' + id).delete(); },
  xlsx: b => save(b, R.xlsx, 'xlsx'), pdf: b => save(b, R.pdf, 'pdf'),
  copy: async () => { S.copy = R.text(report(), only()); const t = S.copy; let ok = true; try { await navigator.clipboard.writeText(t); } catch { ok = false; } render(); toast(ok ? 'הסיכום הועתק' : 'אפשר לסמן ולהעתיק מהתיבה'); }
};
document.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; try { await act[b.dataset.a](b); } catch (x) { console.error(x); toast(errText(x)); } });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.pay) { S.pay.ids = t.checked ? [...S.pay.ids, t.dataset.pay] : S.pay.ids.filter(i => i !== t.dataset.pay); t.blur(); render(); return; }
  if (t.dataset.f === 'bring') {
    try { const n = await Cloud.bring(t.files[0], (i, all) => { S.busy = `מעביר ${i} מתוך ${all}…`; render(); }); toast(`ההעברה הסתיימה, ${n} רשומות`); } catch (e) { console.error(e); toast(errText(e)); }
    S.busy = ''; watch(); render(); return;
  }
  if (t.dataset.f === 'add') {
    const fs = [...t.files], add = blob => S.pages.push({ blob, url: URL.createObjectURL(blob) }), n0 = S.pages.length; S.done = null;
    if (!n0) { S.pile = false; S.as = t.dataset.as || ''; }
    for (const f of fs) {
      try {
        if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) { (await Reader.pdf(f, (i, n) => { S.busy = `פותח עמוד ${i} מתוך ${n}…`; render(); })).forEach(add); S.pile = true; }
        else { add(await Reader.shrink(f)); if (fs.length > 1) S.pile = true; }
      } catch (e) { console.error(e); toast('אי אפשר לפתוח את הקובץ ' + f.name); }
    }
    S.busy = ''; render(); scrollTo(0, 0);
  }
});
let qt; document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.k;
  if (t.dataset.p && S.pay) S.pay[t.dataset.p] = t.value;
  else if (t.id === 'q') { S.q = t.value; clearTimeout(qt); qt = setTimeout(() => { const p = t.selectionStart; render(); const n = $('#q'); n?.focus(); try { n.setSelectionRange(p, p); } catch { } }, 250); }
  else if (S.draft && k) { const l = k.match(/^l(\d+)-(\w+)$/); l ? S.draft.d.lines[+l[1]][l[2]] = t.value : S.draft.d[k] = t.value; }
});

addEventListener('cloud', () => refresh());
/* ---------- הפעלה ---------- */
const start = async st => {
  if (st?.draft) Object.assign(S, { draft: st.draft, view: st.view, tab: st.tab, m: st.m, half: st.half });
  A = L.analyze([], {}, [], []); 
  const c = window.claude, use = n => c?.use ? c.use(n).catch(() => null) : Promise.resolve(null);
  const user = await use('user');
  owner = (await user?.isOwner?.()) ?? false; S.shop = !owner || ls.get('shop') === '1';
  render();
  use('assets').then(x => { assets = x; if (S.shop || S.tab === 'scan') refresh(); }); use('sample').then(x => sample = x); use('downloads').then(x => { saver = x; refresh(); });
  db = await use('db');
  if (!db) { dbErr = 'אין גישה לנתונים. לחזור לדף הבית ולהיכנס שוב.'; return render(); }
  watch(); render();
  setTimeout(() => { if (!ready) { dbErr = 'הנתונים עוד לא נטענו. כדאי לבדוק את החיבור לאינטרנט.'; render(); } }, 10000);
};
window.claude?.hot?.snapshot?.(() => ({ draft: S.draft, view: S.view, tab: S.tab, m: S.m, half: S.half }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
