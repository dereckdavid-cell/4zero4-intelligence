-- Sistema de Fornecedores · Departamento de Materiais (SEA / Grupo 4ZERO4)
create extension if not exists vector with schema extensions;

do $$ begin create type public.papel as enum ('admin','materiais','produtor','leitura'); exception when duplicate_object then null; end $$;

create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  nome text,
  papel public.papel not null default 'leitura',
  ativo boolean not null default true,
  trocar_senha boolean not null default true,
  criado_em timestamptz not null default now()
);

create or replace function public.meu_papel() returns public.papel
language sql stable security definer set search_path = public as $$
  select papel from public.perfis where id = auth.uid() and ativo
$$;

create or replace function public.tem_papel(variadic p public.papel[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() = any(p), false)
$$;

create table if not exists public.fornecedores (
  id text primary key,
  cnpj_num text unique not null,
  nome text not null,
  categorias text[] not null default '{}',
  dados jsonb not null default '{}',
  homologacao jsonb not null default '{"status":"Cadastrado (não homologado)"}',
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid()
);

create table if not exists public.cotacoes (
  id uuid primary key default gen_random_uuid(),
  fornecedor_id text references public.fornecedores(id) on delete set null,
  dados jsonb not null default '{}',
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);

create table if not exists public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  fornecedor_id text not null references public.fornecedores(id) on delete cascade,
  dados jsonb not null default '{}',
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);

create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  fornecedor_id text not null references public.fornecedores(id) on delete cascade,
  dados jsonb not null default '{}',
  validade date,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);

create table if not exists public.conhecimento (
  id uuid primary key default gen_random_uuid(),
  dados jsonb not null default '{}',
  texto text,
  fornecedores text[] not null default '{}',
  embedding extensions.vector(768),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);

create table if not exists public.sugestoes (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null default auth.uid(),
  briefing text not null,
  resultado jsonb not null default '{}',
  feedback jsonb,
  criado_em timestamptz not null default now()
);

create table if not exists public.auditoria (
  id bigint generated always as identity primary key,
  usuario uuid,
  tabela text,
  registro text,
  acao text,
  em timestamptz not null default now()
);

create table if not exists public.config (
  chave text primary key,
  valor jsonb not null
);

