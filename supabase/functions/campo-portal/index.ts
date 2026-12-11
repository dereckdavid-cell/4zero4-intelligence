// Portal do cliente (somente leitura), aberto pelo link do job (?p=TOKEN).
// Ações: (padrão) resumo da ação · fotos (fotos de diárias escolhidas, ex.: um bar)
// Modelo "visitas" (ex.: TotalPass): pacotes, visitas e registro; ação fotos_visitas (fotos e vídeo de visitas escolhidas)
// Não expõe dados pessoais de promotores.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const adm = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

async function assinar(db: ReturnType<typeof adm>, fs: any[], cod: Map<string, any>) {
  const internas = fs.filter((f) => !/^https?:/.test(f.arquivo));
  const out: any[] = [];
  if (internas.length) {
    const { data } = await db.storage.from("campo").createSignedUrls(internas.map((f) => f.arquivo), 3600);
    (data || []).forEach((u: any, i: number) => {
      const f = internas[i], d = cod.get(f.diaria_id);
      if (u?.signedUrl) out.push({ url: u.signedUrl, tipo: f.tipo, em: f.em, diaria_id: f.diaria_id, codigo: d?.codigo, pdv: d?.pdv });
    });
  }
  return out;
}

const CAMPOS_VISITA = "id,codigo,empresa,endereco,regional,cidade,data,horario,status,acao,tipo,tema,funcionarios,atendidos,cadastros,brindes,diarias,pacotes,relatorio,links,video,fotos,checkins,registrado_em,pdv_id";

async function fotosVisitas(db: ReturnType<typeof adm>, alvo: any[], b: any) {
    if (!alvo.length) return json({ fotos: [], videos: [] });
    const { data: ds } = await db.from("campo_diarias").select("id,visita_id").in("visita_id", alvo.map((v: any) => v.id));
    const dv = new Map((ds || []).map((d: any) => [d.id, d.visita_id]));
    const { data: fs } = dv.size ? await db.from("campo_fotos").select("diaria_id,tipo,arquivo,em").in("diaria_id", [...dv.keys()]).order("em").limit(200) : { data: [] };
    const vmap = new Map(alvo.map((v: any) => [v.id, v]));
    const cod = new Map([...dv.entries()].map(([d, v]) => [d, { codigo: (vmap.get(v) as any)?.codigo, pdv: (vmap.get(v) as any)?.empresa }]));
    const fotos = (await assinar(db, fs || [], cod)).map((f) => ({ ...f, visita_id: dv.get(f.diaria_id) }));
    const vids = alvo.filter((v: any) => v.video);
    const { data: us } = vids.length ? await db.storage.from("campo").createSignedUrls(vids.map((v: any) => v.video), 3600) : { data: [] };
    const videos = (us || []).map((u: any, i: number) => ({ url: u?.signedUrl, visita_id: vids[i].id })).filter((x: any) => x.url);
    return json({ fotos, videos });
}

