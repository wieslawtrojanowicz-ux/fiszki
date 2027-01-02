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
$('aiContext').disabled=!card;$('aiContext').checked=!!card;$('aiContextLabel').hidden=!card;
const preview=$('aiContextPreview'),contextNote=$('aiContextNote');
function updateContext(){const enabled=!!card&&$('aiContext').checked;preview.hidden=!enabled;contextNote.textContent=enabled?'Hasło oraz poniższy kontekst zostaną wysłane do wybranego dostawcy po kliknięciu „Zapytaj AI”.':card?'Kontekst wyłączony – wysłane zostanie tylko hasło.':'Słownik otwarty z biblioteki – brak kontekstu fiszki.';if(!enabled)preview.open=false;}
$('aiContextText').textContent=card;$('aiContext').addEventListener('change',updateContext);updateContext();
const panel=$('aiPanel'),out=$('aiResults'),status=$('aiStatus');let running=false;
function aiInline(parent,value,doc=document){
  const re=/(\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|_([^_\n]+)_|`([^`\n]+)`)/g;
  let end=0;
  for(const m of String(value).matchAll(re)){
    parent.append(doc.createTextNode(value.slice(end,m.index)));
    const n=doc.createElement(m[2]||m[3]?'strong':m[6]?'code':'em');n.textContent=m[2]||m[3]||m[4]||m[5]||m[6];parent.append(n);end=m.index+m[0].length;
  }
  parent.append(doc.createTextNode(value.slice(end)));
}
function aiFormat(root,raw,doc=document){
  let para=null,list=null,first=true;
  const make=(tag,cls)=>{const n=doc.createElement(tag);if(cls)n.className=cls;return n};
  const add=(tag,txt,cls)=>{const n=make(tag,cls);aiInline(n,txt,doc);root.append(n);return n};
  for(const source of String(raw).slice(0,20000).replace(/\r\n?/g,'\n').split('\n')){
    const line=source.trim();
    if(!line){para=null;list=null;continue}
    if(/^[-*_]{3,}$/.test(line)){para=null;list=null;continue}
    const heading=line.match(/^#{1,6}\s+(.+)$/);
    const bold=line.match(/^(?:\*\*([^*]{1,80})\*\*|__([^_]{1,80})__)\s*(:)?\s*(.*)$/);
    const plain=line.match(/^(Tłumaczenie|Odpowiedniki|Definicja|Znaczenie|Gramatyka|Rekcja(?:\s*\/\s*użycie)?|Synonimy(?: i różnice)?|Kolokacje|Przykłady|Język|Użycie|Rejestr|Weryfikacja|Uwagi)\s*:\s*(.*)$/i);
    if(heading){add('h4',heading[1]);para=null;list=null;first=false;continue}
    if(bold){const label=bold[1]||bold[2];if(/:$/.test(label)||bold[3]||!bold[4]){add('h4',label.replace(/:$/,''));para=null;list=null;if(bold[4])para=add('p',bold[4]);first=false;continue}}
    if(plain){add('h4',plain[1]);para=null;list=null;if(plain[2])para=add('p',plain[2]);first=false;continue}
    const item=line.match(/^(?:(\d+)[.)]|[-+•*])\s+(.+)$/);
    if(item){const kind=item[1]?'ol':'ul';if(!list||list.kind!==kind){const n=make(kind);if(item[1])n.start=Number(item[1]);root.append(n);list={kind,n}}const li=make('li');aiInline(li,item[2],doc);list.n.append(li);para=null;first=false;continue}
    if(list&&/^\s{2,}/.test(source)){const li=list.n.lastElementChild;if(li){li.append(doc.createElement('br'));aiInline(li,line,doc);continue}}
    list=null;
    if(!para){para=add('p',line,first?'ai-lead':'');first=false}else{para.append(doc.createElement('br'));aiInline(para,line,doc)}
  }
}
function render(rows,label){out.replaceChildren();if(label){const p=document.createElement('p');p.className='ai-result-label';p.textContent=label;out.append(p)}for(const r of rows){const a=document.createElement('article');a.className='ai-card '+(r.provider==='openai'?'ai-openai':'ai-gemini');const h=document.createElement('header'),brand=document.createElement('strong'),model=document.createElement('small');h.className='ai-card-head';brand.textContent=r.provider==='openai'?'ChatGPT / OpenAI':'Gemini';model.textContent=r.model||'';h.append(brand,model);a.append(h);const body=document.createElement('div');body.className='ai-answer';if(r.error){body.classList.add('ai-error');body.textContent=r.error}else{aiFormat(body,r.text||'')}a.append(body);if(r.text&&!r.error){const foot=document.createElement('div'),copy=document.createElement('button');foot.className='ai-card-foot';copy.type='button';copy.textContent='Kopiuj odpowiedź';copy.onclick=async()=>{try{await navigator.clipboard.writeText(body.innerText);copy.textContent='Skopiowano'}catch(_){copy.textContent='Nie udało się skopiować'}};foot.append(copy);a.append(foot)}if(r.incomplete){const note=document.createElement('small');note.className='ai-error';note.textContent='Odpowiedź skrócona przez limit modelu.';a.append(note)}out.append(a)}}
function open(){panel.hidden=false;settings();status.textContent='Wybierz funkcję i dostawcę. Zapytanie zostanie wysłane dopiero po naciśnięciu „Zapytaj AI”.';panel.scrollIntoView({block:'nearest'})}
$('aiOpen').onclick=open;
$('aiHide').onclick=()=>{panel.hidden=true};
$('aiHistory').onclick=()=>{out.replaceChildren();const rows=history();if(!rows.length){status.textContent='Brak lokalnej historii. Włącz jej zapisywanie w ustawieniach AI.';return}status.textContent='Historia na tym urządzeniu';for(const item of rows){const b=document.createElement('button');b.type='button';b.textContent=item.q+' · '+item.task+' · '+new Date(item.at).toLocaleString('pl-PL');b.onclick=()=>render(item.results,'Zapisana odpowiedź: '+item.q);out.append(b)}};
$('aiAsk').onclick=async()=>{if(running)return;const q=$('q').value.trim(),provider=$('aiProvider').value,task=$('aiTask').value,lang=$('lang').value||'auto',context=$('aiContext').checked?card:'';if(!q){status.textContent='Wpisz hasło.';return}if(task==='verify'&&!context){status.textContent='Do weryfikacji zaznacz kontekst aktualnej fiszki.';return}if(!cloud()?.user()){status.textContent='Zaloguj się do synchronizacji w bibliotece.';return}const data={action:'ask',q,provider,task,lang,context};const key=JSON.stringify({...data,contextFormat:625});const account=histKey();const cached=prefs().history&&history().find(x=>x.key===key&&Date.now()-x.at<7*86400000&&x.results.every(r=>!r.error));if(cached&&!$('aiFresh').checked){render(cached.results,'Odpowiedź z lokalnej pamięci: '+q+(context?' · z kontekstem fiszki':' · bez kontekstu'));status.textContent='Bez nowego wywołania API.';return}
running=true;$('aiAsk').disabled=true;out.replaceChildren();status.textContent='Pobieram odpowiedź AI…';try{const r=await request(data);if(account!==histKey())throw Error('Konto zmieniło się.');render(r.results||[],'Hasło: '+q+(context?' · z kontekstem fiszki':' · bez kontekstu'));status.textContent=r.results?.some(x=>x.error)?'Co najmniej jeden dostawca nie odpowiedział. Szczegóły poniżej.':'Odpowiedź AI – może zawierać błędy. Zweryfikuj terminologię ze słownikiem.';if(prefs().history&&r.results?.some(x=>x.text)){let entries=[{key,q,task,at:Date.now(),results:r.results},...history().filter(x=>x.key!==key)].slice(0,40);while(JSON.stringify(entries).length>350000&&entries.length>1)entries.pop();if(!write(account,entries))status.textContent+=' Nie udało się zapisać historii.'}}catch(e){status.textContent=e.message}finally{running=false;$('aiAsk').disabled=false;$('aiFresh').checked=false}};
})();
