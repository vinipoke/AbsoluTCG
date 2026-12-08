/* AbsoluTCG V12 - Google Drive appDataFolder, manual synchronization */
const GOOGLE_CLIENT_ID='1088261213668-d6gjpioqff0ck1lilqhe3jugmtntvg74.apps.googleusercontent.com';
const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.appdata';
const DRIVE_NAME='absolutcg-collection-v12.json';
let driveToken=null,driveClient=null,driveBusy=false;
const driveStatus=(msg)=>{const el=document.getElementById('driveStatus');if(el)el.textContent=msg};
const driveButtons=()=>{for(const id of ['drivePush','drivePull','driveLogin']){const b=document.getElementById(id);if(b)b.disabled=driveBusy}};
async function driveAuthorize(){
 if(!window.google?.accounts?.oauth2)throw Error('Bibliothèque Google non chargée. Vérifie ta connexion Internet.');
 if(driveToken)return driveToken;
 return new Promise((resolve,reject)=>{
  driveClient=google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:DRIVE_SCOPE,
   callback:r=>{if(r.error||!r.access_token){reject(Error(r.error||'Connexion annulée'));return}driveToken=r.access_token;driveStatus('Connecté à Google pour cette session');resolve(driveToken)},
   error_callback:e=>reject(Error(e.message||e.type||'Connexion interrompue'))});
  driveClient.requestAccessToken({prompt:'consent'});
 });
}
async function driveFetch(path,opts={}){
 const token=await driveAuthorize();
 const r=await fetch('https://www.googleapis.com/drive/v3/'+path,{...opts,headers:{Authorization:'Bearer '+token,...opts.headers}});
 if(r.status===401){driveToken=null;throw Error('Session Google expirée. Reconnecte-toi.')}
 if(!r.ok){let text=await r.text();throw Error('Google Drive HTTP '+r.status+' : '+text.slice(0,180))}
 return r;
}
async function driveLocate(){
 const q=encodeURIComponent("name = '"+DRIVE_NAME+"' and 'appDataFolder' in parents and trashed = false");
 const r=await driveFetch('files?spaces=appDataFolder&q='+q+'&fields=files(id,name,modifiedTime),nextPageToken&pageSize=100');
 const j=await r.json();return (j.files||[]).sort((a,b)=>(b.modifiedTime||'').localeCompare(a.modifiedTime||''))[0]||null;
}
function driveCleanData(){
 const data=JSON.parse(JSON.stringify(U));data.settings=data.settings||{};
 delete data.settings.tgKey;delete data.settings.tgRemaining;
 delete data.settings.tgProdPath;delete data.settings.autoSync;
 return {schema:'AbsoluTCG-Drive-v1',savedAt:new Date().toISOString(),data};
}
async function driveRead(file){const r=await driveFetch('files/'+encodeURIComponent(file.id)+'?alt=media');return r.json()}
async function driveWrite(payload,file){
 const body=JSON.stringify(payload);
 if(file){const r=await fetch('https://www.googleapis.com/upload/drive/v3/files/'+encodeURIComponent(file.id)+'?uploadType=media',{
  method:'PATCH',headers:{Authorization:'Bearer '+driveToken,'Content-Type':'application/json'},body});
  if(!r.ok)throw Error('Échec de la mise à jour Drive (HTTP '+r.status+')');return r.json();}
 const boundary='absolutcg_'+Date.now();
 const multipart='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:DRIVE_NAME,parents:['appDataFolder'],mimeType:'application/json'})+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+body+'\r\n--'+boundary+'--';
 const r=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{
  method:'POST',headers:{Authorization:'Bearer '+driveToken,'Content-Type':'multipart/related; boundary='+boundary},body:multipart});
 if(!r.ok)throw Error('Création Drive impossible (HTTP '+r.status+') : '+(await r.text()).slice(0,150));return r.json();
}
async function driveAction(action){
 if(driveBusy)return;driveBusy=true;driveButtons();driveStatus('Connexion à Google Drive…');
 try{
  await driveAuthorize();const remote=await driveLocate();
  if(action==='pull'){
   if(!remote){driveStatus('Aucune sauvegarde sur Drive. Commence par envoyer depuis ton PC.');return}
   const payload=await driveRead(remote);
   if(payload.schema!=='AbsoluTCG-Drive-v1'||!payload.data||payload.data.v!==2)throw Error('Format de sauvegarde non reconnu.');
   if(!confirm('REMPLACER la collection de cet appareil par celle de Google Drive ('+new Date(payload.savedAt).toLocaleString('fr-FR')+') ?\n\nExporte d’abord une sauvegarde JSON si tu as des modifications locales.')){driveStatus('Récupération annulée');return}
   const key=U.settings.tgKey||'';
   U=payload.data;U.settings=U.settings||{};U.settings.tgKey=key;
   localStorage.setItem(UKEY,JSON.stringify(U));driveStatus('Collection récupérée. Rechargement…');location.reload();return;
  }
  const payload=driveCleanData();
  if(remote){
   const old=await driveRead(remote);
   if(!confirm('REMPLACER la sauvegarde Google Drive datée du '+new Date(old.savedAt||remote.modifiedTime).toLocaleString('fr-FR')+' par la collection de CET appareil ?\n\nSi tu as modifié l’autre appareil, récupère d’abord ses données.')){driveStatus('Envoi annulé');return}
   // Recheck remote version to avoid a concurrent overwrite during confirmation.
   const latest=await driveLocate();if(latest?.modifiedTime!==remote.modifiedTime)throw Error('La sauvegarde distante a changé. Réessaie après récupération.');
  }else if(!confirm('Créer la première sauvegarde de ta collection sur Google Drive ? Les données ne sont pas chiffrées de bout en bout.')){driveStatus('Envoi annulé');return}
  await driveWrite(payload,remote);driveStatus('Sauvegarde envoyée sur Google Drive : '+new Date().toLocaleString('fr-FR'));
 }catch(e){driveStatus('Erreur : '+e.message);console.error('Drive sync:',e)}
 finally{driveBusy=false;driveButtons()}
}
document.getElementById('driveLogin').addEventListener('click',async()=>{try{await driveAuthorize()}catch(e){driveStatus('Connexion impossible : '+e.message)}});
document.getElementById('drivePush').addEventListener('click',()=>driveAction('push'));
document.getElementById('drivePull').addEventListener('click',()=>driveAction('pull'));
document.getElementById('driveLogout').addEventListener('click',()=>{if(driveToken&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(driveToken,()=>{});driveToken=null;driveStatus('Session Google déconnectée')});
