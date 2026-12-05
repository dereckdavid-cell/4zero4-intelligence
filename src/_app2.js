{
const SUPA_URL='__SUPA_URL__', SUPA_KEY='__SUPA_KEY__';
const sb=supabase.createClient(SUPA_URL,SUPA_KEY);
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const low=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const fmtD=s=>{if(!s)return '';const m=String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}/${m[2]}/${m[1]}`:String(s)};
const brl=v=>v==null||v===''||isNaN(v)?'':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),3600)};
const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n)+'…':s};

const CATS=[["Comunicação Visual","Produção de Materiais"],["Gráfica","Produção de Materiais"],["Cenografia","Produção de Materiais"],["Marcenaria","Produção de Materiais"],["Serralheria","Produção de Materiais"],["Displays e Acrílico","Produção de Materiais"],["Fachadas","Produção de Materiais"],["Fornecedor de Materiais","Produção de Materiais"],["Brindes e Promocionais","Produção de Materiais"],["Confecção e Uniformes","Produção de Materiais"],["Fabricante de Produtos","Produção de Materiais"],["Instalação e Rollout","Serviços de Campo"],["Logística e Manuseio","Serviços de Campo"],["Locação de Mobiliário","Eventos e Experiência"],["Som, Luz e Audiovisual","Eventos e Experiência"],["Produção de Vídeo e Conteúdo","Eventos e Experiência"],["Ativações e Tecnologia Interativa","Eventos e Experiência"],["Credenciamento e Controle de Acesso","Eventos e Experiência"],["Staff e Equipes","Eventos e Experiência"],["Artístico e Beleza","Eventos e Experiência"],["Alimentação e Catering","Eventos e Experiência"],["Sistemas e Promoções Comerciais","Tecnologia e Regulatório"],["Seguros","Tecnologia e Regulatório"]];
const ESPS=["Acrílico","Impressão digital","Displays temporários","Displays permanentes","Marcenaria","Serralheria","MDF / Compensado / OSB","Comunicação Visual","Mobiliário","Cenografia","Stands / eventos","Materiais sustentáveis"];
const STATUS=["Cadastrado (não homologado)","Em validação","Homologado","Homologado com ressalvas","Reprovado","Suspenso","Inativo"];
const FINAIS=["Homologado","Homologado com ressalvas","Reprovado","Suspenso","Inativo"];
const CAMADAS=["Estimado","Cotado","Apresentado","Aprovado","Contratado","Executado"];
const UFS=["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"];
const NIVEIS=["Nível 1 – peças simples e seriadas","Nível 2 – displays e estruturas médias, rollout regional","Nível 3 – cenografia, fachadas, rollout nacional"];
const CRIT=[["cap","Capacidade técnica"],["qua","Qualidade de acabamento"],["pra","Cumprimento de prazo"],["cus","Competitividade de custo"],["est","Estrutura e escala"],["ate","Atendimento / comunicação"]];
const DOCTIPOS=["Certidão negativa federal","CRF do FGTS","Certidão trabalhista (CNDT)","Certidão estadual / municipal","Alvará de funcionamento","AVCB (bombeiros)","Seguro de responsabilidade civil","Seguro de carga","Certificados NR-35","Certificados NR-10","Registro CREA / CAU","Contrato assinado","NDA assinado","Outro"];
const PAPEL_NOME={admin:'Administrador',materiais:'Materiais',pre_producao:'Pré-produção',financeiro:'Financeiro',produtor:'Produtor',leitura:'Leitura'};

const S={F:new Map(),Q:[],K:[],A:[],D:[],cfg:{pesos:{cap:.2,qua:.25,pra:.2,cus:.15,est:.1,ate:.1},cortes:{A:8,B:6}},ready:false};
let EU=null; // {id,email,nome,papel,trocar_senha}
// Pré-produção tem as permissões de Materiais, menos a aprovação final da homologação.
const temP=(lista,papel=EU?.papel)=>!!papel&&(lista.includes(papel)||(papel==='pre_producao'&&lista.includes('materiais')));
const pode=(...p)=>temP(p);
const APROVA=()=>!!EU&&['admin','materiais'].includes(EU.papel);
const FIN=()=>!!EU&&['admin','financeiro'].includes(EU.papel);
const ESCREVE=()=>pode('admin','materiais');

/* ---------- regras ---------- */
const stCls=s=>!s||s.startsWith('Cadastrado')?'n':s.startsWith('Homologado')?'h':s==='Em validação'?'v':'x';
const nota=h=>{let t=0,w=0;for(const[k]of CRIT){const raw=h?.notas?.[k];const v=Number(raw);if(raw===''||raw==null||isNaN(v))return null;const p=Number(S.cfg.pesos[k])||0;t+=v*p;w+=p}return w?Math.round(t/w*10)/10:null};
const classe=n=>n==null?'':n>=S.cfg.cortes.A?'A':n>=S.cfg.cortes.B?'B':'C';
const atende=(f,uf)=>!uf||f.nacional==='Sim'||f.uf===uf||/todos/i.test(f.ufsDiretas||'')||(f.ufsDiretas||'').split(/[;,\s]+/).includes(uf);
const cnpjNum=s=>String(s||'').replace(/\D/g,'');
const cnpjOk=d=>{if(d.length!==14||/^(\d)\1+$/.test(d))return false;const dv=(b,p)=>{const s=p.reduce((a,x,i)=>a+Number(b[i])*x,0)%11;return s<2?0:11-s};const p1=[5,4,3,2,9,8,7,6,5,4,3,2];return dv(d,p1)==d[12]&&dv(d,[6,...p1])==d[13]};
const cnpjFmt=d=>d.length===14?`${d.slice(0,2)}.${d.slice(2,5)}.${d.slice(5,8)}/${d.slice(8,12)}-${d.slice(12)}`:d;
const nome=id=>S.F.get(id)?.nome||id||'';
const fs=()=>[...S.F.values()].sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
const hay=f=>low([f.nome,f.razao,f.cnpj,f.cnpjNum,f.cidade,f.uf,f.contato,f.clientes,f.diferencial,(f.categorias||[]).join(' '),(f.especialidades||[]).join(' '),(f.servicos||[]).join(' '),Object.values(f.capacidade||{}).join(' '),Object.values(f.equipamentos||{}).join(' '),f.obs].join(' '));
const dias=s=>{if(!s)return null;const[y,m,d]=String(s).split('-').map(Number);const a=new Date(y,m-1,d),b=new Date();b.setHours(0,0,0,0);return Math.round((a-b)/864e5)};
const docSt=x=>{const n=dias(x.validade);return n==null?['Sem validade','n']:n<0?['Vencido há '+(-n)+' d','x']:n<=30?['Vence em '+n+' d','v']:['Válido até '+fmtD(x.validade),'h']};
const perf=id=>{const a=S.A.filter(x=>x.fornecedorId===id);if(!a.length)return null;const no=a.filter(x=>x.prazo==='No prazo').length,re=a.filter(x=>x.qualidade==='Retrabalho').length,ns=a.filter(x=>x.nota!==''&&x.nota!=null).map(x=>Number(x.nota)).filter(n=>n>=0&&n<=10);return{n:a.length,prazo:Math.round(no/a.length*100),retrab:Math.round(re/a.length*100),nota:ns.length?Math.round(ns.reduce((s,v)=>s+v,0)/ns.length*10)/10:null}};

/* ---------- dados ---------- */
const deForn=r=>({...(r.dados||{}),id:r.id,nome:r.nome,categorias:r.categorias||[],cnpjNum:r.cnpj_num,homologacao:r.homologacao||{status:STATUS[0]},atualizadoEm:r.atualizado_em});
const paraForn=f=>{const{id,nome,categorias,cnpjNum,homologacao,...dados}=f;return{id,nome,categorias:categorias||[],cnpj_num:cnpjNum,homologacao:homologacao||{status:STATUS[0]},dados}};
async function carregar(){
  const q=async(t,cols='*')=>{const{data,error}=await sb.from(t).select(cols).limit(5000);if(error)throw error;return data||[]};
  const [f,cfg]=await Promise.all([q('fornecedores'),q('config')]);
  S.F=new Map(f.map(r=>[r.id,deForn(r)]));
  const h=cfg.find(c=>c.chave==='homologacao');if(h)S.cfg=h.valor;
  if(pode('admin','materiais','financeiro')){S.C=(await q('convites')).sort((a,b)=>String(b.criado_em).localeCompare(String(a.criado_em)))}
  if(FIN()){S.B=new Map((await q('dados_bancarios')).map(r=>[r.fornecedor_id,r]))}
  if(pode('financeiro')&&!pode('produtor')){const d=await q('documentos');S.D=d.map(r=>({...r.dados,validade:r.validade,_id:r.id,fornecedorId:r.fornecedor_id,criadoEm:r.criado_em}))}
  if(pode('admin','materiais','produtor')){const[a,d]=await Promise.all([q('avaliacoes'),q('documentos')]);S.A=a.map(r=>({...r.dados,_id:r.id,fornecedorId:r.fornecedor_id,criadoEm:r.criado_em}));S.D=d.map(r=>({...r.dados,validade:r.validade,_id:r.id,fornecedorId:r.fornecedor_id,criadoEm:r.criado_em}))}
  if(ESCREVE()){const[c,k,pj]=await Promise.all([q('cotacoes'),q('conhecimento','id,dados,fornecedores,criado_em'),q('projetos').catch(()=>[])]);S.P=pj.map(r=>({...r,criadoEm:r.criado_em})).sort((a,b)=>String(b.dados?.dataApresentacao||b.criado_em).localeCompare(String(a.dados?.dataApresentacao||a.criado_em)));S.Q=c.map(r=>({...r.dados,_id:r.id,fornecedorId:r.fornecedor_id,criadoEm:r.criado_em})).sort((a,b)=>String(b.criadoEm).localeCompare(String(a.criadoEm)));S.K=k.map(r=>({...r.dados,_id:r.id,fornecedores:r.fornecedores||[],criadoEm:r.criado_em})).sort((a,b)=>String(b.criadoEm).localeCompare(String(a.criadoEm)))}
  S.ready=true;$('#status').textContent=S.F.size?'':'A base de fornecedores está vazia.';render();if(cur&&$('#ov').classList.contains('on')&&$('#mod .tabs'))rFicha();
}
const erroTxt=e=>{const m=e?.message||String(e||'erro');return /row-level security|permission/i.test(m)?'Seu perfil não tem permissão para isso.':m};
async function grava(p,ok){const{error}=await p;if(error){toast('Não foi possível salvar: '+erroTxt(error));return false}toast(ok);await carregar();return true}
async function fn(nomeFn,body){const{data,error}=await sb.functions.invoke(nomeFn,{body});if(error){let m=error.message;try{const j=await error.context.json();m=j.erro||m}catch(_){}throw new Error(m)}if(data?.erro)throw new Error(data.erro);return data}

/* ---------- navegação ---------- */
const VIEWS=['painel','fornecedores','homologacao','produto','compras','projetos','briefing','ensinar','cotacoes','usuarios'];
function permitido(v){const a=document.querySelector(`#nav a[data-v="${v}"]`);return !a?.dataset.p||temP(a.dataset.p.split(' '))}
function mostra(id){const lg=id==='v-login'||id==='v-senha';$('#telaLogin').hidden=!lg;$('#shell').hidden=lg;for(const s of document.querySelectorAll('.view'))s.classList.toggle('on',s.id===id)}
function route(){if(!EU||EU.trocar_senha)return;let v=location.hash.slice(1);if(!VIEWS.includes(v)||!permitido(v))v='painel';
  mostra('v-'+v);for(const a of document.querySelectorAll('#nav a'))a.classList.toggle('on',a.dataset.v===v);$('#tituloView').textContent=document.querySelector(`#nav a[data-v="${v}"] span`)?.textContent||'Painel';render()}
addEventListener('hashchange',route);
function aplicaPerfil(){for(const e of document.querySelectorAll('[data-p]'))e.hidden=!temP(e.dataset.p.split(' '))}

/* ---------- render ---------- */
function render(){if(!S.ready||!EU)return;const v=location.hash.slice(1)||'painel';
  if(v==='painel')rPainel();else if(v==='fornecedores')rLista();else if(v==='cotacoes'&&ESCREVE())rCot();else if(v==='ensinar'&&ESCREVE())rK();else if(v==='usuarios'&&pode('admin'))rUsers();else if(v==='produto')rProduto();else if(v==='compras'&&ESCREVE())rCompras();else if(v==='projetos'&&ESCREVE())rProjetos();else if(v==='homologacao'&&pode('admin','materiais','financeiro'))rHom()}
function bars(pairs,max){max=max||Math.max(1,...pairs.map(p=>p[1]));return pairs.map(([k,n])=>`<div class="bar"><span title="${esc(k)}">${esc(k)}</span><i style="width:${Math.max(2,n/max*100)}%"></i><em>${n}</em></div>`).join('')}
function fillSelects(){const o=(v,t)=>`<option value="${esc(v)}">${esc(t)}</option>`;
  const catOpts=o('','Todas as categorias')+o('__sem','Sem categoria')+[...new Set(CATS.map(c=>c[1]))].map(a=>`<optgroup label="${esc(a)}">${CATS.filter(c=>c[1]===a).map(c=>o(c[0],c[0])).join('')}</optgroup>`).join('');$('#fcat').innerHTML=catOpts;$('#dCat').innerHTML=catOpts;$('#dUf').innerHTML=o('','Todos os estados')+UFS.map(u=>o(u,u)).join('');$('#dSt').innerHTML=o('','Todos os status')+STATUS.map(x=>o(x,x)).join('');
  $('#fuf').innerHTML=o('','Atende qualquer UF')+UFS.map(u=>o(u,'Atende '+u)).join('');$('#fst').innerHTML=o('','Qualquer status')+STATUS.map(s=>o(s,s)).join('');
  $('#fesp').innerHTML=o('','Qualquer especialidade')+ESPS.map(s=>o(s,s)).join('');$('#qcam').innerHTML=o('','Todas as camadas')+CAMADAS.map(s=>o(s,s)).join('')}
function rLista(){
  const q=low($('#fq').value).split(/\s+/).filter(Boolean),c=$('#fcat').value,u=$('#fuf').value,st=$('#fst').value,e=$('#fesp').value,ins=$('#finst').checked,vt=$('#fvt').checked;
  const r=fs().filter(f=>(!filtroIds||filtroIds.ids.has(f.id))&&(!c||(c==='__sem'?!(f.categorias||[]).length:(f.categorias||[]).includes(c)))&&atende(f,u)&&(!st||(f.homologacao?.status||STATUS[0])===st)&&(!e||(f.especialidades||[]).includes(e))&&(!ins||f.equipeInstalacao==='Sim')&&(!vt||f.aceitaVT==='Sim')&&(!q.length||(h=>q.every(w=>h.includes(w)))(hay(f))));
  $('#fcount').textContent=`${r.length} de ${S.F.size} fornecedores`;$('#fChip').innerHTML=filtroIds?`<span class="chip">${esc(filtroIds.label)}<button aria-label="Tirar filtro" id="chipX">✕</button></span>`:'';
  $('#flist').innerHTML=r.length?r.map(f=>{const h=f.homologacao||{};return `<button class="card" data-id="${esc(f.id)}"><div class="row" style="justify-content:space-between"><h3>${esc(f.nome)}</h3>${h.classe?`<span class="cls ${esc(h.classe)}">${esc(h.classe)}</span>`:''}</div>
    <div class="meta">${esc([f.cidade,f.uf].filter(Boolean).join(' / '))} · ${f.nacional==='Sim'?'atende nacional':'atende '+esc(f.ufsDiretas||f.uf||'—')}</div>
    <div class="tags">${(f.categorias||[]).slice(0,5).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div><div><span class="st ${stCls(h.status)}">${esc(h.status||STATUS[0])}</span></div></button>`}).join(''):'<div class="empty">Nenhum fornecedor com esses filtros.</div>'}

/* ---------- ficha ---------- */
let cur=null,curTab='resumo',armed=null,confirmNoVal=false;
function openF(id,tab){if(!S.F.has(id))return;cur=id;curTab=tab||'resumo';armed=null;$('#ov').classList.add('on');rFicha()}
function closeOv(){$('#ov').classList.remove('on');cur=null}
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov')closeOv()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#ov').classList.contains('on'))closeOv()});
function kv(p){return `<dl class="kv">${p.filter(x=>x[1]!==''&&x[1]!=null).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`}
function rFicha(){
  const f=S.F.get(cur);if(!f)return closeOv();const h=f.homologacao||{};
  const T=[['resumo','Resumo'],['cap','Capacidade'],['eq','Equipamentos'],['hom','Homologação']];
  if(pode('admin','materiais','produtor','financeiro'))T.push(['docs','Documentos']);if(pode('admin','materiais','produtor'))T.push(['aval','Avaliações']);if(FIN())T.push(['pag','Pagamento']);if(ESCREVE())T.push(['cot','Cotações'],['hist','Histórico']);
  if(!T.some(t=>t[0]===curTab))curTab='resumo';let body='';
  if(curTab==='resumo')body=kv([['Razão social',f.razao],['CNPJ',(f.cnpj||'')+(f.cnpjValido===false?' (a confirmar)':'')],['Categorias',(f.categorias||[]).join(', ')],['Especialidades',(f.especialidades||[]).join(', ')],['Serviços',(f.servicos||[]).join(', ')],['Endereço',f.endereco],['Cidade / UF',[f.cidade,f.uf].filter(Boolean).join(' / ')],['Contato',f.contato],['Telefone',f.telefone],['E-mail',f.email],['Atende nacional',f.nacional],['UFs diretas',f.ufsDiretas],['UFs via parceiros',f.ufsParceiros],['Equipe própria de instalação',f.equipeInstalacao],['Aceita visita técnica',f.aceitaVT],['Já atendeu o Grupo 4ZERO4',f.jaAtendeu4zero4],['Ano de fundação',f.anoFundacao],['Colaboradores',f.colaboradores],['Regime tributário',f.regime],['Pagamento',[f.formaPagamento,f.prazoPagamento].filter(Boolean).join(' · ')],['Contrato',f.contrato],['Garantia',[f.garantia,f.tempoGarantia].filter(Boolean).join(' · ')],['Controle de qualidade',f.controleQualidade],['Principais clientes',f.clientes],['Diferencial declarado',f.diferencial],['Observações',f.obs],['Origem do cadastro',f.origem]])+(ESCREVE()?`<div class="row" style="margin-top:14px"><button class="btn sec" data-act="edit">Editar cadastro</button></div>`:'');
  else if(curTab==='cap')body=`<p class="note">Autodeclarado pelo fornecedor no Forms. Validar na visita técnica.</p>`+kv(Object.entries(f.capacidade||{}));
  else if(curTab==='eq')body=`<p class="note">Autodeclarado pelo fornecedor no Forms.</p>`+kv(Object.entries(f.equipamentos||{}));
  else if(curTab==='hom')body=homChecklist(f)+(pode('admin','materiais')?'<h3 style="margin:22px 0 8px">Avaliação técnica</h3>'+homForm(f):'');else if(curTab==='pag')body=pagTab(f);else if(curTab==='docs')body=docsTab(f);else if(curTab==='aval')body=avalTab(f);
  else if(curTab==='cot'){const q=S.Q.filter(x=>x.fornecedorId===f.id);body=q.length?cotTable(q):'<div class="empty">Nenhuma cotação registrada para este fornecedor.</div>'}
  else{const k=S.K.filter(x=>(x.fornecedores||[]).includes(f.id));body=k.length?k.map(kItem).join(''):'<div class="empty">Nada na base de ensino ligado a este fornecedor.</div>'}
  $('#mod').innerHTML=`<div class="mhead"><div><h2>${esc(f.nome)}</h2><div style="opacity:.85;font-size:13px;margin-top:4px">${esc(f.id)} · ${esc([f.cidade,f.uf].filter(Boolean).join(' / '))} · ${esc(h.status||STATUS[0])}${h.classe?` · Classe ${esc(h.classe)} (${esc(h.nota)})`:''}</div></div><button class="x" aria-label="Fechar">✕</button></div>
  <div class="tabs">${T.map(([k,t])=>`<button data-tab="${k}" class="${k===curTab?'on':''}">${t}</button>`).join('')}</div><div class="mbody">${body}</div>`}
