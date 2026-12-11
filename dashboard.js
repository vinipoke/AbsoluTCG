/* AbsoluTCG V15.6 dashboard: read-only, no network calls or storage writes. */
(()=>{'use strict';
const COLORS={cards:'#79b8df',sealed:'#bba4e7',graded:'#e6c77b'};
const LABELS={cards:'Cartes',sealed:'Scellés',graded:'Gradées'};
let days=30;
const E=id=>document.getElementById(id);
const safe=n=>Number.isFinite(Number(n))?Number(n):0;
const money=n=>eur(n);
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
 const grid=[0,.5,1].map(f=>{const v=min+(max-min)*f,y=Y(v);return `<line x1="${P}" x2="${W-R}" y1="${y}" y2="${y}" stroke="#47617a" opacity=".5" stroke-dasharray="3 5"/><text x="2" y="${y+3}" fill="#aabdd1" font-size="11">${Math.round(v)}€</text>`}).join('');
 E('chart').innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Évolution historique de la valeur totale">${grid}<polyline points="${line}" fill="none" stroke="#80c6e5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${all.map((h,i)=>`<circle cx="${X(i)}" cy="${Y(h.total)}" r="4" fill="#c2ecfa"><title>${esc(h.d)} : ${money(h.total)}</title></circle>`).join('')}<text x="${P}" y="${H-6}" fill="#aabdd1" font-size="12">${esc(all[0].d)}</text><text x="${W-92}" y="${H-6}" fill="#aabdd1" font-size="12">${esc(all.at(-1).d)}</text></svg>`;
 const diff=all.at(-1).total-all[0].total;E('chartTxt').innerHTML=`${all.length} relevés · Évolution : <b class="${diff>=0?'pos':'neg'}">${money(diff)} (${pct(all[0].total?100*diff/all[0].total:null)})</b> · Comprend aussi les achats et retraits éventuels.`;
}
window.renderDashboardV16=function(t){
 const items=rows(),total=safe(t.total),counts={cards:0,sealed:0,graded:0},values={cards:safe(t.cards),sealed:safe(t.s),graded:safe(t.g)};
 let known=0,knownVal=0,investment=0,unpriced=0,quantity=0;
 for(const x of items){counts[x.cat]+=x.qty;quantity+=x.qty;if(x.value==null)unpriced+=x.qty;
  if(x.buy!=null){investment+=x.buy;known+=x.qty;if(x.value!=null)knownVal+=x.value}}
 E('dbInvest').textContent=known?money(investment):'Non renseigné';E('dbInvestCoverage').textContent=known+' / '+quantity+' exemplaires avec coût connu';
 E('dbCount').textContent=quantity.toLocaleString('fr-FR');E('dbCountDetail').textContent=items.length+' références · cartes, gradées et scellés';
 E('dbValued').textContent=unpriced?unpriced+' exemplaire(s) sans cote':'Cotations disponibles pour les références reconnues';
 // Correct the legacy plus-value: compare only positions with both known cost and known market value.
 const comparable=items.filter(x=>x.buy!=null&&x.value!=null);
 E('kPL').innerHTML=comparable.length?`<span class="${comparable.reduce((a,x)=>a+x.value-x.buy,0)>=0?'pos':'neg'}">${money(comparable.reduce((a,x)=>a+x.value-x.buy,0))}</span>`:'<span class="hint">Non calculable</span>';
 let start=0;const stops=[];for(const cat of ['cards','sealed','graded']){const pct=total>0?100*values[cat]/total:0;stops.push(`${COLORS[cat]} ${start}% ${start+pct}%`);start+=pct}
 E('dbDonut').style.background=total>0?'conic-gradient('+stops.join(',')+')':'#35465b';E('dbDonutTotal').textContent=money(total);
 E('dbLegend').innerHTML=['cards','sealed','graded'].map(cat=>`<button type="button" data-db-cat="${cat}"><span><i style="background:${COLORS[cat]}"></i>${LABELS[cat]}</span><b>${money(values[cat])}</b></button>`).join('');
 E('dbSplitInfo').textContent=total?'Part de valeur : '+['cards','sealed','graded'].map(c=>LABELS[c]+' '+(100*values[c]/total).toFixed(1).replace('.',',')+' %').join(' · '):'Aucune valeur cotée actuellement.';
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
})();
