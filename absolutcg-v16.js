/* AbsoluTCG V16.0: additive UI. Requires the deployed V15.6.5 index and V15.7.1 dashboard. */
(()=>{'use strict';
const el=id=>document.getElementById(id);
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const words=q=>norm(q).split(' ').filter(Boolean);
const matches=(q,text)=>words(q).every(w=>norm(text).includes(w));
const mobile=/Android|iPhone|iPad/i.test(navigator.userAgent);
const icon=(path)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const paths={dash:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m6 15 4-4 3 2 5-6"/>',cards:'<rect x="8" y="4" width="12" height="16" rx="3"/><path d="m5 7-2 11a2 2 0 0 0 2 2M11 15h6"/><circle cx="14" cy="10" r="2"/>',graded:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M9 6h6m-6 4h6v8H9z"/>',sealed:'<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4m-9 4v10m-5-16 10 4"/>',settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--panel)"/><circle cx="15" cy="12" r="2" fill="var(--panel)"/><circle cx="10" cy="18" r="2" fill="var(--panel)"/>'};
const finger=icon('<path d="M4 11a8 8 0 0 1 16 0m-13 2v-2a5 5 0 0 1 10 0c0 4-1 7-3 10m-4-9a2 2 0 0 1 4 0c0 3-1 6-3 8m0-8c0 3-1 5-3 7m12-5-1 4M4 14l-1 3"/>');
const css=document.createElement('style');css.textContent=`
html.ab-v16{--bg:#0a1220;--panel:#142236;--ink:#edf5fb;--muted:#b0bfd2;--line:#30445b;--accent:#78dfcc}
.ab-v16 body{background:var(--bg)}.ab-v16 header{background:#101d2e;border-color:#263a51}.ab-v16 .panel,.ab-v16 .tile,.ab-v16 .kpi{background:var(--panel);border-color:var(--line);border-radius:14px}.ab-v16 button.p{background:#1b6158;border-color:#469988}.ab-v16 button.p:hover{background:#26786c}.ab-v16 #nav .nav-art{width:32px;height:32px;color:#93d8d1;transform:none}.ab-v16 #nav .nav-art svg{width:24px;height:24px;filter:none}.ab-v16 #nav button.on{background:#1b3b44;border-color:#488078}.ab-v16 .db-history svg{max-height:270px}.ab-v16 .db-track{height:8px}.ab-v16 .db-donut{outline:1px solid #3b526b;outline-offset:4px}.ab-v16 .db-head h2{letter-spacing:-.035em}.ab-v16 .db-barline{grid-template-columns:minmax(0,1fr) minmax(32px,1.2fr) auto}
.ab-v16 #lockScreen{background:radial-gradient(ellipse at 50% 10%,#1d434a 0%,#101f33 42%,#0a1220 85%);padding:14px}
.ab-v16 #lockScreen .lock-card{width:min(415px,100%);padding:clamp(17px,5vw,30px);border-radius:22px;background:#142338;border-color:#38556c}
.ab-v16 #lockScreen .ab-lock-brand{display:flex;gap:13px;align-items:center;color:#f5fbff;font-size:22px;font-weight:800}.ab-lock-brand img{width:54px;height:54px;object-fit:contain}.ab-v16 #lockScreen h2{font-size:20px;margin:14px 0 8px}.ab-v16 #lockScreen #bioUnlock{display:flex;align-items:center;justify-content:center;gap:9px;background:#a0eadc;color:#102c2e;line-height:1.3;margin-top:12px}.ab-v16 #lockScreen #bioUnlock[hidden]{display:none!important}.ab-v16 #bioUnlock svg{width:22px;height:22px;flex:none}.ab-v16 #lockScreen #bioStatus{margin:5px 0;min-height:0}.ab-v16 #lockScreen #pinForm{margin-top:12px}.ab-v16 #lockScreen #pinCode,.ab-v16 #lockScreen #pinConfirm{background:#0e1b2e;color:#f5fbff;border-color:#56758c}.ab-v16 #lockScreen #pinMessage:empty{display:none}.ab-v16 #lockScreen #pinSubmit{margin-top:10px;background:#263f58}.ab-v16 #lockScreen .ab-lock-note{margin:12px 0 0;color:#aebed0}
.ab-set-tools{display:flex;flex-wrap:wrap;gap:8px}.ab-set-tools label{display:flex;flex-direction:column;gap:4px;flex:1 1 145px;min-width:0}.ab-set-tools :is(input,select){width:100%;min-width:0}.ab-v16 #setSel{min-width:0!important;max-width:100%}.ab-v16 #tab-cards .panel .row>*{max-width:100%}
.ab-v16 #cardGrid .tile,.ab-v16 #cardGrid .tile>*{min-width:0;max-width:100%}.ab-v16 #cardGrid .tile .noimg,.ab-v16 #cardGrid .tile .hint,.ab-v16 #cardGrid .tile .tag{overflow-wrap:anywhere}.ab-v16 #cardGrid .qty{flex-wrap:wrap}.ab-v16 #cardGrid .qty button{min-width:28px;min-height:30px}.ab-v16 #cardGrid .tile img{height:auto;width:100%;max-width:100%}.ab-v16 #cardGrid .tile button[data-open]{width:100%}
@media(max-width:600px){.ab-v16 #cardGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ab-v16 #cardGrid .tile{padding:7px}.ab-v16 #tab-cards .panel{padding:10px}.ab-v16 #cardGrid .qty span{min-width:16px}.ab-v16 #lockScreen .lock-card{margin:auto}}
`;
document.head.append(css);document.documentElement.classList.add('ab-v16');
for(const [key,path] of Object.entries(paths)){const art=document.querySelector('#nav [data-tab='+key+'] .nav-art');if(art)art.innerHTML=icon(path)}
const lock=el('lockScreen'),unlock=el('bioUnlock'),form=el('pinForm');
if(lock&&unlock&&form){
 const logo=lock.querySelector('.lock-card>img');if(logo){const brand=document.createElement('div');brand.className='ab-lock-brand';logo.before(brand);brand.append(logo,document.createTextNode('AbsoluTCG'))}
 const status=el('bioStatus');form.before(unlock,status);unlock.innerHTML=finger+'<span>'+ (mobile?'Déverrouiller avec l’empreinte':'Déverrouiller avec Windows Hello')+'</span>';
 const note=lock.querySelector('.lock-card>p:last-child');if(note)note.classList.add('ab-lock-note');
 // Only manage presentation and focus; the existing credential and PIN handlers are untouched.
 const focusBio=()=>{if(lock.hidden||unlock.hidden)return;const active=document.activeElement;if(active===el('pinCode')&&!el('pinCode').value)unlock.focus({preventScroll:true})};
 new MutationObserver(focusBio).observe(lock,{attributes:true,attributeFilter:['hidden']});focusBio();
}
const group=(id)=>{const s=String(id).toLowerCase();if(/^me\d/.test(s))return 'mega';if(/^sv\d/.test(s))return 'sv';if(/^swsh\d/.test(s))return 'swsh';if(/^sm\d/.test(s))return 'sm';if(/^(xy\d|g1$)/.test(s))return 'xy';return 'other'};
const scopes={main:'Séries principales et suivies',owned:'Mes séries suivies / possédées',mega:'Méga-Évolution',sv:'Écarlate et Violet',swsh:'Épée et Bouclier',sm:'Soleil et Lune',xy:'XY',other:'Autres séries',all:'Toutes les séries'};
const sel=el('setSel'),setRow=sel.closest('.row'),tools=document.createElement('div');tools.className='ab-set-tools';tools.innerHTML='<label class="hint">Rechercher une série<input type="search" id="abSetQuery" placeholder="Nom, code ou identifiant"></label><label class="hint">Afficher<select id="abSetScope"></select></label>';
setRow.before(tools);const sq=el('abSetQuery'),scope=el('abSetScope');for(const [id,name] of Object.entries(scopes))scope.add(new Option(name,id));
const mainIds=new Set(['30th','30C-local','cel25','swsh45','swsh12.5','sv03.5','sv04.5','sv06.5','sv08.5','sv10.5','me02.5','g1']);
const suffix=(id,prefix,label)=>{const m=id.match(new RegExp('^'+prefix+'0?(\\d+(?:\\.\\d+)?)$','i'));return m?label+m[1]:''};
function entries(){
 const indexed=new Map((C.sets||[]).map(x=>[x.id,x]));
 for(const [id,d] of Object.entries(C.data||{}))if(!indexed.has(id))indexed.set(id,{id,name:d.name||id});
 const mine=new Set([...U.tracked,...Object.keys(U.owned||{}).filter(k=>U.owned[k]?.q||U.owned[k]?.r).map(k=>k.split('|')[0])]);
 for(const id of new Set([...mine,U.active]))if(id&&!indexed.has(id))indexed.set(id,{id,name:id==='30C-local'?'30ᵉ Anniversaire (local)':id});
 return [...indexed.values()].reverse().map(s=>{const id=String(s.id),d=C.data[id];const code=d?.abbr||suffix(id,'sv','EV')||suffix(id,'me','ME');return {id,name:s.name||id,code,mine:mine.has(id),group:group(id)}});
}
function rebuild(){
 const rows=entries(),value=U.active,q=sq.value.trim(),filter=scope.value;
 const show=s=>q?matches(q,[s.name,s.id,s.code].join(' ')):filter==='all'||(filter==='owned'?s.mine:filter==='main'?s.mine||mainIds.has(s.id)||s.group!=='other':s.group===filter);
 const visible=rows.filter(show),active=rows.find(s=>s.id===value),shown=visible.some(s=>s.id===value);
 sel.replaceChildren();
 const add=(label,a)=>{if(!a.length)return;const g=document.createElement('optgroup');g.label=label;for(const s of a){const code=s.code&&norm(s.code)!==norm(s.name)?' · '+s.code:'';g.append(new Option(s.name+code,s.id))}sel.append(g)};
 if(active&&!shown)add('Série ouverte',[active]);
 add('Suivies / possédées',visible.filter(s=>s.mine));for(const g of ['mega','sv','swsh','sm','xy','other'])add(scopes[g],visible.filter(s=>!s.mine&&s.group===g));
 if(!visible.length){const o=new Option('Aucune série correspondant à la recherche','');o.disabled=true;sel.append(o)}
 if(active)sel.value=value;else if(!visible.length)sel.selectedIndex=-1;
 if(q&&visible.length===1&&visible[0].id!==value){const opt=[...sel.options].find(o=>o.value===visible[0].id);if(opt&&opt.textContent)sel.setAttribute('aria-describedby','abSeriesHint')}
 hint.textContent=q?(visible.length===0?'Aucun résultat. Essaie un nom ou un code plus court.':visible.length+' série(s). Ouvre la liste pour en choisir une.'):'Les séries moins courantes restent dans « Toutes les séries ».';
}
const hint=document.createElement('p');hint.id='abSeriesHint';hint.className='hint';hint.setAttribute('role','status');setRow.after(hint);sel.setAttribute('aria-describedby',hint.id);
sq.addEventListener('input',rebuild);scope.addEventListener('change',rebuild);
sq.addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();const opts=[...sel.options].filter(o=>o.parentElement.label!=='Série ouverte'&&!o.disabled);if(sq.value.trim()&&opts.length===1){sel.value=opts[0].value;sel.dispatchEvent(new Event('change',{bubbles:true}));sq.value='';rebuild()}else sel.focus()});
const oldSelect=renderSetSelect;
renderSetSelect=async function(...args){const result=await oldSelect(...args);rebuild();return result};
// The initial catalogue request may have started before this deferred script loaded.
let ownOptions=false;
const setObserver=new MutationObserver(()=>{if(ownOptions)return;ownOptions=true;rebuild();setObserver.takeRecords();ownOptions=false});
rebuild();setObserver.observe(sel,{childList:true});
const oldCards=renderCards,baseCurrent=currentSet;
function queryCard(q,c,d){
 const raw=q.trim();if(/^0*\d+(?:\s*\/\s*\d+)?$/.test(raw)){const n=raw.split('/')[0];return /^\d+$/.test(String(c.n))&&Number(c.n)===Number(n)}
 const n=String(c.n??'');return matches(raw,[c.name,n,/^\d+$/.test(n)?Number(n):'',d.name,d.abbr,d.id,suffix(d.id,'sv','EV'),suffix(d.id,'me','ME')].join(' '));
}
renderCards=function(){
 const q=el('q'),text=q.value,d=baseCurrent(),rare=el('fRar'),fr=rare.value;if(!d)return oldCards();
 const rs=[...new Set(d.cards.map(c=>c.r).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'fr'));
 const renderSet={...d,cards:d.cards.filter(c=>!text.trim()||queryCard(text,c,d)).map(c=>typeof c.n==='string'&&typeof c.name==='string'?c:{...c,n:String(c.n??''),name:String(c.name??'')})};
 currentSet=()=>renderSet;q.value='';
 try{oldCards()}finally{currentSet=baseCurrent;q.value=text;
  rare.replaceChildren(new Option('Toutes raretés',''),new Option('★ Hors communes / rares','__hi'),...rs.map(r=>new Option(r,r)));rare.value=[...rare.options].some(o=>o.value===fr)?fr:'';
 }
 if(text.trim())el('setInfo').textContent=lastKeys.length?lastKeys.length+' résultat(s) dans '+d.name:'Aucun résultat dans '+d.name+'. Vérifie le numéro ou les filtres.';
};
const oldSealed=renderSealed;
renderSealed=function(){
 const q=el('sQ'),text=q.value;if(!text.trim())return oldSealed();
 const all=U.sealed,ty=el('sType'),se=el('sSer'),a=ty.value,b=se.value;
 const types=S_TYPES.filter(x=>all.some(t=>(t.type||'Autre')===x));
 const series=[...new Set(all.map(x=>x.ep||'Sans série'))].sort((x,y)=>x.localeCompare(y,'fr'));
 U.sealed=all.filter(x=>matches(text,[x.name,x.ep,x.type,x.tid].join(' ')));q.value='';
 try{oldSealed()}finally{U.sealed=all;q.value=text;
  ty.replaceChildren(new Option('Tous les types',''),...types.map(x=>new Option(x,x)));ty.value=a;
  se.replaceChildren(new Option('Toutes les séries',''),...series.map(x=>new Option(x,x)));se.value=b;
 }
 if(!el('sealedGrid').querySelector('.stile'))el('sealedGrid').innerHTML='<div class="panel hint">Aucun produit ne correspond à la recherche et aux filtres.</div>';
};
// The existing listeners captured earlier renderers; route input to the enhanced renderer once.
for(const [ids,fn] of [[['q','fRar','fOwn','fSort'],renderCards],[['sQ','sType','sSer','sSort'],renderSealed]])for(const id of ids){const input=el(id);input.addEventListener(input.type==='search'?'input':'change',e=>{e.stopImmediatePropagation();fn()},true)}
function resetControl(input,ids,fn){const b=document.createElement('button');b.type='button';b.className='s';b.textContent='Réinitialiser';b.addEventListener('click',()=>{for(const id of ids)el(id).value='';fn()});input.parentElement.append(b)}
resetControl(el('q'),['q','fRar','fOwn'],renderCards);resetControl(el('sQ'),['sQ','sType','sSer'],renderSealed);
// Keep the installed app's existing version marker unchanged; expose enhancement build in Settings.
const h=document.querySelector('#tab-settings .ab-settings-head');if(h){const b=document.createElement('small');b.className='hint';b.textContent='Interface V16.0';h.append(b)}
})();
