/* Carteira My Mentor. Dados só no aparelho (IndexedDB). Sem rede. */
"use strict";
try{if(window.self!==window.top)document.documentElement.classList.add("em-iframe")}catch(e){document.documentElement.classList.add("em-iframe")}
const HEX="7866f0dd",DBN="mm-carteira-"+HEX,ST="kv",ITER=310000;
const PAGS=["Cartão","Pix","Dinheiro","Débito","Outros"];
const CORES=["#9E3B24","#A88655","#17140F","#8C857A","#C47A4E","#5E4A2E","#D3B284","#6B2716","#B5AA98","#3D382F","#E0A47C","#7A5F38"];
const GRUPOS={renda:"Entradas",fixos:"Gastos fixos",var:"Estilo de vida",res:"Reserva e investimentos"};
const MESES=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const MES3=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const SEM3=["dom","seg","ter","qua","qui","sex","sáb"];
const CATS0=[["Salário ou pró-labore","entrada","renda"],["Renda extra","entrada","renda"],["Aluguéis recebidos","entrada","renda"],["Rendimentos","entrada","renda"],["Outras entradas","entrada","renda"],
 ["Moradia","saida","fixos"],["Condomínio e IPTU","saida","fixos"],["Água","saida","fixos"],["Luz","saida","fixos"],["Gás","saida","fixos"],["Internet e telefone","saida","fixos"],["Mercado","saida","fixos"],["Educação","saida","fixos"],["Saúde","saida","fixos"],["Parcelas e empréstimos","saida","fixos"],["Outros fixos","saida","fixos"],
 ["Lazer","saida","var"],["Transporte","saida","var"],["Hobbies","saida","var"],["Viagens","saida","var"],["Compras","saida","var"],["Delivery e restaurantes","saida","var"],["Assinaturas","saida","var"],["Presentes","saida","var"],["Ajuda a familiares","saida","var"],["Outros gastos","saida","var"],
 ["Reserva e investimentos","saida","res"]];

/* ---------- utilidades ---------- */
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const pad=n=>String(n).padStart(2,"0");
const iso=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const pd=s=>{const a=s.split("-").map(Number);return new Date(a[0],a[1]-1,a[2])};
const hoje=()=>iso(new Date());
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return iso(d)};
const diff=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const brD=s=>{const a=s.split("-");return a[2]+"/"+a[1]+"/"+a[0]};
const brD2=s=>{const a=s.split("-");return a[2]+"/"+a[1]};
const num=c=>(Math.abs(c)/100).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=c=>(c<0?"-":"")+"R$ "+num(c);
const fmtIn=c=>c?(c/100).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}):"";
const compact=c=>{const v=Math.abs(c)/100,s=c<0?"-":"";return v>=1e6?s+(v/1e6).toLocaleString("pt-BR",{maximumFractionDigits:1})+" mi":v>=1e3?s+(v/1e3).toLocaleString("pt-BR",{maximumFractionDigits:1})+" mil":s+Math.round(v).toLocaleString("pt-BR")};
const pct=(a,b)=>b?(a/b*100).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%":"0%";
function parseVal(s){s=String(s||"").trim().replace(/[^\d,.]/g,"");if(!s)return 0;
 if(s.indexOf(",")>=0)s=s.replace(/\./g,"").replace(",",".");
 else{const p=s.split(".");if(p.length>2||(p.length===2&&p[1].length===3))s=p.join("")}
 const n=Math.round(parseFloat(s)*100);return isFinite(n)&&n>0?n:0}
const validData=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&iso(pd(s))===s;

/* ---------- armazenamento ---------- */
let D=null,KEY=null,META=null,view="inicio",_db=null;
function idb(){if(_db)return Promise.resolve(_db);return new Promise((res,rej)=>{const q=indexedDB.open(DBN,1);q.onupgradeneeded=()=>q.result.createObjectStore(ST);q.onsuccess=()=>{_db=q.result;res(_db)};q.onerror=()=>rej(q.error)})}
async function iget(k){const db=await idb();return new Promise((res,rej)=>{const t=db.transaction(ST).objectStore(ST).get(k);t.onsuccess=()=>res(t.result);t.onerror=()=>rej(t.error)})}
async function iputs(obj){const db=await idb();return new Promise((res,rej)=>{const tx=db.transaction(ST,"readwrite");const os=tx.objectStore(ST);for(const k in obj)os.put(obj[k],k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error)})}
async function derive(pin,salt,iter){const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt:salt,iterations:iter,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function cifrar(obj,key){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv:iv},key,new TextEncoder().encode(JSON.stringify(obj)));return{iv:iv,ct:new Uint8Array(ct)}}
async function decifrar(rec,key){const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:rec.iv},key,rec.ct);return JSON.parse(new TextDecoder().decode(pt))}
let _fila=Promise.resolve();
function save(){_fila=_fila.then(async()=>{const data=META.enc?await cifrar(D,KEY):D;await iputs({data:data});driveSujo()}).catch(e=>{console.warn(e);toast("Não foi possível salvar neste aparelho.")});return _fila}
function novo(){return{v:1,cats:CATS0.map((c,i)=>({id:"c"+(i+1),nome:c[0],tipo:c[1],grupo:c[2]})),tx:[],rec:[],cartoes:[],compras:[],pagas:[],invest:[],prefs:{pag:"Cartão",lastBackup:null,criado:hoje(),boasVindas:true}}}
async function pedirPersistencia(){try{if(navigator.storage&&navigator.storage.persist){const ja=await navigator.storage.persisted();window._persist=ja||await navigator.storage.persist()}}catch(e){window._persist=false}}

/* ---------- interface básica ---------- */
function toast(m){const t=$("#toast");t.textContent=m;t.classList.remove("hide");clearTimeout(window._tt);window._tt=setTimeout(()=>t.classList.add("hide"),2600)}
function ask(o){return new Promise(res=>{const m=$("#modal");
 m.innerHTML='<div class="in" role="dialog" aria-modal="true">'+(o.title?'<h2>'+o.title+'</h2>':'')+(o.html||'')+'<p class="err" id="m-err"></p><div class="acts">'+o.buttons.map((b,i)=>'<button type="button" class="btn '+(b.cls||'')+'" data-i="'+i+'">'+b.label+'</button>').join("")+'</div></div>';
 m.classList.remove("hide");const f=$("input,select",m);if(f)setTimeout(()=>f.focus(),50);
 $$(".acts button",m).forEach(bt=>bt.onclick=async()=>{const b=o.buttons[+bt.dataset.i];if(b.check){const er=await b.check(m);if(er){$("#m-err",m).textContent=er;return}}m.classList.add("hide");m.innerHTML="";res(b.v)})})}
function sheet(html){const s=$("#sheet");s.innerHTML='<div class="in" role="dialog" aria-modal="true">'+html+'</div>';s.classList.remove("hide");ajustaVV();s.onclick=e=>{if(e.target===s)fecharSheet()}}
/* Enter (ou "Ir" no teclado do celular) salva quando os campos obrigatórios estão preenchidos; se não, só fecha o teclado. */
function enterSalva(ids,okId,pronto){ids.forEach(id=>{const e=document.getElementById(id);if(!e)return;e.setAttribute("enterkeyhint","go");e.addEventListener("keydown",ev=>{if(ev.key!=="Enter"||ev.isComposing)return;ev.preventDefault();if(pronto()){const b=document.getElementById(okId);if(b)b.click()}else e.blur()})})}
/* Com o teclado aberto, a folha acompanha a área visível (visualViewport) para o botão Salvar ficar acima do teclado. */
function ajustaVV(){const vv=window.visualViewport,s=$("#sheet");if(!vv||!s)return;if(s.classList.contains("hide")){s.style.top="";s.style.height="";return}s.style.top=vv.offsetTop+"px";s.style.height=vv.height+"px";s.style.bottom="auto"}
if(window.visualViewport){visualViewport.addEventListener("resize",ajustaVV);visualViewport.addEventListener("scroll",ajustaVV)}
function fecharSheet(){const s=$("#sheet");s.classList.add("hide");s.innerHTML=""}
const catById=id=>D.cats.find(c=>c.id===id);
const catNome=id=>{const c=catById(id);return c?c.nome:"Sem categoria"};
function corCat(id){const i=D.cats.filter(c=>c.tipo==="saida").findIndex(c=>c.id===id);return CORES[(i<0?0:i)%CORES.length]}
function download(nome,conteudo,tipo){const b=new Blob([conteudo],{type:tipo});const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}

/* ---------- início e bloqueio ---------- */
async function boot(){
 if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js",{scope:"./"}).catch(e=>console.warn("sw",e))}
 window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();window._bip=e;if(view==="ajustes"&&D)render();if(_guiaAberto&&!emIframe&&D)abrirGuiaInstalar(false)});
 try{META=await iget("meta")}catch(e){$("#lock").classList.remove("hide");$("#lock").innerHTML='<div class="lock"><h1>Armazenamento indisponível</h1><p>Este navegador não permite salvar dados aqui. Fora da navegação anônima, tente de novo.</p></div>';return}
 if(!META){META={v:1,enc:false};D=novo();await iputs({meta:META,data:D})}
 if(META.enc){telaPin();return}
 D=await iget("data")||novo();iniciar()}
function telaPin(){const l=$("#lock");l.classList.remove("hide");$("#app").classList.add("hide");
 l.innerHTML='<form class="lock" id="pinf" autocomplete="off"><img src="icons/logo.png" alt="My Mentor"><p class="lab">Carteira</p><h1>Digite seu PIN</h1><input type="password" id="pin-in" inputmode="numeric" pattern="[0-9]*" maxlength="8" aria-label="PIN" autocomplete="off"><p class="err" id="pin-err"></p><button class="btn" type="submit" id="pin-ok">Entrar</button><p class="small" style="margin-top:18px">Os dados estão criptografados com o seu PIN. Sem o PIN, só é possível recuperar a partir de um backup.</p></form>';
 const i=$("#pin-in");setTimeout(()=>i.focus(),50);
 $("#pinf").onsubmit=async e=>{e.preventDefault();const pin=i.value.trim();if(!/^\d{4,8}$/.test(pin)){$("#pin-err").textContent="O PIN tem de 4 a 8 números.";return}
  $("#pin-ok").disabled=true;$("#pin-ok").textContent="Abrindo...";
  try{const k=await derive(pin,META.salt,META.iter);const d=await decifrar(await iget("data"),k);KEY=k;D=d;l.classList.add("hide");l.innerHTML="";iniciar()}
  catch(err){$("#pin-err").textContent="PIN incorreto.";i.value="";i.focus()}
  $("#pin-ok")&&($("#pin-ok").disabled=false,$("#pin-ok").textContent="Entrar")}}
function iniciar(){$("#app").classList.remove("hide");
 if(!D.prefs)D.prefs={pag:"Cartão"};if(!D.rec)D.rec=[];novosCampos(D);
 if(gerarRecorrentes())save();
 pedirPersistencia();
 $$("#tabs button").forEach(b=>b.onclick=()=>go(b.dataset.v));
 $("#fab").onclick=()=>view==="cartao"?formCompra(null):view==="invest"?formInv(null):form(null,"saida");
 document.addEventListener("visibilitychange",()=>{if(!META.enc)return;if(document.hidden)window._hid=Date.now();else if(window._hid&&Date.now()-window._hid>120000)location.reload()});
 go("inicio");driveIniciar();abrirInstalarDaURL()}
function go(v){view=v;$$("#tabs button").forEach(b=>b.classList.toggle("on",b.dataset.v===v));const f=$("#fab");if(f)f.setAttribute("aria-label",v==="cartao"?"Nova compra no cartão":v==="invest"?"Nova aplicação":"Novo lançamento");render();window.scrollTo(0,0)}
function render(){const m=$("#main");({inicio:vInicio,lista:vLista,cartao:vCartao,invest:vInvest,resumo:vResumo,ajustes:vAjustes})[view](m);bindMascote();if(view==="ajustes")bindAjustesMascote()}
const NOVOS=["cartoes","compras","pagas","invest"];
function novosCampos(d){NOVOS.forEach(k=>{if(!Array.isArray(d[k]))d[k]=[]});return d}

/* ---------- repetições ---------- */
function proxData(s,freq,dia){if(freq==="semanal")return addD(s,7);const d=pd(s);let y=d.getFullYear(),m=d.getMonth()+1;if(m>11){m=0;y++}const ult=new Date(y,m+1,0).getDate();return iso(new Date(y,m,Math.min(dia,ult)))}
function gerarRecorrentes(){let n=0;const h=hoje();for(const r of D.rec){let g=0;while(r.prox<=h&&g<400&&(!r.total||(r.n||0)<r.total)){const x={id:uid(),tipo:r.tipo,valor:r.valor,cat:r.cat,data:r.prox,desc:r.desc,pag:r.pag,rec:r.id};if(r.total){r.n=(r.n||0)+1;x.par=[r.n,r.total]}D.tx.push(x);r.prox=proxData(r.prox,r.freq,r.dia);n++;g++}}
 const antes=D.rec.length;D.rec=D.rec.filter(r=>!(r.total&&(r.n||0)>=r.total));if(D.rec.length!==antes)n++;return n}

/* ---------- tela Início ---------- */
function txRow(x){const s=x.tipo==="saida";return '<button type="button" class="tx" data-id="'+x.id+'"><span class="ic '+(s?"s":"e")+'"></span><span class="m"><b>'+esc(x.desc||catNome(x.cat))+'</b><span>'+esc(catNome(x.cat))+' · '+esc(x.pag)+' · '+brD(x.data)+(x.par?' · parcela '+x.par[0]+'/'+x.par[1]:(x.rec?' · repete':''))+'</span></span><span class="v '+(s?"s":"")+'">'+(s?"- ":"+ ")+money(x.valor)+(gastoCartao(x)?'<br><span class="small" style="font-weight:400">no cartão, fora do saldo</span>':'')+'</span></button>'}
function txItem(x){return swWrap("tx",x.id,txRow(x))}
function bindTx(m){$$(".tx",m).forEach(b=>b.onclick=()=>{const x=D.tx.find(t=>t.id===b.dataset.id);if(x)form(x)})}
const ordTx=(a,b)=>b.data<a.data?-1:b.data>a.data?1:(b.id<a.id?-1:1);
/* Ordem de exibição "lançado por último primeiro": usa o instante de criação gravado no id (uid = Date.now em base36 + aleatório, com prefixo de letra opcional).
   Itens sem esse instante (ids importados de fora) ficam depois, na ordem anterior. Só muda a exibição; os dados guardados não mudam. */
const criadoEm=(id,pre)=>{let s=String(id||"");if(pre&&s[0]===pre)s=s.slice(1);if(!/^[0-9a-z]{8}/.test(s))return 0;const t=parseInt(s.slice(0,8),36);return t>=1.5e12&&t<=2.82e12?t:0};
const ordNovo=(ia,ib)=>ia<ib?1:ia>ib?-1:0;
function porLancamento(L,getId,desempate){return L.map((x,i)=>({x:x,i:i,t:(g=>typeof g==="number"?g:criadoEm(g,""))(getId(x))})).sort((a,b)=>(a.t&&b.t)?(b.t-a.t||ordNovo(a.i,b.i)):a.t?-1:b.t?1:(desempate?desempate(a.x,b.x):0)||ordNovo(a.i,b.i)).map(o=>o.x)}
function vInicio(m){const p=periodo({tipo:"mes",ref:hoje()}),r=calc(p.ini,p.fim);const ult=D.tx.slice().sort(ordTx).slice(0,8);
 const diasB=D.prefs.lastBackup?diff(D.prefs.lastBackup,hoje()):null;
 const escolha=D.prefs.mascote===undefined||D.prefs.mascote===null;let h=escolha?mascoteHtml():'';
 if(D.prefs.boasVindas)h+='<div class="card alerta" id="boas"><p class="lab">Antes de começar</p><h3>Seus dados ficam só neste aparelho</h3><p>Nada é enviado pela internet. Se você limpar os dados do navegador, desinstalar o app ou trocar de celular, os lançamentos se perdem. Faça backups em Ajustes e guarde o arquivo em local seguro.</p><button type="button" class="btn sm" id="boas-ok">Entendi</button></div>';
 if(!escolha)h+=mascoteHtml();
 h+='<div class="card dark"><p class="lab">Saldo de '+MESES[pd(p.ini).getMonth()]+'</p><div class="big '+(r.saldo<0?"neg":"")+'" id="saldo-mes" data-c="'+r.saldo+'" style="'+(r.saldo<0?"color:#E0A47C":"")+'">'+money(r.saldo)+'</div><div class="two" style="margin-top:10px"><div><span class="small">Entradas</span><br><b>'+money(r.ent)+'</b></div><div><span class="small">Saídas</span><br><b>'+money(r.sai)+'</b></div></div>'+(r.cartao?'<p class="small" id="i-cartao" data-c="'+r.cartao+'" style="margin:10px 0 0">Gastos no cartão no mês: '+money(r.cartao)+' (fora do saldo, na aba Cartão)</p>':'')+(r.inv||r.resg?'<p class="small" id="i-inv" style="margin:10px 0 0">Investido no mês: '+money(r.inv)+(r.resg?' · resgatado: '+money(r.resg):'')+'</p>':'')+'</div>';
 h+='<div class="two" style="margin-bottom:14px"><button type="button" class="btn ox" id="l-sai">Lançar saída</button><button type="button" class="btn" id="l-ent">Lançar entrada</button></div>';
 h+=htmlAvisoDrive();h+=htmlAvisoInstalar();
 if(D.tx.length&&(diasB===null||diasB>=14))h+='<div class="card"><p class="lab">Lembrete</p><p>'+(diasB===null?"Você ainda não fez nenhum backup.":"Seu último backup foi há "+diasB+" dias.")+' Um arquivo de backup é a única forma de recuperar os dados se algo acontecer com o aparelho.</p><button type="button" class="btn sm" id="ir-bk">Fazer backup agora</button></div>';
 h+='<h3 style="margin-top:6px">Últimos lançamentos</h3>'+(ult.length?ult.map(txItem).join(""):'<p class="list-empty">Nenhum lançamento ainda. Toque em + para começar.</p>');
 if(ult.length)h=h.replace('<h3 style="margin-top:6px">Últimos lançamentos</h3>','<h3 style="margin-top:6px">Últimos lançamentos</h3>'+htmlDicaArr());
 if(D.tx.length>8)h+='<button type="button" class="btn ghost" style="margin-top:12px" id="ver-todos">Ver todos</button>';
 if(!emApp()&&!emIframe)h+='<div class="card" style="margin-top:18px"><p class="lab">Dica</p><p class="small">Salve a Carteira na tela inicial para abrir como aplicativo. O passo a passo está em Ajustes.</p></div>';
 m.innerHTML=h;bindTx(m);bindDrive(m);bindInstalar(m);
 $("#l-sai").onclick=()=>form(null,"saida");$("#l-ent").onclick=()=>form(null,"entrada");
 const bo=$("#boas-ok");if(bo)bo.onclick=()=>{D.prefs.boasVindas=false;save();render()};
 const ib=$("#ir-bk");if(ib)ib.onclick=()=>go("ajustes");const vt=$("#ver-todos");if(vt)vt.onclick=()=>go("lista")}
const emApp=()=>window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;

