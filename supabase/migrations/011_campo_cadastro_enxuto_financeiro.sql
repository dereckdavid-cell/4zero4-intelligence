-- 011 · Cadastro enxuto do promotor (sem CPF/documentos) + financeiro de notas fiscais
-- Aditivo: não remove colunas existentes; só passa a não exigi-las.

-- ---------- Promotor: identificação por contato ----------
alter table public.campo_promotores add column if not exists contato_num text;
create unique index if not exists campo_promotores_contato on public.campo_promotores(contato_num) where contato_num is not null;
create unique index if not exists campo_promotores_email on public.campo_promotores(lower(email)) where email is not null and email <> '';
alter table public.campo_promotores add column if not exists cnpj_num text check (cnpj_num is null or cnpj_num ~ '^\d{14}$');

-- ---------- Nível financeiro ----------
alter table public.campo_acessos drop constraint if exists campo_acessos_nivel_check;
alter table public.campo_acessos add constraint campo_acessos_nivel_check check (nivel in ('gestor','operador','financeiro','leitura'));

create or replace function public.campo_nivel()
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from perfis where id = auth.uid() and ativo and papel = 'admin') then 'gestor'
    else coalesce(
      (select a.nivel from campo_acessos a join perfis p on p.id = a.perfil_id where a.perfil_id = auth.uid() and p.ativo),
      (select 'financeiro' from perfis where id = auth.uid() and ativo and papel = 'financeiro'))
  end
$$;
revoke execute on function public.campo_nivel() from public, anon;
grant execute on function public.campo_nivel() to authenticated;

-- financeiro lê tudo do módulo
do $$ declare t text; begin
  foreach t in array array['campo_pracas','campo_jobs','campo_skus','campo_pdvs','campo_promotores','campo_convites',
    'campo_promotor_jobs','campo_documentos','campo_diarias','campo_checkins','campo_vendas','campo_brindes_mov',
    'campo_ocorrencias','campo_fotos'] loop
    execute format('drop policy if exists campo_ler on public.%I', t);
    execute format($p$create policy campo_ler on public.%I for select to authenticated using (public.campo_pode('gestor','operador','financeiro','leitura'))$p$, t);
  end loop;
end $$;
drop policy if exists campo_ler on public.campo_promotor_pagamento;
create policy campo_ler on public.campo_promotor_pagamento for select to authenticated using (public.campo_pode('gestor','financeiro'));

drop policy if exists campo_storage_ler on storage.objects;
create policy campo_storage_ler on storage.objects for select to authenticated
  using (bucket_id = 'campo' and public.campo_pode('gestor','operador','financeiro','leitura'));

-- ---------- Valor da diária ----------
alter table public.campo_jobs add column if not exists valor_diaria numeric(10,2);
alter table public.campo_diarias add column if not exists valor numeric(10,2);   -- vazio = valor do job

-- ---------- Dados da SEA para emissão das notas (tomador) ----------
create table if not exists public.campo_config (
  chave text primary key,
  valor jsonb not null default '{}',
  atualizado_em timestamptz not null default now()
);
alter table public.campo_config enable row level security;
drop policy if exists campo_ler on public.campo_config;
drop policy if exists campo_editar on public.campo_config;
create policy campo_ler on public.campo_config for select to authenticated using (public.campo_pode('gestor','operador','financeiro','leitura'));
create policy campo_editar on public.campo_config for all to authenticated using (public.campo_pode('gestor','financeiro')) with check (public.campo_pode('gestor','financeiro'));
insert into public.campo_config(chave, valor) values ('nf', jsonb_build_object(
  'razao_social', '', 'cnpj', '', 'endereco', '', 'email_nf', '',
  'descricao_servico', 'Prestação de serviço de promoção em ponto de venda',
  'dia_limite_emissao', 20,
  'instrucoes', 'Emita a nota em nome da SEA com os dados abaixo, dentro do período indicado, e envie o PDF pelo seu link.'
)) on conflict (chave) do nothing;

