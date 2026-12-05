-- =====================================================================
-- 007 · Módulo CAMPO (ações de campo / promotores / portal do cliente)
-- Aditivo: só cria objetos novos com prefixo campo_. Não altera tabelas,
-- enums ou políticas existentes do sistema de fornecedores.
-- =====================================================================

-- ---------- Permissões do time SEA no módulo ----------
-- admin (perfis.papel) = gestor automático. Demais usuários ganham nível aqui.
create table if not exists public.campo_acessos (
  perfil_id uuid primary key references public.perfis(id) on delete cascade,
  nivel text not null check (nivel in ('gestor','operador','leitura')),
  pracas text[] not null default '{}',          -- vazio = todas as praças
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);

create or replace function public.campo_nivel()
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from perfis where id = auth.uid() and ativo and papel = 'admin') then 'gestor'
    else (select a.nivel from campo_acessos a join perfis p on p.id = a.perfil_id
          where a.perfil_id = auth.uid() and p.ativo)
  end
$$;

create or replace function public.campo_pode(variadic niveis text[])
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.campo_nivel() = any(niveis), false)
$$;

-- ---------- Cadastros base ----------
create table if not exists public.campo_pracas (
  id smallserial primary key,
  nome text not null unique,
  uf char(2) not null
);
insert into public.campo_pracas(nome, uf) values
 ('São Paulo','SP'),('Rio de Janeiro','RJ'),('Belo Horizonte','MG'),('Porto Alegre','RS'),
 ('Goiânia','GO'),('Recife','PE'),('Salvador','BA')
on conflict (nome) do nothing;

create table if not exists public.campo_jobs (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,                  -- ex.: AMSTEL-CG-ON
  cliente text not null,
  marca text,
  nome text not null,
  canal text not null default 'ON' check (canal in ('ON','OFF')),
  mecanica text,                                -- texto da dinâmica
  regra_qtd int not null default 2 check (regra_qtd > 0),   -- unidades por brinde
  brinde text,
  inicio date, fim date,
  meta_brindes int,
  portal_token text unique default encode(extensions.gen_random_bytes(16),'hex'),
  status text not null default 'Ativo' check (status in ('Planejamento','Ativo','Encerrado','Cancelado')),
  projeto_id uuid references public.projetos(id) on delete set null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);

create table if not exists public.campo_skus (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.campo_jobs(id) on delete cascade,
  nome text not null,
  conta_brinde boolean not null default true,   -- entra na regra do brinde?
  ordem smallint not null default 0,
  unique (job_id, nome)
);

create table if not exists public.campo_pdvs (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  endereco text,
  bairro text,
  praca_id smallint references public.campo_pracas(id),
  lat double precision, lng double precision,
  canal text not null default 'ON' check (canal in ('ON','OFF')),
  rede text,
  criado_em timestamptz not null default now(),
  unique (nome, endereco)
);

-- ---------- Promotores e convites ----------
create table if not exists public.campo_promotores (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cpf_num text unique check (cpf_num ~ '^\d{11}$'),
  nascimento date,
  whatsapp text,
  email text,
  cidade text,
  praca_id smallint references public.campo_pracas(id),
  camiseta text,
  disponibilidade jsonb not null default '{}',
  aceites jsonb not null default '{}',
  status text not null default 'Em análise'
    check (status in ('Em análise','Documento pendente','Aprovado','Reprovado','Inativo')),
  acesso_token text unique default encode(extensions.gen_random_bytes(16),'hex'),  -- link pessoal do app
  aprovado_por uuid, aprovado_em timestamptz,
  criado_em timestamptz not null default now()
);

