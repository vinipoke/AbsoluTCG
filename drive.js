/* AbsoluTCG V15.6.5 - conservative collection sync and price-cache reconciliation */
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
function driveControls(){for(const id of ['drivePush','drivePull','driveLogin','driveCheck','driveBackupRemote']){const b=document.getElementById(id);if(b)b.disabled=driveBusy}}
function driveAutoEnabled(){return localStorage.getItem(DRIVE_AUTO)==='1'}
function driveSetAuto(v){localStorage.setItem(DRIVE_AUTO,v?'1':'0');document.getElementById('driveAuto').checked=v;if(v){driveBadge('pending','Automatique activé : connecte Google pour comparer les versions');if(driveToken)driveCheck()}else driveBadge('paused','Synchronisation automatique désactivée')}
function driveCleanData(){const data=JSON.parse(JSON.stringify(U));data.settings=data.settings||{};
 for(const k of ['tgKey','tgRemaining','tgProdPath','autoSync'])delete data.settings[k];
 return{schema:'AbsoluTCG-Drive-v1',savedAt:new Date().toISOString(),data}}
function driveCanonical(payload){
 const x=JSON.parse(JSON.stringify(payload.data));delete x.updated;
 // Device-specific preferences and request counters do not define collection changes.
 for(const k of ['gView','tgUse','tgEp','tgRemaining','tgProdPath','autoSync'])delete x.settings?.[k];
 return JSON.stringify(driveStable(x));
}
function driveStable(x){if(Array.isArray(x))return x.map(driveStable);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,driveStable(x[k])]));return x}
function driveBaseSave(payload){try{localStorage.setItem(DRIVE_BASE,JSON.stringify(payload.data))}catch(e){console.warn('Base de synchronisation non enregistrée',e)}}
function driveBaseRead(){try{return JSON.parse(localStorage.getItem(DRIVE_BASE)||'null')}catch(e){return null}}
function driveMergeThreeWay(local,remote,base){
 if(!base)return null;
 const same=(a,b)=>JSON.stringify(driveStable(a))===JSON.stringify(driveStable(b));
 const result=JSON.parse(JSON.stringify(local));
 // Merge quantities and card properties only when there is no conflicting edit to the same card.
 for(const field of ['owned','graded','sealed','obs','tracked']){
  const l=local[field],r=remote[field],b=base[field];
  if(same(l,r))continue;
  if(same(l,b)){result[field]=r;continue}
  if(same(r,b))continue;
  if(field==='owned'){
   const merged={...l};
   for(const key of new Set([...Object.keys(l||{}),...Object.keys(r||{}),...Object.keys(b||{})])){
    const lv=l?.[key],rv=r?.[key],bv=b?.[key];
    if(same(lv,rv))continue;
    if(same(lv,bv)){if(rv===undefined)delete merged[key];else merged[key]=rv}
    else if(!same(rv,bv))return null;
   }
   result.owned=merged;
  }else return null;
 }
 // Never merge differing settings, observations, or histories blindly.
 for(const field of ['settings','history']){
  if(same(local[field],remote[field]))continue;
  if(same(local[field],base[field]))result[field]=remote[field];
  else if(!same(remote[field],base[field])){
   if(field==='history')result.history=local.history||[];
   else return null;
  }
 }
 result.updated=new Date().toISOString();return result;
}
async function driveHash(payload){const raw=new TextEncoder().encode(driveCanonical(payload));const digest=await crypto.subtle.digest('SHA-256',raw);return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')}
function driveSaveMeta(file,hash,payload){driveMeta={id:file.id,modifiedTime:file.modifiedTime,hash};localStorage.setItem(DRIVE_META,JSON.stringify(driveMeta));if(payload)driveBaseSave(payload)}
async function driveAuthorize(interactive=true){if(driveToken)return driveToken;
 if(!interactive)throw Error('Connecte-toi à Google pour synchroniser.');
 if(!window.google?.accounts?.oauth2)throw Error('Google Identity Services indisponible : vérifie Internet.');
 return new Promise((resolve,reject)=>{
  const client=google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:DRIVE_SCOPE,
   callback:r=>{if(r.error||!r.access_token)return reject(Error(r.error||'Connexion annulée'));driveToken=r.access_token;driveBadge('checking','Connecté à Google, vérification…');resolve(driveToken)},
   error_callback:e=>reject(Error(e.message||e.type||'Connexion interrompue'))});
  client.requestAccessToken({prompt:''});
 })}
