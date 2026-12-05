// Portal do cliente (somente leitura), aberto pelo link do job (?p=TOKEN).
// Ações: (padrão) resumo da ação · fotos (fotos de diárias escolhidas, ex.: um bar)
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
