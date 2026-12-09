/* AbsoluTCG V15.1 - detailed analytics, no mutation of collection data. */
const AN_COLORS={cards:'#79b8df',sealed:'#bba4e7',graded:'#e6c77b'};
let anSelected=new Set();
function anItems(){const items=[];
 for(const [key,o] of Object.entries(U.owned||{})){
  const qty=(o.q||0)+(o.r||0);if(!qty)continue;const [sid,n]=key.split('|');const d=C.data[sid]||(sid==='30C-local'?fallbackSet():null);const c=d?.cards.find(c=>c.n===n);
  const val=c?((o.q||0)*(cote(sid,c,false).v||0)+(o.r||0)*(cote(sid,c,true).v||0)):null;
  const known=o.buy!=null&&Number.isFinite(+o.buy);const buy=known?+o.buy*qty:null;
  items.push({name:c?.name||n,cat:'cards',series:d?.name||sid,sid,qty,val,buy,gain:buy!=null&&val!=null?val-buy:null});
 }
 for(const x of U.sealed||[]){const qty=x.qty||1,val=sVal(x);const buy=x.buy!=null?x.buy*qty:null;items.push({name:x.name,cat:'sealed',series:x.ep||'Sans série',sid:x.ep||'Sans série',qty,val:val==null?null:val*qty,buy,gain:buy!=null&&val!=null?val*qty-buy:null})}
 for(const x of U.graded||[]){const val=manualVal(x),buy=x.buy!=null?x.buy:null;items.push({name:x.name,cat:'graded',series:x.ep||'Sans série',sid:x.ep||'Sans série',qty:1,val,buy,gain:buy!=null&&val!=null?val-buy:null})}
 return items;
}
function renderAnalysis(){const all=anItems(),series=[...new Set(all.map(x=>x.sid))].sort((a,b)=>a.localeCompare(b,'fr'));
 const box=$('anSeries');const current=series.join('|');if(box.dataset.series!==current){box.dataset.series=current;anSelected=new Set([...anSelected].filter(x=>series.includes(x)));box.innerHTML=series.map((x,i)=>`<label><input type="checkbox" data-series="${i}" ${anSelected.has(x)?'checked':''}>${esc(x)}</label>`).join('')||'<span class="hint">Aucune série.</span>';box.querySelectorAll('input').forEach(el=>el.addEventListener('change',()=>{const v=series[+el.dataset.series];el.checked?anSelected.add(v):anSelected.delete(v);renderAnalysis()}))}
 const cat=$('anCat').value,pl=$('anPL').value;
 const items=all.filter(x=>(cat==='all'||x.cat===cat)&&(!anSelected.size||anSelected.has(x.sid))&&(pl==='all'||(pl==='unknown'?x.gain==null:pl==='pos'?x.gain>0:x.gain<0)));
 const sum=key=>items.reduce((a,x)=>a+(x[key]||0),0),total=sum('val'),withBuy=items.filter(x=>x.gain!=null);
 $('anValue').textContent=eur(total);$('anQty').textContent=items.reduce((a,x)=>a+x.qty,0)+' ex. / '+items.length+' références';$('anBuy').textContent=eur(sum('buy'))+' · '+withBuy.length+' prix connus';$('anGain').textContent=withBuy.length?eur(sum('gain'))+' ('+withBuy.length+' références)':'Non calculable';
 const amounts=Object.fromEntries(Object.keys(AN_COLORS).map(k=>[k,items.filter(x=>x.cat===k).reduce((a,x)=>a+(x.val||0),0)]));
 let cur=0;const slices=Object.entries(amounts).map(([k,v])=>{const a=cur;cur+=total>0?v/total*100:0;return `${AN_COLORS[k]} ${a}% ${cur}%`});
 $('anSplit').innerHTML=`<div class="an-donut" style="background:${total>0?'conic-gradient('+slices.join(',')+')':'#35465b'}"><span>${eur(total)}</span></div><div class="an-legend">${Object.entries(amounts).map(([k,v])=>`<button type="button" data-an-cat="${k}"><span style="color:${AN_COLORS[k]}">●</span> ${k==='cards'?'Cartes':k==='sealed'?'Scellé':'Gradées'} : <b>${eur(v)}</b></button>`).join('')}</div>`;
 $('anSplit').querySelectorAll('[data-an-cat]').forEach(b=>b.onclick=()=>{$('anCat').value=b.dataset.anCat;renderAnalysis()});
 const bySeries=new Map();for(const x of items)bySeries.set(x.series,(bySeries.get(x.series)||0)+(x.val||0));const rows=[...bySeries].sort((a,b)=>b[1]-a[1]).slice(0,15);const max=rows[0]?.[1]||1;
 $('anBars').innerHTML=rows.map(([n,v])=>`<div class="an-bar"><span title="${esc(n)}">${esc(n)}</span><div class="an-track"><i style="width:${Math.max(0,v/max*100)}%"></i></div><b>${eur(v)}</b></div>`).join('')||'<p class="hint">Aucune donnée pour les filtres sélectionnés.</p>';
 $('anRows').innerHTML=items.sort((a,b)=>(b.val||0)-(a.val||0)).slice(0,300).map(x=>`<tr><td>${esc(x.name)}</td><td>${x.cat==='cards'?'Carte':x.cat==='sealed'?'Scellé':'Gradée'}</td><td>${esc(x.series)}</td><td>${x.qty}</td><td>${x.val==null?'Non cotée':eur(x.val)}</td><td>${x.gain==null?'Non calculable':eur(x.gain)}</td></tr>`).join('')||'<tr><td colspan="6">Aucun article.</td></tr>';
}
$('anCat').addEventListener('change',renderAnalysis);$('anPL').addEventListener('change',renderAnalysis);$('anReset').addEventListener('click',()=>{anSelected.clear();$('anCat').value='all';$('anPL').value='all';$('anSeries').dataset.series='';renderAnalysis()});
