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
t=t.replace("el('mix').checked=false;", "el('pwa-prev').onclick=()=>{page--;render();host.scrollIntoView({block:'start'})};el('pwa-next').onclick=()=>{page++;render();host.scrollIntoView({block:'start'})};el('mix').checked=false;");
t=t.replace("if(list&&studying())ids.forEach((j,i)=>cards[j].style.order=i)", "if(list&&studying())ids.forEach((j,i)=>cards[j].style.order=i)");
t=t.replace("localStorage.setItem(key,JSON.stringify(state));","localStorage.setItem(key,JSON.stringify(state));if(window.FiszkiCloud)window.FiszkiCloud.changed();");
t=t.replace(' stats();\n}',` stats();\n if(typeof restoreView==='function')restoreView();\n try{localStorage.setItem('pwa_session',JSON.stringify({dir:studying()?'study':dir(),source:el('source').value,scope:el('scope').value,level:el('level').value,mode:el('mode').value,list,pos,ids,page,typing:el('typing').checked,auto:el('autoNext').checked}));if(window.FiszkiCloud)window.FiszkiCloud.changed();}catch(e){}\n}`);
t=t.replace("changeMode();el('fallback').hidden=true;",`let resume=null;try{resume=JSON.parse(localStorage.getItem('pwa_session')||'null')}catch(e){}\nchangeMode();if(resume){try{el(resume.dir).checked=true;el('source').value=resume.source;el('scope').value=resume.scope;el('level').value=resume.level;el('mode').value=resume.mode;el('typing').checked=!!resume.typing;el('autoNext').checked=!!resume.auto;changeMode();list=!!resume.list;page=Number(resume.page)||0;if(Array.isArray(resume.ids)&&resume.ids.every(j=>Number.isInteger(j)&&j>=0&&j<cards.length)){ids=resume.ids;pos=Math.max(0,Math.min(ids.length,Number(resume.pos)||0));if(list&&studying())ids.forEach((j,i)=>cards[j].style.order=i)}render();typing()}catch(e){restart(false)}}el('fallback').hidden=true;el('pwa-diag').textContent='Silnik fiszek uruchomiony · 6.2';if(window.FiszkiCloud){window.addEventListener('fiszki-cloud-marks',e=>{state=e.detail.state;syncRadios();stats()});window.FiszkiCloud.attach({id:${JSON.stringify(d.id)},progressKey:key})}`);return open+t+close;});
if(optimized){
 // Inert template keeps all 3000 cards available without including them in the live document.
 html=html.replace(deckPattern, (m,a,c,z)=>a+z+'<template id="pwa-card-template">'+c+'</template><p id="pwa-diag" role="status" style="font-size:13px">Uruchamianie silnika fiszek 6.2…</p><p id="pwa-sync-status" role="status" style="font-size:13px">Synchronizacja: uruchamianie…</p><nav id="pwa-pager" hidden style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap"><button id="pwa-prev" type="button">← Poprzednia</button><span id="pwa-page-info"></span><button id="pwa-next" type="button">Następna →</button></nav>');
 html=html.replace(/body:has\(#fallback:not\(\[hidden\]\)\)[^{}]*\{[^{}]*\}/g,'').replace(/body:has\(#mix:checked\) article\{[^{}]*\}/g,'').replace(/content-visibility:auto;contain-intrinsic-size:auto 320px/g,'');
}
const bootTag='<script src="./sync.js?v=62"></script><script>'+boot+`window.addEventListener('error',function(e){var x=document.getElementById('pwa-error');if(!x){x=document.createElement('p');x.id='pwa-error';x.style.cssText='background:#fff0d9;color:#7a261b;padding:12px;position:relative;z-index:100';(document.body||document.documentElement).prepend(x)}x.textContent='Błąd fiszek: '+e.message;});`+'</'+'script>';
const head=/<head(?:\s[^>]*)?>/i;
if(head.test(html))html=html.replace(head,m=>m+bootTag);else if(/<\/title>/i.test(html))html=html.replace(/<\/title>/i,m=>m+bootTag);else html=html.replace(/<html(?:\s[^>]*)?>/i,m=>m+bootTag);
const compatibility=optimized?'':'<p role="status" style="padding:12px;background:#fff0d9;color:#7a261b">Tryb zgodności: ten plik ma inny układ kodu. Optymalizacja kart nie została zastosowana. Jeśli przyciski nie reagują, wróć do biblioteki i prześlij oryginalny plik do sprawdzenia.</p>';
if(compatibility)html=html.replace(/<body(?:\s[^>]*)?>/i,m=>m+compatibility);
const bar='<style>#deck{overflow-anchor:none}#deck article{position:relative}body{padding-bottom:90px!important}#pwa-library-link{position:fixed;bottom:calc(10px + env(safe-area-inset-bottom));right:12px;z-index:2147483647;background:#182f33;color:#fff;padding:12px 16px;border-radius:12px;text-decoration:none;font:600 16px system-ui;box-shadow:0 2px 8px #0004}</style><a id="pwa-library-link" href="./index.html?library=1">← Biblioteka</a>';
return /<\/body\s*>/i.test(html)?html.replace(/<\/body\s*>/i,bar+'$&'):html.replace(/<\/html\s*>/i,bar+'$&')}


