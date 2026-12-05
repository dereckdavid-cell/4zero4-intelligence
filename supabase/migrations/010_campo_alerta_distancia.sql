-- 010 · Alerta de check-in longe do PDV (mais de 500 m)
create or replace view public.campo_v_diarias with (security_invoker = true) as
with base as (
select d.id, d.codigo, d.job_id, j.codigo as job_codigo, d.data, d.hora_inicio, d.status, d.origem, d.obs,
       p.id as pdv_id, p.nome as pdv, p.endereco, pr.nome as praca, pr.uf,
       d.promotor_id, pm.nome as promotor,
       coalesce(d.regra_qtd, j.regra_qtd) as regra_qtd,
       d.saldo_inicial,
       coalesce(v.total, 0)::int as vendas_total,
       coalesce(v.base, 0)::int as vendas_base,
       coalesce(b.entregues, 0)::int as brindes_entregues,
       coalesce(b.reposicoes, 0)::int as reposicoes,
       (d.saldo_inicial + coalesce(b.reposicoes,0) - coalesce(b.entregues,0) - coalesce(b.devolvidos,0))::int as saldo_atual,
       c.em as checkin_em, c.distancia_m,
       (select count(*) from campo_fotos f where f.diaria_id = d.id)::int as fotos,
       d.enviado_em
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
                   from campo_brindes_mov m where m.diaria_id = d.id) b on true
)
select b.*,
  case
    when b.status = 'Agendada' and b.pdv_id is null then 'Sem PDV definido'
    when b.status = 'Agendada' and b.data < current_date then 'Sem lançamento'
    when b.status = 'Agendada' and b.promotor_id is null then 'Sem promotor'
    when b.status = 'Realizada' and exists (select 1 from base o where o.job_id = b.job_id and o.id <> b.id and o.pdv_id = b.pdv_id
           and o.vendas_total = b.vendas_total and o.brindes_entregues = b.brindes_entregues and b.vendas_total > 0) then 'Possível duplicidade'
    when b.status = 'Realizada' and b.distancia_m > 500 then 'Check-in longe do PDV'
    when b.status = 'Realizada' and b.reposicoes > 0 and exists (select 1 from campo_brindes_mov m where m.diaria_id = b.id and m.responsavel = 'Importação' and m.tipo = 'Reposição') then 'Reposição a confirmar'
    when b.status = 'Realizada' and b.brindes_entregues > floor(b.vendas_base::numeric / b.regra_qtd) then 'Brindes acima da mecânica'
    when b.status = 'Realizada' and b.enviado_em is not null and b.checkin_em is null then 'Sem check-in'
    when b.obs like '%Data a confirmar%' then 'Data a confirmar'
    else null end as alerta
from base b;

grant select on public.campo_v_diarias to authenticated;
revoke all on public.campo_v_diarias from anon;
