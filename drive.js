/* AbsoluTCG V17.1 - unified collection, wishlist and price-history sync */
const GOOGLE_CLIENT_ID='1088261213668-d6gjpioqff0ck1lilqhe3jugmtntvg74.apps.googleusercontent.com';
const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.appdata';
const DRIVE_NAME='absolutcg-collection-v12.json'; // preserve V12 remote file
const DRIVE_META='absolutcg_sync_v13';
const DRIVE_BASE='absolutcg_sync_base_v15_6_5';
const DRIVE_AUTO='absolutcg_auto_v13';
let driveToken=null,driveBusy=false,driveTimer=null,driveMeta=null,driveState='disconnected';
try{driveMeta=JSON.parse(localStorage.getItem(DRIVE_META)||'null')}catch(e){}
const driveStatus=msg=>{const el=document.getElementById('driveStatus');if(el)el.textContent=msg};
function driveBadge(state,message){driveState=state;const el=document.getElementById('driveBadge');if(el){el.textContent=message;el.dataset.state=state}driveStatus(message)}
function driveControls(){for(const id of ['driveLogin','driveLogout','driveCheck','driveBackupRemote']){const b=document.getElementById(id);if(b)b.disabled=driveBusy}}
function driveAutoEnabled(){return localStorage.getItem(DRIVE_AUTO)==='1'}
function driveSetAuto(v){localStorage.setItem(DRIVE_AUTO,v?'1':'0');document.getElementById('driveAuto').checked=v;if(v){driveBadge('pending','Automatique activé : connecte Google pour comparer les versions');if(driveToken)driveCheck()}else driveBadge('paused','Synchronisation automatique désactivée')}
function driveCleanData(){const data=JSON.parse(JSON.stringify(U));data.settings=data.settings||{};
 for(const k of ['tgKey','tgRemaining','tgProdPath','autoSync'])delete data.settings[k];
 return{schema:'AbsoluTCG-Drive-v1',savedAt:new Date().toISOString(),data}}
async function driveAuthorize(interactive=true){if(driveToken)return driveToken;
 if(!interactive)throw Error('Connecte-toi à Google pour synchroniser.');
 if(!window.google?.accounts?.oauth2)throw Error('Google Identity Services indisponible : vérifie Internet.');
 return new Promise((resolve,reject)=>{
  const client=google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:DRIVE_SCOPE,
   callback:r=>{if(r.error||!r.access_token)return reject(Error(r.error||'Connexion annulée'));driveToken=r.access_token;driveBadge('checking','Connecté à Google, vérification…');resolve(driveToken)},
   error_callback:e=>reject(Error(e.message||e.type||'Connexion interrompue'))});
  client.requestAccessToken({prompt:''});
 })}
async function driveFetch(path,opts={}){const token=await driveAuthorize(false);const r=await fetch('https://www.googleapis.com/drive/v3/'+path,{cache:'no-store',...opts,headers:{Authorization:'Bearer '+token,...opts.headers}});
 if(r.status===401){driveToken=null;driveBadge('disconnected','Session expirée : reconnecte Google')}if(!r.ok)throw Error('Google Drive HTTP '+r.status+' : '+(await r.text()).slice(0,180));return r}
async function driveLocate(){const q=encodeURIComponent("name = '"+DRIVE_NAME+"' and 'appDataFolder' in parents and trashed = false");
 const r=await driveFetch('files?spaces=appDataFolder&q='+q+'&fields=files(id,name,modifiedTime,version),nextPageToken&pageSize=100');const j=await r.json();
 return(j.files||[]).sort((a,b)=>(b.modifiedTime||'').localeCompare(a.modifiedTime||''))[0]||null}
async function driveRead(file){const r=await driveFetch('files/'+encodeURIComponent(file.id)+'?alt=media');const p=await r.json();if(!['AbsoluTCG-Drive-v1','AbsoluTCG-Drive-v2'].includes(p.schema)||p.data?.v!==2)throw Error('Format Drive non reconnu');return p}
async function driveWrite(payload,file){const body=JSON.stringify(payload);let r;
 if(file){r=await fetch('https://www.googleapis.com/upload/drive/v3/files/'+encodeURIComponent(file.id)+'?uploadType=media',{
 method:'PATCH',headers:{Authorization:'Bearer '+driveToken,'Content-Type':'application/json',...(file.etag?{'If-Match':file.etag}:{})},body})}
 else{const boundary='absolutcg_'+Date.now();const multipart='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:SYNC_NAME,parents:['appDataFolder'],mimeType:'application/json'})+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+body+'\r\n--'+boundary+'--';
 r=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{method:'POST',headers:{Authorization:'Bearer '+driveToken,'Content-Type':'multipart/related; boundary='+boundary},body:multipart})}
 if(r.status===401)driveToken=null;
 if(!r.ok)throw Error('Envoi Drive impossible (HTTP '+r.status+') : '+(await r.text()).slice(0,160));return r.json()}
