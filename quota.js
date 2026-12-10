/* AbsoluTCG V15.2: RapidAPI local request guard and provider-reported remaining quota. */
const AQ_KEY='absolutcg_api_quota_v152';
const aqToday=()=>new Date().toLocaleDateString('en-CA');
function aqRead(){let x;try{x=JSON.parse(localStorage.getItem(AQ_KEY)||'null')}catch{};if(!x||x.day!==aqToday())x={day:aqToday(),count:0,limit:100,remote:null,remoteAt:null};return x}
let aq=aqRead();
function aqSave(){localStorage.setItem(AQ_KEY,JSON.stringify(aq))}
function aqRender(){const b=document.getElementById('apiQuotaButton'),d=document.getElementById('apiQuotaDetails');if(!b||!d)return;
 const localLeft=Math.max(0,aq.limit-aq.count);const actual=Number.isFinite(aq.remote)?aq.remote:null;
 b.textContent='📡 API : '+(actual!=null?actual+' restantes':'~'+localLeft+' local');
 b.classList.toggle('warn',localLeft<=Math.ceil(aq.limit*.2)||actual!=null&&actual<=20);b.classList.toggle('danger',localLeft===0||actual===0);
 d.textContent='Cet appareil : '+aq.count+' / '+aq.limit+' requêtes depuis le début du jour civil local. '+(actual==null?'Quota réel RapidAPI non communiqué.':'Dernier quota restant indiqué par RapidAPI : '+actual+' ('+new Date(aq.remoteAt).toLocaleString('fr-FR')+').');
 document.getElementById('apiQuotaLimit').value=aq.limit;
}
function aqRollover(){if(aq.day!==aqToday()){aq={day:aqToday(),count:0,limit:aq.limit,remote:null,remoteAt:null};aqSave()}}
function apiQuotaBefore(){aqRollover();if(aq.count>=aq.limit)throw Error('Limite locale RapidAPI atteinte ('+aq.limit+' requêtes). Modifie-la dans Réglages si nécessaire.');if(aq.remote===0)throw Error('RapidAPI indique 0 requête restante. Réessaie après renouvellement du quota.')}
function apiQuotaStarted(){aq.count++;if(Number.isFinite(aq.remote))aq.remote=Math.max(0,aq.remote-1);aqSave();aqRender()}
function apiQuotaResponse(r){const raw=r.headers.get('x-ratelimit-requests-remaining');if(raw!==null&&/^\d+$/.test(raw)){aq.remote=Number(raw);aq.remoteAt=new Date().toISOString();aqSave();aqRender()}}
document.getElementById('apiQuotaButton').addEventListener('click',()=>{const b=document.querySelector('#nav button[data-tab="settings"]');b?.click();document.querySelector('.api-panel')?.scrollIntoView({behavior:'smooth',block:'center'})});
document.getElementById('apiQuotaLimit').addEventListener('change',e=>{const n=Number(e.target.value);if(!Number.isInteger(n)||n<1||n>100000){e.target.value=aq.limit;return}aq.limit=n;aqSave();aqRender()});
// Existing V15.1 local counter may have requests already today. Avoid resetting it on upgrade.
if(aq.count===0&&typeof tgCount==='function'){const c=tgCount();if(c.d===today()&&c.n>0){aq.count=c.n;aqSave()}}
aqRender();setInterval(()=>{aqRollover();aqRender()},60000);
