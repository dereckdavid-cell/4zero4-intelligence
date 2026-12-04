-- Projetos (planilhas SEA): cabeçalho + linhas em jsonb. Valores de venda: só Materiais e Administrador.
create table if not exists public.projetos (
  id uuid primary key default gen_random_uuid(),
  job text default '',
  cliente text default '',
  projeto text default '',
  status text not null default 'Aprovado' check (status in ('Apresentado','Aprovado','Executado','Reprovado')),
  dados jsonb not null default '{}'::jsonb,   -- praça, período, equipe, honorário, impostos, totais, data de apresentação
  itens jsonb not null default '[]'::jsonb,   -- linhas da planilha
  arquivo text,                               -- caminho no Storage (bucket arquivos)
  arquivo_nome text,
  criado_por uuid references auth.users(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.projetos enable row level security;
drop policy if exists proj_tudo on public.projetos;
create policy proj_tudo on public.projetos for all to authenticated
  using (public.tem_papel('admin','materiais')) with check (public.tem_papel('admin','materiais'));
create index if not exists idx_proj_cliente on public.projetos(cliente);
drop trigger if exists aud_projetos on public.projetos;
create trigger aud_projetos after insert or update or delete on public.projetos for each row execute function public.registrar_auditoria();

-- Arquivos originais (planilhas, orçamentos, anexos do ensino)
insert into storage.buckets (id, name, public, file_size_limit)
values ('arquivos', 'arquivos', false, 26214400)
on conflict (id) do nothing;
drop policy if exists arq_ler on storage.objects;
drop policy if exists arq_gravar on storage.objects;
drop policy if exists arq_apagar on storage.objects;
create policy arq_ler on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and public.tem_papel('admin','materiais'));
create policy arq_gravar on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and public.tem_papel('admin','materiais'));
create policy arq_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'arquivos' and public.tem_papel('admin','materiais'));
