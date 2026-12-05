/* ---------- homologação: convites, fila, checklist, pagamento ---------- */
const RAMO_NOME={producao:'Produção',logistica:'Logística',casting:'Casting'};
const linkCadastro=t=>location.origin+location.pathname.replace(/[^/]*$/,'')+'cadastro.html'+(t?'?c='+t:'');
const meuNome=()=>EU?.nome||EU?.email||'';
const ETAPA_CLS={OK:'h',Recebido:'h',Conferido:'h',Concluída:'h','Atenção':'v','A conferir':'v',Agendada:'v',Divergente:'x'};
function homChecklist(f){const h=f.homologacao||{},e=h.etapas||{},temCartao=S.D.some(d=>d.fornecedorId===f.id&&/cart[aã]o cnpj/i.test(d.tipo||''));
  const it=(ic,tit,sub,quem,acao)=>`<div class="row" style="gap:14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line);flex-wrap:nowrap"><span class="st ${ic.c}" style="min-width:96px;text-align:center">${esc(ic.t)}</span><div style="flex:1;min-width:0"><b>${esc(tit)}</b><div class="meta">${esc(sub||'')}</div></div><span class="meta" style="white-space:nowrap">${esc(quem||'')}</span>${acao||''}</div>`;
  const st=(x,pad)=>{const t=x?.situacao||pad;return{t,c:ETAPA_CLS[t]||'n'}};
  const dados=e.dados||(f.cnpjValido?{situacao:'OK',obs:'CNPJ válido'}:null);
  const cartao=e.cartao||(temCartao?{situacao:'Recebido'}:null);
  const banco=e.banco;
  const vis=e.visita||(h.dataVT?{situacao:'Agendada',data:h.dataVT}:null);
  const podeM=pode('admin','materiais');
  let html=`<div class="row" style="justify-content:space-between"><h3>Checklist de homologação</h3><span class="st ${stCls(h.status)}">${esc(h.status||STATUS[0])}</span></div>
  ${h.recebidoEm?`<p class="note">Cadastro recebido pelo portal em ${esc(fmtD(h.recebidoEm))}.</p>`:''}<div>`;
  html+=it(st(dados,'Pendente'),'Dados cadastrais',dados?.obs||'CNPJ e endereço conferidos com a Receita','Automático');
  html+=it(st(cartao,'Pendente'),'Cartão CNPJ',cartao?'Arquivo na aba Documentos':'Ainda não recebido','Automático');
  html+=it(st(banco,'Pendente'),'Dados bancários',banco?(banco.obs||(banco.por?`Conferido por ${banco.por} em ${fmtD(banco.em)}`:'Aguardando o Financeiro')):'Ainda não enviados','Financeiro',FIN()&&S.B?.has(f.id)?`<button class="btn min" data-tab="pag" style="min-height:34px">Conferir</button>`:'');
  html+=it(st(e.analise,'Pendente'),'Análise técnica do cadastro','Capacidade, estrutura e especialidades compatíveis',e.analise?.por?`${e.analise.por} · ${fmtD(e.analise.em)}`:'Materiais / Pré-produção',podeM?`<button class="btn min" data-etapa="analise" style="min-height:34px">${e.analise?.situacao==='OK'?'Desfazer':'Concluir'}</button>`:'');
  html+=it(st(vis,'Pendente'),'Visita técnica',vis?.data?`Data: ${fmtD(vis.data)}`:'Opcional conforme a categoria',vis?.por?`${vis.por}`:'Materiais / Pré-produção',podeM?`<input type="date" id="vtData" value="${esc(vis?.data||'')}" style="max-width:150px;min-height:34px;padding:4px 8px" aria-label="Data da visita"><button class="btn min" data-etapa="visita" style="min-height:34px">${vis?.situacao==='Concluída'?'Desfazer':'Concluir'}</button>`:'');
  const fin=FINAIS.includes(h.status);
  html+=it(fin?{t:h.status==='Reprovado'?'Reprovado':'Aprovado',c:h.status==='Reprovado'?'x':'h'}:{t:'Pendente',c:'n'},'Aprovação final',fin&&h.aprovadoPor?`${h.status} por ${h.aprovadoPor} em ${fmtD(h.aprovadoEm)}`:'Administrador ou Materiais','Admin / Materiais');
  html+='</div>';
  if(APROVA())html+=`<label class="f" style="margin-top:12px">Observação da decisão <span class="meta">(aparece no histórico)</span><input type="text" id="aprObs" value=""></label>
   <div class="row" style="margin-top:10px"><button class="btn" data-final="Homologado" style="background:var(--ok)">Homologar</button><button class="btn sec" data-final="Homologado com ressalvas">Homologar com ressalva</button><button class="btn sec" data-final="Reprovado" style="color:var(--bad)">Reprovar</button></div>`;
  else if(pode('materiais'))html+='<p class="note" style="margin-top:10px">A aprovação final é do Administrador ou do Departamento de Materiais.</p>';
  if((h.historico||[]).length)html+=`<h3 style="margin:18px 0 6px">Histórico</h3>${h.historico.slice().reverse().map(x=>`<div class="meta" style="padding:3px 0">${esc(fmtD(x.em))} · <b>${esc(x.por)}</b> · ${esc(x.acao)}${x.obs?' — '+esc(x.obs):''}</div>`).join('')}`;
  return html}
