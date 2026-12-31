'use strict';
const prefix='fiszki-pwa:';
// Isolate each trusted deck's localStorage keys. Preserve existing HTML, layout and behavior.
function prepare(d){const boot=`(()=>{const p=${JSON.stringify(prefix+d.id+':')};const proto=Storage.prototype,g=proto.getItem,s=proto.setItem,r=proto.removeItem;proto.getItem=function(k){return g.call(this,p+k)};proto.setItem=function(k,v){return s.call(this,p+k,v)};proto.removeItem=function(k){return r.call(this,p+k)};})();`;
// Known Obrona V3 engine: save navigation state separately and restore it before first display.
let html=d.html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi,(whole,open,t,close)=>{if(!t.includes('const total=3000;')||!t.includes('function restart(shuffle)')||!t.includes('changeMode();el(\'fallback\').hidden=true;'))return whole;
t=t.replace(' stats();\n}',` stats();\n try{localStorage.setItem('pwa_session',JSON.stringify({dir:studying()?'study':dir(),source:el('source').value,scope:el('scope').value,level:el('level').value,mode:el('mode').value,list,pos,ids,typing:el('typing').checked,auto:el('autoNext').checked}));}catch(e){}\n}`);
t=t.replace("changeMode();el('fallback').hidden=true;",`let resume=null;try{resume=JSON.parse(localStorage.getItem('pwa_session')||'null')}catch(e){}\nchangeMode();if(resume){try{el(resume.dir).checked=true;el('source').value=resume.source;el('scope').value=resume.scope;el('level').value=resume.level;el('mode').value=resume.mode;el('typing').checked=!!resume.typing;el('autoNext').checked=!!resume.auto;changeMode();list=!!resume.list;if(Array.isArray(resume.ids)&&resume.ids.every(j=>Number.isInteger(j)&&j>=0&&j<cards.length)){ids=resume.ids;pos=Math.max(0,Math.min(ids.length,Number(resume.pos)||0));if(list&&studying())ids.forEach((j,i)=>cards[j].style.order=i)}render();typing()}catch(e){restart(false)}}el('fallback').hidden=true;`);return open+t+close;});
const bootTag='<script>'+boot+`window.addEventListener('error',function(e){var x=document.getElementById('pwa-error');if(!x){x=document.createElement('p');x.id='pwa-error';x.style.cssText='background:#fff0d9;color:#7a261b;padding:12px;position:relative;z-index:100';(document.body||document.documentElement).prepend(x)}x.textContent='Błąd fiszek: '+e.message;});`+'</'+'script>';
const head=/<head(?:\s[^>]*)?>/i;
if(head.test(html))html=html.replace(head,m=>m+bootTag);else html=html.replace(/<html(?:\s[^>]*)?>/i,m=>m+bootTag);
const bar='<style>body{padding-bottom:90px!important}#pwa-library-link{position:fixed;bottom:calc(10px + env(safe-area-inset-bottom));right:12px;z-index:2147483647;background:#182f33;color:#fff;padding:12px 16px;border-radius:12px;text-decoration:none;font:600 16px system-ui;box-shadow:0 2px 8px #0004}</style><a id="pwa-library-link" href="./index.html?library=1">← Biblioteka</a>';
return /<\/body\s*>/i.test(html)?html.replace(/<\/body\s*>/i,bar+'$&'):html.replace(/<\/html\s*>/i,bar+'$&')}