function homForm(f){const h=f.homologacao||{},n=h.notas||{},dis=ESCREVE()?'':'disabled';
  return `<p class="note">Notas de 0 a 10 após visita técnica. Pesos: ${CRIT.map(([k,t])=>t+' '+Math.round((S.cfg.pesos[k]||0)*100)+'%').join(' · ')}. Classe A ≥ ${S.cfg.cortes.A}, B ≥ ${S.cfg.cortes.B}.</p>
  <div class="crit">${CRIT.map(([k,t])=>`<label class="f">${esc(t)}<input type="number" min="0" max="10" step="1" id="h_${k}" value="${esc(n[k]??'')}" ${dis}></label>`).join('')}</div>
  <div class="row" style="margin:14px 0;gap:18px"><div><div class="note">Nota ponderada</div><div class="big" id="hNota">${esc(h.nota??'—')}</div></div><div><div class="note">Classe</div><div class="big" id="hCls">${esc(h.classe||'—')}</div></div></div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
   <label class="f">Status<select id="h_st" ${dis}>${STATUS.filter(s=>APROVA()||!FINAIS.includes(s)||s===h.status).map(s=>`<option ${s===(h.status||STATUS[0])?'selected':''}>${esc(s)}</option>`).join('')}</select></label>
   <label class="f">Nível autorizado<select id="h_nv" ${dis}><option value="">—</option>${NIVEIS.map(s=>`<option ${s===h.nivel?'selected':''}>${esc(s)}</option>`).join('')}</select></label>
   <label class="f">Data da visita técnica<input type="date" id="h_dt" value="${esc(h.dataVT||'')}" ${dis}></label>
   <label class="f">Responsável SEA<input type="text" id="h_rs" value="${esc(h.responsavel||'')}" ${dis}></label>
   <label class="f">Validade da homologação<input type="date" id="h_val" value="${esc(h.validade||'')}" ${dis}></label></div>
  <label class="f" style="margin-top:10px">Observações da visita<textarea id="h_obs" style="min-height:90px" ${dis}>${esc(h.obs||'')}</textarea></label>
  ${ESCREVE()?'<div class="row" style="margin-top:12px"><button class="btn" data-act="saveHom">Salvar homologação</button></div>':''}`}
function readHom(){const notas={};for(const[k]of CRIT){const v=$('#h_'+k).value;notas[k]=v===''?'':Math.max(0,Math.min(10,Number(v)))}
  const h={notas,status:$('#h_st').value,nivel:$('#h_nv').value,dataVT:$('#h_dt').value,responsavel:$('#h_rs').value.trim(),validade:$('#h_val').value,obs:$('#h_obs').value.trim()};h.nota=nota(h);h.classe=classe(h.nota);return h}
function rmBtn(t,id){return ESCREVE()?`<button class="btn min" data-rm="${esc(t)}:${esc(id)}" style="min-height:34px;padding:4px 10px">${armed===t+':'+id?'Confirmar remoção':'Remover'}</button>`:''}
function docsTab(f){const d=S.D.filter(x=>x.fornecedorId===f.id).sort((a,b)=>String(a.validade||'9').localeCompare(String(b.validade||'9')));
  const list=d.length?`<div class="scroll"><table class="stack"><thead><tr><th>Documento</th><th>Número</th><th>Situação</th><th>Arquivo</th><th></th></tr></thead><tbody>${d.map(x=>{const[s,c]=docSt(x);return `<tr><td><b>${esc(x.tipo)}</b>${x.obs?`<div class="meta">${esc(x.obs)}</div>`:''}</td><td>${esc(x.numero||'')}</td><td><span class="st ${c}">${esc(s)}</span></td><td>${x.arquivo?`<button class="btn min" data-abrir="arquivos|${esc(x.arquivo)}" style="min-height:34px;padding:4px 10px">abrir</button>`:/^https:\/\//.test(x.link||'')?`<a href="${esc(x.link)}" target="_blank" rel="noopener">abrir</a>`:''}</td><td>${rmBtn('documentos',x._id)}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty">Nenhum documento registrado.</div>';
  return list+(ESCREVE()?`<h3 style="margin:18px 0 8px">Registrar documento</h3><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px"><label class="f">Tipo<select id="d_tipo">${DOCTIPOS.map(t=>`<option>${esc(t)}</option>`).join('')}</select></label><label class="f">Número / identificação<input type="text" id="d_num"></label><label class="f">Validade<input type="date" id="d_val"></label><label class="f">Link do arquivo (SharePoint)<input type="text" id="d_link" placeholder="https://…"></label></div><label class="f" style="margin-top:10px">Observação<input type="text" id="d_obs"></label><div class="row" style="margin-top:10px"><button class="btn" data-act="saveDoc">Salvar documento</button></div>`:'')}
function avalTab(f){const a=S.A.filter(x=>x.fornecedorId===f.id).sort((x,y)=>String(y.data).localeCompare(String(x.data))),p=perf(f.id);
  const head=p?`<div class="grid g4" style="margin-bottom:14px"><div class="panel kpi"><b>${p.n}</b><span>jobs avaliados</span></div><div class="panel kpi"><b>${p.prazo}%</b><span>no prazo</span></div><div class="panel kpi"><b>${p.retrab}%</b><span>com retrabalho</span></div>${p.nota!=null?`<div class="panel kpi"><b>${p.nota}</b><span>nota média</span></div>`:''}</div>`:'';
  const list=a.length?`<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Job / cliente</th><th>Prazo</th><th>Qualidade</th><th>Nota</th><th>Ocorrências e aprendizado</th><th></th></tr></thead><tbody>${a.map(x=>`<tr><td>${esc(fmtD(x.data))}</td><td>${esc([x.job,x.cliente].filter(Boolean).join(' · '))}</td><td>${esc(x.prazo)}${x.prazo==='Atraso'&&x.atrasoDias?` (${esc(x.atrasoDias)} d)`:''}</td><td><span class="st ${x.qualidade==='OK'?'h':x.qualidade==='Ajuste'?'v':'x'}">${esc(x.qualidade)}</span></td><td class="n">${esc(x.nota??'')}</td><td>${esc(x.ocorrencias||'')}${x.aprendizado?`<div class="meta">${esc(x.aprendizado)}</div>`:''}</td><td>${rmBtn('avaliacoes',x._id)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Nenhum job avaliado ainda.</div>';
  return head+list+(pode('admin','materiais','produtor')?`<h3 style="margin:18px 0 8px">Avaliar um job</h3><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px"><label class="f">Código do job<input type="text" id="a_job" placeholder="SEA-0000"></label><label class="f">Cliente / marca<input type="text" id="a_cli"></label><label class="f">Data da entrega<input type="date" id="a_dt" value="${today()}"></label><label class="f">Prazo<select id="a_pz"><option>No prazo</option><option>Atraso</option></select></label><label class="f">Dias de atraso<input type="number" min="0" id="a_atr"></label><label class="f">Qualidade<select id="a_q"><option>OK</option><option>Ajuste</option><option>Retrabalho</option></select></label><label class="f">Nota geral (0 a 10, opcional)<input type="number" min="0" max="10" id="a_nt"></label></div><label class="f" style="margin-top:10px">Ocorrências<textarea id="a_oc" style="min-height:70px"></textarea></label><label class="f" style="margin-top:10px">Aprendizado para os próximos jobs<input type="text" id="a_ap"></label><div class="row" style="margin-top:10px"><button class="btn" data-act="saveAval">Salvar avaliação</button></div>`:'')}
$('#mod').addEventListener('input',e=>{if(e.target.id?.startsWith('h_')){const h=readHom();$('#hNota').textContent=h.nota??'—';$('#hCls').textContent=h.classe||'—'}});
$('#mod').addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.classList.contains('x'))return closeOv();if(t.dataset.tab){curTab=t.dataset.tab;armed=null;return rFicha()}
  if(t.dataset.act==='edit')return editF(cur);if(t.dataset.act==='saveF')return saveF(t.dataset.id);if(t.dataset.act==='saveQ')return saveQ();
  if(t.dataset.act==='saveHom'){const h={...(S.F.get(cur).homologacao||{}),...readHom()};h.atualizadoEm=today();t.disabled=true;await grava(sb.from('fornecedores').update({homologacao:h}).eq('id',cur),'Homologação salva.');return}
  if(t.dataset.etapa)return marcaEtapa(t);if(t.dataset.final)return aprovar(t.dataset.final,t);if(t.dataset.banco)return conferirBanco(t.dataset.banco,t);if(t.dataset.abrir)return abrirArq(t.dataset.abrir);
  if(t.dataset.rm){if(armed!==t.dataset.rm){armed=t.dataset.rm;return rFicha()}armed=null;const[tb,id]=t.dataset.rm.split(':');await grava(sb.from(tb).delete().eq('id',id),'Removido.');return}
  if(t.dataset.act==='saveDoc'){const link=$('#d_link').value.trim();if(link&&!/^https:\/\//.test(link))return toast('O link precisa começar com https://');if(!$('#d_val').value&&!confirmNoVal){confirmNoVal=true;return toast('Sem validade? Clique em salvar de novo para confirmar.')}confirmNoVal=false;t.disabled=true;
    await grava(sb.from('documentos').insert({fornecedor_id:cur,validade:$('#d_val').value||null,dados:{tipo:$('#d_tipo').value,numero:$('#d_num').value.trim(),link,obs:$('#d_obs').value.trim()}}),'Documento registrado.');return}
  if(t.dataset.act==='saveAval'){const nt=$('#a_nt').value;if(nt!==''&&(Number(nt)<0||Number(nt)>10))return toast('Nota de 0 a 10.');t.disabled=true;
    await grava(sb.from('avaliacoes').insert({fornecedor_id:cur,dados:{job:$('#a_job').value.trim(),cliente:$('#a_cli').value.trim(),data:$('#a_dt').value,prazo:$('#a_pz').value,atrasoDias:$('#a_pz').value==='Atraso'&&$('#a_atr').value!==''?Number($('#a_atr').value):null,qualidade:$('#a_q').value,nota:nt===''?null:Number(nt),ocorrencias:$('#a_oc').value.trim(),aprendizado:$('#a_ap').value.trim()}}),'Avaliação registrada.');return}});

/* ---------- cadastro ---------- */
function editF(id){const f=id?S.F.get(id):{categorias:[],especialidades:[]};cur=id;
  const i=(k,t,v,ph='')=>`<label class="f">${t}<input type="text" id="c_${k}" value="${esc(v??'')}" placeholder="${esc(ph)}"></label>`;
  const sn=(k,t,v)=>`<label class="f">${t}<select id="c_${k}"><option value="">—</option>${['Sim','Não'].map(o=>`<option ${o===v?'selected':''}>${o}</option>`).join('')}</select></label>`;
  $('#ov').classList.add('on');
  $('#mod').innerHTML=`<div class="mhead"><h2>${id?'Editar '+esc(f.nome):'Novo fornecedor'}</h2><button class="x" aria-label="Fechar">✕</button></div><div class="mbody"><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">
   ${i('nome','Nome fantasia *',f.nome)}${i('razao','Razão social',f.razao)}${i('cnpj','CNPJ *',f.cnpj,'00.000.000/0000-00')}${i('cidade','Cidade',f.cidade)}<label class="f">UF da sede<select id="c_uf"><option value="">—</option>${UFS.map(u=>`<option ${u===f.uf?'selected':''}>${u}</option>`).join('')}</select></label>
   ${i('contato','Contato (nome / cargo)',f.contato)}${i('telefone','Telefone',f.telefone)}${i('email','E-mail',f.email)}${sn('nacional','Atende nacional?',f.nacional)}${i('ufsDiretas','UFs atendidas diretamente',f.ufsDiretas,'SP; RJ; MG ou Todos')}${sn('equipeInstalacao','Equipe própria de instalação?',f.equipeInstalacao)}${sn('aceitaVT','Aceita visita técnica?',f.aceitaVT)}</div>
  <h3 style="margin:16px 0 6px">Categorias</h3><div class="chk">${CATS.map(([c])=>`<label><input type="checkbox" name="c_cat" value="${esc(c)}" ${(f.categorias||[]).includes(c)?'checked':''}>${esc(c)}</label>`).join('')}</div>
  <h3 style="margin:16px 0 6px">Especialidades</h3><div class="chk">${ESPS.map(c=>`<label><input type="checkbox" name="c_esp" value="${esc(c)}" ${(f.especialidades||[]).includes(c)?'checked':''}>${esc(c)}</label>`).join('')}</div>
  <label class="f" style="margin-top:12px">Observações<textarea id="c_obs" style="min-height:80px">${esc(f.obs||'')}</textarea></label><p class="note" id="c_msg"></p><div class="row"><button class="btn" data-act="saveF" data-id="${esc(id||'')}">Salvar</button></div></div>`}
async function saveF(id){const g=k=>$('#c_'+k).value.trim(),d=cnpjNum(g('cnpj')),msg=$('#c_msg');
  if(!g('nome'))return msg.textContent='Informe o nome fantasia.';if(!cnpjOk(d))return msg.textContent='CNPJ inválido — confira os 14 dígitos.';
  const dup=[...S.F.values()].find(f=>f.cnpjNum===d&&f.id!==id);if(dup)return msg.textContent=`Esse CNPJ já está cadastrado: ${dup.nome} (${dup.id}).`;
  const cats=[...document.querySelectorAll('[name=c_cat]:checked')].map(x=>x.value);if(!cats.length)return msg.textContent='Marque ao menos uma categoria.';
  const ch={nome:g('nome'),razao:g('razao'),cnpj:cnpjFmt(d),cnpjNum:d,cnpjValido:true,cidade:g('cidade'),uf:$('#c_uf').value,contato:g('contato'),telefone:g('telefone'),email:g('email'),nacional:$('#c_nacional').value,ufsDiretas:g('ufsDiretas'),equipeInstalacao:$('#c_equipeInstalacao').value,aceitaVT:$('#c_aceitaVT').value,categorias:cats,area:CATS.find(c=>c[0]===cats[0])[1],especialidades:[...document.querySelectorAll('[name=c_esp]:checked')].map(x=>x.value),obs:$('#c_obs').value};
  let nid=id;if(!id){const n=Math.max(0,...[...S.F.keys()].map(k=>Number(k.slice(4))||0))+1;nid='FOR-'+String(n).padStart(3,'0')}
  const full={...(id?S.F.get(id):{homologacao:{status:STATUS[0]},origem:'Cadastro no sistema '+fmtD(today()),capacidade:{},equipamentos:{},servicos:[]}),...ch,id:nid};
  if(await grava(sb.from('fornecedores').upsert(paraForn(full)),id?'Cadastro atualizado.':'Fornecedor cadastrado.'))openF(nid)}

/* ---------- cotações ---------- */
function cotTable(q){return `<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Job / cliente</th><th>Item</th><th>Fornecedor</th><th>Qtde</th><th>Unitário</th><th>Total</th><th>Camada</th></tr></thead><tbody>${q.map(cotRow).join('')}</tbody></table></div>`}
function cotRow(x){const tot=x.valorTotal??(x.quantidade&&x.valorUnitario?x.quantidade*x.valorUnitario:null);const rd=x.dataPedido&&x.data?Math.round((Date.parse(x.data)-Date.parse(x.dataPedido))/864e5):null;
  return `<tr><td>${esc(fmtD(x.data))}${rd!=null&&rd>=0?`<div class="meta">resposta em ${rd} d</div>`:''}</td><td>${esc([x.job,x.cliente].filter(Boolean).join(' · '))}</td><td><b>${esc(x.item)}</b><div class="meta">${esc(x.especificacao||'')}</div></td><td>${esc(x.fornecedorId?nome(x.fornecedorId):x.fornecedorNome||'')}</td><td class="n">${esc(x.quantidade??'')} ${esc(x.unidade||'')}</td><td class="n">${esc(brl(x.valorUnitario))}</td><td class="n">${esc(brl(tot))}</td><td>${esc(x.camada||'')}</td></tr>`}
function rCot(){const fo=$('#qfor').value;$('#qfor').innerHTML='<option value="">Todos os fornecedores</option>'+fs().map(f=>`<option value="${esc(f.id)}">${esc(f.nome)}</option>`).join('');$('#qfor').value=fo;
  const q=low($('#qq').value).split(/\s+/).filter(Boolean),c=$('#qcam').value;
  const r=S.Q.filter(x=>(!c||x.camada===c)&&(!fo||x.fornecedorId===fo)&&(!q.length||(h=>q.every(w=>h.includes(w)))(low([x.item,x.especificacao,x.job,x.cliente,nome(x.fornecedorId),x.fornecedorNome].join(' ')))));
  $('#qcount').textContent=`${r.length} cotações`;$('#qBody').innerHTML=r.length?r.map(cotRow).join(''):`<tr><td colspan="8"><div class="empty">Nenhuma cotação ainda.</div></td></tr>`}
function novoQ(){$('#ov').classList.add('on');cur=null;const i=(k,t,ph='',ty='text')=>`<label class="f">${t}<input type="${ty}" id="q_${k}" placeholder="${esc(ph)}" ${ty==='number'?'step="any" min="0"':''}></label>`;
  $('#mod').innerHTML=`<div class="mhead"><h2>Registrar cotação</h2><button class="x" aria-label="Fechar">✕</button></div><div class="mbody"><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
  ${i('job','Código do job','SEA-0000')}${i('cliente','Cliente / marca')}${i('item','Item / material *')}<label class="f">Fornecedor *<select id="q_for">${fs().map(f=>`<option value="${esc(f.id)}">${esc(f.nome)}</option>`).join('')}</select></label>
  ${i('qtd','Quantidade','','number')}${i('un','Unidade','un')}${i('vu','Valor unitário (R$)','','number')}<label class="f">Camada do custo<select id="q_cam">${CAMADAS.map(c=>`<option ${c==='Cotado'?'selected':''}>${c}</option>`).join('')}</select></label>
  <label class="f">Data do pedido de cotação<input type="date" id="q_dp"></label><label class="f">Data em que o orçamento chegou<input type="date" id="q_dt" value="${today()}"></label>${i('reg','Região de entrega')}${i('prazo','Prazo de produção (dias)','','number')}${i('cond','Condições')}</div>
  <label class="f" style="margin-top:10px">Especificação técnica<textarea id="q_esp" style="min-height:80px"></textarea></label><p class="note" id="q_msg"></p><div class="row"><button class="btn" data-act="saveQ">Salvar cotação</button></div></div>`}
async function saveQ(){const g=k=>$('#q_'+k).value.trim();if(!g('item'))return $('#q_msg').textContent='Informe o item.';const num=k=>g(k)===''?null:Number(g(k));
  if(await grava(sb.from('cotacoes').insert({fornecedor_id:$('#q_for').value,dados:{job:g('job'),cliente:g('cliente'),item:g('item'),quantidade:num('qtd'),unidade:g('un'),valorUnitario:num('vu'),camada:$('#q_cam').value,data:g('dt'),dataPedido:g('dp'),regiao:g('reg'),prazoDias:num('prazo'),condicoes:g('cond'),especificacao:g('esp'),origem:'manual'}}),'Cotação registrada.'))closeOv()}

/* ---------- IA: briefing + aprendizado ---------- */
let lastB=null;
$('#bGo').addEventListener('click',async()=>{const txt=$('#bTxt').value.trim();if(txt.length<15)return $('#bMsg').textContent='Cole um briefing com mais detalhes.';
  const b=$('#bGo');b.disabled=true;$('#bMsg').innerHTML='<span class="spin"></span> Lendo o briefing e cruzando com a base…';
  try{const r=await fn('ia-sugerir',{briefing:txt});lastB=r;rBrief(r.resultado,r.id);$('#bMsg').textContent=''}catch(e){$('#bMsg').textContent=e.message}finally{b.disabled=false}});
