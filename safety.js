/* Lokalne migawki postępów, bez danych logowania. */
(function(root){'use strict';
const prefixes=['fiszki-pwa:','fiszki-cloud-v6:journal:','fiszki-cloud-v65:journal:'],conflict='fiszki-cloud-v65:conflicts';
const allowed=k=>k===conflict||prefixes.some(p=>k.startsWith(p));
const rawGet=Storage.prototype.getItem;
function snapshot(){const o={};for(const k of Object.keys(localStorage))if(allowed(k)){const v=rawGet.call(localStorage,k);if(typeof v==='string')o[k]=v}return o}
const dbReady=new Promise((resolve,reject)=>{const r=indexedDB.open('fiszki-pwa-safety65',1);r.onupgradeneeded=()=>r.result.createObjectStore('snapshots',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});dbReady.catch(()=>{});
async function tx(mode,fn){const db=await dbReady;return new Promise((resolve,reject)=>{const t=db.transaction('snapshots',mode),r=fn(t.objectStore('snapshots'));t.oncomplete=()=>resolve(r?.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
const list=()=>tx('readonly',s=>s.getAll());
async function save(reason='daily'){const day=new Date().toISOString().slice(0,10),id=reason==='daily'?'day:'+day:'manual:'+Date.now(),existing=await tx('readonly',s=>s.get(id));if(existing)return;await tx('readwrite',s=>s.put({id,at:new Date().toISOString(),reason,storage:snapshot()}));const rows=(await list()).sort((a,b)=>b.at.localeCompare(a.at));for(const row of rows.slice(14))await tx('readwrite',s=>s.delete(row.id));}
function parse(v){try{return JSON.parse(v)}catch(_){return null}}
function mergeStorage(input,decks){let skipped=0;const allowedIds=new Set(decks.map(d=>d.id));const keyPattern=/^fiszki-pwa:([a-f0-9]{64}):([^:]+)$/;
 // Never replace live journals with a backup: copying a stale journal may replay old changes.
 for(const [k,v] of Object.entries(input||{})){if(typeof v!=='string')continue;const match=k.match(keyPattern);if(!match||!allowedIds.has(match[1]))continue;const d=decks.find(d=>d.id===match[1]);if(match[2]!=='pwa_session'&&match[2]!==d.progressKey)continue;const incoming=parse(v),current=parse(localStorage.getItem(k));if(!incoming||typeof incoming!=='object')continue;const journal=FiszkiCloud.capture(d);const journalKey='fiszki-cloud-v65:journal:'+d.id;
  if(match[2]==='pwa_session'){if(!current||Number(incoming.changedAt||0)>Number(current.changedAt||0)){localStorage.setItem(k,JSON.stringify(incoming));if(journal){journal.seen.session=incoming;journal.seedSession=FiszkiCloudTest.encodeSession(d,incoming);localStorage.setItem(journalKey,JSON.stringify(journal))}}else skipped++;continue;}
  const out={plde:{},depl:{}};for(const dir of ['plde','depl'])for(const [i,n] of Object.entries(incoming[dir]||{}))if(/^\d{1,8}$/.test(i)&&Number(i)<d.identity.cards.length&&(n===1||n===2))out[dir][i]=n;
  // Existing ratings, including reset tombstones known to the journal, have priority.
  const resetKeys=new Set(journal?.resets||[]);
  for(const dir of ['plde','depl']){const letter=dir==='plde'?'p:':'d:';for(const [i,n] of Object.entries(current?.[dir]||{}))if(/^\d{1,8}$/.test(i)&&(n===1||n===2)){if(out[dir][i]&&out[dir][i]!==n)skipped++;out[dir][i]=n}for(const [stable,e] of Object.entries(journal?.events||{}))if(stable.startsWith(letter)&&e.v===0){const i=d.identity.cards.indexOf(stable.slice(2));if(i>=0)delete out[dir][i]}for(const stable of resetKeys)if(stable.startsWith(letter)&&!journal?.events?.[stable]){const i=d.identity.cards.indexOf(stable.slice(2));if(i>=0)delete out[dir][i]}}
  localStorage.setItem(k,JSON.stringify(out));if(journal){const flat=FiszkiCloudTest.flatten(out),prior=FiszkiCloudTest.flatten(current||{});const additions=Object.fromEntries(Object.entries(flat).filter(([k])=>!(k in prior)));Object.assign(journal.seed,FiszkiCloudTest.encodeMarks(d,additions));journal.seen.marks=flat;localStorage.setItem(journalKey,JSON.stringify(journal));}
 }return skipped;}
function download(data,name){const blob=new Blob([JSON.stringify(data)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
root.FiszkiSafety={snapshot,save,list,mergeStorage,download};
})(window);