async function driveVersion(file){if(!file)return null;const r=await driveFetch('files/'+encodeURIComponent(file.id)+'?fields=id,modifiedTime,version');return r.json()}
function driveDownload(obj,name){const a=document.createElement('a');const u=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
// Single shared snapshot. Legacy files are read for migration but never overwritten.
const SYNC_NAME='absolutcg-unified-v16.json', LEGACY_PRICE='absolutcg-price-cache-v1.json';
const SYNC_BASE='absolutcg_sync_base_v16', SYNC_AUTO='absolutcg_auto_v16';
const LEGACY_LOCAL_SETTINGS=['tgKey','tgUse','tgRemaining','tgEp','tgProdPath','gView','autoSync','apiQuotaLimit','quotaLimit'];
const sharedSettings=['field','tp','usd','frDays','ovDays','skipLow','useRef','rules','rulesOn','srules','sRulesOn','setAlias','refLabels'];
const stable=x=>Array.isArray(x)?x.map(stable):abObj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const eq=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const own=(o,k)=>Object.hasOwn(o||{},k)?o[k]:undefined;
function prefs(raw={}){
 const defaults={field:'avg30',tp:false,usd:.86,frDays:7,ovDays:30,skipLow:true,useRef:true,rules:DEFAULT_RULES(),rulesOn:true,srules:SDEFAULT_RULES(),sRulesOn:true,setAlias:{},refLabels:{}};
 return Object.fromEntries(sharedSettings.map(k=>[k,raw[k]??defaults[k]]));
}
function shared(x){
 if(x?.v!==2||!abObj(x.owned)||!Array.isArray(x.graded)||!Array.isArray(x.sealed)||!Array.isArray(x.obs)||!Array.isArray(x.tracked)||!Array.isArray(x.history))throw Error('Collection non reconnue. Aucune donnée remplacée.');
 if(Object.entries(x.owned).some(([k,v])=>!abSafeKey(k)||!abObj(v)||['q','r'].some(f=>v[f]!=null&&(!Number.isInteger(v[f])||v[f]<0))))throw Error('Quantités invalides dans la collection.');
 for(const key of ['graded','sealed'])if(x[key].some(v=>!abObj(v)||!abSafeKey(v.id)||typeof v.name!=='string')||new Set(x[key].map(v=>v.id)).size!==x[key].length)throw Error('Articles mal identifiés dans la collection.');
 return {v:2,owned:x.owned,wish:abObj(x.wish)?x.wish:{},graded:x.graded,sealed:x.sealed,obs:x.obs,tracked:[...new Set(x.tracked)].sort(),history:x.history,settings:prefs(x.settings)};
}
const trackKeys=(...maps)=>[...new Set(maps.flatMap(m=>Object.keys(m||{})))].sort();
const uniq=(a,b)=>[...new Map([...a,...b].map(v=>[JSON.stringify(stable(v)),v])).values()];
const labelOf=(k)=>{const [sid,n]=k.split('|');const d=C.data[sid];const vp=k.split('|')[2];return (d?.cards?.find(x=>String(x.n)===n)?.name||n||k)+(vp?' ('+vp.replace(/\./g,' · ')+')':'')+' · '+(d?.name||sid)};
function mergeShared(l,r,b,decisions={}){
 const conflicts=[];
 function pick(lv,rv,bv,path,label,allowUnion=false){
  if(eq(lv,rv))return lv;
  if(b){if(eq(lv,bv))return rv;if(eq(rv,bv))return lv;}
  else {if(lv===undefined)return rv;if(rv===undefined)return lv;}
  if(allowUnion&&Array.isArray(lv)&&Array.isArray(rv)&&(!b||(Array.isArray(bv)&&bv.every(x=>lv.some(y=>eq(x,y))&&rv.some(y=>eq(x,y))))))return uniq(lv,rv).sort((x,y)=>String(x.at||x.d||x[0]||'').localeCompare(String(y.at||y.d||y[0]||'')));
  if(own(decisions,path)==='l')return lv;if(own(decisions,path)==='r')return rv;
  conflicts.push({path,label,lv,rv});return lv;
 }
 function mapMerge(lm,rm,bm,field,labels,split){
  return Object.fromEntries(trackKeys(lm,rm,bm).flatMap(k=>{
   const lv=own(lm,k),rv=own(rm,k),bv=own(bm,k),path=field+'/'+k,name=labels(k,lv,rv);
   let v;
   if(split&&abObj(lv)&&abObj(rv)&&(!b||abObj(bv))){
    const names={q:'quantité normale',r:'quantité reverse',qty:'quantité',buy:'prix d’achat',h:'cotes manuelles',ov:'cote manuelle',ovHistory:'historique des cotes manuelles',ah:'relevés automatiques',archivedH:'anciennes cotes manuelles'};
    const coupled=new Set(field==='owned'?['ov','ovD']:[]);
    const keys=trackKeys(lv,rv,bv).filter(f=>!coupled.has(f));
    v=Object.fromEntries(keys.flatMap(f=>{const val=pick(own(lv,f),own(rv,f),own(bv,f),path+'/'+f,name+' · '+(names[f]||f),['h','ovHistory','ah','archivedH'].includes(f));return val===undefined?[]:[[f,val]]}));
    if(field==='owned'){
     const override=x=>x?.ov==null?undefined:{ov:x.ov,ovD:x.ovD};const ov=pick(override(lv),override(rv),override(bv),path+'/override',name+' · cote manuelle');if(ov)Object.assign(v,ov);
    }
   }else v=pick(lv,rv,bv,path,name);
   return v===undefined?[]:[[k,v]];
  }));
 }
 const items=a=>Object.fromEntries((a||[]).map(v=>[v.id,v]));
 const itemLabel=(k,l,r)=>l?.name||r?.name||k;
 const tracked=[...new Set([...l.tracked,...r.tracked,...(b?.tracked||[])])].filter(k=>b?.tracked.includes(k)?l.tracked.includes(k)&&r.tracked.includes(k):l.tracked.includes(k)||r.tracked.includes(k)).sort();
 // Global dashboard snapshots are derived; keep both variants if dates overlap rather than blocking collection sync.
 const v={v:2,owned:mapMerge(l.owned,r.owned,b?.owned,'owned',labelOf,true),wish:mapMerge(l.wish,r.wish,b?.wish,'wish',k=>'Souhait · '+labelOf(k),false),
  graded:Object.values(mapMerge(items(l.graded),items(r.graded),items(b?.graded),'graded',itemLabel,true)),
  sealed:Object.values(mapMerge(items(l.sealed),items(r.sealed),items(b?.sealed),'sealed',itemLabel,true)),tracked,
  obs:pick(l.obs,r.obs,b?.obs,'obs','Relevés personnels',true),history:uniq(l.history,r.history).sort((x,y)=>String(x.d).localeCompare(String(y.d))),
  settings:mapMerge(l.settings,r.settings,b?.settings,'settings',k=>'Cotation · '+k,false)};
 return {v,conflicts};
}
function cacheChecked(cache){
 if(!abObj(cache)||!abObj(cache.data))throw Error('Cache des cotes non reconnu.');
 // Earlier catalogues can store numeric card numbers; normalise without changing ownership IDs.
 const c={...cache,data:Object.fromEntries(Object.entries(cache.data).map(([k,d])=>[k,{...d,cards:d?.cards?.map(x=>({...x,n:String(x.n??''),r:String(x.r??'')}))}]))};
 if(!abValidCache(c))throw Error('Une extension du cache est illisible. Aucune donnée remplacée.');return c;
}
async function syncLocate(name){
 const q=encodeURIComponent("name = '"+name+"' and 'appDataFolder' in parents and trashed = false");
 const j=await (await driveFetch('files?spaces=appDataFolder&q='+q+'&fields=nextPageToken,files(id,name,version,modifiedTime)&pageSize=100')).json();
 if(j.nextPageToken||j.files?.length>1)throw Error('Plusieurs sauvegardes Drive « '+name+' ». Aucun écrasement ; diagnostic nécessaire.');
 return j.files?.[0]||null;
}
async function syncRead(file){
 const resp=await driveFetch('files/'+encodeURIComponent(file.id)+'?alt=media');file.etag=resp.headers.get('etag');return resp.json();
}
const versionOf=f=>f?.id+'|'+(f?.version||f?.modifiedTime||'');
function syncBase(remote){
 if(!remote)return null;
 try{const cur=JSON.parse(localStorage.getItem(SYNC_BASE)||'null');if(cur?.id===remote.id)return shared(cur.data);
  const old=JSON.parse(localStorage.getItem(DRIVE_BASE)||'null');if(driveMeta?.id===remote.id&&old)return shared(old);
 }catch(e){console.warn('Base précédente indisponible',e)}return null;
}
function syncBefore(){return JSON.stringify(U)+'\u0000'+JSON.stringify(C)}
const auto=()=>localStorage.getItem(SYNC_AUTO)==='1';
function describe(v){if(v===undefined)return 'Absent / supprimé';if(v===null)return 'Non renseigné';if(typeof v!=='object')return String(v);if(v.ov!=null)return eur(v.ov);if(v.q!=null||v.r!=null)return (v.q||0)+' normale(s), '+(v.r||0)+' reverse';if(v.name)return v.name+(v.qty!=null?' · '+v.qty+' ex.':'');return JSON.stringify(v).slice(0,180);}
function chooseConflicts(rows,migration){
 const d=$('abSyncReview'),box=$('abSyncFields');box.replaceChildren();
 $('abSyncIntro').textContent=migration?'Première synchronisation unifiée. Les données présentes d’un seul côté sont conservées si aucun historique commun ne permet de prouver une suppression. Vérifie les choix ci-dessous.':'Les modifications sans conflit sont fusionnées. Choisis la valeur à conserver pour chaque différence ci-dessous.';
 for(const x of rows){const l=document.createElement('label');l.className='ab-conflict';l.textContent=x.label;const s=document.createElement('select');s.required=true;s.append(new Option('Choisir…',''),new Option('Cet appareil : '+describe(x.lv),'l'),new Option('Drive : '+describe(x.rv),'r'));l.append(s);box.append(l);}
 return new Promise(resolve=>{d.returnValue='';d.addEventListener('close',()=>resolve(d.returnValue==='ok'?Object.fromEntries(rows.map((x,i)=>[x.path,box.querySelectorAll('select')[i].value])):null),{once:true});d.showModal();});
}
async function applyLocal(data,cache,before){
 const keep=Object.fromEntries(Object.entries(U.settings||{}).filter(([k])=>!sharedSettings.includes(k)));
 const next={...U,...data,settings:{...keep,...data.settings},updated:new Date().toISOString()};
 const previous=C;
 try{await abPersistCache(cache);if(syncBefore()!==before){await abPersistCache(C);throw Error('Cet appareil a changé. Relance Synchroniser.');}localStorage.setItem(UKEY,JSON.stringify(next));}
 catch(e){await abPersistCache(syncBefore()===before?previous:C).catch(console.warn);throw Error('Écriture locale interrompue : '+e.message+' La copie Drive reste disponible.');}
 U=next;C=cache;
}
async function driveSync(mode='auto'){
 if(driveBusy||document.body.classList.contains('ab-locked'))return;if(!driveToken){driveBadge('disconnected','Connecte-toi avec Google pour synchroniser');return}
 if(mode!=='backup'&&(!abCacheReady||busy||abImportBusy||sbWorking||gbBusy||$('btnSRefresh').disabled||$('dlg').open)){driveBadge('pending','Ferme la fiche ou attends la fin de l’opération avant de synchroniser.');return}
 driveBusy=true;driveControls();driveBadge('checking','Comparaison de la collection et des cotations…');
 try{
  const remote=await syncLocate(SYNC_NAME),legacy=remote?null:await syncLocate(DRIVE_NAME),price=remote?null:await syncLocate(LEGACY_PRICE),file=remote||legacy;
  const [raw,oldPrices]=await Promise.all([file?syncRead(file):null,price?syncRead(price):null]);
  if(raw&&(raw.schema!==(remote?'AbsoluTCG-Drive-v2':'AbsoluTCG-Drive-v1')||!raw.data))throw Error('Format Drive non reconnu.');
  if(oldPrices&&(oldPrices.schema!=='AbsoluTCG-PriceCache-v1'||!abObj(oldPrices.sets)))throw Error('Ancien cache Drive non reconnu.');
  const cloudCache=raw?.cache??(oldPrices?{sets:null,setsAt:null,data:oldPrices.sets}:null);
  if(mode==='backup'){if(!raw){driveBadge('pending','Aucune sauvegarde Drive.');return}dl('AbsoluTCG_Drive_'+today()+'.json',JSON.stringify({...raw?.data,abCatalogue:cloudCache}),'application/json');driveBadge('synced','Sauvegarde de collection Drive téléchargée.');return;}
  let b=syncBase(file);
  if(remote&&!b&&driveMeta?.id){const old=await syncLocate(DRIVE_NAME);b=syncBase(old);}
  const before=syncBefore(),l=shared(U),r=raw?shared(raw.data):null;
  let merged=r?mergeShared(l,r,b):{v:l,conflicts:[]};
  if(!remote||merged.conflicts.length){
   if(mode!=='manual'){driveBadge(merged.conflicts.length?'conflict':'pending','Ouvre Réglages → Synchroniser pour valider les différences.');return}
   const choices=await chooseConflicts(merged.conflicts,!remote);
   if(!choices){driveBadge('pending','Synchronisation annulée. Aucune donnée modifiée.');return}
   if(r)merged=mergeShared(l,r,b,choices);
   if(merged.conflicts.length)throw Error('Choisis une version pour chaque différence.');
   // Retain a downloadable copy of both inputs before migration or explicit conflict resolution.
   if(raw&&remote)dl('AbsoluTCG_Drive_avant_fusion_'+today()+'.json',JSON.stringify({...r,abCatalogue:cloudCache}),'application/json');
   const snapshot={...l,abCatalogue:C};dl('AbsoluTCG_avant_fusion_'+today()+'.json',JSON.stringify(snapshot),'application/json');
  }
  const localCache=cacheChecked(C),cache=cloudCache?abMergeCache(cacheChecked(cloudCache),localCache):localCache;
  const payload={schema:'AbsoluTCG-Drive-v2',savedAt:new Date().toISOString(),data:merged.v,cache};
  if(syncBefore()!==before)throw Error('Des données ont changé pendant la vérification. Relance Synchroniser.');
  if(!remote||!eq(r,payload.data)||!eq(cloudCache,cache)){
   const latest=await syncLocate(SYNC_NAME);
   if(versionOf(latest)!==versionOf(remote)||syncBefore()!==before)throw Error('Drive ou cet appareil a changé. Relance Synchroniser.');
   if(!remote){for(const [ref,name] of [[legacy,DRIVE_NAME],[price,LEGACY_PRICE]])if(versionOf(await syncLocate(name))!==versionOf(ref))throw Error('Une ancienne sauvegarde a changé. Relance Synchroniser.');}
   if(syncBefore()!==before)throw Error('Cet appareil a changé. Relance Synchroniser.');
   await driveWrite(payload,remote);
  }
  const final=await syncLocate(SYNC_NAME),saved=final?await syncRead(final):null;
  if(!saved||!eq(shared(saved.data),merged.v)||!eq(saved.cache,cache)||syncBefore()!==before)throw Error('Une autre modification a eu lieu pendant l’envoi. Les données locales sont conservées ; relance Synchroniser.');
  if(!eq(l,merged.v)||!eq(C,cache))await applyLocal(merged.v,cache,before);
  try{localStorage.setItem(SYNC_BASE,JSON.stringify({id:final.id,data:merged.v}));}catch(e){driveBadge('error','Données synchronisées, mais stockage trop plein pour mémoriser la base.');return;}
  await renderSetSelect(false,true);render();
  driveBadge('synced','Synchronisé : collection et '+Object.keys(cache.data).length+' séries cotées · aucune requête RapidAPI.');
 }catch(e){driveBadge('error',e.message);console.error(e)}finally{driveBusy=false;driveControls()}
}
function driveLocalChanged(){if(driveBusy)return;if(!driveToken||!auto())return;clearTimeout(driveTimer);driveTimer=setTimeout(()=>driveSync(),2500);}
function driveCacheChanged(){driveLocalChanged()}
function driveCheck(){return driveSync('manual')}
async function syncClick(){try{await driveAuthorize(true);await driveCheck()}catch(e){driveBadge('error',e.message)}}
$('driveCheck').onclick=syncClick;$('driveLogin').onclick=async()=>{try{await driveAuthorize(true);driveBadge('pending','Google connecté. Clique sur Synchroniser.')}catch(e){driveBadge('error',e.message)}};
$('driveBackupRemote').onclick=async()=>{try{await driveAuthorize(true);await driveSync('backup')}catch(e){driveBadge('error',e.message)}};
$('driveAuto').checked=auto();$('driveAuto').onchange=e=>{localStorage.setItem(SYNC_AUTO,e.target.checked?'1':'0');if(e.target.checked&&driveToken)driveSync();};
$('driveLogout').onclick=()=>{if(driveToken&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(driveToken,()=>{});driveToken=null;clearTimeout(driveTimer);driveBadge('disconnected','Déconnecté de Google');};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&driveToken&&auto())driveSync()});
