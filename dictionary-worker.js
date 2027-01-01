"use strict";
const COUNTS={pl:43,de:49}, names=['pl','de',...['pl','de'].flatMap(l=>Array.from({length:128},(_,i)=>l+'m'+i)),...['pl','de'].flatMap(l=>Array.from({length:COUNTS[l]},(_,i)=>l+'a'+i))], expected=new Set(names);
const dbReady=new Promise((ok,fail)=>{const r=indexedDB.open('fiszki-pwn-local',1);r.onupgradeneeded=()=>{r.result.createObjectStore('packs');r.result.createObjectStore('meta')};r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)});
async function tx(store,mode,fn){const db=await dbReady;return new Promise((ok,fail)=>{const t=db.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r?.result);t.onabort=t.onerror=()=>fail(t.error||Error('Błąd zapisu lokalnego'))})}
const active=()=>tx('meta','readonly',s=>s.get('active'));
const pack=async(g,n)=>{const v=await tx('packs','readonly',s=>s.get([g,n]));if(v===undefined)throw Error('Brak pakietu '+n+' – ponownie zaimportuj słownik');return v};
async function removeGeneration(g){const db=await dbReady;await new Promise((ok,fail)=>{const t=db.transaction('packs','readwrite'),s=t.objectStore('packs');s.delete(IDBKeyRange.bound([g,''],[g,'\uffff']));t.oncomplete=ok;t.onerror=t.onabort=()=>fail(t.error)})}
const post=(type,v={})=>postMessage({type,...v});let token=0,busy=false;
// Read central directory, accept only the expected local data packages, not HTML or executables.
function entries(buf){const v=new DataView(buf),u16=o=>v.getUint16(o,true),u32=o=>v.getUint32(o,true),b=new Uint8Array(buf);let e=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){e=i;break}if(e<0||u16(e+4)||u16(e+6)||u16(e+8)!==u16(e+10))throw Error('Nieobsługiwane archiwum ZIP');let off=u32(e+16),end=off+u32(e+12),found=new Map(),total=0;if(end>e)throw Error('Uszkodzony katalog ZIP');for(let i=0;i<u16(e+10);i++){if(off+46>end||u32(off)!==0x02014b50)throw Error('Uszkodzony katalog ZIP');const flags=u16(off+8),method=u16(off+10),crc=u32(off+16),compressed=u32(off+20),size=u32(off+24),nl=u16(off+28),xl=u16(off+30),cl=u16(off+32),loc=u32(off+42);if(off+46+nl+xl+cl>end)throw Error('Uszkodzony wpis ZIP');const path=new TextDecoder().decode(b.subarray(off+46,off+46+nl)),m=path.match(/^(?:Panel\/)?dane\/((?:de|pl)(?:[am]\d+)?)\.js$/);off+=46+nl+xl+cl;if(!m||!expected.has(m[1]))continue;if(found.has(m[1])||flags&1||![0,8].includes(method)||size>4*1024*1024||loc+30>b.length||u32(loc)!==0x04034b50)throw Error('Nieprawidłowy pakiet '+m[1]);const from=loc+30+u16(loc+26)+u16(loc+28);if(from+compressed>b.length)throw Error('Uszkodzone dane ZIP');total+=size;if(total>100*1024*1024)throw Error('Zbyt duży słownik');found.set(m[1],{from,compressed,size,crc,method});}if(found.size!==expected.size)throw Error('Brakuje '+(expected.size-found.size)+' pakietów danych PWN');return found;}
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0});
function crc32(b){let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
async function unpack(buf,n,x){let raw=new Uint8Array(buf,x.from,x.compressed);if(x.method===8){let stream;try{stream=new DecompressionStream('deflate-raw')}catch(e){throw Error('Przeglądarka nie obsługuje rozpakowywania ZIP. Zaktualizuj system/przeglądarkę.')}const reader=new Blob([raw]).stream().pipeThrough(stream).getReader();let parts=[],len=0;try{for(;;){const {done,value}=await reader.read();if(done)break;len+=value.length;if(len>x.size)throw Error('Niezgodny rozmiar pakietu');parts.push(value)}}finally{await reader.cancel().catch(()=>{})}raw=new Uint8Array(len);let pos=0;for(const a of parts){raw.set(a,pos);pos+=a.length}}if(raw.length!==x.size||crc32(raw)!==x.crc)throw Error('Uszkodzony pakiet '+n);const text=new TextDecoder('utf-8',{fatal:true}).decode(raw),m=text.match(/^\s*PWN\("([^"\n]+)",([\s\S]+)\)\s*;?\s*$/);if(!m||m[1]!==n)throw Error('Niezgodny format pakietu '+n);const val=JSON.parse(m[2]);if(/^[pd][le]$/.test(n)){if(!Array.isArray(val)||!val.every(x=>typeof x==='string'))throw Error('Nieprawidłowy indeks')}else if(n.includes('a')){if(!Array.isArray(val)||val.length>1000||!val.every(x=>Array.isArray(x)&&x.length===2&&x.every(y=>typeof y==='string')))throw Error('Nieprawidłowe artykuły')}else if(!val||typeof val!=='object'||Array.isArray(val)||!Object.values(val).every(x=>typeof x==='string'))throw Error('Nieprawidłowe odmiany');return val}
async function sendState(imported=false){const a=await active();post('state',{ready:!!a,count:a?.count||0,imported})}
async function importFile(file){if(busy)return;busy=true;token++;let gen=null,committed=false;try{if(file.size>64*1024*1024)throw Error('Archiwum przekracza 64 MB');const buf=await file.arrayBuffer(),es=entries(buf),prev=await active();gen=crypto.randomUUID();let done=0,count=0,headCounts={},articleCounts={pl:0,de:0};for(const n of names){const val=await unpack(buf,n,es.get(n));if(n==='pl'||n==='de'){headCounts[n]=val.length;count+=val.length}else if(n[2]==='a')articleCounts[n.slice(0,2)]+=val.length;await tx('packs','readwrite',s=>s.put(val,[gen,n]));post('import-progress',{done:++done,total:names.length});}if(articleCounts.pl!==headCounts.pl||articleCounts.de!==headCounts.de)throw Error('Niezgodna liczba haseł i artykułów');await tx('meta','readwrite',s=>s.put({gen,count},'active'));committed=true;if(prev&&prev.gen!==gen)await removeGeneration(prev.gen).catch(()=>{});busy=false;await sendState(true)}catch(e){if(gen&&!committed)await removeGeneration(gen).catch(()=>{});post('import-error',{error:e.message})}finally{busy=false}}
function normalizePwnText(str) {
  return String(str || '')
    .replace(/[\u00A0\u2000-\u200B\uFEFF]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Buduje wyrażenie regularne dopasowujące dowolną formę z listy (granice wyrazów, również 1-literowych)
function buildFormsRegex(formsList) {
  if (!formsList || !formsList.length) return null;
  var escaped = formsList.map(escapeRegExp);
  return new RegExp('(^|[^A-Za-zÄÖÜäöüßĄĆĘŁŃÓŚŹŻąćęłńóśźż0-9-])(' + escaped.join('|') + ')(?=$|[^A-Za-zÄÖÜäöüßĄĆĘŁŃÓŚŹŻąćęłńóśźż0-9-])', 'gi');
}

// Buduje wyrażenie regularne dla spójnej frazy wielowyrazowej z odmianami i opcjonalnymi kwalifikatorami PWN (np. "świadectwo n pracy")
function buildPhraseRegex(wordFormGroups) {
  if (!wordFormGroups || !wordFormGroups.length) return null;
  var parts = wordFormGroups.map(function(grp) {
    var escaped = grp.map(escapeRegExp);
    return '(?:' + escaped.join('|') + ')';
  });
  var sep = '[\\s,;:()\\[\\]„”"«»\'–—-]+';
  var qual = '(?:(?:n|m|ż|f|pl|sg|lm|lp|pot|prawn|ekon|handl|med|tech|hist|rel|wojsk|sport|muz|chem|fiz|biol|mat|inform|bud|roln|leśn|morsk|lotn|kolej|górn|hutn|włók|kulin|druk|fot|film|teatr|lit|jęz|filoz|psych|socjol|polit|admin|dypl|kośc|bibl|mit|anat|bot|zool|geogr|geol|astron|meteor|elektr|mot|archit|szt|ub|przen|żart|iron|pogard|wulg|przestarz|daw|reg|szwajc|austr|niem|pol|b\\.?\\s*lm|tylko\\s+lp|tylko\\s+lm)\\.?[\\s,;:()\\[\\]„”"«»\'–—-]+){0,2}';
  var pattern = parts.join(sep + qual);
  return new RegExp('(^|[^A-Za-zÄÖÜäöüßĄĆĘŁŃÓŚŹŻąćęłńóśźż0-9-])(' + pattern + ')(?=$|[^A-Za-zÄÖÜäöüßĄĆĘŁŃÓŚŹŻąćęłńóśźż0-9-])', 'gi');
}


function hashWord(w){let h=0;for(let i=0;i<w.length;i++)h=(h*31+w.charCodeAt(i))%128;return h}
const clean=s=>normalizePwnText(s).toLowerCase().replace(/^[„“«»"‘’(]+|[.,?!:;"”’«»)]+$/g,'').trim();
function check(t){if(t!==token)throw Error('przerwano')}
async function search(m,t){const a=await active();if(!a)throw Error('Zaimportuj słownik');const g=a.gen, ls=['pl','de'].includes(m.lang)?[m.lang]:['pl','de'], raw=m.raw.slice(0,160), w=clean(raw);if(!w) return post('results',{id:m.id,rows:[],total:0});let rows=[], suggestions=[];
 if(m.mode!=='fulltext') {for(const l of ls){check(t);const keys=await pack(g,l),candidates=[w];if(l==='de'){const stripped=w.replace(/^(der|die|das|ein|eine|den|dem|des)\s+/,'');if(stripped!==w)candidates.push(stripped)}const forms=new Set(candidates);for(const q of candidates){const map=await pack(g,l+'m'+hashWord(q));if(typeof map[q]==='string')for(const v of map[q].split('|'))forms.add(v)}let last=-1, data=null;for(let i=0;i<keys.length;i++){const k=keys[i].toLowerCase();if(forms.has(k)){const n=Math.floor(i/1000);if(n!==last){check(t);data=await pack(g,l+'a'+n);last=n}rows.push([l,data[i%1000],candidates.includes(k)?0:1,keys[i]])}else if(suggestions.length<10&&k.startsWith(w.slice(0,Math.min(4,w.length))))suggestions.push(keys[i])}if(w.includes(' '))suggestions.unshift(...w.split(/\s+/))}rows.sort((a,b)=>a[2]-b[2]);check(t);return post('results',{id:m.id,rows:rows.slice(0,60),total:rows.length,suggestions:[...new Set(suggestions)].slice(0,10)})}
 const words=w.split(/\s+/).map(clean).filter(Boolean);if(words.length>12||w.length<2)throw Error('Wpisz frazę od 2 znaków, maksymalnie 12 słów');const groups=words.map(x=>new Set([x]));
 for(const l of ls){const bases=[];for(const word of words){check(t);const map=await pack(g,l+'m'+hashWord(word));bases.push(new Set([word,...(typeof map[word]==='string'?map[word].split('|'):[])]))}for(let i=0;i<128;i++){check(t);const map=await pack(g,l+'m'+i);for(const [form,lemmas] of Object.entries(map)){const values=lemmas.split('|');for(let k=0;k<bases.length;k++){if(words[k].length>1&&values.some(v=>bases[k].has(v)))groups[k].add(form)}}if(i%16===0)post('progress',{id:m.id,text:'Rozpoznaję odmiany: '+l.toUpperCase()+' · '+(i+1)+'/128'})}for(let i=0;i<bases.length;i++)for(const b of bases[i])groups[i].add(b)}
 const groupArrays=groups.map(s=>[...s].sort((a,b)=>b.length-a.length));const forms=[...new Set(groupArrays.flat())].sort((a,b)=>b.length-a.length);if(forms.length>10000)throw Error('Za dużo form; zawęź frazę');const rx=groupArrays.length>1?buildPhraseRegex(groupArrays):buildFormsRegex(forms);let total=0,done=0,limit=60;const max=ls.reduce((a,l)=>a+COUNTS[l],0);const ranked=[];
 for(const l of ls)for(let i=0;i<COUNTS[l];i++){check(t);const data=await pack(g,l+'a'+i);for(const row of data){const h=normalizePwnText(row[0]),b=normalizePwnText(row[1]);rx.lastIndex=0;if(!rx.test(h+'\n'+b))continue;total++;const hl=h.toLowerCase(),base=hl.replace(/\s+(i{1,3}|iv|v|\d+)$/,'');rx.lastIndex=0;const score=hl===w||base===w?10000:forms.includes(base)?9000:hl.startsWith(w+' ')?7500:rx.test(h)?5200:100;const item={score,row:[l,row,score>=9000?0:'fulltext',h]};if(ranked.length<limit||score>ranked[ranked.length-1].score){ranked.push(item);ranked.sort((a,b)=>b.score-a.score);if(ranked.length>limit)ranked.pop()}}post('progress',{id:m.id,text:'Przeszukuję artykuły: '+(++done)+' / '+max+' · trafienia: '+total});}
 check(t);post('results',{id:m.id,rows:ranked.map(x=>x.row),total,forms,groups:groupArrays});}
onmessage=e=>{const m=e.data;if(m.type==='state')sendState().catch(e=>post('import-error',{error:e.message}));if(m.type==='import')importFile(m.file);if(m.type==='cancel')token++;if(m.type==='search'&&!busy){const t=++token;search(m,t).catch(e=>{if(t===token)post('error',{id:m.id,error:e.message})})}};
