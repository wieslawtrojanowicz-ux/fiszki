"use strict";
const $=id=>document.getElementById(id);let size=17,navHistory=[],seq=0,ready=false,importing=false,lastSearch=null;
function formatNotice(m){const s=m.sources||{},f=m.richSources||{},old=[s.duden&&!f.duden?'Duden':'',s.wikPl&&!f.wikPl?'WikDict PL–DE':'',s.wikDe&&!f.wikDe?'WikDict DE–PL':''].filter(Boolean);return old.length?'\nAby przywrócić oryginalne formatowanie, zaimportuj ponownie: '+old.join(', ')+'.':'';}
function sourceState(s={}){return ['PWN: '+(s.pwn?s.pwn.toLocaleString('pl-PL'):'brak'),'WikDict PL → DE: '+(s.wikPl?s.wikPl.toLocaleString('pl-PL'):'brak'),'WikDict DE → PL: '+(s.wikDe?s.wikDe.toLocaleString('pl-PL'):'brak'),'Duden DE → DE: '+(s.duden?s.duden.toLocaleString('pl-PL'):'brak'),'WAHRIG DE → DE: '+(s.wahrig?s.wahrig.toLocaleString('pl-PL'):'brak')].join('\n')}
try{$('source').value=localStorage.getItem('dict:source')||'all';$('priority').value=localStorage.getItem('dict:priority')||'pwn'}catch(_){};if(!$('source').value)$('source').value='all';if(!$('priority').value)$('priority').value='pwn';
let worker;try{worker=new Worker('./dictionary-worker.js?v=623')}catch(e){$('dictState').textContent='Nie można uruchomić silnika słownika: '+e.message;throw e}
$('dictPick').onclick=()=>$('dictFile').click();
function el(p,t,v){const a=document.createElement(t);a.textContent=v||'';p.appendChild(a);return a}
function choice(v,fn){const b=el($('choices'),'button',v);b.type='button';b.onclick=fn;return b}
function updateBackBtn(){$('backBtn').disabled=!navHistory.length;$('histInfo').textContent=navHistory.length?'Historia: '+navHistory.length:''}
function navigateTo(word,modeOverride,langOverride){if(lastSearch&&(lastSearch.q!==word||langOverride!==undefined&&lastSearch.lang!==langOverride))navHistory.push(lastSearch);if(modeOverride)$('mode').value=modeOverride;if(langOverride!==undefined)$('lang').value=langOverride;$('q').value=word;run(false)}
$('backBtn').onclick=()=>{const v=navHistory.pop();if(!v)return;$('q').value=v.q;$('lang').value=v.lang;$('mode').value=v.mode;if(v.source)$('source').value=v.source;run(false)};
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

// Buduje klikalne słowa z podświetleniem wszystkich dopasowanych form odmienionych i całych fraz (w tym wyrazów 1-literowych)
function appendInteractiveText(container, text, highlightRegex) {
  var cleanText = normalizePwnText(text);
  var tokenRegex = /([\p{L}\p{M}-]+|[^\p{L}\p{M}-]+)/gu;
  var m;

  var hlRanges = [];
  if (highlightRegex) {
    highlightRegex.lastIndex = 0;
    var hm;
    while ((hm = highlightRegex.exec(cleanText)) !== null) {
      var startIdx = hm.index + (hm[1] ? hm[1].length : 0);
      var endIdx = startIdx + hm[2].length;
      hlRanges.push([startIdx, endIdx]);
    }
  }

  function isHighlighted(start, end) {
    for (var r = 0; r < hlRanges.length; r++) {
      if (start < hlRanges[r][1] && end > hlRanges[r][0]) return true;
    }
    return false;
  }

  while ((m = tokenRegex.exec(cleanText)) !== null) {
    var tok = m[0];
    var tokStart = m.index;
    var tokEnd = tokStart + tok.length;
    var isWord = /^[\p{L}\p{M}-]+$/u.test(tok);
    var hl = isHighlighted(tokStart, tokEnd);

    if (isWord) {
      var span = document.createElement('span');
      span.className = 'w-link';
      span.title = 'Kliknij, aby otworzyć hasło: ' + tok;
      (function(clickedWord) {
        span.onclick = function() {
          navigateTo(clickedWord, 'headword', '');
        };
      })(tok);

      if (hl) {
        var mk = document.createElement('mark');
        mk.textContent = tok;
        span.appendChild(mk);
      } else {
        span.textContent = tok;
      }
      container.appendChild(span);
    } else {
      if (hl) {
        var mk2 = document.createElement('mark');
        mk2.textContent = tok;
        container.appendChild(mk2);
      } else {
        container.appendChild(document.createTextNode(tok));
      }
    }
  }
}

