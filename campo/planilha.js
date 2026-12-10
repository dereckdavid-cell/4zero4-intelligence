/* SEA Campo — leitura de planilhas .xlsx no navegador (sem bibliotecas) e
   conversão do cronograma TotalPass para o formato de importação do banco. */
(function () {
  const td = new TextDecoder();

  async function inflar(bytes) {
    const ds = new DecompressionStream("deflate-raw");
    const buf = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
    return new Uint8Array(buf);
  }

  // Lê o zip (.xlsx) e devolve { caminho: Uint8Array } só dos arquivos pedidos
  async function unzip(ab, querer) {
    const dv = new DataView(ab), u8 = new Uint8Array(ab);
    let eocd = -1;
    for (let i = ab.byteLength - 22; i >= Math.max(0, ab.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("Arquivo não parece ser uma planilha .xlsx.");
    const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
    const out = {};
    for (let k = 0; k < n; k++) {
      const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true);
      const ln = dv.getUint16(p + 28, true), le = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true);
      const nome = td.decode(u8.subarray(p + 46, p + 46 + ln));
      p += 46 + ln + le + lc;
      if (!querer(nome)) continue;
      const ini = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      const dados = u8.subarray(ini, ini + tam);
      out[nome] = metodo === 8 ? await inflar(dados) : dados;
    }
    return out;
  }

  const xml = (b) => new DOMParser().parseFromString(td.decode(b), "application/xml");
  const els = (doc, tag) => Array.from(doc.getElementsByTagNameNS("*", tag));
  const colNum = (ref) => { let c = 0; for (const ch of ref.replace(/\d+/g, "")) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; };
  const DATAS_FIXAS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

  // Devolve { "Nome da aba": [[célula, ...], ...] } com datas como Date
  async function ler(arquivo) {
    const ab = await arquivo.arrayBuffer();
    const z = await unzip(ab, (nm) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(nm));
    const wb = xml(z["xl/workbook.xml"]), rels = xml(z["xl/_rels/workbook.xml.rels"]);
    const alvo = {}; els(rels, "Relationship").forEach((r) => (alvo[r.getAttribute("Id")] = r.getAttribute("Target")));
    const ss = z["xl/sharedStrings.xml"] ? els(xml(z["xl/sharedStrings.xml"]), "si").map((si) => els(si, "t").map((t) => t.textContent).join("")) : [];
    const ehData = [];
    if (z["xl/styles.xml"]) {
      const st = xml(z["xl/styles.xml"]), custom = {};
      els(st, "numFmt").forEach((f) => (custom[f.getAttribute("numFmtId")] = f.getAttribute("formatCode") || ""));
      const xfs = els(st, "cellXfs")[0];
      if (xfs) Array.from(xfs.children).forEach((x, i) => {
        const id = Number(x.getAttribute("numFmtId") || 0);
        const fc = (custom[id] || "").replace(/"[^"]*"|\[[^\]]*\]/g, "");
        ehData[i] = DATAS_FIXAS.has(id) || (id >= 164 && /[dy]/i.test(fc) && !/^[#0.,% ]+$/.test(fc));
      });
    }
    const abas = {};
    for (const s of els(wb, "sheet")) {
      const rid = s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || s.getAttribute("r:id");
      let caminho = (alvo[rid] || "").replace(/^\/?xl\//, "");
      caminho = "xl/" + caminho.replace(/^\//, "");
      if (!z[caminho]) continue;
      const linhas = [];
      for (const row of els(xml(z[caminho]), "row")) {
        const r = Number(row.getAttribute("r")) - 1, linha = [];
        for (const c of Array.from(row.children)) {
          if (c.localName !== "c") continue;
          const t = c.getAttribute("t"), sIdx = Number(c.getAttribute("s") || 0);
          const vEl = Array.from(c.children).find((x) => x.localName === "v");
          let v = vEl ? vEl.textContent : null;
          if (t === "s") v = ss[Number(v)];
          else if (t === "inlineStr") v = els(c, "t").map((x) => x.textContent).join("");
          else if (t === "b") v = v === "1";
          else if (t === "str" || t === "e") v = v;
          else if (v !== null && v !== "") { v = Number(v); if (ehData[sIdx] && v > 20000 && v < 80000) v = new Date(Date.UTC(1899, 11, 30) + Math.round(v * 864e5)); }
          if (v !== null && v !== "") linha[colNum(c.getAttribute("r"))] = v;
        }
        linhas[r] = linha;
      }
      abas[s.getAttribute("name")] = Array.from(linhas, (l) => l || []);
    }
    return abas;
  }

  /* ---------- Cronograma TotalPass ---------- */
  const chave = (t) => String(t ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const s = (v) => { if (v == null) return null; const t = String(v).replace(/ /g, " ").replace(/\s+/g, " ").trim(); return ["", "-", "0", "None"].includes(t) ? null : t; };
  const n = (v) => { if (typeof v === "number") return Math.round(v * 1e4) / 1e4; const x = parseFloat(String(v ?? "").replace(",", ".")); return isNaN(x) ? null : Math.round(x * 1e4) / 1e4; };
  const d = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : null);
  const link = (v) => { const t = s(v); return t && /^https?:/.test(t) ? t : null; };
  const ST = { REALIZADA: "Realizada", AGENDADA: "Agendada", CANCELADA: "Cancelada", NOVADATA: "Nova data" };
  const status = (v) => { const t = chave(v); if (t.startsWith("CANCELADA") && t.endsWith("CC")) return "Cancelada CC"; return ST[t] || "Agendada"; };
  const tipo = (v) => {
    const t = chave(v); if (!t) return null;
    if (String(v).includes("/")) return "Implantação / Ramp up / Reimplantação";
    for (const [p, nm] of [["REIMPL", "Reimplantação"], ["IMPL", "Implantação"], ["RAMP", "Ramp up"], ["ENGAJ", "Engajamento"]]) if (t.startsWith(p)) return nm;
    const x = String(v).trim().toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1);
  };
  const nomeProprio = (t) => (t === t.toUpperCase() ? t.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : t);
  const PACOTES = [["Escaláveis", "ESCALAVEIS"], ["SPC / SPI / RJ", "SPCSPIRJ"], ["Expansão", "EXPANSAO"], ["Eventos", "EVENTOS"]];
  const ITENS = [["Coqueteleira", "Brinde TP+"], ["Garrafa", "Brinde TP+"], ["Garrafa dobrável", "Brinde TP+"], ["Viseira", "Brinde TP+"], ["Toalha", "Brinde TP+"],
    ["Porta celular", "Brinde TP Free"], ["Caneta", "Brinde TP Free"], ["Roller clip", "Brinde TP Free"], ["Bolinha antiestresse", "Brinde TP Free"],
    ["Camiseta", "Material"], ["Mochila pirulito", "Material"], ["Sacola", "Material"], ["Banner", "Material"], ["Wind banner", "Material"],
    ["Folheto TP Free", "Material"], ["Folheto de cadastro", "Material"], ["Folheto exclusivo", "Material"], ["Toalha de mesa", "Material"]];
  const OUTRO = { PORTACELULAR: "Porta celular", CANETA: "Caneta", ROLLERCLIP: "Roller clip", VISEIRA: "Viseira", GARRAFA: "Garrafa" };

  function aba(abas, nome) { const k = Object.keys(abas).find((x) => chave(x) === chave(nome)); return k ? abas[k] : null; }

  function totalpass(abas) {
    const P = { pacotes: [], itens: ITENS.map(([a, b], i) => [a, b, i]), visitas: [], mov: [], log: [], orc: [] };
    const avisos = [];
    // contrato (aba PAINEL GERAL)
    const pg = aba(abas, "PAINEL GERAL") || [];
    const contr = {};
    pg.forEach((r, i) => r.forEach((c, j) => {
      const t = chave(c); if (!t.startsWith("CONTRATADO")) return;
      const val = n((pg[i + 1] || [])[j]);
      if (t.includes("ESCAL")) contr["Escaláveis"] = val; else if (t.includes("SPC")) contr["SPC / SPI / RJ"] = val; else if (t.includes("EXPAN")) contr["Expansão"] = val;
    }));
    PACOTES.forEach(([nm], i) => P.pacotes.push({ nome: nm, contratado: contr[nm] || 0, ordem: i }));
    if (!Object.keys(contr).length) avisos.push("Não achei os contratados na aba PAINEL GERAL; os pacotes ficaram com 0.");

    // cronograma
    const cr = aba(abas, "CRONOGRAMA");
    if (!cr) throw new Error('Não achei a aba "CRONOGRAMA" nesta planilha.');
    const hi = cr.findIndex((r) => chave(r[0]) === "ACAO" && r.some((c) => chave(c) === "EMPRESA"));
    if (hi < 0) throw new Error("Não achei o cabeçalho do CRONOGRAMA (linha com AÇÃO e EMPRESA).");
    const H = cr[hi].map(chave), col = (k) => H.indexOf(k);
    const need = ["EMPRESA", "DATADAVISITA", "STATUS"]; for (const k of need) if (col(k) < 0) throw new Error(`Coluna ${k} não encontrada no CRONOGRAMA.`);
    const C = { acao: col("ACAO"), emp: col("EMPRESA"), reg: col("REGIONAL"), cid: col("CIDADE"), dt: col("DATADAVISITA"), st: col("STATUS"), hr: col("HORARIO"),
      end: col("ENDERECO"), forn: col("FORNECEDOR"), orc: col("ORCAMENTO2"), prof: col("PROFISSIONAL"), resp: col("RESPONSAVEL"), tel: col("CONTATOTEL"),
      mail: col("EMAIL"), func: H.findIndex((h) => h.includes("FUNCI")), desc: col("DESCRICAO"), tema: col("TEMA"), obs: col("OBSERVACOES"),
      fck: col("FOTOSCHECKIN"), f1: col("FOTO"), f2: col("FOTO2"), f3: col("FOTO3"), vid: col("VIDEOS"), ori: col("ORIENTACAOVIDEO"), rel: col("RELATORIO") };
    const EQ = []; ["APRESENTADOR", "LIDERA", "PROMOTORA", "LIDERA2", "PROMOTORA2"].forEach((k) => { const i = col(k); if (i >= 0) EQ.push([k.startsWith("APRES") ? "Apresentador" : k.startsWith("LIDER") ? "Líder" : "Promotor", i]); });
    const linhas = cr.slice(hi + 1).filter((r) => s(r[C.emp]));
    linhas.sort((a, b) => (d(a[C.dt]) || "2099").localeCompare(d(b[C.dt]) || "2099"));
    const vistos = {};
    const porEmpresaData = [];
    for (const r of linhas) {
      const emp = s(r[C.emp]), dt = d(r[C.dt]), hr = C.hr >= 0 ? s(r[C.hr]) : null;
      let k = [chave(emp), dt || "", chave(hr)].join("|"); vistos[k] = (vistos[k] || 0) + 1; k += "|" + vistos[k];
      const lk = {};
      [["foto_checkin", C.fck], ["foto_1", C.f1], ["foto_2", C.f2], ["foto_3", C.f3], ["video", C.vid], ["relatorio", C.rel]].forEach(([nm, i]) => { if (i >= 0 && link(r[i])) lk[nm] = link(r[i]); });
      if (lk.video && C.ori >= 0 && s(r[C.ori])) lk.orientacao_video = s(r[C.ori]);
      const pc = {}; PACOTES.forEach(([nm, h]) => { const i = col(h); const q = i >= 0 ? n(r[i]) : null; if (q && q > 0) pc[nm] = Math.round(q); });
      const eq = [];
      EQ.forEach(([fn, i]) => { const nome = s(r[i]); if (!nome || ["NAOTEVE", "NAO", "X"].includes(chave(nome))) return; eq.push([fn, nomeProprio(nome), n(r[i + 1]), d(r[i + 2])]); });
      const fu = C.func >= 0 ? n(r[C.func]) : null;
      const v = { k, e: emp, a: s(r[C.end]), rg: s(r[C.reg]), ci: s(r[C.cid]), dt, hr, st: status(r[C.st]),
        ac: chave(r[C.acao]) === "EVENTOS" ? "Eventos" : "Plantão de dúvidas", tp: tipo(r[C.desc]), tm: s(r[C.tema]), rs: s(r[C.resp]), ct: s(r[C.tel]),
        em: s(r[C.mail]), fu: fu ? Math.round(fu) : null, ob: s(r[C.obs]), fo: s(r[C.forn]), pr: s(r[C.prof]), or: s(r[C.orc]), lk, pc, eq };
      for (const x of Object.keys(v)) if (v[x] == null) delete v[x];
      P.visitas.push(v);
      porEmpresaData.push([k, chave(emp), dt]);
    }
    const acha = (emp, dt) => { const ce = chave(emp); if (!ce || !dt) return null; const x = porEmpresaData.find(([, ck, dv]) => dv === dt && ck && (ck.startsWith(ce.slice(0, 12)) || ce.startsWith(ck.slice(0, 12)))); return x ? x[0] : null; };
    const mov = (item, t, q, dt, local, vk, obs) => { if (q) P.mov.push([item, t, Math.round(q), dt || "2026-01-01", local, vk || null, obs || null]); };

    // brindes: entrada e saída
    const be = aba(abas, "BRINDES - ENTRADA") || [];
    for (const r of be) {
      if (!(r[0] instanceof Date)) continue;
      [["Coqueteleira", 1], ["Garrafa", 2], ["Garrafa dobrável", 3], ["Viseira", 4], ["Toalha", 5], ["Porta celular", 9], ["Caneta", 10], ["Roller clip", 11]].forEach(([nm, c]) => mov(nm, "Entrada", n(r[c]), d(r[0]), "SEA SP"));
      [[6, 7], [12, 13]].forEach(([c, cn]) => { const o = OUTRO[chave(r[cn])]; if (o) mov(o, "Entrada", n(r[c]), d(r[0]), "SEA SP"); });
    }
    const bs = aba(abas, "BRINDES - SAÍDA") || [];
    for (const r of bs.slice(2)) {
      if (!s(r[1]) || chave(r[1]) === "EMPRESA") continue;
      const vk = acha(r[1], d(r[2]));
      [["Coqueteleira", 4], ["Garrafa", 5], ["Viseira", 6], ["Toalha", 7], ["Porta celular", 11], ["Caneta", 12], ["Roller clip", 13]].forEach(([nm, c]) => { const q = n(r[c]); if (q) mov(nm, "Saída", -q, d(r[2]), "SEA SP", vk, s(r[1])); });
      [[8, 9], [14, 15]].forEach(([c, cn]) => { const o = OUTRO[chave(r[cn])], q = n(r[c]); if (o && q) mov(o, "Saída", -q, d(r[2]), "SEA SP", vk, s(r[1])); });
    }
    const mt = aba(abas, "MATERIAL TP") || [];
    for (const r of mt.slice(3)) {
      if (!s(r[0])) continue;
      const vk = acha(r[0], d(r[1]));
      [["Mochila pirulito", 2], ["Sacola", 3], ["Folheto TP Free", 4], ["Folheto de cadastro", 5], ["Folheto exclusivo", 6], ["Banner", 7], ["Toalha de mesa", 8]].forEach(([nm, c]) => { const q = n(r[c]); if (q) mov(nm, "Saída", -q, d(r[1]), "SEA SP", vk, s(r[0])); });
    }
    const cg = aba(abas, "COLIGADAS") || [];
    const COL = [["Camiseta", 2], ["Mochila pirulito", 3], ["Banner", 4], ["Wind banner", 5], ["Folheto TP Free", 6], ["Folheto de cadastro", 7], ["Toalha de mesa", 8],
      ["Garrafa", 9], ["Garrafa dobrável", 10], ["Coqueteleira", 11], ["Caneta", 12], ["Porta celular", 13], ["Roller clip", 14], ["Bolinha antiestresse", 15]];
    const ich = cg.findIndex((r) => chave(r[0]).startsWith("COLIGADA"));
    for (const r of ich >= 0 ? cg.slice(ich + 1) : []) {
      const loc = s(r[0]); if (!loc || chave(loc) === "TOTAIS") continue;
      COL.forEach(([nm, c]) => mov(nm, "Ajuste", n(r[c]), "2026-01-01", `${nomeProprio(loc)} (${s(r[1]) || "-"})`, null, "Posição na aba COLIGADAS (materiais 2026)"));
    }
    // logística e km
    const lg = aba(abas, "LOGISTICA TP") || [];
    const ilg = lg.findIndex((r) => chave(r[0]) === "DATADEENVIO");
    for (const r of ilg >= 0 ? lg.slice(ilg + 1) : []) {
      if (!(s(r[4]) || n(r[5]))) continue;
      P.log.push(["Envio", d(r[0]), d(r[2]), s(r[3]), s(r[1]), s(r[4]), s(r[11]), null, n(r[5]) || 0, n(r[6]) || 0, s(r[9]), d(r[10]) || s(r[10]), s(r[12])]);
    }
    for (const nomeAba of Object.keys(abas).filter((x) => chave(x).startsWith("KM"))) {
      const km = abas[nomeAba], ik = km.findIndex((r) => chave(r[0]) === "DATADEPAGAMENTO");
      for (const r of ik >= 0 ? km.slice(ik + 1) : []) {
        if (!n(r[5])) continue;
        P.log.push(["Quilometragem", null, d(r[1]), s(r[2]), s(r[3]), s(r[4]), null, n(r[5]), n(r[6]) || 0, n(r[7]) || 0, null, d(r[0]), `Reembolso de km (${nomeAba.trim()})`]);
      }
    }
    // orçamentos aprovados
    const oa = aba(abas, "ORÇ. APROVADOS") || [];
    for (const r of oa) if (s(r[0]) && /^SEA/i.test(String(r[0]))) P.orc.push([s(r[0]), s(r[1]), n(r[2]) || 0, n(r[3]) || 0, n(r[4]) || 0]);
    return { dados: P, avisos };
  }

  window.Planilha = { ler, totalpass };
})();
