import { cors, json, servico, quemChamou, gerarJSON, vetor, corta } from "./comum.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const adm = servico();
    const eu = await quemChamou(req, adm);
    if (!eu) return json({ erro: "Sessão inválida ou usuário inativo." }, 401);
    if (!["admin", "materiais", "produtor"].includes(eu.papel)) return json({ erro: "Seu perfil não usa a IA." }, 403);
    const { briefing } = await req.json();
    if (!briefing || String(briefing).trim().length < 15) return json({ erro: "Briefing curto demais." }, 400);
    const veValores = ["admin", "materiais"].includes(eu.papel);

    const [{ data: forn }, { data: aval }, { data: docs }] = await Promise.all([
      adm.from("fornecedores").select("id,nome,categorias,dados,homologacao"),
      adm.from("avaliacoes").select("fornecedor_id,dados"),
      adm.from("documentos").select("fornecedor_id,dados,validade"),
    ]);
    const hoje = new Date().toISOString().slice(0, 10);
    const perf: Record<string, { n: number; prazo: number; retrab: number }> = {};
    for (const a of aval || []) {
      const p = (perf[a.fornecedor_id] ||= { n: 0, prazo: 0, retrab: 0 });
      p.n++; if (a.dados?.prazo === "No prazo") p.prazo++; if (a.dados?.qualidade === "Retrabalho") p.retrab++;
    }
    const vencidos: Record<string, string[]> = {};
    for (const d of docs || []) if (d.validade && d.validade < hoje) (vencidos[d.fornecedor_id] ||= []).push(d.dados?.tipo || "documento");

    const catalogo = (forn || []).map((f: any) => {
      const d = f.dados || {}, h = f.homologacao || {}, p = perf[f.id];
      const cap = Object.entries(d.capacidade || {}).map(([k, v]) => `${k}: ${corta(v, 50)}`).join("; ");
      const eq = Object.entries(d.equipamentos || {}).map(([k, v]) => `${k}: ${corta(v, 70)}`).join("; ");
      return `${f.id} | ${f.nome} | sede ${d.cidade || "?"}/${d.uf || "?"} | atende: ${d.nacional === "Sim" ? "nacional" : (d.ufsDiretas || d.uf || "?")} | instalação própria: ${d.equipeInstalacao || "?"} | categorias: ${(f.categorias || []).join(", ")} | especialidades: ${(d.especialidades || []).join(", ")} | serviços: ${(d.servicos || []).join(", ")} | capacidade: ${cap} | equipamentos: ${eq} | homologação: ${h.status || "Cadastrado (não homologado)"}${h.classe ? ` classe ${h.classe} nota ${h.nota}` : ""} | histórico SEA: ${p ? `${p.n} jobs, ${Math.round(p.prazo / p.n * 100)}% no prazo, ${Math.round(p.retrab / p.n * 100)}% retrabalho` : "nenhum job avaliado"}${vencidos[f.id] ? ` | documentos vencidos: ${vencidos[f.id].join(", ")}` : ""}`;
    }).join("\n");

    // memória: base de ensino e sugestões anteriores parecidas, com o que a equipe decidiu
    const q = await vetor(adm, briefing, "RETRIEVAL_QUERY");
    let historico = "(nenhum)", decisoes = "(nenhuma)";
    if (q) {
      const { data: k } = await adm.rpc("buscar_conhecimento", { q, n: 8 });
      const rel = (k || []).filter((x: any) => x.similaridade > 0.55);
      if (rel.length) historico = rel.map((x: any) => `- [${x.dados?.tipo || ""}${x.dados?.job ? " " + x.dados.job : ""}] ${corta(x.dados?.titulo, 80)}: ${corta(x.dados?.resumo, 350)} Fornecedores: ${(x.fornecedores || []).join(", ") || "—"}. Aprendizados: ${corta((x.dados?.aprendizados || []).join(" / "), 250)}${veValores && x.dados?.itens?.length ? `. Valores: ${corta(x.dados.itens.map((i: any) => `${i.item} ${i.quantidade ?? "?"} ${i.unidade || ""} R$ ${i.valorUnitario ?? "?"}/un (${i.fornecedorId || i.fornecedorNome || "?"})`).join("; "), 300)}` : ""}`).join("\n");
      const { data: s } = await adm.rpc("buscar_sugestoes", { q, n: 6 });
      const sim = (s || []).filter((x: any) => x.similaridade > 0.6);
      if (sim.length) decisoes = sim.map((x: any) => `- Briefing parecido: "${corta(x.briefing, 160)}" → sugestão ${x.feedback?.util === false ? "NÃO foi útil" : "foi útil"}${x.feedback?.escolhido ? `; a equipe contratou ${x.feedback.escolhido}` : ""}${x.feedback?.comentario ? `; comentário: ${corta(x.feedback.comentario, 160)}` : ""}`).join("\n");
    }

    const prompt = `Você é o assistente técnico do Departamento de Materiais da SEA (Grupo 4ZERO4), agência de trade marketing e PDV. Leia o briefing e indique os fornecedores DA BASE mais aderentes.
Regras:
- Use só fornecedores da lista, citando o ID exato (FOR-###). Nunca invente fornecedor, preço, capacidade ou equipamento.
- Capacidade e equipamentos são autodeclarados; diga isso quando pesar. O histórico de jobs avaliados pela SEA pesa mais que o autodeclarado. Prefira homologados em caso de empate. Documento vencido entra em "atencao".
- Aprenda com as decisões anteriores da equipe em briefings parecidos: fornecedor contratado sobe; sugestão marcada como não útil indica o que evitar.
- Considere materiais/processos x categorias/especialidades/equipamentos; quantidade x capacidade; região x UFs atendidas; instalação x equipe própria.
- ${veValores ? "Pode citar valores de cotações anteriores como referência, dizendo a data e que preço antigo não é preço atual." : "NÃO mencione valores, preços ou custos: este usuário não tem acesso a valores."}
- Se nenhum fornecedor cobrir um item, registre em lacunas. Se faltar informação no briefing, gere perguntas objetivas.
- Até 8 sugestões, da mais para a menos aderente. Português do Brasil, frases curtas.

BRIEFING:
"""${corta(briefing, 12000)}"""

FORNECEDORES:
${catalogo}

BASE DE ENSINO RELACIONADA:
${historico}

DECISÕES ANTERIORES DA EQUIPE EM BRIEFINGS PARECIDOS:
${decisoes}

Responda SOMENTE com JSON: {"entendimento":"","itens":[{"item":"","materiais":[""],"processos":[""],"quantidade":"","observacao":""}],"sugestoes":[{"id":"FOR-000","aderencia":"alta|média|baixa","itensAtendidos":[""],"motivo":"","atencao":""}],"lacunas":[""],"perguntas":[""]}`;

    const r = await gerarJSON(adm, prompt);
    const ids = new Set((forn || []).map((f: any) => f.id));
    r.sugestoes = (r.sugestoes || []).filter((s: any) => ids.has(s.id));
    const { data: reg } = await adm.from("sugestoes").insert({ usuario: eu.id, briefing, resultado: r, embedding: q }).select("id").single();
    return json({ id: reg?.id, resultado: r });
  } catch (e) {
    return json({ erro: (e as Error).message }, 500);
  }
});
