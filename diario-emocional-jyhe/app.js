/* Diário Emocional My Mentor. Dados só no aparelho (IndexedDB). Sem rede, exceto o backup opcional no Google Drive da própria pessoa. */
"use strict";
try{if(window.self!==window.top)document.documentElement.classList.add("em-iframe")}catch(e){document.documentElement.classList.add("em-iframe")}
const HEX="jyhe",DBN="mm-diario-"+HEX,ST="kv",ITER=310000;
const EMO0=[["alegria","Alegria","#E2A93B",0],["calma","Calma","#8BA888",0],["gratidao","Gratidão","#C98B6B",0],["esperanca","Esperança","#B9A35A",0],["tristeza","Tristeza","#7D7A8C",1],["ansiedade","Ansiedade","#D08A3E",1],["raiva","Raiva","#9E3B24",1],["medo","Medo","#6B5B73",1],["frustracao","Frustração","#A86A3D",1],["cansaco","Cansaço","#A89E8C",1],["solidao","Solidão","#6F7F7A",1],["vergonha","Vergonha","#D48C8C",1],["desespero","Desespero","#3D382F",1]];
const CORES_U=["#C47A4E","#5E4A2E","#D3B284","#6B2716","#B5AA98","#7A8C5E","#B8798A","#8A6F9E","#C9A227","#4F6B5E","#A3543F","#8C857A"];
const CRISE=["tristeza","solidao","medo","desespero"];
const SUGEST=["Que raiva","Merda","Socorro","Respira","Calma","Aff"];
const MESES=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const MES3=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const SEM3=["dom","seg","ter","qua","qui","sex","sáb"];
const SEMN=["domingo","segunda-feira","terça-feira","quarta-feira","quinta-feira","sexta-feira","sábado"];

/* ---------- utilidades ---------- */
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const pad=n=>String(n).padStart(2,"0");
const iso=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const pd=s=>{const a=s.split("-").map(Number);return new Date(a[0],a[1]-1,a[2])};
const hoje=()=>iso(new Date());
const agoraHM=()=>{const d=new Date();return pad(d.getHours())+":"+pad(d.getMinutes())};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return iso(d)};
const diff=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const brD=s=>{const a=s.split("-");return a[2]+"/"+a[1]+"/"+a[0]};
const brD2=s=>{const a=s.split("-");return a[2]+"/"+a[1]};
const dec=(v,c)=>v.toLocaleString("pt-BR",{minimumFractionDigits:c==null?1:c,maximumFractionDigits:c==null?1:c});
const validData=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&iso(pd(s))===s;
const validHora=s=>typeof s==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const cap=s=>s.replace(/^./,c=>c.toUpperCase());
const dataLonga=s=>{const d=pd(s);return d.getDate()+" de "+MESES[d.getMonth()]};

