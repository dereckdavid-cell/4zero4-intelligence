-- SEA Campo · respostas do Forms da equipe (TotalPass)
-- Uma linha por resposta do Forms de cadastro/inventário dos promotores.
-- Guarda só o que serve à operação. CPF, RG, endereço, data de nascimento e telefone
-- do Forms NÃO são importados.

create table if not exists campo_forms_equipe (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references campo_jobs(id) on delete cascade,
  resposta_id integer not null,          -- coluna "Id" do Forms
  enviado_em timestamptz,                -- "Hora de conclusão"
  nome text not null,                    -- "NOME COMPLETO"
  praca text,                            -- "PRAÇA ATENDIDA"
  cidade text,                           -- "CIDADE ATENDIDA"
  uniforme text,
  camiseta_manga_longa text,
  camiseta_manga_curta text,
  mochila_pirulito text,
  banner text,
  toalha_mesa text,
  treinamento text,
  games text,
  importado_em timestamptz not null default now(),
  unique (job_id, resposta_id)
);
create index if not exists campo_forms_equipe_job on campo_forms_equipe (job_id);

alter table campo_forms_equipe enable row level security;
drop policy if exists campo_ler on campo_forms_equipe;
create policy campo_ler on campo_forms_equipe for select to authenticated
  using ((select public.campo_pode('gestor','operador','financeiro','leitura')));
drop policy if exists campo_editar on campo_forms_equipe;
create policy campo_editar on campo_forms_equipe for all to authenticated
  using ((select public.campo_pode('gestor','operador')))
  with check ((select public.campo_pode('gestor','operador')));