function rBrief(r,sid){const sug=(r?.sugestoes||[]).filter(s=>S.F.has(s.id));const li=a=>(a||[]).filter(Boolean).map(x=>`<li>${esc(x)}</li>`).join('');
  $('#bOut').innerHTML=`<div class="panel" style="display:grid;gap:12px"><div><h3>Entendimento</h3><p style="margin:6px 0 0">${esc(r?.entendimento||'')}</p></div>
   ${(r?.itens||[]).length?`<div><h3>Itens identificados</h3><ul style="margin:6px 0 0;padding-left:18px">${r.itens.map(i=>`<li><b>${esc(i.item)}</b>${i.quantidade?' — '+esc(i.quantidade):''}<div class="meta">${esc([...(i.materiais||[]),...(i.processos||[])].join(' · '))}${i.observacao?' · '+esc(i.observacao):''}</div></li>`).join('')}</ul></div>`:''}
   <div><h3>Fornecedores sugeridos</h3><div style="display:grid;gap:8px;margin-top:8px">${sug.length?sug.map((s,i)=>{const f=S.F.get(s.id),ad=low(s.aderencia||'');return `<div class="sug ${ad.startsWith('med')?'media':ad.startsWith('bai')?'baixa':''}"><div class="row" style="justify-content:space-between"><b>${i+1}. ${esc(f.nome)}</b><span class="pill">aderência ${esc(s.aderencia||'')}</span></div><div class="meta">${esc([f.cidade,f.uf].filter(Boolean).join('/'))} · <span class="st ${stCls(f.homologacao?.status)}">${esc(f.homologacao?.status||STATUS[0])}</span>${(s.itensAtendidos||[]).length?' · '+esc(s.itensAtendidos.join(', ')):''}</div><div>${esc(s.motivo||'')}</div>${s.atencao?`<div class="meta"><b>Conferir:</b> ${esc(s.atencao)}</div>`:''}<div><button class="btn min" data-open="${esc(f.id)}" style="min-height:36px;padding:6px 12px">Abrir ficha</button></div></div>`}).join(''):'<div class="empty">Nenhum fornecedor da base atende este briefing.</div>'}</div></div>
   ${(r?.lacunas||[]).filter(Boolean).length?`<div><h3>Lacunas da base</h3><ul style="margin:6px 0 0;padding-left:18px">${li(r.lacunas)}</ul></div>`:''}
   ${(r?.perguntas||[]).filter(Boolean).length?`<div><h3>Perguntas para o cliente / atendimento</h3><ul style="margin:6px 0 0;padding-left:18px">${li(r.perguntas)}</ul></div>`:''}
   ${sid?`<div class="panel" style="background:var(--card)"><h3>Ensine a IA com este resultado</h3><p class="note">Sua resposta entra na memória: nos próximos briefings parecidos, quem foi contratado sobe e o que não ajudou cai.</p>
     <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px"><label class="f">A sugestão ajudou?<select id="fb_util"><option value="">—</option><option value="sim">Sim</option><option value="nao">Não</option></select></label>
     <label class="f">Fornecedor contratado<select id="fb_esc"><option value="">Ainda não sei / nenhum</option>${fs().map(f=>`<option value="${esc(f.id)}">${esc(f.nome)}</option>`).join('')}</select></label></div>
     <label class="f" style="margin-top:8px">Comentário (por que sim ou não)<input type="text" id="fb_com"></label><div class="row" style="margin-top:8px"><button class="btn sec" id="fb_ok" data-sid="${esc(sid)}">Enviar para a IA aprender</button></div></div>`:''}
   <p class="note">Sugestão gerada por IA a partir da base. Confirme capacidade e preço com o fornecedor antes de seguir.</p></div>`}
$('#bOut').addEventListener('click',async e=>{const o=e.target.closest('[data-open]');if(o)return openF(o.dataset.open);
  if(e.target.id==='fb_ok'){const u=$('#fb_util').value,esc_=$('#fb_esc').value;if(!u&&!esc_)return toast('Diga se ajudou ou quem foi contratado.');e.target.disabled=true;
    const{error}=await sb.from('sugestoes').update({feedback:{util:u===''?null:u==='sim',escolhido:esc_||null,comentario:$('#fb_com').value.trim(),em:today()}}).eq('id',e.target.dataset.sid);
    if(error){e.target.disabled=false;return toast('Não foi possível enviar: '+erroTxt(error))}toast('Obrigado — a IA vai usar isso nos próximos briefings.');e.target.textContent='Enviado'}});

/* ---------- ensinar ---------- */
let lastE=null;
const carregarJS=(()=>{const c={};return u=>c[u]||(c[u]=new Promise((ok,er)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>{delete c[u];er(new Error('Não consegui carregar o leitor de arquivo. Verifique a internet.'))};document.head.appendChild(s)}))})();
const b64=buf=>{let s='';const a=new Uint8Array(buf);for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode.apply(null,a.subarray(i,i+32768));return btoa(s)};
async function lerPorIA(f,buf){if(f.size>4e6)throw new Error('arquivo acima de 4 MB para leitura pela IA');const r=await fn('ia-ensinar',{acao:'extrair',nome:f.name,mime:f.type||(/\.pdf$/i.test(f.name)?'application/pdf':'image/jpeg'),base64:b64(buf)});return r.texto||''}
async function lerArquivo(f){const ext=(f.name.match(/\.([^.]+)$/)||[])[1]?.toLowerCase()||'';
  if(f.size>15e6)throw new Error('arquivo acima de 15 MB');
  if(['xlsx','xls','xlsm','ods','csv'].includes(ext)){const wb=XLSX.read(await f.arrayBuffer(),{type:'array'});
    return wb.SheetNames.map(n=>{const ws=wb.Sheets[n];if(ws['!cols'])ws['!cols'].forEach(c=>c&&delete c.hidden);const ln=XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:'',blankrows:false}).map(r=>r.map(c=>String(c).replace(/\s+/g,' ').trim()).filter(c=>c&&!/^(TRUE|FALSE|VERDADEIRO|FALSO)$/i.test(c)).join(' | ')).filter(Boolean).join('\n');return ln?`--- Aba: ${n} ---\n${ln}`:''}).filter(Boolean).join('\n\n')}
  if(ext==='docx'){await carregarJS('https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js');return (await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()})).value}
  if(ext==='doc')throw new Error('formato .doc antigo: abra no Word e salve como .docx ou PDF');
  if(ext==='pdf'){const buf=await f.arrayBuffer();await carregarJS('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js');
    pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    const pdf=await pdfjsLib.getDocument({data:buf.slice(0)}).promise;let t='';for(let p=1;p<=Math.min(pdf.numPages,60);p++){const c=await (await pdf.getPage(p)).getTextContent();let y=null;for(const it of c.items){if(y!==null&&Math.abs(it.transform[5]-y)>2)t+='\n';else if(y!==null)t+=' ';t+=it.str;y=it.transform[5]}t+='\n\n'}
    if(t.replace(/\s/g,'').length>=60*Math.min(pdf.numPages,3))return t;return lerPorIA(f,buf)}  /* PDF escaneado: a IA lê a imagem */
  if(['png','jpg','jpeg','webp'].includes(ext))return lerPorIA(f,await f.arrayBuffer());
  if(ext==='msg')throw new Error('e-mail do Outlook (.msg): no Outlook use Arquivo → Salvar como → .eml ou imprima em PDF');
  return f.text()}
let eAnexos=[];
document.addEventListener('click',e=>{const b=e.target.closest('[data-arqk]');if(b){e.preventDefault();abrirArquivo(b.dataset.arqk)}});
async function anexar(files){files=[...files];if(!files.length)return;const msg=$('#eMsg');
  for(const f of files){msg.innerHTML=`<span class="spin"></span> Lendo ${esc(f.name)}…`;
    try{let sea=false;if(/\.(xlsx|xls|xlsm)$/i.test(f.name)){try{sea=!!lerPlanilhaSEA(XLSX.read(await f.arrayBuffer(),{type:'array'}))}catch(_){}}
      const t=(await lerArquivo(f)).trim();if(!t){toast(`${f.name}: não encontrei texto no arquivo.`);continue}
      eAnexos.push({f,texto:t,sea});if(!$('#eTit').value)$('#eTit').value=f.name.replace(/\.[^.]+$/,'')}catch(e){toast(`${f.name}: ${e.message}`)}}
  msg.textContent='';rAnexos()}
function rAnexos(){const n=eAnexos.reduce((s,a)=>s+a.texto.length,0);
  $('#eAnx').innerHTML=eAnexos.map((a,i)=>`<span class="chip" title="${esc(a.f.name)}">📄 ${esc(a.f.name.length>42?a.f.name.slice(0,40)+'…':a.f.name)} <span style="font-weight:400;opacity:.75">lido ✓</span><button class="x" data-anx="${i}" aria-label="Tirar ${esc(a.f.name)}" style="border:0;background:transparent;cursor:pointer;color:inherit;font-size:14px;min-height:28px;min-width:28px">✕</button></span>`).join(' ')
   +(eAnexos.some(a=>a.sea)?`<p class="note" style="margin-top:8px">Uma planilha parece ser <b>Planilha SEA de projeto</b>. Para comparar venda e custo, importe em <a href="#projetos">Projetos</a>; aqui ela vira só conhecimento para a IA.</p>`:'')
   +(n>60000?'<p class="note">Os anexos são grandes: a IA analisa os primeiros 60 mil caracteres.</p>':'')}
$('#eAnx').addEventListener('click',e=>{const b=e.target.closest('[data-anx]');if(!b)return;eAnexos.splice(+b.dataset.anx,1);rAnexos()});
$('#eFile').addEventListener('change',async e=>{await anexar(e.target.files);e.target.value=''});
{const z=$('#eTxt');['dragover','dragenter'].forEach(ev=>z.addEventListener(ev,e=>{e.preventDefault();z.classList.add('drop')}));['dragleave','drop'].forEach(ev=>z.addEventListener(ev,()=>z.classList.remove('drop')));z.addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer.files.length)anexar(e.dataTransfer.files)})}
$('#eGo').addEventListener('click',async()=>{const nota=$('#eTxt').value.trim();const txt=[nota,...eAnexos.map(a=>`=== Arquivo: ${a.f.name} ===\n${a.texto}`)].filter(Boolean).join('\n\n');if(txt.length<20)return $('#eMsg').textContent='Anexe um arquivo ou escreva o conteúdo antes de analisar.';const b=$('#eGo');b.disabled=true;$('#eMsg').innerHTML='<span class="spin"></span> Analisando…';
  try{const r=await fn('ia-ensinar',{acao:'analisar',tipo:$('#eTipo').value,texto:txt});lastE={txt,r:r.resultado};rE(r.resultado);$('#eMsg').textContent=''}catch(e){$('#eMsg').textContent=e.message}finally{b.disabled=false}});
function rE(r){const fl=r.fornecedores||[],it=(r.itens||[]).filter(i=>i&&i.item),cam=$('#eTipo').value.startsWith('Orçamento')?'Cotado':'Estimado';
  $('#eOut').innerHTML=`<div class="panel" style="display:grid;gap:12px"><label class="f">Resumo<textarea id="r_res" style="min-height:90px">${esc(r.resumo||'')}</textarea></label><label class="f">Tags (separe por vírgula)<input type="text" id="r_tags" value="${esc((r.tags||[]).join(', '))}"></label>
   <div><h3>Fornecedores citados</h3><div class="tags" style="margin-top:6px">${fl.length?fl.map(x=>`<span class="tag">${esc(x.nome)}${S.F.has(x.id)?' → '+esc(x.id):' (fora da base)'}</span>`).join(''):'<span class="note">Nenhum.</span>'}</div></div>
   ${it.length?`<div><h3>Itens com valor (${it.length})</h3><label class="row note" style="margin:4px 0"><input type="checkbox" id="r_salvaQ" checked> Registrar como cotações com camada <select id="r_cam" style="width:auto;min-height:34px;padding:4px 8px">${CAMADAS.map(c=>`<option ${c===cam?'selected':''}>${c}</option>`).join('')}</select></label>${cotTable(it.map(i=>({...i,data:today(),camada:'—'})))}</div>`:''}
   <label class="f">Aprendizados (um por linha)<textarea id="r_apr" style="min-height:80px">${esc((r.aprendizados||[]).filter(Boolean).join('\n'))}</textarea></label><div class="row"><button class="btn" id="r_ok">Salvar na base de ensino</button></div></div>`;
  if(!$('#eJob').value&&r.job)$('#eJob').value=r.job;if(!$('#eCli').value&&(r.cliente||r.marca))$('#eCli').value=[r.cliente,r.marca].filter(Boolean).join(' / ')}
$('#eOut').addEventListener('click',async e=>{if(e.target.id!=='r_ok'||!lastE)return;const r=lastE.r;e.target.disabled=true;
  const fids=[...new Set([...(r.fornecedores||[]).map(x=>x.id),...(r.itens||[]).map(i=>i.fornecedorId)].filter(id=>S.F.has(id)))];
  const itens=(r.itens||[]).filter(i=>i&&i.item);const dados={tipo:$('#eTipo').value,titulo:$('#eTit').value.trim()||cut(r.resumo,90),job:$('#eJob').value.trim(),cliente:$('#eCli').value.trim(),resumo:$('#r_res').value.trim(),tags:$('#r_tags').value.split(',').map(s=>s.trim()).filter(Boolean),fornecedores:fids,aprendizados:$('#r_apr').value.split('\n').map(s=>s.trim()).filter(Boolean),itens};
  const cam=$('#r_cam')?.value;const cots=$('#r_salvaQ')?.checked?itens.map(i=>({...i,camada:cam})):[];
  try{const arquivos=[];for(const a of eAnexos){try{arquivos.push({nome:a.f.name,path:await subirArquivo('ensino',a.f)})}catch(err){toast(err.message)}}if(arquivos.length)dados.arquivos=arquivos;
    const x=await fn('ia-ensinar',{acao:'salvar',dados,texto:lastE.txt,cotacoes:cots.map(c=>arquivos[0]?{...c,arquivo:arquivos[0].path}:c)});toast(`Salvo na base de ensino${x.cotacoes?` e ${x.cotacoes} cotação(ões) registrada(s)`:''}.`);$('#eOut').innerHTML='<div class="empty">Salvo. Anexe ou escreva o próximo conteúdo.</div>';$('#eTxt').value='';$('#eTit').value='';eAnexos=[];rAnexos();lastE=null;await carregar()}catch(err){toast(err.message);e.target.disabled=false}});
