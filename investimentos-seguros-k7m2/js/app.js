(function () {
  var C = window.Calc;
  var brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  var pctF = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var PADRAO = { "t-selic": "13,75", "t-cdi": "13,65", "t-premio": "0,1121", "t-ipca": "5,32", "t-real": "7,55", "t-tr": "0,1440", "t-lci": "85", "t-cdbp": "100", "t-cx": "100" };
  function $(id) { return document.getElementById(id); }

  function num(s) {
    s = String(s == null ? "" : s).replace(/R\$|\s|%/g, "");
    if (s === "") return 0;
    if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    var v = parseFloat(s);
    return isNaN(v) ? NaN : v;
  }

  /* abas */
  function abrir(aba) {
    document.querySelectorAll("section.painel").forEach(function (s) { s.classList.toggle("ativo", s.id === aba); });
    document.querySelectorAll("nav.abas button").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.aba === aba ? "true" : "false"); });
    if (history.replaceState) history.replaceState(null, "", aba === "simulador" ? "#simulador" : "#");
    window.scrollTo(0, 0);
  }
  document.querySelectorAll("[data-aba]").forEach(function (b) { b.addEventListener("click", function () { abrir(b.dataset.aba); }); });
  document.querySelectorAll("[data-ir]").forEach(function (b) { b.addEventListener("click", function () { abrir(b.dataset.ir); }); });
  if (location.hash === "#simulador") abrir("simulador");

  /* tipos */
  var sel = $("tipo");
  Object.keys(C.TIPOS).forEach(function (k) {
    var o = document.createElement("option"); o.value = k; o.textContent = C.TIPOS[k].nome; sel.appendChild(o);
  });
  sel.value = "tesouro_selic";

  function ajustaPct() {
    var cfg = C.TIPOS[sel.value];
    var rot = $("rotulo-pct"), inp = $("pct");
    rot.firstChild.nodeValue = cfg.base === "Selic" ? "Percentual da Selic" : (cfg.base === "CDI" ? "Percentual do CDI" : "Percentual (não se aplica)");
    $("dica-pct").textContent = cfg.base === "Selic" ? "Exemplo: 100 (o prêmio do título é somado à parte, nas taxas)." :
      cfg.base === "CDI" ? "Quanto do CDI a aplicação paga. Exemplo: 100." :
      cfg.base === "IPCA" ? "O Tesouro IPCA+ usa IPCA + taxa real (edite nas taxas)." : "A poupança segue regra fixa: 0,5% ao mês + TR.";
    inp.disabled = cfg.pctPadrao == null;
    if (cfg.pctPadrao != null) inp.value = String(sel.value === "lci_lca" ? $("t-lci").value : cfg.pctPadrao).replace(".", ",");
    else inp.value = "";
    $("linha-lci").hidden = sel.value !== "lci_lca";
  }
  sel.addEventListener("change", function () { ajustaPct(); calcular(); });

  function taxas() {
    return { selic: num($("t-selic").value), cdi: num($("t-cdi").value), premioSelic: num($("t-premio").value), ipca: num($("t-ipca").value), ipcaReal: num($("t-real").value), trMensal: num($("t-tr").value) };
  }
  function pctComparacao(tipo) {
    if (tipo === "lci_lca") return num($("t-lci").value);
    if (tipo === "cdb_prazo") return num($("t-cdbp").value);
    if (tipo === "caixinha" || tipo === "cdb_ld") return num($("t-cx").value);
    if (tipo === "tesouro_selic") return 100;
    return null;
  }

  function erro(msg) { $("resultado").innerHTML = '<p class="alerta-sim">' + msg + "</p>"; }

  function calcular(ev) {
    if (ev) ev.preventDefault();
    var valor = num($("valor").value), aporte = num($("aporte").value), meses = Math.round(num($("meses").value));
    var t = taxas(), tipo = sel.value, pct = $("pct").disabled ? null : num($("pct").value);
    for (var k in t) if (isNaN(t[k])) return erro("Confira as taxas: há um campo com número inválido.");
    if (isNaN(valor) || valor < 0) return erro("Digite um valor inicial válido.");
    if (isNaN(aporte) || aporte < 0) return erro("Digite um aporte válido (ou 0).");
    if (!(valor > 0 || aporte > 0)) return erro("Informe um valor inicial ou um aporte mensal.");
    if (!(meses >= 1 && meses <= 600)) return erro("O prazo deve ficar entre 1 e 600 meses.");
    if (pct != null && (isNaN(pct) || pct <= 0 || pct > 300)) return erro("Digite um percentual entre 1 e 300.");
    var lci2027 = $("lci2027").checked;

    var r = C.simular({ tipo: tipo, valor: valor, aporte: aporte, meses: meses, pct: pct, taxas: t, lci2027: lci2027 });
    var comp = Object.keys(C.TIPOS).map(function (k) {
      if (k === tipo) return r;
      return C.simular({ tipo: k, valor: valor, aporte: aporte, meses: meses, pct: pctComparacao(k), taxas: t, lci2027: lci2027 });
    });
    var poup = comp.filter(function (x) { return x.tipo === "poupanca"; })[0];
    render(r, comp, poup, meses, aporte);
  }

  function linhaPct(x) {
    var b = C.TIPOS[x.tipo].base;
    if (b === "CDI") return pctF.format(x.pct) + "% do CDI";
    if (b === "Selic") return pctF.format(x.pct) + "% da Selic + prêmio";
    if (b === "IPCA") return "IPCA + taxa real";
    return "0,5% + TR ao mês";
  }

  function render(r, comp, poup, meses, aporte) {
    var avisos = [];
    if (r.tipo === "lci_lca" && meses < 6) avisos.push("LCI e LCA exigem prazo mínimo de 6 meses. Com esse prazo, a aplicação não seria possível.");
    if (r.tipo === "lci_lca" && aporte > 0) avisos.push("Cada aporte em LCI/LCA precisa ficar pelo menos 6 meses aplicado.");
    if (r.tipo === "tesouro_ipca") avisos.push("Tesouro IPCA+: a conta supõe que o título fique até o vencimento. Vendendo antes, o valor depende do preço do dia.");
    if (r.tipo === "cdb_prazo") avisos.push("CDB de prazo: o dinheiro fica preso até o vencimento.");
    if (r.final > 250000 && r.tipo !== "tesouro_selic" && r.tipo !== "tesouro_ipca") avisos.push("O valor final passa de R$ 250 mil, limite do FGC por CPF e instituição. Considere dividir entre instituições.");
    var difP = r.liquido - poup.liquido;
    var irTxt = C.TIPOS[r.tipo].ir === "regressivo" ? (aporte > 0 ? "alíquota por aporte; valor inicial em " + pctF.format(r.aliquotaInicial * 100) + "%" : "alíquota de " + pctF.format(r.aliquotaInicial * 100) + "%") : (r.aliquotaInicial ? "5% sobre o rendimento" : "isento");
    var h = "";
    h += '<h3>' + r.nome + ' <span class="mono" style="color:var(--pedra)">' + linhaPct(r) + " · " + pctF.format(r.taxaAnual * 100) + "% ao ano bruto</span></h3>";
    h += '<div class="res-grid">';
    h += cartao("Total aplicado", brl.format(r.principal));
    h += cartao("Rendimento bruto", brl.format(r.bruto));
    if (r.custodia > 0) h += cartao("Custódia B3", "− " + brl.format(r.custodia));
    h += cartao("Imposto de Renda (" + irTxt + ")", r.ir > 0 ? "− " + brl.format(r.ir) : brl.format(0));
    h += cartao("Rendimento líquido", brl.format(r.liquido), "ox");
    h += cartao("Rende por mês (média)", brl.format(r.porMes), "ox");
    h += '<div class="res destaque"><span class="mono">Valor final líquido</span><div class="v">' + brl.format(r.final) + "</div></div>";
    if (r.tipo !== "poupanca") h += cartao("Contra a poupança", (difP >= 0 ? "+ " : "− ") + brl.format(Math.abs(difP)));
    h += "</div>";
    avisos.forEach(function (a) { h += '<p class="aviso">' + a + "</p>"; });
    h += '<div class="grafico"><span class="mono" style="color:var(--pedra)">Evolução do valor líquido (se resgatasse em cada mês)</span>' + grafico(r, poup) + "</div>";

    h += "<h3 style=\"margin-top:22px\">Comparação lado a lado</h3>";
    h += '<p style="font-size:.88rem;color:var(--pedra)">Mesmo valor, aporte e prazo. Nas outras opções, os percentuais vêm das taxas (editáveis).</p>';
    h += '<div class="rolagem"><table><thead><tr><th>Opção</th><th>Taxa</th><th class="n">Bruto</th><th class="n">IR e custos</th><th class="n">Líquido</th><th class="n">Valor final</th><th class="n">Por mês</th><th class="n">Contra a poupança</th></tr></thead><tbody>';
    comp.slice().sort(function (a, b) { return b.final - a.final; }).forEach(function (x) {
      var d = x.liquido - poup.liquido;
      h += '<tr class="' + (x.tipo === r.tipo ? "sel" : "") + '"><td>' + x.nome + "</td><td>" + linhaPct(x) + '</td><td class="n">' + brl.format(x.bruto) + '</td><td class="n">' + brl.format(x.ir + x.custodia) + '</td><td class="n">' + brl.format(x.liquido) + '</td><td class="n">' + brl.format(x.final) + '</td><td class="n">' + brl.format(x.porMes) + '</td><td class="n">' + (x.tipo === "poupanca" ? "referência" : (d >= 0 ? "+ " : "− ") + brl.format(Math.abs(d))) + "</td></tr>";
    });
    h += "</tbody></table></div>";
    h += '<p class="alerta-sim" style="margin-top:14px">Estimativa com taxas de 13/12/2026 mantidas constantes. Taxas mudam e rentabilidade passada não garante a futura. Não é recomendação de investimento.</p>';
    $("resultado").innerHTML = h;
  }
  function cartao(t, v, cls) { return '<div class="res"><span class="mono">' + t + '</span><div class="v ' + (cls || "") + '">' + v + "</div></div>"; }

  function grafico(r, poup) {
    var W = 640, H = 300, pl = 74, pr = 12, pt = 14, pb = 34;
    var s1 = r.serie, s2 = poup.serie, n = s1.length - 1;
    var max = 0, min = Infinity;
    [s1, s2].forEach(function (s) { s.forEach(function (p) { max = Math.max(max, p.liquido, p.aplicado); min = Math.min(min, p.aplicado, p.liquido); }); });
    if (max === min) max = min + 1;
    var pad = (max - min) * 0.06; max += pad; min = Math.max(0, min - pad);
    function x(i) { return pl + (W - pl - pr) * (n ? i / n : 0); }
    function y(v) { return pt + (H - pt - pb) * (1 - (v - min) / (max - min)); }
    function path(s, key) { return s.map(function (p, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p[key]).toFixed(1); }).join(" "); }
    var g = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Gráfico da evolução do valor">';
    var curto = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
    for (var k = 0; k <= 4; k++) {
      var v = min + (max - min) * k / 4, yy = y(v);
      g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yy + '" y2="' + yy + '" stroke="#e2d8c6" stroke-width="1"/>';
      g += '<text x="' + (pl - 6) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="#8C857A" font-family="IBM Plex Mono, monospace">R$ ' + curto.format(v) + "</text>";
    }
    var passo = Math.max(1, Math.ceil(n / 6));
    for (var i = 0; i <= n; i += passo) g += '<text x="' + x(i) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11" fill="#8C857A" font-family="IBM Plex Mono, monospace">' + i + "m</text>";
    g += '<path d="' + path(s1, "aplicado") + '" fill="none" stroke="#A88655" stroke-width="2" stroke-dasharray="5 5"/>';
    g += '<path d="' + path(s2, "liquido") + '" fill="none" stroke="#8C857A" stroke-width="2.5"/>';
    g += '<path d="' + path(s1, "liquido") + '" fill="none" stroke="#9E3B24" stroke-width="3"/>';
    g += "</svg>";
    g += '<div class="legenda"><span><i style="background:#9E3B24"></i>' + r.nome + '</span><span><i style="background:#8C857A"></i>Poupança</span><span><i style="background:#A88655"></i>Total aplicado</span></div>';
    return g;
  }

  $("form-sim").addEventListener("submit", calcular);
  ["valor", "aporte", "meses", "pct", "lci2027"].forEach(function (id) { $(id).addEventListener("change", function () { calcular(); }); });
  document.querySelectorAll(".grade-taxas input").forEach(function (i) { i.addEventListener("change", function () { if (i.id === "t-lci" && sel.value === "lci_lca") $("pct").value = i.value; calcular(); }); });
  $("restaurar").addEventListener("click", function () { for (var k in PADRAO) $(k).value = PADRAO[k]; ajustaPct(); calcular(); });
  ajustaPct();
  calcular();
})();
