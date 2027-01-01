/* My Mentor — app principal: roteamento por hash, renderização a partir de content.json. */
(function () {
  var conteudo = null;
  var SECOES = {
    testes:    { titulo: "Ferramentas", rotulo: "Testes, mapas e treinos", vazio: "Novas ferramentas serão publicadas aqui." },
    guias:     { titulo: "Guias",     rotulo: "Leitura",          vazio: "Novos guias serão publicados aqui." },
    jogos:     { titulo: "Jogos",     rotulo: "Experiência",      vazio: "Novos jogos serão publicados aqui." },
    financeiro: { titulo: "Financeiro", rotulo: "Dinheiro e rotina", vazio: "As ferramentas financeiras serão publicadas aqui." },
    videos:    { titulo: "Vídeos",    rotulo: "Aulas e conversas", vazio: "Os vídeos serão publicados aqui." },
    novidades: { titulo: "Novidades", rotulo: "Avisos",           vazio: "Nenhuma novidade por enquanto." }
  };
  var NOTA_TESTES = "Ferramenta autoral, não instrumento psicométrico validado. Não substitui o acompanhamento.";
  var NOTA_FINANCEIRO = "Material educativo, sem recomendação individual de investimento. Não substitui o acompanhamento.";
  var $ = function (id) { return document.getElementById(id); };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function data(d) {
    if (!d) return "";
    var p = d.split("-"); var m = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    return p.length === 3 ? Number(p[2]) + " " + m[Number(p[1]) - 1] + " " + p[0] : d;
  }
  function ordenar(l) { return (l || []).slice().sort(function (a, b) { return (b.data || "").localeCompare(a.data || ""); }); }
  function ordenarAlfa(l) { return (l || []).slice().sort(function (a, b) { var ta = (a.titulo || "").replace(/^Guia:\s*/i, ""); var tb = (b.titulo || "").replace(/^Guia:\s*/i, ""); return ta.localeCompare(tb, "pt-BR", { sensitivity: "base" }); }); }
  function destino(i) { return i.arquivo || i.url || "#"; }
  /* Rótulo "Novo": some 15 dias após "publicado" (ou ao abrir o item neste aparelho, ids em localStorage "mm_vistos"). */
  var DIAS_NOVO = 15, HOJE_PADRAO = "2026-11-02";
  function nid(i) { return String(i.id || i.url || i.arquivo || i.titulo || ""); }
  function vistos() { try { return JSON.parse(localStorage.getItem("mm_vistos") || "[]"); } catch (e) { return []; } }
  function marcarVisto(id) {
    if (!id) return; var v = vistos(); if (v.indexOf(id) >= 0) return;
    v.push(id); try { localStorage.setItem("mm_vistos", JSON.stringify(v)); } catch (e) {}
    document.querySelectorAll('[data-nid="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"] .novo').forEach(function (n) { n.remove(); });
  }
  function ehNovo(i, agora) {
    if (!i.novo) return false;
    var p = /^\d{4}-\d{2}-\d{2}$/.test(i.adicionado || "") ? i.adicionado : (/^\d{4}-\d{2}-\d{2}$/.test(i.publicado || "") ? i.publicado : HOJE_PADRAO);
    var fim = new Date(p + "T00:00:00").getTime() + DIAS_NOVO * 864e5;
    if ((agora || Date.now()) >= fim) return false;
    return vistos().indexOf(nid(i)) < 0;
  }
  var TIPOS = { ferramenta: "Ferramenta", teste: "Teste", pdf: "Guia em PDF", audio: "Áudio", video: "Vídeo", youtube: "Vídeo", aviso: "Novidade", link: "Link", jogo: "Jogo" };

  function meta(i) {
    return '<div class="meta"><span class="rotulo">' + esc(TIPOS[i.tipo] || i.tipo || "") + " · " + esc(data(i.data)) + (i.tempo ? " · " + esc(i.tempo) : "") + "</span>" +
      (ehNovo(i) ? '<span class="novo">Novo</span>' : "") + "</div>";
  }
  /* Aplicativos separados: o link de instalação leva o token que o cliente já usa,
     do mesmo jeito que a área de Clientes do site. */
  var APPS_INSTALACAO = {
    "/album-vida-q7vn/": { nome: "Álbum da Vida", manual: "/manuais/Manual_Album_da_Vida.pdf" },
    "/diario-emocional-jyhe/": { nome: "Diário Emocional", manual: "/manuais/Manual_Diario_Emocional.pdf" },
    "/r/7866f0dd/": { nome: "Carteira", manual: "/manuais/Manual_Carteira_My_Mentor.pdf" },
    "/tempo-tarefa-48cm/": { nome: "Tempo da Tarefa", manual: "/tempo-tarefa-48cm/Manual_Tempo_da_Tarefa.pdf" },
    "/planos-ramos-8hvy/": { nome: "Planos em Ramos", manual: "/manuais/Manual_Planos_em_Ramos.pdf" }
  };
  function appInstalavel(i) {
    if (!i || i.tipo === "teste" || /^testes\//.test(String(i.arquivo || ""))) return null;
    try {
      var d = destino(i);
      if (!d || d === "#") return null;
      var u = new URL(d, "https://hugocostamymentor.github.io/app/");
      if (u.origin !== location.origin && u.origin !== "https://hugocostamymentor.github.io") return null;
      var caminho = u.pathname.replace(/index\.html$/, "");
      var a = Object.prototype.hasOwnProperty.call(APPS_INSTALACAO, caminho) ? APPS_INSTALACAO[caminho] : null;
      if (!a && i.instalavel === true) a = { nome: i.titulo || "aplicativo", manual: i.manual || "" };
      if (!a) return null;
      var manual = i.manual || a.manual || "";
      return { caminho: caminho, nome: i.titulo || a.nome, manual: manual };
    } catch (e) { return null; }
  }
  function tokenInstalacao() {
    try {
      var t = localStorage.getItem("mm_token");
      return t && t.length <= 2000 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t) ? t : "";
    } catch (e) { return ""; }
  }
  function urlInstalacao(caminho, t) {
    return "https://hugocostamymentor.github.io" + caminho + "?instalar=1&cliente=1#mm_t=" + encodeURIComponent(t);
  }
  var IOS_INSTALACAO = /iPad|iPhone|iPod/.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function linkInstalar(a) {
    var t = tokenInstalacao();
    if (!t) return '<button type="button" class="btn primario inst-app" disabled>Instalar no celular</button>';
    return '<a class="btn primario inst-app" data-instalar="' + esc(a.caminho) + '" href="' + esc(urlInstalacao(a.caminho, t)) +
      '" target="_blank" rel="noopener noreferrer" aria-label="Instalar ' + esc(a.nome) + ' no celular">Instalar no celular</a>';
  }
  function linkManual(a) {
    if (!a.manual) return "";
    var h = a.manual.charAt(0) === "/" ? "https://hugocostamymentor.github.io" + a.manual : a.manual;
    return '<a class="link inst-manual" href="' + esc(h) + '" target="_blank" rel="noopener noreferrer" aria-label="Ler o manual de ' + esc(a.nome) + '">Ler o manual</a>';
  }
  function dicaInstalar() {
    return IOS_INSTALACAO ? '<p class="inst-dica">No iPhone, abra no Safari e toque em Compartilhar &gt; Adicionar à Tela de Início.</p>' : "";
  }
  function extrasInstalar(a, abrir) {
    return '<div class="inst-acoes">' + abrir + linkInstalar(a) + '</div>' +
      (a.manual ? '<div class="inst-rodape">' + linkManual(a) + '</div>' : "") + dicaInstalar();
  }
  function barraInstalar(a, voltar) {
    return '<div class="inst-barra"><a class="link inst-voltar" href="' + esc(voltar) + '">← Voltar</a>' +
      linkManual(a) + linkInstalar(a) + '</div>' + dicaInstalar();
  }
  /* Atualiza o link no momento do toque, caso o acesso tenha mudado. */
  function atualizarInstalacao(e) {
    var el = e.target && e.target.closest && e.target.closest("a[data-instalar]");
    if (!el) return;
    var t = tokenInstalacao();
    if (!t) { e.preventDefault(); el.removeAttribute("href"); return; }
    el.href = urlInstalacao(el.getAttribute("data-instalar"), t);
  }
  document.addEventListener("click", atualizarInstalacao, true);
  document.addEventListener("auxclick", atualizarInstalacao, true);
  document.addEventListener("contextmenu", atualizarInstalacao, true);

  function card(i, secao) {
    var href = destino(i), extra = "";
    if (i.paginaInteira) href = destino(i); /* abre em página inteira: login do Google, compartilhamento e instalação sem as limitações de um iframe */
    else if (i.tipo === "teste" || i.tipo === "ferramenta") href = "#/abrir/" + encodeURIComponent(secao) + "/" + encodeURIComponent(i.id);
    else if (i.tipo === "pdf") extra = ' data-pdf="true" data-titulo="' + esc(i.titulo) + '"';
    else if (i.tipo === "jogo") extra = ' data-jogo="true" data-titulo="' + esc(i.titulo) + '"';
    else if (i.tipo === "link") extra = ' target="_blank" rel="noopener"';
    var appSep = appInstalavel(i);
    if (appSep) {
      return '<article class="card card-instalavel" data-nid="' + esc(nid(i)) + '">' + meta(i) + "<h3>" + esc(i.titulo) + "</h3><p>" + esc(i.descricao) + "</p>" +
        extrasInstalar(appSep, '<a class="btn inst-abrir" href="' + esc(href) + '"' + extra + ' aria-label="Abrir ' + esc(i.titulo) + '">Abrir</a>') + '</article>';
    }
    return '<a class="card" data-nid="' + esc(nid(i)) + '" href="' + esc(href) + '"' + extra + ">" + meta(i) + "<h3>" + esc(i.titulo) + "</h3><p>" + esc(i.descricao) + "</p></a>";
  }

  /* Native PDF navigation traps some standalone PWAs; keep the app alive. */
  var pdfOverlay = null, pdfFocus = null, pdfOverflow = "", pdfSession = null;
  function removerPDF() {
    if (!pdfOverlay) return;
    if (pdfSession) {
      pdfSession.closed = true;
      if (pdfSession.observer) pdfSession.observer.disconnect();
      if (pdfSession.task) pdfSession.task.destroy().catch(function () {});
      pdfSession = null;
    }
    pdfOverlay.remove(); pdfOverlay = null;
    $("tela-app").inert = false;
    document.body.style.overflow = pdfOverflow;
    if (pdfFocus && pdfFocus.isConnected) pdfFocus.focus();
  }
  function fecharPDF() {
    if (history.state && (history.state.mmPDF || history.state.mmJogo)) history.back();
    else removerPDF();
  }
  function abrirPDF(url, titulo, registrar) {
    removerPDF();
    pdfFocus = document.activeElement; pdfOverflow = document.body.style.overflow;
    pdfOverlay = document.createElement("section");
    pdfOverlay.className = "pdf-overlay";
    pdfOverlay.setAttribute("role", "dialog");
    pdfOverlay.setAttribute("aria-modal", "true");
    pdfOverlay.setAttribute("aria-label", titulo);
    pdfOverlay.innerHTML = '<header class="pdf-bar"><button type="button" class="pdf-close">× Fechar</button><span class="pdf-title">' + esc(titulo) + '</span></header>' +
      '<div class="pdf-status" role="status">Carregando PDF…</div><div class="pdf-body" tabindex="0" aria-label="Páginas do PDF"></div>';
    document.body.appendChild(pdfOverlay);
    $("tela-app").inert = true; document.body.style.overflow = "hidden";
    pdfOverlay.querySelector("button").onclick = fecharPDF;
    pdfOverlay.querySelector("button").focus();
    renderizarPDF(url, pdfOverlay);
    if (registrar) history.pushState({ mmPDF: true, url: url, titulo: titulo }, "", location.href);
  }
  /* Jogos: mesma tela cheia e barra "× Fechar" do PDF, com o jogo num iframe da mesma origem
     (sem sandbox), para o salvamento em localStorage continuar funcionando. */
  function abrirJogo(url, titulo, registrar) {
    removerPDF();
    pdfFocus = document.activeElement; pdfOverflow = document.body.style.overflow;
    pdfOverlay = document.createElement("section");
    pdfOverlay.className = "pdf-overlay jogo-overlay";
    pdfOverlay.setAttribute("role", "dialog");
    pdfOverlay.setAttribute("aria-modal", "true");
    pdfOverlay.setAttribute("aria-label", titulo);
    pdfOverlay.innerHTML = '<header class="pdf-bar"><button type="button" class="pdf-close">× Fechar</button><span class="pdf-title">' + esc(titulo) + '</span></header>' +
      '<div class="jogo-body"><iframe class="jogo-frame" src="' + esc(url) + '" title="' + esc(titulo) + '" allow="fullscreen"></iframe></div>';
    document.body.appendChild(pdfOverlay);
    $("tela-app").inert = true; document.body.style.overflow = "hidden";
    pdfOverlay.querySelector("button").onclick = fecharPDF;
    pdfOverlay.querySelector("button").focus();
    var f = pdfOverlay.querySelector("iframe");
    f.addEventListener("load", function () {
      /* Esc dentro do jogo também fecha (o evento não sobe do iframe para o app). */
      try { f.contentWindow.document.addEventListener("keydown", function (e) { if (e.key === "Escape" && pdfOverlay) { e.preventDefault(); fecharPDF(); } }); } catch (e) {}
    });
    if (registrar) history.pushState({ mmJogo: true, url: url, titulo: titulo }, "", location.href);
  }
  /* Render locally: mobile native PDF iframes often show only the first page. */
  function renderizarPDF(url, overlay) {
    var session = { closed: false, task: null, observer: null };
    pdfSession = session;
    var body = overlay.querySelector(".pdf-body"), status = overlay.querySelector(".pdf-status");
    function erro(err) {
      if (session.closed) return;
      status.textContent = "Não foi possível exibir o PDF. ";
      var retry = document.createElement("button");
      retry.type = "button"; retry.textContent = "Tentar novamente";
      retry.onclick = function () {
        if (session.observer) session.observer.disconnect();
        session.closed = true;
        if (session.task) session.task.destroy().catch(function () {});
        body.textContent = ""; status.textContent = "Carregando PDF…";
        renderizarPDF(url, overlay);
      };
      status.appendChild(retry);
      console.error("PDF:", err);
    }
    import("../vendor/pdfjs/pdf.min.mjs").then(async function (pdfjs) {
      if (session.closed) return;
      var base = new URL("vendor/pdfjs/", document.baseURI).href;
      pdfjs.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.mjs";
      session.task = pdfjs.getDocument({ url: url, cMapUrl: base + "cmaps/", cMapPacked: true,
        standardFontDataUrl: base + "standard_fonts/", wasmUrl: base + "wasm/", isEvalSupported: false });
      var doc = await session.task.promise;
      if (session.closed) return;
      var first = await doc.getPage(1), initial = first.getViewport({ scale: 1 });
      status.textContent = doc.numPages + (doc.numPages === 1 ? " página" : " páginas");
      var queue = [], busy = false;
      async function processar() {
        if (busy || session.closed) return;
        busy = true;
        try {
          while (queue.length && !session.closed) {
            var slot = queue.shift();
            var page = await doc.getPage(Number(slot.dataset.page));
            if (session.closed) break;
            var viewport = page.getViewport({ scale: 1 });
            var width = slot.clientWidth;
            var fit = width / viewport.width;
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            var view = page.getViewport({ scale: fit * dpr });
            var canvas = document.createElement("canvas");
            canvas.width = Math.ceil(view.width); canvas.height = Math.ceil(view.height);
            canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Página " + slot.dataset.page);
            slot.style.aspectRatio = viewport.width + " / " + viewport.height;
            await page.render({ canvasContext: canvas.getContext("2d"), viewport: view }).promise;
            if (session.closed) { canvas.width = 0; break; }
            slot.textContent = ""; slot.appendChild(canvas); slot.dataset.rendered = "true";
            page.cleanup();
          }
        } catch (err) { erro(err); }
        busy = false;
      }
      session.observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !entry.target.dataset.queued) {
            entry.target.dataset.queued = "true"; queue.push(entry.target);
            session.observer.unobserve(entry.target);
          }
        });
        processar();
      }, { root: body, rootMargin: "700px 0px" });
      for (var n = 1; n <= doc.numPages; n++) {
        var slot = document.createElement("div");
        slot.className = "pdf-page"; slot.dataset.page = n;
        slot.style.aspectRatio = initial.width + " / " + initial.height;
        slot.textContent = "Página " + n; body.appendChild(slot); session.observer.observe(slot);
      }
    }).catch(erro);
  }

  window.addEventListener("popstate", function (e) {
    if (e.state && e.state.mmPDF) abrirPDF(e.state.url, e.state.titulo, false);
    else if (e.state && e.state.mmJogo) abrirJogo(e.state.url, e.state.titulo, false);
    else removerPDF();
  });
  window.addEventListener("hashchange", removerPDF);
  document.addEventListener("keydown", function (e) {
    if (pdfOverlay && e.key === "Escape") { e.preventDefault(); fecharPDF(); }
  });
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-pdf]");
    if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); abrirPDF(a.href, a.dataset.titulo || "Guia em PDF", true);
  });
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-jogo]");
    if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); abrirJogo(a.href, a.dataset.titulo || "Jogo", true);
  });

  /* Componente de áudio com controles próprios */
  function audio(i) {
    return '<div class="player" data-nid="' + esc(nid(i)) + '" data-src="' + esc(destino(i)) + '">' + meta(i) + "<h3>" + esc(i.titulo) + "</h3><p class=\"sec\">" + esc(i.descricao) + "</p>" +
      '<div class="ctrl"><button class="play" aria-label="Reproduzir">▶</button><input type="range" min="0" max="100" value="0" step="0.1" aria-label="Posição"><span class="tempo">0:00 / 0:00</span></div></div>';
  }
  function youtubeId(u) { var m = /(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/.exec(u || ""); return m ? m[1] : null; }
  function video(i) {
    var u = destino(i), yt = youtubeId(u), midia;
    if (yt) {
      /* Capa clicável: o player do YouTube só carrega ao tocar (mais leve e funciona offline mostrando a capa) */
      var capa = i.capa || ("https://i.ytimg.com/vi/" + yt + "/hqdefault.jpg");
      midia = '<button class="yt-capa" data-yt="' + yt + '" aria-label="Assistir: ' + esc(i.titulo) + '"><img src="' + esc(capa) + '" alt="" loading="lazy"><span class="yt-play">▶</span></button>';
    } else midia = '<video controls playsinline preload="metadata" src="' + esc(u) + '"' + (i.capa ? ' poster="' + esc(i.capa) + '"' : "") + "></video>";
    return '<div class="player" data-nid="' + esc(nid(i)) + '">' + meta(i) + "<h3>" + esc(i.titulo) + '</h3><div class="video">' + midia + "</div>" +
      (i.descricao ? '<p class="sec">' + esc(i.descricao) + "</p>" : "") +
      (yt ? '<p style="margin:0"><a class="link" href="https://youtu.be/' + yt + '" target="_blank" rel="noopener">Abrir no YouTube</a></p>' : "") + "</div>";
  }
  function fmt(s) { s = Math.floor(s || 0); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  function ligarPlayers(raiz) {
    raiz.querySelectorAll(".player[data-src]").forEach(function (p) {
      var a = new Audio(); a.preload = "metadata"; a.src = p.dataset.src;
      var b = p.querySelector(".play"), r = p.querySelector("input"), t = p.querySelector(".tempo");
      b.onclick = function () {
        if (a.paused) { a.play(); } else { a.pause(); }
      };
      a.onplay = function () { b.textContent = "❚❚"; b.setAttribute("aria-label", "Pausar"); };
      a.onpause = function () { b.textContent = "▶"; b.setAttribute("aria-label", "Reproduzir"); };
      a.ontimeupdate = a.onloadedmetadata = function () {
        if (a.duration) r.value = (a.currentTime / a.duration) * 100;
        t.textContent = fmt(a.currentTime) + " / " + fmt(a.duration);
      };
      r.oninput = function () { if (a.duration) a.currentTime = (r.value / 100) * a.duration; };
      p._audio = a;
    });
  }

  function ligarVistos() {
    if (ligarVistos.ok) return; ligarVistos.ok = true;
    var f = function (e) {
      var el = e.target && e.target.closest && e.target.closest("[data-nid]");
      if (!el) return;
      if (el.tagName === "A" || e.type === "play" || e.target.closest("button,a,video")) marcarVisto(el.dataset.nid);
    };
    document.addEventListener("click", f, true);
    document.addEventListener("play", f, true);
  }
  window.MMNovo = { ehNovo: ehNovo, marcarVisto: marcarVisto, nid: nid };

  /* Novidades automáticas: os itens mais recentes de todas as seções, pela data "adicionado".
     Não depende de clique. O selo "Novo" pode sumir ao abrir, mas o item continua na lista. */
  var NOVIDADES_HOME = 3;
  var SECOES_NOVIDADES = ["testes", "guias", "jogos", "audios", "videos", "financeiro"];
  function dataAdicionado(i, secao) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(i.adicionado || "")) return i.adicionado;
    if (/^\d{4}-\d{2}-\d{2}$/.test(i.publicado || "")) return i.publicado;
    if (secao !== "videos" && /^\d{4}-\d{2}-\d{2}$/.test(i.data || "")) return i.data;
    return "";
  }
  function itensNovidades() {
    var out = [];
    SECOES_NOVIDADES.forEach(function (secao) {
      (conteudo.secoes[secao] || []).forEach(function (i, idx) {
        out.push({ item: i, secao: secao, quando: dataAdicionado(i, secao), idx: idx });
      });
    });
    out.sort(function (a, b) {
      var c = (b.quando || "").localeCompare(a.quando || "");
      if (c) return c;
      return a.idx - b.idx;
    });
    return out;
  }
  function vazio(secao) {
    return '<div class="vazio"><p class="rotulo">' + esc(SECOES[secao].rotulo) + "</p><h2>Em breve</h2><p class=\"sec\">" + esc(SECOES[secao].vazio) + "</p></div>";
  }
  function lista(secao) {
    if (secao === "novidades") {
      var recentes = itensNovidades();
      if (!recentes.length) return vazio(secao);
      return recentes.map(function (x) { return card(x.item, x.secao); }).join("");
    }
    var itens = ordenarAlfa(conteudo.secoes[secao]);
    if (!itens.length) return vazio(secao);
    return itens.map(function (i) {
      if (secao === "audios" || i.tipo === "audio") return audio(i);
      if (secao === "videos" || i.tipo === "video" || i.tipo === "youtube") return video(i);
      return card(i, secao);
    }).join("");
  }

  function boasVindasFoto() {
    return '<section class="boas-vindas-foto" aria-label="Boas-vindas">' +
      '<div class="bv-retrato"><img src="assets/img/hugo-costa.webp" alt="Foto de Hugo Costa" width="320" height="320" decoding="async"></div>' +
      '<div class="bv-texto"><p class="rotulo">Hugo Costa · Psicanalista</p>' +
      '<h1>Oi, que bom te ver por aqui.</h1>' +
      '<p class="bv-mensagem">Este é o seu espaço de acompanhamento: ferramentas práticas (testes, mapas e treinos), guias, jogos, recursos financeiros e vídeos preparados por nós para o seu processo. Aproveite.</p></div>' +
      '</section>';
  }
  function telaInicio() {
    var novas = itensNovidades().slice(0, NOVIDADES_HOME);
    var notif = MMNotificacoes.estado();
    var feito = cmConcluido();
    return promoBanner() + boasVindasFoto() + (feito ? '' : cmHero()) +
      (feito ? cmPonto() : "") +
      '<div class="filete"></div><p class="rotulo">Últimas novidades</p>' +
      (novas.length ? novas.map(function (x) { return card(x.item, x.secao); }).join("") : '<p class="sec">Nenhuma novidade por enquanto.</p>') +
      '<p style="margin-top:8px"><a class="link" href="#/novidades">Ver todas</a></p>' +
      '<div class="filete"></div><p class="rotulo">Fale conosco</p>' +
      (conteudo.precos ? blocoContato(conteudo.precos.contato).replace('class="contato"', 'class="contato" style="margin-top:8px"') + '<p style="margin-top:4px"><a class="link" href="#/precos">Ver preços e planos</a></p>' : "") +
      '<div class="filete"></div><p class="rotulo">Avisos</p>' +
      '<p class="sec">Receba um aviso quando houver conteúdo novo.</p>' +
      '<button class="btn bloco" id="ativar-notif" type="button"' + (notif === "granted" ? " disabled" : "") + ">" +
      (notif === "granted" ? "Notificações ativadas" : "Ativar notificações") + '</button><p class="sec" id="notif-msg" style="font-size:.85rem"></p>';
  }
  var WA_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a5 5 0 0 1-2.2-2.2l.8-1-1-2z"/></svg>';
  function blocoContato(c) {
    return '<div class="contato"><p class="rotulo">Para agendar ou tirar dúvidas</p>' +
      '<h3>' + esc(c.nome) + '</h3><p class="sec" style="margin:0;font-size:.88rem">' + esc(c.papel) + '</p>' +
      '<p class="num">' + esc(c.exibir) + '</p>' +
      '<a class="btn primario bloco wa" href="' + esc(c.whatsapp) + '" target="_blank" rel="noopener">' + WA_SVG + 'Falar com a Rafaella no WhatsApp</a>' +
      '<div class="acoes"><button class="btn" type="button" data-copiar="' + esc(c.exibir) + '">Copiar número</button>' +
      '<a class="btn" href="tel:' + esc(c.tel) + '">Ligar</a>' +
      '<a class="btn" href="' + esc(c.vcf) + '" download="Rafaella Coutinho - My Mentor.vcf">Salvar contato</a></div></div>';
  }
  function telaPrecos() {
    var p = conteudo.precos; if (!p) return vazio("precos");
    var I = p.integral, S = p.sessoes;
    return '<p class="rotulo">Investimento</p><h1>Preços</h1><p class="sec pr-intro">Conheça as formas de acompanhamento que oferecemos.</p>' +
      '<section class="integral" aria-label="' + esc(I.rotulo) + '"><p class="rotulo">' + esc(I.rotulo) + '</p><h2>' + esc(I.titulo) + '</h2>' +
      '<p class="lead">' + esc(I.texto) + '</p><ul>' + I.inclui.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + '</ul>' +
      I.planos.map(function (pl) {
        return '<div class="plano-i"><div class="topo-p"><div><p class="rotulo" style="margin:0">' + esc(pl.periodo) + '</p><h3>' + esc(pl.nome) + '</h3></div>' +
          '<div class="valor">' + esc(pl.valor) + '</div></div><ul>' + pl.itens.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + '</ul>' +
          (pl.nota ? '<p class="desc">' + esc(pl.nota) + '</p>' : "") + '</div>';
      }).join("") +
      '<p class="fecho">' + esc(I.fecho) + '</p>' +
      '<a class="btn primario bloco wa" href="' + esc(p.contato.whatsapp) + '" target="_blank" rel="noopener">' + WA_SVG + 'Conversar sobre o Acompanhamento Integral</a></section>' +
      '<p class="rotulo">Plano de investimento</p><h2>' + esc(S.titulo) + '</h2><p class="sec">' + esc(S.subtitulo) + '</p>' +
      S.planos.map(function (pl) {
        return '<div class="sessao"><div><h3>' + esc(pl.nome) + '</h3><p>' + (pl.periodo ? esc(pl.periodo) + " · " : "") + esc(pl.detalhe) + '</p>' +
          (pl.economia ? '<p class="eco">' + esc(pl.economia) + '</p>' : "") + '</div><div class="valor">' + esc(pl.valor) + '</div></div>';
      }).join("") +
      S.notas.map(function (n) { return '<p class="sec" style="font-size:.88rem;margin:.3em 0">' + esc(n) + '</p>'; }).join("") +
      '<div class="filete"></div><p class="rotulo">Formas de pagamento</p><p>' + esc(p.pagamento) + '</p>' + blocoContato(p.contato);
  }
  function toast(t) { var e = $("toast"); e.textContent = t; e.classList.remove("oculto"); clearTimeout(e._t); e._t = setTimeout(function () { e.classList.add("oculto"); }, 2200); }
  function copiar(txt) {
    var ok = function () { toast("Número copiado: " + txt); };
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(txt).then(ok).catch(function () { fallback(); });
    fallback();
    function fallback() { var t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); ok(); } catch (e) { toast(txt); } t.remove(); }
  }
  function telaSecao(secao) {
    var s = SECOES[secao];
    return '<p class="rotulo">' + esc(s.rotulo) + "</p><h1>" + esc(s.titulo) + "</h1>" + lista(secao) +
      (secao === "testes" ? '<p class="nota">' + NOTA_TESTES + "</p>" : "");
  }
  function telaAbrir(secao, id) {
    var i = (conteudo.secoes[secao] || []).filter(function (x) { return x.id === id; })[0];
    if (!i) return telaSecao(secao);
    marcarVisto(nid(i));
    var appSep = appInstalavel(i);
    if (i.paginaInteira) {
      location.replace(destino(i));
      return '<p><a class="link" href="#/' + esc(secao) + '">← Voltar</a></p>' +
        (appSep ? extrasInstalar(appSep, '<a class="btn" href="' + esc(destino(i)) + '">Abrir ' + esc(i.titulo) + '</a>') :
        '<a class="btn primario bloco" href="' + esc(destino(i)) + '">Abrir ' + esc(i.titulo) + '</a>');
    }
    if (appSep) {
      return barraInstalar(appSep, "#/" + secao) +
        '<iframe class="frame-tela" src="' + esc(destino(i)) + '" title="' + esc(i.titulo) + '"></iframe>' +
        (i.tipo === "ferramenta" ? '<p class="nota">' + NOTA_FINANCEIRO + "</p>" : "");
    }
    return '<p><a class="link" href="#/' + esc(secao) + '">← Voltar</a></p>' +
      '<iframe class="frame-tela" src="' + esc(destino(i)) + '" title="' + esc(i.titulo) + '"></iframe>' +
      (i.tipo === "teste" ? '<p class="nota">' + NOTA_TESTES + "</p>" : "") +
      (i.tipo === "ferramenta" ? '<p class="nota">' + NOTA_FINANCEIRO + "</p>" : "");
  }

  /* Diário emocional: aba própria com cartão de apresentação. O diário publicado abre dentro do app,
     num iframe da mesma origem (sem sandbox), para o salvamento em IndexedDB continuar funcionando. */
  var DIARIO_URL = "../diario-emocional-jyhe/";
  function telaDiario() {
    return '<p class="rotulo">Registro pessoal</p><h1>Diário</h1>' +
      '<div class="card"><h3>Diário emocional</h3>' +
      '<p>Aqui preparei um espaço para você registrar o que sente ao longo dos dias, acompanhar suas emoções e perceber o que se repete. Os registros ficam salvos só no seu aparelho.</p>' +
      extrasInstalar(appInstalavel({ titulo: "Diário Emocional", arquivo: DIARIO_URL, tipo: "ferramenta" }),
        '<a class="btn inst-abrir" href="#/diario/abrir">Abrir o Diário</a>') + '</div>';
  }
  function telaDiarioAbrir() {
    return barraInstalar(appInstalavel({ titulo: "Diário Emocional", arquivo: DIARIO_URL, tipo: "ferramenta" }), "#/diario") +
      '<iframe class="frame-tela diario-frame" src="' + DIARIO_URL + '" title="Diário emocional" allow="fullscreen"></iframe>' +
      '<p style="margin-top:10px"><a class="link" href="' + DIARIO_URL + '" target="_blank" rel="noopener">Abrir em nova aba</a></p>';
  }

  /* Promoção em destaque (content.json > "promocao"). Some sozinha a partir de "fim"
     (data com fuso, ex.: "2026-12-01T00:00:00-03:00"), conferido no carregamento, ao voltar ao app e no horário exato.
     Sem "fim" válido, a promoção não aparece. */
  var promoEl = null, promoFoco = null, promoTimer = null;
  function promo() {
    var p = conteudo && conteudo.promocao;
    if (!p || p.ativo === false) return null;
    var fim = Date.parse(p.fim || "");
    if (isNaN(fim) || Date.now() >= fim) return null;
    return p;
  }
  function promoPrazo(p) {
    try { return new Date(Date.parse(p.fim) - 1).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }); } catch (e) { return ""; }
  }
  function promoHoje() {
    try { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }); } catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function promoWa(p) {
    var base = (conteudo.precos && conteudo.precos.contato && conteudo.precos.contato.whatsapp) || ("https://api.whatsapp.com/send?phone=" + (self.MM_WHATSAPP || "5531984239778"));
    return base + (base.indexOf("?") >= 0 ? "&" : "?") + "text=" + encodeURIComponent(p.mensagem || "");
  }
  function promoBotaoWa(p) {
    return '<a class="btn primario bloco wa" data-promo-wa href="' + esc(promoWa(p)) + '" target="_blank" rel="noopener">' + WA_SVG + esc(p.botao || "Falar no WhatsApp") + '</a>';
  }
  function promoBanner() {
    var p = promo(); if (!p) return "";
    try { if (sessionStorage.getItem("mm_promo_banner") === p.id) return ""; } catch (e) {}
    var prazo = promoPrazo(p);
    return '<section class="promo-banner" id="promo-banner" aria-label="' + esc(p.titulo) + '">' +
      '<button class="promo-x" type="button" data-promo-banner-fechar aria-label="Fechar oferta">×</button>' +
      '<p class="rotulo">' + esc(p.rotulo) + (prazo ? " · até " + esc(prazo) : "") + '</p>' +
      '<h2>' + esc(p.titulo) + '</h2>' +
      '<div class="promo-preco"><p class="de"><span class="rotulo">de</span><s>' + esc(p.de) + '</s></p>' +
      '<p class="por"><span class="rotulo">por</span><strong>' + esc(p.por) + '</strong><span class="suf">' + esc(p.sufixo || "") + '</span></p></div>' +
      '<p class="sec">' + esc(p.texto) + '</p>' +
      promoBotaoWa(p) +
      '<button class="link promo-ver" type="button" data-promo-abrir>Ver detalhes da oferta</button></section>';
  }
  function promoVista(v) {
    if (!promoEl) return;
    promoEl.querySelectorAll(".promo-vista").forEach(function (x) { x.classList.toggle("oculto", x.dataset.vista !== v); });
    promoEl.querySelector(".promo-painel").scrollTop = 0;
    var alvo = promoEl.querySelector('.promo-vista[data-vista="' + v + '"] [data-foco]'); if (alvo) alvo.focus();
  }
  function fecharPromo() {
    if (!promoEl) return;
    promoEl.remove(); promoEl = null;
    $("tela-app").inert = !!pdfOverlay;
    if (!pdfOverlay) document.body.style.overflow = "";
    if (promoFoco && promoFoco.isConnected) promoFoco.focus();
  }
  function abrirPromo(vista) {
    var p = promo(); if (!p || promoEl) return;
    promoFoco = document.activeElement;
    promoEl = document.createElement("section");
    promoEl.className = "promo-overlay";
    promoEl.setAttribute("role", "dialog");
    promoEl.setAttribute("aria-modal", "true");
    promoEl.setAttribute("aria-label", p.titulo);
    promoEl.innerHTML = '<div class="promo-painel" tabindex="-1">' +
      '<button class="promo-x" type="button" data-promo-fechar aria-label="Fechar">×</button>' +
      '<div class="promo-vista" data-vista="oferta">' +
        '<img class="promo-arte" src="' + esc(p.imagem) + '" alt="' + esc(p.imagem_alt || p.titulo) + '" width="1080" height="1350" decoding="async">' +
        '<div class="promo-corpo"><p class="sec">' + esc(p.texto) + '</p>' + promoBotaoWa(p) +
        '<div class="promo-acoes">' + (p.detalhes ? '<button class="btn" type="button" data-promo-detalhes>Ver detalhes</button>' : "") +
        '<button class="btn" type="button" data-promo-fechar data-foco>Agora não</button></div></div></div>' +
      (p.detalhes ? '<div class="promo-vista oculto" data-vista="detalhes">' +
        '<img class="promo-arte" src="' + esc(p.detalhes) + '" alt="' + esc(p.detalhes_alt || p.titulo) + '" width="1080" height="1680" loading="lazy" decoding="async">' +
        '<div class="promo-corpo">' + promoBotaoWa(p) +
        '<div class="promo-acoes"><button class="btn" type="button" data-promo-oferta data-foco>Voltar</button>' +
        '<button class="btn" type="button" data-promo-fechar>Fechar</button></div></div></div>' : "") +
      '</div>';
    document.body.appendChild(promoEl);
    $("tela-app").inert = true; document.body.style.overflow = "hidden";
    promoEl.addEventListener("click", function (e) {
      var t = e.target;
      if (t === promoEl || t.closest("[data-promo-fechar]")) { e.preventDefault(); fecharPromo(); }
      else if (t.closest("[data-promo-detalhes]")) promoVista("detalhes");
      else if (t.closest("[data-promo-oferta]")) promoVista("oferta");
    });
    try { localStorage.setItem("mm_promo_visto", p.id + "|" + promoHoje()); } catch (e) {}
    if (vista === "detalhes") promoVista("detalhes"); else promoEl.querySelector(".promo-painel").focus({ preventScroll: true });
  }
  /* Ao abrir o app: mostra a oferta uma vez por dia neste aparelho (o banner do Início continua lá). */
  function promoAoAbrir() {
    var p = promo(); if (!p) return;
    try { if (localStorage.getItem("mm_promo_visto") === p.id + "|" + promoHoje()) return; } catch (e) {}
    abrirPromo();
  }
  function promoConferir() {
    clearTimeout(promoTimer);
    var p = conteudo && conteudo.promocao;
    if (!promo()) {
      fecharPromo();
      var bn = $("promo-banner"); if (bn) bn.remove();
      return;
    }
    var falta = Date.parse(p.fim) - Date.now();
    promoTimer = setTimeout(promoConferir, Math.min(Math.max(falta, 1000), 6 * 3600e3));
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-promo-wa]");
    if (a && !promo()) { e.preventDefault(); promoConferir(); }
  }, true);
  document.addEventListener("keydown", function (e) {
    if (promoEl && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); fecharPromo(); }
  }, true);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && conteudo) promoConferir(); });


  /* "Bem-vindo, comece aqui": cinco etapas curtas, perfil básico por regras locais e sugestões de itens reais do content.json.
     As respostas ficam só neste aparelho (localStorage "mm_comece_respostas" e "mm_comece_concluido"). Nada é enviado a servidor. */
  var CM_K_RESP = "mm_comece_respostas", CM_K_FIM = "mm_comece_concluido";
  var CM_ORDEM = ["ansiedade", "emocoes", "relacionamentos", "encanto", "autoestima", "medos", "padroes", "limites", "conflitos", "familia", "proposito", "energia", "financeiro"];
  var CM_TEMAS = {
    ansiedade: { nome: "Ansiedade e preocupação", itens: ["testes/ansiedade", "videos/yt-qEl2NoMdEFU", "guias/forca-emocional-guia"],
      texto: "Percebo uma cabeça que trabalha muito, que antecipa e tenta dar conta de tudo antes de acontecer. Quase sempre isso vem de alguém responsável, que se importa. O primeiro passo é entender o que alimenta essa tensão, para a calma deixar de ser exceção." },
    emocoes: { nome: "Emoções e autocontrole", itens: ["testes/regulacao-emocional", "videos/yt-qEl2NoMdEFU", "guias/forca-emocional-guia", "guias/gatilhos-crencas-guia"],
      texto: "Você sente as coisas com intensidade, e isso é uma riqueza. O que pesa é quando a emoção transborda ou fica engolida. Vale olhar com carinho para o jeito como você percebe e atravessa o que sente." },
    relacionamentos: { nome: "Relacionamentos e amor", itens: ["testes/relacao", "testes/teoria-amor", "videos/yt-As622_zJZ94", "guias/sete-pilares-guia", "guias/live-relacionamento-saudavel", "jogos/caminho-a-dois-jogo"],
      texto: "O amor ocupa um lugar importante na sua vida, e você quer que ele seja bom de viver, não só de sentir. Olhar para a relação com calma, sem procurar culpados, costuma abrir caminhos que pareciam fechados." },
    encanto: { nome: "O que eu busco no amor", itens: ["testes/parametros", "videos/yt-V0T4WCDQNic", "guias/live-conquistar-encantar", "guias/parametros-guia"],
      texto: "Você quer viver um amor de verdade e entender melhor o que procura nele. Antes de encontrar alguém, ajuda muito ter claro o que precisa existir, e o que não pode existir, numa relação." },
    autoestima: { nome: "Autoestima e autoconhecimento", itens: ["testes/autoestima", "testes/autoconhecimento", "videos/yt-qEl2NoMdEFU", "guias/quem-voce-e-guia"],
      texto: "Noto em você uma vontade honesta de se olhar e de se tratar melhor. Muita gente é generosa com os outros e dura consigo. Conhecer a voz que fala por dentro é o começo para ela ficar mais justa com você." },
    medos: { nome: "Medos e inseguranças", itens: ["testes/medo", "guias/medo-guia", "videos/yt-qEl2NoMdEFU"],
      texto: "Alguns medos parecem estar decidindo por você. Isso não é fraqueza, é o jeito que a mente encontrou de proteger. Dar nome ao medo que mais pesa já tira boa parte da força dele." },
    padroes: { nome: "Padrões e autossabotagem", itens: ["testes/autossabotagem", "testes/esquemas", "testes/crencas-limitantes", "guias/mudar-padrao-guia", "guias/gatilhos-crencas-guia"],
      texto: "Você já percebeu que algumas coisas se repetem, e isso mostra uma boa dose de consciência. Entender de onde vem o padrão é o que permite, aos poucos, escolher diferente." },
    limites: { nome: "Limites e posicionamento", itens: ["testes/posicionamento", "guias/posicionamento-guia", "videos/yt-qEl2NoMdEFU"],
      texto: "Pelo que você me contou, existe o desejo de se posicionar com mais firmeza, sem precisar brigar. Limite bem colocado protege as relações, não afasta ninguém. É um ótimo ponto para começar." },
    conflitos: { nome: "Conversas e conflitos", itens: ["testes/comunicacao-conflito", "guias/conversar-guia"],
      texto: "Você quer conversas em que as pessoas se escutem de verdade. O jeito como atravessamos uma discussão diz muito sobre nós, e esse jeito pode ser aprendido." },
    familia: { nome: "Família", itens: ["testes/posicionamento", "testes/comunicacao-conflito", "guias/conversar-guia"],
      texto: "A família aparece com peso no que você me contou. São os laços mais antigos e, por isso, os que mais mexem com a gente. Conversar melhor e se posicionar com afeto costuma trazer a leveza que você procura." },
    proposito: { nome: "Propósito, carreira e direção", itens: ["testes/missao-proposito", "guias/quem-voce-e-guia", "guias/disciplina-motivacao-guia", "jogos/ramificacao-da-vida-jogo"],
      texto: "Você busca direção e sentido no que faz. Essa inquietação é saudável, porque mostra que uma vida apenas aceitável já não basta. Ter clareza sobre seus valores e talentos ajuda a transformar vontade em caminho." },
    energia: { nome: "Energia e cansaço", itens: ["testes/burnout", "guias/disciplina-motivacao-guia", "videos/yt-qEl2NoMdEFU"],
      texto: "Você parece estar carregando bastante coisa há algum tempo. Antes de cobrar mais de si, vale entender para onde a sua energia está indo e o que pode ficar mais leve." },
    financeiro: { nome: "Vida financeira", itens: ["financeiro/levantamento-financeiro", "guias/educacao-financeira-guia", "financeiro/investimentos-seguros"],
      texto: "Você quer ter mais clareza e tranquilidade com o dinheiro. Organizar a vida financeira também é uma forma de cuidar das emoções, porque diminui a incerteza e devolve a sensação de escolha." }
  };
  var CM_GERAL = ["testes/autoconhecimento", "videos/yt-qEl2NoMdEFU", "guias/quem-voce-e-guia"];
  var CM_PASSOS = [
    { titulo: "Como você é", pergunta: "Como você se descreve emocionalmente?", ex: "Ex.: penso demais antes de dormir", opcoes: [
      ["a1", "Ansioso(a), me preocupo muito", { ansiedade: 3 }], ["a2", "Intenso(a), sinto tudo muito forte", { emocoes: 3 }],
      ["a3", "Guardo o que sinto", { emocoes: 2, limites: 1 }], ["a4", "Exigente comigo", { autoestima: 2, padroes: 1 }],
      ["a5", "Inseguro(a)", { autoestima: 2, medos: 1 }], ["a6", "Me importo muito com o que pensam de mim", { limites: 2, autoestima: 1 }],
      ["a7", "Cansado(a), sem energia", { energia: 3 }], ["a8", "Sinto ciúme com facilidade", { relacionamentos: 2 }, { "testes/ciume": 4 }],
      ["a9", "Penso demais antes de agir", { medos: 2, ansiedade: 1 }], ["a10", "Começo bem, mas travo no meio", { padroes: 3 }],
      ["a11", "Explosivo(a) quando me irrito", { emocoes: 2, conflitos: 1 }], ["a12", "Tranquilo(a), quero me conhecer melhor", { autoestima: 2 }, { "testes/autoconhecimento": 4 }]] },
    { titulo: "O que você precisa", pergunta: "Do que você sente que precisa agora?", ex: "Ex.: queria conseguir dizer não sem culpa", opcoes: [
      ["b1", "Ter mais calma", { ansiedade: 3 }], ["b2", "Entender o que sinto", { emocoes: 3 }],
      ["b3", "Melhorar meu relacionamento", { relacionamentos: 3 }], ["b4", "Entender o que busco no amor", { encanto: 3 }],
      ["b5", "Saber me posicionar e dizer não", { limites: 3 }], ["b6", "Conversar e resolver conflitos", { conflitos: 3 }],
      ["b7", "Ter clareza sobre o meu caminho", { proposito: 3 }], ["b8", "Organizar minha vida financeira", { financeiro: 3 }],
      ["b9", "Parar de me sabotar", { padroes: 3 }], ["b10", "Recuperar minha energia", { energia: 3 }],
      ["b11", "Ficar em paz com a minha família", { familia: 3 }]] },
    { titulo: "O que faz falta", pergunta: "O que tem feito falta na sua vida?", ex: "Ex.: sinto falta de tempo para mim", opcoes: [
      ["c1", "Paz interior", { ansiedade: 2, emocoes: 1 }], ["c2", "Ser compreendido(a)", { conflitos: 2, relacionamentos: 1 }],
      ["c3", "Carinho e cuidado", { relacionamentos: 2 }, { "testes/linguagens-cuidado": 3 }], ["c4", "Confiança em mim", { autoestima: 3 }],
      ["c5", "Sentido no que faço", { proposito: 3 }], ["c6", "Tempo para mim", { energia: 2, limites: 1 }],
      ["c7", "Segurança financeira", { financeiro: 3 }], ["c8", "Leveza em casa e na família", { familia: 3 }],
      ["c9", "Coragem para mudar", { medos: 3 }], ["c10", "Alguém ao meu lado", { encanto: 3 }],
      ["c11", "Disciplina", { proposito: 2, padroes: 1 }]] },
    { titulo: "Seu cenário perfeito", pergunta: "Num cenário perfeito, o que você gostaria de ter?", ex: "Ex.: uma casa em paz e uma relação leve", opcoes: [
      ["d1", "Uma relação leve e segura", { relacionamentos: 3 }], ["d2", "Paz com quem eu sou", { autoestima: 3 }],
      ["d3", "Um trabalho com propósito", { proposito: 3 }], ["d4", "Liberdade financeira", { financeiro: 3 }],
      ["d5", "Família em harmonia", { familia: 3 }], ["d6", "Mente tranquila", { ansiedade: 3 }],
      ["d7", "Equilíbrio emocional", { emocoes: 3 }], ["d8", "Meus limites respeitados", { limites: 3 }],
      ["d9", "Energia e disposição", { energia: 3 }], ["d10", "Um amor de verdade", { encanto: 2, relacionamentos: 1 }],
      ["d11", "Liberdade para arriscar sem medo", { medos: 3 }]] },
    { titulo: "Como evoluir", pergunta: "Como você gostaria de evoluir?", ex: "Ex.: quero parar de adiar o que é importante", opcoes: [
      ["e1", "Entender por que repito certos padrões", { padroes: 3 }, { "testes/esquemas": 2 }], ["e2", "Lidar melhor com o que sinto", { emocoes: 3 }],
      ["e3", "Ser mais firme e seguro(a)", { limites: 2, autoestima: 1 }], ["e4", "Amar com mais maturidade", { relacionamentos: 3 }],
      ["e5", "Perder os medos que me paralisam", { medos: 3 }], ["e6", "Ter constância no que começo", { padroes: 2, proposito: 1 }],
      ["e7", "Decidir com clareza sobre dinheiro", { financeiro: 3 }], ["e8", "Me conhecer de verdade", { autoestima: 2 }, { "testes/autoconhecimento": 3 }],
      ["e9", "Me comunicar melhor", { conflitos: 3 }], ["e10", "Descobrir a minha missão", { proposito: 3 }],
      ["e11", "Me cobrar menos", { autoestima: 2, energia: 1 }]] }
  ];
  /* Palavras do texto livre (sem acento, minúsculas). "=x" vale só para a palavra inteira; com espaço, procura a expressão. */
  var CM_PALAVRAS = {
    ansiedade: ["ansie", "ansios", "preocup", "nervos", "angust", "insoni", "acelerad", "calma", "tenso", "tensa", "tensao"],
    emocoes: ["emoc", "raiva", "chor", "explod", "explos", "irrit", "triste", "sentiment", "magoa", "magoad"],
    relacionamentos: ["relacion", "namor", "casament", "casad", "marido", "esposa", "parceir", "conjuge", "companheir", "ciume", "traic", "trai", "separ", "divorc"],
    encanto: ["solteir", "conquist", "paquera", "encant", "sozinh", "encontrar alguem", "alguem especial", "achar alguem"],
    autoestima: ["autoestima", "insegur", "autoconhec", "me conhecer", "quem eu sou", "aparencia", "confianca", "autoconfian", "me aceitar", "valor"],
    medos: ["medo", "receio", "rejei", "abandon", "fracass", "coragem", "travad"],
    padroes: ["sabot", "procrastin", "adiar", "adio", "perfeccion", "padrao", "padroes", "repit", "repet", "desist", "crenca", "constancia"],
    limites: ["limite", "dizer nao", "posicion", "firme", "me impor", "aproveitam", "culpa", "agradar"],
    conflitos: ["conflit", "discuss", "brig", "comunic", "convers", "escuta", "ouvid"],
    familia: ["famil", "=pai", "=mae", "=pais", "=filho", "=filha", "=filhos", "=filhas", "irma", "sogr", "parent"],
    proposito: ["proposit", "carreira", "sentido", "direcao", "futuro", "missao", "objetivo", "disciplin", "motivac", "profiss", "empresa", "negocio"],
    energia: ["cansa", "esgot", "burnout", "exaust", "energia", "sobrecarg", "estress", "estresse", "sono"],
    financeiro: ["dinheiro", "financ", "divid", "invest", "gasto", "patrimon", "renda", "salario", "economi"]
  };
  var CM_PALAVRAS_ITENS = { "testes/ciume": ["ciume", "ciument"], "testes/autoconhecimento": ["autoconhec", "me conhecer"], "testes/linguagens-cuidado": ["carinho", "cuidado"] };

  function cmNorm(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function cmAchou(txt, lista) {
    var toks = txt.match(/[a-z0-9]+/g) || [], frase = " " + toks.join(" ") + " ";
    return lista.some(function (p) {
      if (p.charAt(0) === "=") return toks.indexOf(p.slice(1)) >= 0;
      if (p.indexOf(" ") >= 0) return frase.indexOf(" " + p) >= 0;
      return toks.some(function (t) { return t.indexOf(p) === 0; });
    });
  }
  function cmLer() {
    var r = null; try { r = JSON.parse(localStorage.getItem(CM_K_RESP) || "null"); } catch (e) {}
    if (!r || typeof r !== "object" || !Array.isArray(r.passos)) r = { passos: [] };
    for (var k = 0; k < CM_PASSOS.length; k++) if (!r.passos[k]) r.passos[k] = { op: [], txt: "" };
    return r;
  }
  function cmGravar(r) { try { localStorage.setItem(CM_K_RESP, JSON.stringify(r)); } catch (e) {} }
  function cmConcluido() { try { return !!localStorage.getItem(CM_K_FIM); } catch (e) { return false; } }
  function cmItem(ref) {
    var p = ref.split("/"), sec = p[0], id = p.slice(1).join("/");
    var i = ((conteudo && conteudo.secoes[sec]) || []).filter(function (x) { return x.id === id; })[0];
    return i ? { ref: ref, sec: sec, id: id, item: i } : null;
  }
  /* Pontua os temas e os itens a partir das respostas e escolhe até 3 sugestões que existem de verdade no app. */
  function cmAnalisar(r) {
    var pts = {}, bonus = {}, marcou = 0;
    CM_ORDEM.forEach(function (t) { pts[t] = 0; });
    CM_PASSOS.forEach(function (passo, k) {
      var resp = r.passos[k] || { op: [] };
      passo.opcoes.forEach(function (o) {
        if ((resp.op || []).indexOf(o[0]) < 0) return;
        marcou++;
        Object.keys(o[2]).forEach(function (t) { pts[t] += o[2][t]; });
        if (o[3]) Object.keys(o[3]).forEach(function (ref) { bonus[ref] = (bonus[ref] || 0) + o[3][ref]; });
      });
      var txt = cmNorm(resp.txt);
      if (txt.trim()) {
        marcou++;
        CM_ORDEM.forEach(function (t) { if (cmAchou(txt, CM_PALAVRAS[t])) pts[t] += 2; });
        Object.keys(CM_PALAVRAS_ITENS).forEach(function (ref) { if (cmAchou(txt, CM_PALAVRAS_ITENS[ref])) bonus[ref] = (bonus[ref] || 0) + 3; });
      }
    });
    var temas = CM_ORDEM.filter(function (t) { return pts[t] > 0; }).sort(function (a, b) { return pts[b] - pts[a] || CM_ORDEM.indexOf(a) - CM_ORDEM.indexOf(b); });
    var nota = {}, deTema = {}, melhor = {};
    temas.forEach(function (t) {
      CM_TEMAS[t].itens.forEach(function (ref, k) {
        var v = pts[t] * (1 - 0.12 * k);
        if (!(ref in melhor) || v > melhor[ref]) { melhor[ref] = v; deTema[ref] = t; }
        nota[ref] = (nota[ref] || 0) + v;
      });
    });
    Object.keys(bonus).forEach(function (ref) {
      nota[ref] = (nota[ref] || 0) + bonus[ref] * 1.5;
      if (!deTema[ref]) deTema[ref] = "_extra"; /* item pedido por uma opção específica: conta como tema à parte */
    });
    var cands = Object.keys(nota).map(cmItem).filter(Boolean).sort(function (a, b) { return nota[b.ref] - nota[a.ref]; });
    var acao = function (c) { return c.sec === "testes" || c.sec === "financeiro"; };
    var escolhidos = [];
    var s1 = cands.filter(acao)[0];
    if (s1) escolhidos.push(s1);
    var s2 = cands.filter(function (c) { return acao(c) && escolhidos.indexOf(c) < 0 && (!s1 || deTema[c.ref] !== deTema[s1.ref]); })[0];
    if (s2) escolhidos.push(s2);
    var s3 = cands.filter(function (c) { return c.sec === "videos" && escolhidos.indexOf(c) < 0; })[0] ||
      cands.filter(function (c) { return !acao(c) && escolhidos.indexOf(c) < 0; })[0];
    if (s3) escolhidos.push(s3);
    cands.forEach(function (c) { if (escolhidos.length < 3 && escolhidos.indexOf(c) < 0) escolhidos.push(c); });
    CM_GERAL.map(cmItem).filter(Boolean).forEach(function (c) {
      if (escolhidos.length < 3 && !escolhidos.some(function (x) { return x.ref === c.ref; })) escolhidos.push(c);
    });
    return { temas: temas, pts: pts, marcou: marcou, sugestoes: escolhidos.slice(0, 3).map(function (c) { c.tema = deTema[c.ref] || null; return c; }) };
  }
  var CM_ABA = { testes: "Ferramentas", videos: "Vídeos", guias: "Guias", jogos: "Jogos", financeiro: "Financeiro" };
  var CM_TIPO = { testes: "Teste", videos: "Vídeo", guias: "Guia", jogos: "Jogo", financeiro: "Ferramenta" };
  var CM_BOTAO = { testes: "Abrir o teste", videos: "Ver o vídeo", guias: "Ver o guia", jogos: "Ver o jogo", financeiro: "Abrir a ferramenta" };
  function cmHref(c) { return (c.sec === "testes" || c.sec === "financeiro") ? "#/abrir/" + c.sec + "/" + encodeURIComponent(c.id) : "#/" + c.sec + "/" + encodeURIComponent(c.id); }
  function cmFrase(c, k) {
    var t = "“" + c.item.titulo + "”", aba = "na aba " + CM_ABA[c.sec];
    var verbo = { testes: "pelo teste ", videos: "pelo vídeo ", guias: "pelo guia ", jogos: "pelo jogo ", financeiro: "pela ferramenta " }[c.sec];
    if (k === 0) return "Com base no que você me contou, comece " + verbo + t + ", " + aba + ".";
    var dep = { testes: "Depois, faça o teste ", videos: "Depois, assista ao vídeo ", guias: "Depois, leia o guia ", jogos: "Depois, experimente o jogo ", financeiro: "Depois, use a ferramenta " }[c.sec];
    var tam = { testes: "Também vale fazer o teste ", videos: "E, quando tiver um tempo, assista ao vídeo ", guias: "E, quando tiver um tempo, leia o guia ", jogos: "E, quando quiser algo mais leve, experimente o jogo ", financeiro: "Também vale usar a ferramenta " }[c.sec];
    return (k === 1 ? dep : tam) + t + ", " + aba + ".";
  }
  function cmPriv() { return '<p class="cm-priv">Suas respostas ficam só no seu celular. Nada é enviado para a internet.</p>'; }
  function cmUltimoPasso(r) {
    var u = 0; r.passos.forEach(function (p, k) { if ((p.op && p.op.length) || (p.txt && p.txt.trim())) u = k; });
    return u + 1;
  }
  function cmHero() {
    var r = cmLer(), comecou = r.passos.some(function (p) { return (p.op && p.op.length) || (p.txt && p.txt.trim()); });
    return '<section class="cm-hero" id="comece-aqui"><p class="rotulo">Sua força &amp; evolução</p><h1>Bem-vindo, comece aqui</h1>' +
      '<p>Antes de você explorar o app, quero te conhecer um pouco. São cinco perguntas rápidas sobre como você é, do que precisa, do que sente falta, o que gostaria de ter e como quer evoluir. No final, eu te mostro por onde começar.</p>' +
      '<a class="btn primario bloco" id="cm-comecar" href="#/comece/' + (comecou ? cmUltimoPasso(r) : 1) + '">' + (comecou ? "Continuar de onde parei" : "Começar") + '</a>' +
      '<p class="cm-priv">Leva uns três minutos. Suas respostas ficam só no seu celular.</p></section>';
  }
  function cmPonto() {
    var a = cmAnalisar(cmLer());
    var nomes = a.temas.slice(0, 2).map(function (t) { return "<strong>" + esc(CM_TEMAS[t].nome) + "</strong>"; });
    return '<div class="cm-ponto" id="cm-ponto"><p class="rotulo">Seu ponto de partida</p>' +
      (nomes.length ? '<p class="sec">O que mais apareceu no que você me contou: ' + nomes.join(" e ") + '.</p>' : '<p class="sec">Separei um caminho para você começar.</p>') +
      '<ul class="cm-mini">' + a.sugestoes.map(function (c) {
        var appSep = appInstalavel(c.item);
        return '<li><a href="' + esc(cmHref(c)) + '"><span class="rotulo">' + esc(CM_TIPO[c.sec]) + '</span>' + esc(c.item.titulo) + '</a>' +
          (appSep ? extrasInstalar(appSep, '<a class="btn inst-abrir" href="' + esc(cmHref(c)) + '">Abrir</a>') : "") + '</li>';
      }).join("") + '</ul>' +
      '<div class="cm-acoes"><a class="link" href="#/comece/resultado">Ver meu resultado</a><button class="link" type="button" data-cm-refazer>Refazer</button></div></div>';
  }
  function cmTela(arg) {
    if (arg === "resultado") return cmResultado();
    var k = Math.min(Math.max(parseInt(arg, 10) || 1, 1), CM_PASSOS.length) - 1;
    var passo = CM_PASSOS[k], r = cmLer(), resp = r.passos[k], n = CM_PASSOS.length;
    var prog = ""; for (var j = 0; j < n; j++) prog += '<span class="' + (j <= k ? "on" : "") + '"></span>';
    return '<div class="cm-passo" data-cm-passo="' + k + '"><div class="cm-prog" aria-hidden="true">' + prog + '</div>' +
      '<p class="rotulo">Etapa ' + (k + 1) + ' de ' + n + ' · ' + esc(passo.titulo) + '</p>' +
      '<h1>' + esc(passo.pergunta) + '</h1><p class="sec">Marque quantas opções quiser. Não existe resposta certa.</p>' +
      '<div class="cm-chips" role="group" aria-label="' + esc(passo.pergunta) + '">' + passo.opcoes.map(function (o) {
        var on = (resp.op || []).indexOf(o[0]) >= 0;
        return '<button type="button" class="cm-chip' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-cm-op="' + o[0] + '">' + esc(o[1]) + '</button>';
      }).join("") + '</div>' +
      '<label class="cm-label" for="cm-txt">Se quiser, escreva com as suas palavras (opcional)</label>' +
      '<textarea id="cm-txt" class="cm-txt" rows="3" maxlength="600" placeholder="' + esc(passo.ex) + '">' + esc(resp.txt || "") + '</textarea>' +
      '<div class="cm-nav"><a class="btn" href="' + (k === 0 ? "#/inicio" : "#/comece/" + k) + '">Voltar</a>' +
      '<a class="btn primario" id="cm-seguir" href="#/comece/' + (k === n - 1 ? "resultado" : k + 2) + '"' + (k === n - 1 ? " data-cm-fim" : "") + '>' + (k === n - 1 ? "Ver meu ponto de partida" : "Continuar") + '</a></div>' +
      cmPriv() + '</div>';
  }
  function cmResultado() {
    var a = cmAnalisar(cmLer()), top = a.temas.slice(0, 2);
    var intro = a.marcou ? "Li com atenção o que você escolheu. Não é um diagnóstico, é um primeiro retrato para você não começar sem direção." :
      "Você marcou pouca coisa, e tudo bem. Às vezes o melhor começo é simplesmente se conhecer. Separei um caminho geral para você.";
    return '<div class="cm-res"><p class="rotulo">Seu ponto de partida</p><h1>Obrigado por me contar.</h1><p class="sec">' + intro + '</p>' +
      (top.length ? '<div class="cm-temas">' + top.map(function (t) { return '<span>' + esc(CM_TEMAS[t].nome) + '</span>'; }).join("") + '</div>' +
        top.map(function (t) { return '<p class="cm-reflexao">' + esc(CM_TEMAS[t].texto) + '</p>'; }).join("") : "") +
      '<div class="filete"></div><p class="rotulo">Por onde eu começaria</p>' +
      a.sugestoes.map(function (c, k) {
        return '<div class="cm-sug"><p class="rotulo">' + (k + 1) + ' · ' + esc(CM_TIPO[c.sec]) + ' · aba ' + esc(CM_ABA[c.sec]) + '</p>' +
          '<h3>' + esc(c.item.titulo) + '</h3><p>' + esc(cmFrase(c, k)) + '</p>' +
          (appInstalavel(c.item) ?
            extrasInstalar(appInstalavel(c.item), '<a class="btn inst-abrir" data-cm-sug="' + esc(c.ref) + '" href="' + esc(cmHref(c)) + '">Abrir</a>') :
            '<a class="btn' + (k === 0 ? " primario" : "") + ' bloco" data-cm-sug="' + esc(c.ref) + '" href="' + esc(cmHref(c)) + '">' + esc(CM_BOTAO[c.sec]) + '</a>') + '</div>';
      }).join("") +
      '<div class="cm-nav"><a class="btn" href="#/inicio">Ir para o início</a><button class="btn" type="button" data-cm-refazer>Refazer</button></div>' +
      '<p class="sec" style="font-size:.88rem;margin-top:16px">Você encontra este resultado sempre que quiser no início do app, em “Seu ponto de partida”.</p>' +
      cmPriv() + '</div>';
  }
  function cmLigar(main) {
    var box = main.querySelector("[data-cm-passo]");
    if (box) {
      var k = Number(box.dataset.cmPasso);
      box.querySelectorAll("[data-cm-op]").forEach(function (b) {
        b.onclick = function () {
          var r = cmLer(), op = r.passos[k].op || (r.passos[k].op = []), i = op.indexOf(b.dataset.cmOp);
          if (i >= 0) op.splice(i, 1); else op.push(b.dataset.cmOp);
          cmGravar(r);
          b.classList.toggle("on", i < 0); b.setAttribute("aria-pressed", String(i < 0));
        };
      });
      var ta = box.querySelector("#cm-txt");
      ta.oninput = function () { var r = cmLer(); r.passos[k].txt = ta.value; cmGravar(r); };
      var fim = box.querySelector("[data-cm-fim]");
      if (fim) fim.addEventListener("click", function () { try { localStorage.setItem(CM_K_FIM, new Date().toISOString()); } catch (e) {} });
    }
    main.querySelectorAll("[data-cm-refazer]").forEach(function (b) {
      b.onclick = function () {
        try { localStorage.removeItem(CM_K_FIM); } catch (e) {}
        if (location.hash === "#/comece/1") rotear(); else location.hash = "#/comece/1";
      };
    });
  }

  function rotear() {
    if (!conteudo) return;
    var partes = (location.hash.replace(/^#\/?/, "") || "inicio").split("/").map(decodeURIComponent);
    var aba = partes[0], html, semWa = false, foco = null;
    try { localStorage.setItem("mm_rota", JSON.stringify({ h: location.hash, t: Date.now() })); } catch (e) {}
    document.querySelectorAll("audio").forEach(function (a) { a.pause(); });
    document.querySelectorAll(".player[data-src]").forEach(function (p) { p._audio && p._audio.pause(); });
    if (aba === "abrir") {
      var itemAbrir = (conteudo.secoes[partes[1]] || []).filter(function (x) { return x.id === partes[2]; })[0];
      semWa = !!(itemAbrir && itemAbrir.semWa); /* ferramentas com barra própria embaixo: sem o botão flutuante do WhatsApp */
      html = telaAbrir(partes[1], partes[2]); aba = partes[1];
    }
    else if (aba === "diario" && partes[1] === "abrir") { html = telaDiarioAbrir(); semWa = true; }
    else if (aba === "diario") html = telaDiario();
    else if (aba === "comece") { html = cmTela(partes[1]); semWa = true; }
    else if (aba === "precos") html = '<div class="pg-precos">' + telaPrecos() + '</div>';
    else if (SECOES[aba]) { html = telaSecao(aba); foco = partes[1] || null; }
    else { aba = "inicio"; html = telaInicio(); }
    /* Telas com iframe: layout em coluna na altura visível, sem rolagem por fora do iframe. */
    document.documentElement.classList.toggle("modo-frame", html.indexOf('class="frame-tela') >= 0);
    var main = $("conteudo"); main.innerHTML = html; window.scrollTo(0, 0);
    /* "#/videos/<id>" (e guias, jogos...): destaca o item sugerido no "Comece aqui" e rola até ele. */
    if (foco) {
      var alvo = main.querySelector('[data-nid="' + (window.CSS && CSS.escape ? CSS.escape(foco) : foco) + '"]');
      if (alvo) {
        alvo.classList.add("cm-foco");
        alvo.insertAdjacentHTML("afterbegin", '<p class="rotulo cm-foco-tag">Sugerido para você começar</p>');
        setTimeout(function () { alvo.scrollIntoView({ block: "center" }); }, 60);
      }
    }
    document.querySelectorAll(".tabs a").forEach(function (a) {
      var on = a.dataset.tab === (aba === "comece" ? "inicio" : aba); a.classList.toggle("ativo", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    $("wa-flutuante").classList.toggle("oculto", aba === "precos" || aba === "inicio" || semWa);
    main.querySelectorAll("[data-copiar]").forEach(function (b) { b.onclick = function () { copiar(b.dataset.copiar); }; });
    main.querySelectorAll("[data-promo-abrir]").forEach(function (b) { b.onclick = function () { abrirPromo(); }; });
    main.querySelectorAll("[data-promo-banner-fechar]").forEach(function (b) {
      b.onclick = function () {
        var p = promo(); try { if (p) sessionStorage.setItem("mm_promo_banner", p.id); } catch (e) {}
        var bn = $("promo-banner"); if (bn) bn.remove();
      };
    });
    ligarPlayers(main);
    cmLigar(main);
    main.querySelectorAll(".yt-capa").forEach(function (b) {
      b.onclick = function () {
        var f = document.createElement("iframe");
        f.src = "https://www.youtube-nocookie.com/embed/" + b.dataset.yt + "?autoplay=1&rel=0&playsinline=1";
        f.title = "Vídeo"; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true;
        b.replaceWith(f);
      };
    });
    var bn = $("ativar-notif");
    if (bn) bn.onclick = function () {
      bn.disabled = true;
      MMNotificacoes.ativar().then(function (r) { $("notif-msg").textContent = r.aviso; bn.textContent = "Notificações ativadas"; })
        .catch(function (e) { bn.disabled = false; $("notif-msg").textContent = e.message; });
    };
  }

  function carregarConteudo() {
    return fetch("content.json", { cache: "no-cache" }).then(function (r) { return r.json(); })
      .then(function (c) { conteudo = c; ligarVistos(); rotear();
        if (history.state && history.state.mmPDF) abrirPDF(history.state.url, history.state.titulo, false);
        else if (history.state && history.state.mmJogo) abrirJogo(history.state.url, history.state.titulo, false);
        promoConferir(); promoAoAbrir(); })
      .catch(function () { $("conteudo").innerHTML = '<h1>Sem conexão</h1><p class="sec">Não foi possível carregar o conteúdo. Tente de novo quando estiver online.</p>'; });
  }

  function mostrarLogin() { document.documentElement.classList.remove("modo-frame"); $("tela-app").classList.add("oculto"); $("tela-login").classList.remove("oculto"); }
  function mostrarApp() {
    $("tela-login").classList.add("oculto"); $("tela-app").classList.remove("oculto");
    $("sair").classList.toggle("oculto", MMAuth.modoDev);
    if (!conteudo) carregarConteudo(); else rotear();
  }

  /* Se o sistema fechou o app em segundo plano (ex.: ao minimizar), volta para a mesma tela (até 12 h). */
  try {
    var rota = JSON.parse(localStorage.getItem("mm_rota") || "null");
    if (!location.hash && rota && rota.h && rota.h.indexOf("#/abrir/") === 0 && Date.now() - rota.t < 12 * 3600e3)
      history.replaceState(null, "", location.pathname + location.search + rota.h);
  } catch (e) {}

  document.addEventListener("DOMContentLoaded", function () {
    var forcarLogin = /[?&]login\b/.test(location.search); /* ?login mostra a tela de login (útil para testes) */
    if (!MMAuth.servidorConfigurado) $("aviso-dev").classList.remove("oculto");
    if (MMAuth.motivo) $("login-erro").textContent = MMAuth.motivo;
    function linkPedido() {
      var nome = $("nome-pedido").value.trim();
      var msg = "Olá! Gostaria de pedir acesso ao app My Mentor." + (nome ? " Meu nome é " + nome + "." : "");
      $("pedir-acesso").href = "https://api.whatsapp.com/send?phone=" + (self.MM_WHATSAPP || "5531984239778") + "&text=" + encodeURIComponent(msg);
    }
    $("nome-pedido").oninput = linkPedido; linkPedido();
    $("form-login").onsubmit = function (e) {
      e.preventDefault(); $("login-erro").textContent = "";
      var codigo = $("codigo").value.trim();
      if (!codigo) { $("login-erro").textContent = "Digite o código que você recebeu."; return; }
      $("btn-codigo").disabled = true;
      MMAuth.entrar(codigo).catch(function (err) { $("login-erro").textContent = err.message; })
        .then(function () { $("btn-codigo").disabled = false; });
    };
    $("sair").onclick = function () { if (confirm("Sair deste aparelho? Para entrar de novo, use o mesmo código que eu te enviei.")) MMAuth.sair(); };
    window.addEventListener("hashchange", rotear);
    if (forcarLogin) { mostrarLogin(); return; }
    MMAuth.observar(function (u) { if (u) mostrarApp(); else { if (MMAuth.motivo) $("login-erro").textContent = MMAuth.motivo; mostrarLogin(); } });
  });

  if ("serviceWorker" in navigator) {
    /* Atualização automática: ao abrir/voltar ao app procura sw.js novo; quando o novo assume, recarrega uma vez. */
    var tinhaControle = !!navigator.serviceWorker.controller, recarregou = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!tinhaControle) { tinhaControle = true; return; } /* primeira instalação: não recarrega */
      if (recarregou) return;
      recarregou = true;
      window.location.reload();
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js", { scope: "./", updateViaCache: "none" }).then(function (r) {
        self.MMSW = r;
        r.update().catch(function () {});
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState === "visible") r.update().catch(function () {});
        });
      }).catch(function (e) { console.error("Service worker não registrado:", e); });
    });
  }
})();
