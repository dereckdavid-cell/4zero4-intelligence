// Portal público de cadastro do fornecedor (sem login).
// Acesso: link com convite (?c=TOKEN) ou link aberto da equipe (sem token, entra como "Link aberto").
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
const cnpjOk = (d: string) => {
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = (b: string, p: number[]) => { const s = p.reduce((a, x, i) => a + Number(b[i]) * x, 0) % 11; return s < 2 ? 0 : 11 - s; };
  const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return dv(d, p1) === Number(d[12]) && dv(d, [6, ...p1]) === Number(d[13]);
};
const cnpjFmt = (d: string) => `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const hojeBR = () => new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const txt = (s: unknown, n = 2000) => String(s ?? "").trim().slice(0, n);
const MIMES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };
const RAMOS = ["producao", "logistica", "casting"];
const BANCO_CAMPOS = ["banco", "agencia", "conta", "tipoConta", "pix", "titular", "titularDoc"];

async function receita(cnpj: string) {
  try {
    const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { headers: { "User-Agent": "SEA-Materiais/1.0" } });
    if (r.status === 404) return { naoEncontrado: true };
    if (!r.ok) return null;
    const j = await r.json();
    const end = [j.descricao_tipo_de_logradouro, j.logradouro].filter(Boolean).join(" ") + (j.numero ? `, ${j.numero}` : "");
    return {
      razao: j.razao_social || "", fantasia: j.nome_fantasia || "", situacao: j.descricao_situacao_cadastral || "",
      endereco: [end, j.bairro, j.cep ? `CEP ${String(j.cep).replace(/^(\d{5})(\d{3})$/, "$1-$2")}` : ""].filter(Boolean).join(" · "),
      complemento: j.complemento || "", cidade: j.municipio ? String(j.municipio).toLowerCase().replace(/(^|\s)\S/g, (c: string) => c.toUpperCase()) : "",
      uf: j.uf || "", cnae: j.cnae_fiscal_descricao || "", abertura: j.data_inicio_atividade || "",
      regime: j.opcao_pelo_mei ? "MEI – Microempreendedor Individual" : j.opcao_pelo_simples ? "Simples Nacional" : "",
      porte: j.porte || "", natureza: j.natureza_juridica || "",
    };
  } catch { return null; }
}

async function convitePorToken(db: ReturnType<typeof adm>, token: string) {
  if (!/^[a-f0-9]{32}$/.test(token)) return { erro: "Link de convite inválido." };
  const { data } = await db.from("convites").select("*").eq("token", token).maybeSingle();
  if (!data) return { erro: "Link de convite inválido." };
  if (data.status === "Cancelado") return { erro: "Este convite foi cancelado. Fale com quem enviou o link." };
  if (data.status === "Enviado") return { enviado: true, conv: data };
  if (new Date(data.expira_em) < new Date()) return { erro: "Este convite venceu. Peça um novo link para a equipe da SEA." };
  return { conv: data };
}

function b64bytes(b64: string) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = adm();
    const b = await req.json();
    const token = txt(b.token, 64);

    if (b.acao === "abrir") {
      if (!token) return json({ aberto: true });
      const c = await convitePorToken(db, token);
      if (c.erro) return json({ erro: c.erro }, 404);
      if (c.enviado) return json({ enviado: true, empresa: c.conv.empresa });
      if (!c.conv.aberto_em) await db.from("convites").update({ aberto_em: new Date().toISOString(), status: "Preenchendo" }).eq("id", c.conv.id);
      return json({ empresa: c.conv.empresa, tipo: c.conv.tipo, rascunho: c.conv.rascunho || {}, etapa: c.conv.etapa || 0 });
    }

    if (b.acao === "cnpj") {
      const d = num(b.cnpj);
      if (!cnpjOk(d)) return json({ erro: "CNPJ inválido. Confira os 14 números." }, 400);
      const r = await receita(d);
      if (!r) return json({ indisponivel: true });
      if ((r as any).naoEncontrado) return json({ erro: "Não encontramos esse CNPJ na Receita. Confira os números." }, 404);
      return json({ receita: r });
    }

    if (b.acao === "salvar") {
      const c = await convitePorToken(db, token);
      if (c.erro || c.enviado) return json({ ok: false });
      const r = { ...(b.rascunho || {}) };
      for (const k of BANCO_CAMPOS) delete r[k];
      if (JSON.stringify(r).length > 80000) return json({ ok: false });
      await db.from("convites").update({ rascunho: r, etapa: Number(b.etapa) || 0, status: "Preenchendo" }).eq("id", c.conv.id);
      return json({ ok: true });
    }

    if (b.acao === "enviar") {
      let conv: any = null;
      if (token) {
        const c = await convitePorToken(db, token);
        if (c.erro) return json({ erro: c.erro }, 404);
        if (c.enviado) return json({ erro: "Este cadastro já foi enviado. Obrigado!" }, 409);
        conv = c.conv;
      }
      const d = b.dados || {};
      const cnpj = num(d.cnpj);
      if (!cnpjOk(cnpj)) return json({ erro: "CNPJ inválido." }, 400);
      if (!RAMOS.includes(d.ramo)) return json({ erro: "Escolha a área da empresa." }, 400);
      if (!txt(d.nome) || !txt(d.email) || !txt(d.telefone)) return json({ erro: "Preencha nome fantasia, e-mail e telefone." }, 400);
      if (!d.aceiteLGPD) return json({ erro: "É preciso aceitar o uso dos dados (LGPD)." }, 400);
      if (JSON.stringify(d).length > 120000) return json({ erro: "Cadastro grande demais." }, 400);
      const bk = b.banco || {};
      if (!txt(bk.banco) || !num(bk.agencia) || !num(bk.conta)) return json({ erro: "Preencha banco, agência e conta." }, 400);
      const arqs: any[] = Array.isArray(b.arquivos) ? b.arquivos.slice(0, 4) : [];
      if (!arqs.some((a) => a.campo === "cartao")) return json({ erro: "Anexe o cartão CNPJ (foto ou PDF)." }, 400);
      for (const a of arqs) {
        if (!MIMES[a.mime]) return json({ erro: `${a.nome}: envie PDF ou foto (JPG, PNG).` }, 400);
        if (String(a.b64 || "").length > 14_000_000) return json({ erro: `${a.nome}: arquivo maior que 10 MB.` }, 400);
      }

      const rf = await receita(cnpj);
      const situacao = rf && !(rf as any).naoEncontrado ? (rf as any).situacao : "";

      // dados declarados (whitelist simples: tudo que veio, menos campos de controle)
      const dados: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(d)) {
        if (["id", "homologacao", "categorias", "aceiteLGPD", ...BANCO_CAMPOS].includes(k)) continue;
        dados[k] = typeof v === "string" ? txt(v) : v;
      }
      dados.cnpj = cnpjFmt(cnpj);
      dados.cnpjValido = true;
      dados.situacaoReceita = situacao;
      dados.origem = `Portal do fornecedor ${hojeBR()}` + (conv ? "" : " (link aberto)");
      dados.aceiteLGPD = new Date().toISOString();
      const categorias = Array.isArray(d.categorias) ? d.categorias.map((x: unknown) => txt(x, 80)).slice(0, 20) : [];

      const { data: atual } = await db.from("fornecedores").select("*").eq("cnpj_num", cnpj).maybeSingle();
      let id: string;
      const etapas = {
        dados: { situacao: situacao ? (situacao.toUpperCase() === "ATIVA" ? "OK" : "Atenção") : "A conferir", obs: situacao ? `Situação na Receita: ${situacao}` : "Receita indisponível no envio", em: hoje() },
        cartao: { situacao: "Recebido", em: hoje() },
        banco: { situacao: "A conferir", em: hoje() },
      };
      if (atual) {
        id = atual.id;
        const h = atual.homologacao || {};
        const novoSt = !h.status || String(h.status).startsWith("Cadastrado") || h.status === "Reprovado" ? "Em validação" : h.status;
        const { error } = await db.from("fornecedores").update({
          nome: txt(d.nome, 200) || atual.nome,
          categorias: categorias.length ? categorias : atual.categorias,
          dados: { ...(atual.dados || {}), ...dados },
          homologacao: { ...h, status: novoSt, recebidoEm: hoje(), etapas: { ...(h.etapas || {}), ...etapas }, convidadoPor: conv?.criado_por || h.convidadoPor || null },
        }).eq("id", id);
        if (error) throw error;
      } else {
        const { data: ids } = await db.from("fornecedores").select("id");
        const n = Math.max(0, ...(ids || []).map((r: any) => Number(String(r.id).slice(4)) || 0)) + 1;
        id = "FOR-" + String(n).padStart(3, "0");
        const { error } = await db.from("fornecedores").insert({
          id, cnpj_num: cnpj, nome: txt(d.nome, 200), categorias,
          dados: { capacidade: {}, equipamentos: {}, ...dados },
          homologacao: { status: "Em validação", recebidoEm: hoje(), etapas, convidadoPor: conv?.criado_por || null },
        });
        if (error) throw error;
      }

      // arquivos
      let comprovante: string | null = null, comprovanteNome: string | null = null;
      for (const a of arqs) {
        const ext = MIMES[a.mime];
        const bytes = b64bytes(String(a.b64));
        if (a.campo === "cartao") {
          const path = `fornecedores/${id}/cartao-cnpj-${Date.now()}.${ext}`;
          const { error } = await db.storage.from("arquivos").upload(path, bytes, { contentType: a.mime });
          if (error) throw error;
          await db.from("documentos").insert({ fornecedor_id: id, criado_por: null, dados: { tipo: "Cartão CNPJ", arquivo: path, arquivoNome: txt(a.nome, 200), obs: "Enviado pelo fornecedor no portal" } });
        } else if (a.campo === "comprovante") {
          const path = `${id}/comprovante-${Date.now()}.${ext}`;
          const { error } = await db.storage.from("financeiro").upload(path, bytes, { contentType: a.mime });
          if (error) throw error;
          comprovante = path; comprovanteNome = txt(a.nome, 200);
        }
      }

      // dados bancários
      const titularDoc = num(bk.titularDoc) || cnpj;
      const outro = titularDoc !== cnpj;
      const linha: Record<string, unknown> = {
        fornecedor_id: id, banco: txt(bk.banco, 120), agencia: txt(bk.agencia, 20), conta: txt(bk.conta, 30), tipo_conta: txt(bk.tipoConta, 30),
        pix: txt(bk.pix, 120), titular: txt(bk.titular, 200) || txt(d.razao, 200), titular_cnpj: titularDoc,
        situacao: "A conferir", obs: outro ? "Fornecedor informou conta com titular diferente do CNPJ da empresa." : "",
        conferido_por: null, conferido_em: null, atualizado_em: new Date().toISOString(),
      };
      if (comprovante) { linha.comprovante = comprovante; linha.comprovante_nome = comprovanteNome; }
      const { error: eb } = await db.from("dados_bancarios").upsert(linha);
      if (eb) throw eb;
      if (outro) {
        const { data: f } = await db.from("fornecedores").select("homologacao").eq("id", id).single();
        const h = f!.homologacao;
        h.etapas.banco = { situacao: "Divergente", em: hoje(), obs: "Conta informada em outro titular" };
        await db.from("fornecedores").update({ homologacao: h }).eq("id", id);
        await db.from("dados_bancarios").update({ situacao: "Divergente" }).eq("fornecedor_id", id);
      }

      if (conv) await db.from("convites").update({ status: "Enviado", enviado_em: new Date().toISOString(), fornecedor_id: id, rascunho: {} }).eq("id", conv.id);
      return json({ ok: true, id });
    }

    return json({ erro: "Ação desconhecida." }, 400);
  } catch (e) {
    console.error(e);
    return json({ erro: "Não foi possível concluir agora. Tente de novo em alguns minutos." }, 500);
  }
});
