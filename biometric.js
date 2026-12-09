/* AbsoluTCG V14.2: WebAuthn local convenience unlock, PIN fallback. No backend authentication or data encryption. */
(()=>{'use strict';
const KEY='absolutcg_webauthn_v142';
const $=id=>document.getElementById(id);
const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
const to64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const from64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const concat=(a,b)=>{const o=new Uint8Array(a.length+b.length);o.set(a);o.set(b,a.length);return o};
const text=buf=>new TextDecoder().decode(buf);
const record=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{return null}};
const ready=()=>!!(window.PublicKeyCredential&&navigator.credentials&&crypto.subtle&&window.isSecureContext);
function status(t){$('bioStatus').textContent=t;const el=$('bioSettingsStatus');if(el)el.textContent=t}
function render(){const r=record();$('bioUnlock').hidden=!r;$('bioEnable').hidden=!!r;$('bioRemove').hidden=!r;
 $('bioSettings').textContent=r?'Déverrouillage par authentificateur activé sur cet appareil. Le PIN reste disponible.':'Active Windows Hello ou la biométrie Android après déverrouillage par PIN.';
 if(!ready()){status('WebAuthn indisponible sur cet appareil/navigateur.');$('bioEnable').disabled=true}}
function derToRaw(signature){const b=new Uint8Array(signature);if(b.length===64)return b;
 let i=0;if(b[i++]!==0x30)throw Error('Signature non DER');let len=b[i++];if(len&0x80){let n=len&0x7f;len=0;while(n--)len=(len<<8)|b[i++]}
 if(b[i++]!==0x02)throw Error('Signature invalide');const lr=b[i++];let r=b.slice(i,i+lr);i+=lr;
 if(b[i++]!==0x02)throw Error('Signature invalide');const ls=b[i++];let s=b.slice(i,i+ls);
 const norm=v=>{while(v.length>32&&v[0]===0)v=v.slice(1);if(v.length>32)throw Error('Signature invalide');const out=new Uint8Array(32);out.set(v,32-v.length);return out};return concat(norm(r),norm(s))}
async function verifyAssertion(credential,challenge,rec){
 if(!credential||to64(credential.rawId)!==rec.id)throw Error('Identifiant biométrique inconnu');
 const cd=JSON.parse(text(credential.response.clientDataJSON));
 if(cd.type!=='webauthn.get'||cd.challenge!==to64(challenge)||cd.origin!==location.origin||cd.crossOrigin)throw Error('Réponse d’authentification invalide');
 const auth=new Uint8Array(credential.response.authenticatorData);
 if(auth.length<37||!(auth[32]&0x01)||!(auth[32]&0x04))throw Error('Vérification de l’utilisateur absente');
 const rpHash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(location.hostname)));
 if(!rpHash.every((v,i)=>v===auth[i]))throw Error('Origine biométrique incorrecte');
 const key=await crypto.subtle.importKey('spki',from64(rec.spki),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',credential.response.clientDataJSON));
 const signed=concat(auth,hash);
 return crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,derToRaw(credential.response.signature),signed);
}
async function enroll(){if(!ready())throw Error('WebAuthn non disponible');
 const pinRecord=localStorage.getItem('absolutcg_pin_v14');if(!pinRecord)throw Error('Configure d’abord le PIN');
 const user=bytes(24);
 const cred=await navigator.credentials.create({publicKey:{challenge:bytes(32),rp:{name:'AbsoluTCG',id:location.hostname},user:{id:user,name:'absolutcg-local',displayName:'AbsoluTCG local'},pubKeyCredParams:[{type:'public-key',alg:-7}],authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'preferred',userVerification:'required'},timeout:60000,attestation:'none'}});
 if(!cred||!cred.response.getPublicKey)throw Error('Cet authentificateur ne permet pas l’enregistrement local.');
 const pub=cred.response.getPublicKey();if(!pub||cred.response.getPublicKeyAlgorithm()!==-7)throw Error('Clé publique incompatible');
 // Verify a signed challenge before enabling unlock.
 const id=to64(cred.rawId),candidate={id,spki:to64(pub)};
 const challenge=bytes(32);const assertion=await navigator.credentials.get({publicKey:{challenge,allowCredentials:[{id:cred.rawId,type:'public-key'}],userVerification:'required',timeout:60000}});
 if(!await verifyAssertion(assertion,challenge,candidate))throw Error('Vérification biométrique impossible');
 localStorage.setItem(KEY,JSON.stringify(candidate));render();status('Déverrouillage biométrique activé sur cet appareil.');
}
async function unlock(){const rec=record();if(!rec)return;const challenge=bytes(32);
 const assertion=await navigator.credentials.get({publicKey:{challenge,allowCredentials:[{id:from64(rec.id),type:'public-key'}],userVerification:'required',timeout:60000}});
 if(!await verifyAssertion(assertion,challenge,rec))throw Error('La signature biométrique n’a pas été validée');
 if(typeof window.absolUnlockAfterBiometric!=='function')throw Error('Déverrouillage indisponible');
 window.absolUnlockAfterBiometric();status('Déverrouillé avec Windows Hello ou la biométrie de l’appareil.');
}
$('bioEnable').addEventListener('click',async()=>{try{status('Configuration de Windows Hello / biométrie…');await enroll()}catch(e){status('Activation non terminée : '+(e.name==='NotAllowedError'?'opération annulée':e.message))}});
$('bioUnlock').addEventListener('click',async()=>{try{status('Vérification biométrique…');await unlock()}catch(e){status('Échec biométrique : '+(e.name==='NotAllowedError'?'opération annulée':e.message)+'. Utilise le PIN.')}});
$('bioRemove').addEventListener('click',()=>{if(!confirm('Désactiver le déverrouillage biométrique sur cet appareil ?'))return;localStorage.removeItem(KEY);render();status('Biométrie désactivée. Le PIN reste actif.');});
render();
})();
