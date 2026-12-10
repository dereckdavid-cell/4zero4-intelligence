-- Campo: modelo de operação por ação.
--   vendas_pdv : ação de vendas em bar/PDV (ex.: Amstel) — diárias, SKUs, brindes por regra.
--   visitas    : ativação em empresas (ex.: TotalPass) — pacotes de diárias contratadas, visitas com equipe,
--                registro da visita (atendidos, cadastros, brindes, fotos, vídeo, relatório),
--                estoque de brindes/materiais, logística e orçamentos.

alter table campo_jobs add column if not exists modelo text not null default 'vendas_pdv';
alter table campo_jobs drop constraint if exists campo_jobs_modelo_check;
alter table campo_jobs add constraint campo_jobs_modelo_check check (modelo in ('vendas_pdv', 'visitas'));
alter table campo_jobs add column if not exists premissas jsonb not null default '{}'::jsonb;
alter table campo_jobs alter column canal drop not null;
alter table campo_jobs alter column regra_qtd set default 1;
alter table campo_pdvs alter column canal drop not null;

-- Pacotes de diárias contratadas (ex.: Escaláveis, SPC/SPI/RJ, Expansão, Eventos)
create table if not exists campo_pacotes (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references campo_jobs(id) on delete cascade,
  nome text not null,
  contratado integer not null default 0 check (contratado >= 0),
  ordem smallint not null default 0,
  criado_em timestamptz not null default now(),
  unique (job_id, nome)
);

create sequence if not exists campo_visitas_seq;
create table if not exists campo_visitas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default ('V' || lpad(nextval('campo_visitas_seq')::text, 5, '0')),
  job_id uuid not null references campo_jobs(id) on delete cascade,
  pdv_id uuid references campo_pdvs(id),            -- a empresa visitada
  regional text,
  cidade text,
  data date,
  horario text,
  status text not null default 'Agendada'
    check (status in ('Agendada', 'Realizada', 'Cancelada', 'Cancelada CC', 'Nova data')),
  acao text,                                        -- PD (plantão de dúvidas), Eventos...
  tipo text,                                        -- Implantação, Engajamento, Ramp up, Reimplantação
  tema text,
  responsavel text, contato text, email text,       -- contato na empresa
  funcionarios integer,
  obs text,
  fornecedor text, profissional text, orcamento text,
  atendidos integer check (atendidos >= 0),
  cadastros integer check (cadastros >= 0),
  relatorio text,
  video text,                                       -- arquivo no bucket campo
  links jsonb not null default '{}'::jsonb,         -- links externos (fotos/vídeos/relatório no SharePoint)
  registrado_em timestamptz,
  origem text not null default 'Sistema',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists campo_visitas_job_data on campo_visitas (job_id, data);

create table if not exists campo_visita_pacotes (
  visita_id uuid not null references campo_visitas(id) on delete cascade,
  pacote_id uuid not null references campo_pacotes(id) on delete cascade,
  qtd integer not null check (qtd > 0),
  primary key (visita_id, pacote_id)
);

-- Equipe da visita = diárias (cada pessoa é uma diária: entra no app, check-in, nota fiscal)
alter table campo_diarias add column if not exists visita_id uuid references campo_visitas(id) on delete cascade;
alter table campo_diarias add column if not exists funcao text;
alter table campo_diarias add column if not exists equipe_nome text;   -- pessoa ainda sem cadastro (histórico)
alter table campo_diarias add column if not exists pago_em date;
create index if not exists campo_diarias_visita on campo_diarias (visita_id);