/* ---------- armazenamento (mesmo padrão da Carteira) ---------- */
let D=null,KEY=null,META=null,view="hoje",_db=null,SESSAO=0;
function idb(){if(_db)return Promise.resolve(_db);return new Promise((res,rej)=>{const q=indexedDB.open(DBN,1);q.onupgradeneeded=()=>q.result.createObjectStore(ST);q.onsuccess=()=>{_db=q.result;res(_db)};q.onerror=()=>rej(q.error)})}
async function iget(k){const db=await idb();return new Promise((res,rej)=>{const t=db.transaction(ST).objectStore(ST).get(k);t.onsuccess=()=>res(t.result);t.onerror=()=>rej(t.error)})}
async function iputs(obj){const db=await idb();return new Promise((res,rej)=>{const tx=db.transaction(ST,"readwrite");const os=tx.objectStore(ST);for(const k in obj)os.put(obj[k],k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error)})}
async function derive(pin,salt,iter){const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt:salt,iterations:iter,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function cifrar(obj,key){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv:iv},key,new TextEncoder().encode(JSON.stringify(obj)));return{iv:iv,ct:new Uint8Array(ct)}}
async function decifrar(rec,key){const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:rec.iv},key,rec.ct);return JSON.parse(new TextDecoder().decode(pt))}
let _fila=Promise.resolve();
function save(){_fila=_fila.then(async()=>{const data=META.enc?await cifrar(D,KEY):D;await iputs({data:data});driveSujo()}).catch(e=>{console.warn(e);toast("Não foi possível salvar neste aparelho.")});return _fila}
let _st=null;function saveLogo(){clearTimeout(_st);_st=setTimeout(save,700)}
function novo(){return{v:1,app:"diario-emocional",emo:EMO0.map(e=>({id:e[0],nome:e[1],cor:e[2],dificil:!!e[3],padrao:true,oculta:false})),reg:[],botao:{rotulo:"Que raiva",som:false,vibrar:true,dias:{}},resp:{dias:{}},prefs:{lastBackup:null,criado:hoje()}}}
function normalizar(d){const n=novo();if(!d||typeof d!=="object")return n;
 const emo=Array.isArray(d.emo)?d.emo.filter(e=>e&&typeof e.id==="string"&&typeof e.nome==="string").map(e=>({id:e.id.slice(0,40),nome:e.nome.slice(0,30),cor:/^#[0-9a-fA-F]{6}$/.test(e.cor)?e.cor:"#8C857A",dificil:!!e.dificil,padrao:!!e.padrao&&EMO0.some(x=>x[0]===e.id),oculta:!!e.oculta})):[];
 for(const e of n.emo)if(!emo.some(x=>x.id===e.id))emo.push(e);
 const reg=Array.isArray(d.reg)?d.reg.filter(r=>r&&typeof r.em==="string"&&validData(r.data)&&validHora(r.hora)).map(r=>({id:typeof r.id==="string"?r.id.slice(0,40):uid(),em:r.em,nivel:Math.max(1,Math.min(10,Math.round(+r.nivel)||5)),relato:String(r.relato||"").slice(0,4000),gatilho:String(r.gatilho||"").slice(0,120),data:r.data,hora:r.hora})):[];
 for(const r of reg)if(!emo.some(e=>e.id===r.em))emo.push({id:r.em,nome:cap(r.em.slice(0,30)),cor:"#8C857A",dificil:false,padrao:false,oculta:false});
 const bt=d.botao&&typeof d.botao==="object"?d.botao:{};const dias={};if(bt.dias&&typeof bt.dias==="object")for(const k in bt.dias)if(validData(k)&&+bt.dias[k]>0)dias[k]=Math.round(+bt.dias[k]);
 const rd={};if(d.resp&&d.resp.dias)for(const k in d.resp.dias)if(validData(k)&&+d.resp.dias[k]>0)rd[k]=Math.round(+d.resp.dias[k]);
 return{v:1,app:"diario-emocional",emo:emo,reg:reg,botao:{rotulo:String(bt.rotulo||"Que raiva").slice(0,24),som:!!bt.som,vibrar:bt.vibrar!==false,dias:dias},resp:{dias:rd},prefs:{lastBackup:d.prefs&&validData(d.prefs.lastBackup)?d.prefs.lastBackup:null,criado:d.prefs&&validData(d.prefs.criado)?d.prefs.criado:hoje()}}}
async function pedirPersistencia(){try{if(navigator.storage&&navigator.storage.persist){const ja=await navigator.storage.persisted();window._persist=ja||await navigator.storage.persist()}}catch(e){window._persist=false}}

/* ---------- interface básica ---------- */
function toast(m){const t=$("#toast");t.textContent=m;t.classList.remove("hide");clearTimeout(window._tt);window._tt=setTimeout(()=>t.classList.add("hide"),2600)}
function ask(o){return new Promise(res=>{const m=$("#modal");
 m.innerHTML='<div class="in" role="dialog" aria-modal="true">'+(o.title?'<h2>'+o.title+'</h2>':'')+(o.html||'')+'<p class="err" id="m-err"></p><div class="acts">'+o.buttons.map((b,i)=>'<button type="button" class="btn '+(b.cls||'')+'" data-i="'+i+'">'+b.label+'</button>').join("")+'</div></div>';
 m.classList.remove("hide");const f=$("input,select,textarea",m);if(f)setTimeout(()=>f.focus(),50);
 if(o.onopen)o.onopen(m);
 $$(".acts button",m).forEach(bt=>bt.onclick=async()=>{const b=o.buttons[+bt.dataset.i];if(b.check){const er=await b.check(m);if(er){$("#m-err",m).textContent=er;return}}const v=typeof b.v==="function"?b.v(m):b.v;m.classList.add("hide");m.innerHTML="";res(v)})})}
function sheet(html){const s=$("#sheet");s.innerHTML='<div class="in" role="dialog" aria-modal="true">'+html+'</div>';s.classList.remove("hide");s.onclick=e=>{if(e.target===s)fecharSheet()}}
function fecharSheet(){const s=$("#sheet");s.classList.add("hide");s.innerHTML=""}
function download(nome,conteudo,tipo){const b=new Blob([conteudo],{type:tipo});const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
const emo=id=>D.emo.find(e=>e.id===id)||{id:id,nome:"Emoção removida",cor:"#B5AA98",dificil:false,padrao:false};
const reacao=id=>{const e=emo(id);return e.padrao?e.id:"neutra"};
const ehCrise=r=>!!r&&CRISE.indexOf(r.em)>=0&&r.nivel>=8;
const descNivel=n=>n<=3?"leve":n<=6?"moderado":n<=8?"forte":"muito forte";
const ordReg=(a,b)=>(b.data+b.hora)<(a.data+a.hora)?-1:(b.data+b.hora)>(a.data+a.hora)?1:(b.id<a.id?-1:1);
function crise(forte){return'<div class="crise" role="note">'+(forte?'<p><b>Se estiver pesado demais agora, você não precisa passar por isso sem ajuda.</b></p>':'')+'<p>Apoio emocional gratuito, 24 horas: <b>CVV</b>, ligue <a href="tel:188">188</a> ou converse em <a href="https://cvv.org.br" target="_blank" rel="noopener noreferrer">cvv.org.br</a>. Em emergência, <b>SAMU</b> <a href="tel:192">192</a>.</p><p>Este diário é um apoio para observar o que você sente. Ele não substitui acompanhamento profissional.</p></div>'}

/* ---------- início e bloqueio ---------- */
async function boot(){
 if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js",{scope:"./"}).catch(e=>console.warn("sw",e))}
 window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();window._bip=e;if(view==="ajustes"&&D)render();if(_guiaAberto&&!emIframe&&D)abrirGuiaInstalar(false)});
 try{META=await iget("meta")}catch(e){$("#lock").classList.remove("hide");$("#lock").innerHTML='<div class="lock"><h1>Armazenamento indisponível</h1><p>Este navegador não permite salvar dados aqui. Fora da navegação anônima, tente de novo.</p></div>';return}
 try{const x=await iget("inst");_instOculto=!!(x&&x.aviso)}catch(e){}
 if(!META){META={v:1,enc:false};D=novo();await iputs({meta:META,data:D})}
 if(META.enc){telaPin();return}
 D=normalizar(await iget("data"));iniciar()}
function telaPin(){const l=$("#lock");l.classList.remove("hide");$("#app").classList.add("hide");fecharSheet();
 l.innerHTML='<form class="lock" id="pinf" autocomplete="off"><img src="icons/logo.png" alt="My Mentor"><p class="lab">Diário emocional</p><h1>Digite seu PIN</h1><input type="password" id="pin-in" inputmode="numeric" pattern="[0-9]*" maxlength="8" aria-label="PIN" autocomplete="off"><p class="err" id="pin-err"></p><button class="btn" type="submit" id="pin-ok">Entrar</button><p class="small" style="margin-top:18px">Os registros estão criptografados com o seu PIN. Sem o PIN, só é possível recuperar a partir de um backup.</p></form>';
 const i=$("#pin-in");setTimeout(()=>i.focus(),50);
 $("#pinf").onsubmit=async e=>{e.preventDefault();const pin=i.value.trim();if(!/^\d{4,8}$/.test(pin)){$("#pin-err").textContent="O PIN tem de 4 a 8 números.";return}
  $("#pin-ok").disabled=true;$("#pin-ok").textContent="Abrindo...";
  try{const k=await derive(pin,META.salt,META.iter);const d=await decifrar(await iget("data"),k);KEY=k;D=normalizar(d);l.classList.add("hide");l.innerHTML="";iniciar()}
  catch(err){$("#pin-err").textContent="PIN incorreto.";i.value="";i.focus()}
  $("#pin-ok")&&($("#pin-ok").disabled=false,$("#pin-ok").textContent="Entrar")}}
let _ini=false;
function iniciar(){$("#app").classList.remove("hide");
 if(!_ini){_ini=true;pedirPersistencia();
  $$("#tabs button").forEach(b=>b.onclick=()=>go(b.dataset.v));
  $("#fab").onclick=()=>form(null);
  document.addEventListener("visibilitychange",()=>{if(!META||!META.enc)return;if(document.hidden)window._hid=Date.now();else if(window._hid&&Date.now()-window._hid>120000)bloquear()})}
 go(view||"hoje");driveIniciar();abrirInstalarDaURL()}
function bloquear(){pararResp();D=null;KEY=null;$("#main").innerHTML="";telaPin()}
function go(v){if(view==="botao"&&v!=="botao")pararResp();view=v;$$("#tabs button").forEach(b=>b.classList.toggle("on",b.dataset.v===v));$("#fab").classList.toggle("hide",!(v==="hoje"||v==="registros"));render();window.scrollTo(0,0)}
function render(){const m=$("#main");({hoje:vHoje,registros:vRegistros,botao:vBotao,relatorios:vRelatorios,ajustes:vAjustes})[view](m)}

/* ---------- itens ---------- */
function item(r,comData){const e=emo(r.em);const sub=[(comData?brD(r.data)+" ":"")+r.hora];if(r.gatilho)sub.push(r.gatilho);if(r.relato)sub.push(r.relato.replace(/\s+/g," ").slice(0,90));
 return'<button type="button" class="tx" data-id="'+r.id+'"><span class="ic" style="background:'+e.cor+'"></span><span class="m"><b>'+esc(e.nome)+'</b><span>'+esc(sub.join(" · "))+'</span></span><span class="lv" aria-label="nível '+r.nivel+'">'+r.nivel+'</span></button>'}
function bindItens(m){$$(".tx",m).forEach(b=>b.onclick=()=>{const r=D.reg.find(x=>x.id===b.dataset.id);if(r)form(r)})}
function chipsEmo(sel,comAdd){return'<div class="emos" role="group" aria-label="Emoções">'+D.emo.filter(e=>!e.oculta||e.id===sel).map(e=>'<button type="button" data-em="'+esc(e.id)+'" class="'+(e.id===sel?"on":"")+'" aria-pressed="'+(e.id===sel)+'"><i style="background:'+e.cor+'"></i>'+esc(e.nome)+'</button>').join("")+(comAdd?'<button type="button" class="add" id="em-add">+ Criar emoção</button>':'')+'</div>'}

/* ---------- Hoje ---------- */
function vHoje(m){const h=hoje();const rs=D.reg.filter(r=>r.data===h).sort(ordReg);const ult=rs[0];
 const toques=D.botao.dias[h]||0;
 let x='<p class="lab">Hoje, '+dataLonga(h)+'</p><h1>Como você está agora?</h1>';
 x+='<div class="card palco-card" id="palco-hoje">'+Mascote.palco(ult?reacao(ult.em):"neutra",ult?ult.nivel:5)+'<p class="legenda">'+(ult?'<b>'+esc(emo(ult.em).nome)+', nível '+ult.nivel+'</b>'+Mascote.fala(reacao(ult.em)):Mascote.fala("vazio"))+'</p></div>';
 if(ehCrise(ult))x+=crise(true);
 x+=htmlAvisoDrive();x+=htmlAvisoInstalar();
 x+='<p class="lab">Registrar uma emoção</p>'+chipsEmo(null,false);
 x+='<div class="card"><p class="lab">Hoje</p>'+(rs.length?rs.map(r=>item(r)).join(""):'<p class="small">Nenhum registro hoje. Toque numa emoção acima ou no botão +.</p>')+'</div>';
 x+='<div class="card dark"><p class="lab">Botão de ansiedade</p><p>'+(toques?'Você apertou o botão '+toques+(toques===1?' vez':' vezes')+' hoje.':'Quando precisar descarregar, aperte o botão quantas vezes quiser.')+'</p><button type="button" class="btn ox" id="ir-bt">Abrir o botão</button></div>';
 const diasB=D.prefs.lastBackup?diff(D.prefs.lastBackup,h):null;
 if(D.reg.length>=5&&(diasB===null||diasB>=14))x+='<div class="card"><p class="lab">Lembrete</p><p>'+(diasB===null?"Você ainda não fez nenhum backup.":"Seu último backup foi há "+diasB+" dias.")+' O arquivo de backup é a única forma de recuperar os registros se algo acontecer com o aparelho.</p><button type="button" class="btn sm" id="ir-bk">Fazer backup agora</button></div>';
 x+='<p class="apoio">Este diário é um apoio e não substitui acompanhamento profissional. Em crise: CVV <a href="tel:188">188</a> ou <a href="https://cvv.org.br" target="_blank" rel="noopener noreferrer">cvv.org.br</a>. Emergência: SAMU <a href="tel:192">192</a>.</p>';
 m.innerHTML=x;
 $$(".emos button",m).forEach(b=>b.onclick=()=>form(null,b.dataset.em));
 bindItens(m);bindDrive(m);bindInstalar(m);$("#ir-bt").onclick=()=>go("botao");const bk=$("#ir-bk",m);if(bk)bk.onclick=()=>{go("ajustes");setTimeout(()=>{const c=$("#bk-card");if(c)c.scrollIntoView()},50)}}

/* ---------- Registros ---------- */
let FL={em:"",q:"",lim:150};
function vRegistros(m){let rs=D.reg.slice().sort(ordReg);const q=FL.q.trim().toLowerCase();
 if(FL.em)rs=rs.filter(r=>r.em===FL.em);if(q)rs=rs.filter(r=>(emo(r.em).nome+" "+r.relato+" "+r.gatilho).toLowerCase().indexOf(q)>=0);
 const usados=D.emo.filter(e=>D.reg.some(r=>r.em===e.id));
 let x='<h2>Registros</h2><input type="search" id="f-q" placeholder="Buscar no relato, gatilho ou emoção" value="'+esc(FL.q)+'" aria-label="Buscar">';
 x+='<div class="chips"><button type="button" data-f="" class="'+(FL.em?"":"on")+'">Todas</button>'+usados.map(e=>'<button type="button" data-f="'+esc(e.id)+'" class="'+(FL.em===e.id?"on":"")+'">'+esc(e.nome)+'</button>').join("")+'</div>';
 x+='<p class="small" id="n-reg">'+rs.length+(rs.length===1?" registro":" registros")+'</p>';
 if(!rs.length)x+='<div class="list-empty">'+(D.reg.length?"Nada encontrado com esse filtro.":"Ainda não há registros. Toque no + para fazer o primeiro.")+'</div>';
 let dia="";for(const r of rs.slice(0,FL.lim)){if(r.data!==dia){dia=r.data;const n=rs.filter(z=>z.data===dia).length;const d=pd(dia);x+='<div class="dia"><span>'+SEM3[d.getDay()]+', '+brD(dia)+'</span><span>'+n+'</span></div>'}x+=item(r)}
 if(rs.length>FL.lim)x+='<div class="acts"><button type="button" class="btn ghost" id="mais">Mostrar mais</button></div>';
 m.innerHTML=x;
 const fq=$("#f-q",m);fq.oninput=()=>{FL.q=fq.value;const p=fq.selectionStart;vRegistros(m);const n=$("#f-q",m);n.focus();n.setSelectionRange(p,p)};
 $$(".chips button",m).forEach(b=>b.onclick=()=>{FL.em=b.dataset.f;vRegistros(m)});
 const mb=$("#mais",m);if(mb)mb.onclick=()=>{FL.lim+=150;vRegistros(m)};bindItens(m)}

/* ---------- formulário de registro ---------- */
function form(r,emPre){const ed=!!r;const x=r?Object.assign({},r):{id:null,em:emPre||null,nivel:5,relato:"",gatilho:"",data:hoje(),hora:agoraHM()};
 const gats=[...new Set(D.reg.map(z=>z.gatilho).filter(Boolean))].slice(0,40);
 sheet('<h2>'+(ed?"Editar registro":"Como você está?")+'</h2><div id="f-palco"></div><p class="legenda" id="f-leg"></p><div id="f-crise"></div>'+
  '<p class="lab">Emoção</p><div id="f-emos">'+chipsEmo(x.em,true)+'</div>'+
  '<label class="f" for="f-nivel">Intensidade</label><div class="nivel"><output id="f-out">'+x.nivel+'</output><div style="flex:1"><input type="range" id="f-nivel" min="1" max="10" step="1" value="'+x.nivel+'" aria-describedby="f-desc"><div class="d" id="f-desc"></div></div></div>'+
  '<label class="f" for="f-relato">O que aconteceu? Como está sendo sentir isso?</label><textarea id="f-relato" maxlength="4000" placeholder="Escreva do seu jeito. Ninguém além de você lê isto.">'+esc(x.relato)+'</textarea>'+
  '<label class="f" for="f-gat">Gatilho ou contexto (opcional)</label><input type="text" id="f-gat" maxlength="120" list="f-gats" placeholder="Ex.: trabalho, trânsito, conversa com alguém" value="'+esc(x.gatilho)+'"><datalist id="f-gats">'+gats.map(g=>'<option value="'+esc(g)+'">').join("")+'</datalist>'+
  '<div class="two"><div><label class="f" for="f-data">Data</label><input type="date" id="f-data" value="'+x.data+'" max="'+addD(hoje(),1)+'"></div><div><label class="f" for="f-hora">Hora</label><input type="time" id="f-hora" value="'+x.hora+'"></div></div>'+
  '<p class="err" id="f-err"></p><div class="acts"><button type="button" class="btn" id="f-ok">'+(ed?"Salvar alterações":"Salvar registro")+'</button>'+(ed?'<button type="button" class="btn ghost danger" id="f-del">Excluir registro</button>':'')+'<button type="button" class="btn ghost" id="f-cancel">Cancelar</button></div>');
 const s=$("#sheet");
 const atual=()=>{const em=x.em,n=+$("#f-nivel",s).value;$("#f-out",s).textContent=n;$("#f-desc",s).textContent=descNivel(n);
  $("#f-palco",s).innerHTML=Mascote.palco(em?reacao(em):"neutra",n,true);
  $("#f-leg",s).innerHTML=em?'<b>'+esc(emo(em).nome)+', nível '+n+'</b>'+Mascote.fala(reacao(em)):"Escolha a emoção que mais combina com agora.";
  $("#f-crise",s).innerHTML=ehCrise({em:em,nivel:n})?crise(true):""};
 const ligarEmos=()=>{$$("#f-emos .emos button[data-em]",s).forEach(b=>b.onclick=()=>{x.em=b.dataset.em;$$("#f-emos .emos button[data-em]",s).forEach(z=>{z.classList.toggle("on",z===b);z.setAttribute("aria-pressed",z===b)});atual()});
  $("#em-add",s).onclick=async()=>{const e=await editarEmo(null);if(e){x.em=e.id;$("#f-emos",s).innerHTML=chipsEmo(x.em,true);ligarEmos();atual()}}};
 ligarEmos();atual();$("#f-nivel",s).oninput=atual;
 $("#f-cancel",s).onclick=fecharSheet;
 $("#f-ok",s).onclick=()=>{const er=$("#f-err",s);const d=$("#f-data",s).value,h=$("#f-hora",s).value;
  if(!x.em){er.textContent="Escolha uma emoção.";return}if(!validData(d)){er.textContent="Confira a data.";return}if(!validHora(h)){er.textContent="Confira a hora.";return}
  const n={id:x.id||uid(),em:x.em,nivel:+$("#f-nivel",s).value,relato:$("#f-relato",s).value.trim().slice(0,4000),gatilho:$("#f-gat",s).value.trim().replace(/\s+/g," ").slice(0,120),data:d,hora:h};
  if(ed){const i=D.reg.findIndex(z=>z.id===x.id);if(i>=0)D.reg[i]=n}else D.reg.push(n);
  save();fecharSheet();render();toast(ed?"Registro atualizado.":"Registro salvo.")};
 if(ed)$("#f-del",s).onclick=async()=>{const ok=await ask({title:"Excluir registro?",html:'<p>O registro de '+esc(emo(x.em).nome.toLowerCase())+' de '+brD(x.data)+' às '+x.hora+' será apagado deste aparelho.</p>',buttons:[{label:"Excluir",cls:"ox",v:true},{label:"Cancelar",cls:"ghost",v:false}]});
  if(!ok)return;D.reg=D.reg.filter(z=>z.id!==x.id);save();fecharSheet();render();toast("Registro excluído.")}}
async function editarEmo(e){const nova=!e;const st={nome:e?e.nome:"",cor:e?e.cor:CORES_U[D.emo.filter(z=>!z.padrao).length%CORES_U.length],dificil:e?e.dificil:true};
 const usado=e&&D.reg.some(r=>r.em===e.id);
 const btns=[{label:nova?"Criar emoção":"Salvar",v:"ok",check:m=>{const n=$("#e-nome",m).value.trim();if(n.length<2)return"Dê um nome com pelo menos 2 letras.";if(D.emo.some(z=>z.nome.toLowerCase()===n.toLowerCase()&&(!e||z.id!==e.id)))return"Já existe uma emoção com esse nome.";st.nome=n.slice(0,30);st.dificil=$("#e-dif",m).checked;return""}}];
 if(e)btns.push({label:usado?"Ocultar da lista":"Excluir emoção",cls:"ghost danger",v:"rm"});
 btns.push({label:"Cancelar",cls:"ghost",v:null});
 const r=await ask({title:nova?"Nova emoção":"Editar emoção",html:'<label class="f" for="e-nome">Nome</label><input type="text" id="e-nome" maxlength="30" value="'+esc(st.nome)+'" placeholder="Ex.: Saudade"><p class="lab">Cor</p><div class="cores">'+CORES_U.map(c=>'<button type="button" data-c="'+c+'" style="background:'+c+'" class="'+(c===st.cor?"on":"")+'" aria-label="cor '+c+'"></button>').join("")+'</div><label class="tog"><span>Conta como emoção difícil nos relatórios</span><input type="checkbox" id="e-dif"'+(st.dificil?" checked":"")+'></label><p class="small" style="margin-top:8px">Pudim e Fubá ficam atentos e acolhedores com emoções criadas por você.</p>',
  onopen:m=>$$(".cores button",m).forEach(b=>b.onclick=()=>{st.cor=b.dataset.c;$$(".cores button",m).forEach(z=>z.classList.toggle("on",z===b))}),buttons:btns});
 if(r==="ok"){if(nova){const n={id:"u"+uid(),nome:st.nome,cor:st.cor,dificil:st.dificil,padrao:false,oculta:false};D.emo.push(n);save();toast("Emoção criada.");return n}
  e.nome=st.nome;e.cor=st.cor;e.dificil=st.dificil;save();toast("Emoção atualizada.");return e}
 if(r==="rm"){if(usado){e.oculta=true;toast("Emoção oculta. Os registros antigos continuam.")}else{D.emo=D.emo.filter(z=>z.id!==e.id);toast("Emoção excluída.")}save()}
 return null}

/* ---------- botão de ansiedade ---------- */
let _ac=null;
function som(){try{if(!_ac){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;_ac=new AC()}
 if(_ac.state==="suspended")_ac.resume();const t=_ac.currentTime,o=_ac.createOscillator(),g=_ac.createGain();
 o.type="sine";const f=420+Math.random()*120;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.9,t+.07);o.frequency.exponentialRampToValueAtTime(f*.8,t+.16);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.25,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.18);
 o.connect(g);g.connect(_ac.destination);o.start(t);o.stop(t+.2)}catch(e){}}
