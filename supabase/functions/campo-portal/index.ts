// Portal do cliente (somente leitura), aberto pelo link do job (?p=TOKEN).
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = adm();
    const b = await req.json();
    const token = String(b.token || "");
    if (!/^[a-f0-9]{32}$/.test(token)) return json({ erro: "Link inválido." }, 404);
    const { data: job } = await db.from("campo_jobs")
      .select("id,codigo,cliente,marca,nome,canal,mecanica,regra_qtd,brinde,inicio,fim,meta_brindes,status")
      .eq("portal_token", token).maybeSingle();
    if (!job || job.status === "Cancelado") return json({ erro: "Link inválido ou desativado." }, 404);

    const { data: ds } = await db.from("campo_v_diarias")
      .select("id,codigo,data,status,pdv,praca,uf,vendas_total,brindes_entregues,saldo_inicial,reposicoes,fotos")
      .eq("job_id", job.id).order("data", { ascending: true });
    const ids = (ds || []).map((d: any) => d.id);
    const { data: sk } = await db.from("campo_skus").select("id,nome,ordem").eq("job_id", job.id).order("ordem");
    const { data: vs } = ids.length ? await db.from("campo_vendas").select("sku_id,qtd").in("diaria_id", ids) : { data: [] };
    const mix = (sk || []).map((s: any) => ({ nome: s.nome, qtd: (vs || []).filter((v: any) => v.sku_id === s.id).reduce((a: number, v: any) => a + v.qtd, 0) }));
    const { data: oc } = ids.length ? await db.from("campo_ocorrencias").select("diaria_id,tipo,texto,em").in("diaria_id", ids).order("em", { ascending: false }).limit(60) : { data: [] };
    const cod = new Map((ds || []).map((d: any) => [d.id, d]));
    const { data: fs } = ids.length ? await db.from("campo_fotos").select("diaria_id,tipo,arquivo,em").in("diaria_id", ids).not("arquivo", "like", "http%").order("em", { ascending: false }).limit(48) : { data: [] };
    const fotos = [];
    for (const f of fs || []) {
      const { data: u } = await db.storage.from("campo").createSignedUrl(f.arquivo, 3600);
      if (u?.signedUrl) fotos.push({ url: u.signedUrl, tipo: f.tipo, pdv: (cod.get(f.diaria_id) as any)?.pdv, codigo: (cod.get(f.diaria_id) as any)?.codigo });
    }
    return json({
      job, diarias: ds || [], mix,
      ocorrencias: (oc || []).map((o: any) => ({ ...o, codigo: (cod.get(o.diaria_id) as any)?.codigo, pdv: (cod.get(o.diaria_id) as any)?.pdv })),
      fotos, gerado_em: new Date().toISOString(),
    });
  } catch (e) {
    console.error(e);
    return json({ erro: "Não foi possível carregar agora." }, 500);
  }
});
