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
function render(){const pages=Math.max(1,Math.ceil(ids.length/pageSize));page=Math.max(0,Math.min(page,pages-1));const current=list?(listRoundEnded?[]:ids.slice(page*pageSize,(page+1)*pageSize)):ids.slice(pos,pos+1),visible=new Set(current);
 const frag=document.createDocumentFragment();for(const j of current)frag.appendChild(cards[j]);host.replaceChildren(frag);
 pager.hidden=!list||listRoundEnded||pages<2;pager.style.display=pager.hidden?'none':'flex';el('pwa-page-info').textContent='Strona '+(page+1)+' / '+pages;el('pwa-prev').disabled=page===0;el('pwa-next').disabled=page===pages-1;`);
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

t=t.replace("input,button,select,.type-box,.rating","input,button,select,textarea,a,summary,details,.type-box,.rating");
t=t.replace("if(!list&&i!==pos)return;", "if(!visible.has(j))return;");
// Compute chapter progress once per update, reusing the original scope predicate.
// Prefix the count so it stays visible even when a mobile native select truncates its label.
if(t.includes("function inScope(j){const a=el('scope').value,b=cards[j].dataset.scene;")){
t=t.replace("function inScope(j){const a=el('scope').value,b=cards[j].dataset.scene;", "function inScope(j,a=el('scope').value){const b=cards[j].dataset.scene;");
t=t.replace("function stats(){", `let pwaScopeGroups=null;
function updateScopeProgress(){
 if(!pwaScopeGroups){
  pwaScopeGroups=Array.from(el('scope').options).map(option=>{
   const members=[];for(let j=0;j<cards.length;j++)if(inScope(j,option.value))members.push(j);
   let label=option.textContent.trim();const total=members.length;
   if(option.value===''){
    const tail=' · '+total;if(label.endsWith(tail))label=label.slice(0,-tail.length);
   }else{const tail=' ('+total+')';if(label.endsWith(tail))label=label.slice(0,-tail.length)}
   return {option,members,label,total};
  });
 }
 const ratings=marks();
 for(const group of pwaScopeGroups){let known=0;for(const j of group.members)if(ratings[j]===2)known++;
  const label=known+'/'+group.total+' · '+group.label;if(group.option.textContent!==label)group.option.textContent=label;
 }
 const note=el('pwa-scope-note'),label='Umiem / wszystkie · '+caption();if(note&&note.textContent!==label)note.textContent=label;
}
function stats(){updateScopeProgress();`);
}
t=t.replace("function restart(shuffle){", "function restart(shuffle){page=0;");
t=t.replace("el('mix').checked=false;", "el('pwa-prev').onclick=()=>turnPage(-1);el('pwa-next').onclick=()=>turnPage(1);el('mix').checked=false;");
t=t.replace("if(list&&studying())ids.forEach((j,i)=>cards[j].style.order=i)", "if(list&&studying())ids.forEach((j,i)=>cards[j].style.order=i)");
t=t.replace("clearTimeout(timer);marks()[j]=v;","clearTimeout(timer);try{const latest=JSON.parse(localStorage.getItem(key)||'null');if(latest?.plde&&latest?.depl)state=latest}catch(_){}marks()[j]=v;");
t=t.replace("localStorage.setItem(key,JSON.stringify(state));","localStorage.setItem(key,JSON.stringify(state));if(window.FiszkiCloud)window.FiszkiCloud.changed();");
t=t.replace(' stats();\n}',` stats();
 updateRoundPanel();
 document.body.classList.toggle('pwa-single',!list);
 el('pwa-view-list').setAttribute('aria-pressed',String(list));
 el('pwa-view-single').setAttribute('aria-pressed',String(!list));
 document.body.classList.toggle('pwa-single-rated',!list&&!studying()&&current.length>0);
 if(!restoring&&typeof restoreView==='function')restoreView();
 // Keep the new question at the same top edge below the sticky meter. A long
 // answer can be scrolled freely; do not jump when it is revealed or rated.
 if(!list&&changed&&current.length&&(!previous.length||oldDeckTop<window.innerHeight)){
  alignCard(cards[current[0]]);
 }
 if(list&&(!ids.includes(listAnchor)||Math.floor(ids.indexOf(listAnchor)/pageSize)!==page))listAnchor=ids[page*pageSize]??null;
 persistSession();
}`);
// Do not write a default session during initial render or cloud restoration.
t=t.replace('let page=0;const pageSize=30,',`let listRoundEnded=false, sessionReady=false, restoring=false, lastSignature='', scrollIntent=0, scrollTimer=0, listAnchor=null;
function visibleAnchor(){const meter=el('meter'),top=meter&&!meter.hidden&&!studying()?Math.min(Math.max(0,meter.getBoundingClientRect().bottom),meter.offsetHeight+16):0;const rows=Array.from(host.children);const row=rows.find(c=>c.getBoundingClientRect().bottom>top+4&&c.getBoundingClientRect().top<window.innerHeight)||rows[0];return row?cards.indexOf(row):null}
function rememberList(j){if(list&&Number.isInteger(j)&&ids.includes(j)){listAnchor=j;pos=ids.indexOf(j);page=Math.floor(pos/pageSize)}}
function resetScrollCapture(){clearTimeout(scrollTimer);scrollTimer=0;scrollIntent=0}
function stickyClearance(){const meter=el('meter');if(!meter||meter.hidden||studying()||!meter.getClientRects().length)return 0;const css=getComputedStyle(meter);if(css.position!=='sticky'&&css.position!=='fixed')return 0;return Math.max(0,parseFloat(css.top)||0)+meter.getBoundingClientRect().height}
function alignCard(c){if(!c||!host.contains(c))return;const root=document.documentElement,before=root.style.scrollBehavior;root.style.scrollBehavior='auto';try{window.scrollTo(0,Math.max(0,window.scrollY+c.getBoundingClientRect().top-stickyClearance()-8))}finally{root.style.scrollBehavior=before}}
function alignCardToEnd(){const c=el('count');if(!c)return;const root=document.documentElement,before=root.style.scrollBehavior;root.style.scrollBehavior='auto';try{window.scrollTo(0,Math.max(0,window.scrollY+c.getBoundingClientRect().top-stickyClearance()-8))}finally{root.style.scrollBehavior=before}}
function alignListAnchor(j){if(Number.isInteger(j))alignCard(cards[j])}
function turnPage(step){const target=Math.max(0,Math.min(Math.max(0,Math.ceil(ids.length/pageSize)-1),page+step));if(target===page)return;resetScrollCapture();const focused=document.activeElement;if(focused===el('pwa-prev')||focused===el('pwa-next'))focused.blur();restoring=true;try{page=target;rememberList(ids[page*pageSize]);render();alignListAnchor(listAnchor)}finally{restoring=false}persistSession()}

function remainingRound(){const level=el('level').value, ratings=marks(), members=[], pending=[];for(let j=0;j<cards.length;j++)if(inScope(j)&&(!level||cards[j].dataset.level===level)){members.push(j);if(ratings[j]!==2)pending.push(j)}return {total:members.length,pending,known:members.length-pending.length}}
function roundIsEnded(){return list?listRoundEnded||!ids.length:pos>=ids.length}
function updateRoundPanel(){const panel=el('pwa-round-panel'), show=!studying()&&roundIsEnded();panel.hidden=!show;el('count').hidden=show;el('pwa-repeat-choice').hidden=studying();if(!show)return;const r=remainingRound(),pct=r.total?Math.round(100*r.known/r.total):0;el('pwa-round-title').textContent=r.total&&!r.pending.length?'Zakres opanowany!':'Koniec rundy';el('pwa-round-scope').textContent=el('scope').selectedOptions[0]?.textContent||'';el('pwa-round-score').textContent=r.known+'/'+r.total+' opanowanych · '+pct+'%';el('pwa-round-left').textContent='Pozostało do nauki: '+r.pending.length;el('pwa-round-bar').style.width=pct+'%';el('pwa-repeat-round').textContent='Powtórz pozostałe ('+r.pending.length+')';el('pwa-shuffle-round').textContent='Przetasuj pozostałe ('+r.pending.length+')';el('pwa-repeat-round').hidden=el('pwa-shuffle-round').hidden=!r.pending.length;el('pwa-next-scope').hidden=el('scope').selectedIndex>=el('scope').options.length-1;}
function alignRound(){const panel=el('pwa-round-panel');if(!panel.hidden){const root=document.documentElement,before=root.style.scrollBehavior;root.style.scrollBehavior='auto';try{window.scrollTo(0,Math.max(0,window.scrollY+panel.getBoundingClientRect().top-stickyClearance()-8))}finally{root.style.scrollBehavior=before}}}
function repeatRemaining(shuffle){if(studying())return false;const {pending}=remainingRound();if(!pending.length)return false;const wanted=new Set(pending), ordered=ids.filter(j=>wanted.delete(j));ordered.push(...wanted);if(shuffle){for(let i=ordered.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ordered[i],ordered[j]]=[ordered[j],ordered[i]]}}const mode=el('mode');if(mode.selectedIndex!==1||pending.some(j=>marks()[j]!==1))mode.selectedIndex=4;pendingAdvance=false;clearTimeout(timer);resetScrollCapture();const was=restoring;restoring=true;try{closeAll();cards.forEach(c=>c.style.order='');ids=ordered;pos=0;page=0;listRoundEnded=false;listAnchor=list?(ids[0]??null):null;if(shuffle)el('original').hidden=false;render();alignCard(cards[ids[0]])}finally{restoring=was}persistSession();return true;}
function autoRepeatRound(){return !studying()&&el('pwa-auto-repeat').checked&&repeatRemaining(false)}
function sessionData(){const anchor=list?(listRoundEnded?null:(ids.includes(listAnchor)&&Math.floor(ids.indexOf(listAnchor)/pageSize)===page?listAnchor:(ids[page*pageSize]??null))):(ids[pos]??null);
 return {cardIndex:anchor,ended:list?listRoundEnded:pos===ids.length,repeat:el('pwa-auto-repeat').checked,dir:studying()?'study':dir(),source:el('source').value,scope:el('scope').value,level:el('level').value,mode:el('mode').value,list,pos,ids,page,anchor,typing:el('typing').checked,auto:el('autoNext').checked};
}
function persistSession(){if(!sessionReady||restoring)return;try{const data=sessionData(),sig=JSON.stringify(data);if(sig===lastSignature)return;let previous=null;try{previous=JSON.parse(localStorage.getItem('pwa_session')||'null')}catch(_){};localStorage.setItem('pwa_session',JSON.stringify({...data,changedAt:Math.max(Date.now(),Math.min(Number(previous?.changedAt||0)+1,Date.now()+1000))}));lastSignature=sig;if(window.FiszkiCloud)window.FiszkiCloud.changed()}catch(e){}}
function restoreSession(resume){if(!resume)return;resetScrollCapture();pendingAdvance=false;clearTimeout(timer);restoring=true;try{
 if(['plde','depl','study'].includes(resume.dir))el(resume.dir).checked=true;
 for(const field of ['source','scope','level','mode']){const node=el(field);if(Array.from(node.options).some(o=>o.value===resume[field]))node.value=resume[field]}
 el('typing').checked=!!resume.typing;el('autoNext').checked=resume.auto!==false;el('pwa-auto-repeat').checked=resume.repeat===true;changeMode();list=!!resume.list;page=Math.max(0,Number(resume.page)||0);
 if(Array.isArray(resume.ids)&&resume.ids.every(j=>Number.isInteger(j)&&j>=0&&j<cards.length)&&new Set(resume.ids).size===resume.ids.length){ids=resume.ids.slice();pos=Math.max(0,Math.min(ids.length,Math.trunc(Number(resume.pos)||0)));if(list&&studying())ids.forEach((j,i)=>cards[j].style.order=i)}
 // A position in a shuffled or filtered list is not the identity of a card.
 const anchor=Number.isInteger(resume.cardIndex)?resume.cardIndex:resume.anchor;
 if(Number.isInteger(anchor)&&anchor>=0&&anchor<cards.length){const n=ids.indexOf(anchor);if(n>=0){pos=n;if(list)page=Math.floor(n/pageSize)}}
 listRoundEnded=list&&resume.ended===true;if(resume.ended===true)pos=ids.length;
 listAnchor=list&&!listRoundEnded?(ids.includes(anchor)?anchor:(ids[page*pageSize]??null)):null;
 render();typing();
 if(!studying()&&roundIsEnded())alignRound();else if(list)alignListAnchor(listAnchor);else alignCard(cards[ids[pos]]);
 }catch(e){restart(false)}finally{restoring=false;lastSignature=JSON.stringify(sessionData())}}
 let page=0;const pageSize=30,`);
t=t.replace("else if(el('autoNext').checked)timer=setTimeout(()=>move(1),350);", "else if(el('autoNext').checked){pendingAdvance=true;timer=setTimeout(()=>{pendingAdvance=false;move(1)},350)}");
// Apply the same rating/filter semantics in both views. Advance by card identity,
// not by a stale index; preserve shuffle order and cross page boundaries.
t=t.replace("if(list){ids=ids.filter(matches);render()}\n else if(el('autoNext').checked){pendingAdvance=true;timer=setTimeout(()=>{pendingAdvance=false;move(1)},350)}", `{
  const previousIds=ids.slice(), n=previousIds.indexOf(j), auto=el('autoNext').checked;
  if(n<0){persistSession();return}
  ids=previousIds.filter(matches);
  const remains=ids.includes(j);
  const next=previousIds.slice(n+1).find(k=>ids.includes(k));
  const previous=previousIds.slice(0,n).reverse().find(k=>ids.includes(k));
  let target=remains&&!auto?j:next;
  if(target===undefined&&list&&!auto)target=remains?j:previous;
  if(target===undefined&&!list&&remains&&!auto)target=j;
  // Avoid native focus scrolling when the rated element is removed or advanced.
  const focused=document.activeElement;if(focused&&cards[j].contains(focused))focused.blur();
  resetScrollCapture();restoring=true;
  try{
   if(list){listAnchor=null;listRoundEnded=target===undefined;if(target!==undefined)rememberList(target);else{pos=ids.length;page=0}}
   else pos=target===undefined?ids.length:ids.indexOf(target);
   if(!(target===undefined&&auto&&autoRepeatRound())){render();
   if(target!==undefined&&(target!==j||!remains||auto))alignCard(cards[target]);
   else if(target===undefined)alignRound();}
  }finally{restoring=false}
  persistSession();
 }`);
t=t.replace("function move(step){clearTimeout(timer);", "function move(step){pendingAdvance=false;clearTimeout(timer);");
t=t.replace("pos=Math.max(0,Math.min(ids.length,pos+step));render()}", "pos=Math.max(0,Math.min(ids.length,pos+step));if(step>0&&pos===ids.length&&autoRepeatRound())return;render();if(!studying()&&roundIsEnded())alignRound()}");
t=t.replace("function restart(shuffle){page=0;", "function restart(shuffle){pendingAdvance=false;listRoundEnded=false;listAnchor=null;resetScrollCapture();page=0;");
t=t.replace("function render(){const pages=", "function render(){pendingAdvance=false;resetScrollCapture();const pages=");
t=t.replace("let listRoundEnded=false, sessionReady=false, restoring=false,", "let pendingAdvance=false, listRoundEnded=false, sessionReady=false, restoring=false,");
t=t.replace("el('viewStudy').onclick=el('list').onclick=()=>{list=!list;restart(false)};", "function setView(nextList){if(list===nextList)return;const anchor=sessionData().cardIndex;const n=ids.indexOf(anchor),ended=roundIsEnded();list=nextList;listRoundEnded=list&&ended;if(ended)pos=ids.length;if(n>=0&&!ended){pos=n;page=Math.floor(n/pageSize)}listAnchor=list&&n>=0&&!ended?anchor:null;restoring=true;try{render();if(!studying()&&ended)alignRound();else if(n>=0)alignCard(cards[anchor])}finally{restoring=false}persistSession()}el('viewStudy').onclick=el('list').onclick=()=>setView(!list);el('pwa-view-list').onclick=()=>setView(true);el('pwa-view-single').onclick=()=>setView(false);");
t=t.replace("el('typing').onchange=()=>{closeAll();typing()};", "el('typing').onchange=()=>{closeAll();typing();persistSession()};");
t=t.replace("el('autoNext').onchange=()=>clearTimeout(timer);", "el('autoNext').onchange=()=>{pendingAdvance=false;clearTimeout(timer);persistSession()};");
t=t.replace("changeMode();el('fallback').hidden=true;",`let resume=null;try{resume=JSON.parse(localStorage.getItem('pwa_session')||'null')}catch(e){}
// A manually selected chapter starts with all cards; restoring a session does not emit change.
el('scope').addEventListener('change',()=>{el('mode').selectedIndex=0},true);
el('pwa-repeat-round').onclick=()=>repeatRemaining(false);el('pwa-shuffle-round').onclick=()=>repeatRemaining(true);el('pwa-auto-repeat').onchange=persistSession;el('pwa-next-scope').onclick=()=>{const scope=el('scope');if(scope.selectedIndex>=scope.options.length-1)return;scope.selectedIndex++;el('mode').selectedIndex=0;restart(false);alignCard(cards[ids[0]]);if(roundIsEnded())alignRound()};
changeMode();restoreSession(resume);lastSignature=JSON.stringify(sessionData());sessionReady=true;
// Save actual scroll position in list mode, not programmatic scrolling during restore.
const armScroll=()=>{if(list&&!restoring)scrollIntent=Date.now()+2000};window.addEventListener('touchmove',armScroll,{passive:true});window.addEventListener('wheel',armScroll,{passive:true});window.addEventListener('pointermove',e=>{if(e.buttons===1)armScroll()},{passive:true});window.addEventListener('keydown',e=>{if(['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(e.key)&&!e.target.closest('input,button,select,textarea'))armScroll()});
window.addEventListener('scroll',()=>{if(!list||restoring||Date.now()>scrollIntent)return;const j=visibleAnchor();rememberList(j);clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{scrollTimer=0;persistSession()},180)},{passive:true});
// Whole-card reveal: one state change per physical tap, no synthetic click.
// A fresh pointerdown allows the very next deliberate tap, even if it is rapid.
let pwaTap=null, pwaSuppressClickUntil=0, pwaLastCard=null, pwaLastUntil=0;
const pwaInteractive='input,button,select,textarea,a,summary,details,.type-box,.rating,[contenteditable=true],[role=button]';
host.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0){pwaTap=null;return}
 pwaSuppressClickUntil=0;pwaLastCard=null;pwaLastUntil=0;
 pwaTap={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
},{passive:true});
host.addEventListener('pointermove',e=>{if(pwaTap&&e.pointerId===pwaTap.id&&Math.hypot(e.clientX-pwaTap.x,e.clientY-pwaTap.y)>10)pwaTap.moved=true},{passive:true});
host.addEventListener('pointerup',e=>{if(pwaTap&&e.pointerId===pwaTap.id){if(pwaTap.moved||Math.hypot(e.clientX-pwaTap.x,e.clientY-pwaTap.y)>10)pwaSuppressClickUntil=Date.now()+450;pwaTap=null}},{passive:true});
host.addEventListener('pointercancel',()=>{pwaTap=null;pwaSuppressClickUntil=Date.now()+450},{passive:true});
host.addEventListener('click',e=>{
 if(studying()||e.defaultPrevented||e.button!==0||!(e.target instanceof Element))return;
 const c=e.target.closest('article');if(!c||!host.contains(c))return;
 const check=reveal(c);if(!check||check.disabled)return;
 // A label's forwarded click on its checkbox must not undo the manual toggle.
 if(e.target===check){if(pwaLastCard===c&&Date.now()<pwaLastUntil&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation()}return}
 if(e.target.closest(pwaInteractive))return;
 const label=e.target.closest('label');if(label&&!label.classList.contains('question'))return;
 const selection=window.getSelection();
 if(Date.now()<pwaSuppressClickUntil||(selection&&!selection.isCollapsed&&selection.toString().trim()&&(c.contains(selection.anchorNode)||c.contains(selection.focusNode)))){if(label)e.preventDefault();return}
 e.preventDefault();e.stopImmediatePropagation();
 if(pwaLastCard===c&&Date.now()<pwaLastUntil&&e.detail!==0)return;
 pwaLastCard=c;pwaLastUntil=Date.now()+650;
 check.checked=!check.checked;
 check.dispatchEvent(new Event('input',{bubbles:true}));
 check.dispatchEvent(new Event('change',{bubbles:true}));
},true);
// An explicitly opened card is more precise than the first visible card in a list.
host.addEventListener('change',e=>{
 if(!e.target.matches('.reveal'))return;
 const check=e.target,c=check.closest('article');
 if(list){resetScrollCapture();rememberList(cards.indexOf(c));persistSession();return}
 // Keep the beginning visible when opening a single mobile card, without fitting its height.
 if(check.checked&&window.matchMedia('(max-width:600px)').matches)requestAnimationFrame(()=>{
  if(!list&&check.checked&&host.contains(c)&&c.getBoundingClientRect().top<stickyClearance()+6)alignCard(c);
 });
});
function flushPosition(){if(pendingAdvance){pendingAdvance=false;clearTimeout(timer);move(1)}resetScrollCapture();persistSession()}
window.addEventListener('pagehide',flushPosition);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushPosition()});
// Save synchronously before leaving the deck so the library reads the latest card.
document.addEventListener('click',e=>{if(e.target.closest('#pwa-library-link,#pwa-dock-library'))flushPosition()},true);
el('fallback').hidden=true;el('pwa-diag').textContent='Silnik fiszek uruchomiony · 6.27';if(window.FiszkiCloud){window.addEventListener('fiszki-cloud-marks',e=>{state=e.detail.state;syncRadios();stats();updateRoundPanel()});window.addEventListener('fiszki-cloud-session',e=>{restoreSession(e.detail.session);el('pwa-diag').textContent='Przywrócono ostatnią pozycję · 6.27'});window.FiszkiCloud.attach({id:${JSON.stringify(d.id)},progressKey:key,identity:${JSON.stringify(d.identity)}})}`);return open+t+close;});
if(optimized){
 // Add a small explanation below the chapter selector only for recognized scope engines.
 if(html.includes('function updateScopeProgress(){'))html=html.replace(/(<select\b[^>]*\bid=["']scope["'][^>]*>[\s\S]*?<\/select>)/i,'$1<p id="pwa-scope-note" style="font-size:13px;margin:3px 0 8px;color:#536564">Umiem / wszystkie</p>');
 // The view choice is outside mode-specific containers; both choices are always available.
 html=html.replace(/(<div\b[^>]*\bid=["']count["'][^>]*>)/i,'<section id="pwa-view-picker" aria-label="Widok fiszek"><span>Widok fiszek</span><div role="group" aria-label="Wybierz widok fiszek"><button type="button" id="pwa-view-list" aria-pressed="false">Lista</button><button type="button" id="pwa-view-single" aria-pressed="false">Pojedyncza fiszka</button></div><label id="pwa-repeat-choice"><input id="pwa-auto-repeat" type="checkbox"> Automatycznie powtarzaj aż do opanowania</label></section>$1');
 html=html.replace(/(<section\b[^>]*\bid=["']nav["'][^>]*>[\s\S]*?)(<\/section>)/i,(m,a,z)=>a+'<a id="pwa-dock-library" href="./index.html?library=1">Biblioteka</a>'+z);
 html=html.replace(/(<meta\b[^>]*name=["']?viewport["']?[^>]*content=["'])([^"']*)(["'][^>]*>)/i,(m,a,c,z)=>a+c+(c.includes('viewport-fit')?'':',viewport-fit=cover')+z);
 // Inert template keeps all 3000 cards available without including them in the live document.
 html=html.replace(deckPattern, (m,a,c,z)=>a+z+'<section id="pwa-round-panel" hidden aria-label="Podsumowanie rundy"><h2 id="pwa-round-title"></h2><p id="pwa-round-scope"></p><strong id="pwa-round-score"></strong><div class="pwa-round-track"><span id="pwa-round-bar"></span></div><p id="pwa-round-left"></p><button id="pwa-repeat-round" type="button"></button><button id="pwa-shuffle-round" type="button"></button><button id="pwa-next-scope" type="button">Następny rozdział / zakres →</button></section><template id="pwa-card-template">'+c+'</template><p id="pwa-diag" role="status" style="font-size:13px">Uruchamianie silnika fiszek 6.27…</p><p id="pwa-sync-status" role="status" style="font-size:13px">Synchronizacja: uruchamianie…</p><nav id="pwa-pager" hidden style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap"><button id="pwa-prev" type="button">← Poprzednia</button><span id="pwa-page-info"></span><button id="pwa-next" type="button">Następna →</button></nav>');
 html=html.replace(/body:has\(#fallback:not\(\[hidden\]\)\)[^{}]*\{[^{}]*\}/g,'').replace(/body:has\(#mix:checked\) article\{[^{}]*\}/g,'').replace(/content-visibility:auto;contain-intrinsic-size:auto 320px/g,'');
}
const bootTag='<script src="./identity.js?v=627"></script><script src="./safety.js?v=627"></script><script src="./sync.js?v=627"></script><script>'+boot+`window.addEventListener('error',function(e){var x=document.getElementById('pwa-error');if(!x){x=document.createElement('p');x.id='pwa-error';x.style.cssText='background:#fff0d9;color:#7a261b;padding:12px;position:relative;z-index:100';(document.body||document.documentElement).prepend(x)}x.textContent='Błąd fiszek: '+e.message;});`+'</'+'script>';
const head=/<head(?:\s[^>]*)?>/i;
if(head.test(html))html=html.replace(head,m=>m+bootTag);else if(/<\/title>/i.test(html))html=html.replace(/<\/title>/i,m=>m+bootTag);else html=html.replace(/<html(?:\s[^>]*)?>/i,m=>m+bootTag);
const compatibility=optimized?'':'<p role="status" style="padding:12px;background:#fff0d9;color:#7a261b">Tryb zgodności: ten plik ma inny układ kodu. Optymalizacja kart nie została zastosowana. Jeśli przyciski nie reagują, wróć do biblioteki i prześlij oryginalny plik do sprawdzenia.</p>';
if(compatibility)html=html.replace(/<body(?:\s[^>]*)?>/i,m=>m+compatibility);
const layout=optimized?`<style>
/* 6.27: aligned cards, stable controls and filter-aware rating navigation. */
body{--pwa-nav-height:56px;--pwa-rating-height:68px;--pwa-bottom:env(safe-area-inset-bottom,0px);--pwa-dock-width:min(100%,720px)}
#pwa-dock-library{display:none}
#pwa-view-picker{margin:12px 0;display:grid;gap:5px;font-size:14px;color:#182f33}
#pwa-view-picker>span{font-weight:600}
#pwa-view-picker>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;background:#e6e3d9;border-radius:10px;padding:4px}
#pwa-view-picker button{margin:0;min-width:0;min-height:44px;padding:7px 4px;line-height:1.2;font-size:clamp(13px,3vw,16px);font-weight:600;white-space:normal;touch-action:manipulation;border:1px solid transparent;background:#fffdf9}
#pwa-view-picker button[aria-pressed="true"]{background:#154f4c;color:white;border-color:#154f4c}
#pwa-view-picker button:focus-visible{outline:2px solid #974229;outline-offset:2px}
#viewStudy{display:none!important}
#pwa-repeat-choice{display:flex;align-items:center;gap:7px;line-height:1.4;margin-top:5px;font-weight:400}
#pwa-round-panel[hidden],#pwa-round-panel [hidden],#pwa-repeat-choice[hidden],#count[hidden]{display:none!important}
#pwa-round-panel{background:#fffdf9;border:1px solid #d6d3c9;border-radius:12px;padding:clamp(14px,4vw,25px);margin:12px 0 20px;display:grid;gap:10px;text-align:center;color:#182f33;scroll-margin-top:12px}
#pwa-round-panel h2,#pwa-round-panel p{margin:0;line-height:1.3;overflow-wrap:anywhere}
#pwa-round-panel button{width:100%;min-height:44px;margin:0;padding:9px 5px;font:600 15px/1.25 system-ui;touch-action:manipulation;white-space:normal}
#pwa-repeat-round{background:#154f4c;color:white;border:1px solid #154f4c}
.pwa-round-track{height:9px;background:#d9d6cb;border-radius:9px;overflow:hidden}.pwa-round-track span{height:100%;display:block;background:#154f4c}
/* Keep the view switch accessible even at the middle of a long list. */
body:not(.pwa-single):has(#pwa-view-picker) #nav{box-sizing:border-box;position:fixed;z-index:21;left:50%;transform:translateX(-50%);bottom:0;width:var(--pwa-dock-width);height:calc(var(--pwa-nav-height) + var(--pwa-bottom));padding:5px max(8px,env(safe-area-inset-right,0px)) calc(5px + var(--pwa-bottom)) max(8px,env(safe-area-inset-left,0px));display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;background:#f4efe5;border-top:1px solid #d6d3c9;align-items:stretch}
body:not(.pwa-single):has(#pwa-view-picker) #nav #list,body:not(.pwa-single):has(#pwa-view-picker) #pwa-dock-library{display:flex;align-items:center;justify-content:center;text-align:center;min-height:44px;min-width:0;padding:4px;margin:0;font:600 14px/1.15 system-ui;border-radius:8px;touch-action:manipulation}
body:not(.pwa-single):has(#pwa-view-picker) #pwa-dock-library{background:#182f33;color:#fff;text-decoration:none}
body:not(.pwa-single):has(#pwa-view-picker) #pwa-library-link{display:none!important}
@media (pointer:coarse){body:not(.pwa-single):has(#pwa-view-picker):has(.type-input:focus) #nav{position:static;transform:none;width:100%;height:auto;margin:12px 0}}

#deck article{box-sizing:border-box;width:100%;padding:clamp(16px,4vw,30px);margin:12px 0 16px;min-width:0}
#plde:checked~#deck article,#depl:checked~#deck article{cursor:pointer;touch-action:manipulation}
#deck article .type-box,#deck article .rating,#deck article details{cursor:default}
#deck article>b,#deck .where,#deck .question,#deck .solution{text-align:left}
#deck .where{min-height:1.35em}
#deck .question{font-size:clamp(23px,4.7vw,29px);line-height:1.24;margin:14px 0;overflow-wrap:anywhere}
#deck .solution h2{font-size:clamp(23px,4.7vw,29px);line-height:1.24;overflow-wrap:anywhere}
#deck .example,#deck .solution strong{font-size:clamp(16px,2.7vw,18px);line-height:1.5}
#deck .rating{box-sizing:border-box;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch}
#deck .rating label{box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:6px;min-width:0;min-height:48px;padding:8px 4px;line-height:1.15;white-space:normal;font-size:clamp(14px,2.7vw,16px);touch-action:manipulation}
#deck .rating input{flex:0 0 17px;margin:0;touch-action:manipulation}
#deck .rating label:focus-within{outline:2px solid #154f4c;outline-offset:2px}
#deck .rating label:first-child{border-color:#b66c43;color:#823509}
#deck .rating label:last-child{border-color:#528578;color:#094338}
.pwa-single{padding-bottom:calc(var(--pwa-nav-height) + var(--pwa-bottom) + 32px)!important}
.pwa-single.pwa-single-rated{padding-bottom:calc(var(--pwa-nav-height) + var(--pwa-rating-height) + var(--pwa-bottom) + 40px)!important}
.pwa-single #deck article{min-height:clamp(240px,45vh,420px)}
.pwa-single #deck .rating{position:fixed;z-index:20;left:50%;transform:translateX(-50%);bottom:calc(var(--pwa-nav-height) + var(--pwa-bottom));width:var(--pwa-dock-width);height:var(--pwa-rating-height);margin:0;padding:9px max(12px,env(safe-area-inset-right,0px)) 10px max(12px,env(safe-area-inset-left,0px));border-top:1px solid #d6d3c9;background:#fffdf9;box-shadow:0 -4px 16px #182f3310}
.pwa-single #nav{box-sizing:border-box;position:fixed;z-index:21;left:50%;transform:translateX(-50%);bottom:0;width:var(--pwa-dock-width);height:calc(var(--pwa-nav-height) + var(--pwa-bottom));padding:5px max(8px,env(safe-area-inset-right,0px)) calc(5px + var(--pwa-bottom)) max(8px,env(safe-area-inset-left,0px));display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;background:#f4efe5;border-top:1px solid #d6d3c9;align-items:stretch}
.pwa-single #nav button,.pwa-single #pwa-dock-library{display:flex;align-items:center;justify-content:center;text-align:center;min-width:0;box-sizing:border-box;min-height:44px;padding:4px 2px;margin:0;font:600 clamp(12px,2.5vw,14px)/1.15 system-ui;border-radius:8px;touch-action:manipulation;white-space:normal}
.pwa-single #pwa-dock-library{background:#182f33;color:#fff;text-decoration:none}
.pwa-single #pwa-library-link{display:none!important}
/* When typing, avoid covering the on-screen keyboard or input; controls return on blur. */
@media (pointer:coarse){body.pwa-single:has(.type-input:focus) #deck .rating,body.pwa-single:has(.type-input:focus) #nav{position:static;transform:none;width:100%;height:auto;margin:12px 0;box-shadow:none}body.pwa-single:has(.type-input:focus) #deck .rating{padding:10px 0;background:transparent}body.pwa-single:has(.type-input:focus) #nav{display:grid}}
/* Compact mobile single-card layout: unchanged font sizes, normal document scrolling. */
@media(max-width:600px){
 body.pwa-single #deck article{padding:14px;margin:8px 0 12px}
 body.pwa-single #deck article>b{margin-bottom:3px}
 body.pwa-single #deck .where{min-height:0;margin:3px 0 6px}
 body.pwa-single #deck .question{margin:9px 0;line-height:1.24}
 body.pwa-single #deck .question .example{margin:9px 0 0;line-height:1.4}
 body.pwa-single #deck .solution{margin-top:12px;padding-top:12px}
 body.pwa-single #deck .solution h2{margin:4px 0 8px}
 body.pwa-single #deck .solution .example,body.pwa-single #deck .solution strong{line-height:1.4}
 body.pwa-single #deck article:has(.reveal:checked) .pwn-tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:9px 0 0;align-items:stretch}
 body.pwa-single #deck .pwn-tools button{min-width:0;min-height:44px;padding:7px 5px;white-space:normal;overflow-wrap:anywhere}
 body.pwa-single #deck .pwn-full-label{display:none}
 body.pwa-single #deck .pwn-short-label{display:inline}
 body.pwa-single #pwa-diag{margin:28px 0 8px;font-size:12px!important;color:#536564}
 body.pwa-single #pwa-sync-status{margin:0 0 12px;font-size:12px!important;color:#536564}
}
@media(max-width:360px){#deck .rating label{gap:4px}#deck .rating input{flex-basis:15px;width:15px;height:15px}}
</style>`:'';
const bar='<script src="./dictionary-bridge.js?v=627"></script>'+layout+'<style>#deck{overflow-anchor:none}#deck article{position:relative}body{padding-bottom:90px!important}#pwa-library-link{position:fixed;bottom:calc(10px + env(safe-area-inset-bottom));right:12px;z-index:2147483647;background:#182f33;color:#fff;padding:12px 16px;border-radius:12px;text-decoration:none;font:600 16px system-ui;box-shadow:0 2px 8px #0004}</style><a id="pwa-library-link" href="./index.html?library=1">← Biblioteka</a>';
return /<\/body\s*>/i.test(html)?html.replace(/<\/body\s*>/i,bar+'$&'):html.replace(/<\/html\s*>/i,bar+'$&')}