const totalBotao=()=>Object.values(D.botao.dias).reduce((a,b)=>a+b,0);
function vBotao(m){const b=D.botao;const h=hoje();
 let x='<h2>Botão de ansiedade</h2><p class="small">Aperte quantas vezes quiser. Pode descontar nele.</p>';
 x+='<div class="bt-area"><div class="bt-wrap" id="bt-area"><button type="button" class="bigbtn" id="big" aria-label="Botão: '+esc(b.rotulo)+'">'+esc(b.rotulo)+'</button></div>'+
  '<div class="cont"><div><span>Agora</span><b id="c-ses">'+SESSAO+'</b></div><div><span>Hoje</span><b id="c-hoje">'+(b.dias[h]||0)+'</b></div><div><span>Total</span><b id="c-tot">'+totalBotao()+'</b></div></div>'+
  '<div class="palco mini" id="bt-palco" style="min-height:90px">'+Mascote.mascote("calma",3,"urso")+'</div></div>';
 x+='<div class="acts" style="margin-top:4px"><button type="button" class="btn ghost sm" id="zera" style="justify-self:center">Zerar o "agora"</button></div>';
 x+='<div class="card"><p class="lab">Texto do botão</p><div class="chips" id="sug">'+SUGEST.map(s=>'<button type="button" class="'+(s===b.rotulo?"on":"")+'">'+esc(s)+'</button>').join("")+'</div>'+
  '<label class="f" for="rot">Ou escreva o seu</label><div class="two" style="grid-template-columns:1fr auto"><input type="text" id="rot" maxlength="24" value="'+esc(b.rotulo)+'"><button type="button" class="btn sm" id="rot-ok" style="margin-bottom:14px">Usar</button></div>'+
  '<label class="tog"><span>Vibrar ao apertar (celular)</span><input type="checkbox" id="t-vib"'+(b.vibrar?" checked":"")+'></label><label class="tog"><span>Som ao apertar</span><input type="checkbox" id="t-som"'+(b.som?" checked":"")+'></label></div>';
 x+='<div class="card" id="resp-card"><p class="lab">Respiração guiada</p><h3>Inspire 4, segure 4, solte 6</h3><div class="resp"><div class="bola parada" id="bola"><b id="r-fase">Pronto?</b><span id="r-seg"></span></div><p class="small" id="r-ciclos">'+((D.resp.dias[h]||0)?(D.resp.dias[h])+' ciclo(s) hoje.':'Siga a bolinha: ela cresce quando você inspira e murcha quando solta.')+'</p></div><div class="acts"><button type="button" class="btn" id="r-ini">Respirar comigo</button></div></div>';
 m.innerHTML=x;
 const big=$("#big",m);
 const apertar=ev=>{SESSAO++;const d=hoje();b.dias[d]=(b.dias[d]||0)+1;$("#c-ses").textContent=SESSAO;$("#c-hoje").textContent=b.dias[d];$("#c-tot").textContent=totalBotao();
  if(b.vibrar&&navigator.vibrate)try{navigator.vibrate(28)}catch(e){}
  if(b.som)som();
  const area=$("#bt-area");const o=document.createElement("span");o.className="onda";area.appendChild(o);setTimeout(()=>o.remove(),750);
  const p=document.createElement("span");p.className="pop";p.textContent="+1";p.style.left=(42+Math.random()*16)+"%";p.style.top=(12+Math.random()*10)+"%";area.appendChild(p);setTimeout(()=>p.remove(),850);
  const mc=$("#bt-palco .mc");if(mc){mc.classList.remove("boing");void mc.getBoundingClientRect();mc.classList.add("boing")}
  saveLogo()};
 big.addEventListener("pointerdown",e=>{big.classList.add("down")});
 ["pointerup","pointerleave","pointercancel"].forEach(t=>big.addEventListener(t,()=>big.classList.remove("down")));
 big.addEventListener("click",apertar);
 $("#zera",m).onclick=()=>{SESSAO=0;$("#c-ses").textContent=0};
 const setRot=t=>{t=t.trim().replace(/\s+/g," ").slice(0,24);if(!t){toast("Escreva um texto para o botão.");return}b.rotulo=t;save();vBotao(m);toast("Texto do botão atualizado.")};
 $$("#sug button",m).forEach(z=>z.onclick=()=>setRot(z.textContent));
 $("#rot-ok",m).onclick=()=>setRot($("#rot",m).value);
 $("#rot",m).onkeydown=e=>{if(e.key==="Enter")setRot($("#rot",m).value)};
 $("#t-vib",m).onchange=e=>{b.vibrar=e.target.checked;save()};
 $("#t-som",m).onchange=e=>{b.som=e.target.checked;save();if(b.som)som()};
 $("#r-ini",m).onclick=()=>{if(RESP.on)pararResp();else iniciarResp()}}
const RESP={on:false,t:null,fase:0,seg:0,ciclos:0};
const FASES=[["Inspire",4,1],["Segure",4,1],["Solte o ar",6,.55]];
function iniciarResp(){RESP.on=true;RESP.fase=-1;RESP.ciclos=0;$("#r-ini").textContent="Parar";$("#bola").classList.remove("parada");proxFase()}
function proxFase(){if(!RESP.on)return;RESP.fase=(RESP.fase+1)%3;
 if(RESP.fase===0&&RESP.ciclos>0){D.resp.dias[hoje()]=(D.resp.dias[hoje()]||0)+1;saveLogo();const c=$("#r-ciclos");if(c)c.textContent=RESP.ciclos+" ciclo(s) agora. "+D.resp.dias[hoje()]+" hoje."}
 const f=FASES[RESP.fase];const bola=$("#bola");if(!bola){pararResp();return}
 bola.style.transitionDuration=f[1]+"s";bola.style.transform="scale("+f[2]+")";$("#r-fase").textContent=f[0];
 if(D.botao.vibrar&&navigator.vibrate)try{navigator.vibrate(15)}catch(e){}
 RESP.seg=f[1];$("#r-seg").textContent=RESP.seg;
 clearInterval(RESP.t);RESP.t=setInterval(()=>{RESP.seg--;const s=$("#r-seg");if(!s){pararResp();return}
  if(RESP.seg<=0){clearInterval(RESP.t);if(RESP.fase===2)RESP.ciclos++;proxFase()}else s.textContent=RESP.seg},1000)}
function pararResp(){if(!RESP.on)return;RESP.on=false;clearInterval(RESP.t);const bola=$("#bola");if(bola){bola.style.transitionDuration="1s";bola.style.transform="";bola.classList.add("parada");$("#r-fase").textContent="Pronto?";$("#r-seg").textContent=""}const bt=$("#r-ini");if(bt)bt.textContent="Respirar comigo"}

/* ---------- relatórios (padrão da Carteira) ---------- */
let RP={tipo:"mes",ref:null,ini:null,fim:null,relatos:true};
function periodo(p){const ref=p.ref||hoje();let ini,fim,rot;
 if(p.tipo==="semana"){const d=pd(ref);ini=addD(ref,-((d.getDay()+6)%7));fim=addD(ini,6);rot="Semana de "+brD2(ini)+" a "+brD(fim)}
 else if(p.tipo==="mes"){const d=pd(ref);ini=iso(new Date(d.getFullYear(),d.getMonth(),1));fim=iso(new Date(d.getFullYear(),d.getMonth()+1,0));rot=cap(MESES[d.getMonth()])+" de "+d.getFullYear()}
 else if(p.tipo==="ano"){const y=pd(ref).getFullYear();ini=y+"-01-01";fim=y+"-12-31";rot="Ano de "+y}
 else{ini=p.ini||addD(hoje(),-29);fim=p.fim||hoje();if(fim<ini){const x=ini;ini=fim;fim=x}rot=brD(ini)+" a "+brD(fim)}
 return{tipo:p.tipo,ini:ini,fim:fim,rot:rot,ref:ref}}
function anterior(p){if(p.tipo==="semana")return periodo({tipo:"semana",ref:addD(p.ini,-7)});
 if(p.tipo==="mes")return periodo({tipo:"mes",ref:addD(p.ini,-1)});
 if(p.tipo==="ano")return periodo({tipo:"ano",ref:addD(p.ini,-1)});
 const n=diff(p.ini,p.fim)+1;return periodo({tipo:"intervalo",ini:addD(p.ini,-n),fim:addD(p.ini,-1)})}
function mover(dir){const p=periodo(RP);if(RP.tipo==="semana")RP.ref=addD(p.ini,7*dir);else if(RP.tipo==="mes"){const d=pd(p.ini);RP.ref=iso(new Date(d.getFullYear(),d.getMonth()+dir,1))}else if(RP.tipo==="ano")RP.ref=(pd(p.ini).getFullYear()+dir)+"-01-01";else{const n=diff(p.ini,p.fim)+1;RP.ini=addD(p.ini,n*dir);RP.fim=addD(p.fim,n*dir)}}
function baldes(p){const n=diff(p.ini,p.fim)+1;const out=[];
 if(n<=62){for(let i=0;i<n;i++){const d=addD(p.ini,i);out.push({ini:d,fim:d,rot:n<=7?SEM3[pd(d).getDay()]+" "+brD2(d):brD2(d)})}}
 else{let d=pd(p.ini);d=new Date(d.getFullYear(),d.getMonth(),1);while(iso(d)<=p.fim){const a=iso(d),b=iso(new Date(d.getFullYear(),d.getMonth()+1,0));out.push({ini:a<p.ini?p.ini:a,fim:b>p.fim?p.fim:b,rot:MES3[d.getMonth()]+(n>366?"/"+String(d.getFullYear()).slice(2):"")});d=new Date(d.getFullYear(),d.getMonth()+1,1)}}
 return out}
