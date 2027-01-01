/* Identyfikatory niezależne od HTML, zgodne z istniejącymi zestawami V3. */
(function(root){'use strict';
const groups=[
 {key:'obrona60_all_v2',name:'obrona',ids:['bc4b727c613f211ab67b96f712ea67021a4c99393aae953bf990a108b8e6b2ac','49b8ba5dfe1b7fa87efeeb18350ac31d510e88ab1ecb737b578355ecac0c414c']},
 {key:'killshot76dict_0_v2',name:'kill-shot',ids:['6a5fe068f7a323c1c21e2b8c7ff51d10eda44e7652be9840e20e5c772c230338','6b5d2602c47516f50ada8eb157a7a155e52298238c180c95c7ac45d96172ee91','84ae4775090ef379b508d5c918dd4c07a30be42695780f67ccefbeec4cb9c8ec']},
 {key:'spiegel202701_1000_v3_v2',name:'spiegel-2027-01',ids:['f1890bdee717c1ae24b75ac92efb25b0264ed385056db754894e00ba4c597da1','e88fd916c28c2ef0c5f0a2b770687bcc78ed72845d27986008aa2da20b7cd464']}
];
const hex=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const key=html=>html.match(/\bkey\s*=\s*['"]([^'"]+)['"]/)?.[1]||null;
const norm=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").normalize('NFC').replace(/\s+/gu,' ').trim();
const attr=(s,k)=>s.match(new RegExp('(?:^|\\s)'+k+'=["\']([^"\']+)["\']','i'))?.[1]||'';
const term=(s,cls)=>norm(s.match(new RegExp('<span\\s+class=["\']'+cls+'["\'][^>]*>([\\s\\S]*?)(?=<span\\s+class=["\'](?:gram|example)["\']|</span>)','i'))?.[1]);
async function identify(d){const html=d.html,k=key(html), group=groups.find(g=>g.key===k), explicit=html.match(/<meta\s+name=["']fiszki-deck-id["']\s+content=["']([^"']+)["']/i)?.[1];
 const title=norm(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]).replace(/\s*[·•–-]\s*\d+\s+fiszek.*$/i,'').replace(/\s+v\d+(?:\.\d+)*$/i,'');
 const rows=Array.from(html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/gi));
 let ns=explicit?'explicit:'+explicit:group?'known:'+group.name:k&&title?'v3:'+k+'|'+title:null;
 let anchors=rows.map(([,a,b])=>{const e=attr(a,'data-card-id');if(e)return 'explicit:'+e;const loc=norm(b.match(/<div\s+class=["']where["'][^>]*>([\s\S]*?)<\/div>/i)?.[1]),p=term(b,'forward'),de=term(b,'reverse');if(!p||!de)return null;
 if(group?.name==='obrona'||group?.name==='kill-shot')return loc?'source:'+loc:null;
 if(group?.name==='spiegel-2027-01')return loc?'source:'+loc+'|'+de:null;
 return 'pair:'+loc+'|'+p+'|'+de;});
 let stable=!!ns&&rows.length>0&&anchors.every(Boolean)&&new Set(anchors).size===anchors.length;
 if(!stable){ns='exact:'+d.id;anchors=rows.map((_,i)=>'index:'+i)}
 const deck=await hex('fiszki-deck-65|'+ns),cards=await Promise.all(anchors.map(a=>hex('fiszki-card-65|'+ns+'|'+a)));
 // Only verified identical order variants are allowed to migrate numeric legacy indices.
 const legacy=group?.ids.includes(d.id)?group.ids.slice():[d.id];
 return {version:1,deck,cards,legacy,stable,method:stable?(explicit?'explicit':group?'source':'pair'):'exact'};
}
root.FiszkiIdentity={identify,hex,key};
})(typeof self!=='undefined'?self:globalThis);
