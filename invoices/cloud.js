/* Runs the invoice app on the bakery's own services:
   data   - Firestore, under invoices/by/ (access is decided by firestore.rules, not here)
   photos - Google Drive of the bakery, through its Apps Script
   reading - Gemini, through the same Apps Script. The Gemini key is kept only there. */
import{initializeApp}from'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import{getAuth}from'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import{initializeFirestore,doc,collection,getDoc,setDoc,updateDoc,deleteDoc,onSnapshot}from'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
const CFG={apiKey:'AIzaSyCFQrZsKCY3KVvvkb3I4NaeejiySP4cakI',authDomain:'haderech-by1994.firebaseapp.com',projectId:'haderech-by1994',appId:'1:388918325963:web:bb1c8e4c681add545ea14e'};
const ROOT='invoices/by/',$=i=>document.getElementById(i),home=()=>location.replace('../');
const say=(t,p)=>{$('app').innerHTML='<p class="note bad"></p>';$('app').firstChild.textContent=t+' '+p};
const tm=(p,ms=15000)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n({code:'timeout'}),ms))]);
/* managers use the quotes account (default app), workers their own session. Same as the home page. */
const mA=initializeApp(CFG),dA=initializeApp(CFG,'orders'),mU=getAuth(mA),dU=getAuth(dA);
/* one instance per session, made once: Firebase refuses to set options after the first use */
const open={},base=a=>open[a.name]||=initializeFirestore(a,{ignoreUndefinedProperties:true});
let app,user,admin=false,name='',url='';
const b64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(b)});
/* text/plain keeps it a simple request, which is what Apps Script can answer. The token proves who is asking. */
const call=async(o,ms=60000,to=url)=>{if(!to)throw{code:'no_server'};const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);let j;
 try{const r=await fetch(to,{method:'POST',body:JSON.stringify({...o,t:await user.getIdToken()}),signal:c.signal,redirect:'follow'});j=JSON.parse(await r.text())}catch(e){console.error(e);throw{code:c.signal.aborted?'timeout':'server'}}finally{clearTimeout(t)}
 if(j.e)throw{code:j.e};return j};
const okUrl=u=>/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);
const urls={},photo=id=>urls[id]||=call({a:'get',id}).then(j=>URL.createObjectURL(new Blob([Uint8Array.from(atob(j.d),c=>c.charCodeAt(0))],{type:'image/jpeg'}))).catch(e=>{delete urls[id];throw e});
const start=async()=>{
 const fs=base(app),D=p=>doc(fs,ROOT+p),C=p=>collection(fs,ROOT+p);
 const ref=r=>({id:r.id,set:v=>tm(setDoc(r,v)),update:v=>tm(updateDoc(r,v)),delete:()=>tm(deleteDoc(r)),acquire:async()=>({acquired:true})});
 const db={doc:p=>ref(D(p)),collection:p=>({doc:()=>ref(doc(C(p))),onSnapshot:(a,b)=>onSnapshot(C(p),a,b)})};
 const parts={db,user:{isOwner:async()=>admin},assets:{upload:async b=>({id:(await call({a:'up',d:await b64(b)})).id})},
  sample:{limits:async()=>({images:{maxCount:12}}),json:async(p,o)=>(await call({a:'read',p,hard:o.modelTier=='complex',im:await Promise.all(o.images.map(b64))},150000)).j},
  downloads:{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}}};
 window.claude={use:async n=>parts[n]||null};
 window.Cloud={name,photo,get url(){return url},
  connect:async u=>{u=u.trim();if(!okUrl(u))throw{code:'bad_url'};const j=await call({a:'ping'},40000,u);await tm(setDoc(D('settings/main'),{url:u}));url=u;return j.key},
  /* one-time move from the old app: photos go to Drive, documents to Firestore. What is already here is skipped, so it can be run again. */
  bring:async(f,step)=>{const j=JSON.parse(await f.text());if(j.kind!='bakery-invoices')throw{code:'bad_file'};let n=0;const L=j.docs;
   for(const[p,v]of L){step(++n,L.length);if((await tm(getDoc(D(p)))).exists())continue;const w={...v};if(w.pages){w.pages=[];for(const id of v.pages){if(!j.photos[id])continue;w.pages.push((await call({a:'up',d:j.photos[id]})).id)}}await tm(setDoc(D(p),w))}return n}};
 onSnapshot(D('settings/main'),s=>{url=(s.data()||{}).url||'';window.dispatchEvent(new Event('cloud'))},e=>console.error(e));
 /* photos are private, so they are fetched with the token and not by a plain address */
 new MutationObserver(()=>document.querySelectorAll('img[data-b]:not([data-on])').forEach(i=>{i.dataset.on=1;photo(i.dataset.b).then(u=>{i.src=u;i.dataset.src=u},()=>{i.alt='הצילום לא נטען'})})).observe($('app'),{childList:true,subtree:true});
 for(const s of['logic.js','reports.js','reader.js','app.js'])await new Promise((ok,no)=>{const e=document.createElement('script');e.src=s;e.onload=ok;e.onerror=no;document.body.append(e)});
};
try{
 await Promise.all([mU.authStateReady(),dU.authStateReady()]);
 if(mU.currentUser&&mU.currentUser.email){app=mA;user=mU.currentUser;const m=(await tm(getDoc(doc(base(mA),'members/'+user.uid)))).data();if(!m||m.active!==true||m.role!=='admin')home();else{admin=true;name=m.name||'';await start()}}
 else if(dU.currentUser){app=dA;user=dU.currentUser;const d=(await tm(getDoc(doc(base(dA),'bakery/by/devices/'+user.uid)))).data();if(!d||!d.at||!d.at.bill||d.at.b)home();else{name=d.name;await start()}}
 else home();
}catch(e){console.error(e);say('לא הצלחנו להתחבר.','לבדוק חיבור לאינטרנט ולרענן את הדף.')}