const media=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function calc(p){const rs=D.reg.filter(r=>r.data>=p.ini&&r.data<=p.fim);const dif=rs.filter(r=>emo(r.em).dificil);
 const porEmo={};for(const r of rs){const o=porEmo[r.em]||(porEmo[r.em]={n:0,s:0});o.n++;o.s+=r.nivel}
 const faixas=new Array(8).fill(0);const sem=new Array(7).fill(0);for(const r of dif){faixas[Math.floor(+r.hora.slice(0,2)/3)]++;sem[(pd(r.data).getDay()+6)%7]++}
 const gat={};for(const r of rs){if(!r.gatilho)continue;const k=r.gatilho.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();const o=gat[k]||(gat[k]={txt:r.gatilho,n:0,s:0,em:{}});o.n++;o.s+=r.nivel;o.em[r.em]=(o.em[r.em]||0)+1}
 let bt=0,btd=0;for(const k in D.botao.dias)if(k>=p.ini&&k<=p.fim){bt+=D.botao.dias[k];btd++}
 let rc=0;for(const k in D.resp.dias)if(k>=p.ini&&k<=p.fim)rc+=D.resp.dias[k];
 return{rs:rs,dif:dif,dias:new Set(rs.map(r=>r.data)).size,media:media(rs.map(r=>r.nivel)),porEmo:porEmo,faixas:faixas,sem:sem,gat:gat,bt:bt,btd:btd,rc:rc,crise:rs.filter(ehCrise).length}}
function chLinha(rots,series){const W=640,H=230,l=30,r=12,t=14,b=34,n=rots.length;const X=i=>l+(n<=1?(W-l-r)/2:i*(W-l-r)/(n-1)),Y=v=>t+(H-t-b)*(1-v/10);
 let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Nível médio ao longo do tempo">';
 for(const g of [0,2,4,6,8,10])s+='<line x1="'+l+'" x2="'+(W-r)+'" y1="'+Y(g)+'" y2="'+Y(g)+'" stroke="'+(g%5?"#EEE7DB":"#D9CFBE")+'"/><text x="'+(l-6)+'" y="'+(Y(g)+4)+'" text-anchor="end" font-size="11" fill="#6A6358">'+g+'</text>';
 const step=Math.ceil(n/9);rots.forEach((x,i)=>{if(i%step===0||i===n-1&&n<=12)s+='<text x="'+X(i)+'" y="'+(H-12)+'" text-anchor="middle" font-size="11" fill="#6A6358">'+esc(x)+'</text>'});
 for(const se of series){let d="",pen=false;se.vals.forEach((v,i)=>{if(v==null)return;d+=(pen?"L":"M")+X(i).toFixed(1)+" "+Y(v).toFixed(1)+" ";pen=true});
  s+='<path d="'+d+'" fill="none" stroke="'+se.cor+'" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
  se.vals.forEach((v,i)=>{if(v!=null)s+='<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="'+(n>40?2:3.2)+'" fill="'+se.cor+'"/>'})}
 return s+'</svg>'}
