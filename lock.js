/* AbsoluTCG V14.1: local PIN screen lock, not data encryption. */
(()=>{'use strict';
const KEY='absolutcg_pin_v14',MIN=6,ITER=180000,IDLE=5*60*1000;
const $=id=>document.getElementById(id);
let unlocked=false,lastActivity=Date.now(),failed=0,waitUntil=0,hiddenAt=0;
const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const fromHex=h=>new Uint8Array(h.match(/../g).map(x=>parseInt(x,16)));
async function derive(pin,salt){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},key,256)))}
function stored(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{return null}}
function valid(s){return /^\d{6}$/.test(s)}
function msg(t){$('pinMessage').textContent=t}
function mode(){const setup=!stored();$('pinTitle').textContent=setup?'Créer ton code PIN':'Déverrouiller AbsoluTCG';$('pinConfirmWrap').hidden=!setup;$('pinSubmit').textContent=setup?'Créer et déverrouiller':'Déverrouiller';$('pinHelp').textContent=setup?'Choisis 6 chiffres. Le code reste sur cet appareil et ne sera pas envoyé sur Google Drive.':'Saisis ton code PIN local à 6 chiffres.';$('pinCode').value='';$('pinConfirm').value='';msg('')}
function lock(){unlocked=false;document.body.classList.add('ab-locked');$('lockScreen').hidden=false;$('googlePrompt').hidden=true;mode();$('pinCode').focus()}
window.absolUnlockAfterBiometric=()=>{if(!stored())return;open()};
function open(){unlocked=true;lastActivity=Date.now();document.body.classList.remove('ab-locked');$('lockScreen').hidden=true;
 if(typeof driveToken!=='undefined'&&!driveToken){$('googlePrompt').hidden=false}else $('googlePrompt').hidden=true;
}
$('pinForm').addEventListener('submit',async e=>{e.preventDefault();const pin=$('pinCode').value,record=stored();if(Date.now()<waitUntil){msg('Patiente encore '+Math.ceil((waitUntil-Date.now())/1000)+' secondes.');return}if(!valid(pin)){msg('Le code doit comporter exactement 6 chiffres.');return}
 $('pinSubmit').disabled=true;
 try{if(!record){if(pin!==$('pinConfirm').value){msg('Les deux codes ne correspondent pas.');return}const salt=bytes(16);const hash=await derive(pin,salt);localStorage.setItem(KEY,JSON.stringify({salt:hex(salt),hash,iterations:ITER}));open()}
 else{const hash=await derive(pin,fromHex(record.salt));if(hash===record.hash){failed=0;open()}else{failed++;if(failed>=5){waitUntil=Date.now()+30000;failed=0}msg('Code incorrect'+(waitUntil>Date.now()?' : attends 30 secondes.':'.'))}}}
 catch(err){msg('Erreur de sécurité : '+err.message)}finally{$('pinSubmit').disabled=false;$('pinCode').value='';$('pinConfirm').value=''}});
$('lockNow').addEventListener('click',lock);
$('googlePromptButton').addEventListener('click',()=>{if(typeof driveToken!=='undefined'&&driveToken){$('googlePrompt').hidden=true;return}const btn=$('driveLogin');if(btn)btn.click();$('googlePrompt').hidden=true});
$('googlePromptLater').addEventListener('click',()=>$('googlePrompt').hidden=true);
for(const evt of ['pointerdown','keydown','touchstart'])document.addEventListener(evt,()=>{if(unlocked)lastActivity=Date.now()},{passive:true});
setInterval(()=>{if(unlocked&&Date.now()-lastActivity>IDLE)lock()},10000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=Date.now();else if(unlocked&&hiddenAt&&Date.now()-hiddenAt>IDLE)lock()});
// A PIN is intentionally local to each browser profile. No PIN recovery without resetting site lock settings.
lock();
})();