// Source markup is data, never inserted into innerHTML or executed.
function renderRich(parent, raw, source, highlightRegex) {
  const root=el(parent,'div','');root.className='rich-article rich-'+(source==='duden'?'duden':source==='wahrig'?'wahrig':'wik');
  const allowed=new Set(['div','p','span','font','b','strong','i','em','u','sup','sub','br','ol','ul','li','a']);
  const colors=new Set(['black','blue','darkblue','darkred','indianred','sienna','crimson','darkgoldenrod','forestgreen','green','red','gray','grey','darkorange','indigo']);
  const skip=new Set(['script','style','iframe','object','embed','svg','math','template','var','textarea','select','button','form','audio','video','noscript']);
  const stack=[{tag:'',node:root}], ignored=[];
  function decode(value){return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,k)=>{if(k[0]==='#'){const x=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):parseInt(k.slice(1),10);return x>0&&x<=0x10ffff&&!(x>=0xd800&&x<=0xdfff)?String.fromCodePoint(x):'�'}return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}[k.toLowerCase()]??m})}
  function textPart(value){if(value&&!ignored.length)appendInteractiveText(stack[stack.length-1].node,decode(value),highlightRegex);}
  function attr(s,key){const rx=new RegExp('(?:^|\\s)'+key+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'=<>`]+))','i'),m=rx.exec(s);return m?(m[1]??m[2]??m[3]):'';}
  const tags=/<!--[\s\S]*?-->|<\/?[a-z][^<>]*>/gi;let cursor=0,m;
  while((m=tags.exec(raw))!==null){textPart(raw.slice(cursor,m.index));cursor=tags.lastIndex;const token=m[0],parts=/^<(\/?)([a-z][\w:-]*)([\s\S]*?)>$/i.exec(token);if(!parts)continue;const closing=!!parts[1],tag=parts[2].toLowerCase(),attrs=parts[3],single=/\/\s*>$/.test(token)||['br','img','hr','input','meta','link','source','area','base','col','wbr','embed','param'].includes(tag);
    if(ignored.length){if(closing&&ignored[ignored.length-1]===tag)ignored.pop();else if(!closing&&!single&&skip.has(tag))ignored.push(tag);continue;}
    if(skip.has(tag)){if(!closing&&!single)ignored.push(tag);continue;}
    if(!allowed.has(tag))continue;
    if(closing){for(let i=stack.length-1;i>0;i--)if(stack[i].tag===tag){stack.length=i;break;}continue;}
    const node=document.createElement(tag==='font'||tag==='a'?'span':tag);
    const color=attr(attrs,'color').trim().toLowerCase();if(colors.has(color)||/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color))node.style.color=color;
    if(tag==='div'||tag==='p'){const indent=/(?:^|;)\s*margin-left\s*:\s*([012])em\s*(?:;|$)/i.exec(attr(attrs,'style'));if(indent)node.style.marginInlineStart=indent[1]+'em';}
    stack[stack.length-1].node.appendChild(node);if(!single)stack.push({tag,node});
  }
  textPart(raw.slice(cursor));
  if(source==='duden')for(const div of root.querySelectorAll('div'))if(div.textContent.trim()==='\\')div.replaceChildren(document.createElement('br'));
}

