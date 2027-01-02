/* Fiszki AI: provider keys only on the server. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const cloud=()=>{try{if(parent!==window&&parent.FiszkiCloud?.aiRequest)return parent.FiszkiCloud}catch(_){}return window.FiszkiCloud};
const prefsKey='fiszki-ai-prefs-622',histKey=()=>{const c=cloud();return 'fiszki-ai-history-622:'+String(c?.config()?.url||'')+':'+String(c?.user()?.id||'')};
function read(k,d){try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch(_){return d}}
function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(_){return false}}
function prefs(){return read(prefsKey,{provider:'openai',history:false})}
function history(){return cloud()?.user()?read(histKey(),[]):[]}
function settings(){const p=prefs();if($('aiDefault'))$('aiDefault').value=p.provider;if($('aiSaveHistory'))$('aiSaveHistory').checked=!!p.history;if($('aiProvider'))$('aiProvider').value=p.provider;}
function save(e){const previous=prefs(),defaultChanged=e?.target?.id==='aiDefault';const p={provider:defaultChanged?$('aiDefault').value:previous.provider,history:$('aiSaveHistory')?$('aiSaveHistory').checked:!!previous.history};write(prefsKey,p);if(defaultChanged&&$('aiProvider'))$('aiProvider').value=p.provider}
async function request(data){const c=cloud();if(!c?.aiRequest||!c.user())throw Error('Zaloguj się do synchronizacji w bibliotece.');if(!navigator.onLine)throw Error('Funkcja AI wymaga internetu. Słowniki lokalne nadal działają.');return c.aiRequest(data)}
async function check(){const status=$('aiSetupStatus');status.textContent='Sprawdzam połączenie…';try{const r=await request({action:'status'});status.textContent=['openai','gemini'].map(k=>(k==='openai'?'OpenAI':'Gemini')+': '+(r.available?.[k]?'skonfigurowany ('+r.models[k]+')':'brak konfiguracji')).join('\n')+' \nTo sprawdzenie nie wysyła zapytania do modeli.'}catch(e){status.textContent=e.message+' — zobacz instrukcję konfiguracji.'}}
function clear(){if(cloud()?.user()&&confirm('Usunąć lokalną historię odpowiedzi AI dla tego konta?')){try{localStorage.removeItem(histKey())}catch(_){}if($('aiResults'))$('aiResults').replaceChildren();if($('aiSetupStatus'))$('aiSetupStatus').textContent='Historia usunięta.'}}
for(const id of ['aiDefault','aiSaveHistory'])if($(id))$(id).onchange=save;
if($('aiCheck'))$('aiCheck').onclick=check;
if($('aiClear'))$('aiClear').onclick=clear;
settings();
if(!$('aiOpen'))return;
const hash=new URLSearchParams(location.hash.slice(1));const card=String(hash.get('aiContext')||'').slice(0,1800);
$('aiContext').disabled=!card;$('aiContextLabel').hidden=!card;
const panel=$('aiPanel'),out=$('aiResults'),status=$('aiStatus');let running=false;
function render(rows,label){out.replaceChildren();if(label){const p=document.createElement('p');p.textContent=label;out.append(p)}for(const r of rows){const a=document.createElement('article'),h=document.createElement('strong'),p=document.createElement('p');h.textContent=(r.provider==='openai'?'ChatGPT / OpenAI':'Gemini')+(r.model?' · '+r.model:'');p.textContent=r.error||r.text||'';a.append(h,p);if(r.incomplete){const note=document.createElement('small');note.textContent='Odpowiedź skrócona przez limit modelu.';a.append(note)}out.append(a)}}
function open(){panel.hidden=false;settings();status.textContent='Wybierz funkcję i dostawcę. Zapytanie zostanie wysłane dopiero po naciśnięciu „Zapytaj AI”.';panel.scrollIntoView({block:'nearest'})}
$('aiOpen').onclick=open;
$('aiHide').onclick=()=>{panel.hidden=true};
$('aiHistory').onclick=()=>{out.replaceChildren();const rows=history();if(!rows.length){status.textContent='Brak lokalnej historii. Włącz jej zapisywanie w ustawieniach AI.';return}status.textContent='Historia na tym urządzeniu';for(const item of rows){const b=document.createElement('button');b.type='button';b.textContent=item.q+' · '+item.task+' · '+new Date(item.at).toLocaleString('pl-PL');b.onclick=()=>render(item.results,'Zapisana odpowiedź: '+item.q);out.append(b)}};
$('aiAsk').onclick=async()=>{if(running)return;const q=$('q').value.trim(),provider=$('aiProvider').value,task=$('aiTask').value,lang=$('lang').value||'auto',context=$('aiContext').checked?card:'';if(!q){status.textContent='Wpisz hasło.';return}if(task==='verify'&&!context){status.textContent='Do weryfikacji zaznacz kontekst aktualnej fiszki.';return}if(!cloud()?.user()){status.textContent='Zaloguj się do synchronizacji w bibliotece.';return}const data={action:'ask',q,provider,task,lang,context};const key=JSON.stringify(data);const account=histKey();const cached=prefs().history&&history().find(x=>x.key===key&&Date.now()-x.at<7*86400000&&x.results.every(r=>!r.error));if(cached&&!$('aiFresh').checked){render(cached.results,'Odpowiedź z lokalnej pamięci: '+q);status.textContent='Bez nowego wywołania API.';return}
running=true;$('aiAsk').disabled=true;out.replaceChildren();status.textContent='Pobieram odpowiedź AI…';try{const r=await request(data);if(account!==histKey())throw Error('Konto zmieniło się.');render(r.results||[],'Hasło: '+q);status.textContent='Odpowiedź AI – może zawierać błędy. Zweryfikuj terminologię ze słownikiem.';if(prefs().history&&r.results?.some(x=>x.text)){let entries=[{key,q,task,at:Date.now(),results:r.results},...history().filter(x=>x.key!==key)].slice(0,40);while(JSON.stringify(entries).length>350000&&entries.length>1)entries.pop();if(!write(account,entries))status.textContent+=' Nie udało się zapisać historii.'}}catch(e){status.textContent=e.message}finally{running=false;$('aiAsk').disabled=false;$('aiFresh').checked=false}};
})();