-- dados de pagamento separados (só gestor lê)
create table if not exists public.campo_promotor_pagamento (
  promotor_id uuid primary key references public.campo_promotores(id) on delete cascade,
  pix text,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.campo_convites (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default encode(extensions.gen_random_bytes(16),'hex'),
  job_id uuid references public.campo_jobs(id) on delete set null,
  nome text not null,
  whatsapp text,
  email text,
  praca_id smallint references public.campo_pracas(id),
  status text not null default 'Criado' check (status in ('Criado','Preenchendo','Enviado','Cancelado')),
  etapa int not null default 0,
  rascunho jsonb not null default '{}',
  promotor_id uuid references public.campo_promotores(id) on delete set null,
  expira_em timestamptz not null default now() + interval '15 days',
  aberto_em timestamptz, enviado_em timestamptz,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);

create table if not exists public.campo_promotor_jobs (
  promotor_id uuid references public.campo_promotores(id) on delete cascade,
  job_id uuid references public.campo_jobs(id) on delete cascade,
  primary key (promotor_id, job_id)
);

create table if not exists public.campo_documentos (
  id uuid primary key default gen_random_uuid(),
  promotor_id uuid not null references public.campo_promotores(id) on delete cascade,
  tipo text not null,
  arquivo text not null,
  situacao text not null default 'A conferir' check (situacao in ('A conferir','OK','Recusado')),
  criado_em timestamptz not null default now()
);

-- ---------- Diárias (cada ação agendada) ----------
create table if not exists public.campo_diarias (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,                  -- ex.: ON001
  job_id uuid not null references public.campo_jobs(id) on delete cascade,
  pdv_id uuid references public.campo_pdvs(id),
  data date,
  hora_inicio time,
  promotor_id uuid references public.campo_promotores(id) on delete set null,
  regra_qtd int,                                -- mecânica aplicada (null = a do job)
  saldo_inicial int not null default 0 check (saldo_inicial >= 0),
  status text not null default 'Agendada'
    check (status in ('Agendada','Em andamento','Realizada','Bar fechado','Sem produto','Remarcada','Cancelada')),
  origem text not null default 'Cronograma SEA',
  obs text,
  enviado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists campo_diarias_pdv_data on public.campo_diarias(job_id, pdv_id, data)
  where status not in ('Cancelada','Remarcada') and pdv_id is not null and data is not null;

create table if not exists public.campo_checkins (
  diaria_id uuid primary key references public.campo_diarias(id) on delete cascade,
  em timestamptz not null default now(),
  lat double precision, lng double precision,
  distancia_m int,
  foto text
);

create table if not exists public.campo_vendas (
  diaria_id uuid references public.campo_diarias(id) on delete cascade,
  sku_id uuid references public.campo_skus(id) on delete cascade,
  qtd int not null default 0 check (qtd >= 0),
  primary key (diaria_id, sku_id)
);

-- Movimentação de brindes: o saldo é calculado, nunca digitado
create table if not exists public.campo_brindes_mov (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.campo_jobs(id) on delete cascade,
  diaria_id uuid references public.campo_diarias(id) on delete cascade,
  tipo text not null check (tipo in ('Reposição','Entrega direta no PDV','Entregue ao consumidor','Devolução','Ajuste')),
  qtd int not null check (qtd <> 0),
  responsavel text,
  obs text,
  em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);

create table if not exists public.campo_ocorrencias (
  id uuid primary key default gen_random_uuid(),
  diaria_id uuid not null references public.campo_diarias(id) on delete cascade,
  tipo text not null default 'Observação',
  texto text not null,
  em timestamptz not null default now()
);

create table if not exists public.campo_fotos (
  id uuid primary key default gen_random_uuid(),
  diaria_id uuid not null references public.campo_diarias(id) on delete cascade,
  tipo text not null default 'Ativação' check (tipo in ('Check-in','Ativação')),
  arquivo text not null,
  em timestamptz not null default now()
);

-- ---------- Regras automáticas ----------
-- Brindes entregues não podem passar do saldo da diária
create or replace function public.campo_checar_saldo()
returns trigger language plpgsql security definer set search_path = public as $$
declare s int;
begin
  if new.diaria_id is null then return new; end if;
  select d.saldo_inicial + coalesce(sum(case when m.tipo in ('Entregue ao consumidor','Devolução') then -abs(m.qtd)
                                             else m.qtd end), 0)
    into s
    from campo_diarias d left join campo_brindes_mov m on m.diaria_id = d.id and m.id <> new.id
   where d.id = new.diaria_id group by d.saldo_inicial;
  if new.tipo in ('Entregue ao consumidor','Devolução') and abs(new.qtd) > coalesce(s,0) then
    raise exception 'Brindes acima do saldo da diária (saldo atual: %). Registre a reposição antes.', coalesce(s,0);
  end if;
  return new;
end $$;
drop trigger if exists campo_checar_saldo on public.campo_brindes_mov;
create trigger campo_checar_saldo before insert or update on public.campo_brindes_mov
  for each row execute function public.campo_checar_saldo();

create or replace function public.campo_tocar()
returns trigger language plpgsql set search_path = public as $$ begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists campo_tocar on public.campo_diarias;
create trigger campo_tocar before update on public.campo_diarias for each row execute function public.campo_tocar();

-- auditoria (mesma do sistema de fornecedores)
do $$ declare t text; begin
  foreach t in array array['campo_jobs','campo_pdvs','campo_promotores','campo_convites','campo_diarias','campo_brindes_mov','campo_acessos'] loop
    execute format('drop trigger if exists auditoria on public.%I', t);
    execute format('create trigger auditoria after insert or update or delete on public.%I for each row execute function public.registrar_auditoria()', t);
  end loop;
end $$;

-- ---------- Visões de leitura ----------
create or replace view public.campo_v_diarias with (security_invoker = true) as
select d.id, d.codigo, d.job_id, j.codigo as job_codigo, d.data, d.hora_inicio, d.status, d.origem, d.obs,
       p.id as pdv_id, p.nome as pdv, p.endereco, pr.nome as praca, pr.uf,
       d.promotor_id, pm.nome as promotor,
       coalesce(d.regra_qtd, j.regra_qtd) as regra_qtd,
       d.saldo_inicial,
       coalesce(v.total, 0) as vendas_total,
       coalesce(v.base, 0) as vendas_base,
       coalesce(b.entregues, 0) as brindes_entregues,
       coalesce(b.reposicoes, 0) as reposicoes,
       d.saldo_inicial + coalesce(b.reposicoes,0) - coalesce(b.entregues,0) - coalesce(b.devolvidos,0) as saldo_atual,
       c.em as checkin_em, c.distancia_m,
       (select count(*) from campo_fotos f where f.diaria_id = d.id) as fotos,
       d.enviado_em,
       -- alertas
       case
         when d.status in ('Agendada') and d.data < current_date then 'Sem lançamento'
         when d.promotor_id is null and d.status = 'Agendada' then 'Sem promotor'
         when d.status = 'Realizada' and coalesce(b.entregues,0) > floor(coalesce(v.base,0)::numeric / coalesce(d.regra_qtd, j.regra_qtd)) then 'Brindes acima da mecânica'
         when d.status = 'Realizada' and c.em is null then 'Sem check-in'
         else null end as alerta
from campo_diarias d
join campo_jobs j on j.id = d.job_id
left join campo_pdvs p on p.id = d.pdv_id
left join campo_pracas pr on pr.id = p.praca_id
left join campo_promotores pm on pm.id = d.promotor_id
left join campo_checkins c on c.diaria_id = d.id
left join lateral (select sum(cv.qtd) total, sum(cv.qtd) filter (where s.conta_brinde) base
                   from campo_vendas cv join campo_skus s on s.id = cv.sku_id where cv.diaria_id = d.id) v on true
left join lateral (select sum(abs(qtd)) filter (where tipo = 'Entregue ao consumidor') entregues,
                          sum(qtd) filter (where tipo in ('Reposição','Entrega direta no PDV','Ajuste')) reposicoes,
                          sum(abs(qtd)) filter (where tipo = 'Devolução') devolvidos
                   from campo_brindes_mov m where m.diaria_id = d.id) b on true;

create or replace view public.campo_v_jobs with (security_invoker = true) as
select j.id, j.codigo, j.cliente, j.marca, j.nome, j.canal, j.mecanica, j.regra_qtd, j.brinde, j.inicio, j.fim,
       j.meta_brindes, j.status,
       count(d.id) filter (where d.status <> 'Cancelada') as diarias_previstas,
       count(d.id) filter (where d.status = 'Realizada') as diarias_realizadas,
       count(distinct d.pdv_id) filter (where d.status = 'Realizada') as pdvs_visitados,
       coalesce(sum(d.vendas_total),0) as vendas_total,
       coalesce(sum(d.brindes_entregues),0) as brindes_entregues,
       coalesce(sum(d.saldo_inicial + d.reposicoes),0) as brindes_enviados,
       count(d.id) filter (where d.alerta is not null) as alertas
from campo_jobs j left join campo_v_diarias d on d.job_id = j.id
group by j.id;

-- ---------- RLS ----------
do $$ declare t text; begin
  foreach t in array array['campo_acessos','campo_pracas','campo_jobs','campo_skus','campo_pdvs','campo_promotores',
    'campo_promotor_pagamento','campo_convites','campo_promotor_jobs','campo_documentos','campo_diarias','campo_checkins',
    'campo_vendas','campo_brindes_mov','campo_ocorrencias','campo_fotos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists campo_ler on public.%I', t);
    execute format('drop policy if exists campo_editar on public.%I', t);
  end loop;
end $$;

-- leitura para qualquer nível; edição para gestor e operador
do $$ declare t text; begin
  foreach t in array array['campo_pracas','campo_jobs','campo_skus','campo_pdvs','campo_promotores','campo_convites',
    'campo_promotor_jobs','campo_documentos','campo_diarias','campo_checkins','campo_vendas','campo_brindes_mov',
    'campo_ocorrencias','campo_fotos'] loop
    execute format($p$create policy campo_ler on public.%I for select to authenticated using (public.campo_pode('gestor','operador','leitura'))$p$, t);
    execute format($p$create policy campo_editar on public.%I for all to authenticated using (public.campo_pode('gestor','operador')) with check (public.campo_pode('gestor','operador'))$p$, t);
  end loop;
end $$;

-- pagamento e acessos: só gestor
create policy campo_ler on public.campo_promotor_pagamento for select to authenticated using (public.campo_pode('gestor'));
create policy campo_editar on public.campo_promotor_pagamento for all to authenticated using (public.campo_pode('gestor')) with check (public.campo_pode('gestor'));
create policy campo_ler on public.campo_acessos for select to authenticated using (perfil_id = auth.uid() or public.campo_pode('gestor'));
create policy campo_editar on public.campo_acessos for all to authenticated using (public.campo_pode('gestor')) with check (public.campo_pode('gestor'));

grant select on public.campo_v_diarias, public.campo_v_jobs to authenticated;
revoke all on public.campo_v_diarias, public.campo_v_jobs from anon;

-- ---------- Storage: fotos e documentos (privado) ----------
insert into storage.buckets (id, name, public) values ('campo','campo', false) on conflict (id) do nothing;
drop policy if exists campo_storage_ler on storage.objects;
create policy campo_storage_ler on storage.objects for select to authenticated
  using (bucket_id = 'campo' and public.campo_pode('gestor','operador','leitura'));
drop policy if exists campo_storage_editar on storage.objects;
create policy campo_storage_editar on storage.objects for all to authenticated
  using (bucket_id = 'campo' and public.campo_pode('gestor','operador'))
  with check (bucket_id = 'campo' and public.campo_pode('gestor','operador'));