function render(r, highlightRegex) {
  var a = el($('out'), 'article'),
      v = normalizePwnText(r[1][1]),
      k = r[3];

  var badgeText = (r[4]==='wahrig'?'WAHRIG.digital':r[4]==='duden'?'Duden 2012':r[4]==='wik'?'WikDict':'PWN 2010')+' · '+(['duden','wahrig'].includes(r[4])?'DE → DE':r[0] === 'pl' ? 'PL → DE' : 'DE → PL') +
    (r[2] === 'fulltext' ? '   ·   TRAFIENIE W TREŚCI' : (r[2] ? '   ·   FORMA PODSTAWOWA' : '   ·   HASŁO'));
  var meta=el(a,'div','');meta.className='art-meta';el(meta, 'small', badgeText);

  var headWrap = document.createElement('div');
  headWrap.className = 'art-head';
  var h2 = el(headWrap, 'h2', '');
  h2.lang=r[0]==='pl'?'pl':'de';
  appendInteractiveText(h2, normalizePwnText(r[1][0]), highlightRegex);

  var copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'copy-btn';
  copyBtn.textContent = '📋 Kopiuj';
  copyBtn.setAttribute('aria-label','Kopiuj hasło');
  copyBtn.onclick = async function() {
    try {
      if(navigator.clipboard) await navigator.clipboard.writeText(r[1][0]);
      else throw Error('Brak dostępu do schowka');
      copyBtn.textContent='✓ Skopiowano';
    } catch(e) {
      const field=document.createElement('textarea');field.value=r[1][0];field.style.cssText='position:fixed;left:0;top:0;opacity:0';document.body.append(field);
      field.focus();field.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}field.remove();
      copyBtn.textContent=ok?'✓ Skopiowano':'Nie skopiowano';
    }
    setTimeout(()=>{copyBtn.textContent='📋 Kopiuj'},1400);
  };
  meta.appendChild(copyBtn);
  a.appendChild(headWrap);
  el(a, 'hr');
  if(['duden','wik','wahrig'].includes(r[4])&&typeof r[1][2]==='string'&&r[1][2]){renderRich(a,r[1][2],r[4],highlightRegex);return;}

  v.split(/\n+/).forEach(function(line) {
    if (!line) return;
    var p = el(a, 'p'),
        n = line.match(/^(\d+\.\s*|•\s*)/);
    var start = n ? n[0] : (line.indexOf(k) === 0 ? k : '');
    if (start) {
      var st = el(p, 'strong', start);
      st.className = 'lead';
    }
    appendInteractiveText(p, line.slice(start.length), highlightRegex);
  });
}


function controls(){for(const id of ['q','lang'])$(id).disabled=importing;for(const id of ['mode','ftQuickBtn','source','priority'])$(id).disabled=importing||!ready;$('search').querySelector('[type=submit]').disabled=importing||!ready;$('dictFile').disabled=importing;$('dictPick').disabled=importing;}
function run(history=true){const raw=$('q').value.trim(), lang=$('lang').value, mode=$('mode').value, source=$('source').value, priority=$('priority').value;
 if(!ready||importing)return; if(history&&lastSearch&&lastSearch.q!==raw)navHistory.push(lastSearch);lastSearch={q:raw,lang,mode,source};if(raw)try{sessionStorage.setItem('pwn:last-query',JSON.stringify(lastSearch))}catch(_){}updateBackBtn();
 const id=++seq;$('choices').replaceChildren();$('out').replaceChildren();$('formsInfo').style.display='none';window.scrollTo(0,0);
 if(!raw){worker.postMessage({type:'cancel',id});$('dictCancel').hidden=true;$('status').textContent='Wpisz hasło lub frazę.';return;}
 $('status').textContent='Szukam…';$('dictCancel').hidden=false;worker.postMessage({type:'search',id,raw,lang,mode,source,priority});}