async function portalVisitas(db: ReturnType<typeof adm>, job: any, b: any) {
  // fotos de uma empresa: busca só as visitas pedidas (antes relia todas as visitas a cada clique)
  if (b.acao === "fotos_visitas") {
    const ids = (Array.isArray(b.visitas) ? b.visitas : []).filter((x: unknown) => typeof x === "string").slice(0, 30);
    const { data } = ids.length ? await db.from("campo_v_visitas").select(CAMPOS_VISITA).eq("job_id", job.id).in("id", ids) : { data: [] };
    return fotosVisitas(db, data || [], b);
  }
  const vis: any[] = [];
  for (let de = 0; de < 20000; de += 1000) {
    const { data } = await db.from("campo_v_visitas").select(CAMPOS_VISITA).eq("job_id", job.id).order("data", { ascending: true }).order("codigo").range(de, de + 999);
    vis.push(...(data || [])); if (!data || data.length < 1000) break;
  }
  const { data: pc } = await db.from("campo_v_pacotes").select("nome,contratado,agendado,realizado,a_realizar,cancelado,saldo,ordem").eq("job_id", job.id).order("ordem");
  const { data: it } = await db.from("campo_v_itens").select("nome,grupo,saidas,ordem").eq("job_id", job.id).order("ordem");
  const vmap = new Map(vis.map((v: any) => [v.id, v]));
  const { data: fs0 } = await db.from("campo_fotos").select("diaria_id,tipo,arquivo,em,campo_diarias!inner(job_id,visita_id)")
    .eq("campo_diarias.job_id", job.id).not("campo_diarias.visita_id", "is", null).eq("tipo", "Ativação").order("em", { ascending: false }).limit(36);
  const fs = (fs0 || []).map((f: any) => ({ diaria_id: f.diaria_id, tipo: f.tipo, arquivo: f.arquivo, em: f.em, visita_id: f.campo_diarias?.visita_id }));
  const dv = new Map(fs.map((f: any) => [f.diaria_id, f.visita_id]));
  const cod = new Map([...dv.entries()].map(([d, v]) => [d, { codigo: (vmap.get(v) as any)?.codigo, pdv: (vmap.get(v) as any)?.empresa }]));
  // time de campo das visitas de amanhã em diante (nome e cargo), para o cliente saber quem vai
  const amanha = new Date(Date.now() + 864e5).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const futuras = vis.filter((v: any) => (v.status === "Agendada" || v.status === "Nova data") && v.data && v.data >= amanha).map((v: any) => v.id);
  const equipe = new Map<string, any[]>();
  if (futuras.length) {
    const { data: eqs } = await db.from("campo_diarias").select("visita_id,funcao,equipe_nome,campo_promotores(nome)").in("visita_id", futuras.slice(0, 500));
    (eqs || []).forEach((d: any) => { const nome = d.campo_promotores?.nome || d.equipe_nome; if (!nome) return; const l = equipe.get(d.visita_id) || []; l.push({ funcao: d.funcao || "Promotor", nome }); equipe.set(d.visita_id, l); });
  }
  return json({
    job, modelo: "visitas",
    pacotes: pc || [],
    itens: (it || []).filter((x: any) => x.saidas > 0),
    visitas: vis.map((v: any) => { const { pdv_id, ...r } = v; return { ...r, empresa_id: pdv_id, ...(equipe.has(v.id) ? { equipe: equipe.get(v.id) } : {}) }; }),
    fotos: (await assinar(db, fs || [], cod)).map((f) => ({ ...f, visita_id: dv.get(f.diaria_id) })),
    gerado_em: new Date().toISOString(),
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = adm();
    const b = await req.json();
    const token = String(b.token || "");
    if (!/^[a-f0-9]{32}$/.test(token)) return json({ erro: "Link inválido." }, 404);
    const { data: job } = await db.from("campo_jobs")
      .select("id,codigo,cliente,marca,nome,canal,mecanica,regra_qtd,brinde,inicio,fim,meta_brindes,status,modelo,premissas")
      .eq("portal_token", token).maybeSingle();
    if (!job || job.status === "Cancelado") return json({ erro: "Link inválido ou desativado." }, 404);
    // identidade visual da marca (cores e logo); as demais premissas são internas
    const tema: any = { ...((job as any).premissas?.tema || {}) };
    if (tema.logo) { const { data: u } = await db.storage.from("campo").createSignedUrl(tema.logo, 6 * 3600); tema.logo_url = u?.signedUrl || null; delete tema.logo; }
    delete (job as any).premissas; (job as any).tema = tema;

    if (job.modelo === "visitas") return await portalVisitas(db, job, b);

    const { data: ds } = await db.from("campo_v_diarias")
      .select("id,codigo,data,hora_inicio,status,pdv_id,pdv,endereco,praca,uf,regra_qtd,vendas_total,brindes_entregues,saldo_inicial,reposicoes,saldo_atual,checkin_em,fotos")
      .eq("job_id", job.id).order("data", { ascending: true });
    const ids = (ds || []).map((d: any) => d.id);
    const cod = new Map<string, any>((ds || []).map((d: any) => [d.id, d]));

    if (b.acao === "fotos") {
      const pedir = (Array.isArray(b.diarias) ? b.diarias : []).filter((x: string) => cod.has(x)).slice(0, 40);
      if (!pedir.length) return json({ fotos: [] });
      const { data: fs } = await db.from("campo_fotos").select("diaria_id,tipo,arquivo,em").in("diaria_id", pedir).order("em").limit(200);
      return json({ fotos: await assinar(db, fs || [], cod) });
    }

    const { data: sk } = await db.from("campo_skus").select("id,nome,ordem").eq("job_id", job.id).order("ordem");
    const { data: vs } = ids.length ? await db.from("campo_vendas").select("diaria_id,sku_id,qtd").in("diaria_id", ids) : { data: [] };
    const skn = new Map((sk || []).map((s: any) => [s.id, s.nome]));
    const porDiaria: Record<string, Record<string, number>> = {};
    for (const v of vs || []) { (porDiaria[v.diaria_id] ||= {})[skn.get(v.sku_id) as string] = v.qtd; }
    const { data: oc } = ids.length ? await db.from("campo_ocorrencias").select("diaria_id,tipo,texto,em").in("diaria_id", ids).order("em", { ascending: false }).limit(300) : { data: [] };
    const { data: fs } = ids.length ? await db.from("campo_fotos").select("diaria_id,tipo,arquivo,em").in("diaria_id", ids).order("em", { ascending: false }).limit(48) : { data: [] };
    return json({
      job,
      skus: (sk || []).map((s: any) => s.nome),
      diarias: (ds || []).map((d: any) => ({ ...d, vendas_sku: porDiaria[d.id] || {} })),
      ocorrencias: (oc || []).map((o: any) => ({ ...o, codigo: cod.get(o.diaria_id)?.codigo, pdv: cod.get(o.diaria_id)?.pdv })),
      fotos: await assinar(db, fs || [], cod),
      gerado_em: new Date().toISOString(),
    });
  } catch (e) {
    console.error(e);
    return json({ erro: "Não foi possível carregar agora." }, 500);
  }
});