async function salvaHom(id,mut,ok){const f=S.F.get(id);const h=structuredClone(f.homologacao||{});h.etapas=h.etapas||{};h.historico=h.historico||[];mut(h);h.historico=h.historico.slice(-40);
  return grava(sb.from('fornecedores').update({homologacao:h}).eq('id',id),ok)}
async function marcaEtapa(b){const k=b.dataset.etapa;b.disabled=true;
  if(k==='analise')return salvaHom(cur,h=>{const fe=h.etapas.analise?.situacao==='OK';h.etapas.analise=fe?{situacao:'Pendente'}:{situacao:'OK',por:meuNome(),em:today()};h.historico.push({em:today(),por:meuNome(),acao:fe?'Reabriu a análise técnica':'Concluiu a análise técnica'})},'Etapa atualizada.');
  const data=$('#vtData')?.value||'';
  return salvaHom(cur,h=>{const fe=h.etapas.visita?.situacao==='Concluída';h.etapas.visita=fe?{situacao:data?'Agendada':'Pendente',data}:{situacao:'Concluída',data:data||today(),por:meuNome(),em:today()};if(data)h.dataVT=data;h.historico.push({em:today(),por:meuNome(),acao:fe?'Reabriu a visita técnica':'Concluiu a visita técnica'})},'Etapa atualizada.')}
$('#mod').addEventListener('change',async e=>{if(e.target.id!=='vtData'||!cur)return;const data=e.target.value;
  await salvaHom(cur,h=>{if(h.etapas.visita?.situacao==='Concluída'){h.etapas.visita.data=data}else h.etapas.visita={situacao:data?'Agendada':'Pendente',data};h.dataVT=data;if(data)h.historico.push({em:today(),por:meuNome(),acao:'Agendou a visita técnica para '+fmtD(data)})},'Visita agendada.')});
let aprArm=null;
async function aprovar(st,b){if(!APROVA())return toast('Só Administrador ou Materiais aprovam.');const obs=$('#aprObs')?.value.trim()||'';
  if(st==='Reprovado'&&!obs)return toast('Escreva o motivo da reprovação na observação.');
  if(st!=='Reprovado'){const e=S.F.get(cur).homologacao?.etapas||{},falta=[];if(e.banco?.situacao!=='Conferido')falta.push('conferência bancária');if(e.analise?.situacao!=='OK')falta.push('análise técnica');
    if(falta.length&&aprArm!==st+cur){aprArm=st+cur;return toast(`Ainda falta: ${falta.join(' e ')}. Clique de novo para aprovar mesmo assim.`)}}aprArm=null;b.disabled=true;
  await salvaHom(cur,h=>{h.status=st;h.aprovadoPor=meuNome();h.aprovadoEm=today();h.atualizadoEm=today();if(st!=='Reprovado'&&!h.validade){const[y,m,d]=today().split('-');h.validade=`${+y+1}-${m}-${d}`}h.historico.push({em:today(),por:meuNome(),acao:st,obs})},st==='Reprovado'?'Fornecedor reprovado.':'Fornecedor homologado.')}
function pagTab(f){const b=S.B?.get(f.id);if(!b)return '<div class="empty">Este fornecedor ainda não enviou dados bancários pelo portal.</div>';
  const outro=b.titular_cnpj&&b.titular_cnpj!==f.cnpjNum;
  return `<p class="note">Visível só para Administrador e Financeiro.</p>${kv([['Banco',b.banco],['Agência',b.agencia],['Conta',b.conta],['Tipo',b.tipo_conta],['Chave Pix',b.pix],['Titular',b.titular],['CNPJ do titular',cnpjFmt(b.titular_cnpj||'')+(outro?' — diferente do CNPJ da empresa':'')],['Situação',b.situacao],['Observação',b.obs],['Conferido em',b.conferido_em?fmtD(b.conferido_em.slice(0,10)):'']])}
   ${outro?'<div class="panel" style="background:var(--warnSoft);color:var(--warn);margin-top:10px">A conta está em nome de outro titular. Confirme com o fornecedor antes de liberar pagamentos.</div>':''}
   <div class="row" style="margin-top:12px">${b.comprovante?`<button class="btn sec" data-abrir="financeiro|${esc(b.comprovante)}">Abrir comprovante da conta</button>`:'<span class="note">Sem comprovante anexado.</span>'}${S.D.filter(d=>d.fornecedorId===f.id&&d.arquivo).map(d=>`<button class="btn sec" data-abrir="arquivos|${esc(d.arquivo)}">Abrir ${esc(d.tipo)}</button>`).join('')}</div>
   ${FIN()?`<label class="f" style="margin-top:14px">Observação<input type="text" id="bObs" value="${esc(b.obs||'')}"></label><div class="row" style="margin-top:10px"><button class="btn" data-banco="Conferido" style="background:var(--ok)">Conta conferida</button><button class="btn sec" data-banco="Divergente" style="color:var(--bad)">Marcar divergência</button></div>`:''}`}