function chBarras(rots,vals,cor,rot){const W=640,H=200,l=10,r=10,t=22,b=30,n=rots.length,mx=Math.max(1,...vals);const bw=(W-l-r)/n;
 let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(rot||"")+'"><line x1="'+l+'" x2="'+(W-r)+'" y1="'+(H-b)+'" y2="'+(H-b)+'" stroke="#D9CFBE"/>';
 const step=Math.ceil(n/12);
 vals.forEach((v,i)=>{const h=(H-t-b)*v/mx,x=l+i*bw+bw*.15,w=bw*.7;if(v>0){s+='<rect x="'+x.toFixed(1)+'" y="'+(H-b-h).toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="'+Math.min(5,w/3).toFixed(1)+'" fill="'+cor+'"/>';if(n<=31)s+='<text x="'+(x+w/2).toFixed(1)+'" y="'+(H-b-h-5).toFixed(1)+'" text-anchor="middle" font-size="11" fill="#17140F">'+v+'</text>'}
  if(i%step===0)s+='<text x="'+(l+i*bw+bw/2).toFixed(1)+'" y="'+(H-12)+'" text-anchor="middle" font-size="11" fill="#6A6358">'+esc(rots[i])+'</text>'});
 return s+'</svg>'}
function barrasH(itens){const mx=Math.max(1,...itens.map(i=>i.v));return'<div class="barras">'+itens.map(i=>'<div class="barra"><span class="nm">'+esc(i.nome)+'</span><span class="t"><i style="width:'+(i.v/mx*100).toFixed(1)+'%;background:'+i.cor+'"></i></span><span class="n">'+i.txt+'</span></div>').join("")+'</div>'}
const FAIXAS=["0h a 3h","3h a 6h","6h a 9h","9h a 12h","12h a 15h","15h a 18h","18h a 21h","21h a 24h"];
function vRelatorios(m){const p=periodo(RP);const c=calc(p);const pa=anterior(p);const ca=calc(pa);const bs=baldes(p);
 const agora=new Date();const ger=brD(iso(agora))+" às "+pad(agora.getHours())+":"+pad(agora.getMinutes());
 let h='<div class="printhead"><img src="icons/logo.png" alt="My Mentor"><div><span class="lab">Relatório emocional</span><h1>'+p.rot+'</h1>Período: '+brD(p.ini)+' a '+brD(p.fim)+' · Gerado em '+ger+'</div></div>';
 h+='<div class="noprint"><h2>Relatórios</h2><div class="seg" id="r-tipo">'+[["semana","Semana"],["mes","Mês"],["ano","Ano"],["intervalo","Intervalo"]].map(([k,t])=>'<button type="button" data-k="'+k+'" class="'+(RP.tipo===k?"on":"")+'">'+t+'</button>').join("")+'</div>'+
  (RP.tipo==="intervalo"?'<div class="two"><div><label class="f" for="r-ini">De</label><input type="date" id="r-ini" value="'+p.ini+'"></div><div><label class="f" for="r-fim">Até</label><input type="date" id="r-fim" value="'+p.fim+'"></div></div>':'')+
  '<div class="navp"><button type="button" id="r-ant" aria-label="Período anterior">‹</button><div class="pl" id="r-rot">'+p.rot+'</div><button type="button" id="r-prox" aria-label="Próximo período">›</button></div></div>';
 const pDif=c.rs.length?Math.round(c.dif.length/c.rs.length*100):0;
 h+='<div class="kpis k6"><div class="kpi"><span>Registros</span><b id="k-reg">'+c.rs.length+'</b></div><div class="kpi"><span>Dias com registro</span><b id="k-dias">'+c.dias+'</b></div><div class="kpi dark"><span>Nível médio</span><b id="k-media">'+(c.media==null?"-":dec(c.media))+'</b></div><div class="kpi"><span>Emoções difíceis</span><b id="k-dif">'+pDif+'%</b></div><div class="kpi"><span>Toques no botão</span><b id="k-bt">'+c.bt+'</b></div><div class="kpi"><span>Ciclos de respiração</span><b id="k-rc">'+c.rc+'</b></div></div>';
 if(!c.rs.length&&!c.bt){h+='<div class="card"><p>Nenhum registro neste período.</p></div>'+crise(false);m.innerHTML=h;ligarRel(m,p);return}
 const emos=Object.keys(c.porEmo).map(id=>({id:id,e:emo(id),n:c.porEmo[id].n,med:c.porEmo[id].s/c.porEmo[id].n})).sort((a,b)=>b.n-a.n||b.med-a.med);
 const fx=c.faixas.indexOf(Math.max(...c.faixas)),sd=c.sem.indexOf(Math.max(...c.sem));
 const frases=[];if(emos.length)frases.push("A emoção mais registrada foi "+emos[0].e.nome.toLowerCase()+" ("+emos[0].n+(emos[0].n===1?" vez":" vezes")+", nível médio "+dec(emos[0].med)+").");
 if(c.dif.length)frases.push("As emoções difíceis apareceram mais entre "+FAIXAS[fx].replace(" a "," e ")+" e "+(sd>=5?"no ":"na ")+SEMN[(sd+1)%7]+".");
 if(ca.media!=null&&c.media!=null){const dlt=c.media-ca.media;const pts=v=>dec(v)+(Math.abs(v-1)<.05?" ponto":" pontos");frases.push("No período anterior, o nível médio foi de "+dec(ca.media)+(Math.abs(dlt)<.05?", praticamente o mesmo.":dlt>0?" ("+pts(dlt)+" abaixo do atual).":" ("+pts(-dlt)+" acima do atual)."))}
 if(frases.length)h+='<div class="card"><p class="lab">Resumo</p><p id="r-frases">'+frases.join(" ")+'</p></div>';
 if(c.crise)h+=crise(true);
 h+='<div class="card"><p class="lab">Frequência</p><h3>Emoções registradas</h3><div id="ch-freq">'+barrasH(emos.map(x=>({nome:x.e.nome,v:x.n,cor:x.e.cor,txt:x.n+" · "+dec(x.med)})))+'</div><p class="leg" style="margin-top:8px">Número de registros · nível médio</p></div>';
 const sDif=bs.map(b=>media(c.dif.filter(r=>r.data>=b.ini&&r.data<=b.fim).map(r=>r.nivel)));
 const sBoa=bs.map(b=>media(c.rs.filter(r=>!emo(r.em).dificil&&r.data>=b.ini&&r.data<=b.fim).map(r=>r.nivel)));
 h+='<div class="card"><p class="lab">Intensidade</p><h3>Nível médio ao longo do tempo</h3><div class="chart" id="ch-nivel">'+chLinha(bs.map(b=>b.rot),[{cor:"#A88655",vals:sBoa},{cor:"#9E3B24",vals:sDif}])+'</div><p class="leg"><span class="sw" style="background:#9E3B24"></span>Emoções difíceis <span class="sw" style="background:#A88655;margin-left:12px"></span>Emoções agradáveis</p></div>';
 h+='<div class="card"><p class="lab">Horários</p><h3>Quando as emoções difíceis aparecem</h3><div class="chart" id="ch-hora">'+chBarras(FAIXAS.map(f=>f.replace(" a ","-")),c.faixas,"#9E3B24","Emoções difíceis por horário")+'</div></div>';
 h+='<div class="card"><p class="lab">Dias da semana</p><h3>Emoções difíceis por dia da semana</h3><div class="chart" id="ch-sem">'+chBarras(["seg","ter","qua","qui","sex","sáb","dom"],c.sem,"#7D7A8C","Emoções difíceis por dia da semana")+'</div></div>';
 const gs=Object.values(c.gat).sort((a,b)=>b.n-a.n||b.s-a.s).slice(0,10);
 h+='<div class="card tab"><p class="lab">Gatilhos</p><h3>Gatilhos mais comuns</h3>'+(gs.length?'<table id="t-gat"><thead><tr><th>Gatilho</th><th class="r">Vezes</th><th class="r">Nível médio</th><th>Emoção mais ligada</th></tr></thead><tbody>'+gs.map(g=>{const em=Object.keys(g.em).sort((a,b)=>g.em[b]-g.em[a])[0];return'<tr><td>'+esc(g.txt)+'</td><td class="r">'+g.n+'</td><td class="r">'+dec(g.s/g.n)+'</td><td><span class="sw" style="background:'+emo(em).cor+'"></span>'+esc(emo(em).nome)+'</td></tr>'}).join("")+'</tbody></table>':'<p class="small">Nenhum gatilho anotado neste período.</p>')+'</div>';
 const bv=bs.map(b=>{let s=0;for(const k in D.botao.dias)if(k>=b.ini&&k<=b.fim)s+=D.botao.dias[k];return s});
 h+='<div class="card"><p class="lab">Botão de ansiedade</p><h3>'+c.bt+(c.bt===1?" toque":" toques")+' em '+c.btd+(c.btd===1?" dia":" dias")+'</h3>'+(c.bt?'<div class="chart" id="ch-bt">'+chBarras(bs.map(b=>b.rot),bv,"#A88655","Toques no botão")+'</div><p class="small">Média de '+dec(c.bt/Math.max(1,c.btd))+' toques nos dias em que foi usado.'+(ca.bt?' No período anterior: '+ca.bt+' toques.':'')+'</p>':'<p class="small">O botão não foi usado neste período.</p>')+'</div>';
 const lista=c.rs.slice().sort((a,b)=>-ordReg(a,b));
 h+='<div class="card tab"><div class="noprint" style="float:right"><label class="tog" style="border:0;padding:0;gap:8px;font-size:13px"><span>Incluir relatos</span><input type="checkbox" id="r-rel"'+(RP.relatos?" checked":"")+'></label></div><p class="lab">Registros</p><h3>Todos os registros do período</h3><table id="t-reg"><thead><tr><th>Data</th><th>Emoção</th><th class="r">Nível</th><th>Gatilho</th></tr></thead><tbody>'+
  lista.map(r=>'<tr><td style="white-space:nowrap">'+brD2(r.data)+' '+r.hora+'</td><td><span class="sw" style="background:'+emo(r.em).cor+'"></span>'+esc(emo(r.em).nome)+(RP.relatos&&r.relato?'<div class="relato">'+esc(r.relato)+'</div>':'')+'</td><td class="r">'+r.nivel+'</td><td>'+esc(r.gatilho||"")+'</td></tr>').join("")+'</tbody></table></div>';
 h+=crise(false);
 h+='<div class="acts noprint"><button type="button" class="btn ox" id="r-pdf">Salvar relatório em PDF</button><p class="small">Na janela que abrir, escolha “Salvar como PDF” e o papel A4.</p></div>';
 m.innerHTML=h;ligarRel(m,p)}
function ligarRel(m,p){
 $$("#r-tipo button",m).forEach(b=>b.onclick=()=>{RP.tipo=b.dataset.k;if(RP.tipo==="intervalo"&&!RP.ini){RP.ini=addD(hoje(),-29);RP.fim=hoje()}render()});
 $("#r-ant",m).onclick=()=>{mover(-1);render()};$("#r-prox",m).onclick=()=>{mover(1);render()};
 const ri=$("#r-ini",m),rf=$("#r-fim",m);if(ri){const f=()=>{if(validData(ri.value)&&validData(rf.value)){RP.ini=ri.value;RP.fim=rf.value;render()}};ri.onchange=f;rf.onchange=f}
 const rr=$("#r-rel",m);if(rr)rr.onchange=()=>{RP.relatos=rr.checked;render()};
 const pdf=$("#r-pdf",m);if(pdf)pdf.onclick=()=>{const t=document.title;document.title="Relatório emocional "+p.rot.replace(/\//g,"-");window.print();setTimeout(()=>document.title=t,1500)}}

/* ---------- ajustes, backup e PIN ---------- */
function csvCel(v){v=String(v==null?"":v);return/[";\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function csvRegistros(){const l=[["data","hora","emocao","nivel","emocao_dificil","gatilho","relato"].join(";")];
 for(const r of D.reg.slice().sort((a,b)=>-ordReg(a,b)))l.push([brD(r.data),r.hora,emo(r.em).nome,r.nivel,emo(r.em).dificil?"sim":"nao",r.gatilho,r.relato].map(csvCel).join(";"));
 return"\uFEFF"+l.join("\r\n")+"\r\n"}
function csvBotao(){const l=["data;toques_no_botao;ciclos_de_respiracao"];const ks=[...new Set(Object.keys(D.botao.dias).concat(Object.keys(D.resp.dias)))].sort();
 for(const k of ks)l.push(brD(k)+";"+(D.botao.dias[k]||0)+";"+(D.resp.dias[k]||0));return"\uFEFF"+l.join("\r\n")+"\r\n"}
async function pedirPin(titulo,html,confirmar){const r=await ask({title:titulo,html:(html||"")+'<label class="f" for="p1">PIN (4 a 8 números)</label><input type="password" id="p1" inputmode="numeric" maxlength="8" autocomplete="new-password">'+(confirmar?'<label class="f" for="p2">Repita o PIN</label><input type="password" id="p2" inputmode="numeric" maxlength="8" autocomplete="new-password">':''),
 buttons:[{label:"Confirmar",v:m=>$("#p1",m).value.trim(),check:m=>{const a=$("#p1",m).value.trim();if(!/^\d{4,8}$/.test(a))return"O PIN tem de 4 a 8 números.";if(confirmar&&a!==$("#p2",m).value.trim())return"Os dois PINs não são iguais.";return""}},{label:"Cancelar",cls:"ghost",v:null}]});return r}
async function conferirPin(pin){try{const k=await derive(pin,META.salt,META.iter);await decifrar(await iget("data"),k);return true}catch(e){return false}}
async function ativarPin(){const pin=await pedirPin(META.enc?"Novo PIN":"Criar PIN",'<p class="small">O PIN criptografa os seus registros neste aparelho. <b>Se você esquecer o PIN, os dados não podem ser recuperados</b>, a não ser por um arquivo de backup.</p>',true);if(!pin)return;
 toast("Protegendo os dados...");const salt=crypto.getRandomValues(new Uint8Array(16));const k=await derive(pin,salt,ITER);const meta={v:1,enc:true,salt:salt,iter:ITER,alg:"PBKDF2-SHA256/AES-GCM-256"};
 await _fila;await iputs({meta:meta,data:await cifrar(D,k)});META=meta;KEY=k;driveSujo();toast("PIN ativado. Os dados estão criptografados.");render()}
async function removerPin(){const pin=await pedirPin("Remover PIN",'<p class="small">Digite o PIN atual. Sem PIN, os registros ficam salvos sem criptografia neste aparelho.</p>',false);if(!pin)return;
 if(!(await conferirPin(pin))){toast("PIN incorreto.");return}await _fila;const meta={v:1,enc:false};await iputs({meta:meta,data:D});META=meta;KEY=null;driveSujo();toast("PIN removido.");render()}
async function trocarPin(){const pin=await pedirPin("PIN atual","",false);if(!pin)return;if(!(await conferirPin(pin))){toast("PIN incorreto.");return}await ativarPin()}
function importar(txt){let j;try{j=JSON.parse(txt)}catch(e){toast("Arquivo inválido: não é um backup do Diário.");return}
 const dados=j&&j.dados?j.dados:j;if(!dados||(!Array.isArray(dados.reg)&&!Array.isArray(dados.emo))){toast("Arquivo inválido: não é um backup do Diário.");return}
 const novoD=normalizar(dados);
 ask({title:"Importar backup",html:'<p>O arquivo tem <b>'+novoD.reg.length+'</b> registro(s). Você pode juntar com o que já está aqui ou substituir tudo.</p>',buttons:[{label:"Juntar com os atuais",v:"j"},{label:"Substituir tudo",cls:"ghost danger",v:"s"},{label:"Cancelar",cls:"ghost",v:null}]}).then(op=>{
  if(!op)return;
  if(op==="s"){const lb=D.prefs.lastBackup;D=novoD;D.prefs.lastBackup=lb}
  else{for(const e of novoD.emo)if(!D.emo.some(x=>x.id===e.id))D.emo.push(e);const ids=new Set(D.reg.map(r=>r.id));let n=0;for(const r of novoD.reg)if(!ids.has(r.id)){D.reg.push(r);n++}
   for(const k in novoD.botao.dias)D.botao.dias[k]=Math.max(D.botao.dias[k]||0,novoD.botao.dias[k]);for(const k in novoD.resp.dias)D.resp.dias[k]=Math.max(D.resp.dias[k]||0,novoD.resp.dias[k])}
  save();render();toast("Backup importado.")})}
function baixarBackup(){D.prefs.lastBackup=hoje();save();download("diario-emocional-backup-"+hoje()+".json",JSON.stringify({app:"diario-emocional",v:1,exportado:new Date().toISOString(),dados:D},null,1),"application/json");toast("Backup exportado.")}
function vAjustes(m){
 let h='<h2>Ajustes</h2>';
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent),inst=window.matchMedia&&matchMedia("(display-mode: standalone)").matches;
 if(emIframe)h+=htmlCardInstalar();else if(!inst)h+='<div class="card"><p class="lab">Tela inicial</p>'+(window._bip?'<p>Instale o Diário como um aplicativo. Ele abre sem internet.</p><div class="acts"><button type="button" class="btn" id="inst">Instalar na tela inicial</button></div>':ios?'<p>No Safari, toque em Compartilhar e depois em <b>Adicionar à Tela de Início</b>.</p>':'<p>No menu do navegador, escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>. Depois disso, o Diário abre sem internet.</p>')+'</div>';
 h+='<div class="card"><p class="lab">Emoções</p><p class="small">Toque para editar. As emoções padrão podem ser ocultadas; as suas podem ser renomeadas, trocar de cor ou ser excluídas.</p>'+D.emo.map(e=>'<button type="button" class="cfg-emo" data-id="'+esc(e.id)+'"><i style="background:'+e.cor+'"></i><span>'+esc(e.nome)+'</span><small>'+(e.oculta?"oculta":e.padrao?"padrão":"sua")+(e.dificil?" · difícil":"")+'</small></button>').join("")+'<div class="acts"><button type="button" class="btn ghost" id="emo-add">+ Criar emoção</button></div></div>';
 h+='<div class="card" id="bk-card"><p class="lab">Backup</p><p>'+(D.prefs.lastBackup?"Último backup: "+brD(D.prefs.lastBackup)+".":"Nenhum backup feito ainda.")+' Os dados ficam só neste aparelho. Guarde o arquivo num lugar seguro: ele não é criptografado.</p><div class="acts"><button type="button" class="btn" id="bk-json">Exportar backup (JSON)</button><button type="button" class="btn ghost" id="bk-imp">Importar backup</button><input type="file" id="bk-file" accept=".json,application/json" class="hide"><button type="button" class="btn ghost" id="bk-csv">Exportar registros (CSV)</button><button type="button" class="btn ghost" id="bk-csv2">Exportar uso do botão (CSV)</button></div></div>';
 h+=htmlDrive();
 h+='<div class="card"><p class="lab">Segurança</p>'+(META.enc?'<p>PIN ativo. Os registros estão criptografados neste aparelho (AES-GCM com chave derivada do PIN). O Diário se bloqueia sozinho depois de 2 minutos fora da tela.</p><div class="acts"><button type="button" class="btn" id="s-lock">Bloquear agora</button><button type="button" class="btn ghost" id="s-pin">Trocar PIN</button><button type="button" class="btn ghost danger" id="s-rm">Remover PIN</button></div>':'<p>Crie um PIN para abrir o Diário. Com ele, os registros ficam criptografados neste aparelho. Se esquecer o PIN, só um backup recupera os dados.</p><div class="acts"><button type="button" class="btn" id="s-pin">Criar PIN</button></div>')+'</div>';
 h+='<div class="card"><p class="lab">Privacidade</p><p>Sem o backup no Google Drive, nada sai do seu aparelho: sem servidor, sem conta, sem estatísticas de uso. Se limpar os dados do navegador ou trocar de celular, só um backup traz os registros de volta. <a href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a></p><div class="acts"><button type="button" class="btn ghost danger" id="apagar">Apagar todos os dados</button></div></div>';
 h+='<div class="card"><p class="lab">Sobre</p><p>Diário emocional My Mentor. Um espaço para notar o que você sente ao longo dos dias, com Pudim e Fubá fazendo companhia.</p>'+crise(false)+'</div>';
 m.innerHTML=h;
 bindInstalar(m);const ib=$("#inst",m);if(ib)ib.onclick=async()=>{const e=window._bip;if(!e)return;e.prompt();try{await e.userChoice}catch(x){}window._bip=null;render()};
 $$(".cfg-emo",m).forEach(b=>b.onclick=async()=>{const e=D.emo.find(x=>x.id===b.dataset.id);if(!e)return;
  if(e.padrao){const op=await ask({title:e.nome,html:'<p>Emoção padrão. '+(e.oculta?"Está oculta da lista de escolha.":"Aparece na lista de escolha.")+'</p>',buttons:[{label:e.oculta?"Mostrar na lista":"Ocultar da lista",v:"t"},{label:"Fechar",cls:"ghost",v:null}]});if(op==="t"){e.oculta=!e.oculta;save();render()}}
  else{await editarEmo(e);render()}});
 $("#emo-add",m).onclick=async()=>{if(await editarEmo(null))render()};
 $("#bk-json",m).onclick=()=>{baixarBackup();render()};
 $("#bk-imp",m).onclick=()=>$("#bk-file",m).click();
 $("#bk-file",m).onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>20e6){toast("Arquivo grande demais.");return}const r=new FileReader();r.onload=()=>importar(String(r.result));r.readAsText(f)};
 $("#bk-csv",m).onclick=()=>{download("diario-emocional-registros-"+hoje()+".csv",csvRegistros(),"text/csv;charset=utf-8");toast("CSV exportado.")};
 $("#bk-csv2",m).onclick=()=>{download("diario-emocional-botao-"+hoje()+".csv",csvBotao(),"text/csv;charset=utf-8");toast("CSV exportado.")};
 $("#s-pin",m).onclick=()=>META.enc?trocarPin():ativarPin();
 const sl=$("#s-lock",m);if(sl)sl.onclick=bloquear;const sr=$("#s-rm",m);if(sr)sr.onclick=removerPin;
 bindDrive(m);if(DRIVE_ON&&navigator.onLine)carregarGIS().catch(()=>{});
 $("#apagar",m).onclick=async()=>{const ok=await ask({title:"Apagar todos os dados?",html:'<p>Isso apaga registros, emoções criadas e contadores deste aparelho. Não dá para desfazer. Para confirmar, digite APAGAR.</p><input type="text" id="cf" autocomplete="off">',buttons:[{label:"Apagar tudo",cls:"ox",v:true,check:m=>$("#cf",m).value.trim().toUpperCase()==="APAGAR"?"":"Digite APAGAR para confirmar."},{label:"Cancelar",cls:"ghost",v:false}]});
  if(!ok)return;await _fila;META={v:1,enc:false};KEY=null;D=novo();await iputs({meta:META,data:D});SESSAO=0;driveSujo();toast("Dados apagados.");go("hoje")}}

/* ---------- backup no Google Drive (opcional) ----------
   Token do Google Identity Services (sem segredo de cliente), escopo drive.file:
   o Diário só enxerga o arquivo que ele mesmo criou no Drive da própria pessoa. */
const GOOGLE_CLIENT_ID="18750183552-dr7id9efd5p419vj6fbsaecqlgd5uhth.apps.googleusercontent.com"; /* trocado por set_client_id.sh */
const DRIVE_ON=/\.apps\.googleusercontent\.com$/.test(GOOGLE_CLIENT_ID);
const G_SCOPE="https://www.googleapis.com/auth/drive.file",G_NOME="Diário Emocional My Mentor - backup.json",G_API="https://www.googleapis.com";
const G_ESPERA=window.__mmDriveEspera||15000;
let GS={},_gPronto=false,_silOcup=false,_silUlt=0,_avisoMostrado=false,GT=null,_gtc=null,_gPend=null,_gTimer=null,_gOcup=false,_gErro="",_gis=null,_gVer=0,_temSeg=false;
const emIframe=(()=>{try{return window.self!==window.top}catch(e){return true}})();
const gsSalvar=()=>iputs({gsync:GS}).catch(()=>{});
/* ---------- instalar no celular (v3) ----------
   Dentro do My Mentor o Diário roda num iframe, sem o menu do navegador. O botão abre o Diário no navegador
   (?instalar=1), onde a pessoa consegue instalar. Os registros ficam no aparelho; no iPhone o app instalado
   guarda os dados separados, então a folha oferece o backup antes. A dispensa do aviso fica no IndexedDB, fora dos registros. */
const LINK_INST="https://hugocostamymentor.github.io/diario-emocional-jyhe/?instalar=1";
const ehIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const emApp=()=>window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
let _guiaAberto=false,_instOculto=false,_instURL=false;
async function copiarTexto(t){try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(t);return true}}catch(e){}
 try{const ta=document.createElement("textarea");ta.value=t;ta.setAttribute("readonly","");ta.style.cssText="position:fixed;opacity:0;top:0";document.body.appendChild(ta);ta.select();const ok=document.execCommand("copy");ta.remove();return ok}catch(e){return false}}
