import {startTracker,Recorder,frameVec,staticVec,STATIC,resample,classify,buildDB,round,api,gate,accuracy} from './sign.js';
const $=s=>document.querySelector(s);let sdb=null,auth='',signs={},cur='',mode='rec',sl=L.lang;const sub=()=>Object.fromEntries(Object.entries(signs).filter(([k])=>L.signLang(k)===sl));
$('#sl').value=sl;$('#sl').onchange=e=>{sl=e.target.value;cur='';render()};
const H=()=>({'content-type':'application/json','x-natiq':'1'}),msg=t=>$('#msg').textContent=t;
let ME=null;
// every request goes through here: a lost login sends you back to the sign-in page
const call=async(p,o)=>{const r=await fetch('/api/'+p,o).catch(()=>null);if(!r)return{_s:0};if(r.status===401){location.href='login.html?next=admin.html';return{_s:401}}const j=await r.json().catch(()=>({}));j._s=r.status;return j};
const save=async n=>{msg(L.t('adm.saving'));const s=signs[n];const r=await call('sign',{method:'PUT',headers:H(),body:JSON.stringify({name:n,type:s.type,clips:s.clips,category:s.category})});msg(r.ok?L.t('adm.saved'):(r._s===413||r.error==='too_large')?L.t('adm.toolarge'):L.t('adm.savefail'));return !!r.ok};
$('#out').onclick=async()=>{await call('logout',{method:'POST',headers:H()});location.href='login.html'};
async function boot(){
 const r=await fetch('/api/me').catch(()=>null);
 if(!r){$('#boot').textContent=L.t('adm.err.server');return}
 if(r.status===401){location.href='login.html?next=admin.html';return}
 const d=await r.json().catch(()=>({}));if(!d.user){$('#boot').textContent=L.t('adm.err.server');return}
 ME=d.user;$('#boot').style.display='none';$('#app').style.display='';$('#out').style.display='';$('#who').textContent=ME.username;
 if(ME.isOwner){$('#accts').style.display='';loadAccounts()}
 init()}
// signs come in pages (Vercel limits one response to 4.5 MB)
async function loadAll(){const out={};let after='',n=0;for(;;){const d=await call('admin/signs?after='+encodeURIComponent(after));Object.assign(out,d.signs||{});n=Object.keys(out).length;msg(L.t('adm.loading',{n}));if(!d.next||d.next<=after)break;after=d.next}msg('');return out}
// ---- administrator accounts (owner only)
async function loadAccounts(){const d=await call('admin/accounts');renderAccounts(d.accounts||[])}
function renderAccounts(list){const box=$('#acctlist');box.innerHTML='';
 const order={pending:0,approved:1,rejected:2};list.sort((a,b)=>order[a.status]-order[b.status]||a.id-b.id);
 list.forEach(a=>{const d=document.createElement('div');d.className='row';d.style.cssText='padding:8px 0;border-top:1px solid var(--line)';
  const t=document.createElement('div');t.className='grow';const nm=document.createElement('b');nm.textContent=a.username;nm.dir='ltr';const em=document.createElement('span');em.className='mut';em.dir='ltr';em.textContent=' '+a.email;
  const st=document.createElement('span');st.className='chip tok';st.style.cursor='default';st.textContent=L.t('adm.acc.'+(a.isOwner?'owner':a.status));t.append(nm,em,' ',st);d.append(t);
  const b=(txt,act,cls)=>{const x=document.createElement('button');x.textContent=L.t(txt);x.className=cls||'ghost';x.onclick=async()=>{x.disabled=true;const r=await call('admin/accounts',{method:'POST',headers:H(),body:JSON.stringify({id:a.id,action:act})});if(r.accounts)renderAccounts(r.accounts);else x.disabled=false};d.append(x)};
  if(!a.isOwner&&a.id!==undefined){if(a.status==='pending'){b('adm.acc.approve','approve','ok');b('adm.acc.reject','reject','bad')}else if(a.status==='approved')b('adm.acc.revoke','revoke','bad');else b('adm.acc.approve','approve','ok')}
  box.append(d)});
 if(!list.length)box.textContent=L.t('adm.acc.none')}
