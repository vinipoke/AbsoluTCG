/* AbsoluTCG V13 - conservative Google Drive appDataFolder sync */
const GOOGLE_CLIENT_ID='1088261213668-d6gjpioqff0ck1lilqhe3jugmtntvg74.apps.googleusercontent.com';
const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.appdata';
const DRIVE_NAME='absolutcg-collection-v12.json'; // preserve V12 remote file
const DRIVE_META='absolutcg_sync_v13';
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
function driveCanonical(payload){const x=JSON.parse(JSON.stringify(payload.data));delete x.updated;return JSON.stringify(x)}
async function driveHash(payload){const raw=new TextEncoder().encode(driveCanonical(payload));const digest=await crypto.subtle.digest('SHA-256',raw);return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')}
function driveSaveMeta(file,hash){driveMeta={id:file.id,modifiedTime:file.modifiedTime,hash};localStorage.setItem(DRIVE_META,JSON.stringify(driveMeta))}
async function driveAuthorize(interactive=true){if(driveToken)return driveToken;
 if(!interactive)throw Error('Connecte-toi à Google pour synchroniser.');
 if(!window.google?.accounts?.oauth2)throw Error('Google Identity Services indisponible : vérifie Internet.');
 return new Promise((resolve,reject)=>{
  const client=google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:DRIVE_SCOPE,
   callback:r=>{if(r.error||!r.access_token)return reject(Error(r.error||'Connexion annulée'));driveToken=r.access_token;driveBadge('checking','Connecté à Google, vérification…');resolve(driveToken)},
   error_callback:e=>reject(Error(e.message||e.type||'Connexion interrompue'))});
  client.requestAccessToken({prompt:'consent'});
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
   if(localHash===remoteHash){driveSaveMeta(remote,remoteHash);driveBadge('synced','Synchronisé : versions identiques');return}
   if(!confirm('Récupérer la version Google Drive et REMPLACER les données locales ?\nExporte d’abord une sauvegarde JSON si nécessaire.')){driveBadge('pending','Récupération annulée');return}
   driveDownload(local,'AbsoluTCG_sauvegarde_locale_avant_recuperation.json');driveRestore(remoteData);driveSaveMeta(remote,remoteHash);location.reload();return;
  }
  if(mode==='push'){
   if(remote&&localHash===remoteHash){driveSaveMeta(remote,localHash);driveBadge('synced','Synchronisé : versions identiques');return}
   if(!confirm('Envoyer CETTE collection sur Google Drive et remplacer la version distante ?\nEn cas de conflit, une sauvegarde distante sera téléchargée.')){driveBadge('pending','Envoi annulé');return}
   if(remoteData)driveDownload(remoteData,'AbsoluTCG_sauvegarde_Drive_avant_remplacement.json');
   const latest=remote?await driveVersion(remote):await driveLocate();
   if((latest?.modifiedTime||null)!==(remote?.modifiedTime||null))throw Error('Drive a changé pendant la confirmation. Opération annulée.');
   await driveWrite(local,remote);const now=await driveLocate();driveSaveMeta(now,localHash);driveBadge('synced','Sauvegarde manuelle envoyée');return;
  }
  // Automatic mode never overwrites when there is no known common baseline.
  if(remote&&localHash===remoteHash){driveSaveMeta(remote,localHash);driveBadge('synced','✓ Synchronisé');return}
  if(!known&&remote){driveBadge('conflict','⚠ Versions différentes sans historique commun. Choisis Envoyer ou Récupérer après sauvegarde.');return}
  if(localDirty&&remoteDirty){driveBadge('conflict','⚠ Conflit : modifications sur deux appareils. Aucun écrasement automatique.');return}
  if(remoteDirty){localStorage.setItem('absolutcg_last_auto_backup',JSON.stringify(local));driveRestore(remoteData);driveSaveMeta(remote,remoteHash);driveBadge('synced','✓ Données récupérées depuis Drive');location.reload();return}
  if(localDirty){
   if(!remote&&!known){driveBadge('pending','Première sauvegarde : utilise Envoyer vers Drive une fois.');return;}
   const latest=remote?await driveVersion(remote):await driveLocate();
   if((latest?.modifiedTime||null)!==(remote?.modifiedTime||null))throw Error('Drive a changé : envoi suspendu, relance la vérification.');
   if(await driveHash(driveCleanData())!==localHash){driveBadge('pending','La collection a changé pendant la vérification : nouvel essai');setTimeout(()=>driveSync('auto'),1000);return;}
   await driveWrite(local,remote);const now=await driveLocate();driveSaveMeta(now,localHash);driveBadge('synced','✓ Modifications envoyées sur Drive');return;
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
