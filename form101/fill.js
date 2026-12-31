/* טופס 101 (מהדורה 11.2025): מהתשובות של העובד אל המשבצות של הטופס הרשמי.
   אין כאן שמירה ואין שליחה. המידות הן בנקודות, מהפינה השמאלית העליונה של הדף. */
(function (root) {
  const YEAR = (root.F101CFG && root.F101CFG.year) || 2027;
  const BIZ = { name: 'הדרך ללחם באר יעקב', addr: 'יהלום 3, באר יעקב', tel: '08-6179010', file: '' };
  const yr = s => +String(s || '').slice(0, 4);
  const has = (a, v) => Array.isArray(a) && a.includes(v);

  /* ספרת ביקורת של תעודת זהות */
  function idOk(s) {
    s = String(s || '');
    if (!/^\d{5,9}$/.test(s) || /^0+$/.test(s)) return false;
    let t = 0;
    [...s.padStart(9, '0')].forEach((c, i) => { const n = +c * (i % 2 + 1); t += n > 9 ? n - 9 : n; });
    return t % 10 === 0;
  }

  /* מה נובע מהתשובות: סעיפי ההקלות, מספר הילדים לפי גיל, האישורים שצריך לצרף ודברים לבדיקה */
  function derive(d) {
    const kids = d.kidsQ === 'yes' ? (d.kids || []) : [], married = d.fam === 'married', single = !!d.fam && !married;
    const res = d.resident === 'yes', out = kids.filter(k => k.cust !== 'yes'), mine = kids.filter(k => k.cust === 'yes');
    const paid = mine.some(k => k.allow === 'yes'), sole = single && mine.length > 0 && d.sole === 'yes';
    const other = d.oth === 'has', t = {}, docs = [], notes = [];
    const age = L => { const c = { born: 0, a12: 0, a3: 0, a45: 0, a617: 0, a18: 0 };
      L.forEach(k => { const a = YEAR - yr(k.birth); c[a === 0 ? 'born' : a <= 2 ? 'a12' : a === 3 ? 'a3' : a <= 5 ? 'a45' : a <= 17 ? 'a617' : 'a18']++; }); return c; };
    const teen = b => { const a = YEAR - yr(b); return a === 16 || a === 17; };

    if (d.idt === 'pass') docs.push('צילום דרכון', 'אישור או רישיון שהייה בישראל');
    else docs.push('צילום תעודת זהות', 'צילום הספח');
    if (d.army === 'yes') docs.push('צילום חוגר');
    if (d.fam === 'separated') docs.push('אישור פקיד שומה על פירוד');

    if (res) t.r1 = true;
    if (has(d.rel, 'disabled')) {
      t.r2a = true; docs.push('אישור נכות 100% או תעודת עיוור');
      if (d.dis2b === 'yes') { t.r2b = true; docs.push('אישור על התגמול החודשי'); }
      if (other) notes.push('יש נכות או עיוורון וגם הכנסה נוספת: צריך לפנות לפקיד השומה לתיאום מס.');
    }
    if (has(d.rel, 'town')) { t.r3 = true; docs.push('אישור תושב מהרשות, טופס 1312א'); }
    if (has(d.rel, 'newim')) { t.r4 = true; docs.push('תעודת עולה'); }
    if (married && d.spInc === 'none' && d.sp5 === 'yes') t.r5 = true;
    if (res && single && paid && d.solo === 'yes') t.r6 = true;
    if (res && mine.length && ((single && paid) || (married && d.sex === 'f') || sole)) { t.r7 = true; t.c7 = age(mine); }
    if (res && kids.length && (!t.r7 || sole)) { const c = age(sole ? mine : kids); c.a18 = 0; if (Object.values(c).some(Boolean)) { t.r8 = true; t.c8 = c; } }
    if (res && sole) t.r9 = true;
    if (out.length && single && d.support === 'yes') { t.r10 = true; docs.push('פסק דין למזונות הילדים'); }
    if (kids.length && d.kidDis === 'yes') { t.r11 = true; docs.push('אישור גמלת ילד נכה לשנה הנוכחית'); }
    if (married && has(d.rel, 'alimony')) { t.r12 = true; docs.push('פסק דין למזונות בן או בת הזוג לשעבר'); }
    if (res && (teen(d.birth) || (married && teen(d.spBirth)))) t.r13 = true;
    if (has(d.rel, 'soldier')) {
      t.r14 = true; docs.push('תעודת שחרור או סיום שירות');
      if (d.solE && yr(d.solE) < YEAR - 3) notes.push('השירות הסתיים לפני יותר מ-3 שנים, וייתכן שההקלה כבר הסתיימה. לבדוק עם רואת החשבון.');
    }
    if (has(d.rel, 'degree')) { t.r15 = true; docs.push('הצהרה בטופס 119'); }
    if (has(d.rel, 'reserve')) { t.r16 = true; docs.push('אישור מילואים כלוחם לעניין סעיף 39ב'); }

    if (d.since === 'in' && d.noInc === 'yes') { t.t1 = true; docs.push('הוכחה שלא הייתה הכנסה, למשל אישור שהייה בחו"ל או אישור מחלה'); }
    if (other && d.coord === 'ask') t.t2 = true;
    if (other && d.coord === 'ok') { t.t3 = true; docs.push('אישור תיאום מס מפקיד השומה'); }

    if (!res && d.resident) notes.push('מי שאינו תושב ישראל: לבדוק עם רואת החשבון אילו הקלות מגיעות.');
    if (other && d.credit === 'there') notes.push('נקודות הזיכוי בעבודה האחרת, ולכן כאן ינוכה מס מרבי, אלא אם יש אישור תיאום מס.');
    if (other && d.coord === 'no') notes.push('יש הכנסה נוספת בלי תיאום מס. כדאי לעשות תיאום מס מול רשות המסים.');
    if (d.oth === 'none' ? false : d.job === 'part') notes.push('ממשכורת חלקית שאינה ההכנסה היחידה מנוכה מס מרבי.');
    if (other && (d.study !== 'no' || d.pens !== 'no')) notes.push('יש הפרשות בעבודה האחרת, או שלא ידוע. רואת החשבון צריכה לבדוק.');
    return { t, docs, notes, kids };
  }

  /* רשימת הסימונים והטקסטים על הטופס */
  function marks(d) {
    const o = [], { t, kids } = derive(d);
    const chk = (p, x, y) => o.push({ k: 'chk', p, x, y });
    const txt = (p, x0, x1, y, s, a, size) => { s = String(s ?? '').trim(); if (s) o.push({ k: 'txt', p, x0, x1, y, s, a: a || 'r', size: size || 10 }); };
    const cells = (p, edges, y, s) => [...String(s || '')].forEach((c, i) => { if (i < edges.length - 1) txt(p, edges[i], edges[i + 1], y, c, 'c'); });
    const flat = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? m[3] + m[2] + m[1] : ''; };
    const nice = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
    const id9 = s => s ? String(s).padStart(9, '0') : '';
    const D1 = [28.7, 39.7, 51, 62.3, 73.6, 85, 96.4, 107.8, 119.3], D2 = [119.3, 130.7, 142, 153.3, 164.6, 176, 187.4, 198.8, 210];
    const ID = [438, 449.4, 460.8, 472.2, 483.4, 494.9, 506.2, 517.6, 528.8, 540];

    cells(1, [220.4, 236.6, 252.9, 269.1, 285.3], 96.5, YEAR);
    /* א */
    txt(1, 417, 536, 178, BIZ.name); txt(1, 212, 411, 178, BIZ.addr); txt(1, 133, 206, 178, BIZ.tel, 'c');
    cells(1, [39.9, 51.2, 62.5, 73.8, 85.1, 96.4, 107.7, 119, 130.3], 180, String(BIZ.file).slice(1));
    /* ב */
    const pass = d.idt === 'pass';
    if (pass) cells(1, [392.5, 403.9, 415.3, 426.7, 437.9, 449.4, 460.8, 472.2, 483.4, 494.9, 506.2, 517.6, 528.8, 540], 263.5, d.pass);
    else cells(1, ID, 234, id9(d.id));
    txt(1, 317, 434, 232.5, d.last); txt(1, 213, 311, 232.5, d.first);
    cells(1, D2, 234, flat(d.birth)); if (d.aliyaQ === 'yes') cells(1, D1, 234, flat(d.aliya));
    txt(1, 231, 389, 256, d.street); txt(1, 203.5, 228, 256, d.num, 'c'); txt(1, 111, 199, 256, d.city);
    cells(1, [29.2, 40.3, 51.7, 62.9, 74.4, 85.8, 97.1, 108.4], 256, d.zip);
    if (d.sex) chk(1, 532.6, d.sex === 'm' ? 284.6 : 297.6);
    const F = { single: [493.5, 283.3], married: [434.4, 283.3], divorced: [367.1, 283.3], widowed: [493.5, 296.3], separated: [446.7, 296.3] }[d.fam]; if (F) chk(1, ...F);
    if (d.resident) chk(1, 313.9, d.resident === 'yes' ? 284.3 : 297.3);
    const K = { no: [274.4, 284], moved: [252, 284.4], kept: [274.4, 297] }[d.kib]; if (K) chk(1, ...K);
    if (d.kupa) { chk(1, 127.4, d.kupa === 'none' ? 282.7 : 295.7); if (d.kupa !== 'none') txt(1, 32, 73, 300, d.kupa, 'c', 9.5); }
    const phone = (n, x0, bar, x1) => { n = String(n || '').replace(/\D/g, ''); if (!n) return; const c = /^0(5|7)/.test(n) ? 3 : 2; txt(1, x0, bar, 321, n.slice(0, c), 'c'); txt(1, bar + 5, x1, 321, n.slice(c), 'l'); };
    phone(d.phone, 208, 238, 300); phone(d.mobile, 40, 73, 150);
    txt(1, 364, 537, 322, d.email, 'l', 9.5);
    /* ג */
    kids.slice(0, 13).forEach((k, i) => {
      const b = 402.2 + 21.89 * i;
      if (k.cust === 'yes') chk(1, 535.2, b - 9); if (k.allow === 'yes') chk(1, 525.2, b - 9);
      txt(1, 451, 517, b - 5, k.name);
      cells(1, [346.9, 358.3, 369.6, 380.9, 392.2, 403.6, 415, 426.4, 437.6, 448.8], b - 2.5, id9(k.id));
      cells(1, [255.6, 267.7, 279.1, 290.4, 301.7, 313.1, 324.4, 335.7, 346.9], b - 2.5, flat(k.birth));
    });
    /* ד */
    const J = { month: 362.6, extra: 374.6, part: 386.6, daily: 398.6 }[d.job]; if (J) chk(1, 242.4, J);
    cells(1, [30.8, 42.1, 53.4, 64.7, 76, 87.4, 98.8, 110.2, 121.4], 389.3, flat(d.since === 'before' ? YEAR + '-01-01' : d.start));
    /* ה */
    if (d.oth === 'none') chk(1, 240.7, 459.3);
    if (d.oth === 'has') {
      chk(1, 240.7, 483.7);
      const T = { month: [240.7, 495.6], extra: [240.7, 506.6], part: [240.7, 517.6], daily: [122.8, 495.6], pension: [122.8, 506.6], grant: [122.8, 517.6] };
      (d.othT || []).forEach(x => T[x] && chk(1, ...T[x]));
      if (d.credit === 'here') chk(1, 239.7, 541.3); if (d.credit === 'there') chk(1, 239.7, 564.6);
      if (d.study === 'no') chk(1, 239.7, 588.9); if (d.pens === 'no') chk(1, 239.7, 623.2);
    }
    /* ו */
    if (d.fam === 'married') {
      if (d.spIdt === 'pass') cells(1, [421.6, 430.7, 439.7, 448.7, 457.7, 466.8, 475.8, 484.8, 493.9, 502.9, 511.9, 520.9, 530, 539], 734, d.spPass);
      else cells(1, [437.8, 449.1, 460.5, 471.9, 483.1, 494.6, 505.9, 517.3, 528.5, 539.2], 708.5, id9(d.spId));
      txt(1, 317, 434, 707, d.spLast); txt(1, 213, 311, 707, d.spFirst);
      cells(1, D2, 708.5, flat(d.spBirth)); if (d.spAliyaQ === 'yes') cells(1, [28.7, 40, 51.3, 62.6, 73.9, 85.3, 96.7, 108.1, 119.3], 708.5, flat(d.spAliya));
      if (d.spInc === 'none') chk(1, 414.4, 721.6);
      if (d.spInc === 'has') { chk(1, 287, 721.6); if (has(d.spIncT, 'work')) chk(1, 163.9, 722.2); if (has(d.spIncT, 'other')) chk(1, 84.5, 722.2); }
    }
    /* עמוד 2 */
    txt(2, 95.7, 170.7, 25.5, pass ? d.pass : id9(d.id), 'c');
    const R = { r1: 46.3, r2a: 61.6, r2b: 84.1, r3: 101.8, r5: 167.9, r6: 190.3, r7: 213.9, r8: 272.4, r9: 321.9, r10: 339.9, r11: 364.8, r12: 387.6, r13: 404, r14: 419, r15: 443.1, r16: 456.4 };
    for (const k in R) if (t[k]) chk(2, 516, R[k]);
    if (t.r3) { txt(2, 254, 331.6, 104.5, nice(d.townFrom), 'c'); txt(2, 296, 438, 117.5, d.townName, 'c'); }
    if (t.r4) { chk(2, 517, 128.5); txt(2, 330, 407.6, 131.8, nice(d.aliya), 'c'); if (d.imNoInc) txt(2, 191, 250.6, 145.8, nice(d.imNoInc), 'c', 9.5); }
    const kidsRow = (c, m) => { for (const k in m) if (c[k]) { const [x, y, a, b, l] = m[k]; chk(2, x, y); txt(2, a, b, l - 1.8, c[k], 'c'); } };
    if (t.r7) kidsRow(t.c7, { born: [502.6, 235.2, 368.6, 391.6, 241.3], a12: [502.6, 247.1, 279.8, 302.8, 253.2], a3: [502.6, 258.5, 324.1, 347.1, 263.8], a45: [260.2, 237.1, 43.6, 67, 242.3], a617: [260.2, 247.1, 39.6, 63, 252.2], a18: [259.9, 258, 78.2, 101.2, 263.8] });
    if (t.r8) kidsRow(t.c8, { born: [502.6, 282.7, 368.6, 391.6, 288.9], a12: [502.6, 294.6, 279.8, 302.8, 300.7], a3: [502.6, 306, 324.1, 347.1, 311.3], a45: [260.2, 284.7, 43.6, 67, 289.8], a617: [260.2, 294.6, 39.6, 63, 299.7] });
    if (t.r11) txt(2, 447.8, 467.2, 365.3, d.disN, 'c');
    if (t.r14) { txt(2, 192.6, 249.9, 421.3, nice(d.solS), 'c', 9.5); txt(2, 58.8, 118.9, 422.3, nice(d.solE), 'c', 9.5); }
    if (t.r16) txt(2, 341, 364, 459.8, d.resDays, 'c');
    if (t.t1) chk(2, 517.7, 486.4);
    if (t.t2) {
      chk(2, 517.7, 515.3);
      (d.emps || []).slice(0, 3).forEach((e, i) => { const y = 556.8 + 14.2 * i;
        txt(2, 447, 535, y, e.name, 'r', 9.5); txt(2, 312, 441, y, e.addr, 'r', 9.5); txt(2, 243, 307, y, String(e.file || '').replace(/^9/, ''), 'l');
        txt(2, 176, 228, y, e.type, 'c', 9.5); txt(2, 103, 170, y, e.pay, 'c'); txt(2, 31, 98, y, e.tax, 'c'); });
    }
    if (t.t3) chk(2, 517.7, 596);
    if (d.signDate) txt(2, 140, 228, 653.5, nice(d.signDate), 'c');
    return o;
  }

  /* איפה החתימה: מעל הקו "חתימת המבקש/ת" בעמוד 2 */
  const SIGN = { p: 2, x0: 36, x1: 120, y0: 639.5, y1: 655.5 };
  const api = { YEAR, BIZ, SIGN, idOk, derive, marks };
  if (typeof module !== 'undefined') module.exports = api; else root.F101 = api;
})(typeof self !== 'undefined' ? self : this);
