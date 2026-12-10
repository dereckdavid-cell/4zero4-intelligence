-- SEA Campo · desempenho (não altera dados nem permissões)
-- 1) As políticas de acesso chamavam campo_pode(...) linha por linha. Embrulhar em (select ...)
--    faz o Postgres calcular a permissão uma vez por consulta. As regras continuam as mesmas.
-- 2) Índices nas chaves usadas pelas visões de visitas e diárias.

do $$
declare
  p record; q text; c text; sql text;
  alvo constant text := '(public\.)?campo_pode\((VARIADIC ARRAY\[[^\]]*\])\)';
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public' and tablename like 'campo\_%'
      and (qual ~ 'campo_pode\(' or with_check ~ 'campo_pode\(')
      and coalesce(qual, '') !~* 'select\s+(public\.)?campo_pode' and coalesce(with_check, '') !~* 'select\s+(public\.)?campo_pode'
  loop
    q := case when p.qual is null then null
              else regexp_replace(p.qual, alvo, '(select public.campo_pode(\2))', 'g') end;
    c := case when p.with_check is null then null
              else regexp_replace(p.with_check, alvo, '(select public.campo_pode(\2))', 'g') end;
    if q is not distinct from p.qual and c is not distinct from p.with_check then continue; end if;
    sql := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if q is not null then sql := sql || format(' using (%s)', q); end if;
    if c is not null then sql := sql || format(' with check (%s)', c); end if;
    execute sql;
  end loop;
end $$;

create index if not exists campo_fotos_diaria on public.campo_fotos (diaria_id);
create index if not exists campo_checkins_diaria on public.campo_checkins (diaria_id);
create index if not exists campo_ocorrencias_diaria on public.campo_ocorrencias (diaria_id);
create index if not exists campo_itens_mov_visita on public.campo_itens_mov (visita_id);
create index if not exists campo_diarias_job on public.campo_diarias (job_id, data);
create index if not exists campo_diarias_promotor on public.campo_diarias (promotor_id);
create index if not exists campo_visitas_pdv on public.campo_visitas (pdv_id);
