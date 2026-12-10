// App do promotor (sem senha): link pessoal ?t=TOKEN, liberado só para promotor Aprovado.
// Ações: agenda · checkin · lancar · encerrar (bares) · registrar · video_url (visitas em empresas)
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
// visitas em empresas: status da visita -> status da diária
const FIM_VISITA: Record<string, string> = { "Realizada": "Realizada", "Cancelada": "Cancelada", "Nova data": "Remarcada" };
const VIDEOS: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/3gpp": "3gp" };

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
    const { data: pr } = await db.from("campo_promotores").select("id,nome,status,cnpj_num").eq("acesso_token", token).maybeSingle();
    if (!pr) return json({ erro: "Link inválido. Peça um novo para a equipe da SEA." }, 404);
    // Inativo ainda acessa para enviar notas fiscais pendentes; ações só para Aprovado
    if (pr.status !== "Aprovado" && pr.status !== "Inativo") return json({ erro: "Seu cadastro ainda está em análise. Assim que for aprovado, este link libera suas ações." }, 403);

    if (b.acao === "agenda" || b.acao === "notas") {
      const { data: nfs } = await db.from("campo_v_nf")
        .select("id,job_nome,diarias,valor,emitir_de,emitir_ate,status,nf_numero,nf_emissao,nf_valor,motivo_recusa,previsao_pagamento,pago_em")
        .eq("promotor_id", pr.id).neq("status", "Cancelada").order("criado_em", { ascending: false }).limit(20);
      const { data: cfg } = await db.from("campo_config").select("valor").eq("chave", "nf").maybeSingle();
      if (b.acao === "notas" || pr.status !== "Aprovado")
        return json({ promotor: { nome: pr.nome, cnpj: pr.cnpj_num }, diarias: [], jobs: [], skus: [], vendas: [], notas: nfs || [], tomador: cfg?.valor || {} });
      (b as any)._notas = nfs || []; (b as any)._tomador = cfg?.valor || {};
    }

    if (b.acao === "enviar_nf") {
      const { data: nf } = await db.from("campo_nf").select("*").eq("id", txt(b.nf_id, 40)).eq("promotor_id", pr.id).maybeSingle();
      if (!nf) return json({ erro: "Solicitação de nota não encontrada." }, 404);
      if (!["Solicitada", "Recusada"].includes(nf.status)) return json({ erro: "Esta nota já foi enviada." }, 409);
      const numero = txt(b.numero, 40);
      const emissao = /^\d{4}-\d{2}-\d{2}$/.test(String(b.emissao || "")) ? String(b.emissao) : null;
      const valor = Math.round(Number(String(b.valor ?? "").replace(",", ".")) * 100) / 100;
      if (!numero) return json({ erro: "Informe o número da nota." }, 400);
      if (!emissao) return json({ erro: "Informe a data de emissão da nota." }, 400);
      if (emissao < nf.emitir_de || emissao > nf.emitir_ate)
        return json({ erro: `A nota precisa ser emitida entre ${nf.emitir_de.split("-").reverse().join("/")} e ${nf.emitir_ate.split("-").reverse().join("/")}.` }, 400);
      if (!(valor > 0)) return json({ erro: "Informe o valor da nota." }, 400);
      const a = b.arquivo || {};
      const ext: Record<string, string> = { "application/pdf": "pdf", "text/xml": "xml", "application/xml": "xml", "image/jpeg": "jpg", "image/png": "png" };
      if (!a.b64 || !ext[a.mime]) return json({ erro: "Anexe a nota em PDF (ou XML/foto)." }, 400);
      if (String(a.b64).length > 9_000_000) return json({ erro: "Arquivo maior que 6 MB." }, 400);
      const path = `nf/${pr.id}/${nf.id}-${Date.now()}.${ext[a.mime]}`;
      const { error: eu } = await db.storage.from("campo").upload(path, b64bytes(String(a.b64)), { contentType: a.mime });
      if (eu) throw eu;
      const cnpj = String(b.cnpj || "").replace(/\D/g, "");
      if (cnpj.length === 14 && !pr.cnpj_num) await db.from("campo_promotores").update({ cnpj_num: cnpj }).eq("id", pr.id);
      await db.from("campo_nf").update({ status: "NF enviada", nf_numero: numero, nf_emissao: emissao, nf_valor: valor, nf_arquivo: path, nf_enviada_em: new Date().toISOString(), motivo_recusa: null }).eq("id", nf.id);
      return json({ ok: true, valor_diferente: valor !== Number(nf.valor) });
    }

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
      const { data: js } = jobs.length ? await db.from("campo_jobs").select("id,nome,cliente,marca,mecanica,regra_qtd,brinde,modelo").in("id", jobs) : { data: [] };
      const vids = [...new Set((ds || []).map((d: any) => d.visita_id).filter(Boolean))];
      const { data: visitas } = vids.length ? await db.from("campo_v_visitas")
        .select("id,codigo,job_id,empresa,endereco,cidade,regional,data,horario,status,acao,tipo,tema,responsavel,contato,funcionarios,obs,atendidos,cadastros,relatorio,video,equipe")
        .in("id", vids) : { data: [] };
      const jv = [...new Set((visitas || []).map((v: any) => v.job_id))];
      const { data: itens } = jv.length ? await db.from("campo_itens").select("id,job_id,nome,grupo,ordem").in("job_id", jv).or("grupo.is.null,grupo.neq.Material").order("ordem") : { data: [] };
      const { data: saidas } = vids.length ? await db.from("campo_itens_mov").select("visita_id,item_id,qtd").in("visita_id", vids).eq("tipo", "Saída").eq("origem", "App") : { data: [] };
      const { data: sk } = jobs.length ? await db.from("campo_skus").select("id,job_id,nome,conta_brinde,ordem").in("job_id", jobs).order("ordem") : { data: [] };
      const ids = (ds || []).map((d: any) => d.id);
      const { data: vs } = ids.length ? await db.from("campo_vendas").select("diaria_id,sku_id,qtd").in("diaria_id", ids) : { data: [] };
      return json({ promotor: { nome: pr.nome, cnpj: pr.cnpj_num }, diarias: ds || [], jobs: js || [], skus: sk || [], vendas: vs || [],
        visitas: visitas || [], itens: itens || [], saidas: saidas || [], notas: (b as any)._notas || [], tomador: (b as any)._tomador || {} });
    }

    if (pr.status !== "Aprovado") return json({ erro: "Seu acesso às ações está inativo. Fale com a equipe da SEA." }, 403);
    const d = await minha(txt(b.diaria_id, 40));
    if (!d) return json({ erro: "Ação não encontrada na sua agenda." }, 404);
    if (d.enviado_em) return json({ erro: "Esta ação já foi enviada. Para corrigir, fale com o backoffice." }, 409);

    // ----- visitas em empresas -----
    const salvarRegistro = async () => {
      const num = (v: unknown) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Math.max(0, Math.min(1_000_000, Math.floor(Number(v)))));
      const upd: Record<string, unknown> = {};
      if ("atendidos" in b) upd.atendidos = num(b.atendidos);
      if ("cadastros" in b) upd.cadastros = num(b.cadastros);
      if ("relatorio" in b) upd.relatorio = txt(b.relatorio, 4000) || null;
      if (Object.keys(upd).length) await db.from("campo_visitas").update(upd).eq("id", d.visita_id);
      if (Array.isArray(b.brindes)) {
        const { data: its } = await db.from("campo_itens").select("id").eq("job_id", d.job_id);
        const ok = new Set((its || []).map((i: any) => i.id));
        await db.from("campo_itens_mov").delete().eq("visita_id", d.visita_id).eq("tipo", "Saída").eq("origem", "App");
        const linhas = b.brindes.filter((x: any) => ok.has(x.item_id) && Math.floor(Number(x.qtd)) > 0)
          .map((x: any) => ({ job_id: d.job_id, item_id: x.item_id, visita_id: d.visita_id, tipo: "Saída", qtd: -Math.min(100000, Math.floor(Number(x.qtd))), local: "SEA SP", origem: "App", obs: `Lançado por ${pr.nome}` }));
        if (linhas.length) { const { error } = await db.from("campo_itens_mov").insert(linhas); if (error) throw error; }
      }
    };
    if (b.acao === "registrar") {
      if (!d.visita_id) return json({ erro: "Esta diária não é de visita." }, 400);
      await salvarRegistro();
      return json({ ok: true });
    }
    if (b.acao === "video_url") {
      if (!d.visita_id) return json({ erro: "Esta diária não é de visita." }, 400);
      const ext = VIDEOS[String(b.mime || "")];
      if (!ext) return json({ erro: "Envie o vídeo em MP4 ou MOV." }, 400);
      if (Number(b.tamanho) > 50 * 1024 * 1024) return json({ erro: "Vídeo maior que 50 MB. Grave um trecho menor (até 1 minuto)." }, 400);
      const path = `visitas/${d.visita_id}/video-${Date.now()}.${ext}`;
      const { data, error } = await db.storage.from("campo").createSignedUploadUrl(path);
      if (error) throw error;
      return json({ path, url: data.signedUrl });
    }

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
      const { data: ck } = await db.from("campo_checkins").select("diaria_id").eq("diaria_id", d.id).maybeSingle();
      if (d.visita_id) {
        const stv = FIM_VISITA[String(b.status)] ? String(b.status) : null;
        if (!stv) return json({ erro: "Escolha como foi a visita." }, 400);
        if (stv === "Realizada" && !ck) return json({ erro: "Faça o check-in antes de encerrar." }, 400);
        const { data: visitaAtual, error: erroVisita } = await db.from("campo_visitas").select("links,campo_jobs(cliente)").eq("id", d.visita_id).eq("job_id", d.job_id).single();
        if (erroVisita) throw erroVisita;
        const cliente = (visitaAtual.campo_jobs as unknown as { cliente?: string })?.cliente || "";
        const conferencia = /total\s*pass/i.test(cliente) && /^(líder|lider|supervisor(a)?)$/i.test(d.funcao || "");
        const campos = ["uniforme","manga_longa","manga_curta","mochila","banner","toalha","treinamento","games"];
        const respostas = Object.fromEntries(campos.map((campo) => [campo, txt(b.conferencia?.[campo], 300)]));
        if (conferencia && stv === "Realizada" && campos.some((campo) => !respostas[campo])) return json({ erro: "Preencha os campos da conferência TotalPass (use Não se aplica quando necessário)." }, 400);
        const pasta = conferencia ? txt(b.pasta_fotos, 2000) : "";
        if (pasta) {
          let url: URL;
          try { url = new URL(pasta); } catch { return json({ erro: "Informe um link válido para a pasta de fotos." }, 400); }
          if (url.protocol !== "https:" || url.username || url.password || !/(^|\.)sharepoint\.com$|(^|\.)onedrive\.live\.com$|^1drv\.ms$/i.test(url.hostname)) return json({ erro: "Use um link HTTPS do SharePoint ou OneDrive." }, 400);
        }
        const fotosV: any[] = Array.isArray(b.fotos) ? b.fotos.slice(0, 10) : [];
        if (stv === "Realizada" && fotosV.length < 2 && !pasta) return json({ erro: "Envie pelo menos 2 fotos da ação." }, 400);
        if (stv === "Realizada" && !(Number(b.atendidos) >= 0 && String(b.atendidos ?? "") !== "")) return json({ erro: "Informe quantas pessoas foram atendidas." }, 400);
        await salvarRegistro();
        for (const f of fotosV) {
          if (!MIMES[f.mime]) continue;
          const path = `diarias/${d.id}/ativacao-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${MIMES[f.mime]}`;
          const { error } = await db.storage.from("campo").upload(path, b64bytes(f.b64), { contentType: f.mime });
          if (error) throw error;
          await db.from("campo_fotos").insert({ diaria_id: d.id, tipo: "Ativação", arquivo: path });
        }
        const video = txt(b.video, 300);
        const updV: Record<string, unknown> = { registrado_em: new Date().toISOString(), status: stv };
        if (conferencia) updV.links = { ...(visitaAtual.links || {}), conferencia_totalpass: { status: "Em conferência", respostas, pasta_fotos: pasta, enviada_em: new Date().toISOString() } };
        if (video && video.startsWith(`visitas/${d.visita_id}/`)) updV.video = video;
        if (txt(b.ocorrencia)) await db.from("campo_ocorrencias").insert({ diaria_id: d.id, tipo: txt(b.ocorrencia_tipo, 60) || "Relato do promotor", texto: txt(b.ocorrencia) });
        await db.from("campo_diarias").update({ status: FIM_VISITA[stv], enviado_em: new Date().toISOString() }).eq("id", d.id);
        const { error: erroRegistro } = await db.from("campo_visitas").update(updV).eq("id", d.visita_id);
        if (erroRegistro) throw erroRegistro;
        return json({ ok: true });
      }
      const st = FINAIS.includes(b.status) ? b.status : null;
      if (!st) return json({ erro: "Escolha como foi a ação." }, 400);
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