function kItem(x){return `<details style="border-bottom:1px solid var(--line);padding:8px 0"><summary style="cursor:pointer"><b>${esc(x.titulo||x.tipo)}</b> <span class="meta">· ${esc(x.tipo)} · ${esc(fmtD(x.data))}${x.job?' · '+esc(x.job):''}${x.cliente?' · '+esc(x.cliente):''}</span></summary>${(x.arquivos||[]).length&&ESCREVE()?`<div class="row" style="gap:6px;margin-top:6px">${x.arquivos.map(f=>`<button class="btn min" data-arqk="${esc(f.path)}" style="min-height:30px;padding:2px 10px">📄 ${esc(f.nome)}</button>`).join('')}</div>`:''}<p style="margin:8px 0">${esc(x.resumo||'')}</p>${(x.tags||[]).length?`<div class="tags">${x.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div>`:''}${(x.fornecedores||[]).length?`<p class="meta">Fornecedores: ${esc(x.fornecedores.map(nome).join(', '))}</p>`:''}${(x.aprendizados||[]).length?`<ul style="margin:6px 0;padding-left:18px">${x.aprendizados.map(a=>`<li>${esc(a)}</li>`).join('')}</ul>`:''}</details>`}
function rK(){const q=low($('#kq').value).split(/\s+/).filter(Boolean);const r=S.K.filter(x=>!q.length||(h=>q.every(w=>h.includes(w)))(low([x.titulo,x.resumo,x.job,x.cliente,(x.tags||[]).join(' ')].join(' '))));$('#kList').innerHTML=r.length?r.map(kItem).join(''):'<div class="empty">Nenhum registro ainda.</div>'}

/* ---------- usuários ---------- */
let USERS=[];
async function rUsers(force){if(force||!USERS.length){try{USERS=(await fn('admin-usuarios',{acao:'listar'})).usuarios}catch(e){$('#uList').textContent=e.message;return}}
  $('#uList').innerHTML=`<div class="scroll"><table class="stack"><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Situação</th><th></th></tr></thead><tbody>${USERS.map(u=>`<tr><td>${esc(u.nome||'—')}</td><td>${esc(u.email)}</td><td><select data-u="${esc(u.id)}" data-k="papel" style="min-height:36px;padding:4px 8px">${Object.entries(PAPEL_NOME).map(([k,t])=>`<option value="${k}" ${k===u.papel?'selected':''}>${t}</option>`).join('')}</select></td><td>${u.ativo?(u.trocar_senha?'<span class="st v">Aguardando 1º acesso</span>':'<span class="st h">Ativo</span>'):'<span class="st x">Bloqueado</span>'}</td><td><div class="row"><button class="btn min" data-u="${esc(u.id)}" data-k="ativo" style="min-height:34px;padding:4px 10px">${u.ativo?'Bloquear':'Reativar'}</button><button class="btn min" data-u="${esc(u.id)}" data-k="senha" style="min-height:34px;padding:4px 10px">Definir senha</button>${u.id===EU.id?'':`<button class="btn min" data-u="${esc(u.id)}" data-k="excluir" style="min-height:34px;padding:4px 10px;color:var(--bad)">${uArm===u.id?'Confirmar exclusão':'Excluir'}</button>`}</div></td></tr>`).join('')}</tbody></table></div>`}
const gerarSenha=()=>{const c='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';const a=new Uint32Array(10);crypto.getRandomValues(a);return [...a].map(x=>c[x%c.length]).join('')};
$('#uGerar').addEventListener('click',()=>{$('#uSenha').value=gerarSenha()});
$('#uCriar').addEventListener('click',async()=>{const b=$('#uCriar');b.disabled=true;$('#uMsg').textContent='';
  try{const email=$('#uEmail').value.trim(),senha=$('#uSenha').value;await fn('admin-usuarios',{acao:'criar',nome:$('#uNome').value.trim(),email,papel:$('#uPapel').value,senha});
    $('#uMsg').textContent=`Usuário criado. Envie ao colega: endereço do sistema, e-mail ${email} e a senha provisória ${senha}.`;$('#uNome').value=$('#uEmail').value=$('#uSenha').value='';await rUsers(true)}catch(e){$('#uMsg').textContent=e.message}finally{b.disabled=false}});
$('#uList').addEventListener('change',async e=>{const s=e.target.closest('select[data-u]');if(!s)return;try{await fn('admin-usuarios',{acao:'alterar',id:s.dataset.u,papel:s.value});toast('Perfil alterado.');await rUsers(true)}catch(err){toast(err.message);await rUsers(true)}});
let uArm=null;
$('#uList').addEventListener('click',async e=>{const b=e.target.closest('button[data-u]');if(!b)return;const u=USERS.find(x=>x.id===b.dataset.u);
  try{if(b.dataset.k==='ativo'){await fn('admin-usuarios',{acao:'alterar',id:u.id,ativo:!u.ativo});toast(u.ativo?'Usuário bloqueado.':'Usuário reativado.');await rUsers(true)}
    else if(b.dataset.k==='excluir'){if(uArm!==u.id){uArm=u.id;return rUsers()}uArm=null;await fn('admin-usuarios',{acao:'excluir',id:u.id});toast(`${u.email} excluído. Você já pode cadastrar de novo.`);await rUsers(true)}
    else senhaModal(u)}catch(err){uArm=null;toast(err.message);await rUsers(true)}});
function senhaModal(u){$('#ov').classList.add('on');cur=null;
  $('#mod').innerHTML=`<div class="mhead"><div><h2>Definir senha</h2><div style="opacity:.85;font-size:13px;margin-top:4px">${esc(u.nome||'')} · ${esc(u.email)}</div></div><button class="x" aria-label="Fechar">✕</button></div><div class="mbody">
   <p class="note">Escolha a senha provisória (8 caracteres ou mais) ou use a gerada. No primeiro acesso a pessoa cria a própria senha.</p>
   <div class="row" style="margin-top:8px"><input type="text" id="nsVal" value="${esc(gerarSenha())}" style="flex:1 1 240px;font-size:18px;letter-spacing:.04em"><button class="btn min" id="nsGerar">Gerar outra</button></div>
   <div class="row" style="margin-top:12px"><button class="btn" id="nsSalvar" data-u="${esc(u.id)}">Salvar senha</button></div><div id="nsOk" style="margin-top:14px"></div></div>`}
$('#mod').addEventListener('click',async e=>{if(e.target.id==='nsGerar'){$('#nsVal').value=gerarSenha();return}
  if(e.target.id==='nsCopiar'){try{await navigator.clipboard.writeText($('#nsTxt').textContent);toast('Copiado.')}catch(_){toast('Selecione o texto e copie com Ctrl+C.')}return}
  if(e.target.id!=='nsSalvar')return;const s=$('#nsVal').value.trim();if(s.length<8)return toast('Use pelo menos 8 caracteres.');const u=USERS.find(x=>x.id===e.target.dataset.u);e.target.disabled=true;
  try{await fn('admin-usuarios',{acao:'nova-senha',id:u.id,senha:s});const txt=`Acesso ao sistema de fornecedores: ${location.origin+location.pathname} · e-mail: ${u.email} · senha provisória: ${s}`;
    $('#nsOk').innerHTML=`<div class="panel" style="background:var(--okSoft,#e6f6ee)"><b>Senha salva.</b> Envie ao colega:<p id="nsTxt" style="margin:8px 0;user-select:all">${esc(txt)}</p><button class="btn min" id="nsCopiar">Copiar</button></div>`;await rUsers(true)}catch(err){toast(err.message);e.target.disabled=false}});

/* ---------- importação do Forms (planilha baixada) ---------- */
const REGRAS=[["comunicacao visual","Comunicação Visual"],["grafica","Gráfica"],["press kit","Gráfica"],["cenografia","Cenografia"],["marcenaria","Marcenaria"],["serralheria","Serralheria"],["displays","Displays e Acrílico"],["acrilico","Displays e Acrílico"],["fachada","Fachadas"],["fornecedor de materiais","Fornecedor de Materiais"],["brinde","Brindes e Promocionais"],["presentes corporativos","Brindes e Promocionais"],["uniforme","Confecção e Uniformes"],["figurino","Confecção e Uniformes"],["fabricantes de produtos","Fabricante de Produtos"],["servicos de instalacao","Instalação e Rollout"],["logistica","Logística e Manuseio"],["manuseio","Logística e Manuseio"],["locacao de moveis","Locação de Mobiliário"],["sonorizacao","Som, Luz e Audiovisual"],["audiovisual","Som, Luz e Audiovisual"],["produtora de video","Produção de Vídeo e Conteúdo"],["foto e video","Produção de Vídeo e Conteúdo"],["ativacoes interativas","Ativações e Tecnologia Interativa"],["live marketing","Ativações e Tecnologia Interativa"],["games interativos","Ativações e Tecnologia Interativa"],["credenciamento","Credenciamento e Controle de Acesso"],["staff","Staff e Equipes"],["artisticos","Artístico e Beleza"],["beleza","Artístico e Beleza"],["alimentacao","Alimentação e Catering"],["hotsites promocionais","Sistemas e Promoções Comerciais"],["seguros","Seguros"]];
const SERVS=["Instalação","Logística própria","Atendimento emergencial","Produção seriada","Manutenção","Desmontagem","Prototipagem","Mockup funcional","Desenvolvimento técnico / engenharia","Armazenagem"],EQUIPE=["Instaladores","Projetista","Marceneiro","Serralheiro","Operador CNC","Desenhista técnico"];
const CIDS={"santana de parnaiba":"Santana de Parnaíba","sao bernardo do campo":"São Bernardo do Campo","sao caetano do sul":"São Caetano do Sul","campinas":"Campinas","cotia":"Cotia","osasco":"Osasco","recife":"Recife","pirajui":"Pirajuí","jau":"Jaú","indaiatuba":"Indaiatuba","carapicuiba":"Carapicuíba","barueri":"Barueri","guarulhos":"Guarulhos","santo andre":"Santo André","sao paulo":"São Paulo","rio de janeiro":"Rio de Janeiro","belo horizonte":"Belo Horizonte","curitiba":"Curitiba"};
const UFNOME={"sao paulo":"SP","rio de janeiro":"RJ","minas gerais":"MG","pernambuco":"PE","parana":"PR","santa catarina":"SC","rio grande do sul":"RS","bahia":"BA","goias":"GO","espirito santo":"ES","distrito federal":"DF","ceara":"CE"};
const vazio=s=>['','s/n','n/a','na','nao se aplica','nao se aplica.','0','-','.','.,','s/c'].includes(low(String(s??'')).trim());
const cl=s=>vazio(s)?'':String(s).trim();
const tit=s=>{s=String(s||'').replace(/\s+/g,' ').trim();if(s!==s.toUpperCase()&&s!==s.toLowerCase())return s;return s.toLowerCase().split(' ').map((w,i)=>/^ltda\.?$/.test(w)?'Ltda':['me','epp','pdv','hk','km2','rm2','djd','taec','mz','ff','dp'].includes(w)?w.toUpperCase():i&&['de','da','do','das','dos','e'].includes(w)?w:w.charAt(0).toUpperCase()+w.slice(1)).join(' ')};
const simnao=s=>{const l=low(s);return l.startsWith('sim')?'Sim':(l.startsWith('nao')||l==='nap')?'Não':''};
const multi=(raw,std)=>{const v=String(raw||'').split(';').map(x=>x.trim()).filter(Boolean);return[v.filter(x=>std.includes(x)),v.filter(x=>!std.includes(x)&&!vazio(x)).join('; ')]};
const estados=raw=>/todos/i.test(raw||'')?'Todos':[...String(raw||'').matchAll(/\(([A-Z]{2})\)/g)].map(m=>m[1]).join('; ');
function cidadeUf(raw,end){const t=low(raw)+' '+low(end);const k=Object.keys(CIDS).find(c=>t.includes(c));let uf='';const m=String(raw||'').match(/\b([A-Z]{2})\b(?!.*\b[A-Z]{2}\b)/);if(m&&UFS.includes(m[1]))uf=m[1];if(!uf){const n=Object.keys(UFNOME).find(x=>low(raw).includes(x));if(n)uf=UFNOME[n]}if(!uf&&k)uf={recife:'PE','rio de janeiro':'RJ','belo horizonte':'MG',curitiba:'PR'}[k]||'SP';return[k?CIDS[k]:tit(raw),uf]}
function montar(r,col){const g=(n,o=0)=>{const i=col(n,o);return i<0?'':String(r[i]??'').trim()};
  const d=cnpjNum(g('cnpj')),razao=g('razão social').replace(/\s+/g,' '),fant=cl(g('nome fantasia'))||razao,[cid,uf]=cidadeUf(g('cidade / estado'),g('endereço completo')),t=low(g('tipo de fornecedor')),cats=[];for(const[k,c]of REGRAS)if(t.includes(k)&&!cats.includes(c))cats.push(c);
  const[esp,espO]=multi(g('marque as especialidades que são atendidas pela sua empresa'),ESPS),[srv,srvO]=multi(g('marque os serviços que são oferecidos pela sua empresa'),SERVS),[eq,eqO]=multi(g('estrutura técnica disponível'),EQUIPE);
  const cap={},put=(k,v)=>{v=cl(v);if(v)cap[k]=v};put('Gráficos – m² impressos/mês',g('1 - materiais gráficos / comunicação visual'));put('Gráficos – peças/mês',g('1 - materiais gráficos / comunicação visual',1));put('Displays – unidades/mês',g('2 - displays / comunicação visual estrutural'));put('Cenografia – estruturas médio porte/mês',g('3 - cenografia / marcenaria / serralheria'));put('Cenografia – projetos simultâneos',g('3 - cenografia / marcenaria / serralheria',1));put('Instalação – instalações simultâneas/semana',g('4 - serviços de instalação / rollout'));put('Instalação – PDVs instalados/mês',g('4 - serviços de instalação / rollout',1));
  put('Capacidade de pico',g('capacidade de pico').replace(/;/g,''));put('Produção interna',g('produção interna (%)'));put('Produção terceirizada',g('produção terceirizada (%)'));put('Lead time médio',g('lead time médio por tipo de material'));put('Gargalos declarados',g('principais gargalos produtivos'));put('Área total (m²)',g('área total (m²)'));put('Pé-direito',g('pé-direito'));put('Área marcenaria',g('área de marcenaria'));put('Área serralheria',g('área de serralheria'));put('Área impressão',g('área de impressão'));put('Área montagem',g('área de montagem / pré-montagem'));put('Área estoque',g('área de estoque'));
  const doca=simnao(g('possui doca para carga/descarga?'));if(doca)cap['Doca?']=doca;put('Equipe fixa',g('equipe fixa'));put('Freelancers',g('freelancers / terceiros'));const et=[...eq,...(eqO?[eqO]:[])].join('; ');if(et)cap['Equipe técnica']=et;put('Responsável técnico',g('possui responsável técnico?'));if(espO)cap['Especialidades (outras)']=espO;if(srvO)cap['Serviços (outros)']=srvO;
  const eqp={},pe=(k,v)=>{v=cl(v);if(v)eqp[k]=v},ml=s=>String(s||'').split(';').map(x=>x.trim()).filter(x=>!vazio(x)).join('; ');pe('Impressão digital',g('impressão digital (tipo / largura / tecnologia)'));pe('CNC Router',g('cnc router (área útil / espessura máx.)'));pe('Laser',g('laser (co₂ / fibra – área útil)'));pe('Dobradeira / Calandra',g('dobradeira / calandra'));pe('Solda',ml(g('tipo de solda')));pe('Pintura',ml(g('tipo de pintura')));pe('Corte e vinco',g('corte e vinco'));pe('Laminação / acabamento',g('laminação / acabamento'));pe('Softwares',g('softwares utilizados'));
  const ano=(g('ano de fundação').match(/(19|20)\d{2}/)||[''])[0];
  return{semFantasia:!cl(g('nome fantasia')),teste:['d','a','teste'].includes(low(razao))||low(g('cnpj'))==='d',decl:{nome:tit(fant),razao,cnpj:cnpjFmt(d),cnpjNum:d,cnpjValido:cnpjOk(d),categorias:cats,area:cats.length?CATS.find(c=>c[0]===cats[0])[1]:'',cidade:cid,uf,endereco:g('endereço completo').replace(/\s+/g,' '),contato:g('contato principal (nome / cargo)').replace(/\s+/g,' '),telefone:g('telefone'),email:g('e-mail').toLowerCase(),nacional:simnao(g('atende nível nacional?')),ufsDiretas:estados(g('estados atendidos diretamente')),ufsParceiros:estados(g('estados via parceiros')),equipeInstalacao:simnao(g('possui equipe própria de instalação?')),aceitaVT:simnao(g('aceita visita técnica da agência?')),jaAtendeu4zero4:simnao(g('já atendeu alguma agência do grupo 4zero4?')),anoFundacao:ano?Number(ano):'',colaboradores:g('número total de colaboradores'),regime:g('em qual regime tributário está a sua empresa?'),prazoPagamento:g('prazo médio de pagamento aceito'),formaPagamento:g('forma de pagamento padrão'),contrato:simnao(g('trabalha com contrato?')),garantia:simnao(g('possui termo de garantia?')),tempoGarantia:cl(g('qual tempo de garantia concedido para o cliente?')),controleQualidade:simnao(g('possui controle de qualidade?')),clientes:cl(g('principais clientes / marcas atendidas')),diferencial:cl(g('diferencial competitivo declarado')),especialidades:esp,servicos:srv,capacidade:cap,equipamentos:eqp}}}
$('#fxFile').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;const m=$('#fxMsg');m.innerHTML='<span class="spin"></span> Lendo a planilha…';
  try{const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});const A=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});
    const hi=A.findIndex(r=>/^id$/i.test(String(r[0]).trim()));if(hi<0)throw new Error('Não achei a linha de cabeçalho (coluna "ID").');
    const H=A[hi].map(h=>low(String(h)).trim().replace(/\.$/,'').replace(/\d+$/,'').replace(/\.$/,'').trim());
    const col=(n,occ=0)=>{const x=low(n);let k=-1;for(let i=0;i<H.length;i++)if(H[i]===x&&k++===occ-1)return i;return -1};if(col('cnpj')<0)throw new Error('Coluna CNPJ não encontrada.');
    const rows=A.slice(hi+1).filter(r=>/^\d+$/.test(String(r[0]).trim()));
    const{data:cs}=await sb.from('config').select('valor').eq('chave','sync_forms').maybeSingle();const ult=Number(cs?.valor?.ultimoId)||0;
    const novas=rows.filter(r=>Number(r[0])>ult),maxId=Math.max(ult,...rows.map(r=>Number(r[0])||0));
    const porCnpj=new Map(),rev=[];for(const r of novas){const x=montar(r,col);if(x.teste)continue;if(!x.decl.cnpjValido){rev.push(`${x.decl.nome||'(sem nome)'} — CNPJ "${String(r[col('cnpj')]||'').trim()}"`);if(!x.decl.cnpjNum)continue}porCnpj.set(x.decl.cnpjNum,x)}
    let nov=0,at=0;const base=new Map([...S.F.values()].map(f=>[f.cnpjNum,f]));let n=Math.max(0,...[...S.F.keys()].map(k=>Number(k.slice(4))||0));
    for(const[c,x]of porCnpj){const f=base.get(c);const d=x.decl;if(f){if(!d.categorias.length){delete d.categorias;delete d.area}if(x.semFantasia)delete d.nome;const{error}=await sb.from('fornecedores').upsert(paraForn({...f,...d}));if(error)throw error;at++}
      else{const id='FOR-'+String(++n).padStart(3,'0');const{error}=await sb.from('fornecedores').insert(paraForn({...d,id,homologacao:{status:STATUS[0]},origem:'Forms '+fmtD(today())}));if(error)throw error;nov++}}
    if(maxId>ult)await sb.from('config').upsert({chave:'sync_forms',valor:{ultimoId:maxId,em:today()}});
    m.textContent=`${novas.length} resposta(s) nova(s) desde a nº ${ult}: ${nov} fornecedor(es) novo(s), ${at} atualizado(s)${rev.length?`, ${rev.length} com CNPJ a revisar (${rev.join('; ')})`:''}.`;await carregar()}
  catch(err){m.textContent='Falhou: '+erroTxt(err)}});