async function driveFetch(path,opts={}){const token=await driveAuthorize(false);const r=await fetch('https://www.googleapis.com/drive/v3/'+path,{...opts,headers:{Authorization:'Bearer '+token,...opts.headers}});
 if(r.status===401){driveToken=null;driveBadge('disconnected','Session expirée : reconnecte Google')}if(!r.ok)throw Error('Google Drive HTTP '+r.status+' : '+(await r.text()).slice(0,180));return r}
async function driveLocate(){const q=encodeURIComponent("name = '"+DRIVE_NAME+"' and 'appDataFolder' in parents and trashed = false");
 const r=await driveFetch('files?spaces=appDataFolder&q='+q+'&fields=files(id,name,modifiedTime),nextPageToken&pageSize=100');const j=await r.json();
 return(j.files||[]).sort((a,b)=>(b.modifiedTime||'').localeCompare(a.modifiedTime||''))[0]||null}
async function driveRead(file){const r=await driveFetch('files/'+encodeURIComponent(file.id)+'?alt=media');const p=await r.json();if(p.schema!=='AbsoluTCG-Drive-v1'||p.data?.v!==2)throw Error('Format Drive non reconnu');return p}
async function driveWrite(payload,file){const body=JSON.stringify(payload);let r;
 if(file){r=await fetch('https://www.googleapis.com/upload/drive/v3/files/'+encodeURIComponent(file.id)+'?uploadType=media',{
 method:'PATCH',headers:{Authorization:'Bearer '+driveToken,'Content-Type':'application/json'},body})}
 else{const boundary='absolutcg_'+Date.now();const multipart='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:DRIVE_NAME,parents:['appDataFolder'],mimeType:'application/json'})+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+body+'\r\n--'+boundary+'--';
 r=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{method:'POST',headers:{Authorization:'Bearer '+driveToken,'Content-Type':'multipart/related; boundary='+boundary},body:multipart})}
 if(!r.ok)throw Error('Envoi Drive impossible (HTTP '+r.status+') : '+(await r.text()).slice(0,160));return r.json()}