document.querySelectorAll('[name=m]').forEach(r=>r.onchange=()=>{mode=r.value;$('#res').textContent=''});
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let editing='';
const warns=s=>{const st=STATIC.includes(s.type),w=[];if(s.clips.length<(st?80:30))w.push(L.t('adm.w.few',{n:s.clips.length,r:st?80:30}));if(st&&s.clips.length){const Lh=s.clips.some(x=>x.slice(0,168).some(Boolean)),Rh=s.clips.some(x=>x.slice(168).some(Boolean));if(Lh!==Rh)w.push(L.t('adm.w.hand',{h:L.t(Lh?'adm.left':'adm.right')}))}return w};
function cats(){return [...new Set(Object.entries(signs).filter(([n])=>L.signLang(n)===sl).map(([n,s])=>s.category).filter(Boolean))].sort()}
function fillFilters(){const fc=$('#fc'),v=fc.value,c=cats();fc.innerHTML='';
 [['',L.t('adm.f.allcats')],['__none',L.t('adm.f.nocat')],...c.map(x=>[x,x])].forEach(([val,t])=>{const o=document.createElement('option');o.value=val;o.textContent=t;fc.append(o)});
 fc.value=[...fc.options].some(o=>o.value===v)?v:'';
 const dl=$('#cats');dl.innerHTML='';c.forEach(x=>{const o=document.createElement('option');o.value=x;dl.append(o)})}
function editForm(d,n,s){const f=document.createElement('div');f.className='row';f.style.marginTop='8px';
 const mk=(tag,attrs)=>Object.assign(document.createElement(tag),attrs),nm=mk('input',{value:L.signName(n)}),lg=mk('select'),tp=mk('select'),ct=mk('input',{value:s.category||'',placeholder:L.t('adm.cat')});
 nm.style.width='160px';ct.style.width='150px';ct.setAttribute('list','cats');nm.placeholder=L.t('adm.e.name');
 [['ar','العربية'],['en','English']].forEach(([v,t])=>lg.append(mk('option',{value:v,textContent:t})));lg.value=L.signLang(n);
 ['word','still','letter','number','command'].forEach(v=>tp.append(mk('option',{value:v,textContent:L.t('adm.t.'+v)})));tp.value=s.type;
 const ok=mk('button',{textContent:L.t('adm.e.save'),className:'ok'}),no=mk('button',{textContent:L.t('adm.e.cancel'),className:'ghost'});
 no.onclick=()=>{editing='';render()};ok.onclick=()=>applyEdit(n,{name:nm.value,lang:lg.value,type:tp.value,cat:ct.value.trim()});
 f.append(nm,lg,tp,ct,ok,no);d.append(f)}
async function applyEdit(old,{name,lang,type,cat}){const s=signs[old];name=name.trim().toLowerCase();if(!name)return;
 if(STATIC.includes(type)!==STATIC.includes(s.type)){msg(L.t('adm.e.family'));return}
 const nk=L.signKey(name,lang);if(nk!==old&&signs[nk]){msg(L.t('adm.e.exists'));return}
 const ns={...s,type};if(cat)ns.category=cat;else delete ns.category;
 if(nk!==old){signs[nk]=ns;delete signs[old]}else signs[old]=ns;
 const ok=await save(nk);
 if(!ok){if(nk!==old){delete signs[nk];signs[old]=s}else signs[old]=s;editing=old;render();return}
 if(nk!==old){await call('sign?name='+encodeURIComponent(old),{method:'DELETE',headers:H()});if(cur===old)cur=nk}
 editing='';render()}
