-- Portal de cadastro do fornecedor, fila de homologação e dados de pagamento
-- Perfis: Pré-produção tem as mesmas permissões de Materiais, menos a aprovação final.
--         Financeiro vê o cadastro e os dados de pagamento (e confere a conta).

-- 1. Pré-produção conta como Materiais nas regras existentes
create or replace function public.tem_papel(variadic p public.papel[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() = any(p) or (public.meu_papel() = 'pre_producao' and 'materiais' = any(p)), false)
$$;

-- 2. Financeiro lê os documentos (cartão CNPJ)
drop policy if exists doc_ler on public.documentos;
create policy doc_ler on public.documentos for select to authenticated
  using (public.tem_papel('admin','materiais','produtor','financeiro'));

-- 3. Convites (link exclusivo para cada fornecedor)
create table if not exists public.convites (
  id uuid primary key default gen_random_uuid(),
  token text unique not null default replace(gen_random_uuid()::text, '-', ''),
  empresa text not null default '',
  contato text not null default '',
  tipo text check (tipo in ('producao','logistica','casting')),
  status text not null default 'Convidado' check (status in ('Convidado','Preenchendo','Enviado','Cancelado')),
  etapa int not null default 0,
  rascunho jsonb not null default '{}'::jsonb,          -- respostas parciais (sem dados bancários)
  fornecedor_id text references public.fornecedores(id) on delete set null,
  expira_em timestamptz not null default now() + interval '15 days',
  aberto_em timestamptz,
  enviado_em timestamptz,
  criado_por uuid default auth.uid() references auth.users(id) on delete set null,
  criado_em timestamptz not null default now()
);
alter table public.convites enable row level security;
drop policy if exists conv_tudo on public.convites;
create policy conv_tudo on public.convites for all to authenticated
  using (public.tem_papel('admin','materiais')) with check (public.tem_papel('admin','materiais'));
drop policy if exists conv_ler_fin on public.convites;
create policy conv_ler_fin on public.convites for select to authenticated using (public.tem_papel('financeiro'));
drop trigger if exists aud_convites on public.convites;
create trigger aud_convites after insert or update or delete on public.convites for each row execute function public.registrar_auditoria();

-- 4. Dados bancários: só Administrador e Financeiro
create table if not exists public.dados_bancarios (
  fornecedor_id text primary key references public.fornecedores(id) on delete cascade,
  banco text not null default '',
  agencia text not null default '',
  conta text not null default '',
  tipo_conta text not null default '',
  pix text not null default '',
  titular text not null default '',
  titular_cnpj text not null default '',
  comprovante text,                                       -- caminho no bucket "financeiro"
  comprovante_nome text,
  situacao text not null default 'A conferir' check (situacao in ('A conferir','Conferido','Divergente')),
  obs text not null default '',
  conferido_por uuid references auth.users(id) on delete set null,
  conferido_em timestamptz,
  atualizado_em timestamptz not null default now()
);
alter table public.dados_bancarios enable row level security;
drop policy if exists banco_ler on public.dados_bancarios;
create policy banco_ler on public.dados_bancarios for select to authenticated using (public.tem_papel('admin','financeiro'));
drop policy if exists banco_alterar on public.dados_bancarios;
create policy banco_alterar on public.dados_bancarios for update to authenticated
  using (public.tem_papel('admin','financeiro')) with check (public.tem_papel('admin','financeiro'));
drop trigger if exists aud_dados_bancarios on public.dados_bancarios;
create trigger aud_dados_bancarios after insert or update or delete on public.dados_bancarios for each row
  execute function public.registrar_auditoria();

-- 5. Conferência da conta pelo Financeiro (marca também a etapa na homologação, sem expor os dados)
create or replace function public.conferir_banco(fid text, sit text, observacao text default '')
returns void language plpgsql security definer set search_path = public as $$
declare quem text;
begin
  if not public.tem_papel('admin','financeiro') then raise exception 'Só Administrador ou Financeiro conferem dados bancários.'; end if;
  if sit not in ('Conferido','Divergente','A conferir') then raise exception 'Situação inválida.'; end if;
  select coalesce(nullif(nome,''), email) into quem from public.perfis where id = auth.uid();
  update public.dados_bancarios set situacao = sit, obs = coalesce(observacao,''), conferido_por = auth.uid(), conferido_em = now(), atualizado_em = now()
   where fornecedor_id = fid;
  if not found then raise exception 'Este fornecedor ainda não enviou dados bancários.'; end if;
  perform set_config('app.conferencia_banco', 'sim', true);
  update public.fornecedores
     set homologacao = coalesce(homologacao,'{}'::jsonb) || jsonb_build_object('etapas',
         coalesce(homologacao->'etapas','{}'::jsonb) || jsonb_build_object('banco',
           jsonb_build_object('situacao', sit, 'por', quem, 'em', to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM-DD'), 'obs', coalesce(observacao,''))))
   where id = fid;
end $$;
revoke all on function public.conferir_banco(text, text, text) from public, anon;
grant execute on function public.conferir_banco(text, text, text) to authenticated;

-- 6. Aprovação final só por Administrador ou Materiais; etapa bancária só pelo Financeiro
create or replace function public.proteger_aprovacao() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  st text := new.homologacao->>'status';
  ant text := case when tg_op = 'UPDATE' then old.homologacao->>'status' end;
  papel text := coalesce(public.meu_papel()::text, '');
begin
  if auth.uid() is null then return new; end if;  -- funções do sistema (portal do fornecedor)
  if st is distinct from ant and st in ('Homologado','Homologado com ressalvas','Reprovado','Suspenso','Inativo')
     and papel not in ('admin','materiais') then
    raise exception 'Só Administrador ou Materiais podem dar a aprovação final da homologação.';
  end if;
  if tg_op = 'UPDATE' and (new.homologacao->'etapas'->'banco') is distinct from (old.homologacao->'etapas'->'banco')
     and coalesce(current_setting('app.conferencia_banco', true),'') <> 'sim' then
    raise exception 'A conferência bancária é feita pelo Financeiro.';
  end if;
  return new;
end $$;
revoke execute on function public.proteger_aprovacao() from public, anon, authenticated;
drop trigger if exists proteger_aprovacao on public.fornecedores;
create trigger proteger_aprovacao before insert or update on public.fornecedores for each row execute function public.proteger_aprovacao();

-- 7. Arquivos
insert into storage.buckets (id, name, public, file_size_limit)
values ('financeiro', 'financeiro', false, 15728640)
on conflict (id) do nothing;
drop policy if exists fin_ler on storage.objects;
create policy fin_ler on storage.objects for select to authenticated
  using (bucket_id = 'financeiro' and public.tem_papel('admin','financeiro'));
drop policy if exists arq_ler_forn_fin on storage.objects;
create policy arq_ler_forn_fin on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and name like 'fornecedores/%' and public.tem_papel('financeiro'));

create index if not exists idx_conv_status on public.convites(status);