function htmlGuiaInstalar(dentro){
 let h='<h2>Instalar no celular</h2>';
 if(dentro)h+='<p>Aqui dentro do My Mentor o Diário não tem o menu do navegador. Por isso, abra o Diário no navegador e instale de lá.</p>';
 else h+='<p>Instale o Diário para abri-lo direto da tela inicial, como um aplicativo.</p>';
 h+='<div class="card"><p class="lab">Passo a passo</p><p><b>Android (Chrome):</b> '+(dentro?'toque em “Abrir o Diário no navegador”, depois no menu ⋮ do Chrome e em “Instalar app”.':'toque no menu ⋮ do Chrome e em “Instalar app” ou “Adicionar à tela inicial”.')+'</p><p><b>iPhone (Safari):</b> '+(dentro?'abra o Diário no Safari, toque em Compartilhar e em “Adicionar à Tela de Início”.':'toque em Compartilhar e em “Adicionar à Tela de Início”.')+'</p>'+(window._bip&&!dentro?'<button type="button" class="btn" id="gi-agora" style="margin-top:8px">Instalar agora</button>':'')+'</div>';
 if(dentro)h+='<p class="small" style="margin:0 0 14px"><b>Dica:</b> se o Diário abrir numa janela pequena dentro do aplicativo, toque em “Abrir no Chrome” ou “Abrir no Safari” (geralmente nos três pontinhos ou no ícone da bússola, no canto da tela).</p>';
 if(dentro||ehIOS)h+='<div class="card alerta"><p class="lab">Atenção, iPhone</p><p>No iPhone, o Diário instalado guarda os registros separados dos que você fez até aqui. <b>Antes de instalar, toque em “Baixar backup”.</b> Depois, no Diário instalado, vá em Ajustes, toque em “Importar backup” e escolha “Juntar com os atuais”.'+(DRIVE_ON?' Se você usa o backup no Google Drive, também pode restaurar por lá, em Ajustes.':'')+'</p><button type="button" class="btn ghost" id="gi-bkp">Baixar backup</button></div>';
 if(dentro)h+='<div class="acts"><a class="btn ox" id="gi-abrir" href="'+esc((self.MMAcesso?self.MMAcesso.link(LINK_INST):LINK_INST))+'" target="_blank" rel="noopener">Abrir o Diário no navegador</a><button type="button" class="btn ghost" id="gi-copiar">Copiar link</button></div>';
 h+='<button type="button" class="btn ghost" id="gi-fechar" style="margin-top:10px">Fechar</button>';
 return h}
function abrirGuiaInstalar(dentro){
 _guiaAberto=true;sheet(htmlGuiaInstalar(dentro));
 const s=$("#sheet"),f=$("#gi-fechar",s);if(f)f.onclick=()=>{_guiaAberto=false;fecharSheet()};
 const ag=$("#gi-agora",s);if(ag)ag.onclick=async()=>{try{window._bip.prompt();await window._bip.userChoice}catch(e){}window._bip=null;fecharSheet();_guiaAberto=false};
 const bk=$("#gi-bkp",s);if(bk)bk.onclick=baixarBackup;
 const ab=$("#gi-abrir",s);if(ab)ab.onclick=e=>{e.preventDefault();let w=null;try{w=window.open(self.MMAcesso?self.MMAcesso.link(LINK_INST):LINK_INST,"_blank")}catch(x){}
  if(w){try{w.opener=null}catch(x){}}else{const a=document.createElement("a");a.href=self.MMAcesso?self.MMAcesso.link(LINK_INST):LINK_INST;a.target="_blank";a.rel="noopener";document.body.appendChild(a);a.click();a.remove()}
  toast("Se não abrir, toque em Copiar link e cole no navegador.")};
 const cp=$("#gi-copiar",s);if(cp)cp.onclick=async()=>{toast(await copiarTexto(self.MMAcesso?self.MMAcesso.link(LINK_INST):LINK_INST)?"Link copiado. Cole no Chrome ou no Safari.":"Não consegui copiar. Segure o botão de abrir e copie o link.")}}
function htmlAvisoInstalar(){if(!emIframe||_instOculto)return "";
 return '<div class="card gaviso inst-aviso" id="inst-aviso"><div class="inst-t"><p class="lab" style="margin:0">Instalar</p><button type="button" class="inst-x" id="inst-x" aria-label="Dispensar aviso">×</button></div><p class="small" style="margin:4px 0 10px">Quer o Diário como aplicativo na tela inicial do celular?</p><button type="button" class="btn sm" id="inst-abrir">Instalar no celular</button></div>'}
function htmlCardInstalar(){return '<div class="card" id="inst-card"><p class="lab">Instalar na tela inicial</p><p>Dentro do My Mentor o Diário não pode ser instalado direto. Abra no navegador do celular e instale de lá.</p><div class="acts"><button type="button" class="btn" id="i-celular">Instalar no celular</button></div></div>'}
function bindInstalar(m){const a=$("#inst-abrir",m);if(a)a.onclick=()=>abrirGuiaInstalar(true);const ic=$("#i-celular",m);if(ic)ic.onclick=()=>abrirGuiaInstalar(true);
 const x=$("#inst-x",m);if(x)x.onclick=()=>{_instOculto=true;iputs({inst:{aviso:true}}).catch(()=>{});const c=$("#inst-aviso");if(c)c.remove()}}
function abrirInstalarDaURL(){if(_instURL)return;_instURL=true;let q=false;try{q=new URLSearchParams(location.search).get("instalar")==="1"}catch(e){}
 if(!q||emIframe)return;try{if(!(self.MMAcesso&&self.MMAcesso.preservarURL()))history.replaceState(null,"",location.pathname)}catch(e){}
 if(emApp())return;abrirGuiaInstalar(false)}

const tokenValido=()=>!!(GT&&GT.t&&GT.exp>Date.now()+60000);
const brDH=s=>{const d=new Date(s);return isNaN(d)?"":pad(d.getDate())+"/"+pad(d.getMonth()+1)+" "+pad(d.getHours())+":"+pad(d.getMinutes())};
const b64=u=>{let s="";const a=new Uint8Array(u);for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.subarray(i,i+8192));return btoa(s)};
const ub64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function estavel(v){if(Array.isArray(v))return "["+v.map(estavel).join(",")+"]";if(v&&typeof v==="object")return "{"+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+":"+estavel(v[k])).join(",")+"}";return JSON.stringify(v===undefined?null:v)}
async function hashD(d){const by=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
 /* prefs.lastBackup e prefs.criado ficam de fora: exportar o arquivo de backup não conta como alteração dos registros. */
 const c=estavel({emo:d.emo.slice().sort(by),reg:d.reg.slice().sort(by),botao:d.botao,resp:d.resp,pin:!!(META&&META.enc)});
 const x=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(c));return [...new Uint8Array(x)].map(v=>v.toString(16).padStart(2,"0")).join("")}
/* Mesmo conteúdo do backup exportado em Ajustes ({v, app, emo, reg, ...}), para o arquivo do Drive também poder ser importado por arquivo. */
function dadosBackup(){return{v:1,app:"diario-emocional",emo:D.emo,reg:D.reg,botao:D.botao,resp:D.resp,prefs:D.prefs}}
function lerDadosDrive(d){if(d&&d.dados)d=d.dados;if(!d||typeof d!=="object"||(!Array.isArray(d.reg)&&!Array.isArray(d.emo)))throw new Error("O arquivo do Drive não é um backup do Diário.");return normalizar(d)}
function carregarGIS(){if(_gis)return _gis;_gis=new Promise((res,rej)=>{if(window.google&&google.accounts&&google.accounts.oauth2)return res();
 const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;
 s.onload=()=>window.google&&google.accounts&&google.accounts.oauth2?res():(_gis=null,rej(new Error("gis")));s.onerror=()=>{_gis=null;s.remove();rej(new Error("gis"))};document.head.appendChild(s)});return _gis}
function clienteToken(){if(_gtc)return _gtc;
 _gtc=google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:G_SCOPE,
  callback:r=>{const p=_gPend;_gPend=null;if(!p)return;
   if(r&&r.access_token&&google.accounts.oauth2.hasGrantedAllScopes(r,G_SCOPE)){GT={t:r.access_token,exp:Date.now()+(Number(r.expires_in)||3600)*1000};iputs({gtok:GT}).catch(()=>{});p.res(GT.t)}
   else p.rej(Object.assign(new Error("negado"),{tipo:"negado"}))},
  error_callback:e=>{const p=_gPend;_gPend=null;if(p)p.rej(Object.assign(new Error("erro"),{tipo:(e&&e.type)||"erro"}))}});return _gtc}
