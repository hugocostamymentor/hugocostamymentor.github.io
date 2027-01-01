/* Barra mostrada quando este aplicativo é aberto a partir do App My Mentor. */
(function () {
  "use strict";
  var NOME = "Tempo da Tarefa", CAMINHO = "/tempo-tarefa-48cm/", MANUAL = "/tempo-tarefa-48cm/Manual_Tempo_da_Tarefa.pdf";
  var CHAVE = "mm_instalar_via_app:" + CAMINHO;
  var q = new URLSearchParams(location.search);
  var instalado = navigator.standalone === true || !!(window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches));
  var iframe = true;
  try { iframe = window.self !== window.top; } catch (e) {}
  if (instalado || iframe || q.get("instalar") === "1") return;
  var veio = q.get("app") === "1";
  try {
    if (veio) sessionStorage.setItem(CHAVE, "1");
    else veio = sessionStorage.getItem(CHAVE) === "1";
  } catch (e) {}
  if (!veio) return;

  function token() {
    try {
      var t = localStorage.getItem("mm_token");
      return t && t.length <= 2000 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t) ? t : "";
    } catch (e) { return ""; }
  }
  function montar() {
    var h = document.querySelector("#app header.top");
    if (!h || document.getElementById("mm-instalar-barra")) return;
    var t = token();
    if (!t) return;
    var style = document.createElement("style");
    style.textContent =
      "#mm-instalar-barra{box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:10px 0 12px;padding:10px 12px;background:#17140F;color:#EEE7DB;border:1px solid #A88655;border-radius:8px;font-family:Manrope,Arial,sans-serif}" +
      "#mm-instalar-barra .mm-inst{flex:1 1 auto;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:9px 14px;background:#9E3B24;color:#fff;text-decoration:none;font-size:15px;font-weight:600;border-radius:4px;text-align:center}" +
      "#mm-instalar-barra .mm-links{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px 16px;margin:0 auto}" +
      "#mm-instalar-barra .mm-links a{display:inline-flex;align-items:center;min-height:32px;color:#EEE7DB;font-size:13px;text-decoration:underline}" +
      "#mm-instalar-barra p{flex-basis:100%;margin:0;color:#E6DCCB;font-size:12px;line-height:1.4}" +
      "@media print{#mm-instalar-barra{display:none!important}}";
    document.head.appendChild(style);
    var bar = document.createElement("div");
    bar.id = "mm-instalar-barra";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Instalação do aplicativo");
    var inst = document.createElement("a");
    inst.className = "mm-inst";
    inst.textContent = "Instalar no celular";
    inst.setAttribute("aria-label", "Instalar " + NOME + " no celular");
    inst.target = "_blank";
    inst.rel = "noopener noreferrer";
    function atualizar() {
      var atual = token();
      if (!atual) { inst.removeAttribute("href"); return false; }
      inst.href = "https://hugocostamymentor.github.io" + CAMINHO + "?instalar=1&cliente=1#mm_t=" + encodeURIComponent(atual);
      return true;
    }
    atualizar();
    ["click", "auxclick", "contextmenu"].forEach(function (ev) {
      inst.addEventListener(ev, function (e) { if (!atualizar()) e.preventDefault(); });
    });
    var links = document.createElement("div");
    links.className = "mm-links";
    if (!document.getElementById("volta-mm") && CAMINHO === "/album-vida-q7vn/") {
      var back = document.createElement("a");
      back.href = "/app/#/testes";
      back.textContent = "Voltar para Ferramentas";
      links.appendChild(back);
    }
    var man = document.createElement("a");
    man.href = "https://hugocostamymentor.github.io" + MANUAL;
    man.target = "_blank";
    man.rel = "noopener noreferrer";
    man.textContent = "Ler o manual";
    man.setAttribute("aria-label", "Ler o manual de " + NOME);
    links.appendChild(man);
    bar.appendChild(inst);
    bar.appendChild(links);
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios) {
      var p = document.createElement("p");
      p.textContent = "No iPhone, abra no Safari e toque em Compartilhar > Adicionar à Tela de Início.";
      bar.appendChild(p);
    }
    h.insertAdjacentElement("afterend", bar);
  }
  function iniciar() {
    montar();
    var app = document.getElementById("app");
    if (app) new MutationObserver(function () {
      if (!document.getElementById("mm-instalar-barra")) montar();
    }).observe(app, { attributes: true, childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
