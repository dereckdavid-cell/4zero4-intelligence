-- 012 · Acompanhamento do processo de cada promotor por ação
-- Etapas: Cadastro em análise → Sem diária → Em ação → Aguardando solicitação de NF
--         → NF solicitada → NF em conferência → Concluído
-- A participação só fica "Concluído" depois que a nota fiscal é recebida e aprovada.

create or replace view public.campo_v_processo with (security_invoker = true) as
with pj as (
  select promotor_id, job_id from campo_promotor_jobs
  union
  select promotor_id, job_id from campo_diarias where promotor_id is not null
)
select pj.job_id, j.codigo as job_codigo, j.nome as job_nome,
       p.id as promotor_id, p.nome as promotor, p.whatsapp, p.email, p.status as cadastro, p.acesso_token,
       coalesce(d.total, 0)::int as diarias,
       coalesce(d.abertas, 0)::int as diarias_abertas,
       coalesce(d.realizadas, 0)::int as diarias_realizadas,
       coalesce(d.sem_nf, 0)::int as diarias_sem_nf,
       coalesce(d.valor_sem_nf, 0)::numeric(12,2) as valor_sem_nf,
       d.ultima_data,
       n.id as nf_id, n.status as nf_status, n.valor as nf_valor_solicitado, n.emitir_ate, n.nf_enviada_em, n.pago_em,
       case
         when p.status not in ('Aprovado','Inativo') then 'Cadastro em análise'
         when coalesce(d.total, 0) = 0 then 'Sem diária'
         when coalesce(d.abertas, 0) > 0 then 'Em ação'
         when coalesce(d.sem_nf, 0) > 0 then 'Aguardando solicitação de NF'
         when n.status in ('Solicitada','Recusada') then 'NF solicitada'
         when n.status = 'NF enviada' then 'NF em conferência'
         when n.status in ('Aprovada','Paga') then 'Concluído'
         when coalesce(d.realizadas, 0) = 0 then 'Finalizado sem diária realizada'
         else 'Concluído' end as etapa,
       case
         when n.status in ('Solicitada','Recusada') and current_date > n.emitir_ate then 'Prazo de emissão vencido'
         when n.status = 'Recusada' then 'Nota recusada: aguardando correção'
         when n.status = 'Aprovada' then 'Aprovada, pagamento pendente'
         else null end as alerta
from pj
join campo_jobs j on j.id = pj.job_id
join campo_promotores p on p.id = pj.promotor_id
left join lateral (
  select count(*) total,
         count(*) filter (where x.status in ('Agendada','Em andamento')) abertas,
         count(*) filter (where x.status = 'Realizada') realizadas,
         count(*) filter (where x.status = 'Realizada' and x.nf_id is null) sem_nf,
         sum(coalesce(x.valor, j.valor_diaria, 0)) filter (where x.status = 'Realizada' and x.nf_id is null) valor_sem_nf,
         max(x.data) ultima_data
    from campo_diarias x where x.job_id = pj.job_id and x.promotor_id = pj.promotor_id
) d on true
left join lateral (
  -- a nota que ainda pede atenção vem primeiro; senão a mais recente
  select * from campo_nf y
   where y.job_id = pj.job_id and y.promotor_id = pj.promotor_id and y.status <> 'Cancelada'
   order by (y.status in ('Solicitada','Recusada','NF enviada')) desc, y.criado_em desc limit 1
) n on true;

grant select on public.campo_v_processo to authenticated;
revoke all on public.campo_v_processo from anon;

-- Gerar solicitação também para um promotor só
drop function if exists public.campo_gerar_nf(uuid, date, date);
create or replace function public.campo_gerar_nf(p_job uuid, p_de date, p_ate date, p_promotor uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare n int := 0; r record; novo uuid;
begin
  if not public.campo_pode('gestor','financeiro') then raise exception 'Sem permissão para gerar solicitações de nota.'; end if;
  if p_ate < p_de then raise exception 'Período de emissão inválido.'; end if;
  for r in
    select d.promotor_id, count(*) qtd, sum(coalesce(d.valor, j.valor_diaria, 0)) total, array_agg(d.id) ids
      from campo_diarias d join campo_jobs j on j.id = d.job_id
     where d.job_id = p_job and d.status = 'Realizada' and d.promotor_id is not null and d.nf_id is null
       and (p_promotor is null or d.promotor_id = p_promotor)
     group by d.promotor_id
  loop
    insert into campo_nf(job_id, promotor_id, diarias, valor, emitir_de, emitir_ate, status, solicitada_em)
    values (p_job, r.promotor_id, r.qtd, r.total, p_de, p_ate, 'Solicitada', now()) returning id into novo;
    update campo_diarias set nf_id = novo where id = any(r.ids);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.campo_gerar_nf(uuid, date, date, uuid) from public, anon;
grant execute on function public.campo_gerar_nf(uuid, date, date, uuid) to authenticated;