/* Tentativa silenciosa, sem janela: só pelo iframe interno do Google (loadExistingAccessToken).
   Se o navegador não permitir, não faz nada e fica quieto. Nunca abre popup sozinho. */
function pedirTokenSilencioso(){
 if(!(window.google&&google.accounts&&google.accounts.oauth2))return Promise.resolve(false);
 const c=clienteToken();if(typeof c.loadExistingAccessToken!=="function")return Promise.resolve(false);
 return new Promise(res=>{let fim=false;const ok=r=>{if(fim)return;fim=true;clearTimeout(t);
   if(r&&r.access_token&&google.accounts.oauth2.hasGrantedAllScopes(r,G_SCOPE)){GT={t:r.access_token,exp:Date.now()+(Number(r.expires_in)||3600)*1000};iputs({gtok:GT}).catch(()=>{});res(true)}else res(false)};
  const t=setTimeout(()=>{if(!fim){fim=true;res(false)}},9000);
  const cb=c.callback,er=c.error_callback;c.callback=ok;c.error_callback=()=>{if(!fim){fim=true;clearTimeout(t);res(false)}};
  const rest=()=>{c.callback=cb;c.error_callback=er};
  try{const o={};if(GS.email)o.login_hint=GS.email;c.loadExistingAccessToken(o)}catch(e){if(!fim){fim=true;clearTimeout(t);res(false)}}
  setTimeout(rest,9500)})}
async function tentarSilencioso(){
 if(!DRIVE_ON||!GS.conectado||tokenValido()||_silOcup||!navigator.onLine)return false;
 if(Date.now()-_silUlt<60000)return false;
 _silOcup=true;_silUlt=Date.now();let ok=false;
 try{await carregarGIS();ok=await pedirTokenSilencioso()}catch(e){ok=false}
 _silOcup=false;
 if(ok){GS.reconectar=false;_gErro="";await gsSalvar();atualizarDrive();if(GS.sujo||!GS.ultimo)driveSync("auto")}
 else atualizarDrive();
 return ok}
