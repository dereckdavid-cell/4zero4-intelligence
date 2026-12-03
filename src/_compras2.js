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
