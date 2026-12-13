/* Motor de calculo do simulador. Funciona no navegador e no node (para testes). */
(function (root) {
  var CUSTODIA_AA = 0.002;          // B3: 0,20% ao ano
  var ISENCAO_SELIC = 10000;        // Tesouro Selic: isento de custodia ate R$ 10 mil por CPF

  function mensal(anual) { return Math.pow(1 + anual, 1 / 12) - 1; }
  function diasDe(meses) { return Math.floor(meses * 365 / 12 + 0.5); }
  function aliquotaIR(dias) {
    if (dias <= 180) return 0.225;
    if (dias <= 360) return 0.20;
    if (dias <= 720) return 0.175;
    return 0.15;
  }
  function poupancaMensal(t) {
    var tr = t.trMensal / 100;
    if (t.selic > 8.5) return (1.005) * (1 + tr) - 1;
    return (1 + mensal(0.7 * t.selic / 100)) * (1 + tr) - 1;
  }

  var TIPOS = {
    caixinha:      { nome: "Caixinha ou cofrinho (banco digital)", base: "CDI",   pctPadrao: 100, ir: "regressivo" },
    cdb_ld:        { nome: "CDB com liquidez diária",               base: "CDI",   pctPadrao: 100, ir: "regressivo" },
    cdb_prazo:     { nome: "CDB de prazo",                          base: "CDI",   pctPadrao: 100, ir: "regressivo" },
    lci_lca:       { nome: "LCI ou LCA",                            base: "CDI",   pctPadrao: 85,  ir: "isento" },
    tesouro_selic: { nome: "Tesouro Selic",                         base: "Selic", pctPadrao: 100, ir: "regressivo", custodia: "selic" },
    tesouro_ipca:  { nome: "Tesouro IPCA+",                         base: "IPCA",  pctPadrao: null, ir: "regressivo", custodia: "total" },
    poupanca:      { nome: "Poupança",                              base: "Poup",  pctPadrao: null, ir: "isento" }
  };

  function taxaMensal(tipo, pct, t) {
    var cfg = TIPOS[tipo];
    if (cfg.base === "CDI") return mensal((t.cdi / 100) * (pct / 100));
    if (cfg.base === "Selic") return mensal((1 + (t.selic / 100) * (pct / 100)) * (1 + t.premioSelic / 100) - 1);
    if (cfg.base === "IPCA") return mensal((1 + t.ipca / 100) * (1 + t.ipcaReal / 100) - 1);
    return poupancaMensal(t);
  }

  /* lotes: cada aplicacao (inicial e aportes) tem seu proprio prazo para o IR.
     Aporte mensal entra no fim de cada mes (meses 1..n). */
  function liquidar(lotes, mesAtual, cfg, t) {
    var r = { principal: 0, valor: 0, bruto: 0, custodia: 0, ir: 0 };
    for (var i = 0; i < lotes.length; i++) {
      var L = lotes[i];
      var ganho = L.valor - L.principal;
      var ir = 0;
      if (cfg.ir === "regressivo") ir = aliquotaIR(diasDe(mesAtual - L.mes)) * Math.max(0, ganho - L.custodia);
      else if (cfg.ir5) ir = 0.05 * Math.max(0, ganho);
      r.principal += L.principal; r.valor += L.valor; r.bruto += ganho; r.custodia += L.custodia; r.ir += ir;
    }
    r.liquido = r.bruto - r.custodia - r.ir;
    r.final = r.principal + r.liquido;
    return r;
  }

  function simular(p) {
    // p: {tipo, valor, aporte, meses, pct, taxas, lci2027}
    var cfg = Object.assign({}, TIPOS[p.tipo]);
    if (p.tipo === "lci_lca" && p.lci2027) cfg.ir5 = true;
    var pct = (p.pct == null || isNaN(p.pct)) ? cfg.pctPadrao : p.pct;
    var rm = taxaMensal(p.tipo, pct, p.taxas);
    var custM = CUSTODIA_AA / 12;
    var lotes = [];
    if (p.valor > 0) lotes.push({ mes: 0, principal: p.valor, valor: p.valor, custodia: 0 });
    var serie = [{ mes: 0, aplicado: p.valor, liquido: p.valor, bruto: p.valor }];
    for (var m = 1; m <= p.meses; m++) {
      var total = 0, i;
      for (i = 0; i < lotes.length; i++) { lotes[i].valor *= (1 + rm); total += lotes[i].valor; }
      if (cfg.custodia && total > 0) {
        var base = cfg.custodia === "selic" ? Math.max(0, total - ISENCAO_SELIC) : total;
        var taxa = base * custM;
        for (i = 0; i < lotes.length; i++) lotes[i].custodia += taxa * lotes[i].valor / total;
      }
      if (p.aporte > 0) lotes.push({ mes: m, principal: p.aporte, valor: p.aporte, custodia: 0 });
      var r = liquidar(lotes, m, cfg, p.taxas);
      serie.push({ mes: m, aplicado: r.principal, liquido: r.final, bruto: r.valor });
    }
    var fim = liquidar(lotes, p.meses, cfg, p.taxas);
    fim.porMes = p.meses > 0 ? fim.liquido / p.meses : 0;
    fim.taxaMensal = rm;
    fim.taxaAnual = Math.pow(1 + rm, 12) - 1;
    fim.pct = pct;
    fim.serie = serie;
    fim.tipo = p.tipo;
    fim.nome = cfg.nome;
    fim.aliquotaInicial = cfg.ir === "regressivo" ? aliquotaIR(diasDe(p.meses)) : (cfg.ir5 ? 0.05 : 0);
    return fim;
  }

  var api = { simular: simular, TIPOS: TIPOS, aliquotaIR: aliquotaIR, diasDe: diasDe, mensal: mensal, poupancaMensal: poupancaMensal };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Calc = api;
})(this);