const diaLocal=()=>{const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
/* Aviso discreto: só com alterações pendentes, último backup com mais de 24 h e no máximo uma vez por dia. */
function avisoReconectar(){
 if(!DRIVE_ON||!GS.conectado||!GS.sujo||tokenValido())return false;
 const u=GS.ultimo?Date.parse(GS.ultimo):0;if(u&&Date.now()-u<24*3600e3)return false;
 if(GS.avisoDispensado===diaLocal())return false;
 if(GS.avisoDia===diaLocal()&&!_avisoMostrado)return false;
 return true}
function marcarAviso(){if(!_avisoMostrado){_avisoMostrado=true;if(GS.avisoDia!==diaLocal()){GS.avisoDia=diaLocal();gsSalvar()}}}
/* Precisa ser chamada direto no toque do usuário (o Google abre uma janela rápida). */
function pedirToken(){if(!(window.google&&google.accounts&&google.accounts.oauth2)){carregarGIS().catch(()=>{});return Promise.reject(Object.assign(new Error("gis"),{tipo:"gis"}))}
 return new Promise((res,rej)=>{_gPend={res:res,rej:rej};const o={prompt:""};if(GS.email)o.login_hint=GS.email;try{clienteToken().requestAccessToken(o)}catch(e){_gPend=null;rej(Object.assign(e,{tipo:"erro"}))}})}
async function gFetch(url,op){op=op||{};if(!tokenValido())throw Object.assign(new Error("token"),{tipo:"token"});
 op.headers=Object.assign({Authorization:"Bearer "+GT.t},op.headers||{});const r=await fetch(url,op);
 if(r.status===401){GT=null;iputs({gtok:null}).catch(()=>{});throw Object.assign(new Error("token"),{tipo:"token"})}
 if(!r.ok)throw Object.assign(new Error("http "+r.status),{status:r.status});return r}
async function gAcharArquivo(){
 if(GS.fileId){try{const f=await (await gFetch(G_API+"/drive/v3/files/"+encodeURIComponent(GS.fileId)+"?fields=id,modifiedTime,trashed,appProperties")).json();if(f&&!f.trashed)return f}catch(e){if(e.tipo==="token")throw e}}
 const q="name = '"+G_NOME+"' and trashed = false and appProperties has { key='diario' and value='"+HEX+"' }";
 const j=await (await gFetch(G_API+"/drive/v3/files?spaces=drive&pageSize=1&orderBy="+encodeURIComponent("modifiedTime desc")+"&fields="+encodeURIComponent("files(id,modifiedTime,appProperties)")+"&q="+encodeURIComponent(q))).json();
 return (j.files&&j.files[0])||null}
async function montarArquivo(h){const o={app:"diario-emocional",versao:1,origem:"google-drive",exportado:new Date().toISOString(),hash:h,registros:D.reg.length};
 const dados=dadosBackup();
 if(META.enc&&KEY){const c=await cifrar(dados,KEY);o.cifrado={alg:"PBKDF2-SHA256/AES-GCM-256",salt:b64(META.salt),iter:META.iter,iv:b64(c.iv),ct:b64(c.ct)}}else o.dados=dados;
 return JSON.stringify(o)}
async function gEnviar(conteudo,h){const meta={name:G_NOME,mimeType:"application/json",appProperties:{diario:HEX,h:h,n:String(D.reg.length)}};
 const bd="mm"+uid();const corpo="--"+bd+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(meta)+"\r\n--"+bd+"\r\nContent-Type: application/json\r\n\r\n"+conteudo+"\r\n--"+bd+"--";
 const op={method:GS.fileId?"PATCH":"POST",headers:{"Content-Type":"multipart/related; boundary="+bd},body:corpo};
 const url=G_API+"/upload/drive/v3/files"+(GS.fileId?"/"+encodeURIComponent(GS.fileId):"")+"?uploadType=multipart&fields=id,modifiedTime";
 let r;try{r=await gFetch(url,op)}catch(e){if(GS.fileId&&e.status===404){GS.fileId=null;return gEnviar(conteudo,h)}throw e}
 const f=await r.json();GS.fileId=f.id;return f}
const vazioLocal=()=>!D||(!D.reg.length&&!Object.keys(D.botao.dias).length&&!Object.keys(D.resp.dias).length&&!D.emo.some(e=>!e.padrao));
function driveSujo(){if(!DRIVE_ON||!D)return;_gVer++;if(!GS.sujo){GS.sujo=true;gsSalvar()}if(_gErro==="vazio"&&!vazioLocal())_gErro="";agendar();atualizarDrive()}
function agendar(ms){if(!DRIVE_ON||!GS.conectado)return;clearTimeout(_gTimer);_gTimer=setTimeout(()=>driveSync("auto"),ms||G_ESPERA)}
async function driveSync(modo){
 if(!DRIVE_ON||!GS.conectado||_gOcup||!D||(META&&META.enc&&!KEY))return;
 if(GS.conflito&&modo!=="forcar"){atualizarDrive();return}
 if(!navigator.onLine){_gErro="offline";atualizarDrive();return}
 if(!tokenValido()){atualizarDrive();tentarSilencioso();return}
 _gOcup=true;_gErro="";atualizarDrive();const v0=_gVer;let conflito=null;
 try{const h=await hashD(D);const f=await gAcharArquivo();const rh=f?(f.appProperties||{}).h:null;
  if(f){GS.fileId=f.id;if(rh!==h&&rh!==GS.hash&&modo!=="forcar")conflito=f}
  if(conflito){GS.conflito=true}
  else if(f&&rh===h){GS.hash=h;GS.ultimo=GS.ultimo||f.modifiedTime;if(_gVer===v0)GS.sujo=false}
  else if(vazioLocal()&&f&&Number((f.appProperties||{}).n||0)>0&&modo!=="forcar"){_gErro="vazio"}
  else{const up=await gEnviar(await montarArquivo(h),h);GS.ultimo=up.modifiedTime||new Date().toISOString();GS.hash=h;if(_gVer===v0)GS.sujo=false}
  GS.reconectar=false}
 catch(e){if(e.tipo==="token"){tentarSilencioso()}else{_gErro=navigator.onLine?"falha":"offline";if(_gErro==="falha")agendar(60000)}}
 finally{_gOcup=false;await gsSalvar();atualizarDrive()}
 if(conflito&&$("#modal").classList.contains("hide"))decidirConflito(conflito);
 else if(GS.sujo&&!GS.conflito&&!_gErro&&!GS.reconectar)agendar()}
async function decidirConflito(f){
 if(!f){try{f=await gAcharArquivo()}catch(e){if(e.tipo==="token")tentarSilencioso();atualizarDrive();return}}
 if(!f){GS.conflito=false;await gsSalvar();driveSync("forcar");return}
 const nR=Number((f.appProperties||{}).n||0),quando=brDH(f.modifiedTime);let v;
 if(vazioLocal())v=await ask({title:"Restaurar seus dados do Drive?",html:'<p>Encontramos um backup no seu Google Drive, salvo em '+quando+', com '+nR+' registro(s). Este aparelho ainda está sem dados.</p>',buttons:[{v:"drive",label:"Restaurar meus dados do Drive"},{v:null,label:"Agora não",cls:"ghost"}]});
 else v=await ask({title:"Qual versão manter?",html:'<p>Os dados deste aparelho estão diferentes do backup no seu Google Drive.</p><p><b>Neste aparelho:</b> '+D.reg.length+' registro(s).<br><b>No Drive:</b> '+nR+' registro(s), salvo em '+quando+'.</p><p class="small">Se escolher o Drive, antes guardamos uma cópia de segurança dos dados deste aparelho.</p>',
  buttons:[{v:"local",label:"Manter os deste aparelho e atualizar o Drive"},{v:"drive",label:"Restaurar do Drive",cls:"ox"},{v:null,label:"Decidir depois",cls:"ghost"}]});
 if(v==="local"){GS.conflito=false;await gsSalvar();await driveSync("forcar")}
 else if(v==="drive")await driveRestaurar(f);
 else atualizarDrive()}
async function driveRestaurar(f){_gOcup=true;atualizarDrive();
 try{let o;try{o=JSON.parse(await (await gFetch(G_API+"/drive/v3/files/"+encodeURIComponent(f.id)+"?alt=media")).text())}catch(e){if(e.tipo||e.status)throw e;throw new Error("O arquivo do Drive está corrompido.")}
  let dados,metaNovo=null,keyNova=null;
  if(o&&o.cifrado){const c=o.cifrado,salt=ub64(c.salt);let res=null;
   await ask({title:"Digite o PIN do backup",html:'<p class="small">Este backup foi salvo com PIN. Use o mesmo PIN que você usava no Diário.</p><label class="f" for="g-pin">PIN</label><input type="password" id="g-pin" inputmode="numeric" maxlength="8" autocomplete="off">',
    buttons:[{v:1,label:"Restaurar",check:async m=>{const p=$("#g-pin",m).value.trim();if(!/^\d{4,8}$/.test(p))return "Use de 4 a 8 números.";try{const k=await derive(p,salt,c.iter);res={d:await decifrar({iv:ub64(c.iv),ct:ub64(c.ct)},k),k:k};return ""}catch(e){return "PIN incorreto."}}},{v:0,label:"Cancelar",cls:"ghost"}]});
   if(!res)return;dados=res.d;metaNovo={v:1,enc:true,salt:salt,iter:c.iter,alg:"PBKDF2-SHA256/AES-GCM-256"};keyNova=res.k}
  else dados=o&&o.dados;
  const r=lerDadosDrive(dados);
  await _fila;await iputs({seguranca:{quando:new Date().toISOString(),meta:META,data:await iget("data"),n:D.reg.length}});_temSeg=true;
  D=r;
  if(metaNovo){META=metaNovo;KEY=keyNova;await iputs({meta:META,data:await cifrar(D,KEY)})}else await iputs({data:META.enc?await cifrar(D,KEY):D});
  GS.fileId=f.id;GS.hash=(f.appProperties||{}).h||await hashD(D);GS.ultimo=f.modifiedTime;GS.conflito=false;GS.sujo=false;_gErro="";await gsSalvar();
  toast("Dados restaurados do Drive: "+D.reg.length+" registro(s).");
  render()}
 catch(e){if(e.tipo==="token")tentarSilencioso();
  await ask({title:"Não foi possível restaurar",html:'<p>'+esc(e.tipo||e.status?"Não conseguimos ler o backup do Drive agora. Tente de novo em instantes.":e.message)+'</p>',buttons:[{v:1,label:"Fechar"}]})}
 finally{_gOcup=false;atualizarDrive()}}
function falhaLogin(e){const t=e&&e.tipo;
 if(t==="popup_failed_to_open"){_gErro="popup";atualizarDrive()}
 else if(t==="popup_closed")toast("A janela do Google foi fechada antes de terminar.");
 else if(t==="gis")toast(navigator.onLine?"Carregando o Google. Toque de novo em instantes.":"Sem internet agora. Tente quando a conexão voltar.");
 else if(t==="negado")toast("Para o backup funcionar, é preciso permitir o acesso ao Google Drive.");
 else toast("Não foi possível conectar ao Google agora.")}
function driveEntrar(){if(!navigator.onLine){toast("Sem internet agora. Tente quando a conexão voltar.");return}
 pedirToken().then(async()=>{_gErro="";
  try{const a=await (await gFetch(G_API+"/drive/v3/about?fields="+encodeURIComponent("user(emailAddress)"))).json();GS.email=(a.user&&a.user.emailAddress)||""}catch(e){}
  GS.conectado=true;GS.reconectar=false;GS.dica=true;await gsSalvar();atualizarDrive();
  let f=null;_gOcup=true;atualizarDrive();
  try{f=await gAcharArquivo()}catch(e){_gOcup=false;_gErro="falha";atualizarDrive();return}
  _gOcup=false;
  if(!f){if(vazioLocal()){toast("Conectado ao Google Drive.");atualizarDrive()}else{await driveSync("forcar");toast("Conectado. Backup feito no seu Drive.")}return}
  GS.fileId=f.id;const h=await hashD(D);
  if((f.appProperties||{}).h===h){GS.hash=h;GS.ultimo=f.modifiedTime;GS.sujo=false;await gsSalvar();atualizarDrive();toast("Conectado. Os dados já estão iguais aos do Drive.");return}
  GS.conflito=true;await gsSalvar();atualizarDrive();await decidirConflito(f)}).catch(falhaLogin)}
function reconectar(){pedirToken().then(()=>{GS.reconectar=false;_gErro="";_avisoMostrado=false;gsSalvar();atualizarDrive();return driveSync("forcar")}).catch(falhaLogin)}
async function backupAgora(){
 const seguir=async()=>{if(vazioLocal()&&GS.fileId){const ok=await ask({title:"Enviar dados vazios?",html:'<p>Este aparelho está sem registros. Se continuar, o backup do Drive fica vazio também.</p>',buttons:[{v:true,label:"Enviar mesmo assim",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;_gErro="";return driveSync("forcar")}
  _gErro="";await driveSync("manual");if(!GS.sujo&&!_gErro&&!GS.conflito&&!GS.reconectar)toast("Backup feito no seu Drive.")};
 if(!tokenValido()){pedirToken().then(()=>{GS.reconectar=false;seguir()}).catch(falhaLogin);return}seguir()}
function restaurarAgora(){
 const seguir=async()=>{let f;try{f=await gAcharArquivo()}catch(e){toast("Não foi possível falar com o Drive agora.");return}
  if(!f){toast("Nenhum backup encontrado no seu Drive.");return}
  const ok=await ask({title:"Restaurar do Drive?",html:'<p>Os dados deste aparelho serão substituídos pelo backup salvo em '+brDH(f.modifiedTime)+', com '+Number((f.appProperties||{}).n||0)+' registro(s).</p><p class="small">Antes, guardamos uma cópia de segurança dos dados deste aparelho.</p>',buttons:[{v:true,label:"Restaurar",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});
  if(ok)driveRestaurar(f)};
 if(!tokenValido()){pedirToken().then(()=>{GS.reconectar=false;seguir()}).catch(falhaLogin);return}seguir()}
async function sairGoogle(){const ok=await ask({title:"Sair da conta Google?",html:'<p>O backup automático para. O arquivo de backup continua no seu Drive.</p>',buttons:[{v:true,label:"Sair",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;
 try{if(GT&&window.google&&google.accounts&&google.accounts.oauth2)google.accounts.oauth2.revoke(GT.t,()=>{})}catch(e){}
 clearTimeout(_gTimer);GT=null;GS={dica:true};_gErro="";await iputs({gsync:GS,gtok:null});toast("Conta Google desconectada.");atualizarDrive()}
async function desfazerRestauracao(){const s=await iget("seguranca");if(!s)return;
 const ok=await ask({title:"Voltar para a cópia anterior?",html:'<p>Os dados voltam a ser os que estavam neste aparelho antes da restauração de '+brDH(s.quando)+' ('+(s.n||0)+' registro(s)).</p>',buttons:[{v:true,label:"Voltar para a cópia",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;
 await _fila;if(GS.conectado){GS.conflito=true;await gsSalvar()}await iputs({meta:s.meta,data:s.data,seguranca:null});location.reload()}
function statusDrive(){
 if(_gOcup)return{t:"Sincronizando com o Drive..."};
 if(!tokenValido()&&GS.sujo)return{t:"Backup pendente, conecte para enviar.",a:1};
 if(!tokenValido())return{t:"A conexão com o Google será renovada quando você tocar em Fazer backup agora."};
 if(GS.conflito)return{t:"Os dados deste aparelho estão diferentes do backup no Drive. Escolha qual versão manter.",a:1};
 if(_gErro==="vazio")return{t:"Este aparelho está sem registros, então o backup do Drive foi mantido.",a:1};
 if(_gErro==="offline"||(!navigator.onLine&&GS.sujo))return{t:"Sem internet. O backup será feito quando a conexão voltar."};
 if(_gErro==="falha")return{t:"Não foi possível enviar o backup agora. Vamos tentar de novo em instantes.",a:1};
 if(GS.sujo)return{t:"Há alterações ainda não enviadas. O backup automático sai em alguns segundos."};
 return GS.ultimo?{t:"Tudo salvo no Drive."}:null}
function htmlDrive(){if(!DRIVE_ON)return "";if(!_gPronto)return '<div class="card" id="drive-card"><p class="lab">Backup no Google Drive</p><p class="small">Carregando...</p></div>';
 let h='<div class="card" id="drive-card"><p class="lab">Backup no Google Drive</p><p class="small">Seus dados vão só para o seu próprio Google Drive. O Diário só consegue ver o arquivo que ele mesmo criou. <a href="privacidade.html" target="_blank" rel="noopener" id="g-priv">Privacidade</a></p>';
 if(!GS.conectado)h+='<p>Conecte sua conta Google para salvar uma cópia automática. Assim você não perde nada se trocar ou perder o celular.</p><div class="acts"><button type="button" class="btn" id="g-entrar">Entrar com Google</button></div>';
 else{h+='<p>Conectado'+(GS.email?' como <b>'+esc(GS.email)+'</b>':'')+'.</p><p id="g-ultimo">Último backup no Drive: <b>'+(GS.ultimo?brDH(GS.ultimo):"ainda nenhum")+'</b></p>';
  const st=statusDrive();if(st)h+='<p class="small'+(st.a?' gwarn':'')+'" id="g-status">'+st.t+'</p>';
  h+='<div class="acts">'+(!tokenValido()&&GS.sujo?'<button type="button" class="btn ox" id="g-recon">Conectar e enviar backup</button>':'')+(GS.conflito?'<button type="button" class="btn ox" id="g-conf">Escolher qual versão manter</button>':'')+
   '<button type="button" class="btn" id="g-agora"'+(_gOcup?' disabled':'')+'>Fazer backup agora</button>'+(GS.fileId?'<button type="button" class="btn ghost" id="g-rest">Restaurar do Drive</button>':'')+'<button type="button" class="btn ghost danger" id="g-sair">Sair da conta Google</button></div>'}
 if(_gErro==="popup")h+='<p class="small gwarn" style="margin-top:10px">O navegador bloqueou a janela do Google.'+(emIframe?' Abra o Diário em uma nova aba para conectar.':' Permita janelas pop-up para este site e tente de novo.')+'</p>'+(emIframe?'<a class="btn ghost" href="./" target="_blank" rel="noopener">Abrir o Diário em nova aba</a>':'');
 else if(emIframe&&!GS.conectado)h+='<p class="small" style="margin-top:10px">Se a janela do Google não abrir aqui, <a href="./" target="_blank" rel="noopener">abra o Diário em uma nova aba</a>.</p>';
 if(META.enc)h+='<p class="small" style="margin-top:10px">Com o PIN ativo, o backup vai criptografado. Para restaurar em outro aparelho, você vai precisar do mesmo PIN.</p>';
 if(_temSeg)h+='<button type="button" class="btn ghost sm" id="g-desf" style="margin-top:10px">Voltar para a cópia de antes da restauração</button>';
 return h+'</div>'}
function htmlAvisoDrive(){if(!DRIVE_ON||!_gPronto)return DRIVE_ON?'<div id="drive-aviso" class="hide"></div>':"";
 if(avisoReconectar()){marcarAviso();return '<div class="card gaviso" id="drive-aviso"><p class="small" style="margin:0">Há alterações ainda não salvas no Google Drive. <button type="button" class="link" id="g-recon">Reconectar ao Google</button> <button type="button" class="link" id="g-aviso-x" style="margin-left:10px;color:var(--mut)">Dispensar</button></p></div>'}
 if(GS.conectado&&GS.conflito)return '<div class="card gaviso" id="drive-aviso"><p class="small" style="margin:0">Há uma diferença entre este aparelho e o backup no Drive. <button type="button" class="link" id="g-conf">Escolher versão</button></p></div>';
 if(!GS.conectado&&!GS.dica)return '<div class="card gaviso" id="drive-aviso"><p class="lab">Novo</p><p>Backup automático no seu Google Drive. Se trocar ou perder o celular, seus dados continuam com você.</p><div class="two"><button type="button" class="btn sm" id="g-dica-ver">Ver como funciona</button><button type="button" class="btn ghost sm" id="g-dica-x">Agora não</button></div></div>';
 return '<div id="drive-aviso" class="hide"></div>'}
function bindDrive(m){if(!DRIVE_ON||!m)return;const on=(id,f)=>{const b=$("#"+id,m);if(b)b.onclick=f};
 on("g-entrar",driveEntrar);on("g-aviso-x",()=>{GS.avisoDispensado=diaLocal();_avisoMostrado=false;gsSalvar();atualizarDrive()});on("g-recon",reconectar);on("g-agora",backupAgora);on("g-rest",restaurarAgora);on("g-sair",sairGoogle);on("g-desf",desfazerRestauracao);
 on("g-conf",()=>decidirConflito(null));
 on("g-dica-ver",()=>{GS.dica=true;gsSalvar();go("ajustes")});on("g-dica-x",async()=>{GS.dica=true;atualizarDrive();await gsSalvar()})}
function atualizarDrive(){if(!DRIVE_ON)return;const c=$("#drive-card");if(c){c.outerHTML=htmlDrive();bindDrive($("#main"))}const a=$("#drive-aviso");if(a){a.outerHTML=htmlAvisoDrive();bindDrive($("#main"))}}
let _gLig=false;
async function driveIniciar(){if(!DRIVE_ON)return;
 try{GS=(await iget("gsync"))||{};GT=(await iget("gtok"))||null;_temSeg=!!(await iget("seguranca"))}catch(e){GS={}}
 _gPronto=true;
 if(!_gLig){_gLig=true;
 window.addEventListener("online",()=>{if(_gErro==="offline")_gErro="";atualizarDrive();if(!GS.conectado)return;if(tokenValido()){if(GS.sujo)agendar(2000)}else tentarSilencioso()});
 window.addEventListener("offline",()=>atualizarDrive());
 document.addEventListener("visibilitychange",()=>{if(document.hidden||!GS.conectado)return;if(tokenValido()){if(GS.sujo)agendar(2000)}else tentarSilencioso();atualizarDrive()});
 }
 if(GS.conectado||view==="ajustes")carregarGIS().catch(()=>{});
 render();if(GS.conectado&&tokenValido())agendar(3000);else if(GS.conectado)tentarSilencioso()}


self.MMAcesso && self.MMAcesso.iniciar(boot);
