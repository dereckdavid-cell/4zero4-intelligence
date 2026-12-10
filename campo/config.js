// Configuração do módulo Campo — mesmo projeto Supabase do sistema de fornecedores.
// A chave publicável é pública por natureza; a segurança fica nas regras (RLS) do banco.
window.CAMPO = {
  url: "https://okzdxocxhfzhjodyprfc.supabase.co",
  chave: "sb_publishable_yC1-TOQ6OJU284wmdlWhYw_dYqQumaZ",
};
window.CAMPO.fn = async (nome, corpo, token) => {
  const h = { "Content-Type": "application/json", apikey: window.CAMPO.chave };
  if (token) h.Authorization = "Bearer " + token;
  const r = await fetch(`${window.CAMPO.url}/functions/v1/${nome}`, { method: "POST", headers: h, body: JSON.stringify(corpo) });
  let j = {};
  try { j = await r.json(); } catch {}
  if (!r.ok && !j.erro) j.erro = "Falha de conexão. Tente de novo.";
  return j;
};
// Lê um arquivo do celular/computador como base64, reduzindo fotos grandes.
window.CAMPO.arquivo = (file, max = 1600) => new Promise((ok, erro) => {
  if (!file) return ok(null);
  if (!file.type.startsWith("image/") || /hei[cf]/i.test(file.type)) {
    const fr = new FileReader();
    fr.onload = () => ok({ mime: file.type || "application/octet-stream", b64: String(fr.result).split(",")[1], nome: file.name });
    fr.onerror = erro; fr.readAsDataURL(file); return;
  }
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    ok({ mime: "image/jpeg", b64: c.toDataURL("image/jpeg", 0.82).split(",")[1], nome: file.name });
    URL.revokeObjectURL(img.src);
  };
  img.onerror = () => erro(new Error("Não foi possível ler a imagem."));
  img.src = URL.createObjectURL(file);
});
window.CAMPO.esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
window.CAMPO.n = (v) => Number(v || 0).toLocaleString("pt-BR");
window.CAMPO.data = (d) => d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

/* Identidade visual por cliente/ação: cor principal, cor de destaque e fundo.
   Sem tema, vale o padrão SEA Campo (vermelho, dourado e creme). */
window.CAMPO.TEMA_PADRAO = { primaria: "#C8102E", destaque: "#C9A24A", fundo: "#F7F1E3" };
// padrão da agência (tela inicial e usuários): azul SEA, amarelo SEA, fundo claro
window.CAMPO.TEMA_SEA = { primaria: "#1240E0", destaque: "#F9C51B", fundo: "#F4F6FB" };
// identidades prontas; "lateral" é a cor do menu (se faltar, usa a principal)
window.CAMPO.PRESETS = {
  "Vermelho e bege (Amstel)": { primaria: "#C8102E", destaque: "#C9A24A", fundo: "#F7F1E3" },
  "Preto e verde (TotalPass)": { primaria: "#26D07C", destaque: "#26D07C", fundo: "#0B0B0B", lateral: "#000000" },
  "Verde Heineken": { primaria: "#00843D", destaque: "#C8102E", fundo: "#F2F6F2" },
  "Azul e amarelo (SEA)": { primaria: "#1240E0", destaque: "#F9C51B", fundo: "#F4F6FB" },
};
// ação sem identidade salva: reconhece a marca pelo nome do cliente
window.CAMPO.temaAuto = (j) => {
  const t = `${j?.cliente || ""} ${j?.marca || ""}`.toLowerCase(), P = window.CAMPO.PRESETS;
  if (/total\s*pass/.test(t)) return P["Preto e verde (TotalPass)"];
  if (/amstel/.test(t)) return P["Vermelho e bege (Amstel)"];
  if (/heineken/.test(t)) return P["Verde Heineken"];
  return null;
};
(() => {
  const hex = (h) => { const m = String(h || "").trim().match(/^#?([0-9a-f]{6})$/i); return m ? m[1] : null; };
  const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (c) => "#" + c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, t) => toHex(rgb(a).map((x, i) => x + (rgb(b)[i] - x) * t));
  const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const sobre = (h) => (lum(h) > 0.4 ? "#111111" : "#FFFFFF");
  const cr = (x, y) => (Math.max(lum(x), lum(y)) + 0.05) / (Math.min(lum(x), lum(y)) + 0.05);
  // ajusta a cor até ter contraste legível sobre o fundo (escurece no claro, clareia no escuro)
  const legivel = (c, f, alvo = 4.5) => { const rumo = lum(f) < 0.2 ? "FFFFFF" : "000000"; let k = 0; while (cr(c, f) < alvo && k < 20) { c = mix(c, rumo, 0.12).slice(1); k++; } return "#" + c; };
  window.CAMPO.contraste = (h) => { const x = hex(h); return x ? sobre(x) : "#111111"; };
  window.CAMPO.tema = (t) => {
    const P = window.CAMPO.TEMA_PADRAO;
    const p = hex(t?.primaria) || hex(P.primaria), d = hex(t?.destaque) || hex(P.destaque), f = hex(t?.fundo) || hex(P.fundo);
    const l = hex(t?.lateral) || p, esc = lum(f) < 0.2;
    const card = esc ? mix(f, "FFFFFF", 0.07).slice(1) : "FFFFFF";
    const s = document.documentElement.style;
    const v = {
      "--red": "#" + p, "--red2": mix(p, "000000", 0.22), "--on-red": sobre(p), "--on-red-mut": mix(sobre(p).slice(1), p, 0.25),
      "--lat": "#" + l, "--on-lat": l === p ? sobre(p) : (lum(l) < 0.2 ? "#FFFFFF" : sobre(l)),
      "--on-lat-mut": l === p ? mix(sobre(p).slice(1), p, 0.25) : mix(sobre(l).slice(1), l, 0.35),
      "--lat-on": l === p ? sobre(p) : "#" + p, "--lat-on-txt": l === p ? "#" + p : sobre(p),
      "--gold": "#" + d, "--gold2": mix(d, "FFFFFF", 0.25), "--on-gold": sobre(d),
      "--goldl": esc ? mix(d, f, 0.78) : mix(d, "FFFFFF", 0.82),
      "--red-txt": legivel(p, f),
      "--cream": "#" + f, "--card": "#" + card,
      "--line": esc ? mix(f, "FFFFFF", 0.18) : mix(d, "FFFFFF", 0.65),
      "--acc-on-dark": lum(d) > 0.25 ? "#" + d : mix(d, "FFFFFF", 0.55),
      "--ink": esc ? "#F2F2F2" : "#111111", "--on-ink": esc ? "#0B0B0B" : "#FFFFFF", "--mut": esc ? "#A9ACAC" : "#55555E",
      "--hd": esc ? mix(f, "FFFFFF", 0.13) : "#111111", "--on-hd": "#FFFFFF",
      "--ok": esc ? "#6FE3A6" : "#0B5D4B", "--okl": esc ? "#10301F" : "#E3F1EC",
      "--bad": esc ? "#FF8A80" : "#8A1C12", "--badl": esc ? "#3A1512" : "#FBE3E1",
      "--warn-txt": esc ? "#FFD98A" : "#5E4710", "--chip": esc ? "#2A2A2A" : "#ECECEC", "--on-chip": esc ? "#DDDDDD" : "#33333A",
      "--hover": esc ? mix(f, "FFFFFF", 0.1) : "#FFFBF0",
    };
    Object.entries(v).forEach(([k, x]) => s.setProperty(k, x));
    document.documentElement.classList.toggle("escuro", esc);
  };
})();
