// Cadastro público do promotor (sem login), aberto pelo link do convite (?c=TOKEN).
// Dados: nome completo, CPF, data de nascimento (18+), WhatsApp, e-mail e documento com foto
// (RG ou CNH: frente obrigatória, verso opcional). CNPJ/MEI é opcional (pedido depois para a nota fiscal).
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const adm = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const num = (s: unknown) => String(s ?? "").replace(/\D/g, "");
const txt = (s: unknown, n = 500) => String(s ?? "").trim().slice(0, n);
const emailOk = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const cnpjOk = (d: string) => {
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = (b: string, p: number[]) => { const s = p.reduce((a, x, i) => a + Number(b[i]) * x, 0) % 11; return s < 2 ? 0 : 11 - s; };
  const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return dv(d, p1) === Number(d[12]) && dv(d, [6, ...p1]) === Number(d[13]);
};
const cpfOk = (c: string) => {
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const dv = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
};
const MIMES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };
const DOCS: Record<string, string> = { doc_frente: "Documento com foto (frente)", doc_verso: "Documento com foto (verso)" };
function b64bytes(b64: string) {
  const bin = atob(b64.replace(/^data:[^,]+,/, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const ACEITES = ["briefing", "imagem", "lgpd", "conduta"];

async function convite(db: ReturnType<typeof adm>, token: string) {
  if (!/^[a-f0-9]{32}$/.test(token)) return { erro: "Link de convite inválido." };
  const { data } = await db.from("campo_convites")
    .select("*, campo_jobs(nome, marca, mecanica, inicio, fim), campo_pracas(nome)")
    .eq("token", token).maybeSingle();
  if (!data) return { erro: "Link de convite inválido." };
  if (data.status === "Cancelado") return { erro: "Este convite foi cancelado. Fale com quem enviou o link." };
  if (data.status === "Enviado") return { enviado: true, conv: data };
  if (new Date(data.expira_em) < new Date()) return { erro: "Este convite venceu. Peça um novo link para a equipe da SEA." };
  return { conv: data };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = adm();
    const b = await req.json();
    const token = txt(b.token, 64);
    const c = await convite(db, token);
    if (c.erro) return json({ erro: c.erro }, 404);
    const conv: any = c.conv;

    if (b.acao === "abrir") {
      if (c.enviado) return json({ enviado: true, nome: conv.nome });
      if (!conv.aberto_em) await db.from("campo_convites").update({ aberto_em: new Date().toISOString(), status: "Preenchendo" }).eq("id", conv.id);
      const { data: pracas } = await db.from("campo_pracas").select("id,nome").order("nome");
      return json({
        nome: conv.nome, whatsapp: conv.whatsapp, email: conv.email, praca_id: conv.praca_id,
        praca: conv.campo_pracas?.nome || null, job: conv.campo_jobs || null,
        rascunho: conv.rascunho || {}, etapa: conv.etapa || 0, pracas: pracas || [],
      });
    }

    if (c.enviado) return json({ erro: "Este cadastro já foi enviado. Obrigado!" }, 409);

    if (b.acao === "salvar") {
      const r = { ...(b.rascunho || {}) };
      delete r.cpf;                            // CPF não fica guardado em rascunho
      if (JSON.stringify(r).length > 20000) return json({ ok: false });
      await db.from("campo_convites").update({ rascunho: r, etapa: Number(b.etapa) || 0, status: "Preenchendo" }).eq("id", conv.id);
      return json({ ok: true });
    }

    if (b.acao === "enviar") {
      const d = b.dados || {};
      const nome = txt(d.nome, 200);
      const zap = num(d.whatsapp);
      const email = txt(d.email, 200).toLowerCase();
      if (nome.split(/\s+/).length < 2) return json({ erro: "Preencha o nome completo (nome e sobrenome)." }, 400);
      const cpf = num(d.cpf);
      if (!cpfOk(cpf)) return json({ erro: "CPF inválido. Confira os 11 números." }, 400);
      const nasc = /^\d{4}-\d{2}-\d{2}$/.test(String(d.nascimento || "")) ? String(d.nascimento) : null;
      if (!nasc) return json({ erro: "Informe a data de nascimento." }, 400);
      const idade = (Date.now() - new Date(nasc + "T12:00:00").getTime()) / (365.25 * 864e5);
      if (idade < 18) return json({ erro: "O cadastro de promotor é só para maiores de 18 anos (ação com bebida alcoólica). Confira a data de nascimento." }, 400);
      if (idade > 100) return json({ erro: "Confira a data de nascimento." }, 400);
      if (zap.length < 10 || zap.length > 13) return json({ erro: "Informe um WhatsApp com DDD." }, 400);
      if (!emailOk(email)) return json({ erro: "Informe um e-mail válido." }, 400);
      const cnpj = num(d.cnpj);
      if (cnpj && !cnpjOk(cnpj)) return json({ erro: "CNPJ inválido. Confira os 14 números ou deixe em branco." }, 400);
      const ac = d.aceites || {};
      if (!ACEITES.every((k) => ac[k] === true)) return json({ erro: "É preciso aceitar o briefing e os termos para enviar." }, 400);
      const arqs: any[] = Array.isArray(b.arquivos) ? b.arquivos.slice(0, 2) : [];
      if (!arqs.some((a) => a?.campo === "doc_frente")) return json({ erro: "Envie a foto do documento (RG ou CNH), pelo menos a frente." }, 400);
      for (const a of arqs) {
        if (!DOCS[a.campo]) return json({ erro: "Documento desconhecido." }, 400);
        if (!MIMES[a.mime]) return json({ erro: `${DOCS[a.campo]}: envie foto (JPG, PNG) ou PDF.` }, 400);
        if (String(a.b64 || "").length > 9_000_000) return json({ erro: `${DOCS[a.campo]}: arquivo maior que 6 MB.` }, 400);
      }

      const linha = {
        nome, cpf_num: cpf, nascimento: nasc, whatsapp: txt(d.whatsapp, 30), contato_num: zap, email,
        cnpj_num: cnpj || null, cidade: txt(d.cidade, 200), praca_id: Number(d.praca_id) || conv.praca_id || null,
        camiseta: txt(d.camiseta, 5),
        disponibilidade: d.disponibilidade && typeof d.disponibilidade === "object" ? d.disponibilidade : {},
        aceites: Object.fromEntries(ACEITES.map((k) => [k, new Date().toISOString()])),
      };
      // mesmo CPF, WhatsApp ou e-mail = mesma pessoa: atualiza em vez de duplicar
      let { data: atual } = await db.from("campo_promotores").select("id,status").eq("cpf_num", cpf).maybeSingle();
      if (!atual) ({ data: atual } = await db.from("campo_promotores").select("id,status").eq("contato_num", zap).maybeSingle());
      if (!atual) ({ data: atual } = await db.from("campo_promotores").select("id,status").eq("email", email).limit(1).maybeSingle());
      let id: string;
      if (atual) {
        id = atual.id;
        const st = atual.status === "Aprovado" ? "Aprovado" : "Em análise";
        const { error } = await db.from("campo_promotores").update({ ...linha, status: st }).eq("id", id);
        if (error?.code === "23505") return json({ erro: "Este CPF ou contato já está em outro cadastro. Fale com a equipe da SEA para conferir." }, 409);
        if (error) throw error;
      } else {
        const { data: novo, error } = await db.from("campo_promotores").insert({ ...linha, status: "Em análise" }).select("id").single();
        if (error?.code === "23505") return json({ erro: "Este CPF ou contato já está em outro cadastro. Fale com a equipe da SEA para conferir." }, 409);
        if (error) throw error;
        id = novo.id;
      }
      for (const a of arqs) {
        const path = `promotores/${id}/${a.campo}-${Date.now()}.${MIMES[a.mime]}`;
        const { error } = await db.storage.from("campo").upload(path, b64bytes(String(a.b64)), { contentType: a.mime });
        if (error) throw error;
        await db.from("campo_documentos").insert({ promotor_id: id, tipo: DOCS[a.campo], arquivo: path });
      }
      if (conv.job_id) await db.from("campo_promotor_jobs").upsert({ promotor_id: id, job_id: conv.job_id });
      await db.from("campo_convites").update({ status: "Enviado", enviado_em: new Date().toISOString(), promotor_id: id, rascunho: {} }).eq("id", conv.id);
      return json({ ok: true });
    }

    return json({ erro: "Ação desconhecida." }, 400);
  } catch (e) {
    console.error(e);
    return json({ erro: "Não foi possível concluir agora. Tente de novo em alguns minutos." }, 500);
  }
});
