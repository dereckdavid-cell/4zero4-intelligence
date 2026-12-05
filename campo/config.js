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
