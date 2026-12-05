// App do promotor (sem senha): link pessoal ?t=TOKEN, liberado só para promotor Aprovado.
// Ações: agenda · checkin · lancar · encerrar
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const adm = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const txt = (s: unknown, n = 2000) => String(s ?? "").trim().slice(0, n);
const MIMES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };
const FINAIS = ["Realizada", "Bar fechado", "Sem produto", "Remarcada"];

function b64bytes(b64: string) {
  const bin = atob(b64.replace(/^data:[^,]+,/, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function metros(a: number, b: number, c: number, d: number) {
  const R = 6371000, r = Math.PI / 180;
  const x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(x)));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = adm();
    const b = await req.json();
    const token = txt(b.token, 64);
    if (!/^[a-f0-9]{32}$/.test(token)) return json({ erro: "Link inválido." }, 404);
    const { data: pr } = await db.from("campo_promotores").select("id,nome,status").eq("acesso_token", token).maybeSingle();
    if (!pr) return json({ erro: "Link inválido. Peça um novo para a equipe da SEA." }, 404);
    if (pr.status !== "Aprovado") return json({ erro: "Seu cadastro ainda está em análise. Assim que for aprovado, este link libera suas ações." }, 403);

    // diária do próprio promotor
    const minha = async (id: string) => {
      const { data } = await db.from("campo_diarias").select("*, campo_pdvs(lat,lng)").eq("id", id).eq("promotor_id", pr.id).maybeSingle();
      return data as any;
    };

    if (b.acao === "agenda") {
      const desde = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
      const { data: ds } = await db.from("campo_v_diarias").select("*").eq("promotor_id", pr.id)
        .or(`data.gte.${desde},data.is.null,enviado_em.is.null`).order("data", { ascending: true }).limit(60);
      const jobs = [...new Set((ds || []).map((d: any) => d.job_id))];
      const { data: js } = jobs.length ? await db.from("campo_jobs").select("id,nome,marca,mecanica,regra_qtd,brinde").in("id", jobs) : { data: [] };
      const { data: sk } = jobs.length ? await db.from("campo_skus").select("id,job_id,nome,conta_brinde,ordem").in("job_id", jobs).order("ordem") : { data: [] };
      const ids = (ds || []).map((d: any) => d.id);
      const { data: vs } = ids.length ? await db.from("campo_vendas").select("diaria_id,sku_id,qtd").in("diaria_id", ids) : { data: [] };
      return json({ promotor: { nome: pr.nome }, diarias: ds || [], jobs: js || [], skus: sk || [], vendas: vs || [] });
    }

    const d = await minha(txt(b.diaria_id, 40));
    if (!d) return json({ erro: "Ação não encontrada na sua agenda." }, 404);
    if (d.enviado_em) return json({ erro: "Esta ação já foi enviada. Para corrigir, fale com o backoffice." }, 409);

    if (b.acao === "checkin") {
      const lat = Number(b.lat), lng = Number(b.lng);
      const temGps = Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
      const dist = temGps && d.campo_pdvs?.lat != null ? metros(lat, lng, d.campo_pdvs.lat, d.campo_pdvs.lng) : null;
      let foto: string | null = null;
      if (b.foto?.b64) {
        if (!MIMES[b.foto.mime]) return json({ erro: "Envie a foto em JPG ou PNG." }, 400);
        foto = `diarias/${d.id}/checkin-${Date.now()}.${MIMES[b.foto.mime]}`;
        const { error } = await db.storage.from("campo").upload(foto, b64bytes(b.foto.b64), { contentType: b.foto.mime });
        if (error) throw error;
        await db.from("campo_fotos").insert({ diaria_id: d.id, tipo: "Check-in", arquivo: foto });
      } else return json({ erro: "A foto da fachada é obrigatória no check-in." }, 400);
      await db.from("campo_checkins").upsert({ diaria_id: d.id, em: new Date().toISOString(), lat: temGps ? lat : null, lng: temGps ? lng : null, distancia_m: dist, foto });
      // primeiro check-in grava a localização do PDV se ele ainda não tiver
      if (temGps && d.pdv_id && d.campo_pdvs?.lat == null) await db.from("campo_pdvs").update({ lat, lng }).eq("id", d.pdv_id);
      if (Number.isFinite(Number(b.saldo)) && Number(b.saldo) >= 0) await db.from("campo_diarias").update({ saldo_inicial: Number(b.saldo) }).eq("id", d.id);
      await db.from("campo_diarias").update({ status: "Em andamento" }).eq("id", d.id);
      return json({ ok: true, distancia_m: dist });
    }

    if (b.acao === "lancar") {
      const { data: sk } = await db.from("campo_skus").select("id").eq("job_id", d.job_id);
      const validos = new Set((sk || []).map((s: any) => s.id));
      const linhas = (Array.isArray(b.vendas) ? b.vendas : [])
        .filter((v: any) => validos.has(v.sku_id))
        .map((v: any) => ({ diaria_id: d.id, sku_id: v.sku_id, qtd: Math.max(0, Math.min(100000, Math.floor(Number(v.qtd) || 0))) }));
      if (linhas.length) { const { error } = await db.from("campo_vendas").upsert(linhas); if (error) throw error; }
      if (Number.isFinite(Number(b.reposicao)) && Number(b.reposicao) > 0) {
        await db.from("campo_brindes_mov").insert({ job_id: d.job_id, diaria_id: d.id, tipo: "Reposição", qtd: Math.floor(Number(b.reposicao)), responsavel: `Promotor: ${pr.nome}`, obs: txt(b.reposicao_obs, 300) || null });
      }
      if (Number.isFinite(Number(b.brindes))) {
        const q = Math.max(0, Math.floor(Number(b.brindes)));
        await db.from("campo_brindes_mov").delete().eq("diaria_id", d.id).eq("tipo", "Entregue ao consumidor").eq("responsavel", `Promotor: ${pr.nome}`);
        if (q > 0) {
          const { error } = await db.from("campo_brindes_mov").insert({ job_id: d.job_id, diaria_id: d.id, tipo: "Entregue ao consumidor", qtd: q, responsavel: `Promotor: ${pr.nome}` });
          if (error) return json({ erro: error.message.includes("saldo") ? error.message : "Não foi possível salvar os brindes." }, 400);
        }
      }
      const { data: v } = await db.from("campo_v_diarias").select("*").eq("id", d.id).single();
      return json({ ok: true, diaria: v });
    }

    if (b.acao === "encerrar") {
      const st = FINAIS.includes(b.status) ? b.status : null;
      if (!st) return json({ erro: "Escolha como foi a ação." }, 400);
      const { data: ck } = await db.from("campo_checkins").select("diaria_id").eq("diaria_id", d.id).maybeSingle();
      if (st === "Realizada" && !ck) return json({ erro: "Faça o check-in antes de encerrar." }, 400);
      const fotos: any[] = Array.isArray(b.fotos) ? b.fotos.slice(0, 8) : [];
      if (st === "Realizada" && fotos.length < 3) return json({ erro: "Envie pelo menos 3 fotos da ativação." }, 400);
      for (const f of fotos) {
        if (!MIMES[f.mime]) continue;
        const path = `diarias/${d.id}/ativacao-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${MIMES[f.mime]}`;
        const { error } = await db.storage.from("campo").upload(path, b64bytes(f.b64), { contentType: f.mime });
        if (error) throw error;
        await db.from("campo_fotos").insert({ diaria_id: d.id, tipo: "Ativação", arquivo: path });
      }
      if (txt(b.ocorrencia)) await db.from("campo_ocorrencias").insert({ diaria_id: d.id, tipo: txt(b.ocorrencia_tipo, 60) || "Relato do promotor", texto: txt(b.ocorrencia) });
      const regra = Number(b.regra_qtd) > 0 ? Math.floor(Number(b.regra_qtd)) : null;
      await db.from("campo_diarias").update({ status: st, enviado_em: new Date().toISOString(), ...(regra ? { regra_qtd: regra } : {}) }).eq("id", d.id);
      return json({ ok: true });
    }

    return json({ erro: "Ação desconhecida." }, 400);
  } catch (e) {
    console.error(e);
    return json({ erro: "Não foi possível concluir agora. Tente de novo em alguns minutos." }, 500);
  }
});