/* ---------- formulário de lançamento ---------- */
function form(tx,tipoIni){const ed=!!tx;const t=tx?Object.assign({},tx):{id:null,tipo:tipoIni||"saida",valor:0,cat:null,data:hoje(),desc:"",pag:PAGS.indexOf(D.prefs.pag)>=0&&D.prefs.pag!=="Cartão"?D.prefs.pag:"Pix"};let rep="nao",parc="";
 const ler=()=>{const v=$("#f-valor");if(!v)return;t.valor=parseVal(v.value);t.data=$("#f-data").value||t.data;t.desc=$("#f-desc").value.trim()};
 const draw=()=>{const cats=D.cats.filter(c=>c.tipo===t.tipo);if(!cats.some(c=>c.id===t.cat))t.cat=null;
  sheet('<h2>'+(ed?"Editar lançamento":"Novo lançamento")+'</h2>'+
  '<div class="seg" id="f-tipo"><button type="button" data-t="saida" class="'+(t.tipo==="saida"?"on":"")+'">Saída</button><button type="button" data-t="entrada" class="'+(t.tipo==="entrada"?"on":"")+'">Entrada</button></div>'+
  '<label class="f" for="f-valor">Valor</label><div class="valor"><span>R$</span><input id="f-valor" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" value="'+fmtIn(t.valor)+'"></div>'+
  '<label class="f">Categoria</label><div class="chips" id="f-cat">'+cats.map(c=>'<button type="button" data-c="'+c.id+'" class="'+(t.cat===c.id?"on":"")+'">'+esc(c.nome)+'</button>').join("")+'<button type="button" class="add" id="f-novacat">+ Nova categoria</button></div>'+
  '<label class="f" for="f-data">Data</label><input type="date" id="f-data" value="'+t.data+'">'+
  '<label class="f">Forma de pagamento</label><div class="chips" id="f-pag">'+PAGS.map(p=>'<button type="button" data-p="'+p+'" class="'+(t.pag===p?"on":"")+'">'+p+'</button>').join("")+'</div><p class="small aviso-cartao'+(t.tipo==="saida"&&t.pag==="Cartão"?"":" hide")+'" id="f-pag-av">Saída no cartão de crédito: não entra no saldo do mês. Vai para a fatura na aba Cartão'+(D.cartoes.length>1?', no cartão “'+esc(cartaoPadrao().nome)+'”':'')+'.'+(D.compras.length?' Se você já registrou esta compra na aba Cartão, não lance de novo aqui.':'')+'</p>'+
  '<label class="f" for="f-desc">Descrição (opcional)</label><input type="text" id="f-desc" maxlength="80" value="'+esc(t.desc)+'">'+
  (ed?(t.rec?'<p class="small">Este lançamento veio de uma repetição. Para parar as próximas, use Ajustes > Repetições.</p>':t.fat?'<p class="small">Este lançamento veio do pagamento de uma fatura do cartão.</p>':''):'<label class="f">Repetir</label><div class="seg" id="f-rep"><button type="button" data-r="nao" class="'+(rep==="nao"?"on":"")+'">Não</button><button type="button" data-r="semanal" class="'+(rep==="semanal"?"on":"")+'">Toda semana</button><button type="button" data-r="mensal" class="'+(rep==="mensal"?"on":"")+'">Todo mês</button></div><div id="f-parc-w" class="'+(rep==="mensal"?"":"hide")+'"><label class="f" for="f-parc">Número de parcelas (opcional)</label><input type="text" id="f-parc" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="Ex.: 10. Deixe vazio para repetir sempre" value="'+esc(parc)+'"></div>')+
  '<div class="stick"><p class="err" id="f-err"></p><button type="button" class="btn" id="f-ok">Salvar</button></div><div class="acts">'+(ed?'<button type="button" class="btn ghost danger" id="f-del">Excluir lançamento</button>':'')+'<button type="button" class="btn ghost" id="f-x">Cancelar</button></div>');
  if(!ed&&!t.valor)setTimeout(()=>{const v=$("#f-valor");v&&v.focus()},60);
  enterSalva(["f-valor","f-desc","f-parc"],"f-ok",()=>parseVal($("#f-valor").value)>0&&!!t.cat);
  $$("#f-tipo button").forEach(b=>b.onclick=()=>{ler();t.tipo=b.dataset.t;draw()});
  $$("#f-cat button[data-c]").forEach(b=>b.onclick=()=>{t.cat=b.dataset.c;$$("#f-cat button").forEach(x=>x.classList.toggle("on",x===b))});
  $$("#f-pag button").forEach(b=>b.onclick=()=>{t.pag=b.dataset.p;$$("#f-pag button").forEach(x=>x.classList.toggle("on",x===b));const av=$("#f-pag-av");if(av)av.classList.toggle("hide",!(t.tipo==="saida"&&t.pag==="Cartão"))});
  $$("#f-rep button").forEach(b=>b.onclick=()=>{rep=b.dataset.r;$$("#f-rep button").forEach(x=>x.classList.toggle("on",x===b));$("#f-parc-w").classList.toggle("hide",rep!=="mensal")});
  const fp0=$("#f-parc");if(fp0)fp0.oninput=e=>{const c=e.target.value.replace(/\D/g,"");if(c!==e.target.value)e.target.value=c;parc=c};
  $("#f-valor").addEventListener("input",e=>{const c=e.target.value.replace(/[^\d,.]/g,"");if(c!==e.target.value)e.target.value=c});
  $("#f-novacat").onclick=async()=>{ler();const c=await editarCat(null,t.tipo);if(c)t.cat=c.id;draw()};
  $("#f-x").onclick=fecharSheet;
  const del=$("#f-del");if(del)del.onclick=async()=>{const ok=await ask({title:"Excluir lançamento?",html:'<p>'+esc(t.desc||catNome(t.cat))+', '+money(t.valor)+' em '+brD(t.data)+'.</p>',buttons:[{v:true,label:"Excluir",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;D.tx=D.tx.filter(x=>x.id!==t.id);await save();fecharSheet();toast("Lançamento excluído.");render()};
  $("#f-ok").onclick=async()=>{ler();const npar=(!ed&&rep==="mensal"&&parc)?parseInt(parc,10):0;const er=!t.valor?"Informe um valor maior que zero.":!t.cat?"Escolha uma categoria.":!validData(t.data)?"Escolha uma data válida.":(!ed&&rep==="mensal"&&parc&&!(npar>=2&&npar<=120))?"Parcelas: use um número de 2 a 120 ou deixe vazio.":"";if(er){$("#f-err").textContent=er;return}
   const rec={id:t.id||uid(),tipo:t.tipo,valor:t.valor,cat:t.cat,data:t.data,desc:t.desc,pag:t.pag};if(t.rec)rec.rec=t.rec;if(t.par)rec.par=t.par;if(t.fat)rec.fat=t.fat;
   if(ed){const i=D.tx.findIndex(x=>x.id===t.id);D.tx[i]=rec}else{D.tx.push(rec);
    if(rep!=="nao"){const r={id:uid(),tipo:rec.tipo,valor:rec.valor,cat:rec.cat,desc:rec.desc,pag:rec.pag,freq:rep,dia:pd(rec.data).getDate(),inicio:rec.data};r.prox=proxData(rec.data,rep,r.dia);rec.rec=r.id;if(npar){r.total=npar;r.n=1;rec.par=[1,npar]}D.rec.push(r);gerarRecorrentes()}}
   D.prefs.pag=t.pag;if(!ed){const cg=catById(rec.cat);if(cg&&cg.grupo==="res"&&rec.tipo==="saida")mcGuardou(rec.valor)}await save();fecharSheet();toast(ed?"Lançamento atualizado.":"Lançamento salvo.");render()}};
 draw()}

/* ---------- categorias ---------- */
async function editarCat(cat,tipo){const novo=!cat;const tp=cat?cat.tipo:(tipo||"saida");
 const html='<label class="f" for="c-nome">Nome</label><input type="text" id="c-nome" maxlength="40" value="'+esc(cat?cat.nome:"")+'">'+
  (novo&&!tipo?'<label class="f" for="c-tipo">Tipo</label><select id="c-tipo"><option value="saida">Saída</option><option value="entrada">Entrada</option></select>':'')+
  '<label class="f" for="c-grupo">Grupo (usado nos resumos)</label><select id="c-grupo">'+Object.keys(GRUPOS).map(g=>'<option value="'+g+'"'+((cat?cat.grupo:(tp==="entrada"?"renda":"var"))===g?" selected":"")+'>'+GRUPOS[g]+'</option>').join("")+'</select>';
 let out=null;
 const v=await ask({title:novo?"Nova categoria":"Editar categoria",html:html,buttons:[{v:"ok",label:"Salvar",check:m=>{const n=$("#c-nome",m).value.trim();const t=$("#c-tipo",m)?$("#c-tipo",m).value:tp;const g=$("#c-grupo",m).value;if(n.length<2)return "Escreva um nome.";if(t==="entrada"&&g!=="renda")return "Categorias de entrada usam o grupo Entradas.";if(t==="saida"&&g==="renda")return "Escolha um grupo de saída.";if(D.cats.some(c=>c.tipo===t&&c.nome.toLowerCase()===n.toLowerCase()&&(!cat||c.id!==cat.id)))return "Já existe uma categoria com esse nome.";out={nome:n,tipo:t,grupo:g};return ""}},{v:null,label:"Cancelar",cls:"ghost"}]});
 if(v!=="ok"||!out)return null;
 if(novo){const c={id:"u"+uid(),nome:out.nome,tipo:out.tipo,grupo:out.grupo};D.cats.push(c);await save();toast("Categoria criada.");return c}
 cat.nome=out.nome;cat.grupo=out.grupo;await save();toast("Categoria atualizada.");return cat}
async function excluirCat(cat){const uso=D.tx.filter(x=>x.cat===cat.id).length+D.rec.filter(r=>r.cat===cat.id).length+D.compras.filter(c=>c.cat===cat.id).length;const outras=D.cats.filter(c=>c.tipo===cat.tipo&&c.id!==cat.id);
 if(!outras.length){toast("Mantenha pelo menos uma categoria deste tipo.");return}
 const html=uso?'<p>'+uso+' lançamento(s) usam “'+esc(cat.nome)+'”. Para onde eles vão?</p><select id="c-dest">'+outras.map(c=>'<option value="'+c.id+'">'+esc(c.nome)+'</option>').join("")+'</select>':'<p>A categoria “'+esc(cat.nome)+'” não tem lançamentos.</p>';
 let dest=null;const v=await ask({title:"Excluir categoria?",html:html,buttons:[{v:true,label:"Excluir",cls:"ox",check:m=>{const s=$("#c-dest",m);dest=s?s.value:null;return ""}},{v:false,label:"Cancelar",cls:"ghost"}]});
 if(!v)return;if(dest){D.tx.forEach(x=>{if(x.cat===cat.id)x.cat=dest});D.rec.forEach(r=>{if(r.cat===cat.id)r.cat=dest});D.compras.forEach(c=>{if(c.cat===cat.id)c.cat=dest})}
 D.cats=D.cats.filter(c=>c.id!==cat.id);await save();toast("Categoria excluída.");render()}

/* ---------- lista ---------- */
const LF={q:"",tipo:"",cat:"",pag:"",ini:"",fim:"",lim:150};
function filtrar(){const q=LF.q.trim().toLowerCase();return D.tx.filter(x=>(!LF.tipo||x.tipo===LF.tipo)&&(!LF.cat||x.cat===LF.cat)&&(!LF.pag||x.pag===LF.pag)&&(!LF.ini||x.data>=LF.ini)&&(!LF.fim||x.data<=LF.fim)&&(!q||(x.desc+" "+catNome(x.cat)+" "+x.pag+" "+num(x.valor)).toLowerCase().indexOf(q)>=0)).sort(ordTx)}
function vLista(m){
 m.innerHTML=stripHtml()+'<h2>Lançamentos</h2><input type="search" id="l-q" placeholder="Buscar por descrição, categoria ou valor" value="'+esc(LF.q)+'" aria-label="Buscar">'+
 '<div class="filt"><select id="l-tipo" aria-label="Tipo"><option value="">Entradas e saídas</option><option value="entrada">Só entradas</option><option value="saida">Só saídas</option></select>'+
 '<select id="l-cat" aria-label="Categoria"><option value="">Todas as categorias</option>'+D.cats.map(c=>'<option value="'+c.id+'">'+esc(c.nome)+'</option>').join("")+'</select>'+
 '<select id="l-pag" aria-label="Forma de pagamento"><option value="">Todas as formas</option>'+PAGS.map(p=>'<option>'+p+'</option>').join("")+'</select><span></span>'+
 '<div><label class="f" for="l-ini">De</label><input type="date" id="l-ini" value="'+LF.ini+'"></div><div><label class="f" for="l-fim">Até</label><input type="date" id="l-fim" value="'+LF.fim+'"></div></div>'+
 '<button type="button" class="btn ghost sm" id="l-limpa">Limpar filtros</button><div id="l-res"></div>';
 $("#l-tipo").value=LF.tipo;$("#l-cat").value=LF.cat;$("#l-pag").value=LF.pag;
 const lista=()=>{const f=filtrar();let e=0,s=0;f.forEach(x=>x.tipo==="entrada"?e+=x.valor:gastoCartao(x)?0:s+=x.valor);const scL=f.filter(gastoCartao).reduce((t,x)=>t+x.valor,0);
  let h='<p class="small" style="margin-top:12px" id="l-tot">'+f.length+' lançamento(s) · entradas '+money(e)+' · saídas '+money(s)+(scL?' · no cartão (fora das saídas) '+money(scL):'')+'</p>';let dia="";
  if(f.length)h+=htmlDicaArr();
  f.slice(0,LF.lim).forEach(x=>{if(x.data!==dia){dia=x.data;const d=pd(dia);h+='<div class="dia"><span>'+SEM3[d.getDay()]+' '+brD(dia)+'</span></div>'}h+=txItem(x)});
  if(!f.length)h+='<p class="list-empty">Nada encontrado.</p>';if(f.length>LF.lim)h+='<button type="button" class="btn ghost" id="l-mais" style="margin-top:12px">Mostrar mais</button>';
  const r=$("#l-res");r.innerHTML=h;bindTx(r);const mm=$("#l-mais");if(mm)mm.onclick=()=>{LF.lim+=150;lista()}};
 $("#l-q").oninput=e=>{LF.q=e.target.value;lista()};
 [["l-tipo","tipo"],["l-cat","cat"],["l-pag","pag"],["l-ini","ini"],["l-fim","fim"]].forEach(([id,k])=>$("#"+id).onchange=e=>{LF[k]=e.target.value;lista()});
 $("#l-limpa").onclick=()=>{Object.assign(LF,{q:"",tipo:"",cat:"",pag:"",ini:"",fim:""});vLista(m)};
 lista()}

/* ---------- períodos e cálculos ---------- */
let RP={tipo:"mes",ref:null,ini:"",fim:""};
function periodo(p){const ref=p.ref||hoje();let ini,fim,rot;
 if(p.tipo==="semana"){const d=pd(ref);ini=addD(ref,-((d.getDay()+6)%7));fim=addD(ini,6);rot="Semana de "+brD2(ini)+" a "+brD(fim)}
 else if(p.tipo==="mes"){const d=pd(ref);ini=iso(new Date(d.getFullYear(),d.getMonth(),1));fim=iso(new Date(d.getFullYear(),d.getMonth()+1,0));rot=MESES[d.getMonth()].replace(/^./,c=>c.toUpperCase())+" de "+d.getFullYear()}
 else if(p.tipo==="ano"){const y=pd(ref).getFullYear();ini=y+"-01-01";fim=y+"-12-31";rot="Ano de "+y}
 else{ini=p.ini||addD(hoje(),-29);fim=p.fim||hoje();if(fim<ini){const x=ini;ini=fim;fim=x}rot=brD(ini)+" a "+brD(fim)}
 return{tipo:p.tipo,ini:ini,fim:fim,rot:rot,ref:ref}}
function anterior(p){if(p.tipo==="semana")return periodo({tipo:"semana",ref:addD(p.ini,-7)});
 if(p.tipo==="mes")return periodo({tipo:"mes",ref:addD(p.ini,-1)});
 if(p.tipo==="ano")return periodo({tipo:"ano",ref:addD(p.ini,-1)});
 const n=diff(p.ini,p.fim)+1;return periodo({tipo:"intervalo",ini:addD(p.ini,-n),fim:addD(p.ini,-1)})}
function mover(dir){const p=periodo(RP);if(RP.tipo==="semana")RP.ref=addD(p.ini,7*dir);else if(RP.tipo==="mes"){const d=pd(p.ini);RP.ref=iso(new Date(d.getFullYear(),d.getMonth()+dir,1))}else if(RP.tipo==="ano")RP.ref=(pd(p.ini).getFullYear()+dir)+"-01-01";else{const n=diff(p.ini,p.fim)+1;RP.ini=addD(p.ini,n*dir);RP.fim=addD(p.fim,n*dir)}}
function calc(ini,fim){const tx=D.tx.filter(x=>x.data>=ini&&x.data<=fim);let ent=0,sai=0,nS=0,cartao=0,nC=0;const porCat={},porPag={},porGrupo={},cartaoCat={};
 for(const x of tx){if(gastoCartao(x)){cartao+=x.valor;nC++;cartaoCat[x.cat]=(cartaoCat[x.cat]||0)+x.valor}else if(x.tipo==="entrada")ent+=x.valor;else{sai+=x.valor;nS++;porCat[x.cat]=(porCat[x.cat]||0)+x.valor;const g=(catById(x.cat)||{}).grupo||"var";porGrupo[g]=(porGrupo[g]||0)+x.valor}
  const k=x.pag||"Outros";const q=porPag[k]||(porPag[k]={ent:0,sai:0,n:0});q[x.tipo==="entrada"?"ent":"sai"]+=x.valor;q.n++}
 const fl=fluxosInv(ini,fim);return{tx:tx,ent:ent,sai:sai,cartao:cartao,nC:nC,cartaoCat:cartaoCat,inv:fl.inv,resg:fl.res,saldo:ent-sai-fl.inv+fl.res,nS:nS,nE:tx.length-nS,ticket:nS?Math.round(sai/nS):0,porCat:porCat,porPag:porPag,porGrupo:porGrupo}}
function baldes(p){const n=diff(p.ini,p.fim)+1;const out=[];
 if(p.tipo==="ano"||(p.tipo==="intervalo"&&n>120)){let d=pd(p.ini);d=new Date(d.getFullYear(),d.getMonth(),1);while(iso(d)<=p.fim){const a=iso(d),b=iso(new Date(d.getFullYear(),d.getMonth()+1,0));out.push({lab:MES3[d.getMonth()]+(p.tipo==="ano"?"":"/"+String(d.getFullYear()).slice(2)),ini:a<p.ini?p.ini:a,fim:b>p.fim?p.fim:b});d=new Date(d.getFullYear(),d.getMonth()+1,1)}}
 else if(p.tipo==="intervalo"&&n>31){for(let a=p.ini;a<=p.fim;a=addD(a,7)){const b=addD(a,6);out.push({lab:brD2(a),ini:a,fim:b>p.fim?p.fim:b})}}
 else{for(let a=p.ini;a<=p.fim;a=addD(a,1))out.push({lab:p.tipo==="semana"?SEM3[pd(a).getDay()]:String(pd(a).getDate()),ini:a,fim:a})}
 out.forEach(b=>{let e=0,s=0;D.tx.forEach(x=>{if(x.data>=b.ini&&x.data<=b.fim&&!gastoCartao(x)){x.tipo==="entrada"?e+=x.valor:s+=x.valor}});const fl=fluxosInv(b.ini,b.fim);b.ent=e;b.sai=s;b.inv=fl.inv;b.resg=fl.res});return out}
const saldoAntes=d=>{const fl=fluxosInv("0000-01-01",addD(d,-1));return D.tx.reduce((t,x)=>x.data<d&&!gastoCartao(x)?t+(x.tipo==="entrada"?x.valor:-x.valor):t,0)-fl.inv+fl.res};

/* ---------- gráficos (SVG próprio) ---------- */
const FF='font-family="Manrope,Arial,sans-serif"';
function eixoY(mn,mx,W,H,P){let s="";for(let i=0;i<=4;i++){const v=mn+(mx-mn)*i/4,y=P.t+(H-P.t-P.b)*(1-i/4);s+='<line x1="'+P.l+'" x2="'+(W-P.r)+'" y1="'+y+'" y2="'+y+'" stroke="#DED4C3" stroke-width="1"/><text x="'+(P.l-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="12" fill="#6A6358" '+FF+'>'+compact(v)+'</text>'}return s}
function chBarras(b){const W=440,H=250,P={l:52,r:6,t:10,b:28};const mx=Math.max(100,...b.map(x=>Math.max(x.ent,x.sai)));const cw=(W-P.l-P.r)/b.length;const bw=Math.max(2,Math.min(20,cw*.36));const sk=Math.ceil(b.length/10);const y=v=>P.t+(H-P.t-P.b)*(1-v/mx);
 let s=eixoY(0,mx,W,H,P);b.forEach((x,i)=>{const cx=P.l+cw*i+cw/2;if(x.ent)s+='<rect x="'+(cx-bw-1)+'" y="'+y(x.ent)+'" width="'+bw+'" height="'+(y(0)-y(x.ent))+'" fill="#17140F"/>';if(x.sai)s+='<rect x="'+(cx+1)+'" y="'+y(x.sai)+'" width="'+bw+'" height="'+(y(0)-y(x.sai))+'" fill="#9E3B24"/>';if(i%sk===0)s+='<text x="'+cx+'" y="'+(H-8)+'" text-anchor="middle" font-size="11" fill="#6A6358" '+FF+'>'+x.lab+'</text>'});
 return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Entradas e saídas no período" data-chart="barras" data-n="'+b.length+'">'+s+'</svg>'}
function chSaldo(b,ini){const W=440,H=250,P={l:52,r:10,t:12,b:28};let acc=ini;const pts=[ini];b.forEach(x=>{acc+=x.ent-x.sai-(x.inv||0)+(x.resg||0);pts.push(acc)});let mn=Math.min(0,...pts),mx=Math.max(0,...pts);if(mx===mn)mx=mn+100;const pad=(mx-mn)*.08;mn-=mn<0?pad:0;mx+=pad;
 const X=i=>P.l+(W-P.l-P.r)*i/(pts.length-1),Y=v=>P.t+(H-P.t-P.b)*(1-(v-mn)/(mx-mn));let s=eixoY(mn,mx,W,H,P);
 s+='<line x1="'+P.l+'" x2="'+(W-P.r)+'" y1="'+Y(0)+'" y2="'+Y(0)+'" stroke="#8C857A" stroke-width="1.2" stroke-dasharray="4 3"/>';
 s+='<polyline fill="none" stroke="#A88655" stroke-width="2.5" stroke-linejoin="round" points="'+pts.map((v,i)=>X(i).toFixed(1)+","+Y(v).toFixed(1)).join(" ")+'"/>';
 const sk=Math.ceil(b.length/10);b.forEach((x,i)=>{if(i%sk===0)s+='<text x="'+X(i+1)+'" y="'+(H-8)+'" text-anchor="middle" font-size="11" fill="#6A6358" '+FF+'>'+x.lab+'</text>'});
 s+='<circle cx="'+X(pts.length-1)+'" cy="'+Y(acc)+'" r="4.5" fill="'+(acc<0?"#9E3B24":"#17140F")+'"/>';
 return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Evolução do saldo" data-chart="saldo" data-fim="'+acc+'">'+s+'</svg>'}
function chRosca(itens,total,rot,aria){const cx=110,cy=110,r=80,sw=36,C=2*Math.PI*r;let off=0,s='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="#E5DCCC" stroke-width="'+sw+'"/>';
 itens.forEach(it=>{const L=total?it.v/total*C:0;if(L>0)s+='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="'+it.cor+'" stroke-width="'+sw+'" stroke-dasharray="'+L.toFixed(2)+' '+(C-L).toFixed(2)+'" stroke-dashoffset="'+(-off).toFixed(2)+'" transform="rotate(-90 '+cx+' '+cy+')"/>';off+=L});
 s+='<text x="'+cx+'" y="'+(cy-6)+'" text-anchor="middle" font-size="11" fill="#6A6358" letter-spacing="1" '+FF+'>'+(rot||"SAÍDAS")+'</text><text x="'+cx+'" y="'+(cy+16)+'" text-anchor="middle" font-size="19" fill="#17140F" font-family="Fraunces,Georgia,serif">'+compact(total)+'</text>';
 return '<svg viewBox="0 0 220 220" role="img" aria-label="'+(aria||"Saídas por categoria")+'" data-chart="rosca" style="max-width:240px;margin:0 auto">'+s+'</svg>'}
function chComp(a,b){const W=440,H=230,P={l:52,r:6,t:10,b:30};const g=[["Entradas",b.ent,a.ent],["Saídas",b.sai,a.sai],["Saldo",b.saldo,a.saldo]];const vals=g.flatMap(x=>[x[1],x[2]]);let mn=Math.min(0,...vals),mx=Math.max(100,...vals);
 const Y=v=>P.t+(H-P.t-P.b)*(1-(v-mn)/(mx-mn));const cw=(W-P.l-P.r)/3,bw=Math.min(54,cw*.3);let s=eixoY(mn,mx,W,H,P);
 g.forEach((x,i)=>{const cx=P.l+cw*i+cw/2;[[x[1],"#B5AA98",-bw-3],[x[2],"#17140F",3]].forEach(([v,c,o])=>{const y0=Y(0),y1=Y(v);s+='<rect x="'+(cx+o)+'" y="'+Math.min(y0,y1)+'" width="'+bw+'" height="'+Math.max(1,Math.abs(y0-y1))+'" fill="'+(v<0&&c==="#17140F"?"#9E3B24":c)+'"/>'});s+='<text x="'+cx+'" y="'+(H-9)+'" text-anchor="middle" font-size="12" fill="#3D382F" font-weight="600" '+FF+'>'+x[0]+'</text>'});
 return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Comparação com o período anterior" data-chart="comp">'+s+'</svg>'}
function variacao(a,b){if(!b)return a?"novo":"sem mudança";const v=(a-b)/Math.abs(b)*100;return (v>0?"+":"")+v.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%"}

/* ---------- análise automática do resumo ---------- */
const pl=(n,s,p)=>n+" "+(n===1?s:p);
const fp=n=>n.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";
const minus=s=>s.replace(/^./,c=>c.toLowerCase());
function refAnt(pa){if(pa.tipo==="semana")return "na "+minus(pa.rot);if(pa.tipo==="intervalo")return "no período anterior ("+pa.rot+")";if(pa.tipo==="ano")return "em "+pd(pa.ini).getFullYear();return "em "+minus(pa.rot)}
function comAnt(pa){if(pa.tipo==="semana")return "a "+minus(pa.rot);if(pa.tipo==="intervalo")return "o período anterior ("+pa.rot+")";if(pa.tipo==="ano")return String(pd(pa.ini).getFullYear());return minus(pa.rot)}
function analise(p){
 const h=hoje(),r=calc(p.ini,p.fim),pa=anterior(p),ra=calc(pa.ini,pa.fim),temAnt=ra.tx.length>0;
 const guard=r.porGrupo.res||0,gastos=r.sai-guard;
 const saidas=r.tx.filter(x=>x.tipo==="saida"&&!gastoCartao(x));
 const cats=Object.keys(r.porCat).map(id=>({id:id,nome:catNome(id),v:r.porCat[id],ant:ra.porCat[id]||0,cor:corCat(id)})).sort((x,y)=>y.v-x.v);
 const ents={};r.tx.forEach(x=>{if(x.tipo==="entrada")ents[x.cat]=(ents[x.cat]||0)+x.valor});
 const entCats=Object.keys(ents).map(id=>({id:id,nome:catNome(id),v:ents[id]})).sort((x,y)=>y.v-x.v);
 const uni={};Object.keys(r.porCat).concat(Object.keys(ra.porCat)).forEach(id=>uni[id]=1);
 const vars=Object.keys(uni).map(id=>{const a=r.porCat[id]||0,b=ra.porCat[id]||0;return{id:id,nome:catNome(id),a:a,b:b,d:a-b}}).sort((x,y)=>Math.abs(y.d)-Math.abs(x.d));
 const andamento=p.ini<=h&&p.fim>h;const ateHoje=p.ini>h?null:(p.fim<h?p.fim:h);const dias=ateHoje?diff(p.ini,ateHoje)+1:0;
 const ant=refAnt(pa),com=comAnt(pa),res=[],aten=[];const nota=andamento?" O período atual ainda não terminou, então a comparação ainda pode mudar.":"";
 if(!r.tx.length&&!r.inv&&!r.resg){res.push("Não há lançamentos neste período.")}
 else{
  res.push("Neste período, entraram "+money(r.ent)+" e saíram "+money(r.sai)+". "+(r.inv||r.resg?"Para investimentos foram "+money(r.inv)+(r.resg?" e voltaram "+money(r.resg)+" de resgates":"")+", como transferência e não como gasto. ":"")+(r.saldo>0?"O saldo foi de "+money(r.saldo)+": sobrou dinheiro.":r.saldo<0?"O saldo foi de "+money(r.saldo)+": saiu mais do que entrou.":"O saldo foi zero: entradas e saídas ficaram iguais."));
  if(cats.length){let t="A categoria de maior peso nas saídas foi "+cats[0].nome+", com "+money(cats[0].v)+" ("+pct(cats[0].v,r.sai)+" do total).";
   if(cats.length>1)t+=" Em seguida vêm "+cats[1].nome+" ("+money(cats[1].v)+")"+(cats.length>2?" e "+cats[2].nome+" ("+money(cats[2].v)+")":"")+".";res.push(t)}
  if(temAnt){
   if(r.sai||ra.sai){res.push(ra.sai===r.sai?"As saídas ficaram iguais às de "+ant+" ("+money(r.sai)+")."+nota:ra.sai?"As saídas ficaram "+fp(Math.abs(r.sai-ra.sai)/ra.sai*100)+" "+(r.sai>ra.sai?"maiores":"menores")+" do que "+ant+" ("+money(r.sai)+" contra "+money(ra.sai)+")."+nota:"Não havia saídas "+ant+"; agora são "+money(r.sai)+".")}
   if(r.ent||ra.ent){res.push(ra.ent===r.ent?"As entradas ficaram iguais às de "+ant+" ("+money(r.ent)+").":ra.ent?"As entradas ficaram "+fp(Math.abs(r.ent-ra.ent)/ra.ent*100)+" "+(r.ent>ra.ent?"maiores":"menores")+" do que "+ant+" ("+money(r.ent)+" contra "+money(ra.ent)+").":"Não havia entradas "+ant+"; agora são "+money(r.ent)+".")}
   const v0=vars[0];if(v0&&Math.abs(v0.d)>=100)res.push("A maior mudança nas saídas foi em "+v0.nome+": "+(v0.d>0?"subiu ":"caiu ")+money(Math.abs(v0.d))+" (de "+money(v0.b)+" para "+money(v0.a)+").")}
  else res.push("Não há lançamentos "+ant+" para comparar.");
  if(guard>0)res.push("Foram guardados "+money(guard)+" em reserva e investimentos"+(r.ent?", ou seja, "+pct(guard,r.ent)+" das entradas":"")+".");
  if(entCats.length)res.push("A principal fonte de entradas foi "+entCats[0].nome+", com "+money(entCats[0].v)+(entCats.length>1?" ("+pct(entCats[0].v,r.ent)+" das entradas).":"."));
  const mg=saidas.filter(x=>(catById(x.cat)||{}).grupo!=="res").sort((x,y)=>y.valor-x.valor||(x.data<y.data?-1:1))[0];
  if(mg)res.push("O maior gasto individual foi “"+(mg.desc||catNome(mg.cat))+"”, de "+money(mg.valor)+" em "+brD2(mg.data)+".");
  if(dias>0&&gastos>0&&p.tipo!=="ano")res.push("Os gastos sem contar reserva e investimentos somam, em média, "+money(Math.round(gastos/dias))+" por dia ("+pl(dias,"dia","dias")+" até "+(andamento?"hoje":brD2(ateHoje))+").");
 }
 if(r.ent-r.sai<0)aten.push("As saídas superaram as entradas em "+money(r.sai-r.ent)+" neste período.");else if(r.saldo<0)aten.push("Com o que foi para investimentos, o saldo do período ficou negativo em "+money(-r.saldo)+".");
 if(r.sai>0&&r.ent===0)aten.push("Há saídas, mas nenhuma entrada registrada no período. Se houve ganhos, lance como entrada para o saldo refletir o que aconteceu.");
 const gen=saidas.filter(x=>/^outr/i.test(catNome(x.cat))).reduce((t,x)=>t+x.valor,0);
 if(r.sai>0&&gen/r.sai>=.15)aten.push(money(gen)+" ("+pct(gen,r.sai)+") das saídas estão em categorias “Outros”. Classificar melhor ajuda a enxergar para onde o dinheiro vai.");
 const sd=saidas.filter(x=>!x.desc).length;if(sd>=3)aten.push(pl(sd,"saída está","saídas estão")+" sem descrição. Uma descrição curta facilita conferir depois.");
 const fut=r.tx.filter(x=>x.data>hoje());if(fut.length)aten.push(pl(fut.length,"lançamento tem","lançamentos têm")+" data futura ("+money(fut.reduce((t,x)=>t+(x.tipo==="saida"?x.valor:0),0))+" em saídas) e já "+(fut.length===1?"está somado":"estão somados")+" neste resumo.");
 if(saidas.length>=3){const mx=saidas.filter(x=>(catById(x.cat)||{}).grupo!=="res").sort((x,y)=>y.valor-x.valor)[0];if(mx&&mx.valor/r.sai>=.3)aten.push("Um único lançamento, “"+(mx.desc||catNome(mx.cat))+"”, representa "+pct(mx.valor,r.sai)+" das saídas do período.")}
 if(temAnt)vars.filter(v=>v.b>0&&v.a>v.b*1.3&&v.d>=5000).slice(0,2).forEach(v=>aten.push(v.nome+" cresceu "+fp(v.d/v.b*100)+", de "+money(v.b)+" para "+money(v.a)+", em comparação com "+com+"."));
 if(r.cartao)res.push("Gastos no cartão de crédito no período: "+money(r.cartao)+" ("+pl(r.nC,"lançamento","lançamentos")+" em Lançamentos com forma Cartão). Ficam fora do saldo e das saídas acima e aparecem na aba Cartão como contas a pagar.");
 const dup=possiveisDuplicados().filter(d=>d.x.data>=p.ini&&d.x.data<=p.fim);if(dup.length)aten.push(pl(dup.length,"gasto parece repetido","gastos parecem repetidos")+": "+dup.slice(0,3).map(d=>"“"+(d.x.desc||catNome(d.x.cat))+"” de "+money(d.x.valor)).join(", ")+". Cada um está em Lançamentos (forma Cartão) e também na aba Cartão. Se for a mesma compra, apague um dos dois.");
 if(p.ini<=h&&p.fim>=h)atencaoExtras().forEach(t=>aten.push(t));
 return{r:r,pa:pa,ra:ra,temAnt:temAnt,guard:guard,gastos:gastos,cats:cats,entCats:entCats,vars:vars,andamento:andamento,dias:dias,res:res,aten:aten,saidas:saidas,ant:ant}}
function recCartao(){return D.rec.filter(r=>r.tipo==="saida"&&r.pag==="Cartão"&&!r.total)}
function compromissos(){const h=hoje(),lim=addD(h,30);const itens=[];let s30=0,e30=0,aVir=0;
 D.rec.filter(r=>!(r.tipo==="saida"&&r.pag==="Cartão")).forEach(r=>{const ocs=[];let pr=r.prox,n=r.n||0;while(ocs.length<400&&(r.total?n<r.total:pr<=lim)){ocs.push(pr);n++;pr=proxData(pr,r.freq,r.dia)}
  const d30=ocs.filter(d=>d<=lim).length,v30=d30*r.valor;if(r.tipo==="saida")s30+=v30;else e30+=v30;if(r.total&&r.tipo==="saida")aVir+=ocs.length*r.valor;
  itens.push({r:r,ocs:ocs,restam:r.total?ocs.length:0,ultima:ocs[ocs.length-1]||null})});
 return{itens:itens,s30:s30,e30:e30,aVir:aVir,lim:lim}}
function htmlCompromissos(){const c=compromissos();let h='<div class="card tab" id="c-comp"><p class="lab">Compromissos futuros</p><h3>O que já está programado</h3>';const hf=htmlFaturasComp();
 if(!c.itens.length&&hf)return h+hf+'<p class="small" style="margin-top:8px">Vale para a data de hoje e não muda com o período escolhido.</p></div>';
 if(!c.itens.length)return h+'<p class="small">Nenhuma repetição ou parcela cadastrada. Ao lançar, escolha “Toda semana” ou “Todo mês”. No “Todo mês” você também pode informar o número de parcelas.</p></div>';
 h+='<p>Nos próximos 30 dias (até '+brD2(c.lim)+'), as repetições cadastradas somam <b>'+money(c.s30)+'</b> em saídas'+(c.e30?' e <b>'+money(c.e30)+'</b> em entradas':'')+'.'+(c.aVir?' Ainda faltam <b>'+money(c.aVir)+'</b> em parcelas.':'')+'</p>';
 h+='<table><thead><tr><th>Item</th><th class="r">Valor</th></tr></thead><tbody>'+c.itens.map(it=>{const r=it.r;const det=r.total?'Próxima: parcela '+((r.n||0)+1)+' de '+r.total+', em '+brD(r.prox)+'. '+pl(it.restam,'parcela restante','parcelas restantes')+(it.restam>1?', a última em '+brD(it.ultima):'')+', total de '+money(it.restam*r.valor)+'.':(r.freq==="mensal"?'Todo mês, dia '+r.dia:'Toda semana')+', próxima em '+brD(r.prox)+'.';
  return '<tr><td>'+esc(r.desc||catNome(r.cat))+(r.tipo==="entrada"?' (entrada)':'')+'<br><span class="small">'+det+'</span></td><td class="r">'+money(r.valor)+'</td></tr>'}).join("")+'</tbody></table>'+hf+'<p class="small" style="margin-top:8px">Vale para a data de hoje e não muda com o período escolhido.</p></div>';return h}
function htmlBarras(a){const mx=Math.max(1,...a.cats.map(c=>c.v));
 return '<div class="bars" id="t-cat">'+a.cats.map(c=>{let v="";
  if(a.temAnt){const d=c.v-c.ant;v=c.ant===0?"novo em relação ao período anterior":d===0?"igual ao período anterior":money(Math.abs(d))+(d>0?" a mais":" a menos")+" que no período anterior"}
  return '<div class="br" data-c="'+c.v+'"><div class="bh"><span><i class="sw" style="background:'+c.cor+'"></i>'+esc(c.nome)+'</span><b>'+money(c.v)+'</b></div><div class="bt"><i style="width:'+Math.max(1.5,c.v/mx*100).toFixed(1)+'%;background:'+c.cor+'"></i></div><div class="bs">'+pct(c.v,a.r.sai)+' das saídas'+(v?' · '+v:'')+'</div></div>'}).join("")+'<div class="btot"><span>Total das saídas</span><b>'+money(a.r.sai)+'</b></div></div>'}
function htmlLista(r){if(r.tx.length>400)return '<div class="card"><p class="lab">Lançamentos do período</p><p class="small">Este período tem '+r.tx.length+' lançamentos. Para ver um por um, use a aba Lançamentos com o filtro de datas.</p></div>';
 const L=r.tx.slice().sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:(a.id<b.id?-1:1));
 return '<div class="card tab"><p class="lab">Lançamentos do período</p><h3>Detalhe, do mais antigo ao mais novo</h3><table id="t-lista"><thead><tr><th>Data</th><th>Descrição</th><th class="r">Valor</th></tr></thead><tbody>'+L.map(x=>'<tr><td>'+brD2(x.data)+'</td><td>'+esc(x.desc||catNome(x.cat))+(x.par?' (parcela '+x.par[0]+'/'+x.par[1]+')':'')+'<br><span class="small">'+esc(catNome(x.cat))+' · '+esc(x.pag)+'</span></td><td class="r">'+(x.tipo==="saida"?"- ":"+ ")+money(x.valor)+(gastoCartao(x)?'<br><span class="small">no cartão, fora do saldo</span>':'')+'</td></tr>').join("")+'</tbody></table><p class="small" style="margin-top:8px">Total: entradas '+money(r.ent)+' e saídas '+money(r.sai)+'.</p></div>'}
function textoResumo(p,a){const r=a.r,L=[];L.push("Resumo financeiro: "+p.rot);L.push("Período: "+brD(p.ini)+" a "+brD(p.fim));L.push("");
 L.push("Entradas: "+money(r.ent));L.push("Saídas: "+money(r.sai));if(r.cartao)L.push("Gastos no cartão (lançados em Lançamentos, fora do saldo): "+money(r.cartao));if(r.inv)L.push("Investido no período: "+money(r.inv));if(r.resg)L.push("Resgatado no período: "+money(r.resg));L.push("Saldo do período: "+money(r.saldo));if(a.guard)L.push("Guardado em reserva e investimentos: "+money(a.guard));
 if(a.andamento)L.push("Período em andamento: os valores mudam até "+brD(p.fim)+".");
 L.push("");L.push("Em resumo:");a.res.forEach(t=>L.push("- "+t));
 if(a.aten.length){L.push("");L.push("Pontos de atenção:");a.aten.forEach(t=>L.push("- "+t))}
 if(a.cats.length){L.push("");L.push("Saídas por categoria:");a.cats.forEach(c=>L.push("- "+c.nome+": "+money(c.v)+" ("+pct(c.v,r.sai)+")"))}
 if(a.entCats.length){L.push("");L.push("Entradas por categoria:");a.entCats.forEach(c=>L.push("- "+c.nome+": "+money(c.v)+" ("+pct(c.v,r.ent)+")"))}
 textoExtras(p).concat(textoCompromissos()).forEach(t=>L.push(t));
 L.push("");L.push("Calculado pela Carteira My Mentor com os lançamentos deste aparelho.");return L.join("\n")}
async function copiarTexto(t){try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(t);return true}}catch(e){}
 try{const ta=document.createElement("textarea");ta.value=t;ta.setAttribute("readonly","");ta.style.cssText="position:fixed;opacity:0;top:0";document.body.appendChild(ta);ta.select();const ok=document.execCommand("copy");ta.remove();return ok}catch(e){return false}}

/* ---------- tela Resumos ---------- */
function vResumo(m){const p=periodo(RP);const a=analise(p);const r=a.r,pa=a.pa,ra=a.ra;const b=baldes(p);const s0=saldoAntes(p.ini);
 const cats=a.cats;let itens=cats.slice(0,8);if(cats.length>8)itens.push({nome:"Outras",v:cats.slice(8).reduce((t,x)=>t+x.v,0),cor:"#D9CFBE"});
 const maiores=r.tx.filter(x=>x.tipo==="saida"&&!gastoCartao(x)).sort((x,y)=>y.valor-x.valor||(x.data<y.data?-1:1)).slice(0,10);
 const pags=PAGS.concat(Object.keys(r.porPag).filter(k=>PAGS.indexOf(k)<0)).filter(k=>r.porPag[k]);
 const agora=new Date();const ger=brD(iso(agora))+" às "+pad(agora.getHours())+":"+pad(agora.getMinutes());
 let h=stripHtml()+'<div class="printhead"><img src="icons/logo.png" alt="My Mentor"><div><span class="lab">Resumo financeiro</span><h1>'+p.rot+'</h1>Período: '+brD(p.ini)+' a '+brD(p.fim)+' · Gerado em '+ger+'</div></div>';
 h+='<div class="noprint"><h2>Resumos</h2><div class="seg" id="r-tipo">'+[["semana","Semana"],["mes","Mês"],["ano","Ano"],["intervalo","Intervalo"]].map(([k,t])=>'<button type="button" data-k="'+k+'" class="'+(RP.tipo===k?"on":"")+'">'+t+'</button>').join("")+'</div>'+
 (RP.tipo==="intervalo"?'<div class="two"><div><label class="f" for="r-ini">De</label><input type="date" id="r-ini" value="'+p.ini+'"></div><div><label class="f" for="r-fim">Até</label><input type="date" id="r-fim" value="'+p.fim+'"></div></div>':'')+
 '<div class="navp"><button type="button" id="r-ant" aria-label="Período anterior">‹</button><div class="pl" id="r-rot">'+p.rot+'</div><button type="button" id="r-prox" aria-label="Próximo período">›</button></div></div>';
 h+='<div class="kpis"><div class="kpi"><span>Entradas</span><b id="k-ent" data-c="'+r.ent+'">'+money(r.ent)+'</b></div><div class="kpi"><span>Saídas</span><b id="k-sai" data-c="'+r.sai+'">'+money(r.sai)+'</b></div><div class="kpi dark"><span>Saldo do período</span><b id="k-saldo" data-c="'+r.saldo+'" style="'+(r.saldo<0?"color:#E0A47C":"")+'">'+money(r.saldo)+'</b></div><div class="kpi"><span>Guardado em reserva</span><b id="k-res" data-c="'+a.guard+'">'+money(a.guard)+'</b></div></div>';
 if(r.inv||r.resg)h+='<p class="small" id="k-inv" data-inv="'+r.inv+'" data-resg="'+r.resg+'">Investido no período: <b>'+money(r.inv)+'</b>'+(r.resg?' · Resgatado no período: <b>'+money(r.resg)+'</b>':'')+'. Entram no saldo como transferência, não como gasto.</p>';
 if(r.cartao)h+='<p class="small" id="k-cartao" data-c="'+r.cartao+'">Gastos no cartão de crédito lançados em Lançamentos: <b>'+money(r.cartao)+'</b>. Ficam fora do saldo e das saídas acima.</p>';
 h+='<p class="small" id="k-n" data-n="'+r.tx.length+'" data-ticket="'+r.ticket+'">'+r.tx.length+' lançamento(s): '+r.nE+' entrada(s) e '+r.nS+' saída(s). Ticket médio das saídas: '+money(r.ticket)+'. Saldo acumulado ao fim do período: '+money(s0+r.saldo)+'.</p>';
 if(a.andamento)h+='<p class="aviso" id="k-parcial">Período em andamento: os valores mudam até '+brD(p.fim)+'.</p>';
 h+='<div class="card resumo" id="c-res"><p class="lab">Em resumo</p><h3>O que os seus lançamentos mostram</h3><ul class="frases">'+a.res.map(t=>'<li>'+esc(t)+'</li>').join("")+'</ul></div>';
 if(a.aten.length)h+='<div class="card alerta" id="c-aten"><p class="lab">Pontos de atenção</p><h3>Vale conferir</h3><ul class="frases">'+a.aten.map(t=>'<li>'+esc(t)+'</li>').join("")+'</ul></div>';
 if(!r.tx.length&&!r.inv&&!r.resg)h+='<div class="card"><p>Nenhum lançamento neste período.</p></div>';
 h+='<div class="card tab"><p class="lab">Saídas por categoria</p><h3>Para onde foi o dinheiro</h3>'+(cats.length?'<div class="chart">'+chRosca(itens,r.sai)+'</div>'+htmlBarras(a):'<p class="small">Sem saídas no período.</p>')+'</div>';
 if(a.entCats.length)h+='<div class="card"><p class="lab">Entradas</p><h3>De onde veio o dinheiro</h3><table id="t-ent"><thead><tr><th>Categoria</th><th class="r">Valor</th><th class="r">%</th></tr></thead><tbody>'+a.entCats.map(c=>'<tr><td>'+esc(c.nome)+'</td><td class="r">'+money(c.v)+'</td><td class="r">'+pct(c.v,r.ent)+'</td></tr>').join("")+'</tbody></table></div>';
 h+='<div class="card"><p class="lab">Comparação</p><h3>Em relação a '+pa.rot.replace(/^./,c=>c.toLowerCase())+'</h3><div class="chart">'+chComp(r,ra)+'</div><p class="small"><span class="sw" style="background:#B5AA98"></span>Período anterior <span class="sw" style="background:#17140F;margin-left:12px"></span>Período atual</p>'+
 '<div class="cmp" id="cmp"><div>Entradas<b data-c="'+ra.ent+'">'+variacao(r.ent,ra.ent)+'</b>antes '+money(ra.ent)+'</div><div>Saídas<b data-c="'+ra.sai+'">'+variacao(r.sai,ra.sai)+'</b>antes '+money(ra.sai)+'</div><div>Saldo<b data-c="'+ra.saldo+'">'+money(r.saldo-ra.saldo)+'</b>antes '+money(ra.saldo)+'</div></div></div>';
 const gr=Object.keys(GRUPOS).filter(g=>g!=="renda"&&r.porGrupo[g]);if(gr.length)h+='<div class="card"><p class="lab">Saídas por grupo</p><table id="t-grupo"><thead><tr><th>Grupo</th><th class="r">Valor</th><th class="r">% das entradas</th></tr></thead><tbody>'+gr.map(g=>'<tr><td>'+GRUPOS[g]+'</td><td class="r">'+money(r.porGrupo[g])+'</td><td class="r">'+(r.ent?pct(r.porGrupo[g],r.ent):"sem entradas")+'</td></tr>').join("")+'</tbody></table></div>';
 h+='<div class="card"><p class="lab">Entradas e saídas</p><h3>Ao longo do período</h3><div class="chart">'+chBarras(b)+'</div><p class="small"><span class="sw" style="background:#17140F"></span>Entradas <span class="sw" style="background:#9E3B24;margin-left:12px"></span>Saídas</p></div>';
 h+='<div class="card"><p class="lab">Evolução do saldo</p><h3>Saldo acumulado</h3><div class="chart">'+chSaldo(b,s0)+'</div><p class="small">Começa com o saldo de tudo o que foi lançado antes do período ('+money(s0)+').</p></div>';
 h+='<div class="card tab"><p class="lab">Maiores gastos</p>'+(maiores.length?'<table id="t-maiores"><thead><tr><th>Data</th><th>Descrição</th><th class="r">Valor</th></tr></thead><tbody>'+maiores.map(x=>'<tr><td>'+brD2(x.data)+'</td><td>'+esc(x.desc||catNome(x.cat))+'<br><span class="small">'+esc(catNome(x.cat))+' · '+esc(x.pag)+'</span></td><td class="r">'+money(x.valor)+'</td></tr>').join("")+'</tbody></table>':'<p class="small">Sem saídas no período.</p>')+'</div>';
 h+='<div class="card tab"><p class="lab">Formas de pagamento</p>'+(pags.length?'<table id="t-pag"><thead><tr><th>Forma</th><th class="r">Saídas</th><th class="r">%</th><th class="r">Entradas</th></tr></thead><tbody>'+pags.map(k=>'<tr data-pag="'+esc(k)+'" data-sai="'+r.porPag[k].sai+'" data-ent="'+r.porPag[k].ent+'"><td>'+esc(k)+'</td><td class="r">'+money(r.porPag[k].sai)+'</td><td class="r">'+pct(r.porPag[k].sai,r.sai)+'</td><td class="r">'+money(r.porPag[k].ent)+'</td></tr>').join("")+'</tbody></table>':'<p class="small">Sem lançamentos no período.</p>')+'</div>';
 h+=htmlCartaoResumo(p)+htmlInvResumo();
 h+=htmlCompromissos();
 h+=htmlLista(r);
 h+='<div class="card notas"><p class="lab">Como ler este resumo</p><ul class="frases"><li>O saldo do período é entradas menos saídas. Ele não é o saldo da conta bancária.</li><li>O resumo usa só o que foi lançado neste aparelho. O que não foi lançado não aparece.</li><li>Reembolsos e estornos lançados como entrada aparecem em Entradas e não reduzem a categoria da compra original.</li><li>Saídas lançadas em Lançamentos com a forma de pagamento Cartão também ficam fora do saldo e das saídas do mês.</li><li>Compras no cartão de crédito não entram nas saídas nem no saldo. Elas aparecem no bloco Cartão de crédito e nos Compromissos futuros. Se ao marcar a fatura como paga você escolher lançar o pagamento, ele entra como saída na data em que pagou, separado por categoria.</li><li>Aplicações e aportes da aba Investimentos saem do saldo, e os resgates voltam para ele. São transferências: não entram nas saídas nem nas categorias. O rendimento calculado pelo CDI é uma estimativa.</li><li>As frases e os pontos de atenção são calculados automaticamente com os seus lançamentos. São observações sobre os números, não recomendação financeira.</li></ul></div>';
 h+='<div class="acts noprint"><button type="button" class="btn ox" id="r-pdf">Salvar resumo em PDF</button><p class="small">Na janela que abrir, escolha “Salvar como PDF” como destino.</p><button type="button" class="btn ghost" id="r-copy">Copiar resumo em texto</button></div>';
 m.innerHTML=h;
 $$("#r-tipo button").forEach(bt=>bt.onclick=()=>{const k=bt.dataset.k;if(k==="intervalo"){RP.ini=p.ini;RP.fim=p.fim}else RP.ref=p.fim<hoje()?p.fim:(p.ini>hoje()?p.ini:hoje());RP.tipo=k;render()});
 $("#r-ant").onclick=()=>{mover(-1);render()};$("#r-prox").onclick=()=>{mover(1);render()};
 const ri=$("#r-ini");if(ri){ri.onchange=()=>{if(validData(ri.value)){RP.ini=ri.value;render()}};$("#r-fim").onchange=e=>{if(validData(e.target.value)){RP.fim=e.target.value;render()}}}
 $("#r-copy").onclick=async()=>{toast(await copiarTexto(textoResumo(p,a))?"Resumo copiado. Cole onde quiser.":"Não foi possível copiar neste aparelho.")};
 $("#r-pdf").onclick=()=>{const t=document.title;document.title="Resumo financeiro "+p.rot.replace(/\//g,"-");window.print();setTimeout(()=>document.title=t,1500)}}


/* ---------- cartão de crédito ----------
   Modelo: compras no cartão NÃO entram no saldo nem nas saídas do mês. Ficam aqui como contas a pagar.
   Ao marcar a fatura como paga, a pessoa pode lançar o pagamento como saída na data do pagamento,
   separado por categoria. Assim nada é contado duas vezes. */
const ultDia=(y,m)=>new Date(y,m+1,0).getDate();
const refAdd=(ref,n)=>{const a=ref.split("-").map(Number);const d=new Date(a[0],a[1]-1+n,1);return d.getFullYear()+"-"+pad(d.getMonth()+1)};
const refDe=s=>s.slice(0,7);
const refRot=ref=>{const a=ref.split("-").map(Number);return MES3[a[1]-1]+"/"+a[0]};
const refRotL=ref=>{const a=ref.split("-").map(Number);return MESES[a[1]-1]+" de "+a[0]};
const diaRef=(ref,dia)=>{const a=ref.split("-").map(Number);return iso(new Date(a[0],a[1]-1,Math.min(dia,ultDia(a[0],a[1]-1))))};
const fechaEm=(cc,ref)=>diaRef(ref,cc.fecha);
const venceEm=(cc,ref)=>diaRef(cc.vence>cc.fecha?ref:refAdd(ref,1),cc.vence);
/* A fatura é identificada pelo mês em que fecha. Compra depois do dia de fechamento vai para a fatura seguinte. */
const refCompra=(cc,data)=>{const r=refDe(data);return data<=fechaEm(cc,r)?r:refAdd(r,1)};
const refAtual=cc=>refCompra(cc,hoje());
const ccById=id=>D.cartoes.find(c=>c.id===id);
function parcelasDe(cp,cc){const n=cp.parc||1,base=Math.floor(cp.valor/n),resto=cp.valor-base*n,r0=refCompra(cc,cp.data),out=[];
 for(let k=0;k<n;k++)out.push({cp:cp,k:k+1,n:n,valor:base+(k===0?resto:0),ref:refAdd(r0,k)});return out}
const pagaDe=(ccId,ref)=>D.pagas.find(p=>p.cartao===ccId&&p.ref===ref)||null;
function faturasDe(cc){const F={};D.compras.filter(c=>c.cartao===cc.id).forEach(cp=>parcelasDe(cp,cc).forEach(p=>{const f=F[p.ref]||(F[p.ref]={ref:p.ref,itens:[],total:0});f.itens.push(p);f.total+=p.valor}));
 if(cartaoPadrao()&&cartaoPadrao().id===cc.id){txCartao().forEach(x=>parcelasTx(x,cc).forEach(p=>{const f=F[p.ref]||(F[p.ref]={ref:p.ref,itens:[],total:0});f.itens.push(p);f.total+=p.valor}));
  D.rec.filter(r=>r.tipo==="saida"&&r.pag==="Cartão"&&r.total).forEach(r=>parcelasRec(r,cc).forEach(p=>{const f=F[p.ref]||(F[p.ref]={ref:p.ref,itens:[],total:0});f.itens.push(p);f.total+=p.valor}))}
 D.pagas.filter(p=>p.cartao===cc.id&&!F[p.ref]).forEach(p=>{F[p.ref]={ref:p.ref,itens:[],total:0}});
 Object.keys(F).forEach(k=>completarFat(cc,F[k]));return F}
function completarFat(cc,f){f.cc=cc;f.fecha=fechaEm(cc,f.ref);f.vence=venceEm(cc,f.ref);f.paga=pagaDe(cc.id,f.ref);f.itens=porLancamento(f.itens,p=>criadoEm(p.cp.id,p.cp.tx||p.cp.rec?"":"p"),(a,b)=>a.cp.data<b.cp.data?1:a.cp.data>b.cp.data?-1:0);return f}
function faturaDe(cc,ref){return faturasDe(cc)[ref]||completarFat(cc,{ref:ref,itens:[],total:0})}
function statusFat(f){const h=hoje();if(f.paga)return "paga";if(h<=f.fecha)return "aberta";if(h>f.vence)return "vencida";return "fechada"}
const STF={aberta:"Aberta",fechada:"Fechada, a pagar",vencida:"Vencida",paga:"Paga"};
/* Saídas lançadas em Lançamentos com forma "Cartão" (e sem vínculo com pagamento de fatura)
   são dívida do cartão: não entram no saldo nem nas saídas do mês. Entram na fatura do cartão pela regra do fechamento. */
const gastoCartao=x=>x.tipo==="saida"&&x.pag==="Cartão"&&!x.fat;
const cartaoPadrao=()=>D.cartoes[0]||null;
const txCartao=()=>D.tx.filter(gastoCartao);
const semCartao=()=>!D.cartoes.length?txCartao():[];
function parcelasTx(x,cc){const n=Array.isArray(x.par)&&x.par[1]>=x.par[0]?x.par[1]-x.par[0]+1:1;
 return parcelasDe({id:x.id,tx:x,cartao:cc.id,valor:x.valor*n,data:x.data,cat:x.cat,parc:n,desc:x.desc},cc)}
/* Parcelas de uma repetição mensal com número de parcelas viram uma compra parcelada. */
function parcelasRec(r,cc){const n=r.total-(r.n||0);if(n<1)return [];
 return parcelasDe({id:r.id,rec:r,cartao:cc.id,valor:r.valor*n,data:r.prox,cat:r.cat,parc:n,desc:r.desc},cc)}
function possiveisDuplicados(){const L=[];txCartao().forEach(x=>D.compras.forEach(c=>{if(c.valor===x.valor&&c.cat===x.cat&&Math.abs(diff(x.data,c.data))<=3)L.push({x:x,c:c})}));return L}
function htmlTxSemCartao(sc){return '<div class="card tab" id="cc-sem-lista"><p class="lab">Lançamentos com forma Cartão</p>'+sc.slice().sort(ordTx).map(txItem).join("")+'</div>'}
const usoLimite=cc=>Object.values(faturasDe(cc)).reduce((t,f)=>f.paga?t:t+f.total,0);
function cartaoTotais(){const h=hoje(),prox=refAdd(refDe(h),1);let mqv=0,aberto=0,esteMes=0;const lista=[];const sc=semCartao();const scTot=sc.reduce((t,x)=>t+x.valor,0);aberto+=scTot;
 D.cartoes.forEach(cc=>Object.values(faturasDe(cc)).forEach(f=>{if(f.paga||!f.total)return;aberto+=f.total;const rv=refDe(f.vence);if(rv===prox)mqv+=f.total;else if(rv<=refDe(h))esteMes+=f.total;lista.push(f)}));
 lista.sort((a,b)=>a.vence<b.vence?-1:a.vence>b.vence?1:(a.cc.nome<b.cc.nome?-1:1));return{mqv:mqv,aberto:aberto,esteMes:esteMes,lista:lista,prox:prox,semCartao:scTot}}
const rotFat=f=>"Fatura "+f.cc.nome+" de "+refRot(refDe(f.vence));
let CS={cc:null,ref:null};
function vCartao(m){let h=stripHtml()+'<h2>Cartão de crédito</h2>';
 if(!D.cartoes.length){const sc=semCartao();m.innerHTML=h+(sc.length?'<div class="card dark" id="cc-sem"><p class="lab">Gastos no cartão a pagar</p><div class="big" id="cc-sem-tot" data-c="'+sc.reduce((t,x)=>t+x.valor,0)+'">'+money(sc.reduce((t,x)=>t+x.valor,0))+'</div><p class="small" style="margin-top:8px">Saídas lançadas em Lançamentos com forma Cartão. Não entram no saldo do mês. Cadastre o cartão para separar por fatura.</p></div>'+htmlTxSemCartao(sc):'')+'<div class="card" id="cc-vazio"><p class="lab">Comece por aqui</p><h3>Cadastre seu cartão</h3><p>Informe o dia em que a fatura fecha e o dia do vencimento. As compras feitas depois do fechamento vão para a fatura seguinte.</p><p class="small">As compras no cartão não entram no saldo do mês. Elas ficam somadas aqui como contas a pagar e aparecem nos Compromissos futuros do resumo.</p><button type="button" class="btn" id="cc-novo">Cadastrar cartão</button></div>';$("#cc-novo").onclick=()=>editarCartao(null);bindTx(m);return}
 if(!CS.cc||!ccById(CS.cc)){CS.cc=D.cartoes[0].id;CS.ref=null}
 const cc=ccById(CS.cc);if(!CS.ref)CS.ref=refAtual(cc);
 const T=cartaoTotais(),ra=refAtual(cc),F=faturasDe(cc),f=F[CS.ref]||completarFat(cc,{ref:CS.ref,itens:[],total:0}),st=statusFat(f);
 h+='<div class="card dark"><p class="lab">A pagar no mês que vem</p><div class="big" id="cc-mqv" data-c="'+T.mqv+'">'+money(T.mqv)+'</div><p class="small" style="margin-top:8px">Faturas com vencimento em '+refRotL(T.prox)+(D.cartoes.length>1?', somando todos os cartões':'')+'. Não entra no saldo do mês.</p><p class="small" style="margin:0">Em aberto no total, contando as parcelas futuras: <b id="cc-aberto" data-c="'+T.aberto+'">'+money(T.aberto)+'</b></p></div>';
 if(T.esteMes)h+='<div class="card alerta" id="cc-esteMes"><p class="lab">Para pagar agora</p><p style="margin:0">'+T.lista.filter(x=>refDe(x.vence)<=refDe(hoje())).map(x=>esc(rotFat(x))+': <b>'+money(x.total)+'</b>, '+(statusFat(x)==="vencida"?'venceu em ':'vence em ')+brD(x.vence)).join('<br>')+'</p></div>';
 const dups=possiveisDuplicados(),nTx=txCartao().length;
 if(nTx&&D.cartoes.length>1)h+='<p class="small" id="cc-padrao">Os gastos lançados em Lançamentos com forma Cartão ('+pl(nTx,"lançamento","lançamentos")+') entram no cartão “'+esc(cartaoPadrao().nome)+'”, o primeiro da lista.</p>';
 if(dups.length)h+='<div class="card alerta" id="cc-dup"><p class="lab">Possíveis compras repetidas</p><p class="small">Estas compras estão em Lançamentos (forma Cartão) e também na aba Cartão, com o mesmo valor e datas próximas. Se for a mesma compra, apague uma delas para não somar duas vezes na fatura.</p>'+dups.slice(0,10).map(d=>'<div class="tx" style="cursor:default"><span class="m"><b>'+esc(d.x.desc||d.c.desc||catNome(d.x.cat))+' · '+money(d.x.valor)+'</b><span>Lançamentos '+brD(d.x.data)+' · aba Cartão '+brD(d.c.data)+'</span></span><button type="button" class="btn ghost sm" data-dup="t:'+d.x.id+'">Ver lançamento</button><button type="button" class="btn ghost sm" data-dup="c:'+d.c.id+'">Ver compra</button></div>').join("")+'</div>';
 h+='<div class="chips" id="cc-sel">'+D.cartoes.map(c=>'<button type="button" data-cc="'+c.id+'" class="'+(c.id===cc.id?"on":"")+'">'+esc(c.nome)+'</button>').join("")+'<button type="button" class="add" id="cc-novo">+ Cartão</button></div>';
 const usado=usoLimite(cc);
 h+='<div class="card" id="cc-lim" data-usado="'+usado+'"><p class="lab">Limite</p>'+(cc.limite?'<div class="bh"><span>Usado</span><b>'+money(usado)+'</b></div><div class="bt"><i style="width:'+Math.min(100,Math.max(usado?1.5:0,usado/cc.limite*100)).toFixed(1)+'%;background:'+(usado>cc.limite?"#9E3B24":"#A88655")+'"></i></div><div class="bs" id="cc-disp" data-c="'+(cc.limite-usado)+'">Disponível: <b>'+money(cc.limite-usado)+'</b> de '+money(cc.limite)+' ('+pct(usado,cc.limite)+' usado)</div>':'<div class="bh"><span>Usado</span><b>'+money(usado)+'</b></div><p class="small" style="margin:6px 0 0">Informe o limite em “Editar cartão” para ver quanto ainda está disponível.</p>')+'</div>';
 h+='<div class="two" style="margin-bottom:14px"><button type="button" class="btn ox" id="cc-compra">Nova compra</button><button type="button" class="btn ghost" id="cc-edit">Editar cartão</button></div>';
 h+='<div class="navp"><button type="button" id="cc-ant" aria-label="Fatura anterior">‹</button><div class="pl" id="cc-rot">Fatura de '+refRot(refDe(f.vence))+(CS.ref===ra?'<br><span class="small">fatura atual</span>':'')+'</div><button type="button" id="cc-prox" aria-label="Próxima fatura">›</button></div>';
 h+='<div class="card'+(st==="vencida"?" alerta":"")+'" id="cc-fat" data-ref="'+f.ref+'" data-total="'+f.total+'" data-st="'+st+'"><p class="lab">'+STF[st]+'</p><div class="big" id="cc-fat-total">'+money(f.total)+'</div><p class="small" style="margin-top:6px">Fecha em '+brD(f.fecha)+' · vence em '+brD(f.vence)+'</p>';
 if(f.paga)h+='<p id="cc-pagaem">Paga em '+brD(f.paga.data)+(f.paga.tx&&f.paga.tx.length?', com o pagamento lançado como saída.':'.')+'</p><button type="button" class="btn ghost sm" id="cc-despagar">Desfazer pagamento</button>';
 else if(f.total)h+='<button type="button" class="btn sm" id="cc-pagar" style="margin-top:4px">Marcar como paga</button>';
 h+=f.itens.length?'<div style="margin-top:12px">'+f.itens.map(p=>linhaFat(p,'<button type="button" class="tx" '+(p.cp.tx?'data-tx="'+p.cp.tx.id+'"':p.cp.rec?'':'data-cp="'+p.cp.id+'"')+'><span class="ic s"></span><span class="m"><b>'+esc(p.cp.desc||catNome(p.cp.cat))+'</b><span style="white-space:normal">'+(p.n>1?'Parcela '+p.k+'/'+p.n+' · ':'')+esc(catNome(p.cp.cat))+' · '+(p.cp.rec?'parcela programada em ':'compra em ')+brD2(p.cp.data)+(p.cp.tx?' · de Lançamentos':'')+'</span></span><span class="v">'+money(p.valor)+'</span></button>')).join("")+(f.itens.some(p=>p.cp.tx||!p.cp.rec)?htmlDicaArr(true):'')+'</div>':'<p class="list-empty" style="padding:16px 6px">Nenhuma compra nesta fatura.</p>';
 h+='</div>';
 const prox=Object.values(F).filter(x=>x.ref>=ra&&x.total&&!x.paga).sort((a,b)=>a.ref<b.ref?-1:1);
 h+='<div class="card tab"><p class="lab">Próximas faturas</p>'+(prox.length?'<table id="cc-prox-t"><thead><tr><th>Vencimento</th><th class="r">Valor</th></tr></thead><tbody>'+prox.slice(0,24).map(x=>'<tr data-ref="'+x.ref+'" data-total="'+x.total+'" style="cursor:pointer"><td>'+brD(x.vence)+'<br><span class="small">'+STF[statusFat(x)]+' · '+pl(x.itens.length,"item","itens")+'</span></td><td class="r">'+money(x.total)+'</td></tr>').join("")+'</tbody></table>':'<p class="small">Nenhuma fatura em aberto neste cartão.</p>')+'</div>';
 const parc=porLancamento(D.compras.filter(c=>c.cartao===cc.id&&(c.parc||1)>1),c=>criadoEm(c.id,"p")).map(cp=>{const ps=parcelasDe(cp,cc).filter(p=>p.ref>=ra&&!pagaDe(cc.id,p.ref));return{cp:cp,ps:ps}}).filter(x=>x.ps.length);
 if(parc.length)h+='<div class="card tab"><p class="lab">Parcelas em andamento</p><table id="cc-parc"><thead><tr><th>Compra</th><th class="r">Falta</th></tr></thead><tbody>'+parc.map(x=>'<tr data-cp="'+x.cp.id+'" data-restam="'+x.ps.length+'"><td>'+esc(x.cp.desc||catNome(x.cp.cat))+'<br><span class="small">Próxima: parcela '+x.ps[0].k+'/'+x.ps[0].n+' de '+money(x.ps[0].valor)+'. '+pl(x.ps.length,"parcela restante","parcelas restantes")+'.</span></td><td class="r">'+money(x.ps.reduce((t,p)=>t+p.valor,0))+'</td></tr>').join("")+'</tbody></table></div>';
 h+='<div class="card notas"><p class="lab">Como funciona</p><ul class="frases"><li>A fatura fecha no dia '+cc.fecha+' e vence no dia '+cc.vence+'. Compras feitas depois do fechamento entram na fatura seguinte.</li><li>Compras parceladas aparecem uma parcela em cada fatura, com a indicação “3/10”.</li><li>As compras no cartão não entram no saldo do mês nem nas saídas dos resumos. Ao marcar a fatura como paga, você pode lançar o pagamento como saída na data em que pagou.</li><li>Saídas lançadas em Lançamentos com a forma de pagamento Cartão também não entram no saldo do mês. Elas aparecem na fatura deste cartão, marcadas “de Lançamentos”.</li><li>Registre cada compra em um lugar só: aqui ou em Lançamentos.</li></ul></div>';
 m.innerHTML=h;
 $$("#cc-sel button[data-cc]").forEach(b=>b.onclick=()=>{CS.cc=b.dataset.cc;CS.ref=null;render()});
 $("#cc-novo").onclick=()=>editarCartao(null);$("#cc-edit").onclick=()=>editarCartao(cc);$("#cc-compra").onclick=()=>formCompra(null);
 $("#cc-ant").onclick=()=>{CS.ref=refAdd(CS.ref,-1);render()};$("#cc-prox").onclick=()=>{CS.ref=refAdd(CS.ref,1);render()};
 $$("[data-cp]",m).forEach(b=>b.onclick=()=>{const cp=D.compras.find(x=>x.id===b.dataset.cp);if(cp)formCompra(cp)});
 $$("[data-tx]",m).forEach(b=>b.onclick=()=>{const x=D.tx.find(t=>t.id===b.dataset.tx);if(x)form(x)});
 $$("[data-dup]",m).forEach(b=>b.onclick=()=>{const [k,id]=b.dataset.dup.split(":");if(k==="t"){const x=D.tx.find(t=>t.id===id);if(x)form(x)}else{const c=D.compras.find(t=>t.id===id);if(c)formCompra(c)}});
 $$("#cc-prox-t tr[data-ref]").forEach(b=>b.onclick=()=>{CS.ref=b.dataset.ref;render();window.scrollTo(0,0)});
 const pg=$("#cc-pagar");if(pg)pg.onclick=()=>pagarFatura(cc,f);const dp=$("#cc-despagar");if(dp)dp.onclick=()=>despagarFatura(f)}
function lerDia(s){const n=parseInt(String(s||"").replace(/\D/g,""),10);return n>=1&&n<=31?n:0}
async function editarCartao(cc){const novo=!cc;let out=null;
 const html='<label class="f" for="cc-nome">Nome do cartão</label><input type="text" id="cc-nome" maxlength="40" placeholder="Ex.: Nubank Ultravioleta" value="'+esc(cc?cc.nome:"")+'">'+
  '<div class="two"><div><label class="f" for="cc-fecha">Dia do fechamento</label><input type="text" id="cc-fecha" inputmode="numeric" maxlength="2" autocomplete="off" value="'+(cc?cc.fecha:"")+'"></div><div><label class="f" for="cc-vence">Dia do vencimento</label><input type="text" id="cc-vence" inputmode="numeric" maxlength="2" autocomplete="off" value="'+(cc?cc.vence:"")+'"></div></div>'+
  '<label class="f" for="cc-limite">Limite (opcional)</label><input type="text" id="cc-limite" inputmode="decimal" autocomplete="off" placeholder="R$ 0,00" value="'+(cc&&cc.limite?fmtIn(cc.limite):"")+'">'+
  (novo?'':'<p class="small">Mudar o dia do fechamento reorganiza as compras entre as faturas.</p>');
 const bts=[{v:"ok",label:"Salvar",check:m=>{const n=$("#cc-nome",m).value.trim(),fe=lerDia($("#cc-fecha",m).value),ve=lerDia($("#cc-vence",m).value),li=$("#cc-limite",m).value.trim();
  if(n.length<2)return "Escreva o nome do cartão.";if(!fe)return "Dia do fechamento: use um número de 1 a 31.";if(!ve)return "Dia do vencimento: use um número de 1 a 31.";if(fe===ve)return "O fechamento e o vencimento precisam ser em dias diferentes.";
  const lv=li?parseVal(li):0;if(li&&!lv)return "Limite: informe um valor válido ou deixe vazio.";out={nome:n.slice(0,40),fecha:fe,vence:ve,limite:lv};return ""}}];
 if(!novo)bts.push({v:"del",label:"Excluir cartão",cls:"ghost danger"});bts.push({v:null,label:"Cancelar",cls:"ghost"});
 const v=await ask({title:novo?"Novo cartão":"Editar cartão",html:html,buttons:bts});
 if(v==="del"){const n=D.compras.filter(c=>c.cartao===cc.id).length;const ok=await ask({title:"Excluir cartão?",html:'<p>O cartão “'+esc(cc.nome)+'”'+(n?' e as suas '+pl(n,"compra","compras")+' serão apagados.':' será apagado.')+' Os lançamentos de pagamento já feitos continuam em Lançamentos.</p>',buttons:[{v:true,label:"Excluir",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;
  D.compras=D.compras.filter(c=>c.cartao!==cc.id);D.pagas=D.pagas.filter(p=>p.cartao!==cc.id);D.cartoes=D.cartoes.filter(c=>c.id!==cc.id);CS={cc:null,ref:null};await save();toast("Cartão excluído.");render();return}
 if(v!=="ok"||!out)return;
 if(novo){const c=Object.assign({id:"k"+uid()},out);D.cartoes.push(c);CS={cc:c.id,ref:null};await save();toast("Cartão cadastrado.")}
 else{Object.assign(cc,out);CS.ref=null;await save();toast("Cartão atualizado.")}
 if(view==="cartao")render()}
function formCompra(cp){if(!D.cartoes.length){editarCartao(null);return}
 const ed=!!cp;const t=cp?Object.assign({},cp):{id:null,cartao:(CS.cc&&ccById(CS.cc))?CS.cc:D.cartoes[0].id,valor:0,data:hoje(),cat:null,parc:1,desc:""};
 const ler=()=>{const v=$("#cp-valor");if(!v)return;t.valor=parseVal(v.value);t.data=$("#cp-data").value||t.data;t.desc=$("#cp-desc").value.trim();t.parc=parseInt($("#cp-parc").value,10)||1};
 const prev=()=>{ler();const cc=ccById(t.cartao),pv=$("#cp-prev");if(!pv||!cc)return;if(!validData(t.data)){pv.textContent="";return}
  const r0=refCompra(cc,t.data),v0=venceEm(cc,r0),n=t.parc||1;pv.textContent=(n>1&&t.valor?n+" parcelas de "+money(Math.floor(t.valor/n))+". A primeira":"Entra")+" na fatura que vence em "+brD(v0)+(n>1?" e a última na que vence em "+brD(venceEm(cc,refAdd(r0,n-1))):"")+"."};
 const draw=()=>{const cats=D.cats.filter(c=>c.tipo==="saida");if(!cats.some(c=>c.id===t.cat))t.cat=null;
  sheet('<h2>'+(ed?"Editar compra no cartão":"Nova compra no cartão")+'</h2>'+
  (D.cartoes.length>1?'<label class="f">Cartão</label><div class="chips" id="cp-cc">'+D.cartoes.map(c=>'<button type="button" data-k="'+c.id+'" class="'+(t.cartao===c.id?"on":"")+'">'+esc(c.nome)+'</button>').join("")+'</div>':'<p class="small">Cartão: <b>'+esc(D.cartoes[0].nome)+'</b></p>')+
  '<label class="f" for="cp-valor">Valor total da compra</label><div class="valor"><span>R$</span><input id="cp-valor" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" value="'+fmtIn(t.valor)+'"></div>'+
  '<label class="f" for="cp-parc">Parcelas</label><select id="cp-parc">'+Array.from({length:24},(_,i)=>'<option value="'+(i+1)+'"'+((t.parc||1)===i+1?" selected":"")+'>'+(i?(i+1)+"x":"À vista (1x)")+'</option>').join("")+'</select>'+
  '<label class="f">Categoria</label><div class="chips" id="cp-cat">'+cats.map(c=>'<button type="button" data-c="'+c.id+'" class="'+(t.cat===c.id?"on":"")+'">'+esc(c.nome)+'</button>').join("")+'<button type="button" class="add" id="cp-novacat">+ Nova categoria</button></div>'+
  '<label class="f" for="cp-data">Data da compra</label><input type="date" id="cp-data" value="'+t.data+'">'+
  '<label class="f" for="cp-desc">Descrição (opcional)</label><input type="text" id="cp-desc" maxlength="80" value="'+esc(t.desc)+'">'+
  '<p class="small" id="cp-prev"></p>'+(ed?'<p class="small">Se alguma fatura desta compra já foi marcada como paga, ela continua paga. Confira o valor pago na aba Cartão.</p>':'')+
  '<div class="stick"><p class="err" id="cp-err"></p><button type="button" class="btn" id="cp-ok">Salvar</button></div><div class="acts">'+(ed?'<button type="button" class="btn ghost danger" id="cp-del">Excluir compra</button>':'')+'<button type="button" class="btn ghost" id="cp-x">Cancelar</button></div>');
  if(!ed&&!t.valor)setTimeout(()=>{const v=$("#cp-valor");v&&v.focus()},60);
  enterSalva(["cp-valor","cp-desc"],"cp-ok",()=>parseVal($("#cp-valor").value)>0&&!!t.cat);
  $$("#cp-cc button").forEach(b=>b.onclick=()=>{t.cartao=b.dataset.k;$$("#cp-cc button").forEach(x=>x.classList.toggle("on",x===b));prev()});
  $$("#cp-cat button[data-c]").forEach(b=>b.onclick=()=>{t.cat=b.dataset.c;$$("#cp-cat button").forEach(x=>x.classList.toggle("on",x===b))});
  $("#cp-valor").addEventListener("input",e=>{const c=e.target.value.replace(/[^\d,.]/g,"");if(c!==e.target.value)e.target.value=c;prev()});
  $("#cp-parc").onchange=prev;$("#cp-data").onchange=prev;prev();
  $("#cp-novacat").onclick=async()=>{ler();const c=await editarCat(null,"saida");if(c)t.cat=c.id;draw()};
  $("#cp-x").onclick=fecharSheet;
  const del=$("#cp-del");if(del)del.onclick=async()=>{const ok=await ask({title:"Excluir compra?",html:'<p>'+esc(t.desc||catNome(t.cat))+', '+money(t.valor)+' em '+brD(t.data)+'.</p>',buttons:[{v:true,label:"Excluir",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;D.compras=D.compras.filter(x=>x.id!==t.id);await save();fecharSheet();toast("Compra excluída.");render()};
  $("#cp-ok").onclick=async()=>{ler();const er=!t.valor?"Informe um valor maior que zero.":!t.cat?"Escolha uma categoria.":!validData(t.data)?"Escolha uma data válida.":!(t.parc>=1&&t.parc<=24)?"Parcelas: de 1 a 24.":t.valor<t.parc?"O valor é pequeno demais para essa quantidade de parcelas.":"";if(er){$("#cp-err").textContent=er;return}
   const rec={id:t.id||"p"+uid(),cartao:t.cartao,valor:t.valor,data:t.data,cat:t.cat,parc:t.parc,desc:t.desc};
   if(ed){const i=D.compras.findIndex(x=>x.id===t.id);D.compras[i]=rec}else D.compras.push(rec);
   CS.cc=rec.cartao;CS.ref=refCompra(ccById(rec.cartao),rec.data);await save();fecharSheet();toast(ed?"Compra atualizada.":"Compra salva no cartão.");if(view==="cartao")render();else go("cartao")}};
 draw()}
async function pagarFatura(cc,f){let dt=hoje(),lanc=true;
 const v=await ask({title:"Marcar fatura como paga?",html:'<p>'+esc(rotFat(f))+', no valor de <b>'+money(f.total)+'</b>.</p><label class="f" for="pf-data">Data do pagamento</label><input type="date" id="pf-data" value="'+hoje()+'"><label class="chk"><input type="checkbox" id="pf-lanc" checked> Lançar o pagamento como saída nesta data, separado por categoria</label><p class="small">Com esta opção, o valor entra no saldo do mês em que você pagou. As compras em si nunca entram no saldo, então nada é contado duas vezes.</p>',
  buttons:[{v:true,label:"Marcar como paga",check:m=>{const d=$("#pf-data",m).value;if(!validData(d))return "Escolha uma data válida.";dt=d;lanc=$("#pf-lanc",m).checked;return ""}},{v:false,label:"Cancelar",cls:"ghost"}]});
 if(!v)return;const p={id:"f"+uid(),cartao:cc.id,ref:f.ref,data:dt,valor:f.total,tx:[]};
 if(lanc){const por={};f.itens.forEach(it=>{por[it.cp.cat]=(por[it.cp.cat]||0)+it.valor});
  Object.keys(por).forEach(cat=>{const x={id:uid(),tipo:"saida",valor:por[cat],cat:cat,data:dt,desc:"Fatura "+cc.nome+" ("+refRot(refDe(f.vence))+")",pag:"Cartão",fat:p.id};D.tx.push(x);p.tx.push(x.id)})}
 D.pagas.push(p);await save();toast(lanc?"Fatura paga e lançada como saída.":"Fatura marcada como paga.");render()}
async function despagarFatura(f){const p=f.paga;if(!p)return;const n=D.tx.filter(x=>x.fat===p.id||(p.tx||[]).indexOf(x.id)>=0).length;
 const ok=await ask({title:"Desfazer pagamento?",html:'<p>A fatura volta a ficar em aberto.'+(n?' '+pl(n,"lançamento de pagamento","lançamentos de pagamento")+' em Lançamentos '+(n===1?"será apagado":"serão apagados")+'.':'')+'</p>',buttons:[{v:true,label:"Desfazer",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;
 D.tx=D.tx.filter(x=>!(x.fat===p.id||(p.tx||[]).indexOf(x.id)>=0));D.pagas=D.pagas.filter(x=>x.id!==p.id);await save();toast("Pagamento desfeito.");render()}

/* ---------- investimentos ---------- */
const TIPOS_INV=["Caixinha Nubank","CDB","Tesouro Direto","LCI/LCA","Outro"];
/* Dias úteis aproximados: segunda a sexta, sem feriados. Conta os dias depois de a até b, inclusive. */
function duteis(a,b){if(b<=a)return 0;const n=diff(a,b),w=Math.floor(n/7),dA=pd(a).getDay();let d=w*5;for(let i=1;i<=n%7;i++){const wd=(dA+w*7+i)%7;if(wd!==0&&wd!==6)d++}return d}
const aliqIR=dias=>dias<=180?22.5:dias<=360?20:dias<=720?17.5:15;
const isentoIR=v=>v.tipo==="LCI/LCA"||v.isento===true;
const nomeInv=v=>v.nome||(v.tipo==="Outro"?"Investimento":v.tipo);
function parseNum(s){s=String(s==null?"":s).trim().replace(/\s|%/g,"");if(!s)return NaN;if(s.indexOf(",")>=0)s=s.replace(/\./g,"").replace(",",".");const n=parseFloat(s);return /^\d+(\.\d+)?$/.test(s)&&isFinite(n)?n:NaN}
const fmtNum=n=>n==null||!isFinite(n)?"":n.toLocaleString("pt-BR",{maximumFractionDigits:4});
function eventosInv(v,ate){return [{id:"ini",tipo:"aporte",data:v.inicio,valor:v.valor}].concat(v.movs||[]).filter(e=>e.data<=ate).sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:(a.tipo===b.tipo?0:a.tipo==="aporte"?-1:1))}
function calcInv(v,ate){ate=ate||hoje();const ev=eventosInv(v,ate);let aportes=0,resg=0;ev.forEach(e=>e.tipo==="aporte"?aportes+=e.valor:resg+=e.valor);
 const aplicado=aportes-resg,base={modo:v.modo,aportes:aportes,resg:resg,aplicado:aplicado,ir:0,aliq:0,du:duteis(v.inicio,ate),ate:ate,isento:isentoIR(v)};
 const fim=o=>{o.lucro=o.bruto-o.aplicado;o.liquido=o.bruto-o.ir;o.lucroLiq=o.liquido-o.aplicado;o.pct=o.aplicado>0?o.lucro/o.aplicado*100:0;return o};
 if(v.inicio>ate)return fim(Object.assign(base,{bruto:0,futuro:true}));
 if(v.modo==="manual"){const a=v.atual;const ult=ev.length?ev[ev.length-1].data:v.inicio;
  return fim(Object.assign(base,{bruto:a?a.valor:aplicado,data:a?a.data:null,semValor:!a,desatualizado:!!(a&&ult>a.data)}))}
 if(!(v.cdi>0)||!(v.pcdi>0))return fim(Object.assign(base,{bruto:aplicado,semTaxa:true}));
 const fd=1+(Math.pow(1+v.cdi/100,1/252)-1)*v.pcdi/100;let lotes=[],t=null;
 /* Taxa por faixa (opcional): a parte do saldo até faixaLim rende faixaPcdi% do CDI; o que passar disso rende pcdi% do CDI.
    O saldo rende como um todo, então o juro de cada dia útil é dividido entre os aportes na proporção do valor de cada um. */
 const faixa=v.faixaLim>0&&v.faixaPcdi>0,rd=1+(Math.pow(1+v.cdi/100,1/252)-1),rA=(rd-1)*v.faixaPcdi/100,rB=(rd-1)*v.pcdi/100;
 const avanca=d=>{if(t){const du=duteis(t,d);if(du>0){if(!faixa){const f=Math.pow(fd,du);lotes.forEach(l=>l.v*=f)}
   else for(let k=0;k<du;k++){let B=0;lotes.forEach(l=>B+=l.v);if(B<=0)break;const j=B<=v.faixaLim?B*rA:v.faixaLim*rA+(B-v.faixaLim)*rB,f=1+j/B;lotes.forEach(l=>l.v*=f)}}}t=d};
 ev.forEach(e=>{avanca(e.data);if(e.tipo==="aporte")lotes.push({data:e.data,p:e.valor,v:e.valor});
  else{let w=e.valor;for(const l of lotes){if(w<=0)break;const tira=Math.min(w,l.v),fr=l.v>0?tira/l.v:0;l.p-=l.p*fr;l.v-=tira;w-=tira}lotes=lotes.filter(l=>l.v>0.5)}});
 avanca(ate);let bruto=0,ir=0;lotes.forEach(l=>{bruto+=l.v;const g=l.v-l.p;if(g>0&&!isentoIR(v))ir+=g*aliqIR(diff(l.data,ate))/100});
 const al=lotes.length&&!isentoIR(v)?aliqIR(diff(lotes[0].data,ate)):0;
 return fim(Object.assign(base,{bruto:Math.round(bruto),ir:Math.round(ir),aliq:al,lotes:lotes.length}))}
function invTotais(){const L=D.invest.map(v=>({v:v,c:calcInv(v)}));const T={aplicado:0,bruto:0,ir:0,liquido:0,lucro:0,porTipo:{},L:L};
 L.forEach(x=>{T.aplicado+=x.c.aplicado;T.bruto+=x.c.bruto;T.ir+=x.c.ir;T.liquido+=x.c.liquido;T.lucro+=x.c.lucro;T.porTipo[x.v.tipo]=(T.porTipo[x.v.tipo]||0)+x.c.bruto});return T}
const CORINV={"Caixinha Nubank":"#9E3B24","CDB":"#A88655","Tesouro Direto":"#17140F","LCI/LCA":"#8C857A","Outro":"#C47A4E"};
function linhaInv(k,v,id){return '<tr'+(id?' id="'+id+'"':'')+'><td>'+k+'</td><td class="r">'+v+'</td></tr>'}
function vInvest(m){let h=stripHtml()+'<h2>Investimentos</h2>';
 if(!D.invest.length){m.innerHTML=h+'<div class="card" id="iv-vazio"><p class="lab">Comece por aqui</p><h3>Cadastre uma aplicação</h3><p>Caixinha do Nubank, CDB, Tesouro Direto, LCI/LCA ou outro. Escolha se o rendimento é calculado pelo CDI ou se você informa o valor atual.</p><p class="small">O valor aplicado sai do saldo do mês da aplicação, sem contar como gasto. Se o dinheiro já estava investido antes, marque “Já estava investido”.</p><button type="button" class="btn" id="iv-novo">Nova aplicação</button></div>';$("#iv-novo").onclick=()=>formInv(null);return}
 const T=invTotais();
 h+='<div class="kpis"><div class="kpi"><span>Total aplicado</span><b id="iv-aplic" data-c="'+T.aplicado+'">'+money(T.aplicado)+'</b></div><div class="kpi"><span>Valor atual</span><b id="iv-bruto" data-c="'+T.bruto+'">'+money(T.bruto)+'</b></div><div class="kpi"><span>Lucro</span><b id="iv-lucro" data-c="'+T.lucro+'" class="'+(T.lucro<0?"neg":"")+'">'+money(T.lucro)+'</b></div><div class="kpi dark"><span>Líquido estimado</span><b id="iv-liq" data-c="'+T.liquido+'">'+money(T.liquido)+'</b></div></div>';
 h+='<p class="small">Posição em '+brD(hoje())+'. '+(T.ir?'IR estimado: '+money(T.ir)+'. ':'')+'Os valores calculados pelo CDI são estimativas.</p>';
 const tipos=TIPOS_INV.filter(t=>T.porTipo[t]>0);
 if(tipos.length){const itens=tipos.map(t=>({nome:t,v:T.porTipo[t],cor:CORINV[t]}));const mx=Math.max(1,...itens.map(x=>x.v));
  h+='<div class="card tab"><p class="lab">Por tipo</p><h3>Onde está o dinheiro</h3><div class="chart">'+chRosca(itens,T.bruto,"INVESTIDO","Investimentos por tipo")+'</div><div class="bars" id="iv-tipos">'+itens.map(x=>'<div class="br" data-c="'+x.v+'"><div class="bh"><span><i class="sw" style="background:'+x.cor+'"></i>'+esc(x.nome)+'</span><b>'+money(x.v)+'</b></div><div class="bt"><i style="width:'+Math.max(1.5,x.v/mx*100).toFixed(1)+'%;background:'+x.cor+'"></i></div><div class="bs">'+pct(x.v,T.bruto)+' do total</div></div>').join("")+'</div></div>'}
 h+='<button type="button" class="btn ox" id="iv-novo" style="margin-bottom:14px">Nova aplicação</button>';
 porLancamento(T.L,x=>criadoEm(x.v.id,"i")).forEach(({v,c})=>{const cdi=v.modo==="cdi";
  h+='<div class="card iv" data-id="'+v.id+'" data-bruto="'+c.bruto+'" data-ir="'+c.ir+'" data-liq="'+c.liquido+'" data-lucro="'+c.lucro+'" data-aplic="'+c.aplicado+'"><p class="lab">'+esc(v.tipo)+' · '+(cdi?"pelo CDI":"lucro informado")+'</p><h3>'+esc(nomeInv(v))+'</h3><table>';
  h+=linhaInv("Aplicado"+(c.resg||c.aportes!==v.valor?' <span class="small">(aportes menos resgates)</span>':''),money(c.aplicado));
  if(c.futuro)h+=linhaInv("Começa em",brD(v.inicio));
  else if(cdi){h+=linhaInv("Valor bruto estimado",money(c.bruto))+linhaInv("Lucro bruto",money(c.lucro))+linhaInv(c.isento?"IR":"IR estimado ("+fp(c.aliq)+")",c.isento?"isento":money(c.ir))+linhaInv("<b>Valor líquido estimado</b>","<b>"+money(c.liquido)+"</b>")}
  else{h+=linhaInv("Valor atual"+(c.data?' <span class="small">(em '+brD(c.data)+')</span>':''),c.semValor?"não informado":money(c.bruto))+linhaInv("Lucro",money(c.lucro))+linhaInv("Ganho",c.aplicado>0?(c.pct>0?"+":"")+fp(c.pct):"sem valor aplicado")}
  h+='</table>';
  if(cdi)h+='<p class="small" style="margin-top:8px">'+(c.semTaxa?'<span class="gwarn">Informe a taxa CDI em Editar para calcular o rendimento.</span>':(v.faixaLim>0&&v.faixaPcdi>0?fmtNum(v.faixaPcdi)+'% do CDI até '+money(v.faixaLim)+' e '+fmtNum(v.pcdi)+'% do CDI acima disso':fmtNum(v.pcdi)+'% do CDI')+', com CDI de '+fmtNum(v.cdi)+'% ao ano. '+pl(c.du,"dia útil","dias úteis")+' desde '+brD(v.inicio)+'. Estimativa.')+'</p>';
  else if(c.semValor)h+='<p class="small gwarn" style="margin-top:8px">Toque em “Atualizar valor” para informar quanto a aplicação vale hoje.</p>';
  else if(c.desatualizado)h+='<p class="small gwarn" style="margin-top:8px">Houve aporte ou resgate depois da última atualização. Atualize o valor.</p>';
  if((v.movs||[]).length)h+='<p class="lab" style="margin-top:10px">Aportes e resgates</p>'+porLancamento(v.movs,x=>criadoEm(x.id,"m"),(a,b)=>a.data<b.data?1:a.data>b.data?-1:0).map(x=>swWrap("mv",x.id,'<div class="tx" style="cursor:default;min-height:48px;padding:8px 2px" data-mvr="'+x.id+'"><span class="m"><b>'+(x.tipo==="aporte"?"Aporte":"Resgate")+' · '+money(x.valor)+'</b><span>'+brD(x.data)+(x.fora?' · fora do saldo':'')+'</span></span><button type="button" class="btn ghost sm danger" data-xm="'+x.id+'" data-iv="'+v.id+'" aria-label="Excluir movimento">Excluir</button></div>',v.id)).join("")+htmlDicaArr(true);
  h+='<div class="two" style="margin-top:12px"><button type="button" class="btn sm" data-mov="'+v.id+'" style="width:100%">Aporte ou resgate</button><button type="button" class="btn ghost sm" data-ei="'+v.id+'" style="width:100%">Editar</button></div>'+(cdi?'':'<button type="button" class="btn ghost sm" data-at="'+v.id+'" style="width:100%;margin-top:10px">Atualizar valor</button>')+'</div>'});
 h+=htmlComoLerInv();
 m.innerHTML=h;
 $("#iv-novo").onclick=()=>formInv(null);
 const byId=id=>D.invest.find(x=>x.id===id);
 $$("[data-ei]",m).forEach(b=>b.onclick=()=>formInv(byId(b.dataset.ei)));
 $$("[data-mov]",m).forEach(b=>b.onclick=()=>formMov(byId(b.dataset.mov)));
 $$("[data-at]",m).forEach(b=>b.onclick=()=>atualizarValor(byId(b.dataset.at)));
 $$("[data-xm]",m).forEach(b=>b.onclick=async()=>{const v=byId(b.dataset.iv);const ok=await ask({title:"Excluir movimento?",html:'<p>O cálculo da aplicação será refeito sem ele.</p>',buttons:[{v:true,label:"Excluir",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;v.movs=v.movs.filter(x=>x.id!==b.dataset.xm);await save();render()})}
function htmlComoLerInv(){return '<div class="card notas" id="iv-como"><p class="lab">Como ler</p><ul class="frases"><li>No modo “pelo CDI”, o rendimento é uma estimativa: juros compostos por dia útil, com 252 dias úteis por ano, usando a taxa CDI que você digitou para todo o período.</li><li>Os dias úteis são aproximados: contamos de segunda a sexta, sem descontar feriados. O valor real pode ficar um pouco diferente do extrato.</li><li>O IR segue a tabela regressiva sobre o lucro de cada aporte: até 180 dias, 22,5%; de 181 a 360 dias, 20%; de 361 a 720 dias, 17,5%; acima de 720 dias, 15%. LCI e LCA são isentas.</li><li>Não calculamos IOF (resgates com menos de 30 dias) nem taxas, como a de custódia do Tesouro Direto.</li><li>Para Tesouro prefixado ou IPCA, ações e fundos, use “lucro informado” e atualize o valor de vez em quando.</li><li>A taxa CDI não é buscada na internet. Confira a taxa atual no site da B3 (taxa DI) ou do Banco Central e atualize em Editar quando ela mudar.</li><li>Cada aplicação e cada aporte saem do saldo do mês da data em que foram feitos. Cada resgate volta para o saldo do mês em que saiu. Isso é uma transferência: não conta como gasto nem aparece nas categorias.</li><li>O rendimento só entra no saldo quando você faz o resgate.</li><li>Se você usa esta aba, não lance a mesma aplicação também como saída na categoria Reserva e investimentos, para não contar duas vezes.</li></ul></div>'}
function formInv(iv){const ed=!!iv;const t=iv?JSON.parse(JSON.stringify(iv)):{id:null,tipo:"Caixinha Nubank",nome:"",modo:"cdi",inicio:hoje(),valor:0,pcdi:100,cdi:D.prefs.cdi||null,isento:false,jaInv:false,movs:[],atual:null};
 let inf="valor";let atualTxt=t.atual?fmtIn(t.atual.valor):"",atualData=t.atual?t.atual.data:hoje(),pcdiTxt=t.pcdi?fmtNum(t.pcdi):"",cdiTxt=t.cdi?fmtNum(t.cdi):"",fxLimTxt=t.faixaLim?fmtIn(t.faixaLim):"",fxPTxt=t.faixaPcdi?fmtNum(t.faixaPcdi):"";
 const ler=()=>{const g=id=>$("#"+id);if(!g("iv-valor"))return;t.valor=parseVal(g("iv-valor").value);t.nome=g("iv-nome").value.trim();t.inicio=g("iv-inicio").value||t.inicio;
  if(g("iv-pcdi")){pcdiTxt=g("iv-pcdi").value;cdiTxt=g("iv-cdi").value}if(g("iv-fx-lim")){fxLimTxt=g("iv-fx-lim").value;fxPTxt=g("iv-fx-p").value}if(g("iv-atual")){atualTxt=g("iv-atual").value;atualData=g("iv-atual-data").value||atualData}const is=g("iv-isento");if(is)t.isento=is.checked;t.jaInv=g("iv-ja").checked};
 const draw=()=>{const cdi=t.modo==="cdi";
  sheet('<h2>'+(ed?"Editar aplicação":"Nova aplicação")+'</h2>'+
  '<label class="f">Tipo</label><div class="chips" id="iv-tipo">'+TIPOS_INV.map(x=>'<button type="button" data-t="'+x+'" class="'+(t.tipo===x?"on":"")+'">'+x+'</button>').join("")+'</div>'+
  '<label class="f" for="iv-nome">Nome'+(t.tipo==="Outro"?'':' (opcional)')+'</label><input type="text" id="iv-nome" maxlength="40" placeholder="Ex.: Reserva de emergência" value="'+esc(t.nome)+'">'+
  '<label class="f">Como calcular o rendimento</label><div class="seg" id="iv-modo"><button type="button" data-m="cdi" class="'+(cdi?"on":"")+'">Pelo CDI</button><button type="button" data-m="manual" class="'+(!cdi?"on":"")+'">Lucro informado</button></div>'+
  '<label class="f" for="iv-valor">Valor aplicado no início</label><div class="valor"><span>R$</span><input id="iv-valor" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" value="'+fmtIn(t.valor)+'"></div>'+
  '<label class="f" for="iv-inicio">Data da aplicação</label><input type="date" id="iv-inicio" value="'+t.inicio+'">'+
  '<label class="chk"><input type="checkbox" id="iv-ja"'+(t.jaInv?" checked":"")+'> Já estava investido (não descontar do saldo)</label><p class="small">Sem esta opção, o valor aplicado sai do saldo do mês da data da aplicação. Marque se o dinheiro já estava investido antes de você usar a Carteira.</p>'+
  (cdi?'<div class="two"><div><label class="f" for="iv-pcdi">% do CDI</label><input type="text" id="iv-pcdi" inputmode="decimal" autocomplete="off" placeholder="Ex.: 100" value="'+esc(pcdiTxt)+'"></div><div><label class="f" for="iv-cdi">Taxa CDI ao ano (%)</label><input type="text" id="iv-cdi" inputmode="decimal" autocomplete="off" placeholder="Digite a taxa" value="'+esc(cdiTxt)+'"></div></div><p class="small">A taxa CDI muda com o tempo e não é buscada na internet. Confira a taxa atual no site da B3 (taxa DI) ou do Banco Central e digite aqui.'+(t.tipo==="Caixinha Nubank"?' A Caixinha do Nubank costuma render 100% do CDI. Confira no app do banco.':'')+'</p>'+
  '<div class="fx" id="iv-fx"><p class="lab">Taxa maior até um limite (opcional)</p>'+(t.tipo==="Caixinha Nubank"?'<div class="chips" style="margin-bottom:10px"><button type="button" class="add" id="iv-turbo">Turbo (120% até R$ 10 mil)</button></div>':'')+
  '<div class="two"><div><label class="f" for="iv-fx-lim">Taxa maior até (R$)</label><input type="text" id="iv-fx-lim" inputmode="decimal" autocomplete="off" placeholder="Ex.: 10.000,00" value="'+esc(fxLimTxt)+'"></div><div><label class="f" for="iv-fx-p">% do CDI até o limite</label><input type="text" id="iv-fx-p" inputmode="decimal" autocomplete="off" placeholder="Ex.: 120" value="'+esc(fxPTxt)+'"></div></div>'+
  '<p class="small">Use se a aplicação rende mais até certo valor, como as caixinhas Turbo do Nubank. O "% do CDI" acima passa a valer para a parte que passar do limite. Deixe os dois campos vazios para usar uma taxa só.</p></div>'
  :'<label class="f">Informar</label><div class="seg" id="iv-inf"><button type="button" data-i="valor" class="'+(inf==="valor"?"on":"")+'">Valor atual</button><button type="button" data-i="lucro" class="'+(inf==="lucro"?"on":"")+'">Lucro até agora</button></div><div class="two"><div><label class="f" for="iv-atual">'+(inf==="valor"?"Valor atual (R$)":"Lucro (R$)")+'</label><input type="text" id="iv-atual" inputmode="decimal" autocomplete="off" placeholder="0,00" value="'+esc(atualTxt)+'"></div><div><label class="f" for="iv-atual-data">Atualizado em</label><input type="date" id="iv-atual-data" value="'+atualData+'"></div></div><p class="small">Deixe vazio se ainda não souber. Dá para atualizar depois.</p>')+
  (t.tipo==="LCI/LCA"?'<p class="small">LCI e LCA são isentas de IR.</p>':t.tipo==="Outro"?'<label class="chk"><input type="checkbox" id="iv-isento"'+(t.isento?" checked":"")+'> Isento de IR</label>':'')+
  '<div class="stick"><p class="err" id="iv-err"></p><button type="button" class="btn" id="iv-ok">Salvar</button></div><div class="acts">'+(ed?'<button type="button" class="btn ghost danger" id="iv-del">Excluir aplicação</button>':'')+'<button type="button" class="btn ghost" id="iv-x">Cancelar</button></div>');
  $$("#iv-tipo button").forEach(b=>b.onclick=()=>{ler();const ant=t.tipo;t.tipo=b.dataset.t;if(t.tipo==="Caixinha Nubank"&&!pcdiTxt)pcdiTxt="100";if(ant==="Caixinha Nubank"&&t.tipo!==ant&&pcdiTxt==="100"&&!ed)pcdiTxt="";draw()});
  $$("#iv-modo button").forEach(b=>b.onclick=()=>{ler();t.modo=b.dataset.m;draw()});
  enterSalva(["iv-valor","iv-nome","iv-pcdi","iv-cdi","iv-fx-lim","iv-fx-p","iv-atual"],"iv-ok",()=>parseVal($("#iv-valor").value)>0&&(t.modo!=="cdi"||!!($("#iv-cdi").value.trim()&&$("#iv-pcdi").value.trim())));
  $$("#iv-inf button").forEach(b=>b.onclick=()=>{ler();inf=b.dataset.i;draw()});
  ["iv-valor","iv-atual","iv-fx-lim"].forEach(id=>{const e=$("#"+id);if(e)e.addEventListener("input",ev=>{const c=ev.target.value.replace(id==="iv-atual"?/[^\d,.\-]/g:/[^\d,.]/g,"");if(c!==ev.target.value)ev.target.value=c})});
  const tb=$("#iv-turbo");if(tb)tb.onclick=()=>{ler();fxLimTxt="10.000,00";fxPTxt="120";if(!pcdiTxt.trim()||pcdiTxt.trim()==="120")pcdiTxt="100";draw()};
  $("#iv-x").onclick=fecharSheet;
  const del=$("#iv-del");if(del)del.onclick=async()=>{const ok=await ask({title:"Excluir aplicação?",html:'<p>'+esc(nomeInv(t))+' e os seus aportes e resgates serão apagados.</p>',buttons:[{v:true,label:"Excluir",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;D.invest=D.invest.filter(x=>x.id!==t.id);await save();fecharSheet();toast("Aplicação excluída.");render()};
  $("#iv-ok").onclick=async()=>{ler();const E=m=>{$("#iv-err").textContent=m};
   if(t.tipo==="Outro"&&t.nome.length<2)return E("Escreva o nome do investimento.");
   if(!t.valor)return E("Informe o valor aplicado.");if(!validData(t.inicio))return E("Escolha uma data válida.");
   const rec={id:t.id||"i"+uid(),tipo:t.tipo,nome:t.nome.slice(0,40),modo:t.modo,inicio:t.inicio,valor:t.valor,pcdi:t.pcdi||null,cdi:t.cdi||null,isento:t.tipo==="Outro"?!!t.isento:t.tipo==="LCI/LCA",movs:t.movs||[],atual:t.atual||null,jaInv:!!t.jaInv};
   if(t.modo==="cdi"){if(!pcdiTxt.trim()&&(fxLimTxt.trim()||fxPTxt.trim()))pcdiTxt="100";const a=parseNum(pcdiTxt),b=parseNum(cdiTxt);if(!(a>0&&a<=500))return E("% do CDI: use um número entre 1 e 500. Ex.: 100.");if(cdiTxt.trim()&&!(b>0&&b<100))return E("Taxa CDI: use um número entre 0 e 100, em % ao ano.");if(!cdiTxt.trim())return E("Digite a taxa CDI ao ano.");rec.pcdi=a;rec.cdi=b;D.prefs.cdi=b;
    const fl=fxLimTxt.trim(),fp2=fxPTxt.trim();
    if(fl||fp2){const lv=parseVal(fl),pv=parseNum(fp2);if(!lv)return E("Taxa maior até: informe o limite em reais. Ex.: 10.000,00.");if(!(pv>0&&pv<=500))return E("% do CDI até o limite: use um número entre 1 e 500. Ex.: 120.");rec.faixaLim=lv;rec.faixaPcdi=pv}}
   else if(atualTxt.trim()){const neg=/^\s*-/.test(atualTxt);let x=parseVal(atualTxt);if(neg)x=-x;if(!x&&!/^[\s0,.\-]+$/.test(atualTxt))return E("Informe um valor válido ou deixe vazio.");if(!validData(atualData))return E("Escolha a data da atualização.");
    const ap=calcInv(Object.assign({},rec,{modo:"manual",atual:null}),atualData).aplicado;const val=inf==="lucro"?ap+x:x;if(val<0)return E("O valor atual não pode ser negativo.");rec.atual={valor:val,data:atualData}}
   else rec.atual=null;
   if(ed){const i=D.invest.findIndex(x=>x.id===t.id);D.invest[i]=rec}else{D.invest.push(rec);if(rec.inicio<=hoje())mcGuardou(rec.valor)}
   await save();fecharSheet();toast(ed?"Aplicação atualizada.":"Aplicação salva.");if(view==="invest")render();else go("invest")}};
 draw()}
async function formMov(v){let out=null;
 const r=await ask({title:"Aporte ou resgate",html:'<p class="small">'+esc(nomeInv(v))+'</p><div class="seg" id="mv-tipo"><button type="button" data-t="aporte" class="on">Aporte</button><button type="button" data-t="resgate">Resgate</button></div><label class="f" for="mv-valor">Valor (R$)</label><input type="text" id="mv-valor" inputmode="decimal" autocomplete="off" placeholder="0,00"><label class="f" for="mv-data">Data</label><input type="date" id="mv-data" value="'+hoje()+'"><label class="chk"><input type="checkbox" id="mv-fora"> Não mexer no saldo do mês</label><p class="small">O aporte sai do saldo do mês e o resgate volta para ele, sem contar como gasto. Marque a opção acima só para registrar algo que já aconteceu antes de usar a Carteira. No resgate, informe o valor que saiu da aplicação.</p>',
  buttons:[{v:true,label:"Salvar",check:m=>{const tp=$("#mv-tipo button.on",m).dataset.t,val=parseVal($("#mv-valor",m).value),d=$("#mv-data",m).value;if(!val)return "Informe um valor maior que zero.";if(!validData(d))return "Escolha uma data válida.";if(d<v.inicio)return "A data precisa ser depois do início da aplicação ("+brD(v.inicio)+").";
   if(tp==="resgate"){const c=calcInv(v,d);const disp=c.bruto;if(val>disp+1)return "O resgate é maior do que o valor disponível na data ("+money(disp)+")."}
   out={id:"m"+uid(),tipo:tp,data:d,valor:val};if($("#mv-fora",m).checked)out.fora=true;return ""}},{v:false,label:"Cancelar",cls:"ghost"}]});
  if(!r||!out)return;v.movs=(v.movs||[]).concat([out]);if(out.tipo==="aporte"&&out.data<=hoje())mcGuardou(out.valor);await save();toast(out.tipo==="aporte"?"Aporte salvo.":"Resgate salvo.");render()}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("#mv-tipo button");if(!b)return;$$("#mv-tipo button").forEach(x=>x.classList.toggle("on",x===b))});
async function atualizarValor(v){let out=null;const c=calcInv(v);
 const r=await ask({title:"Atualizar valor",html:'<p class="small">'+esc(nomeInv(v))+'. Aplicado: '+money(c.aplicado)+'.</p><label class="f" for="av-valor">Quanto vale hoje (R$)</label><input type="text" id="av-valor" inputmode="decimal" autocomplete="off" placeholder="0,00" value="'+(v.atual?fmtIn(v.atual.valor):"")+'"><label class="f" for="av-data">Data</label><input type="date" id="av-data" value="'+hoje()+'"><p class="small">Copie o valor do app ou do extrato do banco.</p>',
  buttons:[{v:true,label:"Salvar",check:m=>{const val=parseVal($("#av-valor",m).value),d=$("#av-data",m).value;if(!val&&!/^\s*0*([,.]0*)?\s*$/.test($("#av-valor",m).value))return "Informe um valor válido.";if(!validData(d))return "Escolha uma data válida.";out={valor:val,data:d};return ""}},{v:false,label:"Cancelar",cls:"ghost"}]});
 if(!r||!out)return;v.atual=out;await save();toast("Valor atualizado.");render()}

/* ---------- blocos novos no resumo ---------- */
function cartaoNoPeriodo(p){const comp=D.compras.filter(c=>c.data>=p.ini&&c.data<=p.fim);const lt=D.tx.filter(x=>gastoCartao(x)&&x.data>=p.ini&&x.data<=p.fim);const tot=comp.reduce((t,c)=>t+c.valor,0)+lt.reduce((t,x)=>t+x.valor,0);
 const porCat={};comp.forEach(c=>porCat[c.cat]=(porCat[c.cat]||0)+c.valor);lt.forEach(x=>porCat[x.cat]=(porCat[x.cat]||0)+x.valor);const venc=[];
 D.cartoes.forEach(cc=>Object.values(faturasDe(cc)).forEach(f=>{if(f.total&&f.vence>=p.ini&&f.vence<=p.fim)venc.push(f)}));venc.sort((a,b)=>a.vence<b.vence?-1:1);return{comp:comp,lt:lt,tot:tot,venc:venc,porCat:porCat}}
function htmlGastosCartaoCat(c){const ids=Object.keys(c.porCat).sort((x,y)=>c.porCat[y]-c.porCat[x]);if(!ids.length)return "";
 return '<p class="lab" style="margin-top:12px">Gastos no cartão por categoria</p><table id="t-cartao-cat"><thead><tr><th>Categoria</th><th class="r">Valor</th><th class="r">%</th></tr></thead><tbody>'+ids.map(id=>'<tr><td>'+esc(catNome(id))+'</td><td class="r">'+money(c.porCat[id])+'</td><td class="r">'+pct(c.porCat[id],c.tot)+'</td></tr>').join("")+'</tbody></table>'}
function htmlCartaoResumo(p){const c=cartaoNoPeriodo(p);if(!D.cartoes.length&&!c.lt.length)return "";const T=cartaoTotais();
 let h='<div class="card tab" id="c-cartao"><p class="lab">Cartão de crédito</p><h3>Fora do saldo do período</h3><p>Compras no cartão feitas neste período: <b id="c-cartao-comp" data-c="'+c.tot+'">'+money(c.tot)+'</b>'+(c.comp.length?' ('+pl(c.comp.length+c.lt.length,"compra","compras")+', pelo valor total'+(c.lt.length?', sendo '+c.lt.length+' de Lançamentos com forma Cartão':'')+')':'')+'.</p>';
 if(c.venc.length)h+='<table id="t-fat"><thead><tr><th>Fatura</th><th class="r">Valor</th></tr></thead><tbody>'+c.venc.map(f=>'<tr><td>'+esc(f.cc.nome)+', vence em '+brD(f.vence)+'<br><span class="small">'+STF[statusFat(f)]+'</span></td><td class="r">'+money(f.total)+'</td></tr>').join("")+'</tbody></table>';
 else if(D.cartoes.length)h+='<p class="small">Nenhuma fatura vence neste período.</p>';
 if(T.semCartao)h+='<p class="small">Gastos lançados com forma Cartão, sem cartão cadastrado: '+money(T.semCartao)+'.</p>';
 h+=htmlGastosCartaoCat(c);
 h+='<p class="small" style="margin-top:8px">A pagar no mês que vem: <b>'+money(T.mqv)+'</b>. Em aberto no total: '+money(T.aberto)+'. As compras no cartão não entram nas saídas nem no saldo acima. Só o pagamento da fatura, quando lançado, entra como saída.</p></div>';return h}
function htmlFaturasComp(){const T=cartaoTotais();if(!T.lista.length&&!T.semCartao&&!recCartao().length)return "";
 return '<p style="margin-top:12px">Faturas do cartão em aberto: <b>'+money(T.aberto)+'</b>'+(T.mqv?', sendo <b>'+money(T.mqv)+'</b> a pagar no mês que vem':'')+'.</p>'+(T.lista.length?'<table id="t-comp-fat"><thead><tr><th>Fatura do cartão</th><th class="r">Valor</th></tr></thead><tbody>'+T.lista.slice(0,24).map(f=>{const pc=f.itens.filter(i=>i.n>1).length;return '<tr><td>'+esc(f.cc.nome)+', vence em '+brD(f.vence)+'<br><span class="small">'+STF[statusFat(f)]+(pc?' · '+pl(pc,"parcela","parcelas"):'')+'</span></td><td class="r">'+money(f.total)+'</td></tr>'}).join("")+'</tbody></table>':'')+(T.semCartao?'<p class="small">Gastos lançados com forma Cartão, sem cartão cadastrado: <b>'+money(T.semCartao)+'</b>.</p>':'')+(recCartao().length?'<p class="small">Repetições no cartão: '+recCartao().map(r=>esc(r.desc||catNome(r.cat))+' '+money(r.valor)+(r.freq==="mensal"?" todo mês":" toda semana")).join("; ")+'. Entram nas faturas e não no saldo.</p>':'')}
function htmlInvResumo(){if(!D.invest.length)return "";const T=invTotais();
 return '<div class="card tab" id="c-inv"><p class="lab">Investimentos</p><h3>Posição em '+brD(hoje())+'</h3><table id="t-inv"><thead><tr><th>Aplicação</th><th class="r">Atual</th><th class="r">Lucro</th></tr></thead><tbody>'+T.L.map(({v,c})=>'<tr><td>'+esc(nomeInv(v))+'<br><span class="small">'+esc(v.tipo)+' · aplicado '+money(c.aplicado)+(v.modo==="cdi"?' · estimativa':'')+'</span></td><td class="r">'+money(c.bruto)+'</td><td class="r">'+money(c.lucro)+'</td></tr>').join("")+'</tbody></table><p class="small" style="margin-top:8px">Total aplicado '+money(T.aplicado)+', valor atual '+money(T.bruto)+', lucro '+money(T.lucro)+(T.ir?', IR estimado '+money(T.ir)+', líquido estimado '+money(T.liquido):'')+'. A posição não muda com o período escolhido.</p></div>'}
function textoExtras(p){const L=[];
 {const c=cartaoNoPeriodo(p),T=cartaoTotais();if(D.cartoes.length||c.lt.length){L.push("");L.push("Cartão de crédito (fora do saldo do período):");L.push("- Compras no cartão no período: "+money(c.tot));
  c.venc.forEach(f=>L.push("- Fatura "+f.cc.nome+", vence em "+brD(f.vence)+": "+money(f.total)+" ("+STF[statusFat(f)].toLowerCase()+")"));
  if(T.semCartao)L.push("- Gastos com forma Cartão, sem cartão cadastrado: "+money(T.semCartao));
  Object.keys(c.porCat).sort((x,y)=>c.porCat[y]-c.porCat[x]).forEach(id=>L.push("- Gastos no cartão em "+catNome(id)+": "+money(c.porCat[id])));
  L.push("- A pagar no mês que vem: "+money(T.mqv));L.push("- Em aberto no total, com parcelas futuras: "+money(T.aberto))}}
 if(D.invest.length){const T=invTotais();L.push("");L.push("Investimentos (posição em "+brD(hoje())+", valores pelo CDI são estimativas):");
  T.L.forEach(({v,c})=>L.push("- "+nomeInv(v)+" ("+v.tipo+"): aplicado "+money(c.aplicado)+", valor atual "+money(c.bruto)+", lucro "+money(c.lucro)+(v.modo==="cdi"?(c.isento?", isento de IR":", IR estimado "+money(c.ir)+", líquido "+money(c.liquido)):"")));
  L.push("- Total: aplicado "+money(T.aplicado)+", valor atual "+money(T.bruto)+", lucro "+money(T.lucro)+(T.ir?", líquido estimado "+money(T.liquido):""))}
 return L}
function textoCompromissos(){const c=compromissos(),T=cartaoTotais(),L=[];if(!c.itens.length&&!T.lista.length&&!T.semCartao)return L;L.push("");L.push("Compromissos futuros:");
 c.itens.forEach(it=>{const r=it.r;L.push("- "+(r.desc||catNome(r.cat))+": "+money(r.valor)+(r.total?", "+pl(it.restam,"parcela restante","parcelas restantes"):(r.freq==="mensal"?", todo mês":", toda semana"))+", próxima em "+brD(r.prox))});
 T.lista.forEach(f=>L.push("- Fatura "+f.cc.nome+", vence em "+brD(f.vence)+": "+money(f.total)));
 if(T.semCartao)L.push("- Gastos com forma Cartão, sem cartão cadastrado: "+money(T.semCartao));return L}
function atencaoExtras(){const A=[];const h=hoje();
 D.cartoes.forEach(cc=>{Object.values(faturasDe(cc)).forEach(f=>{if(f.total&&statusFat(f)==="vencida")A.push("A fatura "+cc.nome+" de "+money(f.total)+" venceu em "+brD(f.vence)+" e não foi marcada como paga.")});
  if(cc.limite){const u=usoLimite(cc);if(u/cc.limite>=.8)A.push("O cartão "+cc.nome+" está com "+pct(u,cc.limite)+" do limite usado.")}});return A}

/* Aplicações, aportes e resgates mexem no saldo como transferência (não são gastos). */
function fluxosInv(ini,fim){let inv=0,res=0;(D.invest||[]).forEach(v=>{if(!v.jaInv&&v.inicio>=ini&&v.inicio<=fim)inv+=v.valor;(v.movs||[]).forEach(m=>{if(m.fora||m.data<ini||m.data>fim)return;if(m.tipo==="aporte")inv+=m.valor;else res+=m.valor})});return{inv:inv,res:res}}

/* ---------- backup ---------- */
function exportJSON(){const o={app:"carteira-mymentor",versao:1,exportado:new Date().toISOString(),dados:{v:1,cats:D.cats,tx:D.tx,rec:D.rec,cartoes:D.cartoes,compras:D.compras,pagas:D.pagas,invest:D.invest,prefs:Object.assign({},D.prefs,{lastBackup:hoje()})}};D.prefs.lastBackup=hoje();save();download("carteira_backup_"+hoje()+".json",JSON.stringify(o,null,1),"application/json");toast("Backup completo baixado.")}
const csvq=s=>{s=String(s==null?"":s);return /[";\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
function exportCSV(){const L=["data;tipo;valor;categoria;forma_pagamento;descricao;id"];D.tx.slice().sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:(a.id<b.id?-1:1)).forEach(x=>L.push([x.data,x.tipo,(x.valor/100).toFixed(2).replace(".",","),catNome(x.cat),x.pag,x.desc,x.id].map(csvq).join(";")));
 D.prefs.lastBackup=hoje();save();download("carteira_lancamentos_"+hoje()+".csv","\ufeff"+L.join("\r\n")+"\r\n","text/csv;charset=utf-8");toast("Planilha CSV baixada.")}
function parseCSV(t){t=t.replace(/^\ufeff/,"");const rows=[];let row=[],f="",q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===";"){row.push(f);f=""}else if(c==="\n"||c==="\r"){if(c==="\r"&&t[i+1]==="\n")i++;row.push(f);f="";if(row.length>1||row[0]!=="")rows.push(row);row=[]}else f+=c}
 if(f!==""||row.length){row.push(f);rows.push(row)}return rows}
function validTx(x,catIds){return x&&typeof x.id==="string"&&x.id&&(x.tipo==="entrada"||x.tipo==="saida")&&Number.isInteger(x.valor)&&x.valor>0&&x.valor<1e13&&validData(x.data)&&catIds.has(x.cat)}
function lerBackup(texto,nome){const r={tx:[],cats:[],rec:[],cartoes:[],compras:[],pagas:[],invest:[],ign:0,tipo:"",prefs:null};
 if(/\.json$/i.test(nome)||/^\s*\{/.test(texto)){let o;try{o=JSON.parse(texto)}catch(e){throw new Error("O arquivo JSON está corrompido.")}
  if(o&&o.cifrado)throw new Error("Este backup está protegido com PIN. Para restaurar, use Ajustes > Backup no Google Drive.");
  if(!o||o.app!=="carteira-mymentor"||!o.dados||!Array.isArray(o.dados.tx)||!Array.isArray(o.dados.cats))throw new Error("Este arquivo não é um backup da Carteira.");
  r.tipo="json";const cats=o.dados.cats.filter(c=>c&&typeof c.id==="string"&&typeof c.nome==="string"&&c.nome.trim()&&(c.tipo==="entrada"||c.tipo==="saida")&&GRUPOS[c.grupo]).map(c=>({id:c.id,nome:c.nome.trim().slice(0,40),tipo:c.tipo,grupo:c.grupo}));
  const ids=new Set(cats.map(c=>c.id));r.cats=cats;
  o.dados.tx.forEach(x=>{if(validTx(x,ids)){const y={id:x.id,tipo:x.tipo,valor:x.valor,cat:x.cat,data:x.data,desc:String(x.desc||"").slice(0,80),pag:PAGS.indexOf(x.pag)>=0?x.pag:"Outros"};if(x.rec)y.rec=String(x.rec);if(typeof x.fat==="string")y.fat=x.fat;if(Array.isArray(x.par)&&x.par.length===2&&Number.isInteger(x.par[0])&&Number.isInteger(x.par[1])&&x.par[0]>=1&&x.par[1]>=x.par[0]&&x.par[1]<=120)y.par=[x.par[0],x.par[1]];r.tx.push(y)}else r.ign++});
  (o.dados.rec||[]).forEach(x=>{if(x&&typeof x.id==="string"&&(x.freq==="mensal"||x.freq==="semanal")&&Number.isInteger(x.valor)&&x.valor>0&&ids.has(x.cat)&&validData(x.prox)&&(x.tipo==="entrada"||x.tipo==="saida"))r.rec.push(Object.assign({id:x.id,tipo:x.tipo,valor:x.valor,cat:x.cat,desc:String(x.desc||"").slice(0,80),pag:PAGS.indexOf(x.pag)>=0?x.pag:"Outros",freq:x.freq,dia:Math.min(31,Math.max(1,parseInt(x.dia)||1)),inicio:validData(x.inicio)?x.inicio:x.prox,prox:x.prox},Number.isInteger(x.total)&&x.total>=2&&x.total<=120?{total:x.total,n:Math.min(x.total,Math.max(0,parseInt(x.n)||0))}:{}))});
  lerNovos(o.dados,ids,r);
  r.prefs=o.dados.prefs&&typeof o.dados.prefs==="object"?o.dados.prefs:null;return r}
 const rows=parseCSV(texto);if(!rows.length)throw new Error("O arquivo está vazio.");const hd=rows[0].map(s=>s.trim().toLowerCase());
 const need=["data","tipo","valor","categoria"];if(!need.every(k=>hd.indexOf(k)>=0))throw new Error("A planilha precisa das colunas data, tipo, valor e categoria, separadas por ponto e vírgula.");
 r.tipo="csv";const ix=k=>hd.indexOf(k);const novas=[];
 rows.slice(1).forEach(c=>{const g=k=>ix(k)>=0?(c[ix(k)]||"").trim():"";let data=g("data");if(/^\d{2}\/\d{2}\/\d{4}$/.test(data)){const a=data.split("/");data=a[2]+"-"+a[1]+"-"+a[0]}
  const tipo=({entrada:"entrada",saida:"saida","saída":"saida"})[g("tipo").toLowerCase()];const valor=parseVal(g("valor"));const cn=g("categoria");
  if(!tipo||!valor||!validData(data)||!cn){r.ign++;return}
  let cat=D.cats.concat(novas).find(x=>x.tipo===tipo&&x.nome.toLowerCase()===cn.toLowerCase());if(!cat){cat={id:"u"+uid(),nome:cn.slice(0,40),tipo:tipo,grupo:tipo==="entrada"?"renda":"var"};novas.push(cat)}
  const pag=g("forma_pagamento");r.tx.push({id:g("id")||uid(),tipo:tipo,valor:valor,cat:cat.id,data:data,desc:g("descricao").slice(0,80),pag:PAGS.indexOf(pag)>=0?pag:"Outros"})});
 r.cats=novas;return r}
function lerNovos(d,ids,r){const A=x=>Array.isArray(x)?x:[];const S=(s,n)=>String(s==null?"":s).slice(0,n);const I=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;const N=(x,a,b)=>typeof x==="number"&&isFinite(x)&&x>a&&x<=b;
 r.cartoes=A(d.cartoes).filter(c=>c&&typeof c.id==="string"&&c.id&&typeof c.nome==="string"&&c.nome.trim()&&I(c.fecha,1,31)&&I(c.vence,1,31)).map(c=>({id:c.id,nome:c.nome.trim().slice(0,40),fecha:c.fecha,vence:c.vence,limite:I(c.limite,1,1e13)?c.limite:0}));
 const cc=new Set(r.cartoes.map(c=>c.id));
 A(d.compras).forEach(x=>{if(x&&typeof x.id==="string"&&x.id&&cc.has(x.cartao)&&I(x.valor,1,1e13)&&validData(x.data)&&ids.has(x.cat))r.compras.push({id:x.id,cartao:x.cartao,valor:x.valor,data:x.data,cat:x.cat,parc:I(x.parc,1,24)?x.parc:1,desc:S(x.desc,80)});else r.ign++});
 r.pagas=A(d.pagas).filter(p=>p&&typeof p.id==="string"&&cc.has(p.cartao)&&typeof p.ref==="string"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(p.ref)&&validData(p.data)).map(p=>({id:p.id,cartao:p.cartao,ref:p.ref,data:p.data,valor:I(p.valor,0,1e13)?p.valor:0,tx:A(p.tx).filter(s=>typeof s==="string")}));
 A(d.invest).forEach(v=>{if(!(v&&typeof v.id==="string"&&v.id&&TIPOS_INV.indexOf(v.tipo)>=0&&(v.modo==="cdi"||v.modo==="manual")&&validData(v.inicio)&&I(v.valor,1,1e13))){r.ign++;return}
  r.invest.push({id:v.id,tipo:v.tipo,nome:S(v.nome,40),modo:v.modo,inicio:v.inicio,valor:v.valor,pcdi:N(v.pcdi,0,500)?v.pcdi:null,cdi:N(v.cdi,0,100)?v.cdi:null,isento:v.tipo==="LCI/LCA"||v.isento===true,jaInv:v.jaInv===true,...(v.modo==="cdi"&&I(v.faixaLim,1,1e13)&&N(v.faixaPcdi,0,500)?{faixaLim:v.faixaLim,faixaPcdi:v.faixaPcdi}:{}),
   movs:A(v.movs).filter(m=>m&&typeof m.id==="string"&&(m.tipo==="aporte"||m.tipo==="resgate")&&validData(m.data)&&I(m.valor,1,1e13)).map(m=>Object.assign({id:m.id,tipo:m.tipo,data:m.data,valor:m.valor},m.fora===true?{fora:true}:{})),
   atual:v.atual&&I(v.atual.valor,0,1e13)&&validData(v.atual.data)?{valor:v.atual.valor,data:v.atual.data}:null})});return r}
async function importar(file){let r;try{r=lerBackup(await file.text(),file.name)}catch(e){await ask({title:"Não foi possível importar",html:'<p>'+esc(e.message)+'</p>',buttons:[{v:1,label:"Fechar"}]});return}
 if(!r.tx.length&&!r.rec.length&&!r.compras.length&&!r.invest.length&&!r.cartoes.length){await ask({title:"Nada para importar",html:'<p>Nenhum lançamento válido foi encontrado'+(r.ign?' ('+r.ign+' linha(s) com problema)':'')+'.</p>',buttons:[{v:1,label:"Fechar"}]});return}
 const v=await ask({title:"Importar "+(r.tipo==="json"?"backup completo":"planilha"),html:'<p>Encontramos <b>'+r.tx.length+'</b> lançamento(s) válido(s)'+(r.compras.length||r.invest.length?', '+r.compras.length+' compra(s) no cartão e '+r.invest.length+' investimento(s)':'')+(r.ign?' e '+r.ign+' ignorado(s) por erro':'')+'.</p><p><b>Mesclar</b> junta com o que já existe e pula lançamentos repetidos. <b>Substituir</b> apaga os lançamentos atuais e fica só com os do arquivo.</p>',
  buttons:[{v:"mesclar",label:"Mesclar"},{v:"substituir",label:"Substituir tudo",cls:"ox"},{v:null,label:"Cancelar",cls:"ghost"}]});
 if(!v)return;
 if(v==="substituir"&&r.tipo==="json"){D.cats=r.cats;D.tx=r.tx;D.rec=r.rec;NOVOS.forEach(k=>D[k]=r[k]);if(r.prefs)D.prefs=prefsDoBackup(r.prefs,D.prefs)}
 else{const ci=new Set(D.cats.map(c=>c.id));r.cats.forEach(c=>{if(!ci.has(c.id)){D.cats.push(c);ci.add(c.id)}});
  if(v==="substituir")D.tx=r.tx;else{const ti=new Set(D.tx.map(x=>x.id));r.tx.forEach(x=>{if(!ti.has(x.id)){D.tx.push(x);ti.add(x.id)}})}
  const ri=new Set(D.rec.map(x=>x.id));r.rec.forEach(x=>{if(!ri.has(x.id))D.rec.push(x)});
  NOVOS.forEach(k=>{const s=new Set(D[k].map(x=>x.id));(r[k]||[]).forEach(x=>{if(!s.has(x.id)){D[k].push(x);s.add(x.id)}})})}
 await save();toast("Importação concluída: "+r.tx.length+" lançamento(s).");render()}

/* ---------- PIN ---------- */
async function pedirPin(titulo,texto,confirmar){let pin=null;const v=await ask({title:titulo,html:(texto||"")+'<label class="f" for="p1">PIN (4 a 8 números)</label><input type="password" id="p1" inputmode="numeric" maxlength="8" autocomplete="off">'+(confirmar?'<label class="f" for="p2">Repita o PIN</label><input type="password" id="p2" inputmode="numeric" maxlength="8" autocomplete="off">':''),
 buttons:[{v:"ok",label:"Confirmar",check:m=>{const a=$("#p1",m).value.trim();if(!/^\d{4,8}$/.test(a))return "Use de 4 a 8 números.";if(confirmar&&a!==$("#p2",m).value.trim())return "Os dois PINs não são iguais.";pin=a;return ""}},{v:null,label:"Cancelar",cls:"ghost"}]});return v==="ok"?pin:null}
async function conferePin(){const pin=await pedirPin("Confirme o PIN atual","");if(!pin)return false;try{const k=await derive(pin,META.salt,META.iter);await decifrar(await iget("data"),k);return true}catch(e){toast("PIN incorreto.");return false}}
async function definirPin(){if(META.enc&&!await conferePin())return;
 const pin=await pedirPin(META.enc?"Novo PIN":"Criar PIN",'<p class="small">O PIN criptografa os seus dados neste aparelho. <b>Se você esquecer o PIN, os dados não podem ser recuperados</b>, a não ser por um arquivo de backup.</p>',true);if(!pin)return;
 toast("Protegendo os dados...");const salt=crypto.getRandomValues(new Uint8Array(16));const k=await derive(pin,salt,ITER);const meta={v:1,enc:true,salt:salt,iter:ITER,alg:"PBKDF2-SHA256/AES-GCM-256"};
 await _fila;await iputs({meta:meta,data:await cifrar(D,k)});META=meta;KEY=k;driveSujo();toast("PIN ativado. Os dados estão criptografados.");render()}
async function removerPin(){if(!await conferePin())return;const meta={v:1,enc:false};await _fila;await iputs({meta:meta,data:D});META=meta;KEY=null;driveSujo();toast("PIN removido.");render()}

/* ---------- tela Ajustes ---------- */
function vAjustes(m){let h=stripHtml()+'<h2>Ajustes</h2>';
 h+='<div class="card alerta"><p class="lab">Seus dados</p><p>Tudo fica salvo só neste aparelho, dentro deste navegador. Nada vai para a internet. <b>Limpar os dados do navegador, desinstalar o app ou trocar de aparelho apaga tudo.</b> Faça backup com frequência.</p><p class="small" id="persist">'+(window._persist?"Armazenamento persistente ativado: o navegador não deve apagar os dados sozinho.":"O navegador não confirmou o armazenamento persistente. Os backups ficam ainda mais importantes.")+'</p><p class="small">'+D.tx.length+' lançamento(s) salvos. Último backup: '+(D.prefs.lastBackup?brD(D.prefs.lastBackup):"nenhum")+'.</p></div>';
 h+=guardadoAjustesHtml();h+='<div class="card"><p class="lab">Backup</p><div class="acts" style="margin-top:6px"><button type="button" class="btn" id="b-json">Baixar backup completo (JSON)</button><button type="button" class="btn ghost" id="b-csv">Baixar lançamentos em planilha (CSV)</button><button type="button" class="btn ghost" id="b-imp">Importar backup ou planilha</button><input type="file" id="b-file" accept=".json,.csv,application/json,text/csv" class="hide"></div><p class="small" style="margin-top:10px">O JSON guarda tudo (lançamentos, categorias, repetições, cartões e investimentos). O CSV abre no Excel ou no Google Planilhas.</p></div>';
 h+=htmlDrive();
 h+='<div class="card"><p class="lab">Segurança</p>'+(META.enc?'<p>PIN ativo. Os dados estão criptografados neste aparelho (AES-GCM com chave derivada do PIN).</p><div class="acts"><button type="button" class="btn" id="s-lock">Bloquear agora</button><button type="button" class="btn ghost" id="s-pin">Trocar PIN</button><button type="button" class="btn ghost danger" id="s-rm">Remover PIN</button></div>':'<p>Crie um PIN para abrir a Carteira. Com ele, os dados ficam criptografados neste aparelho. Se esquecer o PIN, só um backup recupera os lançamentos.</p><div class="acts"><button type="button" class="btn" id="s-pin">Criar PIN</button></div>')+'</div>';
 h+='<div class="card"><p class="lab">Categorias</p>'+["saida","entrada"].map(t=>'<h3 style="margin-top:10px">'+(t==="saida"?"Saídas":"Entradas")+'</h3>'+D.cats.filter(c=>c.tipo===t).map(c=>'<div class="tx" style="cursor:default"><span class="m"><b>'+esc(c.nome)+'</b><span>'+GRUPOS[c.grupo]+'</span></span><button type="button" class="btn ghost sm" data-ec="'+c.id+'">Editar</button><button type="button" class="btn ghost sm danger" data-xc="'+c.id+'" aria-label="Excluir '+esc(c.nome)+'">Excluir</button></div>').join("")).join("")+'<div class="acts"><button type="button" class="btn ghost" id="c-nova">+ Nova categoria</button></div></div>';
 h+='<div class="card"><p class="lab">Repetições</p>'+(D.rec.length?porLancamento(D.rec,r=>r.id).map(r=>'<div class="tx" style="cursor:default"><span class="m"><b>'+esc(r.desc||catNome(r.cat))+' · '+money(r.valor)+'</b><span>'+(r.freq==="mensal"?"Todo mês, dia "+r.dia:"Toda semana")+' · próximo em '+brD(r.prox)+(r.total?' · parcela '+((r.n||0)+1)+' de '+r.total:'')+'</span></span><button type="button" class="btn ghost sm danger" data-xr="'+r.id+'">Encerrar</button></div>').join(""):'<p class="small">Nenhuma repetição. Ao lançar, escolha “Toda semana” ou “Todo mês” para criar uma. Em “Todo mês” você também pode informar o número de parcelas.</p>')+'</div>';
 h+='<div class="card" id="inst-card"><p class="lab">Instalar na tela inicial</p>'+(emIframe?'<p>Dentro do My Mentor a Carteira não pode ser instalada direto. Abra no navegador do celular e instale de lá.</p><button type="button" class="btn" id="i-celular">Instalar no celular</button>':emApp()?'<p>A Carteira já está aberta como aplicativo.</p>':'<p><b>Android (Chrome):</b> toque no menu ⋮ e escolha “Instalar app” ou “Adicionar à tela inicial”.</p><p><b>iPhone (Safari):</b> toque em Compartilhar e escolha “Adicionar à Tela de Início”.</p>'+(window._bip?'<button type="button" class="btn" id="i-inst">Instalar agora</button>':''))+'<p class="small">Depois de instalada, a Carteira abre sem internet.</p></div>';
 h+='<div class="card"><p class="lab">Apagar tudo</p><p class="small">Remove todos os lançamentos, categorias, repetições, cartões, investimentos e o PIN deste aparelho.</p><button type="button" class="btn ghost danger" id="z-apagar">Apagar todos os dados</button></div>';
 h+='<p class="small" style="text-align:center">Carteira My Mentor · versão 1.9.2</p>';
 m.innerHTML=h;
 bindDrive(m);if(DRIVE_ON&&navigator.onLine)carregarGIS().catch(()=>{});
 $("#b-json").onclick=exportJSON;$("#b-csv").onclick=exportCSV;$("#b-imp").onclick=()=>$("#b-file").click();
 $("#b-file").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)importar(f)};
 $("#s-pin").onclick=definirPin;const sr=$("#s-rm");if(sr)sr.onclick=removerPin;const sl=$("#s-lock");if(sl)sl.onclick=()=>location.reload();
 $$("[data-ec]",m).forEach(b=>b.onclick=async()=>{await editarCat(catById(b.dataset.ec));render()});
 $$("[data-xc]",m).forEach(b=>b.onclick=()=>excluirCat(catById(b.dataset.xc)));
 $("#c-nova").onclick=async()=>{await editarCat(null);render()};
 $$("[data-xr]",m).forEach(b=>b.onclick=async()=>{const ok=await ask({title:"Encerrar repetição?",html:'<p>Os lançamentos já feitos continuam. Só os próximos deixam de ser criados.</p>',buttons:[{v:true,label:"Encerrar",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;D.rec=D.rec.filter(r=>r.id!==b.dataset.xr);await save();render()});
 const ic=$("#i-celular");if(ic)ic.onclick=()=>abrirGuiaInstalar(true);
 const ii=$("#i-inst");if(ii)ii.onclick=async()=>{window._bip.prompt();await window._bip.userChoice;window._bip=null;render()};
 $("#z-apagar").onclick=async()=>{const v=await ask({title:"Apagar todos os dados?",html:'<p>Esta ação não pode ser desfeita. Se quiser guardar uma cópia, baixe o backup antes.</p><label class="f" for="z-conf">Para confirmar, escreva APAGAR</label><input type="text" id="z-conf" autocomplete="off">',buttons:[{v:true,label:"Apagar tudo",cls:"ox",check:mm=>$("#z-conf",mm).value.trim().toUpperCase()==="APAGAR"?"":"Escreva APAGAR para confirmar."},{v:false,label:"Cancelar",cls:"ghost"}]});
  if(!v)return;await _fila;META={v:1,enc:false};KEY=null;D=novo();D.prefs.boasVindas=false;await iputs({meta:META,data:D});driveSujo();toast("Dados apagados.");go("inicio")}}

/* ---------- backup no Google Drive (opcional) ----------
   Token do Google Identity Services (sem segredo de cliente), escopo drive.file:
   a Carteira só enxerga o arquivo que ela mesma criou no Drive da própria pessoa. */
const GOOGLE_CLIENT_ID="18750183552-dr7id9efd5p419vj6fbsaecqlgd5uhth.apps.googleusercontent.com"; /* trocado por set_client_id.sh */
const DRIVE_ON=/\.apps\.googleusercontent\.com$/.test(GOOGLE_CLIENT_ID);
const G_SCOPE="https://www.googleapis.com/auth/drive.file",G_NOME="Carteira My Mentor - backup.json",G_API="https://www.googleapis.com";
const G_ESPERA=window.__mmDriveEspera||15000;
let GS={},_gPronto=false,_silOcup=false,_silUlt=0,_avisoMostrado=false,GT=null,_gtc=null,_gPend=null,_gTimer=null,_gOcup=false,_gErro="",_gis=null,_gVer=0,_temSeg=false;
const emIframe=(()=>{try{return window.self!==window.top}catch(e){return true}})();
/* ---------- instalar no celular (v1.7) ----------
   Dentro do My Mentor a Carteira roda num iframe, sem o menu do navegador. O botão abre a Carteira no navegador
   (?instalar=1), onde a pessoa consegue instalar. */
const LINK_INST="https://hugocostamymentor.github.io/r/7866f0dd/?instalar=1";
const ehIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
let _guiaAberto=false;
function htmlGuiaInstalar(dentro){
 let h='<h2>Instalar no celular</h2>';
 if(dentro)h+='<p>Aqui dentro do My Mentor a Carteira não tem o menu do navegador. Por isso, abra a Carteira no navegador e instale de lá.</p>';
 else h+='<p>Instale a Carteira para abri-la direto da tela inicial, como um aplicativo.</p>';
 h+='<div class="card"><p class="lab">Passo a passo</p><p><b>Android (Chrome):</b> '+(dentro?'toque em “Abrir a Carteira no navegador”, depois no menu ⋮ do Chrome e em “Instalar app”.':'toque no menu ⋮ do Chrome e em “Instalar app” ou “Adicionar à tela inicial”.')+'</p><p><b>iPhone (Safari):</b> '+(dentro?'abra a Carteira no Safari, toque em Compartilhar e em “Adicionar à Tela de Início”.':'toque em Compartilhar e em “Adicionar à Tela de Início”.')+'</p>'+(window._bip&&!dentro?'<button type="button" class="btn" id="gi-agora" style="margin-top:8px">Instalar agora</button>':'')+'</div>';
 if(dentro)h+='<p class="small" style="margin:0 0 14px"><b>Dica:</b> se a Carteira abrir numa janela pequena dentro do aplicativo, toque em “Abrir no Chrome” ou “Abrir no Safari” (geralmente nos três pontinhos ou no ícone da bússola, no canto da tela).</p>';
 if(dentro||ehIOS)h+='<div class="card alerta"><p class="lab">Atenção, iPhone</p><p>No iPhone, a Carteira instalada guarda os dados separados dos que você lançou até aqui. <b>Antes de instalar, toque em “Baixar backup”.</b> Depois, na Carteira instalada, vá em Ajustes, toque em “Importar backup ou planilha” e escolha “Mesclar”.</p><button type="button" class="btn ghost" id="gi-bkp">Baixar backup</button></div>';
 if(dentro)h+='<div class="acts"><a class="btn ox" id="gi-abrir" href="'+esc((self.MMAcesso?self.MMAcesso.link(LINK_INST):LINK_INST))+'" target="_blank" rel="noopener">Abrir a Carteira no navegador</a><button type="button" class="btn ghost" id="gi-copiar">Copiar link</button></div>';
 h+='<button type="button" class="btn ghost" id="gi-fechar" style="margin-top:10px">Fechar</button>';
 return h}
function abrirGuiaInstalar(dentro){
 _guiaAberto=true;sheet(htmlGuiaInstalar(dentro));
 const s=$("#sheet"),f=$("#gi-fechar",s);if(f)f.onclick=()=>{_guiaAberto=false;fecharSheet()};
 const ag=$("#gi-agora",s);if(ag)ag.onclick=async()=>{try{window._bip.prompt();await window._bip.userChoice}catch(e){}window._bip=null;fecharSheet();_guiaAberto=false};
 const bk=$("#gi-bkp",s);if(bk)bk.onclick=exportJSON;
 const ab=$("#gi-abrir",s);if(ab)ab.onclick=e=>{e.preventDefault();let w=null;try{w=window.open(self.MMAcesso?self.MMAcesso.link(LINK_INST):LINK_INST,"_blank")}catch(x){}
  if(w){try{w.opener=null}catch(x){}}else{const a=document.createElement("a");a.href=self.MMAcesso?self.MMAcesso.link(LINK_INST):LINK_INST;a.target="_blank";a.rel="noopener";document.body.appendChild(a);a.click();a.remove()}
  toast("Se não abrir, toque em Copiar link e cole no navegador.")};
 const cp=$("#gi-copiar",s);if(cp)cp.onclick=async()=>{toast(await copiarTexto(self.MMAcesso?self.MMAcesso.link(LINK_INST):LINK_INST)?"Link copiado. Cole no Chrome ou no Safari.":"Não consegui copiar. Segure o botão de abrir e copie o link.")}}
function htmlAvisoInstalar(){if(!emIframe||!D||!D.prefs||D.prefs.instAviso)return "";
 return '<div class="card gaviso inst-aviso" id="inst-aviso"><div class="inst-t"><p class="lab" style="margin:0">Instalar</p><button type="button" class="inst-x" id="inst-x" aria-label="Dispensar aviso">×</button></div><p class="small" style="margin:4px 0 10px">Quer a Carteira como aplicativo na tela inicial do celular?</p><button type="button" class="btn sm" id="inst-abrir">Instalar no celular</button></div>'}
function bindInstalar(m){const a=$("#inst-abrir",m);if(a)a.onclick=()=>abrirGuiaInstalar(true);const x=$("#inst-x",m);if(x)x.onclick=()=>{D.prefs.instAviso=true;save();const c=$("#inst-aviso");if(c)c.remove()}}
function abrirInstalarDaURL(){let q=false;try{q=new URLSearchParams(location.search).get("instalar")==="1"}catch(e){}
 if(!q||emIframe)return;try{if(!(self.MMAcesso&&self.MMAcesso.preservarURL()))history.replaceState(null,"",location.pathname)}catch(e){}
 if(emApp())return;abrirGuiaInstalar(false)}
const gsSalvar=()=>iputs({gsync:GS}).catch(()=>{});
const tokenValido=()=>!!(GT&&GT.t&&GT.exp>Date.now()+60000);
const brDH=s=>{const d=new Date(s);return isNaN(d)?"":pad(d.getDate())+"/"+pad(d.getMonth()+1)+" "+pad(d.getHours())+":"+pad(d.getMinutes())};
const b64=u=>{let s="";const a=new Uint8Array(u);for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.subarray(i,i+8192));return btoa(s)};
const ub64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function estavel(v){if(Array.isArray(v))return "["+v.map(estavel).join(",")+"]";if(v&&typeof v==="object")return "{"+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+":"+estavel(v[k])).join(",")+"}";return JSON.stringify(v===undefined?null:v)}
async function hashD(d){const by=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;const c=estavel(Object.assign({cats:d.cats.slice().sort(by),tx:d.tx.slice().sort(by),rec:d.rec.slice().sort(by),pag:(d.prefs||{}).pag||"",pin:!!(META&&META.enc)},NOVOS.reduce((o,k)=>{if((d[k]||[]).length)o[k]=d[k].slice().sort(by);return o},{})));
 const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(c));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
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
 const q="name = '"+G_NOME+"' and trashed = false and appProperties has { key='carteira' and value='"+HEX+"' }";
 const j=await (await gFetch(G_API+"/drive/v3/files?spaces=drive&pageSize=1&orderBy="+encodeURIComponent("modifiedTime desc")+"&fields="+encodeURIComponent("files(id,modifiedTime,appProperties)")+"&q="+encodeURIComponent(q))).json();
 return (j.files&&j.files[0])||null}
async function montarArquivo(h){const o={app:"carteira-mymentor",versao:1,origem:"google-drive",exportado:new Date().toISOString(),hash:h,lancamentos:D.tx.length};
 const dados={v:1,cats:D.cats,tx:D.tx,rec:D.rec,cartoes:D.cartoes,compras:D.compras,pagas:D.pagas,invest:D.invest,prefs:Object.assign({pag:D.prefs.pag},mcPrefsBackup())};
 if(META.enc&&KEY){const c=await cifrar(dados,KEY);o.cifrado={alg:"PBKDF2-SHA256/AES-GCM-256",salt:b64(META.salt),iter:META.iter,iv:b64(c.iv),ct:b64(c.ct)}}else o.dados=dados;
 return JSON.stringify(o)}
async function gEnviar(conteudo,h){const meta={name:G_NOME,mimeType:"application/json",appProperties:{carteira:HEX,h:h,n:String(D.tx.length)}};
 const bd="mm"+uid();const corpo="--"+bd+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(meta)+"\r\n--"+bd+"\r\nContent-Type: application/json\r\n\r\n"+conteudo+"\r\n--"+bd+"--";
 const op={method:GS.fileId?"PATCH":"POST",headers:{"Content-Type":"multipart/related; boundary="+bd},body:corpo};
 const url=G_API+"/upload/drive/v3/files"+(GS.fileId?"/"+encodeURIComponent(GS.fileId):"")+"?uploadType=multipart&fields=id,modifiedTime";
 let r;try{r=await gFetch(url,op)}catch(e){if(GS.fileId&&e.status===404){GS.fileId=null;return gEnviar(conteudo,h)}throw e}
 const f=await r.json();GS.fileId=f.id;return f}
const vazioLocal=()=>!D.tx.length&&!D.rec.length&&!NOVOS.some(k=>(D[k]||[]).length);
function driveSujo(){if(!DRIVE_ON||!D)return;_gVer++;if(!GS.sujo){GS.sujo=true;gsSalvar()}if(_gErro==="vazio"&&!vazioLocal())_gErro="";agendar();atualizarDrive()}
function agendar(ms){if(!DRIVE_ON||!GS.conectado)return;clearTimeout(_gTimer);_gTimer=setTimeout(()=>driveSync("auto"),ms||G_ESPERA)}
async function driveSync(modo){
 if(!DRIVE_ON||!GS.conectado||_gOcup||!D)return;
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
 if(vazioLocal())v=await ask({title:"Restaurar seus dados do Drive?",html:'<p>Encontramos um backup no seu Google Drive, salvo em '+quando+', com '+nR+' lançamento(s). Este aparelho ainda está sem dados.</p>',buttons:[{v:"drive",label:"Restaurar meus dados do Drive"},{v:null,label:"Agora não",cls:"ghost"}]});
 else v=await ask({title:"Qual versão manter?",html:'<p>Os dados deste aparelho estão diferentes do backup no seu Google Drive.</p><p><b>Neste aparelho:</b> '+D.tx.length+' lançamento(s).<br><b>No Drive:</b> '+nR+' lançamento(s), salvo em '+quando+'.</p><p class="small">Se escolher o Drive, antes guardamos uma cópia de segurança dos dados deste aparelho.</p>',
  buttons:[{v:"local",label:"Manter os deste aparelho e atualizar o Drive"},{v:"drive",label:"Restaurar do Drive",cls:"ox"},{v:null,label:"Decidir depois",cls:"ghost"}]});
 if(v==="local"){GS.conflito=false;await gsSalvar();await driveSync("forcar")}
 else if(v==="drive")await driveRestaurar(f);
 else atualizarDrive()}
async function driveRestaurar(f){_gOcup=true;atualizarDrive();
 try{let o;try{o=JSON.parse(await (await gFetch(G_API+"/drive/v3/files/"+encodeURIComponent(f.id)+"?alt=media")).text())}catch(e){if(e.tipo||e.status)throw e;throw new Error("O arquivo do Drive está corrompido.")}
  let dados,metaNovo=null,keyNova=null;
  if(o&&o.cifrado){const c=o.cifrado,salt=ub64(c.salt);let res=null;
   await ask({title:"Digite o PIN do backup",html:'<p class="small">Este backup foi salvo com PIN. Use o mesmo PIN que você usava na Carteira.</p><label class="f" for="g-pin">PIN</label><input type="password" id="g-pin" inputmode="numeric" maxlength="8" autocomplete="off">',
    buttons:[{v:1,label:"Restaurar",check:async m=>{const p=$("#g-pin",m).value.trim();if(!/^\d{4,8}$/.test(p))return "Use de 4 a 8 números.";try{const k=await derive(p,salt,c.iter);res={d:await decifrar({iv:ub64(c.iv),ct:ub64(c.ct)},k),k:k};return ""}catch(e){return "PIN incorreto."}}},{v:0,label:"Cancelar",cls:"ghost"}]});
   if(!res)return;dados=res.d;metaNovo={v:1,enc:true,salt:salt,iter:c.iter,alg:"PBKDF2-SHA256/AES-GCM-256"};keyNova=res.k}
  else dados=o&&o.dados;
  const r=lerBackup(JSON.stringify({app:"carteira-mymentor",dados:dados}),"drive.json");
  await _fila;await iputs({seguranca:{quando:new Date().toISOString(),meta:META,data:await iget("data"),n:D.tx.length}});_temSeg=true;
  D={v:1,cats:r.cats,tx:r.tx,rec:r.rec,cartoes:r.cartoes,compras:r.compras,pagas:r.pagas,invest:r.invest,prefs:Object.assign(mcPrefsDe(r.prefs,D.prefs),{pag:r.prefs&&PAGS.indexOf(r.prefs.pag)>=0?r.prefs.pag:D.prefs.pag,boasVindas:false})};
  if(metaNovo){META=metaNovo;KEY=keyNova;await iputs({meta:META,data:await cifrar(D,KEY)})}else await iputs({data:META.enc?await cifrar(D,KEY):D});
  GS.fileId=f.id;GS.hash=(f.appProperties||{}).h||await hashD(D);GS.ultimo=f.modifiedTime;GS.conflito=false;GS.sujo=false;_gErro="";await gsSalvar();
  toast("Dados restaurados do Drive: "+D.tx.length+" lançamento(s).");
  if(gerarRecorrentes())save();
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
 const seguir=async()=>{if(vazioLocal()&&GS.fileId){const ok=await ask({title:"Enviar dados vazios?",html:'<p>Este aparelho está sem lançamentos. Se continuar, o backup do Drive fica vazio também.</p>',buttons:[{v:true,label:"Enviar mesmo assim",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;_gErro="";return driveSync("forcar")}
  _gErro="";await driveSync("manual");if(!GS.sujo&&!_gErro&&!GS.conflito&&!GS.reconectar)toast("Backup feito no seu Drive.")};
 if(!tokenValido()){pedirToken().then(()=>{GS.reconectar=false;seguir()}).catch(falhaLogin);return}seguir()}
function restaurarAgora(){
 const seguir=async()=>{let f;try{f=await gAcharArquivo()}catch(e){toast("Não foi possível falar com o Drive agora.");return}
  if(!f){toast("Nenhum backup encontrado no seu Drive.");return}
  const ok=await ask({title:"Restaurar do Drive?",html:'<p>Os dados deste aparelho serão substituídos pelo backup salvo em '+brDH(f.modifiedTime)+', com '+Number((f.appProperties||{}).n||0)+' lançamento(s).</p><p class="small">Antes, guardamos uma cópia de segurança dos dados deste aparelho.</p>',buttons:[{v:true,label:"Restaurar",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});
  if(ok)driveRestaurar(f)};
 if(!tokenValido()){pedirToken().then(()=>{GS.reconectar=false;seguir()}).catch(falhaLogin);return}seguir()}
async function sairGoogle(){const ok=await ask({title:"Sair da conta Google?",html:'<p>O backup automático para. O arquivo de backup continua no seu Drive.</p>',buttons:[{v:true,label:"Sair",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;
 try{if(GT&&window.google&&google.accounts&&google.accounts.oauth2)google.accounts.oauth2.revoke(GT.t,()=>{})}catch(e){}
 clearTimeout(_gTimer);GT=null;GS={dica:true};_gErro="";await iputs({gsync:GS,gtok:null});toast("Conta Google desconectada.");atualizarDrive()}
async function desfazerRestauracao(){const s=await iget("seguranca");if(!s)return;
 const ok=await ask({title:"Voltar para a cópia anterior?",html:'<p>Os dados voltam a ser os que estavam neste aparelho antes da restauração de '+brDH(s.quando)+' ('+(s.n||0)+' lançamento(s)).</p>',buttons:[{v:true,label:"Voltar para a cópia",cls:"ox"},{v:false,label:"Cancelar",cls:"ghost"}]});if(!ok)return;
 await _fila;if(GS.conectado){GS.conflito=true;await gsSalvar()}await iputs({meta:s.meta,data:s.data,seguranca:null});location.reload()}
function statusDrive(){
 if(_gOcup)return{t:"Sincronizando com o Drive..."};
 if(!tokenValido()&&GS.sujo)return{t:"Backup pendente, conecte para enviar.",a:1};
 if(!tokenValido())return{t:"A conexão com o Google será renovada quando você tocar em Fazer backup agora."};
 if(GS.conflito)return{t:"Os dados deste aparelho estão diferentes do backup no Drive. Escolha qual versão manter.",a:1};
 if(_gErro==="vazio")return{t:"Este aparelho está sem lançamentos, então o backup do Drive foi mantido.",a:1};
 if(_gErro==="offline"||(!navigator.onLine&&GS.sujo))return{t:"Sem internet. O backup será feito quando a conexão voltar."};
 if(_gErro==="falha")return{t:"Não foi possível enviar o backup agora. Vamos tentar de novo em instantes.",a:1};
 if(GS.sujo)return{t:"Há alterações ainda não enviadas. O backup automático sai em alguns segundos."};
 return GS.ultimo?{t:"Tudo salvo no Drive."}:null}
function htmlDrive(){if(!DRIVE_ON)return "";if(!_gPronto)return '<div class="card" id="drive-card"><p class="lab">Backup no Google Drive</p><p class="small">Carregando...</p></div>';
 let h='<div class="card" id="drive-card"><p class="lab">Backup no Google Drive</p><p class="small">Seus dados vão só para o seu próprio Google Drive. A Carteira só consegue ver o arquivo que ela mesma criou. <a href="privacidade.html" target="_blank" rel="noopener" id="g-priv">Privacidade</a></p>';
 if(!GS.conectado)h+='<p>Conecte sua conta Google para salvar uma cópia automática. Assim você não perde nada se trocar ou perder o celular.</p><div class="acts"><button type="button" class="btn" id="g-entrar">Entrar com Google</button></div>';
 else{h+='<p>Conectado'+(GS.email?' como <b>'+esc(GS.email)+'</b>':'')+'.</p><p id="g-ultimo">Último backup no Drive: <b>'+(GS.ultimo?brDH(GS.ultimo):"ainda nenhum")+'</b></p>';
  const st=statusDrive();if(st)h+='<p class="small'+(st.a?' gwarn':'')+'" id="g-status">'+st.t+'</p>';
  h+='<div class="acts">'+(!tokenValido()&&GS.sujo?'<button type="button" class="btn ox" id="g-recon">Conectar e enviar backup</button>':'')+(GS.conflito?'<button type="button" class="btn ox" id="g-conf">Escolher qual versão manter</button>':'')+
   '<button type="button" class="btn" id="g-agora"'+(_gOcup?' disabled':'')+'>Fazer backup agora</button>'+(GS.fileId?'<button type="button" class="btn ghost" id="g-rest">Restaurar do Drive</button>':'')+'<button type="button" class="btn ghost danger" id="g-sair">Sair da conta Google</button></div>'}
 if(_gErro==="popup")h+='<p class="small gwarn" style="margin-top:10px">O navegador bloqueou a janela do Google.'+(emIframe?' Abra a Carteira em uma nova aba para conectar.':' Permita janelas pop-up para este site e tente de novo.')+'</p>'+(emIframe?'<a class="btn ghost" href="./" target="_blank" rel="noopener">Abrir a Carteira em nova aba</a>':'');
 else if(emIframe&&!GS.conectado)h+='<p class="small" style="margin-top:10px">Se a janela do Google não abrir aqui, <a href="./" target="_blank" rel="noopener">abra a Carteira em uma nova aba</a>.</p>';
 if(META.enc)h+='<p class="small" style="margin-top:10px">Com o PIN ativo, o backup vai criptografado. Para restaurar em outro aparelho, você vai precisar do mesmo PIN.</p>';
 if(_temSeg)h+='<button type="button" class="btn ghost sm" id="g-desf" style="margin-top:10px">Voltar para a cópia de antes da restauração</button>';
 return h+'</div>'}
function htmlAvisoDrive(){if(!DRIVE_ON||!_gPronto)return DRIVE_ON?'<div id="drive-aviso" class="hide"></div>':"";
 if(avisoReconectar()){marcarAviso();return '<div class="card gaviso" id="drive-aviso"><p class="small" style="margin:0">Há alterações ainda não salvas no Google Drive. <button type="button" class="link" id="g-recon">Reconectar ao Google</button> <button type="button" class="link" id="g-aviso-x" style="margin-left:10px;color:var(--mut)">Dispensar</button></p></div>'}
 if(GS.conectado&&GS.conflito)return '<div class="card gaviso" id="drive-aviso"><p class="small" style="margin:0">Há uma diferença entre este aparelho e o backup no Drive. <button type="button" class="link" id="g-conf">Escolher versão</button></p></div>';
 if(!GS.conectado&&!GS.dica&&!D.prefs.boasVindas)return '<div class="card gaviso" id="drive-aviso"><p class="lab">Novo</p><p>Backup automático no seu Google Drive. Se trocar ou perder o celular, seus dados continuam com você.</p><div class="two"><button type="button" class="btn sm" id="g-dica-ver">Ver como funciona</button><button type="button" class="btn ghost sm" id="g-dica-x">Agora não</button></div></div>';
 return '<div id="drive-aviso" class="hide"></div>'}
function bindDrive(m){if(!DRIVE_ON||!m)return;const on=(id,f)=>{const b=$("#"+id,m);if(b)b.onclick=f};
 on("g-entrar",driveEntrar);on("g-aviso-x",()=>{GS.avisoDispensado=diaLocal();_avisoMostrado=false;gsSalvar();atualizarDrive()});on("g-recon",reconectar);on("g-agora",backupAgora);on("g-rest",restaurarAgora);on("g-sair",sairGoogle);on("g-desf",desfazerRestauracao);
 on("g-conf",()=>decidirConflito(null));
 on("g-dica-ver",()=>{GS.dica=true;gsSalvar();go("ajustes")});on("g-dica-x",async()=>{GS.dica=true;atualizarDrive();await gsSalvar()})}
function atualizarDrive(){if(!DRIVE_ON)return;const c=$("#drive-card");if(c){c.outerHTML=htmlDrive();bindDrive($("#main"))}const a=$("#drive-aviso");if(a){a.outerHTML=htmlAvisoDrive();bindDrive($("#main"))}}
async function driveIniciar(){if(!DRIVE_ON)return;
 try{GS=(await iget("gsync"))||{};GT=(await iget("gtok"))||null;_temSeg=!!(await iget("seguranca"))}catch(e){GS={}}
 _gPronto=true;
 window.addEventListener("online",()=>{if(_gErro==="offline")_gErro="";atualizarDrive();if(!GS.conectado)return;if(tokenValido()){if(GS.sujo)agendar(2000)}else tentarSilencioso()});
 window.addEventListener("offline",()=>atualizarDrive());
 document.addEventListener("visibilitychange",()=>{if(document.hidden||!GS.conectado)return;if(tokenValido()){if(GS.sujo)agendar(2000)}else tentarSilencioso();atualizarDrive()});
 if(GS.conectado||view==="ajustes")carregarGIS().catch(()=>{});
 render();if(GS.conectado&&tokenValido())agendar(3000);else if(GS.conectado)tentarSilencioso()}

/* ---------- arrastar para o lado para excluir (v1.6) ----------
   Linhas de Lançamentos, compras da fatura (aba Cartão) e aportes/resgates (aba Investimentos).
   Arrastar para a esquerda mostra "Excluir"; arrastar até o fim exclui direto. Depois de excluir, "Desfazer" por 5 s. */
const SW_ABRE=88, SW_LIMIAR=10, SW_TEMPO=5000;
const SW_LIXO='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M4 7h16M10 4h4M6.5 7l1 13h9l1-13M10 11v6M14 11v6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function swWrap(k,id,html,iv){return '<div class="swp" data-swk="'+k+'" data-swid="'+esc(id)+'"'+(iv?' data-swiv="'+esc(iv)+'"':'')+'><button type="button" class="swp-a" tabindex="-1" aria-hidden="true">Excluir</button>'+html+'<button type="button" class="swp-d" tabindex="-1" aria-hidden="true" title="Excluir">'+SW_LIXO+'</button></div>'}
function linhaFat(p,html){if(p.cp.tx)return swWrap("tx",p.cp.tx.id,html);if(p.cp.rec)return html;return swWrap("cp",p.cp.id,html)}
function htmlDicaArr(dentro){if(!D||!D.prefs||D.prefs.dicaArrastar)return "";return '<div class="dica-arr'+(dentro?" em":"")+'" role="note"><span>Dica: arraste para o lado para excluir</span><button type="button" class="dica-x" aria-label="Fechar dica">×</button></div>'}
let _swAberto=null,_swG=null,_swBloq=false,_swDesf=null;
const swRow=w=>$(".tx",w);
function swMover(w,x,anim){const r=swRow(w);if(!r)return;r.style.transition=anim?"":"none";r.style.transform=x?"translateX("+x+"px)":"";w.classList.toggle("mexendo",!anim&&!!x)}
function swFechar(w,anim){if(!w)return;swMover(w,0,anim!==false);w.classList.remove("aberto");const a=$(".swp-a",w);if(a){a.tabIndex=-1;a.setAttribute("aria-hidden","true")}if(_swAberto===w)_swAberto=null}
function swFecharAberto(){if(_swAberto&&_swAberto.isConnected)swFechar(_swAberto);_swAberto=null}
function swAbrir(w){if(_swAberto&&_swAberto!==w)swFechar(_swAberto);swMover(w,-SW_ABRE,true);w.classList.add("aberto");const a=$(".swp-a",w);if(a){a.tabIndex=0;a.removeAttribute("aria-hidden")}a&&a.setAttribute("aria-label","Excluir");_swAberto=w}
function swLargura(w){return w.getBoundingClientRect().width||320}
document.addEventListener("pointerdown",e=>{
 if(e.pointerType==="mouse"&&e.button!==0)return;
 _swBloq=false;
 const t=e.target;if(!t||!t.closest)return;
 const w=t.closest(".swp");
 if(!w){if(_swAberto&&!t.closest(".swp-a")&&!t.closest("#desfazer"))swFecharAberto();return}
 if(t.closest(".swp-a")||t.closest(".swp-d"))return;
 if(_swAberto&&_swAberto!==w)swFecharAberto();
 _swG={w:w,id:e.pointerId,x0:e.clientX,y0:e.clientY,aberto:w.classList.contains("aberto"),dir:null,dx:0,tipo:e.pointerType,vx:0,tUlt:e.timeStamp,xUlt:e.clientX}
},true);
document.addEventListener("pointermove",e=>{
 const g=_swG;if(!g||e.pointerId!==g.id)return;
 const dx=e.clientX-g.x0,dy=e.clientY-g.y0;
 if(!g.dir){
  if(Math.abs(dx)<SW_LIMIAR&&Math.abs(dy)<SW_LIMIAR)return;
  if(Math.abs(dy)>=Math.abs(dx)){g.dir="v";return}
  g.dir="h";try{g.w.setPointerCapture(g.id)}catch(_){}
  g.w.classList.add("arrastando")}
 if(g.dir!=="h")return;
 if(e.cancelable)e.preventDefault();
 const dt=e.timeStamp-g.tUlt;if(dt>0){g.vx=(e.clientX-g.xUlt)/dt;g.tUlt=e.timeStamp;g.xUlt=e.clientX}
 const L=swLargura(g.w);let x=(g.aberto?-SW_ABRE:0)+dx;
 if(x>0)x=Math.min(x*0.25,24);if(x<-L)x=-L;
 g.dx=x;swMover(g.w,x,false)
},true);
function swSoltar(e,cancelado){
 const g=_swG;if(!g||e.pointerId!==g.id)return;_swG=null;
 g.w.classList.remove("arrastando");
 if(g.dir!=="h"){if(g.aberto&&g.dir===null&&!cancelado){/* toque simples numa linha aberta: fecha, sem abrir a edição */swFechar(g.w);_swBloq=true}return}
 _swBloq=true;
 if(cancelado){if(g.aberto)swAbrir(g.w);else swFechar(g.w);return}
 const L=swLargura(g.w),x=g.dx;
 if(x<=-L*0.55){swExcluir(g.w);return}
 if(x<=-SW_ABRE*0.5||(x<0&&g.vx<-0.5&&!g.aberto))swAbrir(g.w);
 else if(g.aberto&&x>-SW_ABRE*0.5&&g.vx>0.3)swFechar(g.w);
 else if(g.aberto&&x<=-SW_ABRE*0.5)swAbrir(g.w);
 else swFechar(g.w)}
document.addEventListener("pointerup",e=>swSoltar(e,false),true);
document.addEventListener("pointercancel",e=>swSoltar(e,true),true);
/* Depois de arrastar, o clique que vem em seguida não abre a edição nem aperta botões da linha. */
document.addEventListener("click",e=>{
 const t=e.target;if(!t||!t.closest)return;
 const fecharDica=t.closest(".dica-x");
 if(fecharDica){e.preventDefault();e.stopPropagation();D.prefs.dicaArrastar=true;save();$$(".dica-arr").forEach(d=>d.remove());return}
 const acao=t.closest(".swp-a,.swp-d");
 if(acao){e.preventDefault();e.stopPropagation();const w=acao.closest(".swp");if(w)swExcluir(w);return}
 if(_swBloq&&t.closest(".swp")){_swBloq=false;e.preventDefault();e.stopPropagation();return}
 const w=t.closest(".swp");
 if(w&&w.classList.contains("aberto")){e.preventDefault();e.stopPropagation();swFechar(w)}
},true);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&_swAberto)swFecharAberto()});
window.addEventListener("scroll",()=>{if(_swAberto&&!_swG)swFecharAberto()},{passive:true});
function swAchar(w){const k=w.dataset.swk,id=w.dataset.swid;
 if(k==="tx"){const i=D.tx.findIndex(x=>x.id===id);return i<0?null:{k:k,arr:"tx",i:i,item:D.tx[i]}}
 if(k==="cp"){const i=D.compras.findIndex(x=>x.id===id);return i<0?null:{k:k,arr:"compras",i:i,item:D.compras[i]}}
 if(k==="mv"){const v=D.invest.find(x=>x.id===w.dataset.swiv);if(!v||!Array.isArray(v.movs))return null;const i=v.movs.findIndex(x=>x.id===id);return i<0?null:{k:k,v:v,i:i,item:v.movs[i]}}
 return null}
async function swExcluir(w){
 const o=swAchar(w);if(!o){swFechar(w);return}
 if(_swAberto===w)_swAberto=null;
 swMover(w,-swLargura(w),true);w.classList.add("saindo");
 await new Promise(r=>setTimeout(r,170));
 const atual=swAchar(w);if(!atual){render();return}
 if(atual.k==="mv")atual.v.movs.splice(atual.i,1);else D[atual.arr].splice(atual.i,1);
 await save();render();
 mostrarDesfazer(atual)}
function mostrarDesfazer(o){
 let s=$("#desfazer");if(!s){s=document.createElement("div");s.id="desfazer";s.className="desfazer hide";s.setAttribute("role","status");s.setAttribute("aria-live","polite");document.body.appendChild(s)}
 const txt=o.k==="cp"?"Compra excluída":o.k==="mv"?(o.item.tipo==="aporte"?"Aporte excluído":"Resgate excluído"):"Lançamento excluído";
 s.innerHTML='<span>'+txt+'</span><button type="button" id="desfazer-b">Desfazer</button>';
 s.classList.remove("hide");$("#toast").classList.add("hide");
 _swDesf=o;clearTimeout(window._swT);window._swT=setTimeout(esconderDesfazer,SW_TEMPO);
 $("#desfazer-b").onclick=async()=>{const u=_swDesf;esconderDesfazer();if(!u)return;await swRestaurar(u)}}
function esconderDesfazer(){clearTimeout(window._swT);_swDesf=null;const s=$("#desfazer");if(s)s.classList.add("hide")}
async function swRestaurar(u){
 const id=u.item.id;
 if(u.k==="mv"){const v=D.invest.find(x=>x.id===u.v.id);if(!v){toast("Esta aplicação não existe mais.");return}
  if(!Array.isArray(v.movs))v.movs=[];if(v.movs.some(x=>x.id===id))return;v.movs.splice(Math.min(u.i,v.movs.length),0,u.item)}
 else{const a=D[u.arr];if(a.some(x=>x.id===id))return;a.splice(Math.min(u.i,a.length),0,u.item)}
 await save();render();toast(u.k==="cp"?"Compra restaurada.":u.k==="mv"?"Movimento restaurado.":"Lançamento restaurado.")}

/* ---------- companheiros (mascotes) ---------- */
const MC_ORD=()=>MASCOTES.criaturas.map(c=>c.id);
const mcNome=id=>{const c=MASCOTES.criaturas.find(x=>x.id===id);return c?c.nome:""};
const mcSrc=(id,n)=>"mascotes/"+id+"/nivel-"+pad(n)+".webp";
/* Saldo guardado (até hoje): lançamentos em categorias do grupo "Reserva e investimentos" (saídas somam; entradas desse grupo,
   se existirem em backups antigos, subtraem como resgate), mais o valor aplicado em cada aplicação de Investimentos (aportes menos resgates,
   sem rendimento, nunca abaixo de zero), mais o valor inicial opcional informado em Ajustes. */
function guardado(){const h=hoje();let s=D.prefs.guardadoInicial||0;for(const x of D.tx){if(x.data>h)continue;const c=catById(x.cat);if(!c||c.grupo!=="res")continue;s+=x.tipo==="saida"?x.valor:-x.valor}
 for(const v of (D.invest||[])){let a=0;eventosInv(v,h).forEach(e=>{a+=e.tipo==="aporte"?e.valor:-e.valor});s+=Math.max(0,a)}return s}
function mcGuardou(v){window._guardou=true;window._guardouVal=v}
function mcPrefsBackup(){const o={};if(D.prefs.mascote!=null)o.mascote=D.prefs.mascote;if(typeof D.prefs.mascoteMin==="boolean")o.mascoteMin=D.prefs.mascoteMin;if(D.prefs.guardadoInicial)o.guardadoInicial=D.prefs.guardadoInicial;return o}
function mcPrefsDe(p,atual){const o=prefsDoBackup(p,atual);o.pag=atual.pag;return o}
function nivelPara(c){const L=MASCOTES.niveis;if(c<0)return 1;for(let i=L.length-1;i>=0;i--){if(L[i].min!=null&&L[i].min<=c)return L[i].n}return 1}
function infoNivel(c){const L=MASCOTES.niveis,n=nivelPara(c),prox=L[n]||null,atual=L[n-1];let pct=100,falta=0;
 if(prox){falta=prox.min-c;const base=atual.min;pct=base==null?0:Math.max(0,Math.min(100,(c-base)/(prox.min-base)*100))}
 return{n:n,atual:atual,prox:prox,falta:falta,pct:pct,max:!prox}}
function mcTextoFalta(i){if(i.max)return "Nível máximo! Você chegou ao topo.";if(i.n===1)return "Falta "+money(i.falta)+" para chegar a zero.";return "Falta "+money(i.falta)+" para o nível "+i.prox.n+" ("+money(i.prox.min)+")."}
const mcEscolhido=()=>{const m=D.prefs.mascote;return MC_ORD().indexOf(m)>=0?m:null};
function mcImg(id,n,px,cls){return '<img class="mc-img '+(cls||"")+""+'" src="'+mcSrc(id,n)+'" width="'+px+'" height="'+px+'" alt="'+esc(mcNome(id))+', nível '+n+'" decoding="async">'}
function mcOpcoes(sel){return '<div class="mc-grid" id="mc-grid">'+MASCOTES.criaturas.map(c=>'<button type="button" class="mc-op'+(sel===c.id?" on":"")+'" data-id="'+c.id+'" aria-pressed="'+(sel===c.id?"true":"false")+'" aria-label="Escolher '+esc(c.nome)+'">'+mcImg(c.id,6,88)+'<b>'+esc(c.nome)+'</b></button>').join("")+'</div>'}
function mascoteHtml(){
 if(D.prefs.mascote===undefined||D.prefs.mascote===null)return '<section class="card mc-escolha noprint" id="mc-escolha"><p class="lab">Novo por aqui</p><h3>Escolha seu companheiro</h3><p class="small">Ele evolui conforme o seu saldo guardado e mostra quanto falta para o próximo nível. Você pode trocar depois, em Ajustes.</p>'+mcOpcoes(null)+'<button type="button" class="btn ghost sm" id="mc-depois">Escolher depois</button></section>';
 const id=mcEscolhido();if(!id)return "";
 const c=guardado(),i=infoNivel(c);
 if(D.prefs.mascoteMin)return miniHtml(id,i,c,"mc-exp","Expandir o companheiro","+");
 return '<section class="card mascote noprint" id="mc" data-n="'+i.n+'" data-id="'+id+'"><div class="mc-top"><span class="lab">Seu companheiro · '+esc(mcNome(id))+'</span><button type="button" class="mc-min" id="mc-min" aria-label="Minimizar o companheiro" aria-expanded="true">−</button></div>'+
  '<div class="mc-body"><div class="mc-stage" id="mc-stage">'+mcImg(id,i.n,112)+'</div><div class="mc-txt"><p class="mc-nv">Nível '+i.n+' de '+MASCOTES.niveis.length+'</p><p class="mc-fala" id="mc-fala">'+esc(i.atual.fala)+'</p><p class="mc-g">Guardado: <b id="mc-guardado" data-c="'+c+'">'+money(c)+'</b></p></div></div>'+
  '<div class="mc-bar" role="progressbar" aria-label="Progresso para o próximo nível" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(i.pct)+'"><i id="mc-barra" style="width:'+i.pct.toFixed(1)+'%" data-pct="'+i.pct.toFixed(2)+'"></i></div>'+
  '<p class="mc-falta" id="mc-falta" data-falta="'+(i.max?0:i.falta)+'">'+mcTextoFalta(i)+'</p><div class="mc-banner hide" id="mc-banner" role="status" aria-live="polite"></div></section>'}
function miniHtml(id,i,c,idb,rotulo,sinal){return '<button type="button" class="card mc-mini noprint" id="'+idb+'" aria-label="'+rotulo+'" data-n="'+i.n+'"><span class="mc-av mc-stage" id="mc-av">'+mcImg(id,i.n,44)+'</span><span class="mc-mt"><b>'+esc(mcNome(id))+' · nível '+i.n+'</b><span class="t" id="mc-falta">'+(i.max?"Nível máximo":"Falta "+money(i.falta)+" para o nível "+(i.prox.n))+'</span><span class="mc-bar"><i style="width:'+i.pct.toFixed(1)+'%"></i></span></span><span class="mc-chev" aria-hidden="true">'+sinal+'</span></button>'}
function stripHtml(){if(view==="inicio")return "";const id=mcEscolhido();if(!id)return "";return miniHtml(id,infoNivel(guardado()),guardado(),"mc-strip","Abrir o companheiro na tela Início","›")}
function setMascote(id){D.prefs.mascote=id;if(id!=="nenhum"){D.prefs.mascoteNivel=nivelPara(guardado())}save();render()}
function bindMascote(){
 const g=$("#mc-grid");if(g)$$(".mc-op",g).forEach(b=>b.onclick=()=>{setMascote(b.dataset.id);toast(mcNome(b.dataset.id)+" agora é o seu companheiro.")});
 const dp=$("#mc-depois");if(dp)dp.onclick=()=>{D.prefs.mascote="nenhum";save();render();toast("Você pode escolher o companheiro em Ajustes.")};
 const mi=$("#mc-min");if(mi)mi.onclick=()=>{D.prefs.mascoteMin=true;save();render()};
 const ex=$("#mc-exp");if(ex)ex.onclick=()=>{D.prefs.mascoteMin=false;save();render()};
 const st=$("#mc-strip");if(st)st.onclick=()=>go("inicio");
 mascoteEfeitos()}
function mascoteEfeitos(){const id=mcEscolhido();if(!id||!($("#mc-stage")||$("#mc-av")))return;const n=nivelPara(guardado()),ant=D.prefs.mascoteNivel;
 const guard=!!window._guardou;window._guardou=false;
 if(ant!==n){D.prefs.mascoteNivel=n;save()}
 if(ant!=null&&n>ant)celebrar("nivel",n);else if(guard)celebrar("guardou",n)}
function celebrar(tipo,n){const st=$("#mc-stage")||$("#mc-av");if(!st)return;const img=$(".mc-img",st);const reduz=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 st.dataset.reacao=tipo;clearTimeout(window._rt);window._rt=setTimeout(()=>{delete st.dataset.reacao},2400);
 if(!reduz){if(img){img.classList.remove("boing");void img.offsetWidth;img.classList.add("boing")}
  const k=tipo==="nivel"?12:6,box=st.getBoundingClientRect(),R=Math.max(34,box.width*.62);
  for(let j=0;j<k;j++){const s=document.createElement("span"),a=Math.PI*2*j/k+Math.random()*.5,d=R*(.7+Math.random()*.5);s.className="mc-spark";s.style.setProperty("--dx",Math.round(Math.cos(a)*d)+"px");s.style.setProperty("--dy",Math.round(Math.sin(a)*d)+"px");s.style.setProperty("--dl",(j*0.06).toFixed(2)+"s");st.appendChild(s);setTimeout(()=>s.remove(),1800)}
  const o=document.createElement("span");o.className="mc-onda";st.appendChild(o);setTimeout(()=>o.remove(),1000);
  if(tipo==="guardou"&&window._guardouVal){const p=document.createElement("span");p.className="mc-pop";p.textContent="+ "+money(window._guardouVal);st.appendChild(p);setTimeout(()=>p.remove(),1500)}}
 if(tipo==="nivel"){const b=$("#mc-banner");if(b){b.textContent="Subiu para o nível "+n+"! "+MASCOTES.niveis[n-1].fala;b.classList.remove("hide");clearTimeout(window._bt);window._bt=setTimeout(()=>b.classList.add("hide"),6000)}else toast("Subiu para o nível "+n+"!")}
 window._guardouVal=0}
function guardadoAjustesHtml(){const id=mcEscolhido(),c=guardado(),i=infoNivel(c);
 return '<div class="card"><p class="lab">Companheiro</p><p>'+(id?'Seu companheiro é <b>'+esc(mcNome(id))+'</b>, no nível '+i.n+'. Toque em outro para trocar.':'Escolha um companheiro que evolui com o seu saldo guardado.')+'</p>'+mcOpcoes(id)+
 '<div class="acts" style="margin-top:0">'+(id?'<button type="button" class="btn ghost" id="mc-tgl" aria-pressed="'+(D.prefs.mascoteMin?"true":"false")+'">'+(D.prefs.mascoteMin?"Mostrar o companheiro grande":"Minimizar o companheiro")+'</button><button type="button" class="btn ghost" id="mc-off">Não usar companheiro</button>':'')+'</div>'+
 '<p class="small" style="margin-top:12px">O saldo guardado soma o que você lança em categorias do grupo Reserva e investimentos e o valor aplicado em Investimentos (aportes menos resgates, sem contar rendimento), mais o valor inicial abaixo. Hoje: <b id="aj-guardado" data-c="'+c+'">'+money(c)+'</b>.</p>'+
 '<label class="f" for="mc-ini" style="margin-top:10px">Quanto você já tinha guardado antes de usar a Carteira (opcional)</label><div class="valor"><span>R$</span><input id="mc-ini" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" value="'+fmtIn(D.prefs.guardadoInicial||0)+'"></div><button type="button" class="btn ghost sm" id="mc-ini-ok">Salvar valor inicial</button></div>'}
function bindAjustesMascote(){
 const t=$("#mc-tgl");if(t)t.onclick=()=>{D.prefs.mascoteMin=!D.prefs.mascoteMin;save();render()};
 const o=$("#mc-off");if(o)o.onclick=()=>{D.prefs.mascote="nenhum";save();render();toast("Companheiro desativado. Você pode escolher de novo aqui.")};
 const iv=$("#mc-ini");if(iv){iv.addEventListener("input",e=>{const c=e.target.value.replace(/[^\d,.]/g,"");if(c!==e.target.value)e.target.value=c});
  $("#mc-ini-ok").onclick=()=>{D.prefs.guardadoInicial=parseVal(iv.value);save();iv.value=fmtIn(D.prefs.guardadoInicial);toast("Valor inicial salvo.");render()}}}
function prefsDoBackup(p,atual){const o=Object.assign({},atual);if(!p)return o;
 if(PAGS.indexOf(p.pag)>=0)o.pag=p.pag;
 if(p.mascote==="nenhum"||MC_ORD().indexOf(p.mascote)>=0)o.mascote=p.mascote;
 if(typeof p.mascoteMin==="boolean")o.mascoteMin=p.mascoteMin;
 if(Number.isInteger(p.guardadoInicial)&&p.guardadoInicial>=0&&p.guardadoInicial<1e13)o.guardadoInicial=p.guardadoInicial;
 if(Number.isInteger(p.mascoteNivel)&&p.mascoteNivel>=1&&p.mascoteNivel<=MASCOTES.niveis.length)o.mascoteNivel=p.mascoteNivel;
 return o}

self.MMAcesso && self.MMAcesso.iniciar(boot);
