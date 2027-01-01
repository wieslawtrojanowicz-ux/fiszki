/* Fiszki 6.4 — synchronizacja prywatnych ocen; bez wysyłania treści HTML. */
(function(root){'use strict';
const native={get:Storage.prototype.getItem,set:Storage.prototype.setItem,remove:Storage.prototype.removeItem};
const raw={get:k=>native.get.call(localStorage,k),set:(k,v)=>native.set.call(localStorage,k,v),del:k=>native.remove.call(localStorage,k)};
const P='fiszki-pwa:',C='fiszki-cloud-v6:', directions=['plde','depl'];
const read=(k,fallback)=>{try{return JSON.parse(raw.get(k)||'null')??fallback}catch(_){return fallback}};
const write=(k,v)=>raw.set(k,JSON.stringify(v));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const jsonObj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
let active=null, timer=0, busy=Promise.resolve(), refreshTask=null, pulse=0, statusHandler=null, opening=null, userTouched=false;
function report(s){if(statusHandler)statusHandler(s);const el=document.getElementById('pwa-sync-status');if(el)el.textContent=s;}
function cfg(){return read(C+'config',null)}
function credentials(){return read(C+'auth',null)}
function isConfigured(){return !!(cfg()&&credentials())}
function configCheck(url,key){const u=new URL(url.trim());if(u.protocol!=='https:'||!/^([a-z0-9-]+)\.supabase\.co$/.test(u.hostname)||u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Podaj adres projektu https://…supabase.co.');key=key.trim();if(!key.startsWith('sb_publishable_'))throw Error('Użyj klucza publicznego sb_publishable_…, nie klucza tajnego.');return {url:u.origin,key}}
async function request(config,path,body,token){const controller=new AbortController(),t=setTimeout(()=>controller.abort(),15000);try{const headers={'apikey':config.key,'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;const res=await fetch(config.url+path,{method:'POST',headers,body:JSON.stringify(body),signal:controller.signal,cache:'no-store',credentials:'omit'});let data;try{data=await res.json()}catch(_){data=null}if(!res.ok){const e=Error((data&&(data.message||data.msg||data.error_description||data.error))||('HTTP '+res.status));e.status=res.status;throw e}return data}finally{clearTimeout(t)}}
function authData(a,old){if(!a||!a.access_token||!a.refresh_token)throw Error('Brak sesji logowania.');const user=a.user||old?.user;if(!user?.id)throw Error('Brak identyfikatora konta.');return {access_token:a.access_token,refresh_token:a.refresh_token,expires_at:a.expires_at||Math.floor(Date.now()/1000)+(a.expires_in||3600),user:{id:user.id,email:user.email||old?.user?.email||''}}}
async function login(url,key,email,password){const config=configCheck(url,key);const bound=read(C+'binding',null);if(bound&&bound.url!==config.url)throw Error('Biblioteka jest już powiązana z innym projektem. Nie zmieniaj projektu bez utworzenia osobnej kopii.');const a=authData(await request(config,'/auth/v1/token?grant_type=password',{email:email.trim(),password}));if(bound&&bound.user!==a.user.id)throw Error('Zaloguj się na konto wcześniej powiązane z tą biblioteką.');write(C+'binding',{url:config.url,user:a.user.id});write(C+'config',config);write(C+'auth',a);return a.user}
async function token(force=false){const a=credentials(),config=cfg();if(!a||!config)throw Error('Zaloguj się do synchronizacji.');if(!force&&a.expires_at>Date.now()/1000+90)return a.access_token;if(!refreshTask)refreshTask=(async()=>{try{const next=authData(await request(config,'/auth/v1/token?grant_type=refresh_token',{refresh_token:a.refresh_token}),a);if(credentials()?.refresh_token!==a.refresh_token)throw Error('Sesja zmieniła się.');write(C+'auth',next);return next.access_token}catch(e){if((e.status===400||e.status===401)&&credentials()?.refresh_token===a.refresh_token)raw.del(C+'auth');throw e}finally{refreshTask=null}})();return refreshTask}
function logout(){raw.del(C+'auth');report('Synchronizacja wyłączona. Dane lokalne pozostają.');}
function flatten(state){const out={};for(const d of directions)for(const [k,v] of Object.entries(jsonObj(state?.[d])))if(/^\d{1,8}$/.test(k)&&(v===1||v===2))out[(d==='plde'?'p:':'d:')+k]=v;return out}
function unflatten(data){const out={plde:{},depl:{}};for(const [k,v] of Object.entries(jsonObj(data)))if(/^[pd]:\d{1,8}$/.test(k)&&(v===1||v===2))out[k[0]==='p'?'plde':'depl'][k.slice(2)]=v;return out}
// Verified pairs: same card numbers and source positions in both exports.
const aliases=Object.freeze({"49b8ba5dfe1b7fa87efeeb18350ac31d510e88ab1ecb737b578355ecac0c414c": "bc4b727c613f211ab67b96f712ea67021a4c99393aae953bf990a108b8e6b2ac", "6b5d2602c47516f50ada8eb157a7a155e52298238c180c95c7ac45d96172ee91": "6a5fe068f7a323c1c21e2b8c7ff51d10eda44e7652be9840e20e5c772c230338", "e88fd916c28c2ef0c5f0a2b770687bcc78ed72845d27986008aa2da20b7cd464": "f1890bdee717c1ae24b75ac92efb25b0264ed385056db754894e00ba4c597da1"});
function cloudId(id){return aliases[id]||id}
function validDeck(d){return d&&/^[a-f0-9]{64}$/.test(d.id)&&typeof d.progressKey==='string'&&d.progressKey.length>0&&d.progressKey.length<200}
function paths(d){const p=P+d.id+':';return {marks:p+d.progressKey,session:p+'pwa_session',journal:C+'journal:'+d.id}}
function snapshot(d){const p=paths(d);return {marks:flatten(read(p.marks,{})),session:read(p.session,null)}}
function legacyDefault(s){return !!(s&&s.changedAt==null&&s.dir==='plde'&&!s.scope&&!s.level&&!s.list&&s.pos===0&&(!s.page||s.page===0)&&Array.isArray(s.ids)&&s.ids.every((v,i)=>v===i))}
function capture(d){if(!validDeck(d)||!read(C+'binding',null))return null;const p=paths(d),now=snapshot(d);let j=read(p.journal,null);if(!j){j={seen:now,seed:now.marks,seedSession:now.session,patch:{},sessionDirty:false,session:null};}else{for(const k of new Set([...Object.keys(j.seen.marks),...Object.keys(now.marks)])){const v=now.marks[k]||0;if(v!==(j.seen.marks[k]||0))j.patch[k]=v}if(!equal(now.session,j.seen.session)&&now.session!==null){j.sessionDirty=true;j.session=now.session}j.seen=now}if(!j.resumeFix){if(j.sessionDirty&&legacyDefault(j.session)){j.seedSession=j.session;j.sessionDirty=false;j.session=null}j.resumeFix=true}write(p.journal,j);return j}
async function rpc(payload){const config=cfg();let t=await token();try{return await request(config,'/rest/v1/rpc/fiszki_merge_v6',payload,t)}catch(e){if(e.status!==401)throw e;t=await token(true);return request(config,'/rest/v1/rpc/fiszki_merge_v6',payload,t)}}
async function syncDeck(d){if(!validDeck(d)||!isConfigured())return false;const p=paths(d),sent=capture(d);if(!sent)return false;const bound=read(C+'binding',null),remoteId=cloudId(d.id);const switched=remoteId!==d.id && raw.get(C+'alias:'+d.id)!==remoteId;let result=await rpc({p_deck:remoteId,p_seed:switched?{...snapshot(d).marks,...sent.seed}:sent.seed,p_patch:sent.patch,p_session:null,p_seed_session:sent.seedSession});
// Pull first; only push a pending position if it is newer than the cloud position.
// This also prevents an old device's initial page from replacing the last saved card.
if(sent.sessionDirty&&sent.session&&(!result?.session||Number(sent.session.changedAt||0)>Number(result.session.changedAt||0)||(!sent.session.changedAt&&!result.session.changedAt&&!legacyDefault(sent.session)))){
  const latest=capture(d);if(latest.sessionDirty&&equal(latest.session,sent.session))result=await rpc({p_deck:remoteId,p_seed:{},p_patch:{},p_session:sent.session,p_seed_session:null});
}if(!result||!result.ratings||!equal(bound,read(C+'binding',null)))throw Error('Nieprawidłowa odpowiedź synchronizacji.');if(!isConfigured())return false;
// Zachowaj zmiany wykonane podczas żądania. Serwer atomowo scala pojedyncze oceny.
const j=capture(d);for(const [k,v] of Object.entries(sent.patch))if(j.patch[k]===v)delete j.patch[k];j.seed={};j.seedSession=null;if(sent.sessionDirty&&equal(j.session,sent.session)){j.sessionDirty=false;j.session=null}
const merged=unflatten({...result.ratings,...j.patch}),old=snapshot(d),nextSession=j.sessionDirty?j.session:(result.session??old.session);
if(!equal(old.marks,flatten(merged)))write(p.marks,merged);
// Nie przestawiaj ekranu podczas nauki. Pozycja z chmury jest przywracana przy kolejnym otwarciu.
const onDeck=active&&active.id===d.id;
const resumeNow=onDeck&&opening===d.id&&!userTouched&&!j.sessionDirty;
if((!onDeck||resumeNow)&&nextSession!==null&&!equal(old.session,nextSession))write(p.session,nextSession);
j.seen=snapshot(d);write(p.journal,j);if(switched)raw.set(C+'alias:'+d.id,remoteId);
if(onDeck&&!equal(old.marks,flatten(merged)))root.dispatchEvent(new CustomEvent('fiszki-cloud-marks',{detail:{id:d.id,state:merged}}));
if(resumeNow&&nextSession!==null){opening=null;root.dispatchEvent(new CustomEvent('fiszki-cloud-session',{detail:{id:d.id,session:nextSession}}))}
return true}
function queued(fn){const run=busy.then(fn,fn);busy=run.catch(()=>{});return run}
async function syncAll(decks){if(!isConfigured()){report('Synchronizacja nieaktywna – zaloguj się w bibliotece.');return false}if(navigator.onLine===false){report('Bez internetu – zmiany zapisane lokalnie.');return false}return queued(async()=>{try{report('Synchronizacja…');let n=0;for(const d of decks)if(await syncDeck(d))n++;const stamp=new Date();write(C+'lastSync',stamp.toISOString());report('Zsynchronizowano '+n+' zest. · '+stamp.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'}));return true}catch(e){report('Synchronizacja nieudana: '+e.message+' · dane lokalne zachowane.');return false}})}
function changed(){if(!active)return;userTouched=true;opening=null;try{capture(active)}catch(e){report('Nie udało się zapisać kolejki: '+e.message);return}clearTimeout(timer);if(isConfigured())timer=setTimeout(()=>syncAll([active]),2200)}
function attach(d){if(!validDeck(d))return;active=d;opening=d.id;userTouched=false;try{capture(d)}catch(e){report('Błąd zapisu lokalnego: '+e.message)}if(isConfigured())syncAll([d]);else report('Synchronizacja nieaktywna – zaloguj się w bibliotece.');clearInterval(pulse);pulse=setInterval(()=>{if(!document.hidden&&isConfigured())syncAll([d])},25000);const resume=()=>{opening=d.id;userTouched=false;if(isConfigured())syncAll([d])};root.addEventListener('online',resume);root.addEventListener('pagehide',()=>{try{capture(d)}catch(_){}});root.addEventListener('pageshow',e=>{if(e.persisted)resume()});root.addEventListener('focus',()=>{if(!document.hidden)resume()});document.addEventListener('visibilitychange',()=>{if(document.hidden){try{capture(d)}catch(_){}}else resume()})}
root.FiszkiCloud={login,logout,config:cfg,user:()=>credentials()?.user||null,isConfigured,syncAll,attach,changed,onStatus:f=>statusHandler=f,markKey:(html)=>{const a=html.match(/\bkey\s*=\s*['"]([^'"]+)['"]/);return a?a[1]:null},lastSync:()=>read(C+'lastSync',null)};
// Czyste funkcje do lokalnego testu (nie zawierają danych użytkownika).
root.FiszkiCloudTest={flatten,unflatten,cloudId};
})(window);
