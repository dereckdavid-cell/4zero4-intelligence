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
let catTodas=false,alFiltro='',geoModo='atende',filtroIds=null;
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
  $('#kpis').innerHTML=K.map((k,i)=>`<button class="k ${k.c}" data-k="${i}"><span class="ic">${k.ic}</span><b>${k.n}</b><span>${esc(k.t)}</span></button>`).join('');$('#kpis')._k=K;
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