/* ---------- exportar ---------- */
const csv=rows=>rows.map(r=>r.map(v=>{v=v==null?'':String(v);return /[";\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(';')).join('\r\n');
const baixar=(nomeArq,txt)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+txt],{type:'text/csv;charset=utf-8'}));a.download=nomeArq;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
$('#expF').addEventListener('click',()=>baixar('fornecedores-materiais.csv',csv([["ID","Nome","Razão social","CNPJ","Categorias","Especialidades","Cidade","UF","Contato","Telefone","E-mail","Atende nacional","UFs diretas","Instalação própria","Aceita VT","Status homologação","Nota","Classe","Nível","Data VT","Validade"],...fs().map(f=>{const h=f.homologacao||{};return [f.id,f.nome,f.razao,f.cnpj,(f.categorias||[]).join(', '),(f.especialidades||[]).join(', '),f.cidade,f.uf,f.contato,f.telefone,f.email,f.nacional,f.ufsDiretas,f.equipeInstalacao,f.aceitaVT,h.status||STATUS[0],h.nota??'',h.classe||'',h.nivel||'',fmtD(h.dataVT),fmtD(h.validade)]})])));
$('#expQ').addEventListener('click',()=>baixar('cotacoes-materiais.csv',csv([["Data","Data do pedido","Job","Cliente","Item","Especificação","Fornecedor","Qtde","Unidade","Valor unitário","Valor total","Camada","Região","Prazo (dias)","Condições","Origem"],...S.Q.map(x=>[fmtD(x.data),fmtD(x.dataPedido),x.job,x.cliente,x.item,x.especificacao,x.fornecedorId?nome(x.fornecedorId):x.fornecedorNome,x.quantidade,x.unidade,x.valorUnitario,x.valorTotal,x.camada,x.regiao,x.prazoDias,x.condicoes,x.origem])])));

/* ---------- eventos ---------- */
for(const id of ['fq','fcat','fuf','fst','fesp','finst','fvt'])$('#'+id).addEventListener('input',rLista);
for(const id of ['qq','qcam','qfor'])$('#'+id).addEventListener('input',rCot);
$('#kq').addEventListener('input',rK);
$('#fChip').addEventListener('click',e=>{if(e.target.id==='chipX'){filtroIds=null;rLista()}});
$('#flist').addEventListener('click',e=>{const c=e.target.closest('.card');if(c)openF(c.dataset.id)});
$('#novoF').addEventListener('click',()=>editF(null));$('#novoQ').addEventListener('click',novoQ);
fillSelects();

/* ---------- painel v2 ---------- */
const IC={
 forn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V9l6-4v4l6-4v4l6-4v16z"/><path d="M7 21v-4h4v4"/></svg>',
 ok:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>',
 pend:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
 alert:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
 job:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2"/></svg>',
 cot:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
 doc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6"/></svg>',
 book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/></svg>',
 info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
 imp:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>',
 seta:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>'};
const ST_COR={"Homologado":"var(--ok)","Homologado com ressalvas":"#6fbf73","Em validação":"#f39b2f","Cadastrado (não homologado)":"var(--warn)","Suspenso":"var(--bad)","Inativo":"#9aa0b5"};
let catTodas=false,alFiltro='',geoModo='sede',filtroIds=null;
const dFil=()=>({c:$('#dCat').value,u:$('#dUf').value,s:$('#dSt').value});
function baseDash(){const{c,u,s}=dFil();return fs().filter(f=>(!c||(c==='__sem'?!(f.categorias||[]).length:(f.categorias||[]).includes(c)))&&atende(f,u)&&(!s||(f.homologacao?.status||STATUS[0])===s))}
function irPara(o={}){filtroIds=o.ids?{label:o.label,ids:new Set(o.ids)}:null;const d=dFil();
  $('#fq').value='';$('#fcat').value=o.cat??d.c??'';$('#fuf').value=o.uf??d.u??'';$('#fst').value=o.st??d.s??'';$('#fesp').value='';$('#finst').checked=false;$('#fvt').checked=false;
  if(location.hash==='#fornecedores')rLista();else location.hash='fornecedores'}
function hValida(f){const v=f.homologacao?.validade;return v?dias(v):null}
function alertas(){const all=fs(),A=[];
  const semCnpj=all.filter(f=>f.cnpjValido===false);if(semCnpj.length)A.push({s:'c',t:`${semCnpj.length} fornecedor(es) com CNPJ a confirmar`,d:semCnpj.map(f=>f.nome).join(', '),ids:semCnpj.map(f=>f.id),label:'CNPJ a confirmar'});
  const hv=all.filter(f=>{const n=hValida(f);return n!=null&&n<0});if(hv.length)A.push({s:'c',t:`${hv.length} homologação(ões) vencida(s)`,d:hv.map(f=>f.nome).join(', '),ids:hv.map(f=>f.id),label:'Homologação vencida'});
  if(pode('admin','materiais','produtor')){const dv=S.D.filter(x=>{const n=dias(x.validade);return n!=null&&n<0});for(const x of dv)A.push({s:'c',t:`${x.tipo} vencido — ${nome(x.fornecedorId)}`,d:docSt(x)[0],open:x.fornecedorId,tab:'docs'});
    const dw=S.D.filter(x=>{const n=dias(x.validade);return n!=null&&n>=0&&n<=30});for(const x of dw)A.push({s:'a',t:`${x.tipo} vence em breve — ${nome(x.fornecedorId)}`,d:docSt(x)[0],open:x.fornecedorId,tab:'docs'})}
  const hw=all.filter(f=>{const n=hValida(f);return n!=null&&n>=0&&n<=30});if(hw.length)A.push({s:'a',t:`${hw.length} homologação(ões) vencem em 30 dias`,d:hw.map(f=>f.nome).join(', '),ids:hw.map(f=>f.id),label:'Homologação vencendo'});
  const sc=all.filter(f=>!(f.categorias||[]).length);if(sc.length)A.push({s:'a',t:`${sc.length} fornecedor(es) sem categoria`,d:sc.map(f=>f.nome).join(', '),cat:'__sem'});
  const cc={};for(const f of all)for(const c of f.categorias||[])cc[c]=(cc[c]||0)+1;
  const um=CATS.filter(([c])=>(cc[c]||0)===1).map(([c])=>c),zero=CATS.filter(([c])=>!cc[c]).map(([c])=>c);
  if(zero.length)A.push({s:'a',t:`${zero.length} categoria(s) sem nenhum fornecedor`,d:zero.join(', ')});
  if(um.length)A.push({s:'a',t:`${um.length} categorias dependem de um único fornecedor`,d:um.join(', '),ids:all.filter(f=>(f.categorias||[]).some(c=>um.includes(c))).map(f=>f.id),label:'Categoria com fornecedor único'});
  const nh=all.filter(f=>(f.homologacao?.status||STATUS[0]).startsWith('Cadastrado'));if(nh.length)A.push({s:'i',t:`${nh.length} fornecedores ainda sem visita técnica`,d:'Capacidade e equipamentos são autodeclarados no Forms.',st:STATUS[0]});
  return A}
function donut(pares,total){const R=60,C=2*Math.PI*R;let off=0;
  const segs=pares.map(([k,n])=>{const len=n/total*C,s=`<circle class="seg" data-st="${esc(k)}" cx="80" cy="80" r="${R}" fill="none" stroke="${ST_COR[k]||'var(--mut)'}" stroke-width="24" stroke-dasharray="${len} ${C-len}" stroke-dashoffset="${-off}" transform="rotate(-90 80 80)"><title>${esc(k)}: ${n}</title></circle>`;off+=len;return s}).join('');
  const hom=pares.filter(([k])=>k.startsWith('Homologado')).reduce((s,[,n])=>s+n,0);
  return `<svg viewBox="0 0 160 160" role="img" aria-label="Homologação: ${hom} de ${total}"><circle cx="80" cy="80" r="60" fill="none" stroke="var(--zone)" stroke-width="24"/>${segs}<text x="80" y="78" text-anchor="middle" font-family="Space Grotesk" font-size="28" font-weight="600" fill="currentColor">${total?Math.round(hom/total*100):0}%</text><text x="80" y="98" text-anchor="middle" font-size="11" fill="var(--mut)">homologados</text></svg>
  <div class="leg">${pares.map(([k,n])=>`<button data-st="${esc(k)}"><i style="background:${ST_COR[k]||'var(--mut)'}"></i><span>${esc(k)}</span><em>${n}</em></button>`).join('')}</div>`}
const GRID=[['RR',0,2],['AP',0,4],['AM',1,1],['PA',1,3],['MA',1,4],['CE',1,5],['RN',1,6],['AC',2,0],['RO',2,1],['TO',2,3],['PI',2,4],['PB',2,6],['PE',3,6],['MT',3,2],['BA',3,4],['AL',4,6],['SE',4,5],['GO',4,3],['DF',3,3],['MS',4,2],['MG',4,4],['ES',5,5],['SP',5,3],['RJ',5,4],['PR',6,3],['SC',7,3],['RS',8,2]];
function rGeo(base){const cont={};for(const u of UFS)cont[u]=geoModo==='sede'?base.filter(f=>f.uf===u).length:base.filter(f=>atende(f,u)).length;
  const mx=Math.max(1,...Object.values(cont));const rows=9;let h='';
  for(let r=0;r<rows;r++)for(let c=0;c<8;c++){const g=GRID.find(x=>x[1]===r&&x[2]===c);if(!g){h+='<span></span>';continue}const n=cont[g[0]],a=n?0.15+0.85*n/mx:0;
    h+=`<button class="uf" data-uf="${g[0]}" title="${g[0]}: ${n} fornecedor(es)" style="${n?`background:color-mix(in srgb,var(--co) ${Math.round(a*100)}%,var(--card));color:${a>.5?'#fff':'var(--ink)'}`:''}">${g[0]}<small>${n||''}</small></button>`}
  $('#pGeo').innerHTML=h;
  const top=Object.entries(cont).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const nac=base.filter(f=>f.nacional==='Sim').length;
  $('#pGeoTop').innerHTML=top.length?`<div class="note" style="margin-bottom:6px">${geoModo==='sede'?'Onde ficam as sedes':'Fornecedores que atendem cada estado'}</div>${top.map(([u,n])=>`<button class="bar" data-uf="${u}" style="grid-template-columns:34px 1fr 30px"><span><b>${u}</b></span><i style="width:${Math.max(3,n/top[0][1]*100)}%"></i><em>${n}</em></button>`).join('')}<p class="note" style="margin-top:8px">${nac} declaram atendimento nacional.</p>`:'<p class="note">Sem dados de estado para os filtros escolhidos.</p>'}
function rAtiv(){const E=[];const rel=t=>{if(!t)return'';const d=(Date.now()-Date.parse(t))/6e4;return d<60?`há ${Math.max(1,Math.round(d))} min`:d<1440?`há ${Math.round(d/60)} h`:`há ${Math.round(d/1440)} d`};
  const grp={};for(const f of S.F.values()){if(!f.atualizadoEm)continue;const k=f.atualizadoEm.slice(0,16);(grp[k]||=[]).push(f)}
  for(const l of Object.values(grp)){if(l.length>3)E.push({t:l[0].atualizadoEm,ic:IC.imp,x:`${l.length} fornecedores cadastrados ou atualizados de uma vez (importação)`});else for(const f of l)E.push({t:f.atualizadoEm,ic:IC.forn,x:`Cadastro atualizado: ${f.nome}`,open:f.id})}
  for(const a of S.A)E.push({t:a.criadoEm,ic:IC.job,x:`Job avaliado (${a.qualidade||''}): ${nome(a.fornecedorId)}`,open:a.fornecedorId,tab:'aval'});
  for(const d of S.D)E.push({t:d.criadoEm,ic:IC.doc,x:`Documento registrado: ${d.tipo} — ${nome(d.fornecedorId)}`,open:d.fornecedorId,tab:'docs'});
  for(const q of S.Q)E.push({t:q.criadoEm,ic:IC.cot,x:`Cotação registrada: ${q.item||''}${q.fornecedorId?' — '+nome(q.fornecedorId):''}`});
  for(const k of S.K)E.push({t:k.criadoEm,ic:IC.book,x:`Ensino da IA: ${k.titulo||k.tipo}`});
  const L=E.filter(e=>e&&e.t).sort((a,b)=>String(b.t).localeCompare(String(a.t))).slice(0,8);
  $('#pAct').innerHTML=L.length?L.map(e=>`<div class="act"><span class="dot">${e.ic}</span><span>${e.open?`<a href="#" data-open="${esc(e.open)}" data-tab="${esc(e.tab||'')}">${esc(e.x)}</a>`:esc(e.x)}</span><time>${esc(rel(e.t))}</time></div>`).join(''):'<p class="note">Nenhuma atividade registrada ainda.</p>'}
function rPainel(){
  const base=baseDash(),all=fs();
  const hom=base.filter(f=>(f.homologacao?.status||'').startsWith('Homologado')).length,pend=base.filter(f=>['Cadastrado (não homologado)','Em validação'].includes(f.homologacao?.status||STATUS[0])).length;
  const AL=alertas(),crit=AL.filter(a=>a.s==='c').length;
  const K=[{c:'',ic:IC.forn,n:base.length,t:base.length===all.length?'fornecedores na base':`de ${all.length} fornecedores (filtrado)`,go:{}},
    {c:'ok',ic:IC.ok,n:hom,t:'homologados após visita',go:{st:'Homologado'}},
    {c:'warn',ic:IC.pend,n:pend,t:'aguardando homologação',go:{st:STATUS[0]}},
    {c:crit?'bad':'ok',ic:IC.alert,n:crit,t:crit?'alertas críticos':'nenhum alerta crítico',go:'alertas'}];
  if(pode('admin','materiais','produtor'))K.push({c:'',ic:IC.job,n:S.A.length,t:S.A.length?'jobs avaliados':'jobs avaliados — registre na ficha',go:null});
  if(ESCREVE())K.push({c:'',ic:IC.cot,n:S.Q.length,t:'cotações registradas',go:'cotacoes'});
  $('#kpis').style.setProperty('--n',K.length);$('#kpis').innerHTML=K.map((k,i)=>`<button class="k ${k.c}" data-k="${i}"><span class="ic">${k.ic}</span><b>${k.n}</b><span>${esc(k.t)}</span></button>`).join('');$('#kpis')._k=K;
  const sc={};for(const f of base){const s=f.homologacao?.status||STATUS[0];sc[s]=(sc[s]||0)+1}
  $('#pHom').innerHTML=base.length?donut(STATUS.filter(s=>sc[s]).map(s=>[s,sc[s]]),base.length):'<p class="note">Nenhum fornecedor com esses filtros.</p>';
  const cc={};for(const f of base)for(const c of f.categorias||[])cc[c]=(cc[c]||0)+1;const ord=Object.entries(cc).sort((a,b)=>b[1]-a[1]),mx=ord[0]?.[1]||1,lst=catTodas?ord:ord.slice(0,8);
  $('#pCat').innerHTML=lst.length?lst.map(([k,n])=>`<button class="bar" data-cat="${esc(k)}"><span title="${esc(k)}">${esc(k)}</span><i style="width:${Math.max(3,n/mx*100)}%"></i><em>${n}</em></button>`).join(''):'<p class="note">Sem categorias para os filtros escolhidos.</p>';
  $('#catMais').hidden=ord.length<=8;$('#catMais').textContent=catTodas?'Mostrar principais':`Ver todas (${ord.length})`;
  const al=AL.filter(a=>!alFiltro||a.s===alFiltro);$('#alCount').textContent=`${AL.filter(a=>a.s==='c').length} críticos · ${AL.filter(a=>a.s==='a').length} atenção`;
  $('#pAlert').innerHTML=al.length?al.map((a,i)=>`<button class="al ${a.s}" data-a="${AL.indexOf(a)}"><span class="dot">${a.s==='c'?IC.alert:a.s==='a'?IC.pend:IC.info}</span><span><b>${esc(a.t)}</b><small>${esc(cut(a.d,140))}</small></span><span class="go">${IC.seta}</span></button>`).join(''):'<p class="note">Nada nesta categoria de alerta.</p>';$('#pAlert')._a=AL;
  rGeo(base);rAtiv();
  if(pode('admin','materiais','produtor')){
    const venc=S.D.filter(x=>{const n=dias(x.validade);return n!=null&&n<=30}).sort((a,b)=>String(a.validade).localeCompare(String(b.validade)));
    $('#pDocs').innerHTML=venc.length?venc.map(x=>{const[s,c]=docSt(x);return `<div class="row" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><button class="btn min" data-open="${esc(x.fornecedorId)}" data-tab="docs" style="min-height:34px;padding:4px 10px">${esc(nome(x.fornecedorId))}</button><span>${esc(x.tipo)}</span><span class="st ${c}">${esc(s)}</span></div>`}).join(''):`<p class="note">${S.D.length?'Nenhum documento vencido ou vencendo nos próximos 30 dias.':'Nenhum documento registrado ainda. Registre na ficha do fornecedor, aba Documentos.'}</p>`;
    const rk=fs().map(f=>[f,perf(f.id)]).filter(([,p])=>p).sort((a,b)=>b[1].prazo-a[1].prazo||a[1].retrab-b[1].retrab);
    $('#pPerf').innerHTML=rk.length?`<div class="scroll"><table class="stack"><thead><tr><th>Fornecedor</th><th>Jobs</th><th>No prazo</th><th>Retrabalho</th></tr></thead><tbody>${rk.map(([f,p])=>`<tr><td><button class="btn min" data-open="${esc(f.id)}" data-tab="aval" style="min-height:34px;padding:4px 10px">${esc(f.nome)}</button></td><td class="n">${p.n}</td><td class="n">${p.prazo}%</td><td class="n">${p.retrab}%</td></tr>`).join('')}</tbody></table></div>`:'<p class="note">Sem avaliações pós-job ainda. Avalie na ficha do fornecedor, aba Avaliações.</p>';
  }
}
$('#v-painel').addEventListener('click',e=>{
  const o=e.target.closest('[data-open]');if(o){e.preventDefault();return openF(o.dataset.open,o.dataset.tab||undefined)}
  const k=e.target.closest('.k');if(k){const x=$('#kpis')._k[+k.dataset.k];if(x.go==='alertas')return $('#pAlert').scrollIntoView({behavior:'smooth',block:'center'});if(x.go==='cotacoes'){location.hash='cotacoes';return}if(x.go)return irPara(x.go);return}
  const s=e.target.closest('[data-st]');if(s)return irPara({st:s.dataset.st});
  const c=e.target.closest('[data-cat]');if(c)return irPara({cat:c.dataset.cat});
  const u=e.target.closest('[data-uf]');if(u)return irPara({uf:u.dataset.uf});
  const a=e.target.closest('.al');if(a){const x=$('#pAlert')._a[+a.dataset.a];if(x.open)return openF(x.open,x.tab);if(x.ids)return irPara({ids:x.ids,label:x.label});if(x.cat)return irPara({cat:x.cat});if(x.st)return irPara({st:x.st});return}
});
$('#catMais').addEventListener('click',()=>{catTodas=!catTodas;rPainel()});
$('#alTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;alFiltro=b.dataset.s;for(const x of $('#alTabs').children)x.classList.toggle('on',x===b);rPainel()});
$('#geoModo').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;geoModo=b.dataset.m;for(const x of $('#geoModo').children)x.classList.toggle('on',x===b);rGeo(baseDash())});
for(const id of ['dCat','dUf','dSt'])$('#'+id).addEventListener('input',rPainel);
$('#dLimpar').addEventListener('click',()=>{$('#dCat').value=$('#dUf').value=$('#dSt').value='';rPainel()});
$('#iaGo').addEventListener('click',()=>{const t=$('#iaQ').value.trim();if(t.length<15)return toast('Escreva o briefing com um pouco mais de detalhe.');$('#bTxt').value=t;location.hash='briefing';setTimeout(()=>$('#bGo').click(),60)});
$('#recolher').addEventListener('click',()=>{document.body.classList.toggle('mini');try{localStorage.setItem('railMini',document.body.classList.contains('mini')?'1':'')}catch(_){}});
try{if(localStorage.getItem('railMini'))document.body.classList.add('mini')}catch(_){}
$('#menuBtn').addEventListener('click',()=>document.body.classList.toggle('navopen'));
document.addEventListener('click',e=>{if(document.body.classList.contains('navopen')&&!e.target.closest('.rail')&&!e.target.closest('#menuBtn'))document.body.classList.remove('navopen')});
$('#nav').addEventListener('click',()=>document.body.classList.remove('navopen'));

/* ---------- busca de produto ---------- */
const tok=s=>low(s).replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w.length>1).map(w=>w.length>4&&w.endsWith('s')?w.slice(0,-1):w);
const temTok=(txt,t)=>{const h=' '+tok(txt).join(' ')+' ';return h.includes(' '+t)};
const normItem=s=>tok(s).join(' ');
const vUnit=x=>{const v=Number(x.valorUnitario);if(!isNaN(v)&&x.valorUnitario!=null&&x.valorUnitario!=='')return v;const t=Number(x.valorTotal),q=Number(x.quantidade);return t&&q?t/q:null};
const media=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const CUSTO=['Contratado','Executado'];
function camposForn(f){return[['Categoria',(f.categorias||[]).join(', ')],['Especialidade',(f.especialidades||[]).join(', ')],['Serviço',(f.servicos||[]).join(', ')],['Equipamento',Object.entries(f.equipamentos||{}).map(([k,v])=>k+': '+v).join(' · ')],['Capacidade',Object.entries(f.capacidade||{}).map(([k,v])=>k+': '+v).join(' · ')],['Clientes',f.clientes],['Diferencial',f.diferencial],['Observação',f.obs]]}
function buscaProduto(q){const T=tok(q);if(!T.length)return null;
  const porForn=new Map();for(const x of S.Q){if(!x.fornecedorId)continue;const txt=[x.item,x.especificacao].join(' ');const n=T.filter(t=>temTok(txt,t)).length;if(n)porForn.set(x.fornecedorId,Math.max(porForn.get(x.fornecedorId)||0,n))}
  const rank=fs().map(f=>{const hits=[];let n=0;for(const t of T){let ok=false;for(const[k,v]of camposForn(f)){if(v&&temTok(v,t)){hits.push([k,v,t]);ok=true}}if(temTok(f.nome,t))ok=true;if(ok)n++}
    const cot=porForn.get(f.id)||0;const score=n*10+Math.min(hits.length,6)+cot*4+((f.homologacao?.status||'').startsWith('Homologado')?2:0);return{f,n,hits,cot,score}}).filter(r=>r.n||r.cot);
  const todos=rank.filter(r=>r.n===T.length||r.cot===T.length),parcial=rank.filter(r=>!(r.n===T.length||r.cot===T.length));
  todos.sort((a,b)=>b.score-a.score);parcial.sort((a,b)=>b.score-a.score);
  const cot=S.Q.filter(x=>{const txt=[x.item,x.especificacao].join(' ');return T.every(t=>temTok(txt,t))});
  const ens=S.K.filter(k=>{const txt=[k.titulo,k.resumo,(k.tags||[]).join(' '),(k.aprendizados||[]).join(' ')].join(' ');return T.every(t=>temTok(txt,t))});
  return{T,todos,parcial,cot,ens}}
function marca(txt,T){let s=esc(cut(txt,160));for(const t of T)s=s.replace(new RegExp('(\\b'+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'[a-zà-ú]*)','gi'),'<mark>$1</mark>');return s}
const ehCusto=x=>!['Apresentado','Aprovado'].includes(x.camada);
function statsCot(l){l=l.filter(ehCusto);const vs=l.map(vUnit).filter(v=>v!=null);const ult=[...l].filter(x=>CUSTO.includes(x.camada)).sort((a,b)=>String(b.data||b.criadoEm).localeCompare(String(a.data||a.criadoEm)))[0];
  return{n:l.length,min:vs.length?Math.min(...vs):null,max:vs.length?Math.max(...vs):null,med:media(vs),ult}}