$('search').onsubmit=e=>{e.preventDefault();run()};$('ftQuickBtn').onclick=()=>{$('mode').value='fulltext';run()};$('lang').onchange=()=>{if($('lang').value==='pl'&&['duden','wahrig'].includes($('source').value))$('source').value='all';run(false)};$('mode').onchange=()=>run(false);$('source').onchange=()=>{if(['duden','wahrig'].includes($('source').value))$('lang').value='de';try{localStorage.setItem('dict:source',$('source').value)}catch(_){}run(false)};$('priority').onchange=()=>{try{localStorage.setItem('dict:priority',$('priority').value)}catch(_){}run(false)};
const measure=document.createElement('canvas').getContext('2d');
function fitHeadings(){for(const h of $('out').querySelectorAll('h2')){h.style.fontSize='';const base=parseFloat(getComputedStyle(h).fontSize), width=h.clientWidth;if(!width||!measure)continue;const cs=getComputedStyle(h);measure.font=`${cs.fontWeight} ${base}px ${cs.fontFamily}`;const longest=Math.max(0,...h.textContent.split(/\s+/).map(w=>measure.measureText(w).width));if(longest>width-2)h.style.fontSize=Math.max(Math.min(base,16),Math.floor(base*(width-2)/longest))+'px';}}
function setSize(value){size=value;$('out').style.fontSize=size+'px';$('out').style.setProperty('--dict-size',size+'px');fitHeadings()}
$('minus').onclick=()=>setSize(Math.max(13,size-1));$('plus').onclick=()=>setSize(Math.min(32,size+1));
function bottomSize(){document.body.style.setProperty('--pwn-bottom-height',($('dict-bottom').offsetHeight+12)+'px')}
let lastOutWidth=0;if(window.ResizeObserver){new ResizeObserver(entries=>{const w=entries[0].contentRect.width;if(w!==lastOutWidth){lastOutWidth=w;fitHeadings()}}).observe($('out'));new ResizeObserver(bottomSize).observe($('dict-bottom'))}window.addEventListener('resize',()=>{fitHeadings();bottomSize()});bottomSize();
$('dictCancel').onclick=()=>{worker.postMessage({type:'cancel',id:++seq});$('dictCancel').hidden=true;$('status').textContent='Wyszukiwanie przerwane.'};
$('dictManage').onclick=()=>{$('dictImport').hidden=!$('dictImport').hidden};
const embedded=window.parent!==window;
let closing=false;
function closeDictionary(){if(closing)return;if(importing&&!confirm('Przerwać import słownika?'))return;closing=true;if(embedded)window.parent.postMessage({type:'fiszki-pwn-close'},location.origin);else location.href='./index.html?library=1'}
$('dictClose').onclick=()=>closeDictionary();$('dictReturn').onclick=()=>closeDictionary();
if(!embedded){$('dictReturn').textContent='Wróć do biblioteki';$('dictClose').setAttribute('aria-label','Wróć do biblioteki')}
window.addEventListener('message',e=>{if(embedded&&e.origin===location.origin&&e.source===window.parent&&e.data?.type==='fiszki-pwn-request-close')closeDictionary()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'||(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='f')){e.preventDefault();e.stopPropagation();closeDictionary()}});
// Gest wyłącznie świadomy: przy wewnętrznej lewej krawędzi lub na nagłówku.
let gesture=null;const blocked='button,input,select,textarea,a,[contenteditable],.w-link';
document.addEventListener('touchstart',e=>{gesture=null;if(e.touches.length!==1||e.target.closest(blocked)||window.getSelection()?.toString())return;const t=e.touches[0],grip=!!e.target.closest('#dictGrip'),edge=t.clientX>=8&&t.clientX<=30;if(grip||edge)gesture={x:t.clientX,y:t.clientY,grip,edge}}, {passive:true});
document.addEventListener('touchmove',e=>{if(e.touches.length!==1)gesture=null}, {passive:true});
document.addEventListener('touchcancel',()=>gesture=null,{passive:true});
document.addEventListener('touchend',e=>{const g=gesture;gesture=null;if(!g||!e.changedTouches.length||window.getSelection()?.toString())return;const t=e.changedTouches[0],dx=t.clientX-g.x,dy=t.clientY-g.y;if((g.edge&&dx>85&&Math.abs(dy)<dx*.45)||(g.grip&&dy>75&&Math.abs(dx)<dy*.45))closeDictionary()}, {passive:true});

$('dictFile').onchange=e=>{const file=e.target.files[0];if(!file)return;importing=true;controls();worker.postMessage({type:'cancel',id:++seq});$('dictCancel').hidden=true;$('dictState').textContent='Importuję…';worker.postMessage({type:'import',file});e.target.value=''};
worker.onmessage=e=>{const m=e.data;
 if(m.type==='state'){if(importing&&!m.imported)return;ready=!!m.ready;importing=false;controls();$('dictState').textContent=(ready?'Gotowe lokalnie · '+m.count.toLocaleString('pl-PL')+' artykułów.':'Brak słowników. Wybierz ZIP.')+'\n'+sourceState(m.sources)+formatNotice(m);$('dictImport').hidden=ready;$('dictManage').hidden=!ready;if(ready)run(false);return}
 if(m.type==='import-progress'){$('dictState').textContent='Import '+(m.source||'słownika')+': '+m.done+' / '+m.total+'…';return}
 if(m.type==='import-error'){importing=false;controls();$('dictState').textContent='Import nieudany: '+m.error;return}
 if(m.id!==seq)return;
 if(m.type==='progress'){$('status').textContent=m.text;return}
 $('dictCancel').hidden=true;
 if(m.type==='error'){$('status').textContent='Błąd: '+m.error;return}
 if(m.type==='results'){const r=m.rows||[];$('status').textContent=r.length?'Liczba artykułów: '+m.total+(m.sourceTotals?' · PWN: '+m.sourceTotals.pwn+' · WikDict: '+m.sourceTotals.wik+' · Duden: '+m.sourceTotals.duden+' · WAHRIG: '+(m.sourceTotals.wahrig||0):'')+(m.total>r.length?' · pokazano '+r.length:''):'Brak wyników dla „'+$('q').value+'”.';
 let rx=null;if(m.forms?.length){$('formsInfo').style.display='block';$('formsInfo').textContent='Uwzględnione formy: '+m.forms.slice(0,18).join(', ')+(m.forms.length>18?'… ('+m.forms.length+')':'');rx=m.groups?.length>1?buildPhraseRegex(m.groups):buildFormsRegex(m.forms)}
 r.forEach(x=>render(x,rx));fitHeadings();if(!r.length&&$('source').value!=='all')choice('Szukaj we wszystkich słownikach',()=>{$('source').value='all';run(false)});if(!r.length&&$('lang').value)choice('Szukaj w obu kierunkach',()=>{$('lang').value='';run(false)});if(!r.length&&$('mode').value==='headword'){choice('Szukaj w treści (z odmianami)',()=>{$('mode').value='fulltext';run(false)});(m.suggestions||[]).forEach(s=>choice(s,()=>navigateTo(s,'headword')))}}};
worker.onerror=e=>{$('dictImport').hidden=false;$('dictState').textContent='Nie można uruchomić słownika: '+(e.message||'Sprawdź, czy wszystkie pliki aktualizacji zostały wgrane na GitHub. Odśwież aplikację.');$('status').textContent=$('dictState').textContent;importing=false;controls()};
const params=new URLSearchParams(location.hash.slice(1)||location.search.slice(1));let previous={};try{previous=JSON.parse(sessionStorage.getItem('pwn:last-query')||'{}')}catch(_){};const explicit=params.has('q'), initialLang=explicit?params.get('lang'):previous.lang;$('q').value=String(explicit?params.get('q')||'':previous.q||'').slice(0,160);$('lang').value=['pl','de'].includes(initialLang)?initialLang:'';if(['duden','wahrig'].includes($('source').value)){if(initialLang==='pl')$('source').value='all';else $('lang').value='de'}if(!explicit&&previous.mode==='fulltext')$('mode').value='fulltext';if(embedded){$('dict-bottom-context').textContent=params.get('context')||'Powrót do aktualnej fiszki';window.parent.postMessage({type:'fiszki-pwn-ready'},location.origin)}
controls();updateBackBtn();worker.postMessage({type:'state'});