-- auditoria automática
create or replace function public.registrar_auditoria() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.auditoria(usuario, tabela, registro, acao)
  values (auth.uid(), tg_table_name, coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id',''), tg_op);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['fornecedores','cotacoes','avaliacoes','documentos','conhecimento','perfis'] loop
    execute format('drop trigger if exists aud_%1$s on public.%1$s; create trigger aud_%1$s after insert or update or delete on public.%1$s for each row execute function public.registrar_auditoria();', t);
  end loop;
end $$;

create or replace function public.tocar_atualizado() returns trigger language plpgsql as $$
begin new.atualizado_em := now(); new.atualizado_por := auth.uid(); return new; end $$;
drop trigger if exists toca_fornecedor on public.fornecedores;
create trigger toca_fornecedor before update on public.fornecedores for each row execute function public.tocar_atualizado();

-- RLS
alter table public.perfis enable row level security;
alter table public.fornecedores enable row level security;
alter table public.cotacoes enable row level security;
alter table public.avaliacoes enable row level security;
alter table public.documentos enable row level security;
alter table public.conhecimento enable row level security;
alter table public.sugestoes enable row level security;
alter table public.auditoria enable row level security;
alter table public.config enable row level security;

-- perfis: cada um lê o seu; admin lê e altera todos; o próprio usuário só pode desligar o aviso de troca de senha
create policy perfis_ler on public.perfis for select to authenticated using (id = auth.uid() or public.tem_papel('admin'));
create policy perfis_admin on public.perfis for update to authenticated using (public.tem_papel('admin')) with check (public.tem_papel('admin'));
create policy perfis_admin_del on public.perfis for delete to authenticated using (public.tem_papel('admin'));

-- fornecedores: todos os perfis ativos leem; materiais e admin gravam; só admin apaga
create policy forn_ler on public.fornecedores for select to authenticated using (public.meu_papel() is not null);
create policy forn_inserir on public.fornecedores for insert to authenticated with check (public.tem_papel('admin','materiais'));
create policy forn_alterar on public.fornecedores for update to authenticated using (public.tem_papel('admin','materiais')) with check (public.tem_papel('admin','materiais'));
create policy forn_apagar on public.fornecedores for delete to authenticated using (public.tem_papel('admin'));

-- cotações: só materiais e admin (valores)
create policy cot_tudo on public.cotacoes for all to authenticated using (public.tem_papel('admin','materiais')) with check (public.tem_papel('admin','materiais'));

-- avaliações: produtor, materiais e admin leem e registram; apagar só materiais e admin
create policy aval_ler on public.avaliacoes for select to authenticated using (public.tem_papel('admin','materiais','produtor'));
create policy aval_inserir on public.avaliacoes for insert to authenticated with check (public.tem_papel('admin','materiais','produtor'));
create policy aval_apagar on public.avaliacoes for delete to authenticated using (public.tem_papel('admin','materiais'));

-- documentos: produtor lê; materiais e admin gravam
create policy doc_ler on public.documentos for select to authenticated using (public.tem_papel('admin','materiais','produtor'));
create policy doc_gravar on public.documentos for insert to authenticated with check (public.tem_papel('admin','materiais'));
create policy doc_apagar on public.documentos for delete to authenticated using (public.tem_papel('admin','materiais'));

-- conhecimento: materiais e admin (pode conter valores e briefings de clientes)
create policy con_tudo on public.conhecimento for all to authenticated using (public.tem_papel('admin','materiais')) with check (public.tem_papel('admin','materiais'));

-- sugestões: cada um vê as suas; materiais e admin veem todas; cada um dá feedback nas suas
create policy sug_ler on public.sugestoes for select to authenticated using (usuario = auth.uid() or public.tem_papel('admin','materiais'));
create policy sug_feedback on public.sugestoes for update to authenticated using (usuario = auth.uid()) with check (usuario = auth.uid());

-- auditoria: só admin lê
create policy aud_ler on public.auditoria for select to authenticated using (public.tem_papel('admin'));

-- config: todos leem; admin grava
create policy cfg_ler on public.config for select to authenticated using (public.meu_papel() is not null);
create policy cfg_gravar on public.config for all to authenticated using (public.tem_papel('admin')) with check (public.tem_papel('admin'));
create policy cfg_sync on public.config for insert to authenticated with check (chave = 'sync_forms' and public.tem_papel('admin','materiais'));
create policy cfg_sync_upd on public.config for update to authenticated using (chave = 'sync_forms' and public.tem_papel('admin','materiais')) with check (chave = 'sync_forms' and public.tem_papel('admin','materiais'));

-- o usuário marca que já trocou a senha (única coluna que pode mudar no próprio perfil)
create or replace function public.senha_trocada() returns void
language sql security definer set search_path = public as $$
  update public.perfis set trocar_senha = false where id = auth.uid()
$$;
revoke all on function public.senha_trocada() from public, anon;
grant execute on function public.senha_trocada() to authenticated;

-- busca semântica na base de ensino (usada pelas funções de IA com a chave de serviço)
create or replace function public.buscar_conhecimento(q extensions.vector(768), n int default 8)
returns table(id uuid, dados jsonb, fornecedores text[], similaridade float)
language sql stable set search_path = public, extensions as $$
  select c.id, c.dados, c.fornecedores, 1 - (c.embedding <=> q) as similaridade
  from public.conhecimento c
  where c.embedding is not null
  order by c.embedding <=> q
  limit n
$$;
revoke all on function public.buscar_conhecimento(extensions.vector, int) from public, anon, authenticated;

alter table public.sugestoes add column if not exists embedding extensions.vector(768);
create or replace function public.buscar_sugestoes(q extensions.vector(768), n int default 6)
returns table(id uuid, briefing text, feedback jsonb, similaridade float)
language sql stable set search_path = public, extensions as $$
  select s.id, s.briefing, s.feedback, 1 - (s.embedding <=> q)
  from public.sugestoes s
  where s.embedding is not null and s.feedback is not null
  order by s.embedding <=> q
  limit n
$$;
revoke all on function public.buscar_sugestoes(extensions.vector, int) from public, anon, authenticated;

create index if not exists idx_aval_forn on public.avaliacoes(fornecedor_id);
create index if not exists idx_doc_forn on public.documentos(fornecedor_id);
create index if not exists idx_cot_forn on public.cotacoes(fornecedor_id);
create index if not exists idx_sug_usuario on public.sugestoes(usuario);

insert into public.config(chave, valor) values
  ('homologacao', '{"pesos":{"cap":0.20,"qua":0.25,"pra":0.20,"cus":0.15,"est":0.10,"ate":0.10},"cortes":{"A":8,"B":6}}'),
  ('ia', '{"modelo":"gemini-3.5-flash-lite","embedding":"gemini-embedding-001"}')
on conflict (chave) do nothing;