function tabelaPorForn(l){l=l.filter(ehCusto);const g=new Map();for(const x of l){const k=x.fornecedorId||('nome:'+(x.fornecedorNome||'—'));(g.has(k)?g.get(k):g.set(k,[]).get(k)).push(x)}
  const rows=[...g.entries()].map(([k,a])=>{const s=statsCot(a),u=[...a].sort((x,y)=>String(y.data||y.criadoEm).localeCompare(String(x.data||x.criadoEm)))[0];return{k,nome:k.startsWith('nome:')?k.slice(5):nome(k),id:k.startsWith('nome:')?null:k,s,u}}).sort((a,b)=>(a.s.med??1e15)-(b.s.med??1e15));
  const mins=rows.map(r=>r.s.med).filter(v=>v!=null),lo=Math.min(...mins),hi=Math.max(...mins);
  return `<div class="scroll"><table class="stack"><thead><tr><th>Fornecedor</th><th>Cotações</th><th>Preço médio (un.)</th><th>Último preço</th><th>Data</th><th>Camada</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.id?`<a href="#" data-open="${esc(r.id)}">${esc(r.nome)}</a>`:esc(r.nome)}</td><td class="n">${r.s.n}</td><td class="n ${rows.length>1&&r.s.med===lo?'lo':rows.length>1&&r.s.med===hi?'hi':''}">${esc(brl(r.s.med))}</td><td class="n">${esc(brl(vUnit(r.u)))}</td><td>${esc(fmtD(r.u.data))}</td><td>${esc(r.u.camada||'')}</td></tr>`).join('')}</tbody></table></div>`}
function statTiles(s,un){return `<div class="stats"><div class="stat ok"><b>${esc(brl(s.min))}</b><span>menor preço unitário${un}</span></div><div class="stat"><b>${esc(brl(s.med))}</b><span>preço médio${un} · ${s.n} cotação(ões)</span></div><div class="stat bad"><b>${esc(brl(s.max))}</b><span>maior preço unitário${un}</span></div><div class="stat"><b>${s.ult?esc(brl(vUnit(s.ult))):'—'}</b><span>${s.ult?`última compra (${esc(s.ult.camada)}) · ${esc(fmtD(s.ult.data))} · ${esc(s.ult.fornecedorId?nome(s.ult.fornecedorId):s.ult.fornecedorNome||'')}`:'nenhuma compra contratada ou executada registrada'}</span></div></div>`}
function rProduto(){const q=$('#pQ').value.trim();
  const freq={};for(const x of S.Q){const k=normItem(x.item);if(k)freq[k]=(freq[k]||0)+1}
  const sug=[...Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,6).map(e=>e[0]),...['display acrílico','adesivo vinil','totem ACM','fachada luminosa','wobbler','mobiliário MDF']].filter((v,i,a)=>a.indexOf(v)===i).slice(0,8);
  $('#pSug').innerHTML='<span class="note">Sugestões:</span>'+sug.map(s=>`<button class="sugq" data-q="${esc(s)}">${esc(s)}</button>`).join('');
  if(!q){$('#pOut').innerHTML='<div class="empty">Digite um produto, material ou serviço. O sistema mostra quem faz, o histórico de preços e o que já foi aprendido sobre ele.</div>';return}
  const r=buscaProduto(q);if(!r)return;
  const card=x=>{const f=x.f,h=f.homologacao||{};const why=x.hits.slice(0,3).map(([k,v])=>`<div class="why"><b>${esc(k)}:</b> ${marca(v,r.T)}</div>`).join('');
    return `<button class="card" data-id="${esc(f.id)}"><div class="row" style="justify-content:space-between"><h3>${esc(f.nome)}</h3>${h.classe?`<span class="cls ${esc(h.classe)}">${esc(h.classe)}</span>`:''}</div><div class="meta">${esc([f.cidade,f.uf].filter(Boolean).join(' / '))} · ${f.nacional==='Sim'?'atende nacional':'atende '+esc(f.ufsDiretas||f.uf||'—')}</div>${why}${x.cot?`<div class="why"><b>Já cotou este item</b> com a SEA</div>`:''}<div><span class="st ${stCls(h.status)}">${esc(h.status||STATUS[0])}</span></div></button>`};
  const fl=r.todos.length?r.todos:r.parcial;
  let h=`<div class="cardbox" style="margin-bottom:16px"><div class="row" style="justify-content:space-between"><h3>Fornecedores que fazem “${esc(q)}”</h3><span class="note">${r.todos.length?`${r.todos.length} atendem todos os termos`:`nenhum atende todos os termos — mostrando ${r.parcial.length} parciais`}</span></div>
   <p class="note">Baseado no que o fornecedor declarou no Forms (categorias, especialidades, equipamentos, capacidade) e nas cotações já feitas. Confirme na visita técnica.</p>
   <div class="grid cards" style="margin-top:10px">${fl.slice(0,24).map(card).join('')||'<div class="empty">Nenhum fornecedor da base cita esse produto. Experimente outra palavra (material ou processo) ou pergunte à IA.</div>'}</div></div>`;
  if(ESCREVE()){
    if(r.cot.length){const un=[...new Set(r.cot.map(x=>x.unidade).filter(Boolean))];const s=statsCot(r.cot);
      h+=`<div class="cardbox" style="margin-bottom:16px"><div class="row" style="justify-content:space-between"><h3>Histórico de preços</h3><button class="btn min" data-comp="${esc(q)}" style="min-height:34px;padding:4px 12px">Abrir no comparativo</button></div>${un.length>1?`<p class="note">Atenção: há unidades diferentes (${esc(un.join(', '))}); compare preços só da mesma unidade no comparativo.</p>`:''}${statTiles(s,un.length===1?' ('+esc(un[0])+')':'')}<div style="margin-top:12px">${tabelaPorForn(r.cot)}</div><p class="note">Preços de custo (estimado, cotado, contratado, executado); o valor apresentado ao cliente fica de fora. Cotação antiga não é preço atual.</p></div>`}
    else h+=`<div class="cardbox" style="margin-bottom:16px"><h3>Histórico de preços</h3><p class="note">Nenhuma cotação registrada com esse item ainda. Importe planilhas antigas em <b>Compras e custos</b> para formar o histórico.</p></div>`;
    if(r.ens.length)h+=`<div class="cardbox"><h3>Na base de ensino</h3>${r.ens.slice(0,6).map(kItem).join('')}</div>`;
  }
  $('#pOut').innerHTML=h}
$('#pForm').addEventListener('submit',e=>{e.preventDefault();rProduto()});
$('#gBusca').addEventListener('submit',e=>{e.preventDefault();$('#pQ').value=$('#gQ').value.trim();if(location.hash==='#produto')rProduto();else location.hash='produto'});
$('#pSug').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(b){$('#pQ').value=b.dataset.q;rProduto()}});
$('#pOut').addEventListener('click',e=>{const c=e.target.closest('.card');if(c)return openF(c.dataset.id);const o=e.target.closest('[data-open]');if(o){e.preventDefault();return openF(o.dataset.open)}
  const k=e.target.closest('[data-comp]');if(k){cModo='item';cItem=k.dataset.comp;location.hash='compras'}});
$('#pIA').addEventListener('click',()=>{const q=$('#pQ').value.trim();if(q.length<4)return toast('Descreva o produto primeiro.');$('#bTxt').value=`Preciso de fornecedores para: ${q}.`;location.hash='briefing';setTimeout(()=>$('#bGo').click(),60)});

/* ---------- compras e custos ---------- */
let cModo='item',cItem='',cJob='';
function rCompras(){
  for(const b of $('#cModo').children)b.classList.toggle('on',b.dataset.m===cModo);
  const itens=[...new Set(S.Q.map(x=>(x.item||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const jobs=[...new Set(S.Q.map(x=>(x.job||'').trim()).filter(Boolean))].sort();
  if(cModo==='item')$('#cSel').innerHTML=`<input type="search" id="cItem" list="cItens" placeholder="Item ou parte do nome — ex.: display, wobbler, adesivo" value="${esc(cItem)}" style="flex:1 1 360px"><datalist id="cItens">${itens.map(i=>`<option value="${esc(i)}">`).join('')}</datalist><button class="btn" id="cIr">Comparar</button>`;
  else $('#cSel').innerHTML=`<select id="cJob" style="flex:1 1 320px"><option value="">Escolha o job…</option>${jobs.map(j=>`<option ${j===cJob?'selected':''}>${esc(j)}</option>`).join('')}</select>`;
  if(!S.Q.length){$('#cOut').innerHTML=`<div class="empty">Ainda não há cotações registradas. Para começar o histórico, baixe o modelo de planilha, preencha com orçamentos antigos ou atuais e importe aqui — ou registre em <b>Cotações</b> e em <b>Ensinar a IA</b>.</div>`;return}
  if(cModo==='item')rCompItem();else rCompJob()}
function rCompItem(){if(!cItem){$('#cOut').innerHTML='<div class="empty">Escolha ou digite um item para comparar fornecedores, preço médio e última compra.</div>';return}
  const T=tok(cItem);const l=S.Q.filter(x=>{const t=[x.item,x.especificacao].join(' ');return T.every(w=>temTok(t,w))});
  if(!l.length){$('#cOut').innerHTML=`<div class="empty">Nenhuma cotação com “${esc(cItem)}”.</div>`;return}
  const porUn=new Map();for(const x of l){const u=(x.unidade||'sem unidade').trim()||'sem unidade';(porUn.has(u)?porUn.get(u):porUn.set(u,[]).get(u)).push(x)}
  let h='';for(const[u,a]of porUn){const s=statsCot(a),lo=s.min,hi=s.max,mais=s.med&&s.min?Math.round((s.med-s.min)/s.med*100):null;
    h+=`<div class="cardbox" style="margin-bottom:16px"><div class="row" style="justify-content:space-between"><h3>“${esc(cItem)}” · unidade: ${esc(u)}</h3><button class="btn min" data-exp="${esc(u)}" style="min-height:34px;padding:4px 12px">Exportar CSV</button></div>${statTiles(s,'')}<p class="note" style="margin-top:8px">Indicadores com preços de custo; o valor apresentado ao cliente aparece só na lista completa.${mais?` Comprar pelo menor preço fica ${mais}% abaixo da média.`:''}</p>
    <h3 style="margin:16px 0 6px">Por fornecedor</h3>${tabelaPorForn(a)}
    <h3 style="margin:16px 0 6px">Todas as cotações</h3><div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Fornecedor</th><th>Job / cliente</th><th>Especificação</th><th>Qtde</th><th>Unitário</th><th>Total</th><th>Prazo</th><th>Camada</th></tr></thead><tbody>${[...a].sort((x,y)=>String(y.data).localeCompare(String(x.data))).map(x=>{const v=vUnit(x);const tot=x.valorTotal??(v&&x.quantidade?v*x.quantidade:null);return `<tr><td>${esc(fmtD(x.data))}</td><td>${x.fornecedorId?`<a href="#" data-open="${esc(x.fornecedorId)}">${esc(nome(x.fornecedorId))}</a>`:esc(x.fornecedorNome||'')}</td><td>${esc([x.job,x.cliente].filter(Boolean).join(' · '))}</td><td>${esc(x.especificacao||'')}</td><td class="n">${esc(x.quantidade??'')}</td><td class="n ${ehCusto(x)&&a.length>1&&v===lo?'lo':ehCusto(x)&&a.length>1&&v===hi?'hi':''}">${esc(brl(v))}</td><td class="n">${esc(brl(tot))}</td><td>${x.prazoDias?esc(x.prazoDias)+' d':''}</td><td>${esc(x.camada||'')}</td></tr>`}).join('')}</tbody></table></div></div>`}
  $('#cOut').innerHTML=h;$('#cOut')._l=l}
function rCompJob(){if(!cJob){$('#cOut').innerHTML='<div class="empty">Escolha um job para ver o mapa de cotação por item, o custo e a rentabilidade.</div>';return}
  const l=S.Q.filter(x=>(x.job||'').trim()===cJob);const g=new Map();for(const x of l){const k=normItem(x.item)||'(sem item)';(g.has(k)?g.get(k):g.set(k,{nome:x.item,l:[]}).get(k)).l.push(x)}
  const forn=[...new Set(l.filter(x=>x.camada==='Cotado'||x.camada==='Estimado').map(x=>x.fornecedorId||'nome:'+(x.fornecedorNome||'—')))];
  const fN=k=>k.startsWith('nome:')?k.slice(5):nome(k);
  let tCusto=0,tVenda=0,tMenor=0,custoReal=true,temVenda=false;
  const linhas=[...g.values()].map(it=>{const q=it.l.find(x=>x.quantidade)?.quantidade;const por=k=>{const a=it.l.filter(x=>(x.fornecedorId||'nome:'+(x.fornecedorNome||'—'))===k&&(x.camada==='Cotado'||x.camada==='Estimado'));return a.length?vUnit(a.sort((x,y)=>String(y.data).localeCompare(String(x.data)))[0]):null};
    const vals=forn.map(por);const cand=vals.filter(v=>v!=null);const lo=cand.length?Math.min(...cand):null,hi=cand.length?Math.max(...cand):null;
    const ult=c=>it.l.filter(x=>x.camada===c).sort((x,y)=>String(y.data).localeCompare(String(x.data)))[0];
    const venda=ult('Apresentado'),custo=ult('Executado')||ult('Contratado');
    const tot=(x)=>{if(!x)return null;const v=vUnit(x);return x.valorTotal??(v!=null&&(x.quantidade||q)?v*(x.quantidade||q):null)};
    const vV=tot(venda),vC=tot(custo),vM=lo!=null&&q?lo*q:null;
    if(vV!=null){tVenda+=vV;temVenda=true}if(vC!=null)tCusto+=vC;else{custoReal=false;if(vM!=null)tCusto+=vM}if(vM!=null)tMenor+=vM;
    const mg=vV!=null&&(vC??vM)!=null?vV-(vC??vM):null;
    return `<tr><td><b>${esc(it.nome)}</b>${q?`<div class="meta">${esc(q)} ${esc(it.l.find(x=>x.unidade)?.unidade||'')}</div>`:''}</td>${vals.map(v=>`<td class="n ${cand.length>1&&v===lo?'lo':cand.length>1&&v===hi?'hi':''}">${esc(brl(v))}</td>`).join('')}<td class="n">${esc(brl(vC))}${vC==null&&vM!=null?`<div class="meta">menor cotado: ${esc(brl(vM))}</div>`:''}</td><td class="n">${esc(brl(vV))}</td><td class="n">${mg!=null?`${esc(brl(mg))}<div class="meta">${vV?Math.round(mg/vV*100):0}%${vC==null?' (sobre o menor cotado)':''}</div>`:''}</td></tr>`}).join('');
  const mg=temVenda?tVenda-tCusto:null;
  $('#cOut').innerHTML=`<div class="cardbox"><div class="row" style="justify-content:space-between"><h3>Mapa de cotação · ${esc(cJob)}</h3><button class="btn min" data-expjob="1" style="min-height:34px;padding:4px 12px">Exportar CSV</button></div>
   <div class="stats" style="margin:12px 0"><div class="stat"><b>${g.size}</b><span>itens no job</span></div><div class="stat"><b>${forn.length}</b><span>fornecedores cotados</span></div><div class="stat ok"><b>${esc(brl(tMenor||null))}</b><span>total pelo menor cotado por item</span></div><div class="stat"><b>${esc(brl(tCusto||null))}</b><span>${custoReal?'custo contratado/executado':'custo (contratado/executado e, onde falta, menor cotado)'}</span></div><div class="stat"><b>${temVenda?esc(brl(tVenda)):'—'}</b><span>${temVenda?'valor apresentado ao cliente':'sem valor apresentado registrado'}</span></div><div class="stat ${mg!=null?(mg>=0?'ok':'bad'):''}"><b>${mg!=null?esc(brl(mg)):'—'}</b><span>${mg!=null?`margem ${tVenda?Math.round(mg/tVenda*100):0}%${custoReal?'':' (estimada)'}`:'margem: registre o valor apresentado (camada Apresentado)'}</span></div></div>
   <div class="scroll"><table><thead><tr><th>Item</th>${forn.map(k=>`<th class="n">${esc(fN(k))}<div class="meta">unitário cotado</div></th>`).join('')}<th class="n">Custo<div class="meta">contratado/executado</div></th><th class="n">Venda<div class="meta">apresentado</div></th><th class="n">Margem</th></tr></thead><tbody>${linhas}</tbody></table></div>
   <p class="note">Verde = menor preço do item; vermelho = maior. Margem usa o custo contratado ou executado; quando ele não existe, usa o menor cotado e aparece como estimada.</p></div>`;
  $('#cOut')._l=l}
$('#cModo').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;cModo=b.dataset.m;rCompras()});
$('#cSel').addEventListener('click',e=>{if(e.target.id==='cIr'){cItem=$('#cItem').value.trim();rCompItem()}});
$('#cSel').addEventListener('keydown',e=>{if(e.target.id==='cItem'&&e.key==='Enter'){cItem=e.target.value.trim();rCompItem()}});
$('#cSel').addEventListener('change',e=>{if(e.target.id==='cJob'){cJob=e.target.value;rCompJob()}});
$('#cOut').addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o){e.preventDefault();return openF(o.dataset.open)}
  if(e.target.closest('[data-exp],[data-expjob]')){const l=$('#cOut')._l||[];baixar(`comparativo-${(cModo==='item'?cItem:cJob).replace(/[^\w-]+/g,'_')}.csv`,csv([["Data","Job","Cliente","Item","Especificação","Fornecedor","Qtde","Unidade","Valor unitário","Valor total","Camada","Prazo (dias)"],...l.map(x=>[fmtD(x.data),x.job,x.cliente,x.item,x.especificacao,x.fornecedorId?nome(x.fornecedorId):x.fornecedorNome,x.quantidade,x.unidade,vUnit(x),x.valorTotal,x.camada,x.prazoDias])]))}});
$('#cModelo').addEventListener('click',()=>baixar('modelo-cotacoes.csv',csv([["Job","Cliente","Item","Especificação","Quantidade","Unidade","Valor unitário","Valor total","Fornecedor (nome ou CNPJ)","Camada (Estimado, Cotado, Apresentado, Aprovado, Contratado, Executado)","Data (dd/mm/aaaa)","Prazo (dias)","Condições"],["SEA-0000","Cliente exemplo","Display de chão","MDF 15mm + impressão UV 180x60cm","500","un","185,00","","Nome do fornecedor","Cotado","01/12/2026","20","30 dias após NF"]])));
const COLS={job:['job','codigo do job','código do job','projeto'],cliente:['cliente','cliente / marca','marca'],item:['item','produto','material','descricao','descrição'],especificacao:['especificacao','especificação','especificacao tecnica','especificação técnica','detalhe'],quantidade:['quantidade','qtde','qtd'],unidade:['unidade','un'],valorUnitario:['valor unitario','valor unitário','preco unitario','preço unitário','unitario','unitário'],valorTotal:['valor total','total','preco total','preço total'],fornecedor:['fornecedor','fornecedor (nome ou cnpj)','cnpj','empresa'],camada:['camada','camada do custo'],data:['data','data (dd/mm/aaaa)','data da referencia','data da referência'],prazoDias:['prazo','prazo (dias)','prazo de producao','prazo de produção'],condicoes:['condicoes','condições','condicoes comerciais']};
const numBR=v=>{if(v==null||v==='')return null;if(typeof v==='number')return v;let s=String(v).replace(/[R$\s]/g,'');if(s.includes(',')&&s.lastIndexOf(',')>s.lastIndexOf('.'))s=s.replace(/\./g,'').replace(',','.');else s=s.replace(/,/g,'');const n=Number(s);return isNaN(n)?null:n};
const dataBR=v=>{if(!v)return today();const s=String(v).trim();let m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);if(m){const y=m[3].length===2?'20'+m[3]:m[3];return `${y}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`}m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[0]:today()};
$('#cFile').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;const m=$('#cMsg');m.innerHTML='<span class="spin"></span> Lendo a planilha…';
  try{const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});const A=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});
    const hi=A.findIndex(r=>r.some(c=>low(c).trim()==='item'||low(c).trim()==='produto'));if(hi<0)throw new Error('Não achei a coluna "Item". Use o modelo de planilha.');
    const H=A[hi].map(h=>low(String(h)).replace(/\s+/g,' ').trim().split(' (')[0]);
    const idx={};for(const[k,al]of Object.entries(COLS)){const i=H.findIndex(h=>al.map(low).includes(h)||al.map(a=>low(a).split(' (')[0]).includes(h));if(i>=0)idx[k]=i}
    if(idx.valorUnitario==null&&idx.valorTotal==null)throw new Error('Não achei a coluna de valor (unitário ou total).');
    const porNome=new Map(fs().map(f=>[low(f.nome),f.id]));for(const f of fs())if(f.razao)porNome.set(low(f.razao),f.id);const porCnpj=new Map(fs().map(f=>[f.cnpjNum,f.id]));
    const g=(r,k)=>idx[k]!=null?String(r[idx[k]]??'').trim():'';
    const rows=[];let fora=0;for(const r of A.slice(hi+1)){const item=g(r,'item');if(!item||/^sea-0000$/i.test(g(r,'job'))&&/exemplo/i.test(g(r,'cliente')))continue;const fr=g(r,'fornecedor'),fid=porCnpj.get(cnpjNum(fr))||porNome.get(low(fr))||null;if(fr&&!fid)fora++;
      const cam=CAMADAS.find(c=>low(c)===low(g(r,'camada')).split(' ')[0])||'Cotado';
      rows.push({fornecedor_id:fid,dados:{job:g(r,'job'),cliente:g(r,'cliente'),item,especificacao:g(r,'especificacao'),quantidade:numBR(g(r,'quantidade')),unidade:g(r,'unidade'),valorUnitario:numBR(g(r,'valorUnitario')),valorTotal:numBR(g(r,'valorTotal')),fornecedorNome:fid?'':fr,camada:cam,data:dataBR(g(r,'data')),prazoDias:numBR(g(r,'prazoDias')),condicoes:g(r,'condicoes'),origem:'planilha: '+file.name}})}
    if(!rows.length)throw new Error('Nenhuma linha com item encontrada.');
    for(let i=0;i<rows.length;i+=200){const{error}=await sb.from('cotacoes').insert(rows.slice(i,i+200));if(error)throw error}
    m.textContent=`${rows.length} cotação(ões) importada(s) de ${file.name}${fora?`; ${fora} com fornecedor fora da base (ficaram com o nome digitado)`:''}.`;await carregar()}
  catch(err){m.textContent='Falhou: '+erroTxt(err)}});

/* ---------- projetos (planilhas SEA) ---------- */
S.P=[];
const PSTATUS=['Aprovado','Executado','Apresentado','Reprovado'];
const nBR=v=>{if(v==null||v==='')return null;if(typeof v==='number')return isFinite(v)?v:null;let s=String(v).replace(/R\$|\s/g,'').replace(/%$/,'');if(!s||s==='-'||s==='–')return 0;
  if(/,\d{1,2}$/.test(s))s=s.replace(/\./g,'').replace(',','.');else s=s.replace(/,/g,'');const n=Number(s);return isNaN(n)?null:n};
const pct=v=>{const n=nBR(v);if(n==null)return null;return typeof v==='string'&&/%/.test(v)?n/100:n>1?n/100:n};
const safeName=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-120);
async function subirArquivo(pasta,f){const path=`${pasta}/${Date.now()}_${safeName(f.name)}`;const{error}=await sb.storage.from('arquivos').upload(path,f,{upsert:false,contentType:f.type||undefined});if(error)throw new Error('Arquivo não foi guardado: '+error.message);return path}
async function abrirArquivo(path){const{data,error}=await sb.storage.from('arquivos').createSignedUrl(path,300);if(error)return toast('Não consegui abrir o arquivo: '+error.message);window.open(data.signedUrl,'_blank','noopener')}

/* Lê a "Planilha SEA" sem IA: cabeçalho (cliente, projeto, equipe, honorário, impostos) e linhas por grupo. */
function lerPlanilhaSEA(wb){
  for(const nomeAba of wb.SheetNames){const ws=wb.Sheets[nomeAba];
    const F=XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:''}),R=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});
    const L=c=>low(c).replace(/\s+/g,' ').trim();
    let h=-1;for(let i=0;i<Math.min(F.length,80);i++){const r=F[i].map(L);if(r.some(c=>c.includes('valor unit'))&&r.some(c=>c.startsWith('quant'))){h=i;break}}
    if(h<0)continue;
    const H=F[h].map(L),H2=(F[h+1]||[]).map(L);const col=(...ks)=>{for(const k of ks){let j=H.findIndex(c=>c.includes(k));if(j<0)j=H2.findIndex(c=>c.includes(k));if(j>=0)return j}return -1};
    const C={fat:col('faturamento'),qt:col('quant'),per:col('periodo','diaria'),vu:col('valor unit'),vt:col('valor total'),hon:col('honorario'),enc:col('encargo','imposto'),tot:col('total com','total final','total geral'),comp:col('comprado'),forn:col('fornecedor')};
    const esq=Math.min(...[C.fat,C.qt,C.vu].filter(j=>j>=0));
    /* cabeçalho */
    const info={};let honor=null,imposto=null,planej=null;
    for(let i=0;i<h;i++)for(let j=0;j<F[i].length;j++){const t=String(F[i][j]||'').trim();if(!t)continue;
      const m=t.match(/^([^:]{2,40}):\s*(.+)$/);if(m)info[m[1].trim()]=m[2].trim();
      const lt=L(t),abaixo=()=>{for(let k=i+1;k<Math.min(h,i+4);k++){const v=R[k]?.[j];if(v!=null&&v!=='')return pct(typeof v==='number'?v:F[k][j])}return null};
      if(lt.includes('honorario')&&lt.includes('aplic'))honor=abaixo();else if(lt.includes('imposto')&&lt.includes('aplic'))imposto=abaixo();else if(lt==='planejamento')planej=abaixo()}
    const pega=(...ks)=>{for(const[k,v]of Object.entries(info))if(ks.some(x=>L(k).startsWith(x)))return v;return ''};
    /* linhas */
    const itens=[];let grupo='',gNum='',totalPlan=null;
    for(let i=h+1;i<F.length;i++){const f=F[i],r=R[i]||[];if(!f||!f.some(c=>String(c).trim()))continue;
      const esqT=f.slice(0,esq).map(c=>String(c).trim()).filter(Boolean);const num=k=>C[k]>=0?nBR(r[C[k]]??f[C[k]]):null;
      if(esqT.some(c=>L(c)==='total')){totalPlan={vt:num('vt'),hon:num('hon'),enc:num('enc'),tot:num('tot')};continue}
      const nIdx=esqT.findIndex(c=>/^\d+(\.\d+)+$/.test(c));const fat=C.fat>=0?String(f[C.fat]??'').trim():'';const qt=num('qt'),vu=num('vu');
      if(nIdx<0&&!fat&&vu==null){const g=esqT.filter(c=>!/^\d+$/.test(c));if(g.length){grupo=g.sort((a,b)=>b.length-a.length)[0];gNum=esqT.find(c=>/^\d+$/.test(c))||''}continue}
      if(nIdx<0&&!fat)continue;
      const textos=esqT.filter((c,k)=>k!==nIdx&&!/^\d+$/.test(c));let categoria='',descricao='';
      if(textos.length>=2){categoria=textos[0];descricao=textos.slice(1).join(' — ')}else descricao=textos[0]||'';
      const vt=num('vt');
      itens.push({n:nIdx>=0?esqT[nIdx]:String(itens.length+1),grupo,gNum,categoria,descricao,faturamento:fat,quant:qt,periodo:num('per'),vUnit:vu,vTotal:vt,honorarios:num('hon'),encargos:num('enc'),totalCliente:num('tot'),compradoPor:C.comp>=0?String(f[C.comp]??'').trim():'',fornecedorPlan:C.forn>=0?String(f[C.forn]??'').trim():'',incluido:(qt||0)>0||(vt||0)>0})}
    if(!itens.length)continue;
    const inc=itens.filter(x=>x.incluido),soma=k=>inc.reduce((s,x)=>s+(x[k]||0),0);
    const dt=pega('data de apres','data');const md=dt.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    return {aba:nomeAba,cliente:pega('cliente'),projeto:pega('projeto'),dados:{praca:pega('praca'),periodo:pega('periodo'),dataApresentacao:md?`${md[3]}-${md[2]}-${md[1]}`:'',
      equipe:Object.fromEntries(Object.entries(info).filter(([k])=>!/^(cliente|projeto|praca|praça|periodo|período|data)/i.test(low(k)))),honorario:honor,imposto:imposto,planejamento:planej,
      totais:{venda:soma('vTotal'),honorarios:soma('honorarios'),encargos:soma('encargos'),cliente:soma('totalCliente')},totalPlanilha:totalPlan,linhas:itens.length,incluidas:inc.length},itens}}
  return null}

let pPrev=[],pBusca='',pFiltro='',pTermo='';
$('#pFile').addEventListener('change',async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;$('#pMsg').innerHTML='<span class="spin"></span> Lendo planilhas…';
  for(const f of fs){try{const wb=XLSX.read(await f.arrayBuffer(),{type:'array'});const p=lerPlanilhaSEA(wb);
      if(!p){pPrev.push({f,erro:'Não encontrei a tabela da Planilha SEA (colunas QUANT e VALOR UNIT).'});continue}
      const job=(f.name.match(/\b(SEA[-_ ]?\d{3,6})\b/i)||[])[1]||'';const ver=(f.name.match(/[_ ]V(\d{1,2})[_ .]/i)||[])[1]||'';
      const dup=S.P.find(x=>low(x.cliente)===low(p.cliente)&&low(x.projeto)===low(p.projeto));
      pPrev.push({f,p,job:job.toUpperCase().replace(/[_ ]/,'-'),versao:ver,status:'Aprovado',dup})}catch(err){pPrev.push({f,erro:err.message})}}
  $('#pMsg').textContent='';rProjPrev()});
function rProjPrev(){const b=$('#pPrev');if(!pPrev.length){b.innerHTML='';return}
  const ok=pPrev.filter(x=>x.p).length;
  b.innerHTML=`<div class="cardbox" style="margin-bottom:16px"><h3>Conferir antes de salvar (${pPrev.length})</h3><div class="scroll"><table class="stack"><thead><tr><th>Arquivo</th><th>Cliente / projeto</th><th>Linhas</th><th class="n">Venda (sem honorário e impostos)</th><th class="n">Total ao cliente</th><th>Código do job</th><th>Situação</th><th></th></tr></thead><tbody>
   ${pPrev.map((x,i)=>x.erro?`<tr><td>${esc(x.f.name)}</td><td colspan="6" style="color:var(--bad)">${esc(x.erro)}</td><td><button class="btn min" data-prm="${i}">Tirar</button></td></tr>`:
    `<tr><td>${esc(x.f.name)}${x.versao?`<div class="meta">versão ${esc(x.versao)}</div>`:''}</td><td><b>${esc(x.p.cliente||'(sem cliente)')}</b><div class="meta">${esc(x.p.projeto||'')}${x.p.dados.dataApresentacao?' · '+esc(fmtD(x.p.dados.dataApresentacao)):''}</div>${x.dup?`<div class="meta" style="color:var(--warn)">Já existe um projeto com esse cliente e nome${x.dup.dados?.versao?` (versão ${esc(x.dup.dados.versao)})`:''}.</div>`:''}</td>
     <td>${x.p.dados.incluidas} de ${x.p.dados.linhas}<div class="meta">com quantidade</div></td><td class="n">${esc(brl(x.p.dados.totais.venda))}</td><td class="n">${esc(brl(x.p.dados.totais.cliente))}${x.p.dados.totalPlanilha?.tot!=null&&Math.abs(x.p.dados.totalPlanilha.tot-x.p.dados.totais.cliente)>1?`<div class="meta" style="color:var(--warn)">planilha diz ${esc(brl(x.p.dados.totalPlanilha.tot))}</div>`:''}</td>
     <td><input type="text" data-pjob="${i}" value="${esc(x.job)}" placeholder="SEA-0000" style="max-width:130px"></td><td><select data-pst="${i}">${PSTATUS.map(s=>`<option${s===x.status?' selected':''}>${s}</option>`).join('')}</select></td><td><button class="btn min" data-prm="${i}">Tirar</button></td></tr>`).join('')}</tbody></table></div>
   <div class="row" style="margin-top:12px"><button class="btn" id="pSalvar" ${ok?'':'disabled'}>Salvar ${ok} projeto(s)</button><button class="btn min" id="pCancel">Cancelar</button><span class="note">O arquivo original fica guardado e pode ser baixado depois.</span></div></div>`}
$('#pPrev').addEventListener('input',e=>{const i=e.target.dataset.pjob;if(i!=null)pPrev[i].job=e.target.value.trim()});
$('#pPrev').addEventListener('change',e=>{const i=e.target.dataset.pst;if(i!=null)pPrev[i].status=e.target.value});
$('#pPrev').addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.prm!=null){pPrev.splice(+t.dataset.prm,1);return rProjPrev()}
  if(t.id==='pCancel'){pPrev=[];return rProjPrev()}
  if(t.id==='pSalvar'){t.disabled=true;let n=0;
    for(const x of pPrev.filter(x=>x.p)){$('#pMsg').innerHTML=`<span class="spin"></span> Salvando ${esc(x.f.name)}…`;
      try{const path=await subirArquivo('projetos',x.f);
        const{data,error}=await sb.from('projetos').insert({job:x.job,cliente:x.p.cliente,projeto:x.p.projeto,status:x.status,dados:{...x.p.dados,versao:x.versao,aba:x.p.aba},itens:x.p.itens,arquivo:path,arquivo_nome:x.f.name,criado_por:EU.id}).select('id').single();
        if(error)throw error;n++;ensinarProjeto({...x.p,id:data.id,job:x.job,status:x.status}).catch(()=>{});x.salvo=true}catch(err){toast(`${x.f.name}: ${erroTxt(err)}`)}}
    pPrev=pPrev.filter(x=>!x.salvo);$('#pMsg').textContent=n?`${n} projeto(s) salvo(s).`:'';rProjPrev();await carregar()}});
/* o projeto também entra na base de ensino, para a IA usar nas sugestões */
async function ensinarProjeto(p){const inc=p.itens.filter(x=>x.incluido);
  const resumo=`Projeto ${p.status.toLowerCase()} da SEA para ${p.cliente}: ${p.projeto}${p.dados.praca?' em '+p.dados.praca:''}. Itens: ${inc.map(x=>`${x.categoria?x.categoria+': ':''}${String(x.descricao).slice(0,90)} (${x.quant??''})`).join('; ').slice(0,1500)}`;
  await fn('ia-ensinar',{acao:'salvar',texto:resumo,dados:{tipo:'Projeto SEA',titulo:`${p.cliente} · ${p.projeto}`,job:p.job,cliente:p.cliente,resumo,tags:[...new Set(inc.map(x=>x.categoria).filter(Boolean))],fornecedores:[],aprendizados:[],projetoId:p.id}})}

/* custos lançados para um projeto (orçamentos de fornecedores) */
const cotsProj=id=>S.Q.filter(x=>x.projetoId===id);
function custoLinha(id,n){const l=cotsProj(id).filter(x=>x.linha===n);const tot=x=>{const v=vUnit(x);return x.valorTotal??(v!=null&&x.quantidade?v*x.quantidade:null)};
  const real=l.filter(x=>CUSTO.includes(x.camada));if(real.length)return{v:real.reduce((s,x)=>s+(tot(x)||0),0),tipo:'contratado',forn:[...new Set(real.map(x=>x.fornecedorId?nome(x.fornecedorId):x.fornecedorNome))].join(', '),n:l.length};
  const cot=l.filter(x=>x.camada==='Cotado'||x.camada==='Estimado').map(x=>({x,v:tot(x)})).filter(o=>o.v!=null).sort((a,b)=>a.v-b.v);
  return cot.length?{v:cot[0].v,tipo:'menor cotado',forn:cot[0].x.fornecedorId?nome(cot[0].x.fornecedorId):cot[0].x.fornecedorNome,n:l.length}:{v:null,n:0}}
function resumoProj(p){let custo=0,venda=0,cobre=0;for(const it of p.itens.filter(x=>x.incluido)){const c=custoLinha(p.id,it.n);if(c.v!=null){custo+=c.v;venda+=it.vTotal||0;cobre++}}return{custo,vendaCoberta:venda,cobre,margem:cobre?venda-custo:null}}

function rProjetos(){if(!$('#pLista'))return;
  const T=tok(pBusca);const l=S.P.filter(p=>(!pFiltro||p.status===pFiltro)&&(!T.length||T.every(w=>temTok([p.cliente,p.projeto,p.job,p.dados?.praca].join(' '),w))));
  const tot=k=>l.reduce((s,p)=>s+(p.dados?.totais?.[k]||0),0);
  $('#pLista').innerHTML=!S.P.length?'<div class="empty">Nenhum projeto ainda. Use “Importar planilhas de projeto” acima: pode escolher várias de uma vez.</div>':
   `<div class="stats" style="margin-bottom:12px"><div class="stat"><b>${l.length}</b><span>projetos</span></div><div class="stat"><b>${esc(brl(tot('venda')))}</b><span>venda (sem honorário e impostos)</span></div><div class="stat"><b>${esc(brl(tot('honorarios')))}</b><span>honorários</span></div><div class="stat"><b>${esc(brl(tot('cliente')))}</b><span>total faturado ao cliente</span></div></div>
   <div class="scroll"><table class="stack"><thead><tr><th>Cliente / projeto</th><th>Job</th><th>Data</th><th>Situação</th><th class="n">Venda</th><th class="n">Total ao cliente</th><th class="n">Custo lançado</th><th class="n">Margem</th></tr></thead><tbody>
   ${l.map(p=>{const r=resumoProj(p);return `<tr data-pj="${esc(p.id)}" style="cursor:pointer"><td><b>${esc(p.cliente)}</b><div class="meta">${esc(p.projeto)}${p.dados?.versao?' · V'+esc(p.dados.versao):''}</div></td><td>${esc(p.job||'')}</td><td>${esc(fmtD(p.dados?.dataApresentacao||p.criadoEm))}</td><td><span class="st ${p.status==='Reprovado'?'x':p.status==='Apresentado'?'v':'h'}">${esc(p.status)}</span></td><td class="n">${esc(brl(p.dados?.totais?.venda))}</td><td class="n">${esc(brl(p.dados?.totais?.cliente))}</td><td class="n">${r.cobre?esc(brl(r.custo))+`<div class="meta">${r.cobre} de ${p.dados?.incluidas||0} linhas</div>`:'<span class="meta">sem orçamento</span>'}</td><td class="n">${r.margem!=null?`${esc(brl(r.margem))}<div class="meta">${r.vendaCoberta?Math.round(r.margem/r.vendaCoberta*100):0}% nas linhas com custo</div>`:''}</td></tr>`}).join('')}</tbody></table></div>`;
  rProjComp()}
$('#pq').addEventListener('input',e=>{pBusca=e.target.value;rProjetos()});
$('#pst').addEventListener('change',e=>{pFiltro=e.target.value;rProjetos()});
$('#pLista').addEventListener('click',e=>{const tr=e.target.closest('tr[data-pj]');if(tr)abrirProj(tr.dataset.pj)});

/* comparar um item entre projetos (venda) e com os custos dos fornecedores */
$('#pComp').addEventListener('keydown',e=>{if(e.key==='Enter'){pTermo=e.target.value.trim();rProjComp()}});
$('#pCompIr').addEventListener('click',()=>{pTermo=$('#pComp').value.trim();rProjComp()});
function rProjComp(){const o=$('#pCompOut');if(!pTermo){o.innerHTML='';return}const T=tok(pTermo);
  const linhas=[];for(const p of S.P)for(const it of p.itens)if(it.incluido&&T.every(w=>temTok([it.categoria,it.descricao,it.grupo].join(' '),w)))linhas.push({p,it,c:custoLinha(p.id,it.n)});
  if(!linhas.length){o.innerHTML=`<div class="empty">Nenhuma linha de projeto com “${esc(pTermo)}”.</div>`;return}
  const us=linhas.map(x=>x.it.vUnit).filter(v=>v!=null&&v>0);const med=us.length?us.reduce((s,v)=>s+v,0)/us.length:null;
  const ult=[...linhas].sort((a,b)=>String(b.p.dados?.dataApresentacao||b.p.criadoEm).localeCompare(String(a.p.dados?.dataApresentacao||a.p.criadoEm)))[0];
  o.innerHTML=`<div class="cardbox" style="margin-top:16px"><h3>“${esc(pTermo)}” em ${linhas.length} linha(s) de projeto</h3>
   <div class="stats" style="margin:12px 0"><div class="stat ok"><b>${esc(brl(us.length?Math.min(...us):null))}</b><span>menor venda unitária</span></div><div class="stat"><b>${esc(brl(med))}</b><span>venda unitária média</span></div><div class="stat"><b>${esc(brl(us.length?Math.max(...us):null))}</b><span>maior venda unitária</span></div><div class="stat"><b>${esc(brl(ult.it.vUnit))}</b><span>último projeto · ${esc(ult.p.cliente)}</span></div></div>
   <div class="scroll"><table class="stack"><thead><tr><th>Projeto</th><th>Linha</th><th>Descrição</th><th class="n">Qtde</th><th class="n">Venda unit.</th><th class="n">Venda total</th><th class="n">Custo</th><th class="n">Margem</th></tr></thead><tbody>
   ${linhas.map(({p,it,c})=>`<tr data-pj="${esc(p.id)}" style="cursor:pointer"><td><b>${esc(p.cliente)}</b><div class="meta">${esc(p.projeto)} · ${esc(fmtD(p.dados?.dataApresentacao))}</div></td><td>${esc(it.n)}<div class="meta">${esc(it.categoria)}</div></td><td>${esc(String(it.descricao).slice(0,140))}${String(it.descricao).length>140?'…':''}</td><td class="n">${esc(it.quant??'')}</td><td class="n">${esc(brl(it.vUnit))}</td><td class="n">${esc(brl(it.vTotal))}</td><td class="n">${c.v!=null?esc(brl(c.v))+`<div class="meta">${esc(c.tipo)} · ${esc(c.forn||'')}</div>`:''}</td><td class="n">${c.v!=null&&it.vTotal?`${esc(brl(it.vTotal-c.v))}<div class="meta">${Math.round((it.vTotal-c.v)/it.vTotal*100)}%</div>`:''}</td></tr>`).join('')}</tbody></table></div>
   <p class="note">Venda = valor da planilha SEA antes de honorário e impostos. Custo = orçamento contratado do fornecedor para a linha ou, se ainda não houver, o menor cotado.</p></div>`}
$('#pCompOut').addEventListener('click',e=>{const tr=e.target.closest('tr[data-pj]');if(tr)abrirProj(tr.dataset.pj)});

/* ficha do projeto */
let pCur=null,pArm=null,pOrc=null;
function abrirProj(id){pCur=id;pArm=null;pOrc=null;cur=null;$('#ov').classList.add('on');rProjFicha()}
function rProjFicha(){const p=S.P.find(x=>x.id===pCur);if(!p)return closeOv();const d=p.dados||{},t=d.totais||{},r=resumoProj(p);
  const grupos=new Map();for(const it of p.itens)(grupos.get(it.grupo)||grupos.set(it.grupo,[]).get(it.grupo)).push(it);
  const cots=cotsProj(p.id);const pctx=v=>v==null?'—':(v*100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
  $('#mod').innerHTML=`<div class="mhead"><div><h2>${esc(p.cliente)} · ${esc(p.projeto)}</h2><div style="opacity:.85;font-size:13px;margin-top:4px">${esc([p.job,d.praca,d.periodo&&'Período: '+d.periodo,d.dataApresentacao&&'Apresentado em '+fmtD(d.dataApresentacao),d.versao&&'Versão '+d.versao].filter(Boolean).join(' · '))}</div></div><button class="x" aria-label="Fechar">✕</button></div><div class="mbody">
   <div class="row" style="justify-content:space-between;margin-bottom:12px"><div class="row"><label class="f" style="margin:0">Situação<select id="pjSt">${PSTATUS.map(s=>`<option${s===p.status?' selected':''}>${s}</option>`).join('')}</select></label><label class="f" style="margin:0">Código do job<input type="text" id="pjJob" value="${esc(p.job||'')}" style="max-width:140px"></label><button class="btn min" data-pa="salvar">Salvar</button></div>
    <div class="row">${p.arquivo?`<button class="btn min" data-pa="baixar">Baixar planilha original</button>`:''}<label class="btn" style="display:inline-flex;align-items:center">📎 Anexar orçamento de fornecedor<input type="file" id="pjOrc" multiple accept=".pdf,.xlsx,.xls,.csv,.docx,.png,.jpg,.jpeg,.webp,.eml,.txt" hidden></label><button class="btn min" data-pa="excluir" style="color:var(--bad)">${pArm==='del'?'Confirmar exclusão':'Excluir projeto'}</button></div></div>
   <div id="pjOrcBox"></div>
   <div class="stats" style="margin-bottom:12px"><div class="stat"><b>${esc(brl(t.venda))}</b><span>venda (sem honorário e impostos)</span></div><div class="stat"><b>${esc(brl(t.honorarios))}</b><span>honorários ${pctx(d.honorario)}</span></div><div class="stat"><b>${esc(brl(t.encargos))}</b><span>impostos ${pctx(d.imposto)}</span></div><div class="stat"><b>${esc(brl(t.cliente))}</b><span>total ao cliente</span></div>
    <div class="stat"><b>${r.cobre?esc(brl(r.custo)):'—'}</b><span>custo de fornecedores${r.cobre?` (${r.cobre} de ${d.incluidas} linhas)`:''}</span></div><div class="stat ${r.margem!=null?(r.margem>=0?'ok':'bad'):''}"><b>${r.margem!=null?esc(brl(r.margem)):'—'}</b><span>${r.margem!=null?`margem ${r.vendaCoberta?Math.round(r.margem/r.vendaCoberta*100):0}% nas linhas com custo`:'anexe orçamentos para ver a margem'}</span></div></div>
   ${[...grupos].map(([g,its])=>`<h3 style="margin:14px 0 6px">${esc(g||'Itens')}</h3><div class="scroll"><table class="stack"><thead><tr><th>Linha</th><th>Descrição</th><th class="n">Qtde</th><th class="n">Venda unit.</th><th class="n">Venda total</th><th class="n">Total ao cliente</th><th class="n">Custo</th><th class="n">Margem</th></tr></thead><tbody>
    ${its.map(it=>{const c=custoLinha(p.id,it.n);return `<tr${it.incluido?'':' style="opacity:.55"'}><td>${esc(it.n)}<div class="meta">${esc(it.categoria)}${it.faturamento?' · '+esc(it.faturamento):''}</div></td><td><details><summary>${esc(String(it.descricao).slice(0,90))}${String(it.descricao).length>90?'…':''}</summary><div class="meta" style="white-space:normal">${esc(it.descricao)}</div></details>${it.incluido?'':'<div class="meta">sem quantidade: não entrou no total</div>'}</td><td class="n">${esc(it.quant??'')}${it.periodo&&it.periodo!==1?`<div class="meta">× ${esc(it.periodo)}</div>`:''}</td><td class="n">${esc(brl(it.vUnit))}</td><td class="n">${esc(brl(it.vTotal))}</td><td class="n">${esc(brl(it.totalCliente))}</td><td class="n">${c.v!=null?esc(brl(c.v))+`<div class="meta">${esc(c.tipo)} · ${esc(c.forn||'')}</div>`:''}</td><td class="n">${c.v!=null&&it.vTotal?`${esc(brl(it.vTotal-c.v))}<div class="meta">${Math.round((it.vTotal-c.v)/it.vTotal*100)}%</div>`:''}</td></tr>`}).join('')}</tbody></table></div>`).join('')}
   <h3 style="margin:18px 0 6px">Orçamentos de fornecedores deste projeto (${cots.length})</h3>
   ${cots.length?`<div class="scroll"><table class="stack"><thead><tr><th>Linha</th><th>Fornecedor</th><th>Item</th><th class="n">Qtde</th><th class="n">Unitário</th><th class="n">Total</th><th>Situação</th><th></th></tr></thead><tbody>${[...cots].sort((a,b)=>String(a.linha).localeCompare(String(b.linha),'pt',{numeric:true})).map(x=>`<tr><td>${esc(x.linha||'—')}</td><td>${x.fornecedorId?esc(nome(x.fornecedorId)):esc(x.fornecedorNome||'')}<div class="meta">${esc(fmtD(x.data))}</div></td><td>${esc(x.item)}${x.especificacao?`<div class="meta">${esc(String(x.especificacao).slice(0,100))}</div>`:''}</td><td class="n">${esc(x.quantidade??'')}</td><td class="n">${esc(brl(vUnit(x)))}</td><td class="n">${esc(brl(x.valorTotal))}</td><td><span class="st ${CUSTO.includes(x.camada)?'h':'v'}">${esc(x.camada)}</span></td>
    <td><div class="row" style="gap:6px;flex-wrap:nowrap">${x.arquivo?`<button class="btn min" data-pa="arq" data-path="${esc(x.arquivo)}" style="min-height:32px;padding:2px 8px">Arquivo</button>`:''}${CUSTO.includes(x.camada)?'':`<button class="btn min" data-pa="contratar" data-q="${esc(x._id)}" style="min-height:32px;padding:2px 8px">Aprovar</button>`}<button class="btn min" data-pa="delq" data-q="${esc(x._id)}" style="min-height:32px;padding:2px 8px;color:var(--bad)">${pArm===x._id?'Confirmar':'Excluir'}</button></div></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Nenhum orçamento ainda. Use “Anexar orçamento de fornecedor”: a IA lê o arquivo e liga cada item a uma linha da planilha.</div>'}
   <p class="note" style="margin-top:10px">Linhas apagadas estão na planilha sem quantidade (opcionais não aprovados). Margem = venda da linha (antes de honorário e impostos) menos o custo do fornecedor; o honorário é receita adicional da agência.</p></div>`;
  if(pOrc)rOrcRev()}
$('#mod').addEventListener('change',async e=>{if(e.target.id!=='pjOrc')return;const fs=[...e.target.files];e.target.value='';if(fs.length)lerOrcamentos(fs)});
$('#mod').addEventListener('click',async e=>{const t=e.target.closest('button[data-pa]');if(!t||!pCur)return;const p=S.P.find(x=>x.id===pCur);const a=t.dataset.pa;
  try{
  if(a==='baixar')return abrirArquivo(p.arquivo);
  if(a==='arq')return abrirArquivo(t.dataset.path);
  if(a==='salvar'){await grava(sb.from('projetos').update({status:$('#pjSt').value,job:$('#pjJob').value.trim(),atualizado_em:new Date().toISOString()}).eq('id',p.id),'Projeto atualizado.');return rProjFicha()}
  if(a==='excluir'){if(pArm!=='del'){pArm='del';return rProjFicha()}pArm=null;if(p.arquivo)await sb.storage.from('arquivos').remove([p.arquivo]);await grava(sb.from('projetos').delete().eq('id',p.id),'Projeto excluído.');return closeOv()}
  if(a==='contratar'){const q=S.Q.find(x=>x._id===t.dataset.q);const{_id,fornecedorId,criadoEm,...dados}=q;await grava(sb.from('cotacoes').update({dados:{...dados,camada:'Contratado'}}).eq('id',_id),'Marcado como contratado.');return rProjFicha()}
  if(a==='delq'){if(pArm!==t.dataset.q){pArm=t.dataset.q;return rProjFicha()}pArm=null;await grava(sb.from('cotacoes').delete().eq('id',t.dataset.q),'Orçamento excluído.');return rProjFicha()}
  if(a==='orcCancel'){pOrc=null;return rProjFicha()}
  if(a==='orcSalvar')return salvarOrc(t)}catch(err){toast(erroTxt(err))}});

/* orçamento de fornecedor: a IA lê e liga às linhas; a pessoa revisa */
async function lerOrcamentos(fs){const p=S.P.find(x=>x.id===pCur);pOrc={lista:[]};const box=$('#pjOrcBox');
  for(const f of fs){box.innerHTML=`<div class="panel"><span class="spin"></span> Lendo ${esc(f.name)}…</div>`;
    try{const texto=(await lerArquivo(f)).trim();if(!texto)throw new Error('não encontrei texto no arquivo');
      const r=await fn('ia-ensinar',{acao:'orcamento',texto,linhas:p.itens.map(it=>({n:it.n,categoria:it.categoria,descricao:String(it.descricao).slice(0,220),quant:it.quant}))});
      pOrc.lista.push({f,r:r.resultado,camada:p.status==='Apresentado'?'Cotado':'Cotado'})}catch(err){toast(`${f.name}: ${err.message}`)}}
  if(!pOrc.lista.length){pOrc=null;box.innerHTML='';return}rOrcRev()}
function rOrcRev(){const p=S.P.find(x=>x.id===pCur);const box=$('#pjOrcBox');if(!box||!pOrc)return;
  const optsL=sel=>`<option value="">— sem linha —</option>`+p.itens.map(it=>`<option value="${esc(it.n)}"${it.n===sel?' selected':''}>${esc(it.n)} · ${esc(String(it.descricao).slice(0,50))}</option>`).join('');
  const optsF=sel=>`<option value="">— fornecedor fora da base —</option>`+[...S.F.values()].sort((a,b)=>a.nome.localeCompare(b.nome)).map(f=>`<option value="${esc(f.id)}"${f.id===sel?' selected':''}>${esc(f.nome)}</option>`).join('');
  box.innerHTML=`<div class="cardbox" style="margin-bottom:14px;border:2px solid var(--co)"><h3>Revisar orçamento(s) antes de salvar</h3>${pOrc.lista.map((o,k)=>`<div style="margin-top:12px"><div class="row"><b>${esc(o.f.name)}</b>
    <label class="f" style="margin:0">Fornecedor<select data-of="${k}">${optsF(o.r.fornecedorId)}</select></label>${o.r.fornecedorId?'':`<span class="meta">lido: ${esc(o.r.fornecedorNome||'?')}</span>`}
    <label class="f" style="margin:0">Situação<select data-oc="${k}"><option${o.camada==='Cotado'?' selected':''}>Cotado</option><option${o.camada==='Contratado'?' selected':''} value="Contratado">Contratado (aprovado para execução)</option></select></label><label class="f" style="margin:0">Data<input type="date" data-od="${k}" value="${esc(o.r.data||new Date().toISOString().slice(0,10))}"></label></div>
    <div class="scroll"><table class="stack"><thead><tr><th>Item no orçamento</th><th>Linha da planilha</th><th class="n">Qtde</th><th class="n">Unitário</th><th class="n">Total</th></tr></thead><tbody>${(o.r.itens||[]).map((it,j)=>`<tr><td><b>${esc(it.item)}</b>${it.especificacao?`<div class="meta">${esc(String(it.especificacao).slice(0,120))}</div>`:''}</td><td><select data-ol="${k}:${j}" style="max-width:260px">${optsL(it.linha)}</select></td><td class="n"><input type="number" step="any" data-oq="${k}:${j}" value="${esc(it.quantidade??'')}" style="max-width:80px"></td><td class="n"><input type="number" step="any" data-ou="${k}:${j}" value="${esc(it.valorUnitario??'')}" style="max-width:110px"></td><td class="n"><input type="number" step="any" data-ot="${k}:${j}" value="${esc(it.valorTotal??'')}" style="max-width:120px"></td></tr>`).join('')||'<tr><td colspan="5">A IA não encontrou itens com valor.</td></tr>'}</tbody></table></div>${o.r.condicoes?`<p class="note">Condições: ${esc(o.r.condicoes)}</p>`:''}</div>`).join('')}
    <div class="row" style="margin-top:12px"><button class="btn" data-pa="orcSalvar">Salvar orçamento(s)</button><button class="btn min" data-pa="orcCancel">Cancelar</button><span class="note">Confira a linha de cada item: é ela que liga o custo à venda.</span></div></div>`}
$('#mod').addEventListener('input',e=>{if(!pOrc)return;const d=e.target.dataset,v=e.target.value;
  if(d.od!=null){pOrc.lista[+d.od].r.data=v;return}
  for(const[key,campo]of[['oq','quantidade'],['ou','valorUnitario'],['ot','valorTotal']])if(d[key]!=null){const[k,j]=d[key].split(':').map(Number);pOrc.lista[k].r.itens[j][campo]=v===''?null:Number(v)}});
$('#mod').addEventListener('change',e=>{if(!pOrc)return;const d=e.target.dataset;if(d.of!=null)pOrc.lista[+d.of].r.fornecedorId=e.target.value;if(d.oc!=null)pOrc.lista[+d.oc].camada=e.target.value;if(d.ol!=null){const[k,j]=d.ol.split(':').map(Number);pOrc.lista[k].r.itens[j].linha=e.target.value}});
async function salvarOrc(b){const p=S.P.find(x=>x.id===pCur);b.disabled=true;let n=0;
  for(const o of pOrc.lista){try{const path=await subirArquivo('orcamentos',o.f);const fid=o.r.fornecedorId||null;
      const rows=(o.r.itens||[]).filter(it=>it.item&&(it.valorUnitario!=null||it.valorTotal!=null)).map(it=>({fornecedor_id:fid,criado_por:EU.id,dados:{projetoId:p.id,linha:it.linha||'',job:p.job||'',cliente:p.cliente,item:it.item,especificacao:it.especificacao||'',quantidade:it.quantidade,unidade:it.unidade||'',valorUnitario:it.valorUnitario,valorTotal:it.valorTotal,prazoDias:it.prazoDias??null,condicoes:o.r.condicoes||'',camada:o.camada,data:o.r.data||new Date().toISOString().slice(0,10),fornecedorNome:fid?'':(o.r.fornecedorNome||''),arquivo:path,origem:'orçamento: '+o.f.name}}));
      if(rows.length){const{error}=await sb.from('cotacoes').insert(rows);if(error)throw error;n+=rows.length}}catch(err){toast(`${o.f.name}: ${erroTxt(err)}`)}}
  pOrc=null;toast(`${n} item(ns) de orçamento salvo(s).`);await carregar();rProjFicha()}

/* ---------- login ---------- */
let modoAdmin=false;
async function entrar(){
  const{data:{session}}=await sb.auth.getSession();
  if(!session){$('#nav').hidden=true;$('#sair').hidden=true;$('#quem').textContent='';$('#status').textContent='';
    try{const e=await fn('admin-usuarios',{acao:'estado'});modoAdmin=!e.temAdmin}catch(_){modoAdmin=false}
    $('#lgTit').textContent=modoAdmin?'Configurar o administrador':'Entrar';$('#lgSub').textContent=modoAdmin?'Primeiro acesso: crie a conta do administrador do sistema (e-mail previsto e senha com 8 ou mais caracteres).':'Use o e-mail e a senha que o administrador enviou.';$('#lgNomeL').hidden=!modoAdmin;$('#lgBtn').textContent=modoAdmin?'Criar administrador':'Entrar';
    return mostra('v-login')}
  const{data:p,error}=await sb.from('perfis').select('id,email,nome,papel,ativo,trocar_senha').eq('id',session.user.id).maybeSingle();
  if(error||!p||!p.ativo){await sb.auth.signOut();$('#lgMsg').textContent='Seu acesso não está ativo. Fale com o administrador.';return entrar()}
  EU=p;$('#quem').textContent=`${p.nome||p.email} · ${PAPEL_NOME[p.papel]}`;$('#avatar').textContent=(p.nome||p.email).trim().charAt(0).toUpperCase();$('#sair').hidden=false;
  if(p.trocar_senha){$('#nav').hidden=true;return mostra('v-senha')}
  $('#nav').hidden=false;aplicaPerfil();$('#status').textContent='Carregando a base…';
  try{await carregar()}catch(e){$('#status').textContent='Não foi possível ler a base: '+erroTxt(e)}route()}
$('#lgForm').addEventListener('submit',async e=>{e.preventDefault();const email=$('#lgEmail').value.trim().toLowerCase(),senha=$('#lgSenha').value,m=$('#lgMsg'),b=$('#lgBtn');b.disabled=true;m.textContent='';
  try{if(modoAdmin){await fn('admin-usuarios',{acao:'primeiro-admin',email,senha,nome:$('#lgNome').value.trim()})}
    const{error}=await sb.auth.signInWithPassword({email,password:senha});if(error)throw new Error(/invalid/i.test(error.message)?'E-mail ou senha incorretos.':error.message);$('#lgSenha').value='';await entrar()}
  catch(err){m.textContent=err.message}finally{b.disabled=false}});
$('#snForm').addEventListener('submit',async e=>{e.preventDefault();const a=$('#sn1').value,b=$('#sn2').value,m=$('#snMsg');if(a.length<8)return m.textContent='Use pelo menos 8 caracteres.';if(a!==b)return m.textContent='As senhas não são iguais.';
  const{error}=await sb.auth.updateUser({password:a});if(error)return m.textContent=error.message;await sb.rpc('senha_trocada');$('#sn1').value=$('#sn2').value='';toast('Senha criada.');await entrar()});
$('#sair').addEventListener('click',async()=>{await sb.auth.signOut();EU=null;S.ready=false;location.hash='';entrar()});
entrar();
}
