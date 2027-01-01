'use strict';
const prefix='fiszki-pwa:';
// Isolate each trusted deck's localStorage keys. Preserve existing HTML, layout and behavior.
function prepare(d){const boot=`(()=>{const p=${JSON.stringify(prefix+d.id+':')};const proto=Storage.prototype,g=proto.getItem,s=proto.setItem,r=proto.removeItem;proto.getItem=function(k){return g.call(this,p+k)};proto.setItem=function(k,v){return s.call(this,p+k,v)};proto.removeItem=function(k){return r.call(this,p+k)};})();`;
// Recognize the V3 engine by structure rather than title or number of cards.
const signature=t=>["Array.from(document.querySelectorAll('article'))","function restart(shuffle)","function render(){const visible=new Set(ids);","c.hidden=list?!visible.has(j):ids[pos]!==j","if(!list&&i!==pos)return;","el('mix').checked=false;","changeMode();el('fallback').hidden=true;"].every(x=>t.includes(x));
const deckPattern=/(<main\b[^>]*\bid=["']deck["'][^>]*>)([\s\S]*?)(<\/main>)/i;
let optimized=false;
let html=d.html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi,(whole,open,t,close)=>{if(!signature(t)||!deckPattern.test(d.html))return whole;
// Keep original card elements and indices, but only mount the current page.
optimized=true;
t=t.replace("Array.from(document.querySelectorAll('article'))", "Array.from(el('pwa-card-template').content.querySelectorAll('article'))");
t=t.replace("function render(){const visible=new Set(ids);", `let page=0;const pageSize=30, host=el('deck'), pager=el('pwa-pager');
function render(){const pages=Math.max(1,Math.ceil(ids.length/pageSize));page=Math.max(0,Math.min(page,pages-1));const current=list?ids.slice(page*pageSize,(page+1)*pageSize):ids.slice(pos,pos+1),visible=new Set(current);
 const frag=document.createDocumentFragment();for(const j of current)frag.appendChild(cards[j]);host.replaceChildren(frag);
 pager.hidden=!list||pages<2;pager.style.display=pager.hidden?'none':'flex';el('pwa-page-info').textContent='Strona '+(page+1)+' / '+pages;el('pwa-prev').disabled=page===0;el('pwa-next').disabled=page===pages-1;`);
t=t.replace("c.hidden=list?!visible.has(j):ids[pos]!==j", "c.hidden=!visible.has(j)");
// Reset only previously displayed cards that leave the active page, and bind only the active page.
if(t.includes("cards.forEach((c,j)=>{c.hidden=!visible.has(j);")){
 t=t.replace("const frag=document.createDocumentFragment();for(const j of current)frag.appendChild(cards[j]);host.replaceChildren(frag);", `const previous=Array.from(host.children), wanted=current.map(j=>cards[j]), keep=new Set(wanted);
 const oldY=window.scrollY, oldDeckTop=host.getBoundingClientRect().top;
 const meter=el('meter'), meterBottom=meter?Math.max(0,meter.getBoundingClientRect().bottom):0;
 const anchor=previous.find(c=>c.getBoundingClientRect().bottom>meterBottom+4)||previous[previous.length-1];
 const oldAnchorTop=anchor?anchor.getBoundingClientRect().top:oldDeckTop;
 const changed=previous.length!==wanted.length||previous.some((c,i)=>c!==wanted[i]);
 if(changed){
  // Do not temporarily empty the deck or detach elements that stay in the list.
  for(let i=0;i<wanted.length;i++){const c=wanted[i];if(host.children[i]!==c)host.insertBefore(c,host.children[i]||null)}
  for(const c of previous)if(!keep.has(c)){if(c.contains(document.activeElement))document.activeElement.blur();reveal(c).checked=false;resetField(c);c.remove()}
 }
 const replacement=keep.has(anchor)?anchor:wanted[Math.min(Math.max(0,previous.indexOf(anchor)),Math.max(0,wanted.length-1))];
 const restoreView=()=>{
  if(!changed||!previous.length||oldY<1||oldDeckTop>=window.innerHeight)return;
  const target=replacement||el('count')||host;
  // New single card starts below sticky progress meter if the old card was scrolled past its top.
  const desired=(!list||!keep.has(anchor))?Math.max(meterBottom+10,oldAnchorTop):oldAnchorTop;
  const y=Math.max(0,window.scrollY+target.getBoundingClientRect().top-desired);
  const root=document.documentElement, before=root.style.scrollBehavior;
  root.style.scrollBehavior='auto';window.scrollTo(window.scrollX,y);root.style.scrollBehavior=before;
 };`);
 t=t.replace("cards.forEach((c,j)=>{c.hidden=!visible.has(j);", "current.forEach(j=>{const c=cards[j];c.hidden=false;c.querySelectorAll('input[type=radio]').forEach(r=>r.checked=marks()[j]===Number(r.value));");
}

t=t.replace("if(!list&&i!==pos)return;", "if(!visible.has(j))return;");
t=t.replace("function restart(shuffle){", "function restart(shuffle){page=0;");
t=t.replace("el('mix').checked=false;", "el('pwa-prev').onclick=()=>{page--;restoring=true;try{render();host.scrollIntoView({block:'start',behavior:'auto'})}finally{restoring=false}persistSession()};el('pwa-next').onclick=()=>{page++;restoring=true;try{render();host.scrollIntoView({block:'start',behavior:'auto'})}finally{restoring=false}persistSession()};el('mix').checked=false;");
t=t.replace("if(list&&studying())ids.forEach((j,i)=>cards[j].style.order=i)", "if(list&&studying())ids.forEach((j,i)=>cards[j].style.order=i)");
t=t.replace("clearTimeout(timer);marks()[j]=v;","clearTimeout(timer);try{const latest=JSON.parse(localStorage.getItem(key)||'null');if(latest?.plde&&latest?.depl)state=latest}catch(_){}marks()[j]=v;");
t=t.replace("localStorage.setItem(key,JSON.stringify(state));","localStorage.setItem(key,JSON.stringify(state));if(window.FiszkiCloud)window.FiszkiCloud.changed();");
t=t.replace(' stats();\n}',` stats();
 if(typeof restoreView==='function')restoreView();
 persistSession();
}`);
// Do not write a default session during initial render or cloud restoration.
t=t.replace('let page=0;const pageSize=30,',`let sessionReady=false, restoring=false, lastSignature='', scrollIntent=0, scrollTimer=0;
function sessionData(){const top=el('meter')?Math.max(0,el('meter').getBoundingClientRect().bottom):0;
 const visible=list?Array.from(host.children):[];const first=visible.find(c=>c.getBoundingClientRect().bottom>top+4)||visible[visible.length-1];
 const anchor=list?(first?cards.indexOf(first):null):(ids[pos]??null);
 return {cardIndex:anchor,ended:!list&&pos===ids.length,dir:studying()?'study':dir(),source:el('source').value,scope:el('scope').value,level:el('level').value,mode:el('mode').value,list,pos,ids,page,anchor,typing:el('typing').checked,auto:el('autoNext').checked};
}
function persistSession(){if(!sessionReady||restoring)return;try{const data=sessionData(),sig=JSON.stringify(data);if(sig===lastSignature)return;let previous=null;try{previous=JSON.parse(localStorage.getItem('pwa_session')||'null')}catch(_){};localStorage.setItem('pwa_session',JSON.stringify({...data,changedAt:Math.max(Date.now(),Math.min(Number(previous?.changedAt||0)+1,Date.now()+1000))}));lastSignature=sig;if(window.FiszkiCloud)window.FiszkiCloud.changed()}catch(e){}}
function restoreSession(resume){if(!resume)return;clearTimeout(scrollTimer);scrollIntent=0;pendingAdvance=false;clearTimeout(timer);restoring=true;try{
 if(['plde','depl','study'].includes(resume.dir))el(resume.dir).checked=true;
 for(const field of ['source','scope','level','mode']){const node=el(field);if(Array.from(node.options).some(o=>o.value===resume[field]))node.value=resume[field]}
 el('typing').checked=!!resume.typing;el('autoNext').checked=resume.auto!==false;changeMode();list=!!resume.list;page=Math.max(0,Number(resume.page)||0);
 if(Array.isArray(resume.ids)&&resume.ids.every(j=>Number.isInteger(j)&&j>=0&&j<cards.length)&&new Set(resume.ids).size===resume.ids.length){ids=resume.ids.slice();pos=Math.max(0,Math.min(ids.length,Math.trunc(Number(resume.pos)||0)));if(list&&studying())ids.forEach((j,i)=>cards[j].style.order=i)}
 // A position in a shuffled or filtered list is not the identity of a card.
 const anchor=Number.isInteger(resume.cardIndex)?resume.cardIndex:resume.anchor;
 if(Number.isInteger(anchor)&&anchor>=0&&anchor<cards.length){const n=ids.indexOf(anchor);if(n>=0){pos=n;if(list)page=Math.floor(n/pageSize)}}
 if(!list&&resume.ended===true)pos=ids.length;
 render();typing();
 if(list&&Number.isInteger(anchor)&&host.contains(cards[anchor])){const c=cards[anchor],meter=el('meter');const y=window.scrollY+c.getBoundingClientRect().top-(meter?Math.max(0,meter.getBoundingClientRect().bottom):0)-12;window.scrollTo(0,Math.max(0,y))}
 }catch(e){restart(false)}finally{restoring=false;lastSignature=JSON.stringify(sessionData())}}
 let page=0;const pageSize=30,`);
t=t.replace("else if(el('autoNext').checked)timer=setTimeout(()=>move(1),350);", "else if(el('autoNext').checked){pendingAdvance=true;timer=setTimeout(()=>{pendingAdvance=false;move(1)},350)}");
t=t.replace("function move(step){clearTimeout(timer);", "function move(step){pendingAdvance=false;clearTimeout(timer);");
t=t.replace("function restart(shuffle){page=0;", "function restart(shuffle){pendingAdvance=false;page=0;");
t=t.replace("function render(){const pages=", "function render(){pendingAdvance=false;const pages=");
t=t.replace("let sessionReady=false, restoring=false,", "let pendingAdvance=false, sessionReady=false, restoring=false,");
t=t.replace("el('viewStudy').onclick=el('list').onclick=()=>{list=!list;restart(false)};", "el('viewStudy').onclick=el('list').onclick=()=>{const anchor=sessionData().cardIndex;const n=ids.indexOf(anchor);list=!list;if(n>=0){pos=n;page=Math.floor(n/pageSize)}restoring=true;try{render();if(list&&n>=0){const c=cards[anchor],meter=el('meter');window.scrollTo(0,Math.max(0,window.scrollY+c.getBoundingClientRect().top-(meter?Math.max(0,meter.getBoundingClientRect().bottom):0)-12))}}finally{restoring=false}persistSession()};");
t=t.replace("el('typing').onchange=()=>{closeAll();typing()};", "el('typing').onchange=()=>{closeAll();typing();persistSession()};");
t=t.replace("el('autoNext').onchange=()=>clearTimeout(timer);", "el('autoNext').onchange=()=>{pendingAdvance=false;clearTimeout(timer);persistSession()};");
t=t.replace("changeMode();el('fallback').hidden=true;",`let resume=null;try{resume=JSON.parse(localStorage.getItem('pwa_session')||'null')}catch(e){}
changeMode();restoreSession(resume);lastSignature=JSON.stringify(sessionData());sessionReady=true;
// Save actual scroll position in list mode, not programmatic scrolling during restore.
const armScroll=()=>{scrollIntent=Date.now()+1500};window.addEventListener('touchmove',armScroll,{passive:true});window.addEventListener('wheel',armScroll,{passive:true});window.addEventListener('pointerdown',armScroll,{passive:true});window.addEventListener('keydown',armScroll);
window.addEventListener('scroll',()=>{if(!list||restoring||Date.now()>scrollIntent)return;clearTimeout(scrollTimer);scrollTimer=setTimeout(persistSession,180)},{passive:true});
function flushPosition(){if(pendingAdvance){pendingAdvance=false;clearTimeout(timer);move(1)}if(!list||Date.now()<=scrollIntent)persistSession()}
window.addEventListener('pagehide',flushPosition);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushPosition()});
// Save synchronously before leaving the deck so the library reads the latest card.
document.addEventListener('click',e=>{if(e.target.closest('#pwa-library-link'))flushPosition()},true);
el('fallback').hidden=true;el('pwa-diag').textContent='Silnik fiszek uruchomiony · 6.5';if(window.FiszkiCloud){window.addEventListener('fiszki-cloud-marks',e=>{state=e.detail.state;syncRadios();stats()});window.addEventListener('fiszki-cloud-session',e=>{restoreSession(e.detail.session);el('pwa-diag').textContent='Przywrócono ostatnią pozycję · 6.5'});window.FiszkiCloud.attach({id:${JSON.stringify(d.id)},progressKey:key,identity:${JSON.stringify(d.identity)}})}`);return open+t+close;});
if(optimized){
 // Inert template keeps all 3000 cards available without including them in the live document.
 html=html.replace(deckPattern, (m,a,c,z)=>a+z+'<template id="pwa-card-template">'+c+'</template><p id="pwa-diag" role="status" style="font-size:13px">Uruchamianie silnika fiszek 6.5…</p><p id="pwa-sync-status" role="status" style="font-size:13px">Synchronizacja: uruchamianie…</p><nav id="pwa-pager" hidden style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap"><button id="pwa-prev" type="button">← Poprzednia</button><span id="pwa-page-info"></span><button id="pwa-next" type="button">Następna →</button></nav>');
 html=html.replace(/body:has\(#fallback:not\(\[hidden\]\)\)[^{}]*\{[^{}]*\}/g,'').replace(/body:has\(#mix:checked\) article\{[^{}]*\}/g,'').replace(/content-visibility:auto;contain-intrinsic-size:auto 320px/g,'');
}
const bootTag='<script src="./identity.js?v=65"></script><script src="./safety.js?v=65"></script><script src="./sync.js?v=65"></script><script>'+boot+`window.addEventListener('error',function(e){var x=document.getElementById('pwa-error');if(!x){x=document.createElement('p');x.id='pwa-error';x.style.cssText='background:#fff0d9;color:#7a261b;padding:12px;position:relative;z-index:100';(document.body||document.documentElement).prepend(x)}x.textContent='Błąd fiszek: '+e.message;});`+'</'+'script>';
const head=/<head(?:\s[^>]*)?>/i;
if(head.test(html))html=html.replace(head,m=>m+bootTag);else if(/<\/title>/i.test(html))html=html.replace(/<\/title>/i,m=>m+bootTag);else html=html.replace(/<html(?:\s[^>]*)?>/i,m=>m+bootTag);
const compatibility=optimized?'':'<p role="status" style="padding:12px;background:#fff0d9;color:#7a261b">Tryb zgodności: ten plik ma inny układ kodu. Optymalizacja kart nie została zastosowana. Jeśli przyciski nie reagują, wróć do biblioteki i prześlij oryginalny plik do sprawdzenia.</p>';
if(compatibility)html=html.replace(/<body(?:\s[^>]*)?>/i,m=>m+compatibility);
const bar='<style>#deck{overflow-anchor:none}#deck article{position:relative}body{padding-bottom:90px!important}#pwa-library-link{position:fixed;bottom:calc(10px + env(safe-area-inset-bottom));right:12px;z-index:2147483647;background:#182f33;color:#fff;padding:12px 16px;border-radius:12px;text-decoration:none;font:600 16px system-ui;box-shadow:0 2px 8px #0004}</style><a id="pwa-library-link" href="./index.html?library=1">← Biblioteka</a>';
return /<\/body\s*>/i.test(html)?html.replace(/<\/body\s*>/i,bar+'$&'):html.replace(/<\/html\s*>/i,bar+'$&')}


