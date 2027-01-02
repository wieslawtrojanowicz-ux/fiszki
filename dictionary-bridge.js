'use strict';
(()=>{
const deck=document.getElementById('deck');if(!deck)return;
const style=document.createElement('style');style.textContent=`
#deck .pwn-tools{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0;align-items:center}
#deck .pwn-tools button,#pwn-selection{font:600 13px/1.2 system-ui;background:#f4efe5;color:#154f4c;border:1px solid #91aaa4;border-radius:8px;min-height:36px;padding:7px 10px;cursor:pointer;touch-action:manipulation;margin:0}
#deck .pwn-short-label{display:none}
#deck .pwn-tools .pwn-answer{display:none}
#deck article:has(.reveal:checked) .pwn-answer,body:has(#study:checked) #deck .pwn-answer{display:inline-block}
#pwn-selection{position:fixed;top:calc(6px + env(safe-area-inset-top,0px));right:8px;z-index:2147483640;box-shadow:0 2px 6px #0003;background:#154f4c;color:white}
#pwn-dialog{box-sizing:border-box;position:fixed;inset:0 auto 0 0;margin:0;border:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;background:#f4f6f5;color:#182f33;z-index:2147483647;overflow:hidden}
#pwn-dialog:not([open]){display:none}#pwn-dialog::backdrop{background:#182f3377}#pwn-dialog iframe{display:block;width:100%;height:100%;border:0} @media(min-width:1000px){#pwn-dialog{inset:0 0 0 auto;width:min(48vw,760px);box-shadow:-5px 0 24px #0003}}
`;
document.head.append(style);
const dlg=document.createElement('dialog');dlg.id='pwn-dialog';dlg.setAttribute('aria-label','Słowniki DE–PL');document.body.append(dlg);let frame=null,returnFocus=null,frameReady=false,returnScroll=null;
function close(){if(dlg.open)dlg.close()}
function requestClose(){if(!dlg.open)return;if(frameReady&&frame?.contentWindow)frame.contentWindow.postMessage({type:'fiszki-pwn-request-close'},location.origin);else close()}
dlg.addEventListener('cancel',e=>{e.preventDefault();requestClose()});
dlg.addEventListener('close',()=>{frame?.remove();frame=null;frameReady=false;const pos=returnScroll;try{returnFocus?.focus({preventScroll:true})}catch(e){}if(pos)window.scrollTo(pos.x,pos.y);returnScroll=null});
dlg.addEventListener('click',e=>{if(e.target!==dlg)return;const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)requestClose()});
window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==frame?.contentWindow)return;if(e.data?.type==='fiszki-pwn-close')close();if(e.data?.type==='fiszki-pwn-ready')frameReady=true});
document.addEventListener('keydown',e=>{if(dlg.open&&(e.key==='Escape'||(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='f'))){e.preventDefault();e.stopImmediatePropagation();requestClose()}},true);
function cardContext(c){
 if(!c)return '';
 const clean=(s,max)=>{const t=String(s||'').replace(/\s+/g,' ').trim();return t.length>max?t.slice(0,max-1)+'…':t};
 const parts=[];
 for(const [lang,cls,sol] of [['PL','forward','reverse'],['DE','reverse','forward']]){
  const n=c.querySelector('.question .'+cls),a=c.querySelector('.solution .'+sol);
  let title='';
  if(n){const copy=n.cloneNode(true);copy.querySelectorAll('.example,.gram,small').forEach(x=>x.remove());title=copy.textContent;}
  title=clean(title||a?.querySelector('h2')?.textContent,200);
  const example=clean(n?.querySelector('.example')?.textContent||a?.querySelector('strong')?.textContent,510);
  const grammar=clean(n?.querySelector('.gram')?.textContent||a?.querySelector('.gram')?.textContent,120);
  if(title)parts.push('Hasło '+lang+': '+title);
  if(example)parts.push('Przykład '+lang+': '+example);
  if(grammar)parts.push('Gramatyka '+lang+': '+grammar);
 }
 return parts.join('\n').slice(0,1800);
}
function open(q,lang,card){if(dlg.open)return;returnFocus=document.activeElement;returnScroll={x:window.scrollX,y:window.scrollY};frame?.remove();frameReady=false;frame=document.createElement('iframe');frame.title='Słowniki DE–PL';const ctx=[document.title,card?.querySelector('b')?.textContent?.trim()].filter(Boolean).join(' · ').slice(0,160);frame.src='./dictionary.html?v=627#'+new URLSearchParams({q:String(q||'').trim().slice(0,160),lang:lang||'',context:ctx,aiContext:cardContext(card)});dlg.append(frame);dlg.showModal()}
const mode=()=>document.getElementById('depl')?.checked?'de':'pl';
function head(c,l){const v=c.querySelector('.question .'+(l==='pl'?'forward':'reverse'));if(!v)return '';const copy=v.cloneNode(true);copy.querySelectorAll('.example,.gram,small').forEach(x=>x.remove());return copy.textContent.trim()}
function add(c){if(c.querySelector('.pwn-tools'))return;const question=c.querySelector('.question');if(!question)return;const tools=document.createElement('div');tools.className='pwn-tools';for(const answer of [false,true]){const b=document.createElement('button');b.type='button';b.className=answer?'pwn-answer':'pwn-front';b.setAttribute('aria-label',answer?'Słowniki · odpowiedź':'Słowniki · hasło');const full=document.createElement('span'),short=document.createElement('span');full.className='pwn-full-label';short.className='pwn-short-label';full.textContent=answer?'📖 Słowniki · odpowiedź':'📖 Słowniki · hasło';short.textContent=answer?'📖 Odpowiedź':'📖 Hasło';b.append(full,short);b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const l=answer?(mode()==='pl'?'de':'pl'):mode();open(head(c,l),l,c)});tools.append(b)}const rating=c.querySelector('.rating');c.insertBefore(tools,rating?.parentElement===c?rating:null)}
function update(){for(const c of deck.children)if(c.matches('article'))add(c)}update();new MutationObserver(update).observe(deck,{childList:true});
// Native long press / text selection remains available. An explicit button opens the selected phrase.
const selButton=document.createElement('button');selButton.type='button';selButton.id='pwn-selection';selButton.hidden=true;selButton.textContent='📖 Słowniki · zaznaczenie';document.body.append(selButton);let chosen=null;
function selection(){const s=window.getSelection();const anchor=s?.anchorNode,el=anchor?.nodeType===1?anchor:anchor?.parentElement;const f=s?.focusNode;const card=el?.closest('article');const q=s?.toString().trim();if(card&&deck.contains(card)&&f&&card.contains(f)&&q&&q.length<=160){let l=el.closest('[lang=de],.question .reverse,.solution .forward')?'de':'pl';chosen={q,l,card};selButton.hidden=false}else{selButton.hidden=true;chosen=null}}
document.addEventListener('selectionchange',selection);selButton.addEventListener('pointerdown',e=>e.preventDefault());selButton.addEventListener('click',e=>{e.stopPropagation();if(chosen)open(chosen.q,chosen.l,chosen.card)});
})();
