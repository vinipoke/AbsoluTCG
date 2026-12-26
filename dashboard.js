/* AbsoluTCG V15.7 dashboard and interface. No pricing or Drive changes. */
(()=>{'use strict';
const COLORS={cards:'#79b8df',sealed:'#bba4e7',graded:'#e6c77b'};
const LABELS={cards:'Cartes',sealed:'Scellés',graded:'Gradées'};
let days=30;
const E=id=>document.getElementById(id);
const safe=n=>Number.isFinite(Number(n))?Number(n):0;
 const hidden=()=>document.documentElement.classList.contains('ab-private-view');
 const money=n=>hidden()&&n!=null&&Number.isFinite(Number(n))?'•••• €':eur(n);
function rows(){const out=[];
 for(const [key,o] of Object.entries(U.owned||{})){
  const [sid,n]=key.split('|'),d=C.data[sid]||(sid==='30C-local'?fallbackSet():null),c=d?.cards?.find(x=>x.n===n);
  if(!c)continue;
  for(const kind of ['q','r']){const qty=safe(o[kind]);if(qty<=0)continue;const val=cote(sid,c,kind==='r').v;
   out.push({cat:'cards',name:c.name+(kind==='r'?' (reverse)':''),series:d.name||sid,qty,value:val==null?null:qty*val,unit:val,img:c.img?imgU(c,'low'):null,buy:o.buy!=null?qty*safe(o.buy):null})}
 }
 for(const x of U.sealed||[]){const qty=Math.max(1,safe(x.qty||1)),v=sVal(x);out.push({cat:'sealed',name:x.name,series:x.ep||'Sans série',qty,value:v==null?null:v*qty,unit:v,img:x.img||null,buy:x.buy!=null?qty*safe(x.buy):null})}
 for(const x of U.graded||[]){const v=manualVal(x);out.push({cat:'graded',name:x.name,series:x.set||x.ep||'Sans série',qty:1,value:v,unit:v,img:x.img||null,buy:x.buy!=null?safe(x.buy):null})}
 return out;
}
function bar(label,value,max,color,display){return `<div class="db-barline"><span title="${esc(label)}">${esc(label)}</span><div class="db-track"><i style="width:${max>0?Math.max(0,Math.min(100,value/max*100)):0}%;background:${color}"></i></div><b>${display}</b></div>`}
function history(){const cutoff=days?Date.now()-days*86400000:0;const all=(U.history||[]).filter(h=>h&&Number.isFinite(h.total)&&!Number.isNaN(Date.parse(h.d))&&(!cutoff||Date.parse(h.d)>=cutoff)).sort((a,b)=>a.d.localeCompare(b.d));
 if(all.length<2){E('chart').innerHTML='<div class="hint" style="padding:45px 10px;text-align:center">Historique insuffisant pour cette période.</div>';E('chartTxt').textContent='Les points sont enregistrés lors des actualisations. Un historique ne permet pas encore de séparer l’effet des achats de celui des prix.';return}
 const W=760,H=215,P=46,R=12,values=all.map(h=>safe(h.total));let min=Math.min(...values),max=Math.max(...values);const delta=Math.max(1,max-min);min=Math.max(0,min-delta*.12);max+=delta*.12;
 const X=i=>P+(W-P-R)*i/(all.length-1),Y=v=>H-28-(H-46)*(v-min)/(max-min);
 const line=all.map((h,i)=>`${X(i).toFixed(1)},${Y(h.total).toFixed(1)}`).join(' ');
 const grid=[0,.5,1].map(f=>{const v=min+(max-min)*f,y=Y(v);return `<line x1="${P}" x2="${W-R}" y1="${y}" y2="${y}" stroke="#47617a" opacity=".5" stroke-dasharray="3 5"/><text x="2" y="${y+3}" fill="#aabdd1" font-size="11">${hidden()?'•••• €':Math.round(v)+' €'}</text>`}).join('');
 E('chart').innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Évolution historique de la valeur totale">${grid}<polyline points="${line}" fill="none" stroke="#80c6e5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${all.map((h,i)=>`<circle cx="${X(i)}" cy="${Y(h.total)}" r="4" fill="#c2ecfa"><title>${esc(h.d)} : ${money(h.total)}</title></circle>`).join('')}<text x="${P}" y="${H-6}" fill="#aabdd1" font-size="12">${esc(all[0].d)}</text><text x="${W-92}" y="${H-6}" fill="#aabdd1" font-size="12">${esc(all.at(-1).d)}</text></svg>`;
 const diff=all.at(-1).total-all[0].total;E('chartTxt').innerHTML=`${all.length} relevés · Évolution : <b class="${diff>=0?'pos':'neg'}">${money(diff)} (${hidden()?'•••• %':pct(all[0].total?100*diff/all[0].total:null)})</b> · Comprend aussi les achats et retraits éventuels.`;
}
window.renderDashboardV16=function(t){
 const items=rows(),total=safe(t.total),counts={cards:0,sealed:0,graded:0},values={cards:safe(t.cards),sealed:safe(t.s),graded:safe(t.g)};
 let known=0,knownVal=0,investment=0,unpriced=0,quantity=0;
 for(const x of items){counts[x.cat]+=x.qty;quantity+=x.qty;if(x.value==null)unpriced+=x.qty;
  if(x.buy!=null){investment+=x.buy;known+=x.qty;if(x.value!=null)knownVal+=x.value}}
 E('kTotal').textContent=money(t.total);
 E('dbInvest').textContent=known?money(investment):'Non renseigné';E('dbInvestCoverage').textContent=known+' / '+quantity+' exemplaires avec coût connu';
 E('dbCount').textContent=quantity.toLocaleString('fr-FR');E('dbCountDetail').textContent=items.length+' références · cartes, gradées et scellés';
 E('dbValued').textContent=unpriced?unpriced+' exemplaire(s) sans cote':'Cotations disponibles pour les références reconnues';
 // Correct the legacy plus-value: compare only positions with both known cost and known market value.
 const comparable=items.filter(x=>x.buy!=null&&x.value!=null);
 E('kPL').innerHTML=comparable.length?`<span class="${comparable.reduce((a,x)=>a+x.value-x.buy,0)>=0?'pos':'neg'}">${money(comparable.reduce((a,x)=>a+x.value-x.buy,0))}</span>`:'<span class="hint">Non calculable</span>';
 let start=0;const stops=[];for(const cat of ['cards','sealed','graded']){const pct=total>0?100*values[cat]/total:0;stops.push(`${COLORS[cat]} ${start}% ${start+pct}%`);start+=pct}
 E('dbDonut').style.background=total>0?'conic-gradient('+stops.join(',')+')':'#35465b';E('dbDonutTotal').textContent=money(total);
 E('dbLegend').innerHTML=['cards','sealed','graded'].map(cat=>`<button type="button" data-db-cat="${cat}"><span><i style="background:${COLORS[cat]}"></i>${LABELS[cat]}</span><b>${money(values[cat])}</b></button>`).join('');
 E('dbSplitInfo').textContent=total?'Part de valeur : '+['cards','sealed','graded'].map(c=>LABELS[c]+' '+(hidden()?'••••':(100*values[c]/total).toFixed(1).replace('.',','))+' %').join(' · '):'Aucune valeur cotée actuellement.';
 const mx=Math.max(...Object.values(counts),1);E('dbCountBars').innerHTML=['cards','sealed','graded'].map(c=>bar(LABELS[c],counts[c],mx,COLORS[c],counts[c]+' ex.')).join('');
 E('dbQuality').textContent=(unpriced?unpriced+' exemplaire(s) sans cotation. ':'')+(quantity-known?quantity-known+' exemplaire(s) sans prix d’achat connu. ':'')+(!unpriced&&quantity===known?'Toutes les positions recensées sont cotées et leur coût est renseigné.':'Les plus-values ne sont calculées que pour les positions suffisamment renseignées.');
 const per=new Map();for(const x of items)if(x.cat==='cards'&&x.value!=null)per.set(x.series,(per.get(x.series)||0)+x.value);
 const ext=[...per].sort((a,b)=>b[1]-a[1]).slice(0,6),top=ext[0]?.[1]||1;
 E('dbTopSets').innerHTML=ext.length?ext.map(([name,v])=>bar(name,v,top,COLORS.cards,money(v))).join(''):'<p class="hint">Aucune extension valorisée.</p>';
 const topItems=items.filter(x=>x.unit!=null&&x.unit>0).sort((a,b)=>b.unit-a.unit).slice(0,5);
 E('dbTopFive').innerHTML=topItems.length?topItems.map(x=>`<div class="db-topitem">${x.img?`<img loading="lazy" src="${esc(x.img)}" alt="" onerror="this.style.display='none'">`:'<span aria-hidden="true">🃏</span>'}<div class="db-topmeta"><b title="${esc(x.name)}">${esc(x.name)}</b><small>${LABELS[x.cat]} · ${esc(x.series)}</small></div><strong>${money(x.unit)}</strong></div>`).join(''):'<p class="hint">Aucun article coté.</p>';
 history();
};
E('dbToAnalysis').addEventListener('click',()=>document.querySelector('#nav button[data-tab="analysis"]').click());
E('dbExtMore').addEventListener('click',()=>document.querySelector('#nav button[data-tab="analysis"]').click());
E('dbLegend').addEventListener('click',e=>{const b=e.target.closest('[data-db-cat]');if(!b)return;document.querySelector('#nav button[data-tab="analysis"]').click();E('anCat').value=b.dataset.dbCat;renderAnalysis()});
document.querySelectorAll('[data-db-days]').forEach(b=>b.addEventListener('click',()=>{days=Number(b.dataset.dbDays);document.querySelectorAll('[data-db-days]').forEach(x=>x.classList.toggle('on',x===b));history()}));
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