-- ---------- Solicitações de nota fiscal ----------
create table if not exists public.campo_nf (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.campo_jobs(id) on delete cascade,
  promotor_id uuid not null references public.campo_promotores(id) on delete cascade,
  diarias int not null default 0,
  valor numeric(12,2) not null default 0,
  emitir_de date not null,
  emitir_ate date not null,
  status text not null default 'Solicitada'
    check (status in ('Solicitada','NF enviada','Aprovada','Recusada','Paga','Cancelada')),
  solicitada_em timestamptz,
  lembrete_em timestamptz,
  nf_arquivo text,
  nf_numero text,
  nf_emissao date,
  nf_valor numeric(12,2),
  nf_enviada_em timestamptz,
  conferida_por uuid,
  conferida_em timestamptz,
  motivo_recusa text,
  pago_em date,
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
alter table public.campo_diarias add column if not exists nf_id uuid references public.campo_nf(id) on delete set null;

alter table public.campo_nf enable row level security;
drop policy if exists campo_ler on public.campo_nf;
drop policy if exists campo_editar on public.campo_nf;
create policy campo_ler on public.campo_nf for select to authenticated using (public.campo_pode('gestor','operador','financeiro','leitura'));
create policy campo_editar on public.campo_nf for all to authenticated using (public.campo_pode('gestor','financeiro')) with check (public.campo_pode('gestor','financeiro'));
drop trigger if exists auditoria on public.campo_nf;
create trigger auditoria after insert or update or delete on public.campo_nf for each row execute function public.registrar_auditoria();

-- Previsão de pagamento pela data de emissão (janelas do financeiro):
-- emitida 1–7 → dia 21 · 8–14 → dia 28 · 15–20 → dia 14 do mês seguinte · depois do dia 20 → fora da janela
create or replace function public.campo_previsao_pagamento(emissao date)
returns date language sql immutable set search_path = public as $$
  select case
    when emissao is null then null
    when extract(day from emissao) <= 7 then date_trunc('month', emissao)::date + 20
    when extract(day from emissao) <= 14 then date_trunc('month', emissao)::date + 27
    when extract(day from emissao) <= 20 then (date_trunc('month', emissao) + interval '1 month')::date + 13
    else null end
$$;

-- Gera uma solicitação por promotor com as diárias realizadas ainda sem nota
create or replace function public.campo_gerar_nf(p_job uuid, p_de date, p_ate date)
returns int language plpgsql security definer set search_path = public as $$
declare n int := 0; r record; novo uuid;
begin
  if not public.campo_pode('gestor','financeiro') then raise exception 'Sem permissão para gerar solicitações de nota.'; end if;
  if p_ate < p_de then raise exception 'Período de emissão inválido.'; end if;
  for r in
    select d.promotor_id, count(*) qtd, sum(coalesce(d.valor, j.valor_diaria, 0)) total, array_agg(d.id) ids
      from campo_diarias d join campo_jobs j on j.id = d.job_id
     where d.job_id = p_job and d.status = 'Realizada' and d.promotor_id is not null and d.nf_id is null
     group by d.promotor_id
  loop
    insert into campo_nf(job_id, promotor_id, diarias, valor, emitir_de, emitir_ate, status, solicitada_em)
    values (p_job, r.promotor_id, r.qtd, r.total, p_de, p_ate, 'Solicitada', now()) returning id into novo;
    update campo_diarias set nf_id = novo where id = any(r.ids);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.campo_gerar_nf(uuid, date, date) from public, anon;
grant execute on function public.campo_gerar_nf(uuid, date, date) to authenticated;
revoke execute on function public.campo_previsao_pagamento(date) from public, anon;
grant execute on function public.campo_previsao_pagamento(date) to authenticated;

create or replace view public.campo_v_nf with (security_invoker = true) as
select n.*, p.nome as promotor, p.whatsapp, p.email, p.acesso_token, p.cnpj_num,
       j.codigo as job_codigo, j.nome as job_nome, j.cliente,
       public.campo_previsao_pagamento(n.nf_emissao) as previsao_pagamento,
       case
         when n.status = 'Solicitada' and current_date > n.emitir_ate then 'Prazo de emissão vencido'
         when n.status in ('NF enviada','Aprovada') and n.nf_emissao is not null and (n.nf_emissao < n.emitir_de or n.nf_emissao > n.emitir_ate) then 'Emitida fora do período'
         when n.status in ('NF enviada','Aprovada') and n.nf_valor is not null and n.nf_valor <> n.valor then 'Valor diferente do solicitado'
         else null end as alerta
from campo_nf n
join campo_promotores p on p.id = n.promotor_id
join campo_jobs j on j.id = n.job_id;
grant select on public.campo_v_nf to authenticated;
revoke all on public.campo_v_nf from anon;