async function conferirBanco(sit,b){const obs=$('#bObs')?.value.trim()||'';if(sit==='Divergente'&&!obs)return toast('Descreva a divergência na observação.');b.disabled=true;
  const{error}=await sb.rpc('conferir_banco',{fid:cur,sit,observacao:obs});if(error){b.disabled=false;return toast(erroTxt(error))}toast(sit==='Conferido'?'Conta conferida.':'Divergência registrada.');await carregar()}
async function abrirArq(ref){const i=ref.indexOf('|'),bucket=ref.slice(0,i),path=ref.slice(i+1);const w=window.open('','_blank');
  const{data,error}=await sb.storage.from(bucket).createSignedUrl(path,300);if(error||!data?.signedUrl){w&&w.close();return toast('Não foi possível abrir o arquivo: '+erroTxt(error))}if(w)w.location=data.signedUrl;else location.href=data.signedUrl}

/* fila */
let hTipo='',hUltimo=null;
const vencido=c=>new Date(c.expira_em)<new Date();
function rHom(){const box=$('#hFila');if(!box)return;
  $('#hTipos').innerHTML=[['producao','Produção de materiais'],['logistica','Logística'],['casting','Casting e talentos'],['','Deixar o fornecedor escolher']].map(([k,t])=>`<button type="button" data-ht="${k}" aria-pressed="${hTipo===k}">${t}</button>`).join('');
  $('#hAberto').textContent=linkCadastro('');
  const F=fs(),conv=(S.C||[]).filter(c=>c.status!=='Cancelado'&&c.status!=='Enviado');
  const emVal=F.filter(f=>(f.homologacao?.status)==='Em validação');
  const visita=emVal.filter(f=>{const v=f.homologacao?.etapas?.visita;return v?.situacao==='Agendada'||(f.homologacao?.dataVT&&v?.situacao!=='Concluída')});
  const analise=emVal.filter(f=>!visita.includes(f));
  const recente=x=>String(x.homologacao?.aprovadoEm||x.homologacao?.atualizadoEm||'');
  const homs=F.filter(f=>/^Homologado/.test(f.homologacao?.status||'')).sort((a,b)=>recente(b).localeCompare(recente(a)));
  const rep=F.filter(f=>f.homologacao?.status==='Reprovado');
  const contas=FIN()?F.filter(f=>['A conferir','Divergente'].includes(f.homologacao?.etapas?.banco?.situacao)):[];
  const cardC=c=>`<div class="hcard"><b>${esc(c.empresa||'Sem nome')}</b><div class="meta">${esc(RAMO_NOME[c.tipo]||'Tipo livre')} · ${vencido(c)?'<span style="color:var(--bad)">link vencido</span>':'vence '+esc(fmtD(c.expira_em.slice(0,10)))}</div>${pode('admin','materiais')?`<div class="hacts"><button class="btn min" data-hc="copiar:${esc(c.id)}">Copiar link</button>${vencido(c)?`<button class="btn min" data-hc="renovar:${esc(c.id)}">Renovar</button>`:''}<button class="btn min" data-hc="cancelar:${esc(c.id)}">${hArm===c.id?'Confirmar':'Cancelar'}</button></div>`:''}</div>`;
  const cardF=(f,sub)=>`<button class="hcard" data-hf="${esc(f.id)}" style="text-align:left;width:100%"><b>${esc(f.nome)}</b><div class="meta">${esc(sub(f))}</div></button>`;
  const pend=f=>{const e=f.homologacao?.etapas||{},p=[];if(e.banco?.situacao==='Divergente')p.push('divergência bancária');else if(e.banco?.situacao==='A conferir')p.push('conta a conferir');if(e.analise?.situacao!=='OK')p.push('análise técnica');return [(f.categorias||[])[0]||'',p.length?'falta: '+p.join(', '):'pronto para aprovação'].filter(Boolean).join(' · ')};
  const col=(t,arr,html,cor)=>`<div class="hcol"><div class="hcolt" style="${cor?'color:'+cor:''}">${t} <span>${arr.length}</span></div>${arr.length?html:'<div class="meta" style="padding:6px 2px">—</div>'}</div>`;
  box.innerHTML=(contas.length?`<div class="cardbox" style="margin-bottom:14px"><h3>Contas bancárias a conferir</h3><div class="row" style="margin-top:8px">${contas.map(f=>`<button class="btn sec min" data-hf="${esc(f.id)}" data-tab2="pag">${esc(f.nome)} · ${esc(f.homologacao.etapas.banco.situacao)}</button>`).join('')}</div></div>`:'')+
   `<div class="hgrid">${col('Convidado',conv.filter(c=>c.status==='Convidado'),conv.filter(c=>c.status==='Convidado').map(cardC).join(''))}
   ${col('Preenchendo',conv.filter(c=>c.status==='Preenchendo'),conv.filter(c=>c.status==='Preenchendo').map(cardC).join(''))}
   ${col('Em análise',analise,analise.map(f=>cardF(f,pend)).join(''))}
   ${col('Visita técnica',visita,visita.map(f=>cardF(f,x=>'visita '+fmtD(x.homologacao?.etapas?.visita?.data||x.homologacao?.dataVT))).join(''))}
   ${col('Homologado',homs,homs.slice(0,8).map(f=>cardF(f,x=>x.homologacao?.aprovadoEm?'em '+fmtD(x.homologacao.aprovadoEm):x.homologacao.status)).join('')+(homs.length>8?`<a href="#fornecedores" class="meta">ver todos</a>`:''),'var(--ok)')}
   ${col('Reprovado',rep,rep.slice(0,8).map(f=>cardF(f,x=>x.homologacao?.aprovadoEm?'em '+fmtD(x.homologacao.aprovadoEm):'')).join(''),'var(--bad)')}</div>`}