function render(){sdb=null;fillFilters();const l=$('#list');l.innerHTML='';let tot=0,shown=0,all=0;
 const q=L.norm($('#q').value.trim()),ft=$('#ft').value,fc=$('#fc').value,fw=$('#fw').checked;
 Object.entries(signs).filter(([n])=>L.signLang(n)===sl).forEach(([n,s])=>{tot+=s.clips.length;all++;const w=warns(s);
  if(q&&!L.norm(L.signName(n)).includes(q)&&!L.norm(s.category||'').includes(q))return;
  if(ft&&s.type!==ft)return;if(fc&&(fc==='__none'?s.category:s.category!==fc))return;if(fw&&!w.length)return;shown++;
  const d=document.createElement('div');d.className='card';d.style.cssText='padding:10px;margin-bottom:8px'+(n===cur?';border-color:var(--pri)':'');
  d.innerHTML=`<div class="row"><b class="grow"><bdi>${esc(L.signName(n))}</bdi> <span class="mut">(${L.t('adm.t.'+s.type)}${s.category?' · <bdi>'+esc(s.category)+'</bdi>':''}) · ${L.t('adm.clips',{n:s.clips.length})}</span></b></div>`;
  const r=d.firstChild;const b=(t,f,c)=>{const x=document.createElement('button');x.textContent=t;x.className=c||'ghost';x.onclick=f;r.append(x)};
  b(n===cur?L.t('adm.selected'):L.t('adm.select'),()=>{cur=n;render()},n===cur?'ok':'ghost');
  b(L.t('adm.edit'),()=>{editing=n;render()});
  b(L.t('adm.undoclip'),async()=>{s.clips.pop();render();await save(n)});
  b(L.t('adm.delete'),async()=>{if(!confirm(L.t('adm.confirm',{n:L.signName(n)})))return;delete signs[n];if(cur===n)cur='';render();await call('sign?name='+encodeURIComponent(n),{method:'DELETE',headers:H()});msg(L.t('adm.deleted'))},'bad');
  if(editing===n)editForm(d,n,s);
  if(w.length)d.insertAdjacentHTML('beforeend','<div style="color:var(--bad);font-size:13px;margin-top:6px">⚠ '+w.join(' · ')+'</div>');l.append(d)});
 $('#tot').textContent='· '+L.t('adm.tot',{n:tot});$('#cnt').textContent=all?L.t('adm.f.count',{a:shown,b:all}):'';
 if(!l.children.length)l.innerHTML='<p class="mut">'+L.t(all?'adm.f.none':'adm.nosigns')+'</p>'}
['q','ft','fc','fw'].forEach(i=>{$('#'+i).addEventListener(i==='q'?'input':'change',render)});
$('#add').onclick=async()=>{if(!$('#nm').value.trim())return;const n=L.signKey($('#nm').value.trim().toLowerCase(),sl);if(!signs[n]){signs[n]={type:$('#tp').value,clips:[]};if($('#nc').value.trim())signs[n].category=$('#nc').value.trim()}cur=n;$('#nm').value='';render();await save(n)};
async function init(){signs=await loadAll();render();chkBackup();
 const say=t=>$('#status').textContent=t,ST={ready:L.t('st.ready'),rec:L.t('adm.st.rec'),think:L.t('adm.st.think')};
 const rec=new Recorder(frames=>{const v=resample(frames);
  if(mode==='test'){const db=buildDB(sub(),40,false);if(!db.length){$('#res').textContent=L.t('adm.noclips');return}const r=classify(v,db,'dtw');
   $('#res').innerHTML=r.top.map(([n,d],i)=>`${i?'':'<b>'}${L.signName(n)}${i?'':'</b>'} <span class="mut">(${L.t('adm.dist')} ${d.toFixed(1)})</span>`).join('<br>')+`<br><span class="mut">${L.t('adm.conf')} ${Math.round(r.conf*100)}%</span>`;return}
  if(!cur){$('#res').textContent=L.t('adm.selfirst');return}
  signs[cur].clips.push(round(v));render();save(cur);$('#res').textContent=L.t('adm.clipsaved',{n:signs[cur].clips.length,s:L.signName(cur)})},s=>say(ST[s]));
 let burst=null,armed=true,lastCap=0,gone=0;const stat=()=>cur&&signs[cur]&&STATIC.includes(signs[cur].type);
 const endBurst=()=>{if(burst&&burst.length>=5){signs[cur].clips.push(...burst);render();save(cur);$('#res').textContent=L.t('adm.samplessaved',{n:burst.length,s:L.signName(cur)});say(L.t('adm.lower'))}burst=null;armed=false};
 const onFrame=r=>{const now=performance.now(),has=!!r.landmarks?.length;
  if(mode==='test'&&has){if(!sdb)sdb=buildDB(sub(),70,true);if(sdb.length){const q=classify(staticVec(r),sdb);$('#live').textContent=L.t('adm.live')+q.top.map(([n,d])=>L.signName(n)+' ('+d.toFixed(1)+')').join(' · ')+(q.top[0][1]<=gate()?L.t('adm.acc'):L.t('adm.far'))}}
  if(mode==='rec'&&stat()){if(!has){gone=gone||now;if(now-gone>400){if(burst)endBurst();armed=true;if(!burst)say(L.t('st.ready'))}return}gone=0;
   if(!burst&&armed)burst=[];if(burst&&now-lastCap>110){lastCap=now;burst.push(round(staticVec(r)));say(L.t('adm.burst',{n:burst.length}))}
   if(burst&&burst.length>=40)endBurst();return}
  rec.push(frameVec(r),has,now)};
 try{await startTracker($('#v'),$('#c'),onFrame);say(L.t('st.ready'))}catch(e){say(L.t('err.cam')+e.message)}}
