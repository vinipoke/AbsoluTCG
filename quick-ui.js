/* AbsoluTCG V14.3: compact, non-obstructive sync indicator. */
(()=>{'use strict';
const button=document.getElementById('abDriveQuick');
const label=document.getElementById('abDriveLabel');
const source=document.getElementById('driveBadge');
const map={synced:'Drive synchronisé',checking:'Drive : vérification…',pending:'Drive : en attente',conflict:'Drive : conflit',error:'Drive : erreur',disconnected:'Drive non connecté',paused:'Drive : auto désactivée'};
function update(){if(!source)return;const state=source.dataset.state||'disconnected';button.dataset.state=state;label.textContent=map[state]||'Drive : '+state;button.title=source.textContent||label.textContent;}
new MutationObserver(update).observe(source,{childList:true,subtree:true,attributes:true,attributeFilter:['data-state']});update();
button.addEventListener('click',()=>{
 if(typeof driveToken==='undefined'||!driveToken){document.getElementById('driveLogin')?.click();return}
 document.getElementById('driveCheck')?.click();
});
})();
