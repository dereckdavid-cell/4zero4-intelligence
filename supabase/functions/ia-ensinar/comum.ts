import { createClient, SupabaseClient } from "jsr:@supabase/supabase-js@2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

export const servico = (): SupabaseClient =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

/** Confere o token de quem chamou e devolve {id, email, papel} ou null. */
export async function quemChamou(req: Request, adm: SupabaseClient) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await adm.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: p } = await adm.from("perfis").select("papel, ativo, email").eq("id", data.user.id).maybeSingle();
  if (!p || !p.ativo) return null;
  return { id: data.user.id, email: p.email as string, papel: p.papel as string };
}

async function configIA(adm: SupabaseClient) {
  const { data } = await adm.from("config").select("valor").eq("chave", "ia").maybeSingle();
  return { modelo: data?.valor?.modelo || "gemini-3.5-flash-lite", reserva: (data?.valor?.reserva as string[]) || ["gemini-flash-lite-latest", "gemini-flash-latest"], embedding: data?.valor?.embedding || "gemini-embedding-001" };
}

const chave = () => {
  const k = Deno.env.get("GEMINI_API_KEY");
  if (!k) throw new Error("A chave da IA (GEMINI_API_KEY) ainda não foi configurada no Supabase.");
  return k;
};

/** Chama o Gemini com novas tentativas (sobrecarga 429/500/503) e modelo reserva. */
async function chamarGemini(adm: SupabaseClient, parts: unknown[], generationConfig: Record<string, unknown>): Promise<string> {
  const { modelo, reserva } = await configIA(adm);
  const modelos = [...new Set([modelo, ...reserva])];
  let ultimo = "";
  for (const m of modelos) {
    for (let t = 0; t < 3; t++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": chave() },
        body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) return (j?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("");
      ultimo = `IA respondeu ${r.status}: ${j?.error?.message || "erro"}`;
      if (r.status === 404 || r.status === 400 && !/overload|demand/i.test(ultimo)) break; // modelo indisponível: tenta o reserva
      if (![429, 500, 502, 503, 504].includes(r.status)) throw new Error(ultimo);
      await new Promise((ok) => setTimeout(ok, [1500, 4000, 0][t]));
    }
  }
  throw new Error(ultimo.includes("503") || ultimo.includes("429")
    ? "A IA do Google está sobrecarregada agora. Espere um ou dois minutos e clique de novo." : ultimo);
}

/** Gera JSON com o Gemini. */
export async function gerarJSON(adm: SupabaseClient, prompt: string): Promise<any> {
  const txt = await chamarGemini(adm, [{ text: prompt }], { responseMimeType: "application/json", temperature: 0.2 });
  try { return JSON.parse(txt); } catch { throw new Error("A IA devolveu um formato inválido. Tente de novo."); }
}

/** Lê PDF escaneado ou foto e devolve o texto transcrito. */
export async function lerArquivoIA(adm: SupabaseClient, mime: string, base64: string): Promise<string> {
  return (await chamarGemini(adm, [
    { inline_data: { mime_type: mime, data: base64 } },
    { text: "Transcreva fielmente todo o texto deste arquivo (orçamento, briefing, e-mail ou documento técnico). Mantenha valores, quantidades, medidas e nomes exatamente como aparecem; tabelas como linhas com colunas separadas por ' | '. Não resuma, não comente, não invente. Responda só com o texto." },
  ], { temperature: 0 })).trim();
}

/** Vetor de 768 dimensões para busca semântica. */
export async function vetor(adm: SupabaseClient, texto: string, tipo: "RETRIEVAL_QUERY" | "RETRIEVAL_DOCUMENT"): Promise<number[] | null> {
  const { embedding } = await configIA(adm);
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${embedding}:embedContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": chave() },
    body: JSON.stringify({ content: { parts: [{ text: texto.slice(0, 8000) }] }, taskType: tipo, outputDimensionality: 768 }),
  });
  if (!r.ok) return null;
  const j = await r.json();
  const v: number[] | undefined = j?.embedding?.values;
  if (!v?.length) return null;
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1; // normaliza (necessário abaixo de 3072 dimensões)
  return v.map((x) => x / n);
}

export const corta = (s: unknown, n: number) => { const t = String(s ?? ""); return t.length > n ? t.slice(0, n) + "…" : t; };
