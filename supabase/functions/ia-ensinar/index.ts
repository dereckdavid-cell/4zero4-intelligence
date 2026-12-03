import { cors, json, servico, quemChamou, gerarJSON, lerArquivoIA, vetor, corta } from "./comum.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const adm = servico();
    const eu = await quemChamou(req, adm);
    if (!eu) return json({ erro: "Sessão inválida ou usuário inativo." }, 401);
    if (!["admin", "materiais"].includes(eu.papel)) return json({ erro: "Só Materiais e Administrador ensinam a IA." }, 403);
    const b = await req.json();

    if (b.acao === "extrair") {
      const mime = String(b.mime || "");
      if (!/^(application\/pdf|image\/(png|jpeg|webp))$/.test(mime)) return json({ erro: "Tipo de arquivo não suportado para leitura pela IA." }, 400);
      const dados = String(b.base64 || "");
      if (!dados || dados.length > 5_600_000) return json({ erro: "Arquivo vazio ou acima de 4 MB." }, 400);
      return json({ texto: await lerArquivoIA(adm, mime, dados) });
    }

    if (b.acao === "analisar") {
      const texto = String(b.texto || "").trim();
      if (texto.length < 20) return json({ erro: "Conteúdo curto demais." }, 400);
      const { data: forn } = await adm.from("fornecedores").select("id,nome,dados,cnpj_num");
      const lista = (forn || []).map((f: any) => `${f.id} | ${f.nome} | ${f.dados?.razao || ""} | ${f.cnpj_num} | ${f.dados?.email || ""}`).join("\n");
      const prompt = `Você organiza o conhecimento do Departamento de Materiais da SEA. Analise o conteúdo abaixo (tipo informado: ${b.tipo || "não informado"}).
Extraia: resumo objetivo; tags de materiais/processos; fornecedores citados, ligando ao ID da lista quando nome, razão social, CNPJ ou domínio de e-mail baterem (senão id null); cada item com valor exatamente como no texto, sem calcular nem inventar (null quando faltar); aprendizados úteis para próximos projetos (problemas, prazos, qualidade, soluções técnicas); job, cliente e marca se aparecerem.

CONTEÚDO:
"""${corta(texto, 60000)}"""

FORNECEDORES DA BASE (id | nome | razão social | CNPJ | e-mail):
${lista}

Responda SOMENTE com JSON: {"resumo":"","tags":[""],"job":"","cliente":"","marca":"","fornecedores":[{"nome":"","id":null}],"itens":[{"item":"","especificacao":"","quantidade":null,"unidade":"","valorUnitario":null,"valorTotal":null,"fornecedorId":null,"fornecedorNome":"","prazoDias":null,"condicoes":""}],"aprendizados":[""]}`;
      const r = await gerarJSON(adm, prompt);
      const ids = new Set((forn || []).map((f: any) => f.id));
      for (const f of r.fornecedores || []) if (!ids.has(f.id)) f.id = null;
      for (const i of r.itens || []) if (!ids.has(i.fornecedorId)) i.fornecedorId = null;
      return json({ resultado: r });
    }

    if (b.acao === "salvar") {
      const d = b.dados || {};
      const { data: forn } = await adm.from("fornecedores").select("id");
      const ids = new Set((forn || []).map((f: any) => f.id));
      const fids = [...new Set((d.fornecedores || []).filter((x: string) => ids.has(x)))];
      const base = [d.titulo, d.tipo, d.cliente, d.resumo, (d.tags || []).join(", "), (d.aprendizados || []).join(". "), corta(b.texto, 4000)].filter(Boolean).join("\n");
      const emb = await vetor(adm, base, "RETRIEVAL_DOCUMENT");
      const { data: reg, error } = await adm.from("conhecimento").insert({
        dados: { ...d, data: new Date().toISOString().slice(0, 10) }, texto: corta(b.texto, 60000), fornecedores: fids, embedding: emb, criado_por: eu.id,
      }).select("id").single();
      if (error) throw new Error(error.message);
      let n = 0;
      if (Array.isArray(b.cotacoes) && b.cotacoes.length) {
        const rows = b.cotacoes.filter((c: any) => c?.item).map((c: any) => ({
          fornecedor_id: ids.has(c.fornecedorId) ? c.fornecedorId : null,
          dados: { ...c, job: d.job || "", cliente: d.cliente || "", origem: "ensino: " + (d.titulo || ""), data: new Date().toISOString().slice(0, 10) },
          criado_por: eu.id,
        }));
        const { error: e2 } = await adm.from("cotacoes").insert(rows);
        if (e2) throw new Error(e2.message);
        n = rows.length;
      }
      return json({ id: reg?.id, cotacoes: n, semVetor: !emb });
    }
    return json({ erro: "Ação desconhecida." }, 400);
  } catch (e) {
    return json({ erro: (e as Error).message }, 500);
  }
});
