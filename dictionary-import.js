'use strict';
(()=>{
 const button=document.getElementById('pwn-import-button'), input=document.getElementById('pwn-import-file'), status=document.getElementById('pwn-import-state');
 if(!button||!input||!status)return;
 let worker=null,busy=false;
 const say=s=>{status.textContent=s};
 function formatNotice(m){const s=m.sources||{},f=m.richSources||{},old=[s.duden&&!f.duden?'Duden':'',s.wikPl&&!f.wikPl?'WikDict PL–DE':'',s.wikDe&&!f.wikDe?'WikDict DE–PL':''].filter(Boolean);return old.length?'\nAby przywrócić oryginalne formatowanie, zaimportuj ponownie: '+old.join(', ')+'.':'';}
 const sourceState=(s={})=>['PWN: '+(s.pwn?s.pwn.toLocaleString('pl-PL'):'brak'),'WikDict PL → DE: '+(s.wikPl?s.wikPl.toLocaleString('pl-PL'):'brak'),'WikDict DE → PL: '+(s.wikDe?s.wikDe.toLocaleString('pl-PL'):'brak'),'Duden DE → DE: '+(s.duden?s.duden.toLocaleString('pl-PL'):'brak'),'WAHRIG DE → DE: '+(s.wahrig?s.wahrig.toLocaleString('pl-PL'):'brak')].join(' · ');
 const idle=()=>{busy=false;button.disabled=false;input.disabled=false};
 function fail(e){idle();say('Błąd słownika: '+(e?.message||e||'Nie można uruchomić silnika. Sprawdź, czy wszystkie pliki aktualizacji są na GitHubie.'));if(worker){worker.terminate();worker=null}}
 function getWorker(){if(worker)return worker;worker=new Worker('./dictionary-worker.js?v=623');worker.onerror=e=>{e.preventDefault();fail(e.message||'Nie udało się wczytać dictionary-worker.js. Odśwież stronę po wgraniu wszystkich plików.')};worker.onmessageerror=()=>fail('Nie można odczytać komunikatu silnika słownika.');worker.onmessage=e=>{const m=e.data;if(m.type==='state'){if(busy&&!m.imported)return;idle();say((m.ready?'Gotowe lokalnie: '+m.count.toLocaleString('pl-PL')+' artykułów. ':'Brak słowników. ')+sourceState(m.sources)+formatNotice(m));button.textContent='Importuj ZIP';}else if(m.type==='import-progress'){say('Importuję '+(m.source||'słownik')+': '+m.done+' / '+m.total+'… Nie zamykaj aplikacji.');}else if(m.type==='import-error'){idle();say('Import nieudany: '+m.error+' Możesz spróbować ponownie.');}};return worker;}
 button.onclick=()=>{if(!busy)input.click()};
 input.onchange=()=>{const file=input.files?.[0];if(!file||busy)return;input.value='';busy=true;button.disabled=true;input.disabled=true;say('Otwieram plik '+file.name+'…');try{const w=getWorker();w.postMessage({type:'cancel'});w.postMessage({type:'import',file});}catch(e){fail(e)}};
 function refresh(){if(busy)return;try{getWorker().postMessage({type:'state'})}catch(e){fail(e)}}
 document.querySelector('a[href^="./dictionary.html"]')?.addEventListener('click',e=>{if(busy){e.preventDefault();say('Import trwa. Otwórz słownik po zakończeniu importu.')}});window.addEventListener('pageshow',refresh);window.addEventListener('focus',refresh);refresh();
})();