async function driveVersion(file){if(!file)return null;const r=await driveFetch('files/'+encodeURIComponent(file.id)+'?fields=id,modifiedTime');return r.json()}
function driveDownload(obj,name){const a=document.createElement('a');const u=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
function driveRestore(payload){const key=U.settings?.tgKey||'';U=payload.data;U.settings=U.settings||{};U.settings.tgKey=key;localStorage.setItem(UKEY,JSON.stringify(U))}
async function driveSync(mode='auto'){
 if(driveBusy)return;if(!driveToken){driveBadge('disconnected','Connecte-toi avec Google pour synchroniser');return}
 driveBusy=true;driveControls();driveBadge('checking','Comparaison des versions locale et Drive…');
 try{
  const remote=await driveLocate();const local=driveCleanData();const localHash=await driveHash(local);
  const remoteData=remote?await driveRead(remote):null;const remoteHash=remoteData?await driveHash(remoteData):null;
  const known=!!driveMeta&&driveMeta.id===(remote?.id||null);
  const localDirty=known?localHash!==driveMeta.hash:remote?localHash!==remoteHash:!!Object.keys(U.owned||{}).length||!!U.sealed?.length||!!U.graded?.length;
  const remoteDirty=known?remoteHash!==driveMeta.hash:remote?localHash!==remoteHash:false;
  if(mode==='backup'){if(!remoteData){driveBadge('pending','Aucune sauvegarde distante');return}driveDownload(remoteData,'AbsoluTCG_sauvegarde_Drive.json');driveBadge('synced','Copie Drive téléchargée');return}
  if(mode==='pull'){
   if(!remoteData){driveBadge('pending','Aucune sauvegarde sur Drive');return}
   if(localHash===remoteHash){driveSaveMeta(remote,remoteHash,remoteData);driveBadge('synced','Synchronisé : versions identiques');return}
   if(!confirm('Récupérer la version Google Drive et REMPLACER les données locales ?\nExporte d’abord une sauvegarde JSON si nécessaire.')){driveBadge('pending','Récupération annulée');return}
   driveDownload(local,'AbsoluTCG_sauvegarde_locale_avant_recuperation.json');driveRestore(remoteData);driveSaveMeta(remote,remoteHash,remoteData);location.reload();return;
  }
  if(mode==='push'){
   if(remote&&localHash===remoteHash){driveSaveMeta(remote,localHash,local);driveBadge('synced','Synchronisé : versions identiques');return}
   if(!confirm('Envoyer CETTE collection sur Google Drive et remplacer la version distante ?\nEn cas de conflit, une sauvegarde distante sera téléchargée.')){driveBadge('pending','Envoi annulé');return}
   if(remoteData)driveDownload(remoteData,'AbsoluTCG_sauvegarde_Drive_avant_remplacement.json');
   const latest=remote?await driveVersion(remote):await driveLocate();
   if((latest?.modifiedTime||null)!==(remote?.modifiedTime||null))throw Error('Drive a changé pendant la confirmation. Opération annulée.');
   await driveWrite(local,remote);const now=await driveLocate();driveSaveMeta(now,localHash,local);driveBadge('synced','Sauvegarde manuelle envoyée');return;
  }
  // Automatic mode never overwrites when there is no known common baseline.
  if(remote&&localHash===remoteHash){driveSaveMeta(remote,localHash,local);driveBadge('synced','✓ Synchronisé');return}
  if(!known&&remote){driveBadge('conflict','⚠ Versions différentes sans historique commun. Choisis Envoyer ou Récupérer après sauvegarde.');return}
  if(localDirty&&remoteDirty){
     const base=driveBaseRead();
     const merged=driveMergeThreeWay(local.data,remoteData.data,base);
     if(!merged){driveBadge('conflict','⚠ Conflit réel : modifications incompatibles. Sauvegarde les deux versions avant de choisir.');return}
     const payload={schema:'AbsoluTCG-Drive-v1',savedAt:new Date().toISOString(),data:merged};
     const latest=await driveVersion(remote);
     if(latest.modifiedTime!==remote.modifiedTime)throw Error('Drive a changé pendant la fusion. Aucun écrasement.');
     driveDownload(local,'AbsoluTCG_sauvegarde_locale_avant_fusion.json');
     await driveWrite(payload,remote);
     const now=await driveLocate();const hash=await driveHash(payload);
     driveRestore(payload);driveSaveMeta(now,hash,payload);
     driveBadge('synced','✓ Modifications compatibles fusionnées');location.reload();return;
    }
  if(remoteDirty){localStorage.setItem('absolutcg_last_auto_backup',JSON.stringify(local));driveRestore(remoteData);driveSaveMeta(remote,remoteHash,remoteData);driveBadge('synced','✓ Données récupérées depuis Drive');location.reload();return}
  if(localDirty){
   if(!remote&&!known){driveBadge('pending','Première sauvegarde : utilise Envoyer vers Drive une fois.');return;}
   const latest=remote?await driveVersion(remote):await driveLocate();
   if((latest?.modifiedTime||null)!==(remote?.modifiedTime||null))throw Error('Drive a changé : envoi suspendu, relance la vérification.');
   if(await driveHash(driveCleanData())!==localHash){driveBadge('pending','La collection a changé pendant la vérification : nouvel essai');setTimeout(()=>driveSync('auto'),1000);return;}
   await driveWrite(local,remote);const now=await driveLocate();driveSaveMeta(now,localHash,local);driveBadge('synced','✓ Modifications envoyées sur Drive');return;
  }
  driveBadge('synced','✓ Synchronisé');
 }catch(e){driveBadge('error','Erreur de synchronisation : '+e.message);console.error(e)}
 finally{driveBusy=false;driveControls()}
}
let lastLocalSave=0;
function driveLocalChanged(){lastLocalSave=Date.now();if(!driveAutoEnabled())return;driveBadge('pending','● Modifications locales à synchroniser');clearTimeout(driveTimer);if(driveToken)driveTimer=setTimeout(()=>driveSync('auto'),2500)}
function driveCheck(){return driveSync('auto')}
document.getElementById('driveLogin').addEventListener('click',async()=>{try{await driveAuthorize(true);await driveSync('auto')}catch(e){driveBadge('error','Connexion impossible : '+e.message)}});
document.getElementById('drivePush').addEventListener('click',()=>driveSync('push'));
document.getElementById('drivePull').addEventListener('click',()=>driveSync('pull'));
document.getElementById('driveCheck').addEventListener('click',()=>driveSync('auto'));
document.getElementById('driveBackupRemote').addEventListener('click',()=>driveSync('backup'));
document.getElementById('driveAuto').addEventListener('change',e=>driveSetAuto(e.target.checked));
document.getElementById('driveLogout').addEventListener('click',()=>{if(driveToken&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(driveToken,()=>{});driveToken=null;driveBadge('disconnected','Déconnecté de Google')});
document.getElementById('driveAuto').checked=driveAutoEnabled();
driveBadge('disconnected',driveAutoEnabled()?'Automatique activé. Connecte Google pour vérifier les versions.':'Automatique désactivé. Connecte Google pour vérifier les versions.');
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&driveToken&&driveAutoEnabled())driveCheck()});