-- Brindes e materiais: catálogo por ação e movimentos (entrada, saída por visita, ajuste)
create table if not exists campo_itens (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references campo_jobs(id) on delete cascade,
  nome text not null,
  grupo text,                                       -- ex.: Brinde TP+, Brinde TP Free, Material
  ordem smallint not null default 0,
  unique (job_id, nome)
);
create table if not exists campo_itens_mov (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references campo_jobs(id) on delete cascade,
  item_id uuid not null references campo_itens(id) on delete cascade,
  visita_id uuid references campo_visitas(id) on delete set null,
  data date not null default current_date,
  tipo text not null check (tipo in ('Entrada', 'Saída', 'Ajuste')),
  qtd integer not null check (qtd <> 0),
  local text,                                       -- onde está o estoque (SEA SP, coligada, praça)
  obs text,
  origem text not null default 'Sistema',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists campo_itens_mov_job on campo_itens_mov (job_id, item_id);

-- Logística (envios e quilometragem) com repasse ao cliente
create table if not exists campo_logistica (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references campo_jobs(id) on delete cascade,
  tipo text not null default 'Envio' check (tipo in ('Envio', 'Quilometragem')),
  data_envio date, data_acao date,
  origem text, destino text, material text, modalidade text,
  km numeric,
  custo numeric not null default 0,                 -- custo do fornecedor / reembolso
  pct numeric not null default 0,                   -- taxa sobre o custo (0,40 = 40%)
  orcamento text, pagamento text, obs text,
  origem_dado text not null default 'Sistema',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);

-- Orçamentos aprovados (extras: desafios, profissionais, logística...)
create table if not exists campo_orcamentos (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references campo_jobs(id) on delete cascade,
  codigo text not null,
  descricao text,
  valor_aprovado numeric not null default 0,
  valor_sea numeric not null default 0,
  despesa_real numeric not null default 0,
  status text not null default 'Aprovado',
  criado_em timestamptz not null default now(),
  unique (job_id, codigo)
);

-- Permissões: mesmas regras das outras tabelas do Campo; financeiro também edita logística e orçamentos
do $$
declare t text;
begin
  foreach t in array array['campo_pacotes','campo_visitas','campo_visita_pacotes','campo_itens','campo_itens_mov','campo_logistica','campo_orcamentos'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists campo_ler on %I', t);
    execute format('create policy campo_ler on %I for select to authenticated using (campo_pode(''gestor'',''operador'',''financeiro'',''leitura''))', t);
    execute format('drop policy if exists campo_editar on %I', t);
    if t in ('campo_logistica','campo_orcamentos') then
      execute format('create policy campo_editar on %I for all to authenticated using (campo_pode(''gestor'',''operador'',''financeiro'')) with check (campo_pode(''gestor'',''operador'',''financeiro''))', t);
    else
      execute format('create policy campo_editar on %I for all to authenticated using (campo_pode(''gestor'',''operador'')) with check (campo_pode(''gestor'',''operador''))', t);
    end if;
    execute format('drop trigger if exists auditoria on %I', t);
    execute format('create trigger auditoria after insert or update or delete on %I for each row execute function registrar_auditoria()', t);
  end loop;
end $$;

create or replace function campo_visita_tocar() returns trigger language plpgsql set search_path = public as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists campo_tocar on campo_visitas;
create trigger campo_tocar before update on campo_visitas for each row execute function campo_visita_tocar();

-- Status da equipe acompanha o status da visita
create or replace function campo_visita_status_equipe() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    update campo_diarias set status = case new.status
        when 'Realizada' then 'Realizada' when 'Nova data' then 'Remarcada'
        when 'Agendada' then 'Agendada' else 'Cancelada' end,
      data = new.data
    where visita_id = new.id and (status <> 'Realizada' or new.status <> 'Agendada');
  elsif new.data is distinct from old.data then
    update campo_diarias set data = new.data where visita_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists campo_status_equipe on campo_visitas;
create trigger campo_status_equipe after update on campo_visitas for each row execute function campo_visita_status_equipe();

-- Visões
create or replace view campo_v_pacotes with (security_invoker = true) as
select p.id, p.job_id, p.nome, p.contratado, p.ordem,
  coalesce(sum(vp.qtd), 0)::int as agendado,
  coalesce(sum(vp.qtd) filter (where v.status = 'Realizada'), 0)::int as realizado,
  coalesce(sum(vp.qtd) filter (where v.status = 'Agendada' or v.status = 'Nova data'), 0)::int as a_realizar,
  coalesce(sum(vp.qtd) filter (where v.status like 'Cancelada%'), 0)::int as cancelado,
  (p.contratado - coalesce(sum(vp.qtd), 0))::int as saldo
from campo_pacotes p
left join campo_visita_pacotes vp on vp.pacote_id = p.id
left join campo_visitas v on v.id = vp.visita_id
group by p.id;

create or replace view campo_v_visitas with (security_invoker = true) as
select v.*, e.nome as empresa, e.endereco,
  (select coalesce(sum(qtd), 0) from campo_visita_pacotes x where x.visita_id = v.id)::int as diarias,
  (select string_agg(p.nome || ' ' || x.qtd, ' + ' order by p.ordem) from campo_visita_pacotes x join campo_pacotes p on p.id = x.pacote_id where x.visita_id = v.id) as pacotes,
  (select string_agg(coalesce(pr.nome, d.equipe_nome) || coalesce(' (' || d.funcao || ')', ''), ', ' order by d.funcao, coalesce(pr.nome, d.equipe_nome))
     from campo_diarias d left join campo_promotores pr on pr.id = d.promotor_id where d.visita_id = v.id) as equipe,
  (select count(*) from campo_diarias d where d.visita_id = v.id)::int as pessoas,
  (select coalesce(sum(d.valor), 0) from campo_diarias d where d.visita_id = v.id) as cache_total,
  (select count(*) from campo_diarias d join campo_checkins c on c.diaria_id = d.id where d.visita_id = v.id)::int as checkins,
  (select count(*) from campo_diarias d join campo_fotos f on f.diaria_id = d.id where d.visita_id = v.id)::int as fotos,
  (select coalesce(sum(-m.qtd), 0) from campo_itens_mov m where m.visita_id = v.id and m.tipo = 'Saída')::int as brindes
from campo_visitas v
left join campo_pdvs e on e.id = v.pdv_id;

create or replace view campo_v_itens with (security_invoker = true) as
select i.id, i.job_id, i.nome, i.grupo, i.ordem,
  coalesce(sum(m.qtd) filter (where m.tipo = 'Entrada'), 0)::int as entradas,
  coalesce(-sum(m.qtd) filter (where m.tipo = 'Saída'), 0)::int as saidas,
  coalesce(sum(m.qtd) filter (where m.tipo = 'Ajuste'), 0)::int as ajustes,
  coalesce(sum(m.qtd), 0)::int as saldo
from campo_itens i left join campo_itens_mov m on m.item_id = i.id
group by i.id;

grant select on campo_v_pacotes, campo_v_visitas, campo_v_itens to authenticated;

-- Importação de cronograma em planilha (lida no navegador e enviada como JSON)
alter table campo_visitas add column if not exists chave_import text;
create unique index if not exists campo_visitas_chave on campo_visitas (job_id, chave_import);

create or replace function campo_importar_planilha(p_job uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v jsonb; e jsonb; k text; vid uuid; pid uuid; cod text; i int; st_eq text;
  n_v int := 0; n_eq int := 0; n_mov int := 0; n_log int := 0; n_orc int := 0;
begin
  if not campo_pode('gestor', 'operador') then raise exception 'Sem permissão para importar.'; end if;
  if not exists (select 1 from campo_jobs where id = p_job and modelo = 'visitas') then
    raise exception 'Escolha uma ação do modelo "Visitas em empresas".';
  end if;

  for e in select * from jsonb_array_elements(coalesce(p->'pacotes', '[]')) loop
    insert into campo_pacotes (job_id, nome, contratado, ordem)
    values (p_job, e->>'nome', coalesce((e->>'contratado')::int, 0), coalesce((e->>'ordem')::int, 0))
    on conflict (job_id, nome) do update set contratado = excluded.contratado;
  end loop;
  for e in select * from jsonb_array_elements(coalesce(p->'itens', '[]')) loop
    insert into campo_itens (job_id, nome, grupo, ordem) values (p_job, e->>0, e->>1, coalesce((e->>2)::int, 0))
    on conflict (job_id, nome) do nothing;
  end loop;

  for v in select * from jsonb_array_elements(coalesce(p->'visitas', '[]')) loop
    pid := null;
    if v->>'e' is not null then
      select id into pid from campo_pdvs where nome = v->>'e' and endereco is not distinct from v->>'a' limit 1;
      if pid is null then insert into campo_pdvs (nome, endereco) values (v->>'e', v->>'a') returning id into pid; end if;
    end if;
    insert into campo_visitas as cv (job_id, chave_import, pdv_id, regional, cidade, data, horario, status, acao, tipo, tema,
      responsavel, contato, email, funcionarios, obs, fornecedor, profissional, orcamento, links, origem)
    values (p_job, v->>'k', pid, v->>'rg', v->>'ci', (v->>'dt')::date, v->>'hr', coalesce(v->>'st', 'Agendada'), v->>'ac', v->>'tp', v->>'tm',
      v->>'rs', v->>'ct', v->>'em', (v->>'fu')::int, v->>'ob', v->>'fo', v->>'pr', v->>'or', coalesce(v->'lk', '{}'), 'Planilha')
    on conflict (job_id, chave_import) do update set
      pdv_id = excluded.pdv_id, regional = excluded.regional, cidade = excluded.cidade, data = excluded.data, horario = excluded.horario,
      status = case when cv.status = 'Realizada' and excluded.status = 'Agendada' then cv.status else excluded.status end,
      acao = excluded.acao, tipo = excluded.tipo, tema = excluded.tema, responsavel = excluded.responsavel, contato = excluded.contato,
      email = excluded.email, funcionarios = excluded.funcionarios, obs = excluded.obs, fornecedor = excluded.fornecedor,
      profissional = excluded.profissional, orcamento = excluded.orcamento, links = cv.links || excluded.links
    returning id, codigo into vid, cod;
    n_v := n_v + 1;

    delete from campo_visita_pacotes where visita_id = vid;
    for k in select * from jsonb_object_keys(coalesce(v->'pc', '{}')) loop
      insert into campo_visita_pacotes (visita_id, pacote_id, qtd)
      select vid, id, (v->'pc'->>k)::int from campo_pacotes where job_id = p_job and nome = k and (v->'pc'->>k)::int > 0;
    end loop;

    st_eq := case coalesce(v->>'st', 'Agendada') when 'Realizada' then 'Realizada' when 'Agendada' then 'Agendada'
             when 'Nova data' then 'Remarcada' else 'Cancelada' end;
    i := 0;
    for e in select * from jsonb_array_elements(coalesce(v->'eq', '[]')) loop
      i := i + 1;
      insert into campo_diarias as d (codigo, job_id, pdv_id, data, status, origem, visita_id, funcao, equipe_nome, valor, pago_em)
      values (cod || '-' || i, p_job, pid, (v->>'dt')::date, st_eq, 'Planilha', vid, e->>0, e->>1, (e->>2)::numeric, (e->>3)::date)
      on conflict (codigo) do update set funcao = excluded.funcao, equipe_nome = excluded.equipe_nome, valor = excluded.valor,
        pago_em = excluded.pago_em, data = excluded.data, pdv_id = excluded.pdv_id,
        status = case when d.status = 'Realizada' and excluded.status = 'Agendada' then d.status else excluded.status end;
      n_eq := n_eq + 1;
    end loop;
    delete from campo_diarias where visita_id = vid and origem = 'Planilha' and promotor_id is null
      and codigo like cod || '-%' and split_part(codigo, '-', 2)::int > i;
  end loop;

  if p ? 'mov' then
    delete from campo_itens_mov where job_id = p_job and origem = 'Planilha';
    for e in select * from jsonb_array_elements(p->'mov') loop
      insert into campo_itens_mov (job_id, item_id, visita_id, data, tipo, qtd, local, obs, origem)
      select p_job, it.id, (select id from campo_visitas where job_id = p_job and chave_import = e->>5),
        coalesce((e->>3)::date, current_date), e->>1, (e->>2)::int, e->>4, e->>6, 'Planilha'
      from campo_itens it where it.job_id = p_job and it.nome = e->>0;
      n_mov := n_mov + 1;
    end loop;
  end if;
  if p ? 'log' then
    delete from campo_logistica where job_id = p_job and origem_dado = 'Planilha';
    for e in select * from jsonb_array_elements(p->'log') loop
      insert into campo_logistica (job_id, tipo, data_envio, data_acao, origem, destino, material, modalidade, km, custo, pct, orcamento, pagamento, obs, origem_dado)
      values (p_job, e->>0, (e->>1)::date, (e->>2)::date, e->>3, e->>4, e->>5, e->>6, (e->>7)::numeric, coalesce((e->>8)::numeric, 0),
        coalesce((e->>9)::numeric, 0), e->>10, e->>11, e->>12, 'Planilha');
      n_log := n_log + 1;
    end loop;
  end if;
  for e in select * from jsonb_array_elements(coalesce(p->'orc', '[]')) loop
    insert into campo_orcamentos (job_id, codigo, descricao, valor_aprovado, valor_sea, despesa_real)
    values (p_job, e->>0, e->>1, coalesce((e->>2)::numeric, 0), coalesce((e->>3)::numeric, 0), coalesce((e->>4)::numeric, 0))
    on conflict (job_id, codigo) do update set descricao = excluded.descricao, valor_aprovado = excluded.valor_aprovado,
      valor_sea = excluded.valor_sea, despesa_real = excluded.despesa_real;
    n_orc := n_orc + 1;
  end loop;

  return jsonb_build_object('visitas', n_v, 'equipe', n_eq, 'movimentos', n_mov, 'logistica', n_log, 'orcamentos', n_orc);
end $$;
revoke all on function campo_importar_planilha(uuid, jsonb) from public, anon;
grant execute on function campo_importar_planilha(uuid, jsonb) to authenticated;

-- Uma diária por bar por dia vale só para o modelo de bares; numa visita a equipe toda tem diária no mesmo local e dia
drop index if exists campo_diarias_pdv_data;
create unique index campo_diarias_pdv_data on public.campo_diarias (job_id, pdv_id, data)
  where status <> all (array['Cancelada', 'Remarcada']) and pdv_id is not null and data is not null and visita_id is null;
create or replace view campo_v_diarias with (security_invoker = true) as
 WITH base AS (
         SELECT d.id, d.codigo, d.job_id, j.codigo AS job_codigo, d.data, d.hora_inicio, d.status, d.origem, d.obs,
            p.id AS pdv_id, p.nome AS pdv, p.endereco, pr.nome AS praca, pr.uf, d.promotor_id, pm.nome AS promotor,
            COALESCE(d.regra_qtd, j.regra_qtd) AS regra_qtd, d.saldo_inicial,
            (COALESCE(v.total, (0)::bigint))::integer AS vendas_total,
            (COALESCE(v.base, (0)::bigint))::integer AS vendas_base,
            (COALESCE(b_1.entregues, (0)::bigint))::integer AS brindes_entregues,
            (COALESCE(b_1.reposicoes, (0)::bigint))::integer AS reposicoes,
            ((((d.saldo_inicial + COALESCE(b_1.reposicoes, (0)::bigint)) - COALESCE(b_1.entregues, (0)::bigint)) - COALESCE(b_1.devolvidos, (0)::bigint)))::integer AS saldo_atual,
            c.em AS checkin_em, c.distancia_m,
            (( SELECT count(*) AS count FROM campo_fotos f WHERE (f.diaria_id = d.id)))::integer AS fotos,
            d.enviado_em, d.visita_id, d.funcao, d.equipe_nome, d.valor, d.pago_em
           FROM (((((((campo_diarias d
             JOIN campo_jobs j ON ((j.id = d.job_id)))
             LEFT JOIN campo_pdvs p ON ((p.id = d.pdv_id)))
             LEFT JOIN campo_pracas pr ON ((pr.id = p.praca_id)))
             LEFT JOIN campo_promotores pm ON ((pm.id = d.promotor_id)))
             LEFT JOIN campo_checkins c ON ((c.diaria_id = d.id)))
             LEFT JOIN LATERAL ( SELECT sum(cv.qtd) AS total, sum(cv.qtd) FILTER (WHERE s.conta_brinde) AS base
                   FROM (campo_vendas cv JOIN campo_skus s ON ((s.id = cv.sku_id)))
                  WHERE (cv.diaria_id = d.id)) v ON (true))
             LEFT JOIN LATERAL ( SELECT sum(abs(m.qtd)) FILTER (WHERE (m.tipo = 'Entregue ao consumidor'::text)) AS entregues,
                    sum(m.qtd) FILTER (WHERE (m.tipo = ANY (ARRAY['Reposição'::text, 'Entrega direta no PDV'::text, 'Ajuste'::text]))) AS reposicoes,
                    sum(abs(m.qtd)) FILTER (WHERE (m.tipo = 'Devolução'::text)) AS devolvidos
                   FROM campo_brindes_mov m WHERE (m.diaria_id = d.id)) b_1 ON (true))
        )
 SELECT id, codigo, job_id, job_codigo, data, hora_inicio, status, origem, obs, pdv_id, pdv, endereco, praca, uf, promotor_id, promotor,
    regra_qtd, saldo_inicial, vendas_total, vendas_base, brindes_entregues, reposicoes, saldo_atual, checkin_em, distancia_m, fotos, enviado_em,
        CASE
            WHEN ((status = 'Agendada'::text) AND (pdv_id IS NULL)) THEN 'Sem PDV definido'::text
            WHEN ((status = 'Agendada'::text) AND (data < CURRENT_DATE)) THEN 'Sem lançamento'::text
            WHEN ((status = 'Agendada'::text) AND (promotor_id IS NULL) AND (equipe_nome IS NULL)) THEN 'Sem promotor'::text
            WHEN ((status = 'Realizada'::text) AND (visita_id IS NULL) AND (EXISTS ( SELECT 1 FROM base o
              WHERE ((o.job_id = b.job_id) AND (o.id <> b.id) AND (o.pdv_id = b.pdv_id) AND (o.vendas_total = b.vendas_total) AND (o.brindes_entregues = b.brindes_entregues) AND (b.vendas_total > 0))))) THEN 'Possível duplicidade'::text
            WHEN ((status = 'Realizada'::text) AND (distancia_m > 500)) THEN 'Check-in longe do PDV'::text
            WHEN ((status = 'Realizada'::text) AND (reposicoes > 0) AND (EXISTS ( SELECT 1 FROM campo_brindes_mov m
              WHERE ((m.diaria_id = b.id) AND (m.responsavel = 'Importação'::text) AND (m.tipo = 'Reposição'::text))))) THEN 'Reposição a confirmar'::text
            WHEN ((status = 'Realizada'::text) AND (visita_id IS NULL) AND ((brindes_entregues)::numeric > floor(((vendas_base)::numeric / (regra_qtd)::numeric)))) THEN 'Brindes acima da mecânica'::text
            WHEN ((status = 'Realizada'::text) AND (enviado_em IS NOT NULL) AND (checkin_em IS NULL)) THEN 'Sem check-in'::text
            WHEN (obs ~~ '%Data a confirmar%'::text) THEN 'Data a confirmar'::text
            ELSE NULL::text
        END AS alerta,
    visita_id, funcao, equipe_nome, valor, pago_em
   FROM base b;
create or replace view campo_v_jobs with (security_invoker = true) as
 SELECT j.id, j.codigo, j.cliente, j.marca, j.nome, j.canal, j.mecanica, j.regra_qtd, j.brinde, j.inicio, j.fim, j.meta_brindes, j.status,
    (count(d.id) FILTER (WHERE (d.status <> 'Cancelada'::text)))::integer AS diarias_previstas,
    (count(d.id) FILTER (WHERE (d.status = 'Realizada'::text)))::integer AS diarias_realizadas,
    (count(DISTINCT d.pdv_id) FILTER (WHERE (d.status = 'Realizada'::text)))::integer AS pdvs_visitados,
    (COALESCE(sum(d.vendas_total), (0)::bigint))::integer AS vendas_total,
    (COALESCE(sum(d.brindes_entregues), (0)::bigint))::integer AS brindes_entregues,
    (COALESCE(sum((d.saldo_inicial + d.reposicoes)), (0)::bigint))::integer AS brindes_enviados,
    (count(d.id) FILTER (WHERE (d.alerta IS NOT NULL)))::integer AS alertas,
    j.modelo, j.premissas
   FROM (campo_jobs j
     LEFT JOIN campo_v_diarias d ON ((d.job_id = j.id)))
  GROUP BY j.id;