$('#exp').onclick=()=>{localStorage.setItem('lastExport',Date.now());chkBackup();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({signs})]));a.download='natiq-samples.json';a.click()};
$('#imp').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());let k=0;for(const[n,s]of Object.entries(d.signs||{})){signs[n]=s;await save(n);k++}render();msg(L.t('adm.imported',{n:k}))}catch(x){msg(L.t('adm.impfail')+x.message)}};

function chkBackup(){const le=+localStorage.getItem('lastExport')||0,days=(Date.now()-le)/864e5;
 $('#warn').innerHTML=Object.keys(signs).length&&(!le||days>7)?'<p style="color:var(--bad);margin:0 0 10px">⚠ '+(le?L.t('adm.bak.days',{n:Math.floor(days)}):L.t('adm.bak.none'))+L.t('adm.bak.use')+'</p>':''}
$('#gate').value=gate();$('#gv').textContent=gate();$('#gate').oninput=e=>{localStorage.setItem('gate',e.target.value);$('#gv').textContent=e.target.value};
$('#rep').onclick=async()=>{const o=$('#report');o.textContent=L.t('adm.rep.run');const R=await accuracy(sub());
 if(!R.length){o.textContent=L.t('adm.rep.few');return}
 o.innerHTML=R.map(g=>{const rows=Object.entries(g.per).map(([n,[a,b]])=>[n,a/b,a,b]).sort((x,y)=>x[1]-y[1]),A=rows.reduce((s,r)=>s+r[2],0),B=rows.reduce((s,r)=>s+r[3],0);
  return `<h3 style="margin:12px 0 4px">${g.stat?L.t('adm.rep.still'):L.t('adm.rep.moving')}: ${Math.round(100*A/B)}% ${L.t('adm.rep.overall')} (${A}/${B})</h3>`+rows.map(r=>`<div>${r[1]<.8?'⚠ ':''}${L.signName(r[0])}: ${Math.round(r[1]*100)}% <span class="mut">(${r[2]}/${r[3]})</span></div>`).join('')+'<div class="mut" style="margin-top:6px">'+L.t('adm.rep.conf')+(Object.entries(g.conf).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v])=>k.replace(/ar:/g,'')+' ('+v+')').join(', ')||L.t('adm.rep.none'))+'</div>'}).join('')+'<p class="mut">'+L.t('adm.rep.note')+'</p>'};

boot();
