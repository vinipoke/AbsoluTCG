/* AbsoluTCG V17.1 dashboard add-on. Reads local data only. */
(() => {
'use strict';
const dash=document.getElementById('tab-dash'), previous=window.renderDashboardV16;
if(!dash || !document.getElementById('abHome') || typeof previous!=='function' || document.getElementById('abPhoto'))return;
const root=document.createElement('div');root.id='abPhoto';
root.innerHTML=`<section class="panel ab-pie" aria-labelledby="ab-pie-title"><h3 id="ab-pie-title">Répartition de la collection</h3><div class="ab-pie-grid"><div class="ab-ring"><div class="ab-wheel" aria-hidden="true"></div><div class="ab-total"><small>Valeur totale</small><strong></strong></div></div><ul class="ab-key"></ul></div></section>
<section class="panel ab-trend" aria-labelledby="ab-trend-title"><h3 id="ab-trend-title">Évolution de la valeur</h3><div class="ab-trend-controls">
<label>Type<select name="kind"><option value="collection">Collection entière</option><option value="set">Série entière</option><option value="card">Carte</option><option value="graded">Gradée</option><option value="sealed">Scellé</option></select></label>
<label data-series>Série<select name="series"></select></label>
<label data-search>Rechercher<input name="search" type="search" placeholder="Nom ou numéro" autocomplete="off"></label>
<label data-item>Référence<select name="item"></select></label>
<label>Source<select name="source"></select></label>
<label>Période<select name="period"><option value="30">30 jours</option><option value="7">7 jours</option><option value="90">90 jours</option><option value="0">Tout l’historique</option></select></label></div>
<p class="ab-note hint"></p><div class="ab-result" aria-live="polite"></div><div class="ab-plot"></div><details class="ab-readings" hidden><summary>Voir les relevés</summary><ul></ul></details></section>`;
const css=document.createElement('style');css.textContent=`
#abPhoto{display:grid;gap:14px;margin:0 0 14px;min-width:0} #abPhoto [hidden]{display:none!important}
#abPhoto h3{margin:0 0 14px} #abPhoto .ab-pie-grid{display:grid;grid-template-columns:minmax(0,230px) minmax(0,290px);justify-content:center;align-items:center;gap:clamp(12px,4vw,38px)}
#abPhoto .ab-ring{width:min(100%,218px);aspect-ratio:1;position:relative;justify-self:center;isolation:isolate} #abPhoto .ab-wheel{position:absolute;inset:0;border-radius:50%;mask:radial-gradient(closest-side,transparent calc(76% - 1px),#000 76%);background:var(--line)}
#abPhoto .ab-total{position:absolute;inset:19%;display:grid;place-content:center;text-align:center;pointer-events:none;overflow-wrap:anywhere} #abPhoto .ab-total strong{font-size:clamp(14px,4vw,24px);font-variant-numeric:tabular-nums}
#abPhoto ul{list-style:none;padding:0;margin:0} #abPhoto .ab-key li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:9px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)} #abPhoto .ab-key i{width:10px;height:10px;border-radius:50%} #abPhoto .ab-key b{white-space:nowrap;font-variant-numeric:tabular-nums}
#abPhoto .ab-trend-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));gap:9px} #abPhoto label{display:grid;gap:4px;font-size:.86rem;min-width:0} #abPhoto select,#abPhoto input{width:100%;min-width:0;box-sizing:border-box} #abPhoto .ab-note{margin:12px 0 5px} #abPhoto .ab-result{font-weight:650;margin:8px 0} #abPhoto .ab-plot svg{display:block;width:100%;max-height:265px;overflow:visible} #abPhoto .ab-readings{margin-top:8px} #abPhoto .ab-readings ul{max-height:190px;overflow:auto} #abPhoto .ab-readings li{padding:5px 0;border-bottom:1px solid var(--line)}
@media(max-width:410px){#abPhoto .ab-pie-grid{grid-template-columns:minmax(0,1fr)}#abPhoto .ab-ring{width:min(57vw,185px)}}`;
document.head.append(css);
const home=document.getElementById('abHome');home.before(root);
const get=s=>root.querySelector(s), ctrl=Object.fromEntries([...root.querySelectorAll('[name]')].map(x=>[x.name,x]));
const HIDE=()=>document.documentElement.classList.contains('ab-private-view');
const money=v=>HIDE()?'•••• €':eur(v);
const number=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
const dt=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',timeZone:'UTC'});
const stamp=new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short'});
const pane=get('.ab-plot'), readings=get('.ab-readings'), result=get('.ab-result'), note=get('.ab-note');
const norm=x=>String(x??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const DAY=86400000;
function options(el, list){const key=JSON.stringify(list);if(el.dataset.abOptions===key&&el.selectedIndex>=0)return;el.dataset.abOptions=key;const old=el.value;el.replaceChildren(...(list.length?list:[['','Aucun choix disponible']]).map(([value,label])=>new Option(label,String(value))));if(list.some(([x])=>String(x)===old))el.value=old;el.disabled=!list.length;}
const dateLabel=t=>dt.format(t);
function seriesList(){return Object.entries(C.data||{}).filter(([,d])=>Array.isArray(d?.cards)&&d.cards.length).sort(([a,x],[b,y])=>(x.name||a).localeCompare(y.name||b,'fr',{numeric:true}));}
function points(items){const map=new Map();for(const x of items||[]){const raw=Array.isArray(x)?x[0]:x?.at||x?.d, v=Array.isArray(x)?x[1]:x?.v;const t=Date.parse(raw);if(Number.isFinite(t)&&typeof v==='number'&&Number.isFinite(v)&&v>=0)map.set(x?.id?`${t}:${x.id}`:t,{t,v,timed:typeof raw==='string'&&raw.length>10});}return [...map.values()].sort((a,b)=>a.t-b.t);}
const sourceNames={fr:'Relevés FR (TCGGo)',cm:'Cardmarket, toutes langues',manual:'Saisies manuelles',personal:'Relevés personnels',all:'Relevés toutes langues',sfr:'Relevés FR',h_total:'Valeur totale',h_cards:'Cartes',h_graded:'Gradées',h_sealed:'Scellés'};
function windowed(a, cutoff){return a.filter(p=>p.t>=cutoff);}
function cohort(d,key,cutoff){
 const byDay=new Map();const cs=[...new Set((d.cards||[]).map(c=>String(c.id)))];
 for(const id of cs)for(const p of points(d[key]?.[id])){const day=Math.floor(p.t/DAY)*DAY;if(day<cutoff)continue;if(!byDay.has(day))byDay.set(day,new Map());byDay.get(day).set(id,p.v);}
 const dates=[...byDay.keys()].sort((a,b)=>a-b);let common=new Set(byDay.get(dates[0])?.keys()||[]);
 for(const t of dates.slice(1))for(const id of common)if(!byDay.get(t).has(id))common.delete(id);
 return {coverage:`${common.size} / ${cs.length} cartes avec un relevé à chaque date. Somme d’un exemplaire par carte suivie, hors quantités possédées.`,p:common.size?dates.map(t=>({t,v:[...common].reduce((a,id)=>a+byDay.get(t).get(id),0)})):[]};
}
function draw(p){
 const mobile=root.getBoundingClientRect().width<470,w=mobile?360:620,h=205,left=mobile?74:88,right=18,top=15,bottom=31, pw=w-left-right,ph=h-top-bottom;
 const vals=p.map(a=>a.v);let lo=vals.reduce((a,b)=>Math.min(a,b),Infinity),hi=vals.reduce((a,b)=>Math.max(a,b),-Infinity);if(lo===hi){const m=Math.max(1,hi*.06);lo=Math.max(0,lo-m);hi+=m;}
 const t0=p[0].t,t1=p.at(-1).t;const x=t=>t0===t1?left+pw/2:left+(t-t0)/(t1-t0)*pw;const y=v=>top+(hi-v)/(hi-lo)*ph;
 const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const axes=[hi,(hi+lo)/2,lo].map(v=>`<line x1="${left}" y1="${y(v)}" x2="${w-right}" y2="${y(v)}" stroke="currentColor" opacity=".17"/><text x="${left-7}" y="${y(v)+4}" text-anchor="end">${escape(money(v))}</text>`).join('');
 const line=p.map((a,i)=>`${i?'L':'M'}${x(a.t).toFixed(1)} ${y(a.v).toFixed(1)}`).join(' ');
 pane.innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Graphique des cotes relevées" fill="currentColor" font-size="16">${axes}<path d="${line}" fill="none" stroke="#629ed7" stroke-width="3" vector-effect="non-scaling-stroke"/>${p.length<=120?p.map(a=>`<circle cx="${x(a.t)}" cy="${y(a.v)}" r="3.2" fill="#629ed7"><title>${escape(dateLabel(a.t)+' : '+money(a.v))}</title></circle>`).join(''):''}<text x="${left}" y="${h-6}">${escape(dateLabel(t0))}</text>${t1!==t0?`<text x="${w-right}" y="${h-6}" text-anchor="end">${escape(dateLabel(t1))}</text>`:''}</svg>`;
}
function refresh(){
 const k=ctrl.kind.value,isAll=k==='collection',isSet=k==='set',isCard=k==='card',catalogue=isSet||isCard;
 get('[data-series]').hidden=!catalogue;get('[data-search]').hidden=isSet||isAll;get('[data-item]').hidden=isSet||isAll;
 options(ctrl.series, catalogue?seriesList().filter(([,d])=>d).map(([id,d])=>[id,`${d.name||id} (${id})`]):[]);
 const sid=ctrl.series.value,d=sid?C.data[sid]:null,name=norm(ctrl.search.value).trim(), matches=s=>norm(s).includes(name);
 let list=[],sources={},details='';
 if(isCard){list=(d?.cards||[]).filter(c=>matches(`${c.n} ${c.name}`)).map(c=>[String(c.id),`${c.n} · ${c.name}`,c]);}
 if(!catalogue&&!isAll){list=(k==='graded'?U.graded:U.sealed).filter(x=>matches(`${x.name} ${x.n||''} ${x.co||''} ${x.note||''} ${x.ep||x.set||''}`)).map(x=>[String(x.id),k==='graded'?[x.name,x.n,x.co,x.note].filter(Boolean).join(' · '):[x.name,x.ep].filter(Boolean).join(' · '),x]);}
 options(ctrl.item,list.map(([id,label])=>[id,label]));const item=list.find(([id])=>id===ctrl.item.value)?.[2];
 const n=Number(ctrl.period.value),cutoff=n?Math.floor((Date.now()-(n-1)*DAY)/DAY)*DAY:-Infinity;
 if(isAll){const hist=U.history||[];for(const [src,f] of [['h_total','total'],['h_cards','cards'],['h_graded','g'],['h_sealed','s']]){const a=hist.filter(x=>Number.isFinite(x?.[f])).map(x=>({d:x.d,v:x[f]}));if(a.length)sources[src]=()=>({p:windowed(points(a),cutoff)});}}
 if(isSet&&d){for(const [src,key] of [['fr','fh'],['cm','ph']])if(Object.keys(d[key]||{}).length)sources[src]=()=>cohort(d,key,cutoff);}
 if(isCard&&item){const key=`${sid}|${item.n}`,o=U.owned?.[key],mh=[...(o?.ovHistory||[])];if(o?.ovD&&o.ov!=null&&!mh.some(p=>(p.at||p.d)===o.ovD&&p.v===o.ov))mh.push({d:o.ovD,v:o.ov});for(const [src,raw] of [['fr',d.fh?.[item.id]],['cm',d.ph?.[item.id]],['manual',mh],['personal',(U.obs||[]).filter(o=>o.k===key).map(o=>({d:o.d,v:o.p}))]])if(raw?.length)sources[src]=()=>({p:windowed(points(raw),cutoff)});}
 if(!catalogue&&item){const h=[...(item.archivedH||[]),...(item.h||[])];if(h.length)sources.manual=()=>({p:windowed(points(h),cutoff)});if(k==='sealed')for(const [src,flag] of [['sfr',true],['all',false]]){const a=(item.ah||[]).filter(p=>Boolean(p[2])===flag);if(a.length)sources[src]=()=>({p:windowed(points(a),cutoff)});}}
 options(ctrl.source,Object.keys(sources).map(x=>[x,sourceNames[x]]));
 const data=sources[ctrl.source.value]?.()||{p:[]},p=data.p,first=p[0],last=p.at(-1);
 details=data.coverage||(isAll?'Valeur de la collection enregistrée chaque jour où une cote est actualisée ou modifiée. Les jours sans enregistrement ne sont pas reconstitués.':isSet?'Seules les séries déjà chargées sont proposées. Aucun relevé n’est créé par ce graphique.':'Cotes unitaires déjà enregistrées sur cet appareil.');
 note.textContent=details;pane.replaceChildren();readings.hidden=true;get('.ab-readings ul').replaceChildren();
 if(!p.length){result.textContent=isAll?'Aucune valeur de collection enregistrée sur cette période.':isSet&&data.coverage?'Pas de comparaison possible pour cette source et cette période.':'Aucun relevé disponible pour cette sélection et cette période.';return;}
 if(p.length<2)result.textContent=`${money(last.v)} · Un seul relevé (${dateLabel(last.t)}), variation indisponible.`;
 else if(HIDE())result.textContent=`${p.length} relevés · Montants et variation masqués`;
 else{const delta=last.v-first.v,sign=delta>0?'+':delta<0?'−':'';const pc=first.v>0?` (${sign}${number.format(Math.abs(delta)/first.v*100)} %)` : '';result.textContent=`${money(last.v)} · ${sign}${eur(Math.abs(delta))}${pc} du ${dateLabel(first.t)} au ${dateLabel(last.t)}`;}
 draw(p);readings.hidden=false;for(const point of [...p].reverse()){const li=document.createElement('li');li.textContent=`${point.timed?stamp.format(point.t):dateLabel(point.t)} · ${money(point.v)}`;get('.ab-readings ul').append(li);}
}
function pie(t){
 const entries=[['Cartes','#79b8df',t.cards],['Gradées','#e6c77b',t.g],['Scellés','#bba4e7',t.s]].map(([l,c,v])=>[l,c,Math.max(0,Number(v)||0)]);
 const sum=entries.reduce((a,x)=>a+x[2],0);let at=0;
 get('.ab-wheel').style.background=sum?`conic-gradient(${entries.filter(x=>x[2]>0).map(([,c,v])=>{const before=at;at+=v/sum*100;return `${c} ${before}% ${Math.min(100,at)}%`;}).join(',')})`:'var(--line)';
 get('.ab-total strong').textContent=money(t.total);const list=get('.ab-key');list.replaceChildren();
 for(const [label,color,v] of entries){const li=document.createElement('li'),sw=document.createElement('i'),name=document.createElement('span'),val=document.createElement('b');sw.style.background=color;sw.setAttribute('aria-hidden','true');name.textContent=label;val.textContent=money(v);li.append(sw,name,val);list.append(li);}
}
root.addEventListener('change',e=>{if(!e.target.matches('select'))return;if(e.target===ctrl.kind||e.target===ctrl.series){ctrl.search.value='';ctrl.item.selectedIndex=-1;ctrl.source.selectedIndex=-1;}if(e.target===ctrl.item)ctrl.source.selectedIndex=-1;refresh();});
ctrl.search.addEventListener('input',refresh);
window.renderDashboardV16=function(t){const v=previous.apply(this,arguments);pie(t||totals());refresh();return v;};
pie(totals());refresh();
})();
