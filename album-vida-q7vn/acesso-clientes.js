/* Acesso dos aplicativos My Mentor. Todos usam o mesmo código de acesso. */
(function () {
  "use strict";
  var script = document.currentScript;
  var BASE = new URL("./", script.src);
  var WORKER = "https://mymentor-acesso.hugocostacelular.workers.dev";
  var GRACA = 7 * 24 * 3600 * 1000;
  var K = { token: "mm_token", bloqueado: "mm_token_bloqueado", ok: "mm_ultimo_ok", nome: "mm_nome", dev: "mm_device_id" };
  var APPS = {
    "/app/": { nome: "My Mentor", principal: true, manifest: "manifest.json", inicio: "/app/index.html" },
    "/diario-emocional-jyhe/": { nome: "Diário Emocional", db: "mm-diario-jyhe", app: "diario-emocional", arquivo: "diario-emocional-backup-" },
    "/r/7866f0dd/": { nome: "Carteira", db: "mm-carteira-7866f0dd", app: "carteira-mymentor", arquivo: "carteira_backup_" },
    "/tempo-tarefa-48cm/": { nome: "Tempo da Tarefa", db: "mm-tarefas-48cm", app: "tempo-da-tarefa", arquivo: "tempo-da-tarefa-backup-" },
    "/planos-ramos-8hvy/": { nome: "Planos em Ramos", db: "mm-planos-8hvy", app: "planos-em-ramos", arquivo: "Planos em Ramos - backup " },
    "/album-vida-q7vn/": { nome: "Álbum da Vida" }
  };
  var A = APPS[BASE.pathname];
  if (!A) return;
  A.manifest = A.manifest || "manifest.webmanifest";
  A.inicio = A.inicio || BASE.pathname;
  var RECEBIDO = "mm_acesso_recebido:" + BASE.pathname;
  var ua = navigator.userAgent || "";
  var ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var iframe = false;
  try { iframe = window.self !== window.top; } catch (e) { iframe = true; }
  var instalado = navigator.standalone === true || !!(window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches));
  var inicial = new URL(location.href);
  var daSite = false, entrante = null;
  if (!iframe) {
    var hf = inicial.hash.match(/^#mm_t=([^&]+)$/);
    if (hf) { try { entrante = decodeURIComponent(hf[1]); daSite = true; } catch (e) {} }
    else if (inicial.searchParams.get("mm_t")) entrante = inicial.searchParams.get("mm_t");
    else if (inicial.searchParams.get("t") && inicial.searchParams.get("instalar") === "1") entrante = inicial.searchParams.get("t");
  }
  var modoInstalar = !iframe && !instalado && inicial.searchParams.get("instalar") === "1" &&
    (inicial.searchParams.get("cliente") === "1" || inicial.searchParams.get("mm_t") !== null || !!entrante || inicial.searchParams.get("t") !== null);
  var modoSessao = "mm_acesso_instalar:" + BASE.pathname;
  try {
    if (modoInstalar) sessionStorage.setItem(modoSessao, "1");
    else if (!iframe && !instalado && sessionStorage.getItem(modoSessao) === "1" && inicial.searchParams.get("cliente") === "1") modoInstalar = true;
  } catch (e) {}

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) {
    try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; }
  }
  function ativo() { return get(K.token); }
  function atual() { return get(K.token) || get(K.bloqueado); }
  function salvo() { return formato(atual()) ? atual() : null; }
  function formato(t) { return typeof t === "string" && t.length <= 2000 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t); }
  function emGraca() {
    var t = parseInt(get(K.ok) || "0", 10);
    return !!ativo() && t > 0 && Date.now() - t < GRACA;
  }
  function guardar(t, nome) {
    set(K.token, t);
    set(K.bloqueado, null);
    set(K.ok, String(Date.now()));
    if (nome) set(K.nome, nome);
    try {
      var p = t.split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
      while (p.length % 4) p += "=";
      var d = JSON.parse(atob(p));
      if (d && typeof d.d === "string") set(K.dev, d.d);
    } catch (e) {}
    return get(K.token) === t;
  }
  function guardarBloqueado(t) {
    set(K.bloqueado, t);
    set(K.token, null);
    set(K.ok, null);
    return get(K.bloqueado) === t;
  }
  function dispositivo() {
    var d = get(K.dev);
    if (!d) {
      var b = crypto.getRandomValues(new Uint8Array(16));
      d = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      set(K.dev, d);
    }
    return d;
  }
  function post(rota, corpo) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer;
    var limite = new Promise(function (_, rejeitar) {
      timer = setTimeout(function () { if (ctl) ctl.abort(); rejeitar(new Error("Sem conexão. Tente novamente.")); }, 7000);
    });
    var pedido = fetch(WORKER + rota, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo), cache: "no-store", signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      return r.json().then(function (j) {
        if (r.status >= 500) throw new Error("O servidor não respondeu. Tente novamente.");
        return j;
      });
    });
    return Promise.race([pedido, limite]).finally(function () { clearTimeout(timer); });
  }

  function limparURL(manterEntrante) {
    try {
      var u = new URL(location.href);
      ["mm_t", "t", "mm_inicio"].forEach(function (p) {
        if (p === "t" && u.searchParams.get("instalar") !== "1") return;
        u.searchParams.delete(p);
      });
      if (/^#mm_t=/.test(u.hash)) u.hash = "";
      if (instalado) { u.searchParams.delete("instalar"); u.searchParams.delete("cliente"); }
      if (manterEntrante) u.searchParams.set("mm_t", manterEntrante);
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  var bip = null, concluiuInstalacao = false;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); bip = e;
    if (modoInstalar && estado === "instalar") render(true);
  });
  window.addEventListener("appinstalled", function () {
    concluiuInstalacao = true; bip = null;
    if (salvo()) limparURL(null);
    if (modoInstalar && estado === "instalar") render(true);
  });

  var manifestoAtual = "";
  function urlInstalacao(t) {
    var u = new URL(A.inicio, BASE);
    u.searchParams.set("mm_t", t);
    u.searchParams.set("mm_inicio", "1");
    return u.href;
  }
  function personalizar(m, t) {
    m = JSON.parse(JSON.stringify(m));
    var origem = new URL(A.manifest, BASE);
    var start = new URL(m.start_url || A.inicio, origem);
    // Preserva a identidade do aplicativo já instalado.
    var idBase;
    try { idBase = new URL(BASE.pathname, BASE.origin); } catch (e) { idBase = new URL(BASE.pathname, BASE); }
    m.id = m.id ? idBase.href : new URL(BASE.pathname, BASE).href;
    m.start_url = urlInstalacao(t);
    m.scope = new URL(m.scope || BASE.pathname, origem).href;
    if (Array.isArray(m.icons)) m.icons.forEach(function (i) { i.src = new URL(i.src, origem).href; });
    if (Array.isArray(m.shortcuts)) m.shortcuts.forEach(function (i) {
      i.url = new URL(i.url, origem).href;
      if (Array.isArray(i.icons)) i.icons.forEach(function (x) { x.src = new URL(x.src, origem).href; });
    });
    return m;
  }
  function trocarManifesto(href) {
    var antigos = document.querySelectorAll('link[rel="manifest"]');
    var novo = document.createElement("link");
    novo.rel = "manifest"; novo.href = href;
    for (var i = 0; i < antigos.length; i++) antigos[i].remove();
    document.head.appendChild(novo);
  }
  function prepararManifesto() {
    if (iframe || instalado) return Promise.resolve();
    var t = ativo();
    if (!t) {
      if (manifestoAtual) { manifestoAtual = ""; trocarManifesto(new URL(A.manifest, BASE).href); }
      return Promise.resolve();
    }
    if (manifestoAtual === t && navigator.serviceWorker && navigator.serviceWorker.controller) return Promise.resolve();
    // Um manifesto na mesma origem, gerado pelo service worker, é o endereço mais simples para o Safari.
    function usarSW() {
      if (ativo() !== t) return;
      var u = new URL(A.manifest, BASE);
      u.searchParams.set("mm_manifesto", t);
      trocarManifesto(u.href);
      manifestoAtual = t;
    }
    if (navigator.serviceWorker && navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL === new URL("sw.js", BASE).href && controladorAtualizado()) {
      usarSW();
      return Promise.resolve();
    }
    return fetch(new URL(A.manifest, BASE).href).then(function (r) {
      if (!r.ok) throw new Error("manifest");
      return r.json();
    }).then(function (m) {
      if (ativo() !== t) return;
      if (navigator.serviceWorker && navigator.serviceWorker.controller && controladorAtualizado()) { usarSW(); return; }
      var json = JSON.stringify(personalizar(m, t));
      trocarManifesto("data:application/manifest+json;charset=utf-8," + encodeURIComponent(json));
      manifestoAtual = t;
    }).catch(function () {});
  }

  var swNovo = false;
  function controladorAtualizado() { return swNovo; }
  function consultarSW() {
    try {
      var c = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!c) return;
      var ch = new MessageChannel();
      ch.port1.onmessage = function (e) {
        if (e.data && e.data.mmAcesso === 1) {
          var antes = swNovo; swNovo = true;
          if (!antes && ativo() && !instalado && !iframe) prepararManifesto();
        }
      };
      c.postMessage({ tipo: "mm-acesso" }, [ch.port2]);
    } catch (e) {}
  }

  var estado = "", mensagem = "", host = null, root = null, iniciado = false, bootFn = null;
  var instalacaoLiberada = false, entradaPendente = !!entrante, ocupado = false;
  var dadosExistentes = false;
  var domPronto = new Promise(function (r) {
    if (document.readyState !== "loading") r(); else document.addEventListener("DOMContentLoaded", function () { r(); }, { once: true });
  });

  var estilo = document.createElement("style");
  estilo.textContent =
    "html.mm-acesso-fechado body>*:not(#mm-acesso-host){visibility:hidden!important;pointer-events:none!important}" +
    "#mm-acesso-host{visibility:visible!important}" +
    ".mm-transferir{margin:20px 0;padding:16px;border:1px solid rgba(168,134,85,.65);border-radius:8px}" +
    ".mm-transferir summary{cursor:pointer;font-weight:600}.mm-transferir p{font-size:14px;line-height:1.5}" +
    ".mm-transferir button{min-height:44px;padding:10px 16px;border:0;border-radius:4px;background:#9E3B24;color:#EEE7DB;font:inherit;cursor:pointer}" +
    ".mm-transferir textarea{width:100%;min-height:90px;box-sizing:border-box}";
  document.head.appendChild(estilo);
  if (!A.principal || modoInstalar) document.documentElement.classList.add("mm-acesso-fechado");

  function el(tag, texto, cls) {
    var e = document.createElement(tag);
    if (texto != null) e.textContent = texto;
    if (cls) e.className = cls;
    return e;
  }
  function botao(texto, fn, cls) {
    var b = el("button", texto, cls || "");
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }
  function link(texto, href, cls) {
    var a = el("a", texto, cls || "");
    a.href = href;
    return a;
  }
  function whatsapp() {
    var a = link("Falar pelo WhatsApp", "https://wa.me/5531984239778", "btn");
    a.target = "_blank"; a.rel = "noopener noreferrer";
    return a;
  }
  function criarHost() {
    if (host) return;
    host = document.createElement("div"); host.id = "mm-acesso-host";
    root = host.attachShadow({ mode: "open" });
    document.body.appendChild(host);
  }
  function inertizar(fechar) {
    Array.prototype.forEach.call(document.body.children, function (c) {
      if (c === host || c.tagName === "SCRIPT" || c.tagName === "STYLE") return;
      if (fechar) {
        if (!c.hasAttribute("data-mm-inert")) {
          c.setAttribute("data-mm-inert", c.inert ? "1" : "0");
        }
        c.inert = true;
      } else if (c.hasAttribute("data-mm-inert")) {
        c.inert = c.getAttribute("data-mm-inert") === "1";
        c.removeAttribute("data-mm-inert");
      }
    });
  }
  function liberar() {
    if (!modoInstalar) document.documentElement.classList.add("mm-acesso-liberado");
    if (modoInstalar) { mostrar("instalar"); prepararManifesto(); return; }
    estado = "aberto"; mensagem = "";
    document.documentElement.classList.remove("mm-acesso-fechado");
    if (host) host.hidden = true;
    if (document.body) inertizar(false);
    if (!iniciado && bootFn) { iniciado = true; bootFn(); }
    prepararManifesto();
  }
  function mostrar(novo, msg) {
    estado = novo;
    document.documentElement.classList.remove("mm-acesso-liberado");
    if (msg !== undefined) mensagem = msg || "";
    document.documentElement.classList.add("mm-acesso-fechado");
    domPronto.then(function () { render(false); });
  }

  function abrirDB() {
    return new Promise(function (resolve, reject) {
      if (!A.db || !window.indexedDB) { resolve(null); return; }
      var inexistente = false, req;
      try { req = indexedDB.open(A.db); } catch (e) { reject(e); return; }
      req.onupgradeneeded = function () { inexistente = true; req.transaction.abort(); };
      req.onerror = function () { if (inexistente) resolve(null); else reject(req.error); };
      req.onblocked = function () { reject(new Error("Banco de dados ocupado.")); };
      req.onsuccess = function () {
        var db = req.result;
        db.onversionchange = function () { db.close(); };
        resolve(db);
      };
    });
  }
  function lerDados() {
    return abrirDB().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve, reject) {
        if (!db.objectStoreNames.contains("kv")) { db.close(); resolve(null); return; }
        var tx = db.transaction("kv", "readonly"), os = tx.objectStore("kv");
        var d = os.get("data"), m = os.get("meta");
        tx.oncomplete = function () { db.close(); resolve(d.result === undefined ? null : { data: d.result, meta: m.result || null }); };
        tx.onerror = tx.onabort = function () { db.close(); reject(tx.error || new Error("Não foi possível ler os dados.")); };
      });
    });
  }
  function hoje() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  async function descriptografar(rec, meta, pin) {
    var enc = new TextEncoder();
    var base = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
    var key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: meta.salt, iterations: meta.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    var pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: rec.iv }, key, rec.ct);
    return JSON.parse(new TextDecoder().decode(pt));
  }
  function montarBackup(d) {
    var o, clone = JSON.parse(JSON.stringify(d));
    if (A.app === "diario-emocional") o = { app: A.app, v: 1, exportado: new Date().toISOString(), dados: d };
    else if (A.app === "carteira-mymentor") {
      clone.prefs = Object.assign({}, clone.prefs || {}, { lastBackup: hoje() });
      o = { app: A.app, versao: 1, exportado: new Date().toISOString(), dados: { v: 1, cats: clone.cats, tx: clone.tx, rec: clone.rec, cartoes: clone.cartoes, compras: clone.compras, pagas: clone.pagas, invest: clone.invest, prefs: clone.prefs } };
    } else if (A.app === "tempo-da-tarefa") o = { app: A.app, v: 1, exportado: new Date().toISOString(), dados: { v: 1, app: A.app, reg: d.reg, prefs: d.prefs } };
    else if (A.app === "planos-em-ramos") o = { exportado: new Date().toISOString(), origem: "arquivo", v: 1, app: A.app, planos: d.planos, prefs: d.prefs };
    return o;
  }
  async function baixarBackup(caixa, msg, pinFornecido) {
    msg.textContent = "";
    try {
      var r = await lerDados();
      if (!r) { msg.textContent = "Ainda não há dados deste aplicativo salvos aqui."; return; }
      var d = r.data;
      if (r.meta && r.meta.enc) {
        if (pinFornecido == null) {
          if (!caixa.querySelector(".pin")) {
            var pinBox = el("div", null, "pin");
            var lab = el("label", "PIN atual deste aplicativo");
            var input = el("input"); input.type = "password"; input.inputMode = "numeric"; input.id = "pin-backup"; input.autocomplete = "off"; lab.htmlFor = input.id;
            pinBox.appendChild(lab); pinBox.appendChild(input);
            pinBox.appendChild(botao("Confirmar PIN e baixar", function () { baixarBackup(caixa, msg, input.value.trim()); }, "btn"));
            caixa.insertBefore(pinBox, msg);
            input.focus();
          } else caixa.querySelector(".pin input").focus();
          return;
        }
        try { d = await descriptografar(d, r.meta, pinFornecido); }
        catch (e) { msg.textContent = "PIN incorreto. Confira e tente novamente."; return; }
      }
      var blob = new Blob([JSON.stringify(montarBackup(d), null, 1)], { type: "application/json" });
      var url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = A.arquivo + hoje() + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      var p = caixa.querySelector(".pin"); if (p) p.remove();
      msg.textContent = "Backup baixado. Guarde o arquivo em um lugar seguro, pois ele não é criptografado.";
    } catch (e) {
      msg.textContent = "Não consegui baixar o backup. Tente novamente e não apague este aplicativo.";
    }
  }
  function secaoBackup() {
    var caixa = el("div", null, "backup");
    caixa.appendChild(botao("Baixar backup", function () { baixarBackup(caixa, msg); }, "btn"));
    var msg = el("p", "", "status"); msg.setAttribute("role", "status");
    caixa.appendChild(msg);
    return caixa;
  }

  async function entrar(valor) {
    var r;
    try { r = await post("/redeem", { code: valor.trim(), deviceId: dispositivo() }); }
    catch (e) { throw new Error("Sem conexão. Tente novamente."); }
    if (!r || !r.ok || !r.token) {
      throw new Error((r && r.erro) || "Não foi possível validar o código.");
    }
    if (!guardar(r.token, r.nome)) throw new Error("Este navegador não permite salvar seu acesso.");
  }

  var ultimoRender = "";
  function render(forcar) {
    if (!document.body) return;
    criarHost();
    if (estado === "aberto") return;
    if (estado === "verificar" && ultimoRender === "verificar" && !forcar) return;
    // Não apaga o formulário durante verificações automáticas.
    if (!forcar && ultimoRender === estado && ["instalar", "codigo", "bloqueado", "offline", "apos"].indexOf(estado) >= 0) {
      var erroAtual = root.querySelector(".erro");
      if (erroAtual) erroAtual.textContent = mensagem;
      host.hidden = false; inertizar(true);
      return;
    }
    var codigoAnterior = root.querySelector("#codigo");
    var valorAnterior = codigoAnterior ? codigoAnterior.value : "";
    ultimoRender = estado;
    root.innerHTML = "";
    var css = document.createElement("style");
    css.textContent =
      ":host{all:initial;position:fixed!important;inset:0!important;z-index:2147483647!important;display:block!important;visibility:visible!important;overflow:auto!important;background:#17140F!important}" +
      ":host([hidden]){display:none!important}*{box-sizing:border-box}" +
      ".tela{min-height:100%;padding:calc(28px + env(safe-area-inset-top)) 20px calc(32px + env(safe-area-inset-bottom));display:flex;justify-content:center;align-items:flex-start;font-family:Manrope,Arial,sans-serif;color:#EEE7DB;line-height:1.5}" +
      ".painel{width:100%;max-width:440px;margin-top:12px}h1{font-family:Fraunces,Georgia,serif;font-size:32px;font-weight:400;line-height:1.15;margin:8px 0 18px}" +
      ".marca{font-family:Fraunces,Georgia,serif;font-size:24px;color:#EEE7DB;padding-bottom:20px;border-bottom:1px solid #A88655;margin-bottom:28px}" +
      ".rotulo{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#C5A577;margin:0}" +
      "p{margin:0 0 16px;font-size:16px}.aviso{padding:16px;background:#EEE7DB;color:#17140F;border-radius:4px;margin:0 0 16px}.aviso p:last-child{margin:0}" +
      ".btn{display:flex;width:100%;min-height:48px;align-items:center;justify-content:center;padding:12px 16px;border:1px solid #9E3B24;border-radius:4px;background:#9E3B24;color:#EEE7DB;font:600 16px/1.35 Manrope,Arial,sans-serif;text-align:center;text-decoration:none;cursor:pointer;margin:0 0 12px}" +
      ".secundario{background:transparent;border-color:#A88655;color:#EEE7DB}.btn:disabled{opacity:.6;cursor:default}" +
      ".btn:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid #EEE7DB;outline-offset:3px}" +
      "label{display:block;font-size:14px;margin:20px 0 8px}input,textarea{display:block;width:100%;padding:13px;border:1px solid #A88655;border-radius:4px;background:#EEE7DB;color:#17140F;font:16px Manrope,Arial,sans-serif;margin-bottom:12px}" +
      "#codigo{text-transform:uppercase}#codigo.chave{text-transform:none}.erro{color:#FFD2BF;font-size:15px;margin:10px 0}.erro:empty,.status:empty{display:none}.status{font-size:14px}" +
      "ol{padding-left:24px;margin:0 0 22px}li{padding:5px 0;font-size:16px}.rodape{margin-top:24px;padding-top:20px;border-top:1px solid rgba(168,134,85,.5);font-size:14px}.voltar{display:block;text-align:center;color:#EEE7DB;margin-top:24px;padding:10px}" +
      "details{margin-bottom:18px;margin-top:20px;border-top:1px solid rgba(168,134,85,.5);padding-top:16px}summary{cursor:pointer;padding:6px 0;font-weight:600}details p{font-size:14px;margin-top:12px}textarea{min-height:90px}" +
      "@media(min-width:700px){.tela{align-items:center}.painel{margin:0}}";
    root.appendChild(css);
    var tela = el("div", null, "tela"), p = el("div", null, "painel");
    p.setAttribute("role", "dialog"); p.setAttribute("aria-modal", "true"); p.setAttribute("aria-label", A.nome);
    tela.appendChild(p); root.appendChild(tela);
    p.appendChild(el("div", "My Mentor", "marca"));
    p.appendChild(el("p", A.nome, "rotulo"));
    var erro = el("p", mensagem || "", "erro"); erro.setAttribute("role", "alert");

    if (estado === "verificar") {
      p.appendChild(el("h1", "Conferindo seu acesso"));
      p.appendChild(el("p", "Aguarde um instante."));
    } else if (estado === "instalar") {
      p.appendChild(el("h1", concluiuInstalacao ? "Aplicativo salvo" : "Salvar na tela inicial"));
      if (concluiuInstalacao) {
        p.appendChild(el("p", "Agora abra " + A.nome + " pelo ícone na tela inicial do seu celular. Você não precisará digitar o código."));
      } else if (ios) {
        var safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA/.test(ua);
        if (!safari) p.appendChild(el("p", "Abra o site mymentorpsi.com.br no Safari para salvar o aplicativo na tela inicial."));
        var ol = el("ol");
        [
          "No Safari, toque em Compartilhar (o quadrado com uma seta para cima). Em algumas versões, essa opção fica no menu de três pontos.",
          "Escolha Adicionar à Tela de Início.",
          "Se aparecer uma opção para abrir como aplicativo, deixe-a ativada. Depois, toque em Adicionar.",
          "Abra o aplicativo pelo novo ícone. Se você já o salvou antes, use o ícone antigo para não perder seus dados."
        ].forEach(function (x) { ol.appendChild(el("li", x)); });
        p.appendChild(ol);
        p.appendChild(el("p", "Se o ícone pedir um código, use o mesmo código que eu te enviei."));
      } else {
        if (bip) {
          p.appendChild(el("p", "Toque no botão abaixo para salvar o aplicativo no seu celular."));
          p.appendChild(botao("Instalar aplicativo", function () {
            if (!bip) return;
            var evento = bip; bip = null;
            evento.prompt();
            Promise.resolve(evento.userChoice).catch(function () {}).then(function () { if (estado === "instalar") render(true); });
          }, "btn"));
        }
        p.appendChild(el("p", bip ? "Se preferir, use o menu do navegador:" : "Para salvar o aplicativo pelo menu do navegador:"));
        var lista = el("ol");
        lista.appendChild(el("li", /Android/.test(ua) ? "No Chrome, toque nos três pontos no canto da tela." : "Abra o menu do navegador ou use o ícone de instalação ao lado da barra de endereço."));
        lista.appendChild(el("li", "Escolha Instalar app, Instalar aplicativo ou Adicionar à tela inicial."));
        lista.appendChild(el("li", "Depois, abra o aplicativo pelo ícone salvo."));
        p.appendChild(lista);
      }
      p.appendChild(el("p", "Se você já usa este aplicativo, feche esta página e abra o ícone que já estava no celular. Não reinstale: seus dados continuam no ícone antigo.", "aviso"));
      if (dadosExistentes && A.db) p.appendChild(secaoBackup());
      var voltar = link("Voltar para a área de Clientes", retornoSite(), "voltar");
      p.appendChild(voltar);
    } else {
      var bloqueado = estado === "bloqueado", offline = estado === "offline";
      p.appendChild(el("h1", bloqueado ? "Acesso bloqueado" : offline ? "Conecte-se à internet" : "Digite seu código de acesso"));
      if (bloqueado) {
        p.appendChild(erro);
        p.appendChild(el("p", "Seus dados continuam salvos neste aplicativo. Quando eu reativar seu acesso, ele volta a funcionar aqui mesmo."));
        p.appendChild(whatsapp());
        p.appendChild(botao("Verificar novamente", function () { verificar(); }, "btn secundario"));
      } else if (offline) {
        p.appendChild(el("p", "Preciso de conexão para confirmar seu acesso. Seus dados continuam salvos neste aplicativo."));
        p.appendChild(botao("Tentar novamente", function () { if (entradaPendente) iniciarFluxo(); else verificar(); }, "btn"));
        p.appendChild(erro);
      } else {
        if (A.db) {
          var nota = el("div", null, "aviso");
          var np = el("p"); np.appendChild(el("strong", "Não reinstale, digite aqui o código que eu te enviar."));
          nota.appendChild(np);
          nota.appendChild(el("p", "Seus registros continuam neste aplicativo."));
          if (dadosExistentes || instalado || iniciado) {
            np.textContent = "";
            np.appendChild(el("strong", "Não reinstale, digite aqui o código que eu te enviei."));
            p.appendChild(nota);
            p.appendChild(secaoBackup());
          } else p.appendChild(nota);
        }
      }

      var area = (bloqueado || offline) ? el("details") : el("div");
      if (bloqueado || offline) area.appendChild(el("summary", "Digitar meu código novamente"));
      if (offline || bloqueado) {
        if (A.db) p.appendChild(secaoBackup());
      }
      var form = el("form"); form.noValidate = true;
      var lab = el("label", "Código de acesso"); lab.htmlFor = "codigo";
      var inp = el("input"); inp.id = "codigo"; inp.type = "text"; inp.autocomplete = "off";
      inp.setAttribute("autocapitalize", "characters"); inp.spellcheck = false;
      inp.placeholder = "MM-XXXX-XXXX"; inp.maxLength = 14; inp.value = valorAnterior;
      form.appendChild(lab); form.appendChild(inp);
      var enviar = el("button", "Entrar", "btn"); enviar.type = "submit";
      if (!bloqueado && !offline) form.appendChild(erro);
      else {
        var erroForm = el("p", "", "erro erro-form"); erroForm.setAttribute("role", "alert"); form.appendChild(erroForm);
      }
      form.appendChild(enviar);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (ocupado) return;
        var alvo = form.querySelector(".erro");
        var v = inp.value.trim();
        if (!v) { alvo.textContent = "Digite o código que eu te enviei."; return; }
        ocupado = true; enviar.disabled = true; alvo.textContent = "";
        entrar(v).then(function () {
          ocupado = false; sequencia++;
          entradaPendente = false;
          limparURL(modoInstalar && ios ? ativo() : null);
          liberar();
        }).catch(function (err) {
          ocupado = false; enviar.disabled = false;
          alvo.textContent = err.message || "Não foi possível validar o código.";
        });
      });
      area.appendChild(form);
      area.appendChild(el("p", "Use o mesmo código que eu te enviei em qualquer aplicativo ou no site, quantas vezes precisar.", "status"));
      p.appendChild(area);
      if (!bloqueado) {
        var rod = el("div", null, "rodape");
        rod.appendChild(el("p", "Não recebeu o código ou precisa de ajuda?"));
        rod.appendChild(whatsapp()); p.appendChild(rod);
      }
      if (modoInstalar) p.appendChild(link("Voltar para a área de Clientes", retornoSite(), "voltar"));
    }
    host.hidden = false;
    inertizar(true);
  }

  function retornoSite() {
    try {
      if (document.referrer) {
        var r = new URL(document.referrer);
        if ((r.hostname === "mymentorpsi.com.br" || r.hostname === "www.mymentorpsi.com.br") && /^\/clientes\//.test(r.pathname)) return r.origin + "/clientes/";
      }
    } catch (e) {}
    return "https://mymentorpsi.com.br/clientes/";
  }

  var sequencia = 0;
  async function verificar(opcoes) {
    if (ocupado) return;
    var seq = ++sequencia;
    var t = atual();
    if (!t) {
      if (!A.principal || modoInstalar) mostrar("codigo", mensagem || "");
      return;
    }
    var r = null;
    try { r = await post("/check", { token: t }); } catch (e) {}
    if (seq !== sequencia || ocupado || atual() !== t) return;
    if (r && r.valido === true) {
      guardar(t, r.nome);
      if (estado === "apos") return;
      liberar();
    } else if (r && r.valido === false) {
      if (r.bloqueado) guardarBloqueado(t);
      else { set(K.token, null); set(K.bloqueado, null); set(K.ok, null); }
      prepararManifesto();
      if (r.bloqueado) mostrar("bloqueado", r.motivo || "Seu acesso foi bloqueado. Fale comigo pelo WhatsApp.");
      else mostrar("codigo", r.motivo || "Acesso inválido.");
    } else {
      if (emGraca()) {
        if (estado !== "apos") liberar();
      } else if (!ativo() && get(K.bloqueado)) {
        mostrar("bloqueado", "Seu acesso foi bloqueado. Fale comigo pelo WhatsApp.");
      } else {
        mostrar("offline", "");
      }
    }
  }

  async function receber() {
    if (!entrante) return true;
    var t = entrante;
    var previa = get(RECEBIDO);
    var existente = atual();

    if (!formato(t)) {
      limparURL(null); entradaPendente = false;
      mensagem = "Este link de acesso é inválido. Volte à área de Clientes e tente novamente.";
      return true;
    }
    if (t === ativo()) {
      if (!set(RECEBIDO, t)) return true;
      finalizarURL(t); entradaPendente = false; return true;
    }
    if (previa === t && !daSite) {
      // O ícone salvo reabre sempre o endereço original. Não substitui um acesso mais recente.
      limparURL(null); entradaPendente = false; return true;
    }
    var c;
    try { c = await post("/check", { token: t }); }
    catch (e) {
      if (existente) { entradaPendente = false; return true; }
      return false;
    }
    if (c && c.valido === true) {
      if (existente && existente !== t && ativo()) {
        var atualCheck = null;
        try { atualCheck = await post("/check", { token: existente }); } catch (e) {}
        if (!daSite && (!atualCheck || atualCheck.valido !== false)) {
          set(RECEBIDO, t);
          limparURL(null); entradaPendente = false; return true;
        }
      }
      if (!guardar(t, c.nome)) {
        mensagem = "Este navegador não permite salvar seu acesso.";
        entradaPendente = false; return true;
      }
      set(RECEBIDO, t);
      finalizarURL(t);
    } else if (c && c.valido === false && c.bloqueado) {
      if (!existente || existente === t) {
        if (guardarBloqueado(t)) { set(RECEBIDO, t); finalizarURL(t); }
      } else { limparURL(null); }
    } else if (c && c.valido === false) {
      limparURL(null);
      mensagem = c.motivo || "Acesso inválido.";
    } else {
      if (existente) { entradaPendente = false; return true; }
      return false;
    }
    entradaPendente = false;
    return true;
  }
  function finalizarURL(t) {
    if (modoInstalar) limparURL(t);
    else limparURL(null);
  }

  var prontoResolve;
  var pronto = new Promise(function (r) { prontoResolve = r; });
  var fluxo = false;
  async function iniciarFluxo() {
    if (fluxo) return;
    fluxo = true;
    try {
      if (!A.principal) { try { dadosExistentes = !!(await lerDados()); } catch (e) {} }
      await domPronto;
      var ok = await receber();
      if (!ok) {
        if (A.principal && !modoInstalar) {
          // Mantém o endereço para uma nova tentativa; o My Mentor exibe sua própria tela.
          return;
        }
        mostrar("offline", ""); return;
      }
      if (A.principal) {
        if (modoInstalar) await verificar();
        else prepararManifesto();
      } else await verificar();
    } finally {
      fluxo = false;
      prontoResolve();
    }
  }

  self.MMAcesso = {
    pronto: pronto,
    iniciar: function (fn) {
      bootFn = fn;
      if ((estado === "aberto") && !iniciado) { iniciado = true; fn(); }
    },
    preservarURL: function () { return modoInstalar || entradaPendente; },
    limparInstalacao: limparURL,
    link: function (href) {
      var t = ativo();
      if (!t) return href;
      try {
        var u = new URL(href, location.href);
        if (u.origin !== location.origin) return href;
        u.hash = "mm_t=" + encodeURIComponent(t);
        return u.href;
      } catch (e) { return href; }
    }
  };

  domPronto.then(function () {
    if (!A.principal || modoInstalar) {
      if (estado && estado !== "aberto") render(true);
      else if (!estado) mostrar("verificar");
    }
    if (navigator.serviceWorker) {
      if (!A.principal) navigator.serviceWorker.register(new URL("sw.js", BASE).href, { scope: BASE.pathname, updateViaCache: "none" }).then(function (reg) { if (reg && reg.update) reg.update().catch(function () {}); }).catch(function () {});
    else if (modoInstalar) navigator.serviceWorker.register(new URL("sw.js", BASE).href, { scope: BASE.pathname, updateViaCache: "none" }).then(function (reg) { if (reg && reg.update) reg.update().catch(function () {}); }).catch(function () {});
      consultarSW();
      var tinhaControlador = !!navigator.serviceWorker.controller;
      var recarregandoAtualizacao = false;
      navigator.serviceWorker.addEventListener("message", function (e) {
        if (e.data && e.data.tipo === "mm-atualizado" && tinhaControlador && !recarregandoAtualizacao) { recarregandoAtualizacao = true; location.reload(); }
      });
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        swNovo = false; consultarSW();
        if (!tinhaControlador || recarregandoAtualizacao) { tinhaControlador = true; return; }
        recarregandoAtualizacao = true;
        location.reload();
      });
    }
    var obs = new MutationObserver(function () {
      if (host && !host.hidden) inertizar(true);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });

  function voltarAoApp() {
    if (document.visibilityState === "hidden" || ocupado || fluxo) return;
    if (A.principal && !modoInstalar) return;
    if (entradaPendente) { iniciarFluxo(); return; }
    if (atual()) verificar();
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") voltarAoApp(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) voltarAoApp(); });
  window.addEventListener("online", voltarAoApp);
  window.addEventListener("storage", function (e) {
    if (e.key !== K.token && e.key !== K.bloqueado) return;
    if (ocupado || fluxo) return;
    if (A.principal && !modoInstalar) return;
    if (atual()) {
      if (!ativo() && get(K.bloqueado)) mostrar("bloqueado", "Seu acesso foi bloqueado. Fale comigo pelo WhatsApp.");
      verificar();
    } else if (!A.principal || modoInstalar) mostrar("codigo", "");
  });

  // A instalação pela área de Clientes também cobre o app My Mentor.
  iniciarFluxo();
})();