/* AbsoluTCG V15.2.2 - separate, explicit price-cache transfer.
   No changes to the collection synchronizer, OAuth scope or pricing engine. */
const PRICE_FILE_NAME='absolutcg-price-cache-v1.json';
let priceBusy=false;
function priceMessage(text){const e=document.getElementById('priceSyncStatus');if(e)e.textContent=text}
function priceSnapshot(){
  // Only catalogue and price histories. No PIN, API key, ownership or personal data.
  const sets={};
  for(const [id,d] of Object.entries(C.data||{})){
    if(!d||!Array.isArray(d.cards)||!d.at)continue;
    sets[id]=JSON.parse(JSON.stringify(d));
  }
  return{schema:'AbsoluTCG-PriceCache-v1',exportedAt:new Date().toISOString(),sets};
}
function priceNewest(snapshot){return Object.values(snapshot.sets||{}).reduce((v,d)=>Math.max(v,Date.parse(d.at||0)||0),0)}
async function priceLocate(){
 const q=encodeURIComponent("name = '"+PRICE_FILE_NAME+"' and 'appDataFolder' in parents and trashed = false");
 const r=await driveFetch('files?spaces=appDataFolder&q='+q+'&fields=files(id,name,modifiedTime),nextPageToken&pageSize=100');
 const j=await r.json();return(j.files||[]).sort((a,b)=>(b.modifiedTime||'').localeCompare(a.modifiedTime||''))[0]||null;
}
async function priceRead(f){const r=await driveFetch('files/'+encodeURIComponent(f.id)+'?alt=media');const p=await r.json();
 if(p.schema!=='AbsoluTCG-PriceCache-v1'||!p.sets||typeof p.sets!=='object'||Array.isArray(p.sets))throw Error('Format de cache incompatible');
 return p;
}
async function priceWrite(snapshot,file){
 const body=JSON.stringify(snapshot);let r;
 if(file){r=await fetch('https://www.googleapis.com/upload/drive/v3/files/'+encodeURIComponent(file.id)+'?uploadType=media',{method:'PATCH',headers:{Authorization:'Bearer '+driveToken,'Content-Type':'application/json'},body});}
 else{const boundary='absolutcg_prices_'+Date.now();
 const multipart='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:PRICE_FILE_NAME,parents:['appDataFolder'],mimeType:'application/json'})+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+body+'\r\n--'+boundary+'--';
 r=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{method:'POST',headers:{Authorization:'Bearer '+driveToken,'Content-Type':'multipart/related; boundary='+boundary},body:multipart});}
 if(!r.ok)throw Error('Envoi des prix impossible (HTTP '+r.status+')');
 return r.json();
}
async function priceTransfer(mode){
 if(priceBusy||driveBusy)return;
 if(!driveToken){priceMessage('Connecte-toi d’abord avec Google.');return}
 priceBusy=true;for(const id of ['pricePush','pricePull'])document.getElementById(id).disabled=true;
 try{
  const remote=await priceLocate();const local=priceSnapshot();
  if(mode==='push'){
   if(!Object.keys(local.sets).length)throw Error('Aucune cotation locale à envoyer.');
   let remoteData=null;if(remote)remoteData=await priceRead(remote);
   const remoteMax=remoteData?priceNewest(remoteData):0,localMax=priceNewest(local);
   if(remoteMax>localMax)throw Error('Drive contient des cotations plus récentes : récupère-les d’abord.');
     // Preserve remote-only series and historical prices when sending.
     if(remoteData){for(const [id,d] of Object.entries(remoteData.sets)){
       local.sets[id]=local.sets[id]?(typeof abMergeSet==='function'?abMergeSet(d,local.sets[id]):(Date.parse(d.at||0)>Date.parse(local.sets[id].at||0)?d:local.sets[id])):d;
     }}
   if(!confirm('Envoyer les cotations de cet appareil sur Google Drive ?\nLa collection, les quantités et les clés API ne sont pas modifiées.'))return;
   const latest=remote?await driveVersion(remote):await priceLocate();
   if((latest?.modifiedTime||null)!==(remote?.modifiedTime||null))throw Error('Les cotations Drive ont changé : envoi annulé.');
   await priceWrite(local,remote);priceMessage('✓ Cotations envoyées ('+Object.keys(local.sets).length+' extensions).');
  }else{
   if(!remote)throw Error('Aucune sauvegarde de cotations sur Drive. Commence par un envoi depuis le PC.');
   const incoming=await priceRead(remote);const newer=[];const older=[];
   for(const [id,d] of Object.entries(incoming.sets)){
    if(!d||d.id!==id||!Array.isArray(d.cards)||!d.at)continue;
    const here=C.data[id];if(!here||Date.parse(d.at)>Date.parse(here.at||0)||Date.parse(d.tgAt||0)>Date.parse(here.tgAt||0))newer.push([id,d]);
    else older.push(id);
   }
   if(!newer.length){priceMessage('Aucune cotation distante plus récente. '+older.length+' extension(s) déjà à jour.');return}
   if(!confirm('Récupérer '+newer.length+' extension(s) plus récentes depuis Drive ?\nLes prix locaux de ces extensions seront remplacés. Cartes possédées et quantités inchangées.'))return;
   // Save full previous cache in localStorage first; if quota prevents this, abort.
   const backup=localStorage.getItem(CKEY);
   if(backup!=null)localStorage.setItem('absolutcg_price_cache_backup_v1',backup);
   const updated=JSON.parse(JSON.stringify(C));
   for(const [id,d] of newer)updated.data[id]=typeof abMergeSet==='function'?abMergeSet(updated.data[id],d):d;
   localStorage.setItem(CKEY,JSON.stringify(updated));
   C=updated;
   priceMessage('✓ '+newer.length+' extension(s) récupérée(s). Rechargement…');
   location.reload();
  }
 }catch(e){priceMessage('⚠ '+e.message);console.error(e)}
 finally{priceBusy=false;for(const id of ['pricePush','pricePull'])document.getElementById(id).disabled=false}
}
(function initPriceButtons(){
 const anchor=document.getElementById('driveStatus');if(!anchor)return;
 const panel=document.createElement('div');panel.className='panel';panel.id='priceSyncPanel';
 panel.innerHTML='<h3>💶 Cotations sur Google Drive</h3><p class="hint">Transfert manuel du cache des prix, indépendant de la collection. Aucun appel RapidAPI supplémentaire.</p><div class="row"><button type="button" id="pricePush">↑ Envoyer les cotations (cet appareil)</button><button type="button" id="pricePull">↓ Récupérer les cotations (cet appareil)</button></div><p class="hint" id="priceSyncStatus" role="status">Envoie depuis l’appareil le plus à jour, puis récupère sur l’autre.</p>';
 anchor.parentElement.append(panel);
 document.getElementById('pricePush').addEventListener('click',()=>priceTransfer('push'));
 document.getElementById('pricePull').addEventListener('click',()=>priceTransfer('pull'));
})();
