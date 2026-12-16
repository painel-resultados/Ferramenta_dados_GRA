(function(){
'use strict';
const W=window,D=document,H=W.GRA_PPT_SELECTION_HELPERS_V441;
const $=id=>D.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const num=v=>v===null||v===undefined||String(v).trim()===''||/^[-–—]$/.test(String(v).trim())?null:Number.isFinite(Number(v))?Number(v):null;
const cre=r=>Number(String(r?.regional||r?.cre||'').match(/\d+/)?.[0]||0);
const uniq=a=>[...new Set(a)],order=s=>Number(String(s).match(/\d+/)?.[0]||99);
const fmt=(v,unit='')=>num(v)===null?'—':Number(v).toLocaleString('pt-BR',{minimumFractionDigits:unit==='%'?1:0,maximumFractionDigits:unit===' pontos'?2:1})+unit;
const compLabel=c=>({LP:'Língua Portuguesa',MT:'Matemática',CN:'Ciências da Natureza',CH:'Ciências Humanas',HIS:'História',GEO:'Geografia'}[c]||c);
// O banco oficial usa 'Geografia'/'História'; padronizar somente a chave de exibição/agrupamento.
const canonicalComponent=c=>({geografia:'GEO',historia:'HIS',ciencias:'CN','ciencias da natureza':'CN','lingua portuguesa':'LP',matematica:'MT'}[norm(c)]||c);
let state=null,session=0,lastFocus=null;
function scope(){
 const active=D.querySelector('.section.active')?.id||'resultados',prefix=active==='adrs'?'adr':active==='georreferenciamento'?'geo':'som';
 const master=$('regionalScopeSelect'),region=Number(master?.value||0)||Number(W.__GRA_ACCESS__?.role==='agent'?W.__GRA_ACCESS__.cre:0);
 const rawAgent=$(prefix==='geo'?'geoAgent':prefix+'Agente')?.value||'',agent=rawAgent.startsWith('__')?'':rawAgent;
 const skillInput=active==='adrs'&&$('adrs')?.classList.contains('gra-skills-active')?$('graSkillSchool'):null;
 const skillLabel=String(skillInput?.value||'').trim();
 const skillExact=skillLabel&&[...$('graSkillSchoolList')?.options||[]].some(o=>o.value===skillLabel);
 const query=skillExact?skillLabel.replace(/ · [^·]+$/,'').trim():String($(prefix==='geo'?'geoSearch':prefix+'Search')?.value||'').trim();
 const priority=$(prefix+'Priority')?.value==='sim',mine=W.__GRA_MASTER_SCOPE__==='mine',partners=!!W.__GRA_PARTNERS_EDUCATION_ACTIVE__;
 const record=query?H.record(query,region):null;
 const recordName=record?.escola||record?.name||record?.unidade||'';
 const school=recordName&&H.schoolKey(recordName)===H.schoolKey(query)?recordName:'';
 const title=school||[region?`${region}ª CRE`:'SME-Rio',mine?W.__GRA_ACCESS__?.name:agent,query?`Busca: ${query}`:'',priority?'Prioritárias':'',partners?'Parceiros da Educação':''].filter(Boolean).join(' · ');
 return {region,agent,query,priority,mine,partners,school,title,active};
}
function scopeKey(s){return JSON.stringify(s)}
function mergeContext(s){return {names:new Map(),records:new Map(),queryKey:H.schoolKey(s.query),queryNorm:norm(s.query)}}
function rowName(r,ctx){const name=r.escolaFonte||r.escola;let info=ctx.names.get(name);if(!info){info={key:H.schoolKey(name),normal:norm(r.escola)};ctx.names.set(name,info)}return info}
function rowId(r,ctx){return [cre(r),rowName(r,ctx).key,r.adr||r.modalidade,r.ano||r.anoEscolar,canonicalComponent(r.componente),r.adr?'':r.edicao||''].join('|')}
function allowed(r,s,ctx){
 if(s.region&&cre(r)!==s.region)return false;
 // A busca e os demais filtros baratos vêm antes da associação estrutural.
 if(s.query){const name=rowName(r,ctx);if(!name.key.includes(ctx.queryKey)&&!name.normal.includes(ctx.queryNorm))return false}
 if(W.graMasterAllowsRow&&!W.graMasterAllowsRow(r))return false;
 if(s.priority&&!H.priority(r))return false;
 if(s.partners){const y=order(r.ano||r.anoEscolar);if(y===8||norm(r.anoEscolar)==='anos finais')return false}
 if(s.agent||s.partners){
  const id=cre(r)+'|'+(r.escolaFonte||r.escola);
  if(!ctx.records.has(id))ctx.records.set(id,H.record(r.escolaFonte||r.escola,cre(r)));
  const record=ctx.records.get(id);
  if(s.agent&&norm(record?.agente||r.agente)!==norm(s.agent))return false;
  if(s.partners&&!W.__GRA_V391_PARTNERS__?.isPartner?.(record||r))return false;
 }
 return true;
}
function mergeRow(maps,type,r,s,ctx){if(!r?.escola||r._afCreAggregate||!allowed(r,s,ctx))return;const id=rowId(r,ctx);if(type==='adr'&&maps.adr.has(id)){const prev=maps.adr.get(id);if(['adequado','abaixo','acerto'].some(k=>num(prev[k])!==null)||prev.habilidades?.some(h=>num(h.valor)!==null))return;}maps[type].set(id,r)}
function merged(maps){return {adr:[...maps.adr.values()],som:[...maps.som.values()]}}
function mergeSources(packages,live,s){
 const maps={adr:new Map(),som:new Map()},ctx=mergeContext(s);
 for(const type of ['adr','som'])for(const rows of [...packages.map(p=>p[type]||[]),live[type]||[]])for(const r of rows)mergeRow(maps,type,r,s,ctx);
 return merged(maps);
}
const yieldUI=()=>new Promise(resolve=>setTimeout(resolve,0));
async function mergeSourcesAsync(packages,live,s,onProgress=()=>{},isCurrent=()=>true){
 const maps={adr:new Map(),som:new Map()},ctx=mergeContext(s),sources=['adr','som'].flatMap(type=>[...packages.map(p=>p[type]||[]),live[type]||[]].map(rows=>({type,rows}))),total=sources.reduce((n,x)=>n+x.rows.length,0);
 let processed=0,sliceStart=performance.now();onProgress({processed,total});await yieldUI();
 for(const {type,rows} of sources)for(const r of rows){
  if(!isCurrent())return null;
  mergeRow(maps,type,r,s,ctx);processed++;
  if(processed%64===0&&performance.now()-sliceStart>=12){onProgress({processed,total});await yieldUI();if(!isCurrent())return null;sliceStart=performance.now()}
 }
 if(!isCurrent())return null;onProgress({processed,total});await yieldUI();return isCurrent()?merged(maps):null;
}
function weighted(rows,key){let total=0,weight=0;for(const r of rows){const v=num(r[key]),n=num(r.avaliados);if(v===null||n===0)continue;const w=n>0?n:1;total+=v*w;weight+=w}return weight?total/weight:null}
function mean(rows,key){const a=rows.map(r=>num(r[key])).filter(v=>v!==null);return a.length?a.reduce((x,y)=>x+y,0)/a.length:null}
function total(rows,key){const a=rows.map(r=>num(r[key])).filter(v=>v!==null);return a.length?a.reduce((x,y)=>x+y,0):null}
function assessment(r,type){return type==='adr'?r.adr:`${r.modalidade}|${r.edicao||'2025'}`}
function assessmentLabel(a){if(/^ADR/.test(a))return a;const[m,e]=a.split('|');return m==='Simulado 2026'?m:m==='IDEB 2025'?'IDEB':/\b20\d{2}$/.test(m)?m:`${m} ${e}`}
function normalized(data){
 const out=data.adr.map(r=>({...r,type:'adr',assessment:assessment(r,'adr'),year:r.ano,component:canonicalComponent(r.componente)}));
 for(const r of data.som){
  const cs=r.componente==='LP+MT'||(!r.componente&&r.modalidade!=='IDEB 2025')?['LP','MT']:[r.modalidade==='IDEB 2025'?'IDEB':r.componente];
  for(const c of cs){let n={...r,type:'som',assessment:assessment(r,'som'),year:r.anoEscolar,component:c};
   if(r.componente==='LP+MT')n={...n,avaliados:r['avaliados'+c],previstos:r['previstos'+c],proficiencia:r['proficiencia'+c],adqAv:r[c.toLowerCase()],abaixo:r['abaixo'+c],basico:r['basico'+c],adequado:r['adequado'+c],avancado:r['avancado'+c]};
   out.push(n);
  }
 }
 return out.filter(r=>r.assessment&&r.year&&r.component);
}
function skills(rows,limit=5){
 const map=new Map();for(const r of rows)for(const k of r.habilidades||[]){
  const v=num(k.valor);if(v===null||num(r.avaliados)===0)continue;
  const c=String(k.codigo||'');if(r.component!=='IDEB'&&/^(LP|MT)\s/.test(c)&&!c.startsWith(r.component+' '))continue;
  const code=k.posicao||c,description=k.descricao||k.descricaoHabilidade||H.skillDescription(r,code)||'';
  if(!description)continue;
  const w=num(k.avaliados)>0?num(k.avaliados):num(r.avaliados)>0?num(r.avaliados):1;
  if(!map.has(code))map.set(code,{code,description,sum:0,weight:0});const x=map.get(code);x.sum+=v*w;x.weight+=w;
 }
 return [...map.values()].map(x=>({...x,value:x.sum/x.weight})).sort((a,b)=>a.value-b.value||a.code.localeCompare(b.code,'pt-BR')).slice(0,limit);
}
function pure(s){return !s.agent&&!s.query&&!s.priority&&!s.mine&&!s.partners}
function skillRows(rows,s){const r=rows[0];if(pure(s)&&r.modalidade==='Simulado 2026'&&H.officialSkillRows){const official=H.officialSkillRows(r.year,r.component);if(official.length)return official.map(x=>({...x,year:r.year,component:r.component}))}return rows}
function metricBundle(rows,s){
 const r=rows[0],m=[],metric=(label,value,unit='',key='')=>{if(num(value)!==null)m.push({label,value,unit,key})};
 const official=pure(s)&&r.modalidade==='Simulado 2026';
 const avg=key=>official?(H.officialMetric(key,r.year,r.component)??weighted(rows,key)):weighted(rows,key);
 if(r.component==='IDEB'){
  const o=pure(s)?W.V235_IDEB_AGGREGATES?.[r.year]?.[s.region]:null;
  metric('IDEB 2025',o?.v25??mean(rows,'ideb2025'),' pontos','ideb2025');metric('IDEB 2023',o?.v23??mean(rows,'ideb2023'),' pontos','ideb2023');
  return m;
 }
 if(r.type==='adr'){
  if(['LP','MT'].includes(r.component)){metric('Adequado',weighted(rows,'adequado'),'%','adequado');metric('Abaixo do Básico',weighted(rows,'abaixo'),'%','abaixo');metric('Básico',weighted(rows,'basico'),'%','basico')}
  metric('Acerto total',weighted(rows,'acerto'),'%','acerto');
 }else{
  if(r.modalidade==='Simulado 2026'&&r.year!=='2º ano')metric('Nota padronizada do componente',avg('notaPadronizadaComponente'),' pontos','notaPadronizadaComponente');
  metric(r.modalidade==='Simulado 2026'&&r.year==='2º ano'&&r.component==='LP'?'Alfabetizados (SAEB ≥ 743)':'Adequado + Avançado',avg('adqAv'),'%','adqAv');
  metric('Proficiência',avg('proficiencia'),' pontos','proficiencia');
  for(const k of ['abaixo','basico','adequado','avancado'])metric(({abaixo:'Abaixo do Básico',basico:'Básico',adequado:'Adequado',avancado:'Avançado'})[k],avg(k),'%',k);
 }
 const av=total(rows,'avaliados'),pr=total(rows,'previstos');metric('Participação',av!==null&&pr>0?av/pr*100:null,'%','participacao');metric('Avaliados',av,'','avaliados');
 return m;
}
function grouped(rows){const m=new Map();for(const r of rows){const k=[r.assessment,r.year,r.component].join('~');if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m.values()]}
function schoolRanking(rows,s){
 const sample=rows[0];if(!sample||s.school)return [];
 const key=sample.component==='IDEB'?'ideb2025':sample.type==='adr'?(['LP','MT'].includes(sample.component)?'adequado':'acerto'):sample.modalidade==='Simulado 2026'&&sample.year!=='2º ano'?'notaPadronizadaComponente':'adqAv';
 const groups=new Map();for(const r of rows){if(!r.escola)continue;const id=cre(r)+'|'+identity(r.escolaFonte||r.escola);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(r)}
 return [...groups.values()].map(rs=>({name:rs[0].escola,value:weighted(rs,key)})).filter(x=>num(x.value)!==null).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,'pt-BR'));
}
// Série das ADRs: % Adequado e % Abaixo do Básico em duas linhas (LP e MT),
// seguidas de % de acerto total em Ciências, Geografia e História.
// Nunca interpolar dados ausentes ou converter um campo ausente em zero.
function adrEvolution(groups){
 const byYear=new Map();
 for(const rs of groups){const r=rs[0];if(r.type!=='adr')continue;
  const yr=String(r.year),component=r.component,adr=r.assessment;
  if(!/^ADR [1234]$/.test(adr))continue;
  if(!byYear.has(yr))byYear.set(yr,new Map());
  const byComp=byYear.get(yr);
  if(!byComp.has(component))byComp.set(component,new Map());
  byComp.get(component).set(adr,rs);
 }
 const slides=[];
 for(const [year,components]of [...byYear.entries()].sort((a,b)=>order(a[0])-order(b[0]))){
  const allAdrs=uniq([...components.values()].flatMap(m=>[...m.keys()])).sort((a,b)=>order(a)-order(b));
  if(allAdrs.length<2)continue;
  for(const def of [
   {metric:'adequado',label:'Adequado',title:`${year} — Adequado · LP e Matemática`,components:['LP','MT'],subtitle:'Percentual de estudantes no nível Adequado'},
   {metric:'abaixo',label:'Abaixo do Básico',title:`${year} — Abaixo do Básico · LP e Matemática`,components:['LP','MT'],subtitle:'Percentual de estudantes no nível Abaixo do Básico'},
   {metric:'acerto',label:'Acerto total',title:`${year} — Ciências, Geografia e História`,components:['CN','GEO','HIS'],subtitle:'Percentual de acerto total nas ADRs'}
  ]){
   const series=[];
   for(const comp of def.components){const byAdr=components.get(comp);if(!byAdr)continue;
    const values=allAdrs.map(a=>byAdr.has(a)?weighted(byAdr.get(a),def.metric):null);
    if(values.filter(v=>v!==null).length<2)continue;
    series.push({name:compLabel(comp),component:comp,values});
   }
   if(series.length)slides.push({kind:'adr-trend',title:`ADR — ${def.title}`,subtitle:def.subtitle,label:def.label,unit:'%',adrs:allAdrs,series,metric:def.metric,year});
  }
 }
 return slides;
}
function evolution(groups,s){
 // Avaliações não ADR mantêm suas progressões próprias (ex.: IDEB 2023/2025).
 const m=new Map();for(const rows of groups){const r=rows[0];if(r.type==='adr')continue;
  const family=r.modalidade,metric=r.component==='IDEB'?'ideb2025':r.modalidade==='Simulado 2026'&&r.year!=='2º ano'?'notaPadronizadaComponente':'adqAv';
  if(r.component==='IDEB'){
   const b=metricBundle(rows,s),v23=b.find(x=>x.key==='ideb2023')?.value,v25=b.find(x=>x.key==='ideb2025')?.value;
   if(num(v23)!==null&&num(v25)!==null)m.set([family,r.year,'IDEB'].join('~'),{kind:'evolution',title:`IDEB — ${r.year}`,subtitle:'Evolução 2023–2025',label:'IDEB',unit:' pontos',points:[{label:'2023',value:v23},{label:'2025',value:v25}]});
   continue;
  }
  const key=[family,r.year,r.component,metric].join('~');
  if(!m.has(key))m.set(key,{kind:'evolution',title:`${family} — ${r.year} — ${compLabel(r.component)}`,subtitle:'Evolução das avaliações selecionadas',label:metric==='notaPadronizadaComponente'?'Nota padronizada':'Adequado + Avançado',unit:metric==='notaPadronizadaComponente'?' pontos':'%',points:[]});
  const x=m.get(key),b=metricBundle(rows,s).find(x=>x.key===metric);
  if(b)x.points.push({label:assessmentLabel(r.assessment),value:b.value,order:order(r.edicao)});
 }
 return [...m.values()].filter(x=>x.points.length>=2).map(x=>({...x,points:x.points.sort((a,b)=>(a.order||0)-(b.order||0))}));
}
const componentOrder=['LP','MT','CN','GEO','HIS','CH','IDEB'];
function classStories(data,s,year,component,assessment){
 if(!data||!s.school||s.region!==2||!['LP','MT'].includes(component)||!/^ADR [123]$/.test(assessment))return [];
 const id=data.materialSid??data.schools.findIndex(name=>H.schoolKey(name)===H.schoolKey(s.school));
 if(id<0)return [];
 const yr=order(year),comp=component==='LP'?0:1,adr=order(assessment);
 const byClass=new Map();
 for(const r of data.p){if(r[0]!==id||r[2]!==yr||r[3]!==comp||r[4]!==adr)continue;
  if(!byClass.has(r[1]))byClass.set(r[1],[]);byClass.get(r[1]).push(r);
 }
 if(!byClass.size)return [];
 const classes=[...byClass].map(([cid,records])=>{
  const counts=[0,0,0];for(const r of records)if(Number.isInteger(r[6])&&r[6]>=0&&r[6]<3)counts[r[6]]++;
  const valid=counts.reduce((a,b)=>a+b,0),name=String(data.classes[cid]||'Sem identificação');
  const raw=data.c?.[[id,cid,yr,comp,adr].join(',')]||[];
  const items=raw.map(([code,value])=>{const v=num(value);if(v===null)return null;
   let info={};try{info=W.adrSkillDisplay?.(code,year,component,assessment,false)||{}}catch(_){/* rótulo bruto mantém o dado visível */}
   return {code:info.label||code,description:String(info.desc||info.title||'').split('|')[0].trim(),value:v,reference:num(data.a?.[[yr,comp,adr,code].join(',')])};
  }).filter(Boolean).sort((a,b)=>a.value-b.value).slice(0,3);
  return {name,counts,valid,missing:records.length-valid,items,adequado:valid?counts[2]/valid*100:null};
 }).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true}));
 const title=`${assessment} — ${year} — ${compLabel(component)}`;
 const ranked=classes.filter(c=>c.adequado!==null).sort((a,b)=>b.adequado-a.adequado||a.name.localeCompare(b.name,'pt-BR',{numeric:true}));
 const slides=[];
 for(let i=0;i<ranked.length;i+=10)slides.push({kind:'class-ranking',title,subtitle:`Turmas · % Adequado · ${i+1}–${Math.min(i+10,ranked.length)} de ${ranked.length}`,start:i,items:ranked.slice(i,i+10)});
 for(const c of classes)slides.push({kind:'class-story',title:`${year} · ${compLabel(component)} · ${assessment} · Turma ${c.name}`,subtitle:'Distribuição da proficiência e três habilidades mais desafiadoras',...c});
 return slides;
}
function legacyPlan(rows,selection,s){
 const selected=rows.filter(r=>selection.assessments.includes(r.assessment)&&selection.years.includes(r.year)&&(r.component==='IDEB'||selection.components.includes(r.component)));
 const groups=grouped(selected),slides=[];
 const years=uniq(groups.map(g=>g[0].year)).sort((a,b)=>order(a)-order(b)||a.localeCompare(b,'pt-BR'));
 const trends=selection.contents.includes('evolution')?adrEvolution(groups):[];
 const otherTrends=selection.contents.includes('evolution')?evolution(groups,s):[];
 for(const year of years){
  const yearGroups=groups.filter(g=>g[0].year===year);
  slides.push({kind:'divider',level:'year',title:year,subtitle:trends.some(d=>d.year===year)?'Panorama e evolução das avaliações deste ano':'Resultados das avaliações deste ano'});
  // A leitura longitudinal abre o ano antes dos retratos de cada componente/edição.
  slides.push(...trends.filter(d=>d.year===year));
  const components=uniq(yearGroups.map(g=>g[0].component)).sort((a,b)=>componentOrder.indexOf(a)-componentOrder.indexOf(b));
  for(const component of components){
   const componentGroups=yearGroups.filter(g=>g[0].component===component).sort((a,b)=>order(a[0].assessment)-order(b[0].assessment)||a[0].assessment.localeCompare(b[0].assessment,'pt-BR'));
   slides.push({kind:'divider',level:'component',title:`${year} · ${compLabel(component)}`,subtitle:'Resultados, habilidades e recortes deste componente'});
   slides.push(...otherTrends.filter(d=>d.title.includes(`— ${year} — ${compLabel(component)}`)||component==='IDEB'&&d.title===`IDEB — ${year}`));
   for(const rs of componentGroups){const r=rs[0],title=`${assessmentLabel(r.assessment)} — ${year}${component==='IDEB'?'':' — '+compLabel(component)}`;
    if(selection.contents.includes('results')){const metrics=metricBundle(rs,s);for(let i=0;i<metrics.length;i+=6)slides.push({kind:'results',title,subtitle:'Resultados gerais',metrics:metrics.slice(i,i+6)})}
    if(selection.contents.includes('skills')&&component!=='IDEB'){const items=skills(skillRows(rs,s));if(items.length)slides.push({kind:'skills',title,subtitle:'Habilidades mais desafiadoras',items})}
    if(selection.contents.includes('skillcatalog')&&component!=='IDEB'){const items=skills(skillRows(rs,s),Infinity);for(let i=0;i<items.length;i+=6)slides.push({kind:'skillcatalog',title,subtitle:`Todas as habilidades · ${i+1}–${Math.min(items.length,i+6)} de ${items.length}`,items:items.slice(i,i+6)})}
    if(selection.contents.includes('ranking')){const rank=schoolRanking(rs,s);if(rank.length>=2){const unit=component==='IDEB'||(r.type==='som'&&r.modalidade==='Simulado 2026'&&year!=='2º ano')?' pontos':'%';slides.push({kind:'ranking',title,subtitle:'Dez melhores resultados',unit,items:rank.slice(0,10),color:'198560'});slides.push({kind:'ranking',title,subtitle:'Dez resultados mais desafiadores',unit,items:rank.slice(-10).reverse(),color:'C46A55'})}}

   }
  }
 }
 return slides;
}
// ADRs em ordem de edição, com LP e MT em colunas quando ambos existem.
function plan(rows,selection,s){
 const selected=rows.filter(r=>r.type==='adr'&&selection.assessments.includes(r.assessment)&&selection.years.includes(r.year)&&selection.components.includes(r.component));
 const groups=grouped(selected),out=[];
 for(const adr of ADR_ASSESSMENTS){
  const edition=groups.filter(g=>g[0].assessment===adr);if(!edition.length)continue;
  const block=[];
  for(const year of uniq(edition.map(g=>g[0].year)).sort((a,b)=>order(a)-order(b))){
   const gs=edition.filter(g=>g[0].year===year),title=`${adr} — ${year}`;
   const pairs=[['LP','MT'],...componentOrder.filter(c=>!['LP','MT','IDEB'].includes(c)).map(c=>[c])];
   for(const cs of pairs){
    const rs=cs.map(c=>gs.find(g=>g[0].component===c)).filter(Boolean);if(!rs.length)continue;
    const emit=(kind,subtitle,cols)=>{const valid=cols.filter(c=>c.items.length);if(valid.length)block.push({kind:'adr-columns',mode:kind,title,subtitle,columns:valid,assessment:adr,year})};
    const columns=fn=>rs.map(g=>({component:g[0].component,items:fn(g)}));
    if(selection.contents.includes('results'))emit('results','Resultados gerais',columns(g=>metricBundle(g,s)));
    if(selection.contents.includes('skills'))emit('skills','Habilidades mais desafiadoras',columns(g=>skills(skillRows(g,s))));
    if(selection.contents.includes('skillcatalog')){const all=columns(g=>skills(skillRows(g,s),Infinity));for(let i=0;i<Math.max(...all.map(c=>c.items.length));i+=5)emit('skills',`Todas as habilidades · ${i+1}–${Math.min(i+5,Math.max(...all.map(c=>c.items.length)))}`,all.map(c=>({...c,items:c.items.slice(i,i+5)})));}
    if(selection.contents.includes('ranking')){const all=columns(g=>schoolRanking(g,s).filter((_,i,a)=>a.length>=2));emit('ranking','Dez melhores resultados',all.map(c=>({...c,items:c.items.slice(0,10)})));emit('ranking','Dez resultados mais desafiadores',all.map(c=>({...c,items:c.items.slice(-10).reverse()})));}
   }
  }
  if(block.length)out.push({kind:'divider',level:'adr',title:adr,subtitle:'Resultados das avaliações selecionadas'},...block);
 }
 if(selection.contents.includes('evolution'))out.push(...adrEvolution(groups));
 return out.concat(legacyPlan(rows.filter(r=>r.type!=='adr'),selection,s));
}
const ADR_ASSESSMENTS=['ADR 1','ADR 2','ADR 3','ADR 4'];
function options(rows){
 // Exibir as quatro ADRs de modo estável, INDEPENDENTEMENTE da avaliação ativa,
 // da busca ou da disponibilidade momentânea no carregamento.
 const otherAssessments=uniq(rows.map(r=>r.assessment)).filter(a=>!ADR_ASSESSMENTS.includes(a)).sort((a,b)=>a.localeCompare(b,'pt-BR'));
 return {assessments:[...ADR_ASSESSMENTS,...otherAssessments],years:uniq(rows.map(r=>r.year)).sort((a,b)=>order(a)-order(b)||a.localeCompare(b,'pt-BR')),components:uniq(rows.map(r=>r.component)).filter(c=>c!=='IDEB').sort((a,b)=>['LP','MT','CN','GEO','HIS','CH'].indexOf(a)-['LP','MT','CN','GEO','HIS','CH'].indexOf(b))}
}
function assessmentCheckboxes(o,chosen){
 // Linha exclusiva para ADRs; não se mistura com demais avaliações ao quebrar a linha.
 return `<div class="v441-adr-options">${checks('assessments',ADR_ASSESSMENTS,chosen.assessments,assessmentLabel)}</div><div class="v441-options v441-other-assessments">${checks('assessments',o.assessments.filter(a=>!ADR_ASSESSMENTS.includes(a)),chosen.assessments,assessmentLabel)}</div>`;
}
function selectDefault(rows){const o=options(rows),isAdr=state?.scope.active==='adrs',activeAssessment=isAdr?$('adrSelect')?.value:[$('somModalidade')?.value,$('somEdicao')?.value||'2025'].join('|');const adrOptions=o.assessments.filter(a=>/^ADR [1234]$/.test(a));return {...o,assessments:isAdr&&adrOptions.length?adrOptions:o.assessments.includes(activeAssessment)?[activeAssessment]:o.assessments,contents:isAdr?['results','evolution','skills','ranking']:['results','skills','ranking']}}
function selection(){return Object.fromEntries(['assessments','years','components','contents'].map(k=>[k,[...$('v441SlideForm').querySelectorAll(`input[data-group="${k}"]:checked`)].filter(x=>!x.disabled).map(x=>x.value)]))}
function checks(group,values,chosen,label=x=>x){return values.map(v=>`<label class="v441-check"><input type="checkbox" data-group="${group}" value="${esc(v)}" ${chosen.includes(v)?'checked':''}><span>${esc(label(v))}</span></label>`).join('')}
function dialog(){
 let o=$('v441SlideOverlay');if(o)return o;
 const style=D.createElement('style');style.textContent=`#v441SlideOverlay{position:fixed;inset:0;background:#0b2139aa;z-index:2147483000;display:grid;place-items:center;padding:16px}#v441SlideOverlay[hidden]{display:none}#v441SlideOverlay *{box-sizing:border-box}.v441-dialog{background:#fff;color:#19374f;width:min(840px,100%);max-height:92vh;overflow:auto;border-radius:16px;box-shadow:0 20px 70px #0005;font:15px "Segoe UI",Arial,sans-serif}.v441-head{display:flex;justify-content:space-between;gap:16px;padding:22px 24px 14px;border-bottom:1px solid #e2eaf0}.v441-head h2{font-size:22px;margin:0 0 8px}.v441-head p{line-height:1.5;margin:0;overflow-wrap:anywhere}.v441-close{background:none;border:0;font-size:26px;align-self:flex-start;cursor:pointer;color:#19374f}.v441-body{padding:18px 24px}.v441-body fieldset{border:0;padding:0;margin:0 0 22px;min-width:0}.v441-body legend{font-weight:bold;margin-bottom:10px;font-size:15px}.v441-options{display:flex;gap:9px 16px;flex-wrap:wrap}.v441-adr-options{display:flex;gap:12px 24px;flex-wrap:wrap;padding:4px 0 10px;border-bottom:1px solid #e8eef2;margin-bottom:10px}.v441-adr-options .v441-check{font-weight:600;white-space:nowrap}.v441-other-assessments{gap:9px 16px}.v441-check{display:flex;align-items:center;gap:8px;min-height:36px;cursor:pointer}.v441-check input{width:18px;height:18px;accent-color:#125884}.v441-check:has(input:disabled){opacity:.45;cursor:default}.v441-content{display:grid;gap:5px}.v441-footer{padding:16px 24px;background:#f5f9fb;border-top:1px solid #e2eaf0;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.v441-generate{background:#135b85;color:#fff;border:0;border-radius:8px;padding:13px 18px;font-weight:bold;cursor:pointer}.v441-generate:disabled{opacity:.5;cursor:default}.v441-message{font-size:12px;line-height:1.5;margin:10px 0 0;color:#536c7d}.v441-status{padding:30px 24px;line-height:1.6}.v441-error{color:#9a2727}.v441-text-button{background:none;border:0;color:#135b85;text-decoration:underline;cursor:pointer;font-size:13px;margin-right:16px}.v441-check:focus-within,.v441-generate:focus-visible{outline:2px solid #2677aa;outline-offset:3px}@media(max-width:500px){.v441-body,.v441-head,.v441-footer{padding:16px}.v441-generate{width:100%}}`;
 D.head.appendChild(style);o=D.createElement('div');o.id='v441SlideOverlay';o.dataset.graNoSchoolNav='1';o.dataset.hotfix='adr3-explicita-hf4';o.hidden=true;D.body.appendChild(o);
 o.addEventListener('click',e=>{if(e.target===o)close()});D.addEventListener('keydown',e=>{if(o.hidden)return;if(e.key==='Escape'){e.preventDefault();close()}if(e.key==='Tab'){const f=[...o.querySelectorAll('button:not(:disabled),input:not(:disabled)')],first=f[0],last=f[f.length-1];if(e.shiftKey&&D.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&D.activeElement===last){e.preventDefault();first?.focus()}}});return o;
}
function close(){if(state?.busy)return;session++;dialog().hidden=true;lastFocus?.focus?.()}
function shell(body){const o=dialog();o.innerHTML=`<section class="v441-dialog" role="dialog" aria-modal="true" aria-labelledby="v441SlideTitle"><header class="v441-head"><div><h2 id="v441SlideTitle">Criar apresentação</h2><p>${esc(state?.scope.title||'')}</p></div><button type="button" class="v441-close" aria-label="Fechar">×</button></header>${body}</section>`;o.hidden=false;o.querySelector('.v441-close').onclick=close;return o}
function renderForm(chosen=selectDefault(state.rows)){
 const o=options(state.rows);shell(`<form id="v441SlideForm"><div class="v441-body"><fieldset><legend>Avaliações</legend><div class="v441-assessments">${assessmentCheckboxes(o,chosen)}</div></fieldset><fieldset><legend>Anos</legend><div class="v441-options">${checks('years',o.years,chosen.years)}</div></fieldset><fieldset><legend>Componentes</legend><div class="v441-options">${checks('components',o.components,chosen.components,compLabel)}</div><p class="v441-message">O IDEB é apresentado por segmento.</p></fieldset><fieldset><legend>O que incluir nos slides</legend><div class="v441-content">${checks('contents',['results','evolution','skills','skillcatalog','ranking'],chosen.contents,v=>({results:'Resultados gerais',evolution:'Evolução dos resultados',skills:'Habilidades mais desafiadoras',skillcatalog:'Todas as habilidades (tabelas paginadas)',ranking:'Ranking das escolas (melhores e mais desafiadoras)'})[v])}</div></fieldset><button type="button" class="v441-text-button" id="v441SelectAll">Marcar todas as avaliações</button><button type="button" class="v441-text-button" id="v441Clear">Limpar seleção</button><p class="v441-message" id="v441SlideHint" aria-live="polite"></p></div><footer class="v441-footer"><span id="v441SlideCount" aria-live="polite"></span><button type="submit" class="v441-generate" id="v441SlideGenerate">Gerar apresentação</button></footer></form>`);
 $('v441SlideForm').onchange=refresh;$('v441SlideForm').onsubmit=e=>{e.preventDefault();generate()};
 $('v441SelectAll').onclick=()=>{for(const x of $('v441SlideForm').querySelectorAll('[data-group="assessments"]'))x.checked=true;refresh()};
 $('v441Clear').onclick=()=>{for(const x of $('v441SlideForm').querySelectorAll('input'))x.checked=false;refresh()};
 if(!state.jobs&&state.scope.school&&typeof W.generateAllEvaluationUnitPresentationV388==='function'){
  const button=D.createElement('button');button.type='button';button.className='v441-text-button';button.textContent='Gerar PPT completo da escola';button.onclick=generateFullSchool;
  $('v441SlideForm').querySelector('.v441-body').appendChild(button);
 }refresh();dialog().querySelector('input')?.focus();
}
async function generateFullSchool(){
 if(!state?.scope?.school||state.busy)return;
 const o=options(state.rows);renderForm({...o,contents:['results','evolution','skills','skillcatalog','ranking']});
 await generate();
}
function refresh(){
 const form=$('v441SlideForm');if(!form)return;
 const raw=Object.fromEntries(['assessments','years','components'].map(k=>[k,[...form.querySelectorAll(`input[data-group="${k}"]:checked`)].map(x=>x.value)]));
 const availableYears=new Set(state.rows.filter(r=>raw.assessments.includes(r.assessment)).map(r=>r.year));
 for(const x of form.querySelectorAll('[data-group="years"]'))x.disabled=!availableYears.has(x.value);
 const availableComponents=new Set(state.rows.filter(r=>raw.assessments.includes(r.assessment)&&raw.years.includes(r.year)).map(r=>r.component));
 for(const x of form.querySelectorAll('[data-group="components"]'))x.disabled=!availableComponents.has(x.value);
 const s=selection(),candidate=state.rows.filter(r=>s.assessments.includes(r.assessment)&&s.years.includes(r.year)&&(r.component==='IDEB'||s.components.includes(r.component))),groups=grouped(candidate);
 const hasSkills=groups.some(rs=>rs[0].component!=='IDEB'&&skills(skillRows(rs,state.scope)).length);
 const availability={results:groups.some(rs=>metricBundle(rs,state.scope).length),skills:hasSkills,skillcatalog:hasSkills,evolution:adrEvolution(groups).length>0||evolution(groups,state.scope).length>0,ranking:!state.jobs?.[0]?.unit&&groups.some(rs=>schoolRanking(rs,state.scope)?.length>=2)};
 for(const x of form.querySelectorAll('[data-group="contents"]'))x.disabled=!availability[x.value];
 state.selection=selection();if(state.jobs){state.parts=byUnitPlans(state.jobs,state.selection);state.plan=state.parts.flatMap(x=>x.ds)}else state.plan=plan(state.rows,state.selection,state.scope,state.individual);
 const count=state.plan.length?state.plan.length+(state.parts?.length||1):0;$('v441SlideCount').textContent=count?`${state.parts?.length>1?state.parts.length+' capas':'Capa incluída'} · ${count} slides`:'Selecione avaliações, anos e conteúdo';
 $('v441SlideGenerate').textContent=`Gerar apresentação${count?' — '+count+' slides':''}`;$('v441SlideGenerate').disabled=!count;
 const adr4Available=state.rows.some(r=>r.assessment==='ADR 4');
 $('v441SlideHint').textContent=!adr4Available?'Este recorte não possui registros da ADR 4.':!availability.evolution?'Para exibir a evolução, selecione ao menos duas ADRs e a opção Evolução dos resultados.':'Evolução: Adequado LP/MT → Abaixo do Básico LP/MT → acerto total em Ciências, Geografia e História; até quatro ADRs, conforme as avaliações marcadas.';
}
function addText(slide,text,x,y,w,h,size=18,extra={}){slide.addText(text,{x,y,w,h,fontFace:'Aptos',fontSize:size,color:'19374F',margin:0,breakLine:false,fit:'shrink',valign:'middle',...extra})}
function renderDivider(slide,d,s){
 slide.background={color:'173B59'};
 slide.addShape('rect',{x:10.9,y:0,w:2.433,h:7.5,line:{color:'1D7696',transparency:100},fill:{color:'1D7696'}});
 slide.addShape('rect',{x:.78,y:1.54,w:.12,h:4.2,line:{color:'78C3C3',transparency:100},fill:{color:'78C3C3'}});
 addText(slide,d.level==='adr'?'AVALIAÇÃO DIAGNÓSTICA':d.level==='year'?'ANO ESCOLAR':'COMPONENTE CURRICULAR',1.17,1.83,9.4,.33,14,{bold:true,color:'A9D9E2',charSpacing:1.2});
 addText(slide,d.title,1.15,2.42,9.46,1.52,d.level==='year'?52:36,{fontFace:'Aptos Display',bold:true,color:'FFFFFF',breakLine:false});
 addText(slide,d.subtitle,1.17,4.19,9.65,.75,18,{color:'D5E9EE'});
 addText(slide,s.school||s.title,1.17,6.64,9.49,.34,12,{color:'B9D5DF'});
}
function materialCover(ppt,ctx,s){
 const slide=ppt.addSlide(),navy='103651',blue='175979',jade='64D7BC',title=s.title;
 slide.background={color:navy};
 function box(kind,x,y,w,h,color){slide.addShape(kind,{x,y,w,h,line:{transparency:100,color},fill:{color}})}
 box('rect',0,0,13.333,7.5,navy);box('rect',10.12,0,3.21,7.5,blue);
 for(const [i,h] of [1.24,2.35,3.76,4.64].entries())box('rect',10.57+i*.64,6.24-h,.38,h,['2A82AB','3CA4BA','43BFA9',jade][i]);
 box('rect',.82,1.37,.88,.065,jade);
 addText(slide,'GRA    /    RESULTADOS EDUCACIONAIS',.84,.78,8.86,.35,15,{bold:true,color:'9ADAD9',charSpacing:1.6});
 addText(slide,title,.78,1.83,8.95,2.65,title.length>62?32:title.length>40?39:47,{bold:true,fontFace:'Aptos Display',color:'FFFFFF',valign:'middle'});
 addText(slide,s.school?[s.region+'ª CRE',s.agent].filter(Boolean).join('   ·   '):ctx.scopeKind,.84,4.75,8.82,.64,18,{color:'BDE5F0'});
 addText(slide,'SME-Rio     /     2026',.84,6.65,8,.29,13,{bold:true,color:'BDE5F0'});
}
function materialHeader(slide,ctx,title,subtitle,no){
 slide.background={color:'F4F8FB'};
 slide.addShape('rect',{x:0,y:0,w:13.333,h:.085,line:{transparency:100},fill:{color:'1C937E'}});
 addText(slide,ctx.scopeTitle,.78,.2,10.65,.29,ctx.scopeTitle.length>75?11:13,{color:'147866',bold:true});
 addText(slide,'GRA   /   '+String(no).padStart(2,'0'),11.53,.2,1.03,.29,11,{align:'right',bold:true,color:'597588'});
 addText(slide,title,.75,.51,11.86,.5,title.length>60?21:25,{fontFace:'Aptos Display',bold:true});
 addText(slide,subtitle,.78,1.04,11.8,.28,12,{color:'506A7F'});
}
function nonAdrPlot(slide,d){
 const pts=d.points,vs=pts.map(p=>p.value),max=d.unit==='%'?100:Math.max(10,...vs),base=4.8,step=10/Math.max(1,pts.length-1);
 for(let n=0;n<=4;n++){const y=base-3*n/4;slide.addShape('line',{x:1.64,y,w:10.05,h:0,line:{width:.8,color:'DDE7EE'}});addText(slide,fmt(max*n/4,d.unit==='%'?'%':''),.6,y-.14,.9,.28,12,{align:'right',color:'5B7284'})}
 pts.forEach((p,i)=>{
  const x=1.68+i*step,y=base-3*p.value/max;
  if(i){let prev=base-3*vs[i-1]/max;slide.addShape('line',{x:x-step,y:Math.min(prev,y),w:step,h:Math.abs(prev-y),flipV:prev>y,line:{color:'1D789F',width:3}})}
  slide.addShape('ellipse',{x:x-.09,y:y-.09,w:.18,h:.18,line:{color:'FFFFFF'},fill:{color:'187AA0'}});
  const w=Math.min(2.8,step-.1),left=Math.max(.4,Math.min(x-w/2,12.92-w));
  addText(slide,p.label,left,5.09,w,.41,13,{align:'center',bold:true});
  addText(slide,fmt(p.value,d.unit),left,5.59,w,.43,18,{align:'center',bold:true,color:'176AA0'});
 });
 const diff=vs.at(-1)-vs[0];addText(slide,'Variação no período   '+(diff>0?'+':'')+fmt(diff,d.unit==='%'?' p.p.':d.unit),.8,6.52,11.66,.46,18,{bold:true,align:'center'});
}
function renderAdrColumns(slide,d){
 const two=d.columns.length===2,w=two?5.65:11.75;
 if(two)slide.addShape('rect',{x:6.65,y:1.48,w:.025,h:5.48,line:{transparency:100},fill:{color:'B9CBD5'}});
 d.columns.forEach((col,i)=>{const x=two?.78+i*6.05:.78,color=col.component==='LP'?'198560':'176AA0';
  addText(slide,compLabel(col.component),x,1.48,w,.38,19,{bold:true,color});
  const step=d.mode==='ranking'?.46:d.mode==='skills'?1.00:.70;
  col.items.forEach((item,j)=>{const y=1.98+j*step;
   const value=d.mode==='results'?fmt(item.value,item.unit):fmt(item.value,'%');
   const label=d.mode==='results'?item.label:d.mode==='ranking'?`${j+1}. ${item.name}`:`${item.code} · ${item.description}`;
   const valueW=two?1.05:1.6;
   addText(slide,label,x+.06,y,w-valueW-.19,step-.12,d.mode==='ranking'?12:d.mode==='skills'?13:15,{bold:d.mode==='results'&&item.key==='adequado'});
   addText(slide,value,x+w-valueW,y,valueW-.05,step-.12,d.mode==='ranking'?13:17,{bold:true,align:'right',color});
   slide.addShape('rect',{x,y:y+step-.045,w,h:.012,line:{transparency:100},fill:{color:'DCE7ED'}});
  });
 });
}
function renderResults(slide,d){
 d.metrics.forEach((m,j)=>{const y=1.52+j*.78,percent=m.unit==='%'&&num(m.value)!==null;
  slide.addShape('roundRect',{x:.76,y,w:11.85,h:.66,rectRadius:.08,line:{color:'D9E6EC',width:.8},fill:{color:j%2?'F4F9FB':'FFFFFF'}});
  slide.addShape('rect',{x:.76,y,w:.065,h:.66,line:{color:'2181A4',transparency:100},fill:{color:'2181A4'}});
  addText(slide,m.label,1.04,y+.16,4.1,.29,16,{bold:j===0});
  if(percent){slide.addShape('rect',{x:5.26,y:y+.28,w:3.54,h:.13,line:{color:'E3ECF1',transparency:100},fill:{color:'E3ECF1'}});
   slide.addShape('rect',{x:5.26,y:y+.28,w:3.54*Math.min(100,Math.max(0,m.value))/100,h:.13,line:{color:'2181A4',transparency:100},fill:{color:'2181A4'}})}
  addText(slide,fmt(m.value,m.unit),9.54,y+.12,2.73,.38,21,{bold:true,align:'right',color:'176AA0'});
 });
}
function renderSkills(slide,d){
 d.items.forEach((k,j)=>{const y=1.5+j*1.03;
  slide.addShape('roundRect',{x:.76,y,w:11.85,h:.88,rectRadius:.08,line:{color:'DBE7ED',width:.8},fill:{color:'FFFFFF'}});
  slide.addShape('rect',{x:.76,y,w:.065,h:.88,line:{color:'C18720',transparency:100},fill:{color:'C18720'}});
  addText(slide,k.code,1.01,y+.12,1.55,.28,15,{bold:true,color:'173B59'});
  addText(slide,k.description,2.65,y+.055,7.45,.59,k.description.length>220?10.5:13,{breakLine:false});
  slide.addShape('rect',{x:2.65,y:y+.72,w:7.44,h:.08,line:{color:'E8EEF2',transparency:100},fill:{color:'E8EEF2'}});
  slide.addShape('rect',{x:2.65,y:y+.72,w:7.44*Math.max(0,Math.min(100,k.value))/100,h:.08,line:{color:'C18720',transparency:100},fill:{color:'C18720'}});
  addText(slide,fmt(k.value,'%'),10.45,y+.19,1.85,.34,21,{bold:true,align:'right',color:'A46D14'});
 });
}
function renderClassRanking(slide,d){
 slide.addShape('roundRect',{x:.78,y:1.47,w:11.78,h:5.49,rectRadius:.08,line:{color:'D9E6EC',width:.9},fill:{color:'FFFFFF'}});
 addText(slide,'TURMA',1.02,1.66,4,.24,11,{bold:true,color:'61788A'});
 addText(slide,'ADEQUADO',10.27,1.66,1.91,.24,11,{bold:true,align:'right',color:'61788A'});
 d.items.forEach((item,i)=>{const y=2.03+i*.47;
  addText(slide,`${d.start+i+1}. Turma ${item.name}`,1.02,y,3.04,.27,13,{bold:d.start+i<3});
  slide.addShape('rect',{x:4.18,y:y+.12,w:5.65,h:.13,line:{color:'E4EDF1',transparency:100},fill:{color:'E4EDF1'}});
  slide.addShape('rect',{x:4.18,y:y+.12,w:5.65*Math.max(0,Math.min(100,item.adequado))/100,h:.13,line:{color:'198560',transparency:100},fill:{color:'198560'}});
  addText(slide,fmt(item.adequado,'%'),10.27,y,1.91,.28,14,{bold:true,align:'right',color:'198560'});
 });
 addText(slide,'Base: estudantes com nível válido na ADR indicada. A leitura individual de cada turma vem a seguir.',1.03,6.69,11.1,.2,9.5,{color:'657A8C'});
}
function renderClassStory(slide,d){
 const labels=['Abaixo do Básico','Básico','Adequado'],colors=['9C4A09','765B00','166246'],fills=['FFF3E8','FFF9DE','EAF8F1'];
 d.counts.forEach((count,i)=>{const x=.75+i*4.06;
  slide.addShape('roundRect',{x,y:1.45,w:3.75,h:1.15,rectRadius:.09,line:{color:'D9E4EC',width:.9},fill:{color:fills[i]}});
  addText(slide,labels[i],x+.17,1.63,3.3,.24,12,{bold:true,color:colors[i]});
  addText(slide,String(count),x+.17,1.95,1.15,.38,25,{bold:true,color:colors[i]});
  addText(slide,d.valid?fmt(count/d.valid*100,'%'):'—',x+2.31,1.99,1.19,.26,14,{bold:true,align:'right',color:colors[i]});
 });
 addText(slide,`${d.valid} estudantes com nível válido${d.missing?` · ${d.missing} sem nível registrado`:''}`, .77,2.75,11.7,.27,10,{color:'61788A'});
 addText(slide,'3 habilidades mais desafiadoras da turma',.77,3.17,10.6,.34,17,{bold:true});
 if(!d.items.length)addText(slide,'Sem resultado válido de habilidades nesta turma e nesta ADR.',.77,3.7,11.5,.4,13,{color:'8A6C45'});
 d.items.forEach((k,i)=>{const y=3.67+i*.84;
  slide.addShape('roundRect',{x:.77,y,w:11.8,h:.73,rectRadius:.06,line:{color:'DBE7ED',width:.8},fill:{color:i%2?'FFFFFF':'F8FBFD'}});
  addText(slide,k.code,1.00,y+.12,1.57,.23,12,{bold:true});
  addText(slide,k.description||'Descrição não disponível',2.62,y+.10,7.05,.47,k.description.length>140?9:11,{color:'526A7F'});
  slide.addShape('rect',{x:2.63,y:y+.60,w:7.02,h:.05,line:{color:'E5EDF1',transparency:100},fill:{color:'E5EDF1'}});
  slide.addShape('rect',{x:2.63,y:y+.60,w:7.02*Math.max(0,Math.min(100,k.value))/100,h:.05,line:{color:'2181A4',transparency:100},fill:{color:'2181A4'}});
  addText(slide,fmt(k.value,'%'),10.38,y+.12,1.85,.27,15,{bold:true,align:'right',color:'176AA0'});
  if(k.reference!==null)addText(slide,`2ª CRE ${fmt(k.reference,'%')}`,10.08,y+.47,2.14,.17,9,{align:'right',color:'61788A'});
 });
 addText(slide,'Cada turma tem suas próprias habilidades críticas. Percentuais de acerto pertencem apenas à ADR indicada.',.78,6.74,11.78,.22,9,{color:'61788A'});
}
function renderRanking(slide,d){
 const color=d.color,max=Math.max(1,...d.items.map(x=>x.value));
 slide.addShape('roundRect',{x:.77,y:1.48,w:11.8,h:5.38,rectRadius:.08,line:{color:'D9E6EC',width:.8},fill:{color:'FFFFFF'}});
 d.items.forEach((item,i)=>{const y=1.76+i*.49;
  addText(slide,`${i+1}. ${item.name}`,1.02,y,8.45,.25,13.4,{bold:i<3});
  addText(slide,fmt(item.value,d.unit),10.54,y,1.62,.25,14.5,{align:'right',bold:true,color});
  slide.addShape('rect',{x:1.02,y:y+.32,w:11.10,h:.075,line:{color:'E7EEF2',transparency:100},fill:{color:'E7EEF2'}});
  slide.addShape('rect',{x:1.02,y:y+.32,w:Math.max(.04,11.10*item.value/max),h:.075,line:{color,transparency:100},fill:{color}});
 });
}
function renderSkillCatalog(slide,d){
 slide.addShape('roundRect',{x:.77,y:1.5,w:11.8,h:5.35,rectRadius:.08,line:{color:'D9E6EC',width:.8},fill:{color:'FFFFFF'}});
 slide.addShape('rect',{x:.77,y:1.5,w:11.8,h:.42,line:{color:'173B59',transparency:100},fill:{color:'173B59'}});
 addText(slide,'HABILIDADE',1.02,1.64,9.45,.18,10,{bold:true,color:'FFFFFF'});
 addText(slide,'ACERTO',10.82,1.64,1.39,.18,10,{bold:true,color:'FFFFFF',align:'right'});
 d.items.forEach((item,i)=>{const y=2.00+i*.8;
  if(i%2)slide.addShape('rect',{x:.78,y,w:11.78,h:.78,line:{color:'F4F8FA',transparency:100},fill:{color:'F4F8FA'}});
  addText(slide,item.code,1.02,y+.19,1.40,.38,12,{bold:true});
  addText(slide,item.description,2.48,y+.05,8.18,.64,12,{breakLine:false});
  addText(slide,fmt(item.value,'%'),10.88,y+.19,1.32,.38,14,{align:'right',bold:true,color:'176AA0'});
 });
}
// Linhas desenhadas como vetores nativos do PPT: valores sempre em uma tabela fixa,
// sem rótulos sobre os pontos, evitando colisões mesmo quando duas séries coincidem.
function renderAdrTrend(slide,d){
 const colors={LP:'176AA0',MT:'198560',CN:'176AA0',GEO:'C18720',HIS:'8055A0'};
 const chart={x:.82,y:1.52,w:11.72,h:3.89};
 slide.addShape('roundRect',{x:chart.x,y:chart.y,w:chart.w,h:chart.h,rectRadius:.08,line:{color:'DFE9F0',width:1},fill:{color:'FFFFFF'}});
 const plot={x:1.65,y:1.87,w:10.30,h:2.70};
 for(let t=0;t<=4;t++){const y=plot.y+plot.h*t/4;
  slide.addShape('line',{x:plot.x,y,w:plot.w,h:0,line:{color:t===4?'AFC2CF':'E5ECF1',width:t===4?1.1:.75}});
  addText(slide,`${100-t*25}%`,.98,y-.12,.48,.24,10,{color:'61788A',align:'right'});
 }
 const n=d.adrs.length,xAt=i=>plot.x+(n===1?plot.w/2:plot.w*i/(n-1)),yAt=v=>plot.y+(100-Math.max(0,Math.min(100,v)))*plot.h/100;
 d.adrs.forEach((adr,i)=>addText(slide,adr,xAt(i)-.53,4.88,1.06,.27,12,{align:'center',bold:true,color:'526D80'}));
 d.series.forEach((s,index)=>{const color=colors[s.component]||'176AA0',marker=s.component==='MT'||s.component==='GEO'?'diamond':'ellipse';
  for(let i=0;i<n-1;i++){const a=s.values[i],b=s.values[i+1];if(a===null||b===null)continue;
   const x1=xAt(i),x2=xAt(i+1),y1=yAt(a),y2=yAt(b);slide.addShape('line',{x:x1,y:Math.min(y1,y2),w:x2-x1,h:Math.abs(y2-y1),flipV:y1>y2,line:{color,width:3,dashType:s.component==='MT'||s.component==='GEO'?'dash':'solid'}});
  }
  for(let i=0;i<n;i++){const v=s.values[i];if(v===null)continue;const x=xAt(i),y=yAt(v),r=.092;
   slide.addShape(marker,{x:x-r,y:y-r,w:r*2,h:r*2,line:{color:'FFFFFF',width:1.2},fill:{color}});
  }
 });
 // Cabeçalho e matriz tabular: linhas separadas evitam sobreposição de percentuais.
 const table={x:1.05,y:5.48,w:11.25,row:.36};
 const columnWidth=(table.w-3.15)/n;
 slide.addShape('roundRect',{x:table.x,y:table.y,w:table.w,h:.43+d.series.length*table.row+.10,rectRadius:.05,line:{color:'E1E9EF',width:.9},fill:{color:'F8FBFD'}});
 addText(slide,'COMPONENTE',table.x+.20,table.y+.11,2.78,.20,9,{bold:true,color:'61788A'});
 d.adrs.forEach((a,i)=>addText(slide,a,table.x+3.15+i*columnWidth,table.y+.11,columnWidth,.20,9.5,{bold:true,align:'center',color:'61788A'}));
 d.series.forEach((series,j)=>{const yy=table.y+.49+j*table.row,color=colors[series.component]||'176AA0';
  slide.addShape('ellipse',{x:table.x+.2,y:yy+.06,w:.11,h:.11,line:{color,transparency:100},fill:{color}});
  addText(slide,series.name,table.x+.41,yy,2.72,.26,12,{bold:true});
  series.values.forEach((v,i)=>addText(slide,v===null?'—':fmt(v,'%'),table.x+3.15+i*columnWidth,yy,columnWidth,.27,13,{align:'center',bold:true,color}));
 });
}
function renderDeck(descriptors,s,selection){
 const ppt=H.recorder();ppt.layout='LAYOUT_WIDE';ppt.title=`${s.title} — Avaliações`;ppt.author='CGRA · SME-Rio';ppt.company='Secretaria Municipal de Educação';ppt.lang='pt-BR';ppt.theme={headFontFace:'Aptos Display',bodyFontFace:'Aptos',lang:'pt-BR'};
 const ctx={scopeTitle:s.title,scopeKind:s.school?'Escola':s.query?'Recorte de escolas':s.agent||s.mine?'Agente':s.region?'Coordenadoria Regional':'Rede municipal',sectionLabel:'Resultados das avaliações',filters:[selection.assessments.map(assessmentLabel).join(', '),selection.years.join(', '),selection.components.map(compLabel).join(', ')]};materialCover(ppt,ctx,s);
 descriptors.forEach((d,i)=>{const slide=ppt.addSlide();if(d.kind==='divider'){renderDivider(slide,d,s);return}
  materialHeader(slide,ctx,d.title,d.kind==='evolution'?`${d.subtitle} · ${d.label}`:d.kind==='adr-trend'?`${d.subtitle} · ${d.adrs.join(' → ')}`:d.subtitle,i+2);
  if(d.kind==='adr-columns'){renderAdrColumns(slide,d)}
  else if(d.kind==='results'){renderResults(slide,d)}
  else if(d.kind==='adr-trend'){renderAdrTrend(slide,d)}
  else if(d.kind==='skills'){renderSkills(slide,d)}
  else if(d.kind==='skillcatalog'){renderSkillCatalog(slide,d)}
  else if(d.kind==='ranking'){renderRanking(slide,d)}
  else if(d.kind==='class-ranking'){renderClassRanking(slide,d)}
  else if(d.kind==='class-story'){renderClassStory(slide,d)}
  else nonAdrPlot(slide,d);
 });return ppt;
}
async function generate(){
  if(!state?.plan.length||state.busy)return;
 if(state.jobs?!state.valid():scopeKey(scope())!==state.scopeKey){shell('<div class="v441-status">O universo mudou. Feche esta janela e abra Slides novamente para carregar o novo recorte.</div>');return}
 const run=session,selection=state.selection,descriptors=state.plan.slice();state.busy=true;shell('<div class="v441-status" id="v441SlideProgress" role="status">Preparando a apresentação…</div>');
 try{
  const verify=()=>{if(run!==session||state.jobs&&!state.valid())throw Error('A abrangência mudou. Selecione novamente o material.')};
  const ppt=state.jobs?await buildCompilation(state.parts,selection,(i,n)=>{$('v441SlideProgress').textContent='Montando a apresentação · '+i+' de '+n},verify):renderDeck(descriptors,state.scope,selection);
  verify();ppt.title=state.scope.title+' — Avaliações';if(ppt.slides.length!==descriptors.length+(state.parts?.length||1))throw Error('A contagem dos slides não corresponde à seleção.');
  await H.preload();const compiled=await H.compile(ppt,e=>{if(run===session&&$('v441SlideProgress'))$('v441SlideProgress').textContent=e.message||'Gerando o PowerPoint…'});
  if(compiled.slideCount!==ppt.slides.length)throw Error('O compilador retornou uma quantidade diferente de slides.');
  const filename=`Ferramenta_GRA_${state.scope.title.replace(/[^\p{L}\p{N}_-]/gu,'_').slice(0,95)}_${W.GRA_RELEASE_VERSION}.pptx`;
  W.__GRA_PPT_V441_LAST_AUDIT={scope:state.scope.title,selection,slides:ppt.slides.length,kinds:descriptors.map(d=>d.kind),adrTrends:descriptors.filter(d=>d.kind==='adr-trend').map(d=>({title:d.title,adrs:d.adrs,series:d.series.map(s=>({component:s.component,values:s.values}))}))};
  if(run===session){
   verify();await H.save(compiled.blob,filename,null);
   // H.save abre a janela com um link real para o arquivo. Esta janela tem z-index
   // maior e precisa sair de cena para que o link de download receba o clique.
   dialog().hidden=true;
  }
 }catch(e){shell(`<div class="v441-status v441-error" role="alert">${esc(e.message||'Não foi possível gerar a apresentação.')}<p><button class="v441-text-button" id="v441Retry">Voltar à seleção</button></p></div>`);$('v441Retry').onclick=()=>renderForm(selection)}finally{state.busy=false}
}
async function open(){
 if(state?.busy)return;lastFocus=D.activeElement;const run=++session,s=scope();state={scope:s,scopeKey:scopeKey(s),busy:false};shell('<div class="v441-status" id="v441SlideLoading" role="status">Carregando avaliações do universo selecionado…</div>');dialog().querySelector('button')?.focus();
 try{const regions=s.region?[s.region]:[1,2,3,4,5,6,7,8,9,10,11],packages=[];
  for(const n of regions){const p=await W.GRA_PPT_DATA_LOAD_V388(n);if(run!==session)return;packages.push(p);$('v441SlideLoading').textContent=`Carregando avaliações… ${packages.length}/${regions.length}`;await new Promise(r=>setTimeout(r,0))}
  if(scopeKey(scope())!==state.scopeKey)throw Error('O universo mudou durante o carregamento. Abra Slides novamente.');
  const data=await mergeSourcesAsync(packages,H.live(),s,p=>{if(run===session&&$('v441SlideLoading'))$('v441SlideLoading').textContent=`Organizando avaliações do recorte… ${Math.round(p.total?p.processed/p.total*100:100)}%`},()=>run===session);if(!data||run!==session)return;if(scopeKey(scope())!==state.scopeKey)throw Error('O universo mudou durante o carregamento. Abra Slides novamente.');state.rows=normalized(data);if(!state.rows.length){shell('<div class="v441-status">Não há avaliações disponíveis para este universo.</div>');return}
  // Uma busca parcial que retorna uma única escola é um recorte escolar real.
  const names=new Map(state.rows.map(r=>{const name=r.escolaFonte||r.escola;return [H.schoolKey(name),name]}));
  if(!s.school&&s.region===2&&names.size===1){const school=[...names.values()][0];state.scope={...s,school,title:school}}
  if(run===session)renderForm();
 }catch(e){if(run===session)shell(`<div class="v441-status v441-error" role="alert">${esc(e.message||'Não foi possível carregar as avaliações.')}</div>`)}
}
function identity(label){
 const v=norm(label).replace(/^\d{5,}\s*[-–]?\s*/,'').replace(/^get\s+/,'').replace(/^escola municipal\s+|^e\.?\s*m\.?\s+/,'em ').replace(/^centro integrado de educacao publica /,'ciep ');
 return (typeof schoolCleanName==='function'?schoolCleanName(v):v).replace(/\s+/g,' ').trim();
}
function accessScope(){
 const a=W.__GRA_ACCESS__,master=$('regionalScopeSelect');
 if(!a||!master)throw Error('Selecione o perfil e a abrangência antes de continuar.');
 const agent=a.role==='agent',region=agent?Number(a.cre):Number(master.value||0);
 if(!Number.isInteger(region)||region<(agent?1:0)||region>11)throw Error('Selecione uma CRE válida.');
 const mine=agent&&W.__GRA_MASTER_SCOPE__==='mine',partners=!!W.__GRA_PARTNERS_EDUCATION_ACTIVE__;
 return {region,mine,partners,agent,person:a.name||'',role:a.role,master:master.value,token:JSON.stringify([a.role,a.cre,a.name,master.value,mine,partners])};
}
function makeUnits(packages,access,records){
 const units=new Map(),exact=new Map(),alias=new Map(),lookup=new Map();
 const key=(n,v)=>n+'|'+identity(v);
 const alt=(n,v)=>n+'|'+(/^ciep\b/.test(identity(v))?'ciep':'em')+'|'+H.schoolKey(v);
 const aliases=new Set([access.person,...(W.__GRA_AGENT_ALIASES__||[])].map(norm).filter(Boolean));
 function insert(m,k,r){if(m.has(k)&&m.get(k)!==r)m.set(k,null);else m.set(k,r)}
 for(const r of records)if(r.unidade&&(!access.region||Number(r.cre)===access.region)){
  insert(exact,key(r.cre,r.unidade),r);insert(alias,alt(r.cre,r.unidade),r);
 }
 for(const pack of packages){
  if(access.region&&pack.cre!=access.region)continue;
  for(const type of ['adr','som'])for(const r of pack[type]){
   if(!r.escola||r._afCreAggregate||cre(r)!==Number(pack.cre)||W.graMasterAllowsRow&&!W.graMasterAllowsRow(r))continue;
   const n=cre(r),source=r.escolaFonte||r.escola,lk=n+'|'+source+'|'+r.escola;
   if(!lookup.has(lk))lookup.set(lk,exact.get(key(n,source))||exact.get(key(n,r.escola))||alias.get(alt(n,source))||null);
   const rec=lookup.get(lk),name=rec?.unidade||source,id=key(n,name),who=rec?.agente||r.agente||'';
   if(access.partners&&(!W.__GRA_V391_PARTNERS__?.isPartner?.(rec||r)||order(r.ano||r.anoEscolar)===8||norm(r.anoEscolar)==='anos finais'))continue;
   const mine=!!(access.agent&&(aliases.has(norm(who))||(!rec&&aliases.has(norm(r.agente)))||access.mine&&!who));
   if(access.mine&&!mine)continue;
   if(!units.has(id))units.set(id,{id,region:n,name,who,record:rec||{unidade:name,cre:n,agente:who,creLabel:n+'ª CRE'},mine,adr:[],som:[]});
   const unit=units.get(id);unit[type].push(r);
  }
 }
 // Reunir grafias distintas apenas quando o cadastro da mesma CRE identifica o vínculo.
 const byName=new Map(),byCode=new Map();
 const code=(n,v)=>{let digits=String(v||'').replace(/\D/g,'');if(digits.length<6)return '';return n+'|'+digits.slice(-5)};
 for(const c of W.__GRA_V416_DOSSIER__?.contextRows?.()||[]){
  const n=Number(c.cre);if(access.region&&n!==access.region)continue;
  if(c.escola)insert(byName,key(n,c.escola),c);
  if(c.sme)insert(byCode,code(n,c.sme),c);
 }
 const linked=new Map();
 for(const u of units.values()){
  const n=u.region;
  const official=byCode.get(code(n,u.record.codigoSME||u.som.find(r=>r.codigoSME)?.codigoSME));
  const ctx=official||byName.get(u.id)||byName.get(key(n,u.adr[0]?.escola))||(u.id==='4|ciep mestre cartola angenor de oliveira'?byName.get('4|ciep mestre cartola agenor de oliveira'):null);
  if(!ctx)continue;
  u.context=ctx;const id=code(n,ctx.sme);if(!id)continue;
  const other=linked.get(id);if(!other){linked.set(id,u);continue}
  if(other.adr.length&&u.adr.length)continue;
  const dest=other.adr.length?other:u,src=dest===u?other:u;
  if(src.som.some(r=>dest.som.some(a=>a.modalidade===r.modalidade&&a.edicao===r.edicao&&a.anoEscolar===r.anoEscolar&&a.componente===r.componente)))continue;
  dest.som.push(...src.som);
  if(src.record.codigoSME&&!dest.record.codigoSME){
   dest.record=src.record;dest.name=src.name;dest.who=src.who;dest.mine=src.mine;
  }
  units.delete(src.id);linked.set(id,dest);
 }
 return [...units.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.region-b.region);
}
function batches(units,access,mode,id){
 const selected=units.filter(u=>!access.region||u.region===access.region);
 const suffix=access.partners?' · Parceiros da Educação':'';
 function one(list,school,group){
  const name=school?.name||((access.region?access.region+'ª CRE':'SME-Rio')+suffix);
  const s={title:name,school:school?.name||'',region:school?.region||access.region,query:school?.name||'',agent:group||'',partners:access.partners,mine:access.mine,active:'adrs',priority:false,materials:true};
  return {s,unit:school,count:list.length,rows:normalized({adr:list.flatMap(u=>u.adr),som:list.flatMap(u=>u.som)})};
 }
 if(mode==='all'&&!access.agent&&selected.length)return [one(selected)];
 if(mode==='school')return selected.filter(u=>u.id===id).map(u=>one([u],u));
 if(mode==='group')return selected.filter(u=>access.agent?u.mine:!!id&&u.region+'|'+norm(u.who)===id).map(u=>one([u],u,u.who));
 return [];
}
function byUnitPlans(jobs,sel){
 return jobs.map(job=>{
  const raw=plan(job.rows,sel,job.s,job.individual);
  const ds=[];let year=null,component=null;
  for(const slide of raw){
   if(slide.kind==='divider'&&slide.level==='adr'){ds.push(slide);continue}
   if(slide.kind==='divider'){if(slide.level==='year'){year=slide;component=null}else component=slide;continue}
   if(year){ds.push(year);year=null}
   if(component){ds.push(component);component=null}
   ds.push(slide);
  }
  return {s:job.s,ds};
 });
}
async function buildCompilation(plans,sel,status,verify){
 let deck=null;
 for(const [i,p] of plans.entries()){
  verify();status(i+1,plans.length);
  const part=renderDeck(p.ds,p.s,sel);
  if(!p.ds.length)addText(part.slides[0],'Sem resultados para os filtros escolhidos.',.85,5.9,10,.48,17,{color:'FFFFFF'});
  if(!deck)deck=part;else deck.slides.push(...part.slides);
  await yieldUI();
 }
 if(!deck)throw Error('Nenhuma unidade selecionada.');
 return deck;
}
function matCss(){
return `
body.exp-ui .topbar .actions.actions{grid-template-columns:minmax(190px,1fr) 178px 218px!important;grid-template-rows:44px!important}
body .topbar .actions :is(#pdfExportBtn,#slideExportBtn,#reportExperimentalBtn),body.exp-ui .topbar .actions :is(#pdfExportBtn,#slideExportBtn,#reportExperimentalBtn),body.exp-ui #v222MobileActionsButton,body #v222MobileActionsButton{display:none!important}
body .nav button[data-section="materiais"]{white-space:normal!important;text-align:left;line-height:1.27!important;min-height:48px;height:auto!important;padding-block:11px!important}
#materiais{color:#163650;font:15px/1.5 Inter,"Segoe UI",Arial,sans-serif;--border:#d8e4eb;--teal:#117760}
#materiais *{box-sizing:border-box}
#materiais .mgbox{background:white;border:1px solid var(--border);border-radius:18px;padding:clamp(17px,2.2vw,32px);box-shadow:0 6px 22px #11365208}
#materiais h3{font-size:clamp(22px,2vw,30px);letter-spacing:-.6px;margin:0 0 16px;line-height:1.2}
#materiais .mgfields{display:grid;grid-template-columns:minmax(190px,1fr) minmax(240px,2fr);gap:16px;align-items:end}
#materiais label{display:block;font-size:12px;letter-spacing:.55px;font-weight:800;text-transform:uppercase;color:#496478}
#materiais select,#materiais input{background:#fbfdfe;border:1px solid #bfd1dd;padding:0 12px;border-radius:10px;min-height:46px;width:100%;font:500 15px "Segoe UI",Arial;color:#143954;margin-top:6px}
#materiais :focus-visible{outline:3px solid #56abc7;outline-offset:2px}
#materiais .mginfo{margin-top:17px;padding:13px 16px;background:#edf7f5;border-radius:10px;overflow-wrap:anywhere;color:#146752;font-weight:650}
#materiais .mgtiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin:20px 0}
#materiais .mgtiles button{display:flex;flex-direction:column;align-items:start;text-align:left;gap:12px;font:inherit;color:#153753;cursor:pointer;transition:box-shadow .15s,border-color .15s}
#materiais button:disabled{cursor:default;opacity:.62}
#materiais .mgtiles button:enabled:hover{border-color:var(--tone);box-shadow:0 8px 24px #12334e14}
#materiais .mgtiles svg{width:48px;height:48px;stroke:var(--tone);background:var(--bg);border-radius:13px;padding:10px}
#materiais .mgtiles strong{font-size:23px;line-height:1.16;letter-spacing:-.5px}
#materiais .mgtiles span{color:#506879;font-size:15px;flex:1;line-height:1.5}
#materiais .mgtiles b{color:var(--tone);font-size:14px;font-weight:750;padding-top:12px}
#materiais [hidden]{display:none!important}
#materiais details{font-size:14px;margin-top:13px}#materiais summary{cursor:pointer;font-weight:700}
#materiais details ul{max-height:200px;overflow:auto;padding-left:20px}#materiais details li{padding:4px 0}
#materiais .mgaux{background:transparent;border:0;color:#175c86;text-decoration:underline;cursor:pointer;font:inherit;padding:6px}
@media(max-width:1000px){body.exp-ui .topbar .actions:is(.actions,.actions){grid-template-columns:repeat(2,minmax(0,1fr))!important;grid-template-rows:auto auto!important}
body.exp-ui .topbar .actions #v392SchoolContextBtn{grid-row:2!important;grid-column:1!important}body.exp-ui .topbar .actions #partnersEducationBtn{grid-row:2!important;grid-column:2!important}
#materiais .mgtiles{gap:12px}#materiais .mgtiles .mgbox{padding:18px}}
@media(min-width:1001px) and (max-width:1300px){body.exp-ui .topbar .actions .global-search-wrap:first-of-type,body.exp-ui .topbar .actions .global-search-wrap.global-search-wrap{grid-column:1!important}
body.exp-ui .topbar .actions #v392SchoolContextBtn{grid-row:1!important;grid-column:2!important}body.exp-ui .topbar .actions #partnersEducationBtn{grid-row:1!important;grid-column:3!important}}
@media(max-width:800px){#materiais .mgtiles,#materiais .mgfields{grid-template-columns:minmax(0,1fr)}
#materiais .mgtiles button{display:grid;grid-template-columns:52px 1fr;gap:5px 12px}
#materiais .mgtiles svg{grid-row:1/4}#materiais .mgtiles b{padding-top:5px}#materiais .mgtiles strong{font-size:20px}
body .v222-mobile-header.v222-mobile-header{grid-template-columns:44px minmax(0,1fr) auto 44px!important}}
`
}
function mountMaterials(){
 const anchor=D.querySelector('.nav [data-section="geracao-itens"]'),items=$('geracao-itens');
 if(!anchor||!items||$('materiais'))return;
 const style=D.createElement('style');style.textContent=matCss();D.head.appendChild(style);
 const nav=D.createElement('button');nav.type='button';nav.dataset.section='materiais';nav.innerHTML='<span class="ico" aria-hidden="true">▥</span><span>Materiais de apresentações</span>';anchor.after(nav);
 const root=D.createElement('section');root.id='materiais';root.className='section';root.dataset.graNoSchoolNav='1';items.after(root);
 const cards=[
 ['slides','Slides','Escolha as avaliações, os anos e os gráficos para a reunião.','Configurar PowerPoint','#166694','#e7f3fa','M3 4H25V20H3ZM14 20V25M9 25H19M7 15L12 10L16 13L21 8'],
 ['dossier','Dossiê','Consulte a evolução das ADRs, as habilidades e os resultados das avaliações somativas.','Visualizar e salvar em PDF','#10755e','#e7f6ef','M3 7V24H25V7H13L10 4H3ZM3 11H25M8 16H19M8 20H15'],
 ['report','Relatório','Compare indicadores, participação e variações no período em uma síntese gerencial.','Visualizar e salvar em PDF','#654584','#f1ecf8','M5 3H18L23 8V25H5ZM18 3V9H23M10 20V16M14 20V12M18 20V14']];
 root.innerHTML=`<div class="mgbox"><h3>Materiais de apresentações</h3><div class="mgfields"><label>Abrangência<select id="mgMode"></select></label><label id="mgTarget">Unidade<input id="mgSearch" type="search" autocomplete="off" placeholder="Digite para filtrar a lista" aria-label="Pesquisar unidade ou agente"><select id="mgWho" aria-label="Seleção para os materiais"></select></label></div><div id="mgInfo" class="mginfo" aria-live="polite"></div><details hidden id="mgList"><summary>Unidades do compilado</summary><ul></ul></details><button class="mgaux" id="mgRetry" hidden>Tentar novamente</button></div>
 <div class="mgtiles">${cards.map(([id,title,desc,action,tint,bg,path])=>`<button class="mgbox" disabled data-make="${id}" type="button" style="--tone:${tint};--bg:${bg}"><svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg><strong>${title}</strong><span>${desc}</span><b>${action} →</b></button>`).join('')}</div>
 <button class="mgaux" id="mgLegacy" hidden>Relatório gerencial por prioridades e metas</button>`;
 let ticket=0,access=null,units=[],busy=false,ready=false;
 const mode=$('mgMode'),target=$('mgTarget'),who=$('mgWho'),info=$('mgInfo'),list=$('mgList'),retry=$('mgRetry'),legacy=$('mgLegacy'),buttons=[...root.querySelectorAll('[data-make]')];
 const active=()=>root.classList.contains('active');
 const msg=s=>info.textContent=s;
 const same=()=>{try{return active()&&access?.token===accessScope().token}catch{return false}};
 function lock(v){for(const b of buttons)b.disabled=v;search.disabled=mode.disabled=who.disabled=busy||!ready;legacy.disabled=busy}
 function selected(){return batches(units,access,mode.value,who.value)}
 function display(){
  const jobs=selected(),group=mode.value==='group';
  list.hidden=!group||!jobs.length;legacy.hidden=mode.value!=='all'||access.partners||!jobs.length;
  list.querySelector('ul').innerHTML=group?jobs.map(j=>`<li>${esc(j.s.title)}</li>`).join(''):'';
  lock(!jobs.length||busy);
  msg(!jobs.length?'Nenhuma unidade disponível neste recorte.':group?`${jobs.length} unidades · Um único arquivo com abertura para cada escola.`:mode.value==='school'?jobs[0].s.region+'ª CRE · '+(jobs[0].unit.who||jobs[0].s.title):`${jobs[0].s.title} · Resultado consolidado de todas as unidades do recorte.`);
 }
 const search=$('mgSearch');function targets(reset=true){if(reset===true)search.value='';
  const school=mode.value==='school',groups=new Map();
  for(const u of units)if(u.who)groups.set(u.region+'|'+norm(u.who),u.who+' · '+u.region+'ª CRE');
  const values=school?units.map(u=>[u.id,u.name+' · '+u.region+'ª CRE']):[...groups].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'));
  target.hidden=mode.value==='all'||(!school&&access.agent);
  target.firstChild.nodeValue=school?'Unidade':'Agente';
  const matched=target.hidden?values:values.filter(([,label])=>norm(label).includes(norm(search.value)));who.replaceChildren(...matched.map(([v,label])=>new Option(label,v)));
  display();
 }
 async function loadPanel(force=false){
  if(!active())return;
  if(!force&&ready&&same())return;
  const run=++ticket;units=[];ready=false;busy=false;lock(true);retry.hidden=list.hidden=legacy.hidden=true;mode.replaceChildren();who.replaceChildren();
  try{
   access=accessScope();const regions=access.region?[access.region]:Array.from({length:11},(_,i)=>i+1),packs=[];
   for(const n of regions){
    msg('Carregando avaliações · '+(packs.length+1)+' de '+regions.length);
    const pack=await W.GRA_PPT_DATA_LOAD_V388(n);if(run!==ticket)return;
    if(!same()){if(active())return loadPanel(true);return}
    if(+pack.cre!==n)throw Error('O arquivo de resultados não corresponde à CRE selecionada.');
    packs.push(pack);await yieldUI();
   }
   if(run!==ticket||!same())return;
   units=makeUnits(packs,access,typeof DATA!=='undefined'?DATA.records:[]);
   mode.add(new Option('Uma unidade','school'));
   mode.add(new Option(access.agent?'Minhas escolas':'Grupo de um agente','group'));
   if(!access.agent)mode.add(new Option(access.region?'Toda a '+access.region+'ª CRE':'Toda a SME','all'));
   mode.value=access.agent?'group':'all';ready=true;targets();
  }catch(e){if(ticket===run){msg(e.message||'Não foi possível carregar os dados.');retry.hidden=false;lock(true)}}
 }
 async function generateMaterial(kind){
  if(busy||!ready)return;
  if(!same())return loadPanel(true);
  const jobs=selected();if(!jobs.length)return;
  const run=ticket,group=mode.value==='group',title=group?(access.agent?access.person:jobs[0].unit.who):jobs[0].s.title;
  const valid=()=>run===ticket&&same(),verify=()=>{if(!valid())throw Error('A abrangência mudou. Escolha o material novamente.')};
  busy=true;lock(true);let win=null;
  try{
   if(kind==='slides'){
    msg('Preparando a seleção de conteúdos…');
    verify();session++;lastFocus=D.activeElement;
    const rows=jobs.flatMap(j=>j.rows),s=group?{...jobs[0].s,title,school:'',query:''}:jobs[0].s;
    state={scope:s,rows,jobs,valid,busy:false};const o=options(rows);
    renderForm({...o,assessments:o.assessments.filter(a=>rows.some(r=>r.assessment===a)&&(!rows.some(r=>r.type==='adr')||/^ADR /.test(a))),contents:group?['evolution','results']:['results','evolution','skills','ranking']});
   }else{
    win=W.open('','_blank');if(!win)throw Error('Permita abrir uma nova janela para visualizar e imprimir o material.');
    win.document.title='GRA · Preparando documento';win.document.body.textContent='Preparando as páginas…';
    const pages=[];
    for(const [i,job] of jobs.entries()){
     verify();if(win.closed)throw Error('A prévia foi fechada.');
     const label=`Preparando documento · ${i+1} de ${jobs.length}`;msg(label);win.document.body.textContent=label;
     pages.push(...documentPages(job,kind));await yieldUI();
    }
    verify();writePrint(win,pages,kind,title);
   }
   if(valid())display();
  }catch(e){if(win&&!win.closed)win.close();if(run===ticket)msg(e.message||'Não foi possível gerar o material.')}
  finally{if(run===ticket){busy=false;lock(!ready||!units.length||!selected().length)}}
 }
 nav.addEventListener('click',()=>setTimeout(()=>{if(!active()&&!nav.onclick){D.querySelectorAll('.section.active,.nav button.active').forEach(el=>el.classList.remove('active'));nav.classList.add('active');root.classList.add('active');W.__graSyncNavigationTitle?.()}loadPanel()},0));
 $('regionalScopeSelect')?.addEventListener('change',()=>{ready=false;if(active())setTimeout(()=>loadPanel(true),30)});
 D.addEventListener('click',e=>{if(e.target.closest?.('#partnersEducationBtn,.gra-hard-master-chip')&&active())setTimeout(()=>loadPanel(true),100)});
 mode.onchange=()=>targets(true);search.oninput=()=>targets(false);who.onchange=display;retry.onclick=()=>loadPanel(true);
 legacy.onclick=()=>{if(same()&&mode.value==='all')W.GRAExperimentalReport?.generate(access.region?'cre':'sme')};
 for(const b of buttons)b.onclick=()=>generateMaterial(b.dataset.make);
}
function printStyles(){return `
body{font-family:Inter,"Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums}
.page{margin:5mm auto;background:#f6f9fb;color:#153651}
.page:last-of-type{break-after:auto}
.page.cover{background:linear-gradient(108deg,#103651 0%,#103651 69%,#165b7b 69%);color:white;display:flex;flex-direction:column;justify-content:center;padding:18mm}
.cover .mcover{max-width:174mm}
.cover .mcover h1{font-size:32pt;letter-spacing:-.8pt;line-height:1.12;overflow-wrap:anywhere;margin:10mm 0 6mm}
.cover .mcover h2{font-size:16pt;line-height:1.25;margin:5mm 0;color:#bde5f0}
.mcover .eyebrow{font-size:12pt;font-weight:750;color:#8ee0ca;letter-spacing:1pt;text-transform:uppercase}
.mcover .mbar{display:flex;gap:4mm;align-items:flex-end;position:absolute;bottom:44mm;right:18mm;height:120mm}
.mbar i{width:10mm;background:#64d7bc}
.mcover .scope{margin-top:16mm;border-top:.4mm solid #4e829c;padding-top:5mm;font-size:12pt;color:#dbedf6}
.page .unit{max-width:86mm;font-size:9.5pt;line-height:1.23;overflow-wrap:anywhere}
.page .top h1{font-size:21pt}.page .kicker{color:#117563;font-size:9pt}
.page .footer{font-size:8pt;color:#496578}
.m-table{border-collapse:collapse;width:100%;font-size:11pt;line-height:1.25;background:white;table-layout:fixed}
.m-table th,.m-table td{padding:3.1mm 3.2mm;text-align:right;border-bottom:.25mm solid #dce6ed}
.m-table tr:nth-child(even){background:#eef4f8}
.m-table th{background:#143954;color:white;font-weight:650;font-size:10pt;white-space:nowrap}
.m-table td:first-child,.m-table th:first-child{text-align:left;width:30%}
.m-table td:first-child{font-weight:650}.m-table td{overflow-wrap:anywhere}.m-table th{padding-inline:1mm;font-size:9pt}.m-table td:last-child{font-weight:750;color:#145f81}
.m-table .good{color:#107459!important}.m-table .bad{color:#af393e!important}
.m-note{display:flex;gap:4mm;align-items:center;margin:0 0 5mm;font-size:10pt;color:#516b7e}
.m-note b{font-size:12pt;color:#153651}
.m-charts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5mm}
.m-chart{padding:4mm 5mm;border-radius:3mm;background:white;border:.25mm solid #d9e6ed;height:76mm}
.m-chart h3{font-size:12.5pt;margin:0;color:#143954}.m-chart svg{width:100%;height:36mm;display:block;margin:1.6mm 0}
.m-caption{display:grid;grid-template-columns:1.8fr repeat(4,1fr);font-size:9pt;gap:1mm;text-align:right;line-height:1.5}
.m-caption b:first-child{text-align:left}.m-caption span{font-weight:650}
.m-details{display:grid;gap:5mm;grid-template-columns:1fr 1fr}
.m-kpi{background:white;border:.25mm solid #d8e4eb;border-radius:3mm;padding:5mm;min-height:58mm}
.m-kpi h3{font-size:12pt;margin:0 0 4mm}.m-kpi .rate{font-size:24pt;font-weight:800;color:#126e78}
.m-kpi p{font-size:10pt;margin:3mm 0;line-height:1.4}
.m-skill{display:grid;grid-template-columns:42mm 1fr 24mm;align-items:center;gap:6mm;padding:4mm;border-bottom:.3mm solid #dce6ee;background:#fff;line-height:1.32;font-size:11pt}
.m-skill small{display:block;color:#4c6780;margin-top:1mm}.m-skill strong{text-align:right;font-size:16pt;color:#176594}
.m-skill:nth-child(even){background:#edf4f8}
.m-section{font-size:14pt;margin:0 0 4mm}.m-key{font-size:9pt;color:#3c596f}
.page .idebmini{height:10mm;display:flex;align-items:center;justify-content:space-between;padding:0 2mm;background:#e9f2f6}
.page .idebmini span,.page .idebmini b{position:static;font-size:9pt}.page .idebmini .targetlab{position:absolute;top:11mm;font:600 8pt "Segoe UI",sans-serif;left:0;white-space:nowrap;transform:none}
.page .saeb-ruler-level{min-width:0;overflow-wrap:anywhere}.page .saeb-ruler-level small{font-size:7pt}
.screenbar{background:#103651;display:flex;align-items:center;justify-content:space-between;padding:12px 20px;color:white;position:sticky;top:0;z-index:10;gap:12px}
.screenbar button{background:#fff;border:0;color:#123752;font:bold 15px "Segoe UI",Arial;border-radius:8px;padding:10px 18px;cursor:pointer}
@media print{.screenbar{display:none!important}.page{margin:0!important;border:none!important;box-shadow:none!important;break-inside:avoid;break-after:page}.page:last-of-type{break-after:auto;page-break-after:auto}html,body{margin:0!important;padding:0!important}}
`}
function documentPages(job,kind){
 const M=W.__GRA_V416_DOSSIER__,deep=kind==='dossier',name=job.s.title,rows=job.rows,pages=[],scope=job.s,school=job.unit;
 const product=deep?'Dossiê':'Relatório gerencial',nfmt=n=>num(n)===null?'—':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:0});
 const coverText=school?[school.region+'ª CRE',school.who].filter(Boolean).join(' · '):nfmt(new Set(rows.filter(r=>r.type==='adr').map(r=>cre(r)+'|'+identity(r.escola))).size)+' unidades com resultados de ADR';
 const levels=['LP','MT'],editions=['ADR 1','ADR 2','ADR 3','ADR 4'];
 const adr=rows.filter(r=>r.type==='adr'),som=rows.filter(r=>r.type==='som');
 const pairs=new Map();
 for(const r of adr){
  const key=r.year+'|'+r.component;
  if(!pairs.has(key))pairs.set(key,{year:r.year,c:r.component,series:editions.map(()=>[])});
  const idx=editions.indexOf(r.adr);if(idx>=0)pairs.get(key).series[idx].push(r);
 }
 const series=[...pairs.values()].sort((a,b)=>order(a.year)-order(b.year)||componentOrder.indexOf(a.c)-componentOrder.indexOf(b.c));
 const sub=series.length?uniq(series.map(p=>p.year)).join('  ·  '):'Avaliações somativas';
 pages.push(`<section class="page cover"><div class="mcover"><div class="eyebrow">GRA &nbsp; / &nbsp; ${product}</div><h1>${esc(name)}</h1><h2>${esc(coverText)}</h2><div class="scope">${esc(sub)}<br>SME-Rio &nbsp; / &nbsp; 2026</div><div class="mbar">${[26,49,71,91].map((h,i)=>`<i style="height:${h}%;opacity:${.45+.18*i}"></i>`).join('')}</div></div></section>`);
 const page=(title,body,note,k='Atividades Diagnósticas de Rede')=>pages.push(`<section class="page">${M.pageTop(k,title,name,pages.length+1)}<div class="m-body">${body}</div>${M.footer(esc(note))}</section>`);
 const more=fn=>{const h=fn(data,pages.length+1);if(h)pages.push(h)};
 const data=school&&deep?M.materialData(school):null;
 if(data?.context){more(M.contextIdentityPage);more(M.contextOperationsPage);more(M.contextIndicatorsPage)}
 const each=(a,n,fn)=>{for(let i=0;i<a.length;i+=n)fn(a.slice(i,i+n),i/n)};
 const table=(heads,body)=>`<table class="m-table"><thead><tr>${heads.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table>`;
 const row=(label,values)=>`<tr><td>${esc(label)}</td>${values.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`;
 const label=p=>p.year+' · '+compLabel(p.c);
 const pc=v=>fmt(v,'%'),delta=(a,b)=>a==null||b==null?'—':(b>a?'+':'')+fmt(b-a,' p.p.');
 const ratio=g=>{const n=total(g,'avaliados'),m=total(g,'previstos');return n!=null&&m>0?n/m*100:null};
 const note='Média ponderada pelos avaliados de cada componente. O traço indica ausência de resultado.';
 for(const [cs,metric,title] of [[levels,'adequado','Adequado'],[levels,'abaixo','Abaixo do Básico'],[['CN','GEO','HIS','CH'],'acerto','Acerto total']]){
  const set=series.filter(p=>cs.includes(p.c)&&p.series.some(g=>weighted(g,metric)!=null));
  each(set,10,part=>{
   const lines=part.map(p=>{
    const vs=p.series.map(g=>weighted(g,metric)),a=vs[0],b=vs[3],change=b==null||a==null?0:(b-a)*(metric==='abaixo'?-1:1);
    return `<tr><td>${esc(label(p))}</td>${vs.map(v=>`<td>${pc(v)}</td>`).join('')}<td class="${change>0?'good':change<0?'bad':''}">${delta(a,b)}</td></tr>`;
   });
   page(title+' · ADR 1 a 4',`<div class="m-note"><b>Variação da ADR 1 à ADR 4</b> ${metric==='abaixo'?'A redução indica melhora.':'O aumento indica melhora.'}</div>`+table(['Ano e componente',...editions,'Variação'],lines),note);
  });
 }
 const recent=series.filter(p=>p.series[3].length);
 each(recent,10,part=>page('Participação e desempenho · ADR 4',table(['Ano e componente','Previstos','Avaliados','Participação','Adequado','Acerto'],part.map(p=>{const g=p.series[3];return row(label(p),[nfmt(total(g,'previstos')),nfmt(total(g,'avaliados')),pc(ratio(g)),pc(weighted(g,'adequado')),pc(weighted(g,'acerto'))])})),'A participação é a razão entre avaliados e previstos. Um mesmo estudante pode participar de vários componentes.'));
 if(deep){
  each(series,4,part=>page('Evolução por componente','<div class="m-charts">'+part.map(p=>{
   const tracks=(levels.includes(p.c)?[['Adequado','adequado','#13806a'],['Abaixo do Básico','abaixo','#bc4145']]:[['Acerto total','acerto','#176a9c']]).map(([k,key,color])=>({k,color,vs:p.series.map(g=>weighted(g,key))}));
   const x=i=>27+133*i,y=v=>120-1.08*v;
   const svg=`<svg viewBox="0 0 450 134" role="img" aria-label="Evolução de zero a cem por cento">${[0,25,50,75,100].map(v=>`<path d="M20 ${y(v)}H433" stroke="#dce7ed"/>`).join('')}${tracks.map(({color,vs})=>vs.map((v,i)=>v==null?'':(i&&vs[i-1]!=null?`<path d="M${x(i-1)} ${y(vs[i-1])}L${x(i)} ${y(v)}" stroke="${color}" stroke-width="3.4" fill="none"/>`:'')+`<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="${color}" stroke="white" stroke-width="1.5"/>`).join('')).join('')}</svg>`;
   return `<article class="m-chart"><h3>${esc(label(p))}</h3>${svg}<div class="m-caption"><b></b>${editions.map(e=>`<b>${e}</b>`).join('')}${tracks.map(t=>`<b style="color:${t.color}">${t.k}</b>`+t.vs.map(v=>`<span>${pc(v)}</span>`).join('')).join('')}</div></article>`;
  }).join('')+'</div>','Escala de 0% a 100%. Sem ligação entre edições quando falta resultado.'));
  const focus=recent.flatMap(p=>skills(p.series[3],3).map(k=>({...k,year:p.year,comp:p.c})));
  const chunks=[];let used=0;
  for(const f of focus){let size=Math.max(2,Math.ceil(f.description.length/67));if(!chunks.length||used+size>16||chunks.at(-1).length>=6){chunks.push([]);used=0}chunks.at(-1).push(f);used+=size}
  for(const part of chunks)page('Habilidades com menor acerto · ADR 4',part.map(f=>`<div class="m-skill"><b>${esc(f.year)} · ${esc(f.comp)}<small>${esc(f.code)}</small></b><div>${esc(f.description)}</div><strong>${pc(f.value)}</strong></div>`).join(''),'Até três habilidades por ano e componente, ordenadas pelo percentual de acerto.');
 }
 const tests=grouped(som).sort((x,y)=>x[0].assessment.localeCompare(y[0].assessment)||order(x[0].year)-order(y[0].year)||x[0].component.localeCompare(y[0].component));
 for(const test of uniq(tests.map(g=>g[0].assessment))){
  const groups=tests.filter(g=>g[0].assessment===test),first=groups[0][0];
  if(first.component==='IDEB'){
   if(data?.ideb.length){more(M.idebPage);continue}
   const lines=groups.map(g=>{
    const o=W.V235_IDEB_AGGREGATES?.[g[0].year]?.[scope.region];
    const official=!scope.school&&!scope.partners&&o?.v23!=null&&o?.v25!=null,a=official?o.v23:mean(g,'ideb2023'),b=official?o.v25:mean(g,'ideb2025');
    return row(g[0].year,[fmt(a,' pontos'),fmt(b,' pontos'),official||scope.school?'Oficial':'Média escolar']);
   });page('IDEB · 2023 e 2025',table(['Segmento','2023','2025','Referência'],lines),'Quando o agregado oficial não está disponível, apresenta-se a média dos índices escolares.','Avaliações somativas');continue;
  }
  const sim=first.modalidade==='Simulado 2026';
  each(groups,9,part=>{
   const lines=part.map(g=>{const r=g[0],scaled=sim&&r.year!=='2º ano',rate=metricBundle(g,scope).find(m=>m.key===(scaled?'notaPadronizadaComponente':'adqAv'))?.value;
    const indicator=scaled?'Nota padronizada':sim&&r.component==='LP'?'Alfabetizados':'Adq. + Avançado';
    return row(r.year+' · '+compLabel(r.component),[nfmt(total(g,'avaliados')),pc(ratio(g)),fmt(metricBundle(g,scope).find(m=>m.key==='proficiencia')?.value,' pontos'),indicator,scaled?fmt(rate,' pontos'):pc(rate)]);
   });
   page(assessmentLabel(test),table(['Ano e componente','Avaliados','Participação','Proficiência','Indicador','Resultado'],lines),note,'Avaliações somativas');
  });
  if(sim&&data)for(const grade of [2,4,8])if(data.sim.some(r=>order(r.anoEscolar)===grade))more((d,i)=>M.saebPage(d,i,grade));
 }
 return pages;
}
function writePrint(win,pages,kind,title){
 const doc=win.document;
 const label=kind==='dossier'?'Dossiê':'Relatório';
 doc.open();doc.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(label+' · '+title)}</title><style>${W.__GRA_V416_DOSSIER__.reportCss()}${printStyles()}</style></head><body><div class="screenbar"><span>${esc(label)} · ${pages.length} páginas</span><button type="button" disabled>Salvar em PDF</button></div>${pages.join('')}</body></html>`);doc.close();
 const button=doc.querySelector('button');
 function fit(){
  for(const page of doc.querySelectorAll('.page:not(.cover)')){
   const f=page.querySelector('.footer');if(!f)continue;
   const content=[...page.children].filter(el=>!el.matches('.top,.footer'));
   if(!content.length)continue;
   const a=content[0].getBoundingClientRect().top,b=Math.max(...content.map(el=>el.getBoundingClientRect().bottom));
   const scale=Math.min(1,(f.getBoundingClientRect().top-a-10)/Math.max(1,b-a));
   if(scale>0&&scale<1){
    const wrap=doc.createElement('div');content[0].before(wrap);wrap.append(...content);wrap.style.transformOrigin='top center';wrap.style.transform=`scale(${scale})`;wrap.style.height=(b-a)*scale+'px';
   }
  }
  button.disabled=false;button.onclick=()=>win.print();
 }
 Promise.resolve(doc.fonts?.ready).then(()=>win.requestAnimationFrame(fit));
}
function defaults(){
 const set=(id,force)=>{const el=$(id);if(!el)return;
  if([...el.options].some(o=>o.value==='14')){
   for(const o of el.options)o.defaultSelected=o.value==='14';
   if(force)el.value='14';
  }
 };
 set('adrEvolucao',true);set('geoAdrPair',true);
 D.addEventListener('click',e=>{if(e.target.closest?.('#clearAdrFilters'))queueMicrotask(()=>{set('adrEvolucao',true)})},true);
}
if(!H)return;defaults();mountMaterials();
W.GRA_PPT_V388=open;W.__GRA_PPT_ENGINE_VERSION='v448-slides-hotfix';
W.GRA_SLIDES_V441={open,close,scope,mergeSources,mergeSourcesAsync,normalized,options,plan,metricBundle,skills,evolution,adrEvolution,renderDeck,weighted,num,get state(){return state}};
})();
