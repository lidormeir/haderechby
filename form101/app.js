/* השאלות לעובד, שלב אחרי שלב. כל שאלה מתאימה למשבצת בטופס הרשמי (fill.js). */
import * as NET from './net.js?v=6';
{
const FG = F101CFG.finger === true, F = F101, Y = F.YEAR, $ = i => document.getElementById(i), app = $('app');
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const z = n => String(n).padStart(2, '0'), now = new Date(), TODAY = now.getFullYear() + '-' + z(now.getMonth() + 1) + '-' + z(now.getDate());
const fresh = () => ({ idt: 'id', kids: [], emps: [], othT: [], spIncT: [], rel: [] });
let d = fresh(), step = 0, errs = {}, shots = {}, strokes = [], me = null, sending = false;
const get = p => p.split('.').reduce((o, k) => o == null ? o : o[k], d);
const set = (p, v) => { const a = p.split('.'), l = a.pop(); a.reduce((o, k) => o[k], d)[l] = v; };
const has = (k, v) => (d[k] || []).includes(v), wife = () => d.fam === 'married', YN = [['yes', 'כן'], ['no', 'לא']];
const kidsOn = () => d.kidsQ === 'yes' && d.kids.length > 0, solo = () => !!d.fam && !wife();
const mine = () => kidsOn() && d.kids.some(k => k.cust === 'yes'), notMine = () => kidsOn() && d.kids.some(k => k.cust === 'no');

/* סוגי שדות: t טקסט, c בחירה אחת, m כמה בחירות. if: מתי שואלים. opt: לא חובה. chk: בדיקה שמחזירה הודעה */
const T = (k, label, x) => ({ y: 't', k, label, ...x }), C = (k, label, o, x) => ({ y: 'c', k, label, o, ...x }), M = (k, label, o, x) => ({ y: 'm', k, label, o, ...x });
const H = html => ({ y: 'h', html });
const heb = v => /^[א-ת'"״׳\- ]+$/.test(v) || /^[A-Za-z' -]+$/.test(v) ? '' : 'רק אותיות';
const idc = v => F.idOk(v) ? '' : 'מספר תעודת הזהות לא תקין, לבדוק את הספרות';
const passc = v => /^[A-Za-z0-9]{5,13}$/.test(v) ? '' : 'מספר דרכון: אותיות באנגלית וספרות בלבד';
const past = v => v > TODAY ? 'התאריך עוד לא הגיע' : v < '1900' ? 'לבדוק את השנה' : '';
const dt = { type: 'date' }, num = { mode: 'numeric', ltr: 1 };
const STEPS = [
  { t: 'הפרטים שלך', s: 'הפרטים צריכים להיות כמו בתעודת הזהות.', q: () => [
    H(`<div class="card"><p><b>פרטי העסק, כבר מלאים</b><br>${E(F.BIZ.name)}<br>${E(F.BIZ.addr)}<br>טלפון ${E(F.BIZ.tel)}<br>תיק ניכויים ${E(F.BIZ.file)}</p></div>`),
    T('first', 'שם פרטי', { chk: heb, ac: 'given-name' }), T('last', 'שם משפחה', { chk: heb, ac: 'family-name' }),
    C('idt', 'איך מזדהים?', [['id', 'תעודת זהות'], ['pass', 'דרכון, אין לי מספר זהות']]),
    T('id', 'מספר תעודת זהות, 9 ספרות', { ...num, max: 9, chk: idc, if: d.idt === 'id' }), T('pass', 'מספר דרכון', { ltr: 1, max: 13, chk: passc, if: d.idt === 'pass' }),
    T('birth', 'תאריך לידה', { ...dt, chk: v => past(v) || (v > (Y - 14) + '-12-31' ? 'לבדוק את שנת הלידה' : '') }), C('sex', 'מין', [['m', 'זכר'], ['f', 'נקבה']]),
    C('aliyaQ', 'עלית לישראל?', [['no', 'לא, נולדתי כאן'], ['yes', 'כן']]), T('aliya', 'תאריך עלייה', { ...dt, chk: past, if: d.aliyaQ === 'yes' })] },
  { t: 'כתובת וטלפון', q: () => [T('street', 'רחוב או שכונה'), T('num', 'מספר בית', { max: 6 }), T('city', 'עיר או יישוב'),
    T('zip', 'מיקוד, 7 ספרות', { ...num, max: 7, opt: 1, chk: v => /^\d{7}$/.test(v) ? '' : 'במיקוד יש 7 ספרות' }),
    T('mobile', 'טלפון נייד', { mode: 'tel', ltr: 1, max: 12, chk: v => /^05\d{8}$/.test(v.replace(/\D/g, '')) ? '' : 'מספר נייד מתחיל ב-05 ויש בו 10 ספרות' }),
    T('phone', 'טלפון נוסף', { mode: 'tel', ltr: 1, max: 12, opt: 1, chk: v => /^0\d{8,9}$/.test(v.replace(/\D/g, '')) ? '' : 'לבדוק את המספר' }),
    T('email', 'אימייל', { mode: 'email', ltr: 1, chk: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'לבדוק את כתובת האימייל' })] },
  { t: 'מצב אישי', q: () => [
    C('fam', 'מצב משפחתי', [['single', 'רווק/ה'], ['married', 'נשוי/אה'], ['divorced', 'גרוש/ה'], ['widowed', 'אלמן/ה'], ['separated', 'פרוד/ה', 'צריך לצרף אישור מפקיד השומה']]),
    C('resident', 'תושב/ת ישראל?', YN), C('kupa', 'קופת חולים', ['כללית', 'מכבי', 'מאוחדת', 'לאומית'].map(x => [x, x]).concat([['none', 'אין לי']])),
    C('kib', 'חבר/ת קיבוץ או מושב שיתופי?', [['no', 'לא'], ['moved', 'כן, והמשכורת מכאן עוברת לקיבוץ'], ['kept', 'כן, והמשכורת מכאן לא עוברת לקיבוץ']]),
    C('army', 'את/ה עכשיו חייל/ת בשירות סדיר?', YN, { hint: 'אם כן, נבקש גם צילום חוגר בשביל הנהלת החשבונות.' })] },
  { t: 'בן או בת הזוג', if: wife, q: () => [T('spFirst', 'שם פרטי', { chk: heb }), T('spLast', 'שם משפחה', { chk: heb }),
    C('spIdt', 'איך מזדהים?', [['id', 'תעודת זהות'], ['pass', 'דרכון, אין מספר זהות']]),
    T('spId', 'מספר תעודת זהות', { ...num, max: 9, if: d.spIdt === 'id', chk: v => idc(v) || (v === d.id ? 'זה אותו מספר כמו שלך' : '') }), T('spPass', 'מספר דרכון', { ltr: 1, max: 13, chk: passc, if: d.spIdt === 'pass' }),
    T('spBirth', 'תאריך לידה', { ...dt, chk: past }), C('spAliyaQ', 'עלה או עלתה לישראל?', [['no', 'לא'], ['yes', 'כן']]), T('spAliya', 'תאריך עלייה', { ...dt, chk: past, if: d.spAliyaQ === 'yes' }),
    C('spInc', 'יש לבן או בת הזוג הכנסה?', [['none', 'אין שום הכנסה'], ['has', 'יש הכנסה']]),
    M('spIncT', 'ממה ההכנסה?', [['work', 'עבודה, קצבה או עסק'], ['other', 'הכנסה אחרת']], { if: d.spInc === 'has' }),
    C('sp5', 'אחד משניכם הגיע לגיל פרישה, או נכה או עיוור לפי פקודת מס הכנסה?', YN, { if: d.spInc === 'none', hint: 'רק אז אפשר לקבל הקלה על בן או בת זוג בלי הכנסה.' })] },
  { t: 'ילדים', s: `רק ילדים שנולדו משנת ${Y - 18} ועד היום.`, q: () => [C('kidsQ', 'יש לך ילדים כאלה?', YN),
    ...(d.kidsQ === 'yes' ? [...d.kids.flatMap((k, i) => [H(`<h2>ילד/ה ${i + 1}</h2>`), T(`kids.${i}.name`, 'שם פרטי', { chk: heb }),
      T(`kids.${i}.id`, 'מספר תעודת זהות', { ...num, max: 9, chk: v => idc(v) || (d.kids.some((x, j) => j !== i && x.id === v) || v === d.id ? 'המספר הזה כבר מופיע בטופס' : '') }),
      T(`kids.${i}.birth`, 'תאריך לידה', { ...dt, chk: v => past(v) || (v < (Y - 18) + '-01-01' ? `ב-${Y} כבר ימלאו 19, לא צריך לרשום` : '') }),
      C(`kids.${i}.cust`, 'נמצא/ת בחזקתך?', YN), C(`kids.${i}.allow`, 'קצבת הילדים מביטוח לאומי משולמת לך?', YN),
      H(`<button class="x" data-del="kids" data-i="${i}">הסרת ילד/ה ${i + 1}</button>`)]),
      H(d.kids.length < 13 ? '<button class="b" data-add="kids">הוספת ילד/ה</button>' : '')] : []),
    C('solo', 'את/ה מגדל/ת אותם לבד, בלי בן או בת זוג שגרים איתך?', YN, { if: solo() && d.kids.some(k => k.cust === 'yes' && k.allow === 'yes') && kidsOn() }),
    C('sole', 'ההורה השני נפטר, או לא רשום במרשם האוכלוסין?', YN, { if: solo() && mine() }),
    C('support', 'לגבי ילדים שלא בחזקתך: יש פסק דין שמחייב אותך במזונות, ואת/ה משתתף/ת בכלכלתם?', YN, { if: solo() && notMine() }),
    C('kidDis', 'את/ה מקבל/ת גמלת ילד נכה מביטוח לאומי?', YN, { if: kidsOn(), hint: 'לסמן כן רק אם בן או בת הזוג לא מקבלים את ההקלה הזאת, ולילד/ה אין הכנסות.' }),
    T('disN', 'על כמה ילדים?', { ...num, max: 2, if: kidsOn() && d.kidDis === 'yes', chk: v => +v >= 1 && +v <= d.kids.length ? '' : 'לבדוק את המספר' })] },
  { t: 'העבודה במאפייה', q: () => [
    C('oth', 'יש לך הכנסה נוספת, ממשכורת, קצבה או מלגה?', [['none', 'לא, רק המאפייה'], ['has', 'כן']], { hint: 'לא כולל קצבה פטורה מביטוח לאומי.' }),
    C('job', 'כמה את/ה עובד/ת במאפייה?', [['month', '18 ימים בחודש או יותר', 'משכורת חודש'], ['daily', 'פחות מ-18 ימים בחודש, ולפחות 8 שעות בשבוע', 'שכר עבודה, עובד יומי'],
      ['part', '5 שעות ביום או פחות, או פחות מ-8 שעות בשבוע', 'משכורת חלקית'], ...(d.oth === 'has' ? [['extra', 'יותר מ-5 שעות ביום, בנוסף לעבודה אחרת', 'משרה נוספת']] : [])], { v: 1 }),
    C('since', `עבדת במאפייה כבר לפני 1.1.${Y}?`, [['before', 'כן'], ['in', `לא, התחלתי ב-${Y}`]]),
    T('start', 'באיזה תאריך התחלת?', { ...dt, if: d.since === 'in', chk: v => v.slice(0, 4) == Y ? '' : `התאריך צריך להיות בשנת ${Y}` }),
    C('noInc', `היו לך הכנסות מ-1.1.${Y} ועד שהתחלת כאן?`, [['no', 'כן, היו'], ['yes', 'לא היו']], { if: d.since === 'in', hint: 'גם דמי לידה ודמי אבטלה הם הכנסה. מי שלא היו לו הכנסות צריך לצרף הוכחה.' })] },
  { t: 'ההכנסה הנוספת', if: () => d.oth === 'has', q: () => [
    M('othT', 'מה סוג ההכנסה הנוספת?', [['month', 'משכורת חודש', '18 ימים בחודש או יותר'], ['daily', 'שכר עבודה, עובד יומי', 'פחות מ-18 ימים בחודש'], ['part', 'משכורת חלקית', '5 שעות ביום או פחות'], ['extra', 'משרה נוספת'], ['pension', 'קצבה'], ['grant', 'מלגה']], { v: 1 }),
    C('credit', 'איפה לקבל את נקודות הזיכוי?', [['here', 'כאן, במאפייה', 'אני לא מקבל/ת אותן במקום אחר'], ['there', 'במקום האחר', 'במאפייה ינוכה לי מס מרבי, אלא אם יש אישור תיאום מס']], { v: 1, hint: 'אפשר לקבל אותן רק במקום אחד.' }),
    C('study', 'במקום האחר מפרישים לך לקרן השתלמות?', [['no', 'לא, או שכל ההפרשה כבר נכללת בהכנסה שם'], ['yes', 'כן'], ['dk', 'לא יודע/ת']], { v: 1 }),
    C('pens', 'במקום האחר מפרישים לך לפנסיה, לפיצויים או לאובדן כושר עבודה?', [['no', 'לא, או שכל ההפרשה כבר נכללת בהכנסה שם'], ['yes', 'כן'], ['dk', 'לא יודע/ת']], { v: 1 }),
    C('coord', 'יש לך אישור תיאום מס?', [['ok', 'כן, מפקיד השומה', 'צריך לצרף אותו'], ['ask', 'לא, אני מבקש/ת תיאום דרך המאפייה', 'נמלא את פרטי ההכנסה האחרת'], ['no', 'לא, ואטפל בזה לבד']], { v: 1 }),
    ...(d.coord === 'ask' ? [...d.emps.flatMap((x, i) => [H(`<h2>הכנסה נוספת ${i + 1}</h2>`), T(`emps.${i}.name`, 'שם המעסיק או המשלם'), T(`emps.${i}.addr`, 'כתובת'),
      T(`emps.${i}.file`, 'מספר תיק ניכויים, מופיע בתלוש', { ...num, max: 9, chk: v => /^9\d{8}$/.test(v) ? '' : '9 ספרות, מתחיל ב-9' }),
      C(`emps.${i}.type`, 'סוג', ['עבודה', 'קצבה', 'מלגה', 'אחר'].map(v => [v, v])),
      T(`emps.${i}.pay`, 'הכנסה חודשית לפי התלוש', { ...num, max: 9, chk: v => /^\d[\d,.]*$/.test(v) ? '' : 'רק מספר' }), T(`emps.${i}.tax`, 'המס שנוכה לפי התלוש', { ...num, max: 9, chk: v => /^\d[\d,.]*$/.test(v) ? '' : 'רק מספר' }),
      d.emps.length > 1 ? H(`<button class="x" data-del="emps" data-i="${i}">הסרה</button>`) : H('')]), H(d.emps.length < 3 ? '<button class="b" data-add="emps">עוד הכנסה</button>' : '')] : [])] },
  { t: 'הקלות במס', s: 'לסמן כל מה שנכון לגביך. לכל סימון צריך אישור, ונגיד לך איזה.', q: () => [
    M('rel', 'מה נכון לגביך?', [['soldier', 'חייל/ת משוחרר/ת או סיום שירות לאומי', 'צריך תעודת שחרור או סיום שירות'], ['reserve', `שירות מילואים כלוחם/ת ב-${Y - 1}`, 'ל-30 ימים ומעלה. צריך אישור לעניין סעיף 39ב, מאתר המילואים'],
      ['degree', 'סיום תואר, התמחות או לימודי מקצוע', 'צריך טופס 119'], ['town', 'גר/ה ביישוב שמזכה בהנחה במס', 'צריך טופס 1312א מהרשות המקומית'],
      ...(d.aliyaQ === 'yes' ? [['newim', 'עולה חדש/ה, ומגיעה לי הקלה', 'צריך תעודת עולה']] : []), ['disabled', 'נכות של 100% או עיוורון לצמיתות', 'צריך אישור'],
      ...(wife() ? [['alimony', 'מזונות לבן או בת זוג לשעבר', 'למי שהתחתן שוב. צריך פסק דין']] : [])], { v: 1, none: 'שום דבר מאלה' }),
    T('solS', 'תאריך תחילת השירות', { ...dt, chk: past, if: has('rel', 'soldier') }), T('solE', 'תאריך סיום השירות', { ...dt, if: has('rel', 'soldier'), chk: v => v <= (d.solS || '') ? 'הסיום צריך להיות אחרי ההתחלה' : '' }),
    T('resDays', `כמה ימי מילואים כלוחם/ת ב-${Y - 1}?`, { ...num, max: 3, if: has('rel', 'reserve'), chk: v => +v >= 1 && +v <= 366 ? '' : 'לבדוק את מספר הימים' }),
    T('townName', 'שם היישוב', { if: has('rel', 'town') }), T('townFrom', 'גר/ה שם מתאריך', { ...dt, chk: past, if: has('rel', 'town') }),
    T('imNoInc', `לא הייתה לי הכנסה בישראל מתחילת ${Y} ועד`, { ...dt, opt: 1, if: d.aliyaQ === 'yes' && has('rel', 'newim'), chk: v => v.slice(0, 4) == Y ? '' : `תאריך בשנת ${Y}` }),
    C('dis2b', 'מקבל/ת תגמול חודשי לפי חוק הנכים או חוק נפגעי פעולות איבה?', YN, { if: has('rel', 'disabled') })] },
  { t: 'צילומים ואישורים', s: 'אלה האישורים שצריך לפי מה שמילאת. צילום ברור, בלי פינות חתוכות.', docs: 1, q: () => [] },
  { t: 'הטופס שלך מוכן', s: 'לבדוק את שני העמודים. טעות? חוזרים אחורה ומתקנים.' + (FG ? '' : ' החתימה תהיה בעט, במאפייה.'), view: 1, q: () => [] },
  { t: 'חתימה', sign: 1, if: () => FG, q: () => [] },
  { t: 'הטופס נשלח ללידור', s: (FG ? 'סיימת. ' : 'נשאר רק לחתום עליו בעט, במאפייה. ') + 'בטלפון הזה לא נשמר כלום.', done: 1, q: () => [] }
];
const live = () => STEPS.filter(s => !s.if || s.if());

function field(q) {
  if (q.y === 'h') return q.html;
  if (q.if === false || (q.if !== undefined && !q.if)) return '';
  const v = get(q.k), er = errs[q.k], id = 'q-' + q.k.replace(/\./g, '-'), e = er ? `<p class="e" id="${id}-e">${E(er)}</p>` : '', hint = q.hint ? `<span class="h">${E(q.hint)}</span>` : '';
  if (q.y === 't') return `<label class="l${er ? ' bad' : ''}">${E(q.label)}${q.opt ? ' <span class="h" style="display:inline">לא חובה</span>' : ''}<input id="${id}" data-t="${q.k}" type="${q.type || 'text'}" ${q.mode ? `inputmode="${q.mode}"` : ''} class="${q.ltr ? 'ltr' : ''}" maxlength="${q.max || 40}" autocomplete="${q.ac || 'off'}" value="${E(v)}"${er ? ` aria-invalid="true" aria-describedby="${id}-e"` : ''}>${e}</label>`;
  const on = x => q.y === 'm' ? (v || []).includes(x) : v === x;
  return `<fieldset id="${id}"><legend>${E(q.label)}${hint}</legend><div class="o${q.v ? ' v' : ''}">${q.o.map(([x, t, h]) => `<button type="button" data-${q.y}="${q.k}" data-v="${E(x)}" aria-pressed="${on(x)}">${E(t)}${h ? `<span class="h">${E(h)}</span>` : ''}</button>`).join('')}${q.none ? `<button type="button" data-none="${q.k}" aria-pressed="${!!d[q.k + 'None']}">${E(q.none)}</button>` : ''}</div>${e}</fieldset>`;
}
function draw(top) {
  const L = live(); step = Math.min(step, L.length - 1); const s = L[step], n = L.length - 1;
  $('st').textContent = s.done ? 'סיימת' : `שלב ${step + 1} מתוך ${n}`; $('bi').style.width = (s.done ? 100 : (step + 1) / n * 100) + '%';
  let h = `<h1 tabindex="-1" id="h">${E(s.t)}</h1>${s.s ? `<p class="m">${E(s.s)}</p>` : ''}`;
  h += s.q().map(field).join('');
  const r = F.derive(d);
  if (s.docs) h += r.docs.map((x, i) => `<div class="card"><p><b>${E(x)}</b></p>${shots[x] ? `<p class="m" style="margin:4px 0 0">צורף: ${E(shots[x].name)}</p>` : ''}<label class="f">${shots[x] ? 'החלפה' : 'צילום או בחירת קובץ'}<input type="file" id="f-${i}" data-f="${E(x)}" accept="image/*,application/pdf"></label></div>`).join('') + '<p class="m">את צילומי הזהות חובה לצרף עכשיו. אישור אחר שאין אצלך כרגע אפשר להביא ללידור אחר כך.</p>';
  if (s.view) h += (r.notes.length ? `<div class="card"><b>כדאי לדעת</b><ul>${r.notes.map(x => `<li>${E(x)}</li>`).join('')}</ul></div>` : '') + `<button class="b" id="big">הגדלה</button><div class="pg" id="g1" tabindex="0" aria-label="עמוד 1 של הטופס"><canvas id="c1"></canvas></div><div class="pg" id="g2" tabindex="0" aria-label="עמוד 2 של הטופס"><canvas id="c2"></canvas></div>`;
  if (s.sign) h += `<div class="card"><p>אני מצהיר/ה כי הפרטים שמסרתי בטופס זה הינם מלאים ונכונים. ידוע לי שהשמטה או מסירת פרטים לא נכונים הינה עבירה על פקודת מס הכנסה. אני מתחייב/ת להודיע למעסיק על כל שינוי שיחול בפרטיי האישיים ובפרטים דלעיל תוך שבוע ימים מתאריך השינוי.</p></div><p class="m">חותמים כאן עם האצבע:</p><canvas id="sg" role="img" aria-label="אזור חתימה"></canvas><button class="x" id="clr">ניקוי וחתימה מחדש</button>`;
  h += `<p class="e" id="er" role="alert">${Object.keys(errs).length ? 'חסר משהו או שיש טעות. לתקן את מה שמסומן באדום.' : ''}</p>`;
  if (!s.done) h += `<button class="p" id="nx">${s.sign ? 'לחתום ולשלוח ללידור' : s.view ? (FG ? 'הכול נכון, לחתימה' : 'הכול נכון, לשלוח ללידור') : 'המשך'}</button>`;
  h += s.done ? '<a class="home" href="../">לדף הבית</a>' : step ? '<button class="b" id="bk">חזרה</button>' : '<a class="home" href="../">חזרה לדף הבית</a>';
  app.innerHTML = h; if (s.view) pages(); if (s.sign) pad();
  if (top) { scrollTo(0, 0); $('h').focus({ preventScroll: true }); }
}
function check() {
  errs = {}; for (const q of live()[step].q()) {
    if (q.y === 'h' || (q.if !== undefined && !q.if)) continue; const v = get(q.k);
    if (q.y === 't') { const x = String(v ?? '').trim(); if (!x) { if (!q.opt) errs[q.k] = 'חסר'; } else { const m = q.chk && q.chk(x); if (m) errs[q.k] = m; else set(q.k, x); } }
    else if (q.y === 'c') { if (!q.o.some(o => o[0] === v)) errs[q.k] = 'לבחור תשובה'; }
    else if (!(v || []).length && !(q.none && d[q.k + 'None'])) errs[q.k] = 'לבחור לפחות אחד';
  }
  return !Object.keys(errs).length;
}
/* הדפים הרשמיים כתמונה, ומעליהם אותם סימונים בדיוק שנכנסים ל-PDF */
const imgs = [1, 2].map(n => { const i = new Image(); i.src = `p${n}.png`; return i; });
function pages() {
  const list = F.marks(d);
  imgs.forEach(async (im, i) => {
    try { await im.decode(); } catch (e) { $('er').textContent = 'הטופס לא נטען. לרענן את הדף.'; return; }
    const c = $('c' + (i + 1)); if (!c) return; c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'), k = c.width / 595.275; g.drawImage(im, 0, 0); g.scale(k, k);
    g.strokeStyle = g.fillStyle = '#0d1f73'; g.lineCap = 'round';
    for (const m of list.filter(m => m.p === i + 1)) {
      if (m.k === 'chk') { g.lineWidth = 1.5; g.beginPath(); g.moveTo(m.x - 3.2, m.y - .2); g.lineTo(m.x - .8, m.y + 2.8); g.lineTo(m.x + 4, m.y - 4.4); g.stroke(); continue; }
      let z = m.size; g.direction = /[א-ת]/.test(m.s) ? 'rtl' : 'ltr'; const f = () => g.font = z + 'px Rubik,Arial,sans-serif'; f(); while (z > 5.5 && g.measureText(m.s).width > m.x1 - m.x0) { z -= .25; f(); }
      g.textAlign = { l: 'left', r: 'right', c: 'center' }[m.a]; g.fillText(m.s, m.a === 'l' ? m.x0 : m.a === 'r' ? m.x1 : (m.x0 + m.x1) / 2, m.y);
    }
  });
}
/* תמונה מוקטנת ל-JPEG לפני השליחה, PDF נשלח כמו שהוא */
const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
async function pack(f, name) {
  if (f.type === 'application/pdf') { if (f.size > 8e6) throw { code: 'big' }; return { name, type: f.type, data: await b64(f) }; }
  const u = URL.createObjectURL(f), im = new Image(); im.src = u;
  try { await im.decode(); } catch (e) { throw { bad: name }; } finally { URL.revokeObjectURL(u); }
  const k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
  return { name, type: 'image/jpeg', data: await b64(await new Promise(r => c.toBlob(r, 'image/jpeg', .85))) };
}
function pad() {
  const c = $('sg'), q = devicePixelRatio || 1; c.width = c.clientWidth * q; c.height = c.clientHeight * q; const g = c.getContext('2d'); g.scale(q, q); g.lineWidth = 3; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#0d1f73';
  const all = () => { g.clearRect(0, 0, c.width, c.height); strokes.forEach(s => { g.beginPath(); s.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); }); }; all();
  const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let on = false;
  c.onpointerdown = e => { on = true; c.setPointerCapture(e.pointerId); strokes.push([at(e)]); }; c.onpointermove = e => { if (on) { strokes[strokes.length - 1].push(at(e)); all(); } }; c.onpointerup = c.onpointercancel = () => on = false;
  $('clr').onclick = () => { strokes = []; all(); };
}
/* החתימה כתמונה שקופה, חתוכה לגודל שלה */
function signPng() {
  const p = strokes.flat(), x = p.map(a => a[0]), y = p.map(a => a[1]), x0 = Math.min(...x) - 4, y0 = Math.min(...y) - 4, c = document.createElement('canvas'); c.width = (Math.max(...x) - x0 + 4) * 3; c.height = (Math.max(...y) - y0 + 4) * 3;
  const g = c.getContext('2d'); g.scale(3, 3); g.lineWidth = 3; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#0d1f73'; strokes.forEach(s => { g.beginPath(); s.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a - x0, b - y0)); g.stroke(); }); return c.toDataURL('image/png');
}
const lib = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
const bin = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.arrayBuffer(); };
async function send() {
  if (sending) return; sending = true; const b = $('nx'), say = t => b.textContent = t; b.disabled = $('bk').disabled = true; $('er').textContent = '';
  try {
    say('מכין את הטופס…'); if (!window.PDFLib) await lib('lib/pdf-lib.min.js'); if (!window.fontkit) await lib('lib/fontkit.umd.min.js');
    const [tpl, font] = await Promise.all([bin('f101.pdf'), bin('font.ttf')]), r = F.derive(d), nm = d.first + ' ' + d.last;
    const extra = []; for (const x of r.docs) if (shots[x]) extra.push(await pack(shots[x], x));
    const pdf = await F101PDF.make({ L: PDFLib, K: fontkit, tpl, font, marks: F.marks(FG ? { ...d, signDate: TODAY } : d), sign: FG ? signPng() : null, spot: F.SIGN, extra });
    const files = [{ name: 'טופס 101 ' + F.YEAR + ' - ' + nm, type: 'application/pdf', data: await b64(new Blob([pdf])) }];
    const miss = r.docs.filter(x => !shots[x]);
    say('שולח, לא לסגור את הדף…'); await NET.call(me, { a: 'send', files, miss: miss.length, notes: [...miss.map(x => 'חסר: ' + x), ...r.notes] });
    mark(me.uid); d = fresh(); shots = {}; strokes = []; step = STEPS.length; draw(1);
  } catch (e) { console.error(e); $('er').textContent = e.bad ? `לא הצלחנו לקרוא את הקובץ "${e.bad}". לחזור ולצלם מחדש.` : NET.why(e); b.disabled = $('bk').disabled = false; say('לנסות שוב'); }
  sending = false;
}
app.addEventListener('input', e => { const k = e.target.dataset.t; if (k) set(k, e.target.value); });
app.addEventListener('change', e => { const f = e.target.dataset.f; if (f && e.target.files[0]) { shots[f] = e.target.files[0]; delete errs[f]; draw(); } });
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset, keep = b.id;
  const again = () => { const y = scrollY; draw(); scrollTo(0, y); };
  if (s.c) { set(s.c, s.v); delete errs[s.c]; if (s.c === 'kidsQ' && s.v === 'yes' && !d.kids.length) d.kids.push({}); if (s.c === 'coord' && s.v === 'ask' && !d.emps.length) d.emps.push({}); if (s.c === 'oth' && s.v === 'none' && d.job === 'extra') delete d.job; again(); app.querySelector(`[data-c="${s.c}"][data-v="${CSS.escape(s.v)}"]`)?.focus({ preventScroll: true }); }
  else if (s.m) { const a = get(s.m) || []; set(s.m, a.includes(s.v) ? a.filter(x => x !== s.v) : [...a, s.v]); d[s.m + 'None'] = false; delete errs[s.m]; again(); app.querySelector(`[data-m="${s.m}"][data-v="${CSS.escape(s.v)}"]`)?.focus({ preventScroll: true }); }
  else if (s.none) { d[s.none] = []; d[s.none + 'None'] = true; delete errs[s.none]; again(); }
  else if (s.add) { d[s.add].push({}); again(); }
  else if (s.del) { d[s.del].splice(+s.i, 1); errs = {}; if (s.del === 'kids' && !d.kids.length) d.kidsQ = 'no'; again(); }
  else if (keep === 'big') { const on = $('g1').classList.toggle('big'); $('g2').classList.toggle('big', on); b.textContent = on ? 'הקטנה' : 'הגדלה'; }
  else if (keep === 'nx') {
    const cur = live()[step]; if (cur.sign && strokes.flat().length < 8) { $('er').textContent = 'קודם חותמים במסגרת.'; return; } if (cur.sign || (cur.view && !FG)) return send();
    if (cur.docs) { const must = F.derive(d).docs.slice(0, 2).filter(x => !shots[x]); if (must.length) { $('er').textContent = 'חסר: ' + must.join(', '); return; } }
    if (check()) { step++; draw(1); } else { draw(); app.querySelector('.bad input,fieldset:has(.e) button')?.focus(); }
  }
  else if (keep === 'bk') { errs = {}; step--; draw(1); }
});
/* רק הסימן שהטופס נשלח, כדי שהכפתור ייעלם מדף הבית */
const mark = u => { try { localStorage.setItem('f101-' + Y, u); } catch (e) {} };
const stop = (t, p, more) => { $('st').textContent = ''; app.innerHTML = `<h1 id="h">${E(t)}</h1><p class="m">${E(p)}</p>${more || ''}<a class="home" href="../">לדף הבית</a>`; };
(async () => {
  $('ty').textContent = 'טופס 101 לשנת ' + Y;
  if (now.getFullYear() > Y) return stop('הטופס לשנה החדשה עוד לא נפתח', 'לידור יודיע כשאפשר למלא.');
  if (!F101CFG.url) return stop('הטופס עוד לא נפתח', 'לידור יודיע כשאפשר למלא.');
  stop('רגע…', 'בודק את החשבון שלך.');
  try {
    me = await NET.user(); if (!me || me.isAnonymous) return stop('קודם נכנסים', 'צריך להיכנס בדף הבית מהטלפון שלך, ואז לפתוח את הטופס.');
    const r = await NET.call(me, { a: 'me' }); F.BIZ.file = r.file;
    if (r.sent && r.sent.s !== 'miss') { mark(me.uid); return stop('כבר שלחת טופס', 'נשלח ב-' + new Date(r.sent.t || Date.now()).toLocaleDateString('he-IL') + '. אם משהו השתנה או שהייתה טעות, לפנות ללידור והוא יפתח לך את הטופס שוב.'); }
    draw();
  } catch (e) { console.error(e); stop('לא הצלחנו לפתוח את הטופס', NET.why(e)); }
})();
addEventListener('beforeunload', e => { if (step && step < live().length - 1) e.preventDefault(); });
}
