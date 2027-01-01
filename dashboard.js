/* AbsoluTCG V16.2 dashboard and interface. No pricing or Drive changes. */
(()=>{'use strict';
const COLORS={cards:'#79b8df',sealed:'#bba4e7',graded:'#e6c77b'};
const LABELS={cards:'Cartes',sealed:'Scellés',graded:'Gradées'};
let days=30;
const E=id=>document.getElementById(id);
const safe=n=>Number.isFinite(Number(n))?Number(n):0;
 const hidden=()=>document.documentElement.classList.contains('ab-private-view');
 const money=n=>hidden()&&n!=null&&Number.isFinite(Number(n))?'•••• €':eur(n);
const meta={c:['Cartes','Par série','#79b8df'],g:['Gradées','Par société de gradation','#e6c77b'],s:['Scellés','Par type de produit','#bba4e7']};
function rows(){
 const out={c:[],g:[],s:[]};let missing=0;
 for(const [id,o] of Object.entries(U.owned||{})){
  const [sid,n]=id.split('|'),d=C.data[sid]||(sid==='30C-local'?fallbackSet():null),c=d?.cards.find(x=>String(x.n)===n);
  const vp=abVarParts(id);if(vp){if(o.q>0){const v=c?abVarValue(id,c).v:null;if(!Number.isFinite(v))missing+=o.q;else out.c.push({id:vp.base,name:c.name+' ('+abVarLabel(vp)+')',v,qty:o.q,group:d.name||sid})}continue}
  for(const k of ['q','r'])if(o[k]>0){const v=c?cote(sid,c,k==='r').v:null;if(!Number.isFinite(v)){missing+=o[k];continue}out.c.push({id,name:c.name+(k==='r'?' (reverse)':''),v,qty:o[k],group:d.name||sid});}
 }
 for(const [k,items] of [['g',U.graded],['s',U.sealed]])for(const x of items){const v=k==='g'?manualVal(x):sVal(x),qty=k==='g'?1:x.qty||1;if(!Number.isFinite(v)){missing+=qty;continue}out[k].push({id:x.id,name:x.name,v,qty,group:k==='g'?x.co||'Non renseignée':x.type||'Autre'});}
 return {out,missing};
}
window.renderDashboardV16=function(){
 const {out,missing}=rows();
 const top=Object.entries(meta).map(([k,[name]])=>`<section class="panel"><h3>Top 5 · ${name}</h3>${out[k].slice().sort((a,b)=>b.v-a.v).slice(0,5).map((x,i)=>`<button type="button" class="ab-rank s" data-ab-evolution="${k}" data-ab-id="${esc(x.id)}"><small>${i+1}</small><span>${esc(x.name)}<br><small>${esc(x.group)}</small></span><strong>${money(x.v)}</strong></button>`).join('')||'<p class="hint">Aucun article coté.</p>'}</section>`).join('');
 const splits=Object.entries(meta).map(([k,[,title,color]])=>{const by=new Map();for(const x of out[k])by.set(x.group,(by.get(x.group)||0)+x.v*x.qty);const a=[...by].sort((a,b)=>b[1]-a[1]);const max=a[0]?.[1]||1;
 const block=items=>items.map(([n,v])=>`<div class="ab-break-row"><span>${esc(n)}</span><b>${money(v)}</b><div class="db-track" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,v/max*100))}%;background:${color}"></i></div></div>`).join('');
 return `<section class="panel"><h3>${title}</h3><div class="ab-breakdown">${block(a.slice(0,8))||'<p class="hint">Aucune valeur renseignée.</p>'}</div>${a.length>8?`<details><summary>Autres groupes</summary><div class="ab-breakdown">${block(a.slice(8))}</div></details>`:''}</section>`;}).join('');
 E('abHome').innerHTML=`<div class="ab-home-grid">${top}</div><div class="ab-home-grid">${splits}</div>${missing?'<p class="hint">Les exemplaires sans cote ou sans fiche catalogue sont exclus des classements et des répartitions.</p>':''}`;
};
function evolution(kind,id){
 const from=(a,label)=>({label,points:(a||[]).map(x=>Array.isArray(x)?{t:x[0],v:x[1]}:{t:x.at||x.d,v:x.v})});
 let name,groups;
 if(kind==='c'){
  const [sid,n]=id.split('|'),d=C.data[sid]||(sid==='30C-local'?fallbackSet():null),c=d?.cards.find(x=>String(x.n)===n),o=U.owned[id];if(!c)return;
  name=c.name+' · '+n;const mh=[...(o?.ovHistory||[])];if(o?.ovD&&o.ov!=null&&!mh.some(x=>x.at===o.ovD&&x.v===o.ov))mh.push({at:o.ovD,v:o.ov});
  groups=[from(d.fh?.[c.id],'Relevés FR NM (bruts)'),from(d.ph?.[c.id],'Relevés Cardmarket (toutes langues)'),from(mh,'Cotes manuelles'),from(U.obs.filter(x=>x.k===id).map(x=>({d:x.d,v:x.p})),'Relevés personnels')];
 }else{
  const x=(kind==='g'?U.graded:U.sealed).find(x=>x.id===id);if(!x)return;name=x.name;
  groups=[from([...(x.archivedH||[]),...(x.h||[])],'Cotes manuelles')];
  if(kind==='s')groups.push(from(x.ah?.filter(x=>x[2]),'Relevés FR (bruts)'),from(x.ah?.filter(x=>!x[2]),'Relevés toutes langues (bruts)'));
 }
 const d=E('abEvolution');E('abEvolutionTitle').textContent=name;const source=E('abEvolutionSource');
 groups=groups.map(g=>({...g,points:g.points.filter(x=>x.t&&Number.isFinite(Date.parse(x.t))&&Number.isFinite(x.v)).sort((a,b)=>Date.parse(a.t)-Date.parse(b.t))})).filter(g=>g.points.length);
 source.replaceChildren(...groups.map((g,i)=>new Option(g.label,i)));source.parentElement.hidden=groups.length<2;
 const format=t=>String(t).includes('T')?new Date(t).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):new Date(t).toLocaleDateString('fr-FR',{timeZone:'UTC'});
 function draw(){
  E('abEvolutionLabel').textContent=groups[+source.value]?.label||'';const a=groups[+source.value]?.points||[];const box=E('abEvolutionPlot');
  if(!a.length){box.innerHTML='<p class="hint">Aucun relevé enregistré pour cet article.</p>';return;}
  let plot='<p class="hint">Un seul relevé. La courbe apparaîtra à la prochaine saisie ou actualisation.</p>';
  if(a.length>1){const t0=Date.parse(a[0].t),t1=Date.parse(a.at(-1).t),vs=a.map(x=>x.v),min=Math.min(...vs),max=Math.max(...vs);const x=(p,i)=>64+310*(t1===t0?i/(a.length-1):(Date.parse(p.t)-t0)/(t1-t0)),y=v=>max===min?75:132-110*(v-min)/(max-min);
   plot=`<svg class="ab-hist-chart" viewBox="0 0 390 155" role="img" aria-label="Évolution de la cote unitaire"><path d="M64 18v114h310" fill="none" stroke="#55768c"/><text x="2" y="24">${esc(eur(max))}</text>${min!==max?`<text x="2" y="134">${esc(eur(min))}</text>`:''}<polyline fill="none" stroke="#81dec9" stroke-width="2.5" points="${a.map((p,i)=>x(p,i)+','+y(p.v)).join(' ')}"/>${a.map((p,i)=>`<circle cx="${x(p,i)}" cy="${y(p.v)}" r="2.5" fill="#81dec9"><title>${esc(format(p.t)+' : '+eur(p.v))}</title></circle>`).join('')}</svg>`;
  }
  box.innerHTML=plot+'<div class="ab-hist-table"><table><thead><tr><th>Date</th><th>Cote unitaire</th></tr></thead><tbody>'+a.slice().reverse().map(p=>`<tr><td>${esc(format(p.t))}</td><td>${eur(p.v)}</td></tr>`).join('')+'</tbody></table></div>';
 }
 source.onchange=draw;draw();if(!d.open)d.showModal();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ab-evolution]');if(b)evolution(b.dataset.abEvolution,b.dataset.abId)});

// UI-only upgrade on top of the deployed V15.6.5 index.
const css=document.createElement('style');
css.textContent=`
:root{--bg:#0d1524;--panel:#162235;--line:#2c3d54;--accent:#8bd5dc}
body{background:var(--bg)}header{background:#121f32;border-color:#26364b;box-shadow:none}
#nav{background:#101c2def;gap:4px;padding:5px;box-shadow:0 4px 14px #0002}
#nav button{padding:8px 5px}#nav .nav-art{box-shadow:none;background:transparent;border:0}
.panel,.kpi,.tile{background:#162235;border-color:#2b3b51;box-shadow:none}
.kpi strong{font-variant-numeric:tabular-nums}.db-kpis .kpi{gap:5px}
.db-head{margin-bottom:12px}.db-head h2{letter-spacing:-.025em}
#abToggleValue{padding:7px;min-width:38px;height:38px;display:inline-grid;place-items:center;background:#20354b;color:#bceaf0}
#abToggleValue svg{width:19px;height:19px}#abToggleValue .ab-eye-slash{display:none}#abToggleValue[aria-pressed=true] .ab-eye-slash{display:block}
.ab-value-head{display:flex;gap:4px;align-items:center;justify-content:space-between}
#abValuePlaceholder,#nav [data-tab=analysis],#dbToAnalysis,#dbExtMore{display:none!important}
.ab-private-view #tab-analysis .kpi:has(:is(#anValue,#anGain,#anBuy)) strong{visibility:hidden}
.ab-private-view #tab-analysis :is(#anSplit,#anBars),.ab-private-view #tab-analysis #anRows td:nth-child(n+5){visibility:hidden}
.ab-settings-head{margin:6px 0 12px}.ab-settings-head h2{font-size:24px;margin-bottom:3px}
.ab-settings-main{display:grid;gap:10px;grid-template-columns:repeat(2,minmax(0,1fr))}.ab-settings-main>.panel{margin-top:0;min-width:0}.ab-full{grid-column:1/-1}
#abSettingsAdvanced>summary,.ab-setting-drawer>summary{cursor:pointer;font-weight:650;padding:4px;line-height:1.5}
#abSettingsAdvanced .ab-setting-drawer{margin-top:10px}.ab-setting-drawer .panel{box-shadow:none}
#tab-settings input[type=file]{max-width:100%}
@media(max-width:600px){.ab-settings-main{grid-template-columns:minmax(0,1fr)}#nav button{font-size:10px}.db-kpis .kpi{min-width:0}#abToggleValue{min-width:34px;height:34px;padding:6px}}
`;
document.head.append(css);
const eye=E('abToggleValue');
if(eye&&typeof abApplyVisibility==='function'){
 const head=document.createElement('div');head.className='ab-value-head';
 const total=E('kTotal'),label=total?.parentElement?.querySelector('small');
 if(label){label.before(head);head.append(label,eye)}
 eye.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/><path class="ab-eye-slash" d="M4 4l16 16"/></svg>';
 abApplyVisibility=()=>{
  document.documentElement.classList.remove('ab-hide-value');
  document.documentElement.classList.toggle('ab-private-view',abHideValue);
  eye.setAttribute('aria-pressed',String(abHideValue));
  eye.title=abHideValue?'Afficher les montants':'Masquer les montants';
  eye.setAttribute('aria-label',eye.title);
 };
 // Read and persist explicitly rather than depending on the previous index click handler.
 const privacyKey='absolutcg_hide_collection_value_v1';
 try{abHideValue=localStorage.getItem(privacyKey)==='1'}catch(e){console.warn('Privacy preference unavailable',e)}
 eye.onclick=()=>{
  abHideValue=!abHideValue;
  try{localStorage.setItem(privacyKey,abHideValue?'1':'0')}catch(e){console.warn('Privacy preference could not be saved',e);toast('Impossible de mémoriser le masquage sur cet appareil')}
  abApplyVisibility();renderDash();
 };
 abApplyVisibility();
}
const home=document.querySelector('#nav [data-tab=dash]');if(home?.lastChild?.nodeType===3)home.lastChild.textContent='Accueil';
// Preserve individual prices and purchase prices; remove only aggregate money in collection tabs.
const oldGraded=renderGraded;
renderGraded=function(){oldGraded();if(hidden())E('gSum').textContent=E('gSum').textContent.split(' · valeur ')[0]};
const oldSealed=renderSealed;
renderSealed=function(){oldSealed();if(!hidden())return;
 const sum=E('sSum');sum.textContent=sum.textContent.split(' · valeur ')[0];
 for(const tile of E('sealedGrid').querySelectorAll('.stile')){
  const info=[...tile.children].find(el=>el.classList.contains('hint')&&el.textContent.startsWith('Qté '));
  if(!info)continue;const text=info.textContent.split(' · total ')[0].split(' · ').slice(0,2).join(' · ');info.textContent=text;
 }
};
// Original filter listeners captured their old function references.
for(const [ids,old,updated] of [[['gfQ','gfCo','gfGr','gfSet','gfSort'],oldGraded,renderGraded],[['sQ','sType','sSer','sSort'],oldSealed,renderSealed]]){
 for(const id of ids){const ev=id.endsWith('Q')?'input':'change';E(id).removeEventListener(ev,old);E(id).addEventListener(ev,updated)}
}
function initSettings(){
 const root=E('tab-settings'),panels=[...root.children];
 const direct=id=>panels.find(p=>p.querySelector('#'+id));
 const drive=direct('driveStatus'),imports=direct('fCol'),quote=direct('tgKey'),quota=E('apiQuotaDetails').closest('.api-panel');
 if(!drive||!imports||!quote||!quota)return;
 const title=document.createElement('div');title.className='ab-settings-head';title.innerHTML='<h2>Réglages</h2><p class="hint">Synchronisation, sauvegardes et quota. Les autres options restent dans les réglages avancés.</p>';
 const grid=document.createElement('div');grid.className='ab-settings-main';
 const save=document.createElement('div');save.className='panel';save.innerHTML='<h2>Sauvegardes</h2>';
 save.append(E('btnExpJson').closest('.row'));
 const cache=E('abCacheExport');
 if(cache){const row=cache.closest('.row'),p=row.previousElementSibling,h=p?.previousElementSibling,status=E('abCacheStatus');const d=document.createElement('details');d.className='ab-setting-drawer';d.innerHTML='<summary>Transfert des cotations par fichier</summary>';if(h?.tagName==='H3')h.remove();if(p?.tagName==='P')d.append(p);d.append(row);if(status)d.append(status);save.append(d)}
 imports.querySelectorAll('h3').forEach(h=>{if(h.textContent==='Exports et sauvegarde')h.remove()});
 const adv=document.createElement('details');adv.className='panel';adv.id='abSettingsAdvanced';adv.innerHTML='<summary>Réglages avancés</summary>';
 drive.classList.add('ab-full');drive.querySelector('h2').textContent='Synchronisation Google Drive';
 quota.querySelector('h3').outerHTML='<h2>Quota RapidAPI</h2>';grid.append(drive,save,quota);
 const sections=[['Sources et méthode de cotation',['tgKey','optField','optSkipLow']],['Règles et cotes manuelles',['rulesBox','sRulesBox','ovDays']],['Imports CSV',['fCol']],['Sécurité, diagnostic et stockage',['securityPanel','btnDiag','btnReset']]];
 for(const [label,ids] of sections){const d=document.createElement('details');d.className='panel ab-setting-drawer';const sum=document.createElement('summary');sum.textContent=label;d.append(sum);for(const id of ids){const p=direct(id)||panels.find(p=>p.id===id);if(p)d.append(p)}adv.append(d)}
 root.prepend(title,grid,adv);
 // If another tab links directly to a tucked-away setting, open its drawers first.
 E('btnSRules')?.addEventListener('click',()=>{adv.open=true;const d=E('sRulesPanel').closest('details');if(d)d.open=true},true);
}
initSettings();
// Draw with the actual dashboard renderer even if the initial app render ran before defer.
if(tab==='dash')renderDash();

})();
