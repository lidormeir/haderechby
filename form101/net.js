/* כניסה עם אותו חשבון של דף הבית, ושליחה לסקריפט של לידור. שום פרט מהטופס לא נשמר באתר או ב-Firebase. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFirestore, collection, getDocs } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
const CFG = { apiKey: 'AIzaSyCFQrZsKCY3KVvvkb3I4NaeejiySP4cakI', authDomain: 'haderech-by1994.firebaseapp.com', projectId: 'haderech-by1994', appId: '1:388918325963:web:bb1c8e4c681add545ea14e' };
const mA = initializeApp(CFG), dA = initializeApp(CFG, 'orders');
export async function user(boss) { const a = getAuth(boss ? mA : dA); await a.authStateReady(); return a.currentUser; }
export async function call(u, body, ms = 90000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(window.F101CFG.url, { method: 'POST', body: JSON.stringify({ ...body, y: window.F101CFG.year, token: await u.getIdToken() }), signal: c.signal });
    const j = await r.json(); if (!j.ok) throw Object.assign(new Error(j.code), { code: j.code }); return j;
  } finally { clearTimeout(t); }
}
export const why = e => ({ sent: 'כבר שלחת טופס. לתיקון לפנות ללידור.', denied: 'אין לחשבון הזה גישה לטופס. לפנות ללידור.', auth: 'צריך להיכנס מחדש דרך דף הבית.', big: 'התמונות גדולות מדי. לצלם מחדש או לבחור קבצים קטנים יותר.' }[e && e.code] || 'השליחה לא הצליחה. לבדוק את האינטרנט ולנסות שוב.');
/* עובדים שאושרו ולא נחסמו, אותם תנאים כמו בדף הבית */
export async function workers() {
  const s = await getDocs(collection(getFirestore(mA), 'bakery/by/devices'));
  return s.docs.map(x => ({ id: x.id, ...x.data() })).filter(x => x.at && x.at.k === 'phone' && !x.at.b && (x.ok || x.at.a)).sort((a, b) => String(a.name).localeCompare(String(b.name), 'he'));
}
