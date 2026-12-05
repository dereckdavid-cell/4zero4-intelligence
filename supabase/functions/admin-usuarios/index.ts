import { cors, json, servico, quemChamou } from "./comum.ts";

// Primeiro administrador do sistema: só ele pode criar a conta inicial, e só enquanto não houver administrador.
const DONO = "dereck@seaconnections.com.br";
const PAPEIS = ["admin", "materiais", "pre_producao", "financeiro", "produtor", "leitura"];
const senhaBoa = (s: string) => typeof s === "string" && s.length >= 8;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const adm = servico();
    const b = await req.json();

    if (b.acao === "estado") {
      const { count } = await adm.from("perfis").select("id", { count: "exact", head: true }).eq("papel", "admin");
      return json({ temAdmin: (count || 0) > 0 });
    }

    if (b.acao === "primeiro-admin") {
      const { count } = await adm.from("perfis").select("id", { count: "exact", head: true }).eq("papel", "admin");
      if ((count || 0) > 0) return json({ erro: "O administrador já foi configurado." }, 409);
      const email = String(b.email || "").trim().toLowerCase();
      if (email !== DONO) return json({ erro: "Este e-mail não é o do administrador previsto." }, 403);
      if (!senhaBoa(b.senha)) return json({ erro: "A senha precisa ter pelo menos 8 caracteres." }, 400);
      const { data, error } = await adm.auth.admin.createUser({ email, password: b.senha, email_confirm: true });
      if (error) return json({ erro: error.message }, 400);
      await adm.from("perfis").insert({ id: data.user!.id, email, nome: b.nome || "Dereck", papel: "admin", trocar_senha: false });
      return json({ ok: true });
    }

    const eu = await quemChamou(req, adm);
    if (!eu || eu.papel !== "admin") return json({ erro: "Só o administrador gerencia usuários." }, 403);

    if (b.acao === "listar") {
      const { data } = await adm.from("perfis").select("id,email,nome,papel,ativo,trocar_senha,criado_em").order("nome");
      return json({ usuarios: data || [] });
    }
    if (b.acao === "criar") {
      const email = String(b.email || "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ erro: "E-mail inválido." }, 400);
      if (!PAPEIS.includes(b.papel)) return json({ erro: "Perfil inválido." }, 400);
      if (!senhaBoa(b.senha)) return json({ erro: "A senha provisória precisa ter pelo menos 8 caracteres." }, 400);
      const { data, error } = await adm.auth.admin.createUser({ email, password: b.senha, email_confirm: true });
      if (error) return json({ erro: error.message.includes("already") ? "Já existe um usuário com esse e-mail." : error.message }, 400);
      await adm.from("perfis").insert({ id: data.user!.id, email, nome: b.nome || "", papel: b.papel, trocar_senha: true });
      return json({ ok: true });
    }
    if (b.acao === "alterar") {
      if (b.id === eu.id && (b.papel && b.papel !== "admin" || b.ativo === false)) return json({ erro: "Você não pode tirar o próprio acesso de administrador." }, 400);
      const upd: Record<string, unknown> = {};
      if (b.papel) { if (!PAPEIS.includes(b.papel)) return json({ erro: "Perfil inválido." }, 400); upd.papel = b.papel; }
      if (typeof b.ativo === "boolean") upd.ativo = b.ativo;
      if (typeof b.nome === "string") upd.nome = b.nome;
      const { error } = await adm.from("perfis").update(upd).eq("id", b.id);
      if (error) return json({ erro: error.message }, 400);
      return json({ ok: true });
    }
    if (b.acao === "nova-senha") {
      if (!senhaBoa(b.senha)) return json({ erro: "A senha provisória precisa ter pelo menos 8 caracteres." }, 400);
      const { error } = await adm.auth.admin.updateUserById(b.id, { password: b.senha });
      if (error) return json({ erro: error.message }, 400);
      await adm.from("perfis").update({ trocar_senha: true }).eq("id", b.id);
      return json({ ok: true });
    }
    if (b.acao === "excluir") {
      if (b.id === eu.id) return json({ erro: "Você não pode excluir o próprio usuário." }, 400);
      const { data: alvo } = await adm.from("perfis").select("papel").eq("id", b.id).maybeSingle();
      if (alvo?.papel === "admin") {
        const { count } = await adm.from("perfis").select("id", { count: "exact", head: true }).eq("papel", "admin").eq("ativo", true);
        if ((count || 0) <= 1) return json({ erro: "Não é possível excluir o último administrador." }, 400);
      }
      const { error } = await adm.auth.admin.deleteUser(b.id);
      if (error) return json({ erro: error.message }, 400);
      await adm.from("perfis").delete().eq("id", b.id);
      return json({ ok: true });
    }
    return json({ erro: "Ação desconhecida." }, 400);
  } catch (e) {
    return json({ erro: (e as Error).message }, 500);
  }
});
