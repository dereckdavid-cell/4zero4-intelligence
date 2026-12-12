-- SEA Campo · totais por visita vindos do Forms "Coleta de Dados Participantes" (sem nomes dos colaboradores)
create table if not exists campo_forms_visitas (
  visita_id uuid primary key references campo_visitas(id) on delete cascade,
  respostas integer not null default 0,     -- pessoas atendidas (uma resposta por colaborador abordado)
  cadastros integer not null default 0,     -- "Finalizou o cadastro?" = Sim
  baixou_app integer not null default 0,    -- "Baixou o APP?" = Sim
  ja_usuario integer not null default 0,    -- "É usuário TotalPass?" = Sim
  brinde integer not null default 0,        -- "Brinde entregue?" = Sim
  atualizado_em timestamptz not null default now()
);
alter table campo_forms_visitas enable row level security;
drop policy if exists campo_ler on campo_forms_visitas;
create policy campo_ler on campo_forms_visitas for select to authenticated using ((select public.campo_pode('gestor','operador','financeiro','leitura')));
drop policy if exists campo_editar on campo_forms_visitas;
create policy campo_editar on campo_forms_visitas for all to authenticated using ((select public.campo_pode('gestor','operador'))) with check ((select public.campo_pode('gestor','operador')));