let hArm=null;
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!$('#v-homologacao')?.contains(b))return;
  if(b.dataset.ht!=null){hTipo=b.dataset.ht;return rHom()}
  if(b.dataset.hf){openF(b.dataset.hf,b.dataset.tab2||'hom');return}
  if(b.id==='hGerar'){const empresa=$('#hEmp').value.trim(),contato=$('#hCont').value.trim();if(!empresa)return toast('Informe o nome da empresa.');b.disabled=true;
    const{data,error}=await sb.from('convites').insert({empresa,contato,tipo:hTipo||null}).select().single();b.disabled=false;if(error)return toast('Não foi possível gerar: '+erroTxt(error));
    hUltimo={...data,contato};$('#hEmp').value=$('#hCont').value='';mostraLink();await carregar();return}
  if(b.dataset.hl){const url=linkCadastro(hUltimo?.token),txt=`Olá! A SEA (Grupo 4ZERO4) convida a ${hUltimo?.empresa||'sua empresa'} para o nosso cadastro de fornecedores. Leva uns 15 minutos: ${url}`;
    if(b.dataset.hl==='copiar')return copia(url);
    if(b.dataset.hl==='whats'){const tel=num2(hUltimo?.contato);window.open('https://wa.me/'+(tel.length>=10?(tel.length<=11?'55'+tel:tel):'')+'?text='+encodeURIComponent(txt),'_blank','noopener');return}
    if(b.dataset.hl==='email'){const em=/@/.test(hUltimo?.contato||'')?hUltimo.contato:'';location.href=`mailto:${encodeURIComponent(em)}?subject=${encodeURIComponent('Cadastro de fornecedor · SEA')}&body=${encodeURIComponent(txt)}`;return}}
  if(b.id==='hCopiaAberto')return copia(linkCadastro(''));
  if(b.dataset.hc){const[ac,id]=b.dataset.hc.split(':');const c=S.C.find(x=>x.id===id);if(!c)return;
    if(ac==='copiar')return copia(linkCadastro(c.token));
    if(ac==='renovar'){const d=new Date(Date.now()+15*864e5).toISOString();return grava(sb.from('convites').update({expira_em:d}).eq('id',id),'Link renovado por 15 dias.')}
    if(ac==='cancelar'){if(hArm!==id){hArm=id;return rHom()}hArm=null;return grava(sb.from('convites').update({status:'Cancelado'}).eq('id',id),'Convite cancelado.')}}});
const num2=s=>String(s||'').replace(/\D/g,'');
async function copia(t){try{await navigator.clipboard.writeText(t);toast('Link copiado.')}catch(_){prompt('Copie o link:',t)}}
function mostraLink(){const box=$('#hLink');if(!hUltimo){box.hidden=true;return}box.hidden=false;$('#hLinkUrl').textContent=linkCadastro(hUltimo.token);$('#hLinkEmp').textContent=hUltimo.empresa}
