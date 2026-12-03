/* v416 — Dossiê dinâmico por escola + E.M. Teste (fictícia). */
(function(){
'use strict';
const VERSION='v441';
const DEMO_NAME='E.M. Teste';
const DEMO_ALIASES=['e.m. teste','em teste','escola municipal teste'];
const state={context:null,lastTiming:null,lastSchool:null,generating:false};
const $=id=>document.getElementById(id);
const finite=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v));
const num=v=>finite(v)?Number(v):NaN;
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.]/g,'').replace(/\s+/g,' ').trim();
const schoolKey=v=>norm(v).replace(/^get\s+/,'').replace(/^geo\s+/,'').replace(/^escola municipal\s+/,'').replace(/^e\s*m\s+/,'').replace(/^em\s+/,'').replace(/^ciep\s+/,'').replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
const fmt=(v,d=1)=>finite(v)?Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const fmt0=v=>finite(v)?Math.round(Number(v)).toLocaleString('pt-BR'):'—';
const pct=(v,d=1)=>finite(v)?`${fmt(v,d)}%`:'—';
const creLabel=v=>{const n=String(v??'').match(/\d+/);return n?`${Number(n[0])}ª CRE`:String(v||'');};
const creCode=v=>{const n=String(v??'').match(/\d+/);return n?`CRE ${String(Number(n[0])).padStart(2,'0')}`:'';};
const compLabel=c=>({LP:'Língua Portuguesa',MT:'Matemática',CN:'Ciências da Natureza',CH:'Ciências Humanas','História':'História','Geografia':'Geografia'}[c]||c||'');
const gradeNum=v=>{const m=String(v||'').match(/\d+/);return m?Number(m[0]):99;};
const nowLabel=()=>new Date().toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
const assetUrl=path=>{try{return new URL(path,location.href).href}catch(_){return path}};
function isDemoName(v){return DEMO_ALIASES.includes(norm(v));}
function toast(msg){try{if(typeof window.showToast==='function')return window.showToast(msg)}catch(_){ } const old=$('v416Toast');old?.remove();const d=document.createElement('div');d.id='v416Toast';d.textContent=msg;d.style.cssText='position:fixed;right:20px;bottom:20px;z-index:100000;background:#12385d;color:#fff;padding:12px 16px;border-radius:12px;font:700 13px Arial;box-shadow:0 10px 30px rgba(0,0,0,.2);max-width:420px';document.body.appendChild(d);setTimeout(()=>d.remove(),3600);}
function stamp(){
  const displayVersion=window.GRA_RELEASE_VERSION;
  const b=$('dashboardVersionBadge');if(b&&b.textContent!==displayVersion)b.textContent=displayVersion;
  document.querySelectorAll('.gra-start-version,.gra-access-version,.exp-badge').forEach(el=>{if(/^v?\d+/i.test((el.textContent||'').trim())&&el.textContent!==displayVersion)el.textContent=displayVersion;});
  if(document.documentElement.dataset.graVersion!==displayVersion)document.documentElement.dataset.graVersion=displayVersion;
  const title=`Ferramenta GRA de análise de dados — ${displayVersion}`;if(document.title!==title)document.title=title;
}
function dataRecords(){try{return (typeof DATA!=='undefined'&&Array.isArray(DATA.records))?DATA.records:[]}catch(_){return[]}}
function officialRecordByName(name){
  if(!name||isDemoName(name))return null;
  try{if(typeof somFindRecord==='function'){const r=somFindRecord(name);if(r)return r}}catch(_){ }
  const nk=schoolKey(name),nn=norm(name);return dataRecords().find(r=>norm(r.unidade)===nn)||dataRecords().find(r=>schoolKey(r.unidade)===nk)||null;
}
function allowedRecord(r){try{return !window.graMasterAllowsRow||window.graMasterAllowsRow(r)}catch(_){return false}}
function activeSearchValues(){
  // Only the current view may supply a local search. Hidden views keep old values.
  const active=document.querySelector('.section.active')?.id||'';
  const localId={resultados:'somSearch',adrs:'adrSearch',georreferenciamento:'geoSearch',banco:'bankSearch',cre:'creDetailSearch',exclusivas:'exclusiveSearch',efpd:'efpdSearch'}[active];
  const local=localId?$(localId)?.value?.trim():'';
  if(local)return [local];
  const selected=String(window.__GRA_SELECTED_SCHOOL__||'').trim();
  if(selected)return [selected];
  const global=$('globalSearch')?.value?.trim();
  if(global)return [global];
  if(active==='georreferenciamento'){
    try{if(typeof GEO_STATE!=='undefined'&&GEO_STATE?.focusedSchool)return [GEO_STATE.focusedSchool]}catch(_){}
  }
  return [];
}
function resolveSelection(explicit){
  const vals=explicit?[explicit]:activeSearchValues();
  for(const v of vals){if(isDemoName(v))return {demo:true,record:demoData().record};const r=officialRecordByName(v);if(r&&allowedRecord(r))return {demo:false,record:r};}
  return null;
}
function contextRows(){
  if(state.context)return state.context;
  try{const el=$('v392MinhaEscolaContextData');const parsed=el?JSON.parse(el.textContent||'{}'):{};state.context=Array.isArray(parsed)?parsed:(parsed.rows||[]);}catch(_){state.context=[]}
  return state.context;
}
// HF13: correspondência inequívoca por código SME; sem coincidências parciais de nomes.
function recordCre(v){const m=String(v??'').match(/\d{1,2}/);return m?Number(m[0]):0;}
function smeId(row){return String(row?.codigoSME||row?.codeSME||row?.sme||'').replace(/\D/g,'');}
function matchesRecord(row,record){
  if(!row||!record)return false;
  const rc=smeId(record),rr=smeId(row);
  // Identificadores de seis dígitos são suficientes, mas jamais devem se contradizer.
  if(rc.length===6&&rr.length===6)return rc===rr;
  const creA=recordCre(row.cre??row.regional??row.creLabel);
  const creB=recordCre(record.cre??record.regional??record.creLabel);
  if(creA&&creB&&creA!==creB)return false;
  const a=schoolKey(row.escola||row.unidade||row.name||'');
  const b=schoolKey(record.unidade||record.escola||record.name||'');
  return !!a&&!!b&&a===b;
}
function findContext(record){return contextRows().find(r=>matchesRecord(r,record))||null;}
function schoolGradeSet(ctx,record){
  const set=new Set(),years=ctx?.anos;
  if(years&&typeof years==='object'&&Object.keys(years).length){
    for(const [key,v] of Object.entries(years)){
      const grade=gradeNum(key);
      const pupils=Array.isArray(v)?Number(v[0])||0:Number(v)||0;
      const classes=Array.isArray(v)?Number(v[1])||0:0;
      if(grade>=1&&grade<=9&&(pupils>0||classes>0))set.add(grade);
    }
    // Uma lista de séries disponível no contexto é a fonte canônica para 2026.
    return set;
  }
  // Fallback: nunca inferir a oferta de uma série apenas de seus resultados.
  const step=norm(ctx?.etapa||record?.planoAcao||record?.etapa||'');
  const ai=/\bai\b|anos iniciais/.test(step);
  const af=/\baf\b|anos finais/.test(step);
  if(ai&&!af)for(let i=1;i<=5;i++)set.add(i);
  if(af&&!ai)for(let i=6;i<=9;i++)set.add(i);
  if(ai&&af)for(let i=1;i<=9;i++)set.add(i);
  return set.size?set:null;
}
function gradeAllowed(row,grades){
  if(!grades)return true; // Unidades sem oferta documentada não recebem filtragem arbitrária.
  const label=norm(row?.anoEscolar||row?.ano||'');
  if(/anos iniciais/.test(label))return [...grades].some(y=>y<=5);
  if(/anos finais/.test(label))return [...grades].some(y=>y>=6);
  const year=gradeNum(label);
  return year===99 || grades.has(year);
}
function hasYear(ctx,n){
  const grades=schoolGradeSet(ctx,null);
  return !grades||grades.has(n);
}
async function ensureSchoolSources(record,ctx){
  const cre=Number(record.cre)||Number(String(record.creLabel||'').match(/\d+/)?.[0])||0;
  try{if(typeof window.__graEnsureAdrSources==='function'&&cre)await window.__graEnsureAdrSources(cre);}catch(e){console.warn('v416 ADR',e)}
  if(typeof sim2026EnsureCombo==='function'){
    const combos=[];[[2,'2º ano'],[4,'4º ano'],[8,'8º ano']].forEach(([n,y])=>{if(hasYear(ctx,n)){combos.push([y,'LP'],[y,'MT']);}});
    for(const [y,c] of combos){try{await sim2026EnsureCombo(y,c)}catch(e){console.warn('v416 Simulado',y,c,e)}}
  }
}
function getSomRows(record){try{return (typeof SOM_ROWS!=='undefined'&&Array.isArray(SOM_ROWS)?SOM_ROWS:[]).filter(r=>matchesRecord(r,record));}catch(_){return[]}}
function getAdrRows(record){try{return (typeof ADR_ROWS!=='undefined'&&Array.isArray(ADR_ROWS)?ADR_ROWS:[]).filter(r=>matchesRecord(r,record));}catch(_){return[]}}
function getSimRows(record){try{return (typeof SIMULADO2026_SCHOOL_ROWS!=='undefined'&&Array.isArray(SIMULADO2026_SCHOOL_ROWS)?SIMULADO2026_SCHOOL_ROWS:[]).filter(r=>matchesRecord(r,record));}catch(_){return[]}}
function getMeta2026(record){try{return window.__GRA_V356_METAS__?.findMeta?.(record.unidade,creCode(record.cre||record.creLabel))||null}catch(_){return null}}
function demoData(){
 const record={unidade:DEMO_NAME,cre:2,creLabel:'2ª CRE',codigoSME:'299999',codigoINEP:'00000000',bairro:'Unidade fictícia',turnoEF:'Integral',agente:'Agente GRA — demonstração',tipoUnidade:'EF',demoFicticia:true};
 const context={cre:2,sme:'299999',inep:'00000000',escola:DEMO_NAME,bairro:'Unidade fictícia',etapa:'AI e AF',sextoCarioca:false,modalidade:'Integral',anos:{'1º':[32,2],'2º':[30,2],'3º':[34,2],'4º':[36,2],'5º':[35,2],'6º':[38,2],'7º':[37,2],'8º':[35,2],'9º':[34,2]},alunosAI:167,turmasAI:10,alunosAF:144,turmasAF:8,totalAlunos:311,totalTurmas:18,apoiosAI:['INNOVAMAT','PARCEIROS DA EDUCAÇÃO'],apoiosAF:['LETRUS'],violenciaDias:2,semCP:false,semDiretor:false,semAdjunto:false,irAI:[0.982,0.990,0.995],irAF:[0.965,0.978,0.986],inseAI:3,inseAF:4,vulneraveis:0.18,predAI:0.042,predAF:0.137,demoCreTotals:{'4º':720,'8º':690},demoPredMedian:{predAI:0.050,predAF:0.140}};
 const ideb=[
  {modalidade:'IDEB 2025',anoEscolar:'Anos Iniciais',ideb2023:5.4,ideb2025:5.1,lp:196.8,mt:205.4,principal:5.1,meta2025:5.3},
  {modalidade:'IDEB 2025',anoEscolar:'Anos Finais',ideb2023:4.6,ideb2025:5.0,lp:260.2,mt:254.7,principal:5.0,meta2025:4.8}
 ];
 const adr=[]; const addAdr=(ano,comp,a,b)=>{adr.push({adr:'ADR 1',ano,componente:comp,adequado:['LP','MT'].includes(comp)?a:null,acerto:['LP','MT'].includes(comp)?a+8:a,avaliados:30,escola:DEMO_NAME},{adr:'ADR 2',ano,componente:comp,adequado:['LP','MT'].includes(comp)?b:null,acerto:['LP','MT'].includes(comp)?b+7:b,avaliados:30,escola:DEMO_NAME});};
 [[2,'LP',52,66],[2,'MT',58,72],[4,'LP',47,61],[4,'MT',51,64],[8,'LP',39,50],[8,'MT',42,55]].forEach(x=>addAdr(`${x[0]}º ano`,x[1],x[2],x[3]));
 [[4,'CN',55,67],[5,'CN',61,69],[8,'CN',48,56],[9,'CN',50,59],[5,'História',57,63],[9,'História',45,53],[5,'Geografia',60,68],[9,'Geografia',47,55]].forEach(x=>addAdr(`${x[0]}º ano`,x[1],x[2],x[3]));
 const levels=[['Abaixo N1',2,6.7],['N1',3,10],['N2',3,10],['N3',4,13.3],['N4',4,13.3],['N5',4,13.3],['N6',3,10],['N7',3,10],['N8',4,13.3]];
 const sim=[
  {modalidade:'Simulado 2026',anoEscolar:'2º ano',componente:'LP',avaliados:30,previstos:30,participacaoPct:100,proficiencia:758,nivelDesempenho:5,alfabetizacaoPct:63.3,adequado:43.3,avancado:20,adqAv:63.3,niveis:levels,habilidades:[],escola:DEMO_NAME},
  {modalidade:'Simulado 2026',anoEscolar:'2º ano',componente:'MT',avaliados:30,previstos:30,participacaoPct:100,proficiencia:514,nivelDesempenho:5,adequado:50,avancado:23.3,adqAv:73.3,escola:DEMO_NAME},
  {modalidade:'Simulado 2026',anoEscolar:'4º ano',componente:'LP',avaliados:35,previstos:36,participacaoPct:97.2,notaPadronizada:5.6,principal:5.6,adequado:54,avancado:18,adqAv:72,escola:DEMO_NAME},
  {modalidade:'Simulado 2026',anoEscolar:'4º ano',componente:'MT',avaliados:35,previstos:36,participacaoPct:97.2,notaPadronizada:5.2,principal:5.2,adequado:49,avancado:17,adqAv:66,escola:DEMO_NAME},
  {modalidade:'Simulado 2026',anoEscolar:'8º ano',componente:'LP',avaliados:34,previstos:35,participacaoPct:97.1,notaPadronizada:4.8,principal:4.8,adequado:41,avancado:11,adqAv:52,escola:DEMO_NAME},
  {modalidade:'Simulado 2026',anoEscolar:'8º ano',componente:'MT',avaliados:34,previstos:35,participacaoPct:97.1,notaPadronizada:4.5,principal:4.5,adequado:38,avancado:9,adqAv:47,escola:DEMO_NAME}
 ];
 const prova=[]; const pr=(ano,comp,a,b,c,d,prev,aval)=>prova.push({modalidade:'Prova Rio',anoEscolar:`${ano}º ano`,componente:comp,abaixo:a,basico:b,adequado:c,avancado:d,adqAv:c+d,principal:c+d,previstos:prev,avaliados:aval,escola:DEMO_NAME});
 pr(1,'LP',4,14,52,30,32,31);pr(1,'MT',3,12,54,31,32,31);pr(3,'LP',25,27,35,13,34,33);pr(3,'MT',22,30,36,12,34,32);pr(7,'LP',28,36,28,8,37,36);pr(7,'MT',34,38,23,5,37,36);
 const avalia=[{modalidade:'Avalia RJ',anoEscolar:'2º ano',componente:'LP+MT',lp:63,mt:71,adqAv:67,proficienciaLP:744,proficienciaMT:508,previstosLP:30,avaliadosLP:30,participacaoLP:100,previstosMT:30,avaliadosMT:30,participacaoMT:100,escola:DEMO_NAME}];
 const meta2026={meta2LP:70,meta2MT:75,meta4IDERio:5.9,meta5IDERio:6.5,meta8IDERio:4.9,meta9IDERio:5.4,meta4NP:6.02,meta4IR:.98,meta5NP:6.63,meta5IR:.98,meta8NP:5.0,meta8IR:.98,meta9NP:5.51,meta9IR:.98};
 return {demo:true,record,context,ideb,adr,sim,prova,avalia,meta2026};
}
async function collect(record,demo=false){
 if(demo)return demoData();
 const context=findContext(record);await ensureSchoolSources(record,context);
 const grades=schoolGradeSet(context,record);
 const som=getSomRows(record).filter(r=>gradeAllowed(r,grades));
 const adr=getAdrRows(record).filter(r=>gradeAllowed(r,grades));
 const sim=getSimRows(record).filter(r=>gradeAllowed(r,grades));
 const ideb=som.filter(r=>r.modalidade==='IDEB 2025'||r.modalidade==='IDEB'||r.resultadoTipo==='idebOficial');
 const prova=som.filter(r=>r.modalidade==='Prova Rio');
 const avalia=som.filter(r=>r.modalidade==='Avalia RJ');
 const meta2026=getMeta2026(record);
 return {demo:false,record,context,ideb,adr,sim,prova,avalia,meta2026};
}
function totals(data){const c=data.context||{};const anos=c.anos||{};let totalAlunos=finite(c.totalAlunos)?num(c.totalAlunos):0,totalTurmas=finite(c.totalTurmas)?num(c.totalTurmas):0;if(!totalAlunos)Object.values(anos).forEach(v=>{totalAlunos+=Array.isArray(v)?Number(v[0])||0:Number(v)||0});if(!totalTurmas)Object.values(anos).forEach(v=>{totalTurmas+=Array.isArray(v)?Number(v[1])||0:0});return{totalAlunos,totalTurmas,anos};}
function yearEntries(data){const {anos}=totals(data);return Object.entries(anos).map(([ano,v])=>({ano,alunos:Array.isArray(v)?Number(v[0])||0:Number(v)||0,turmas:Array.isArray(v)?Number(v[1])||0:0})).filter(x=>x.alunos||x.turmas).sort((a,b)=>gradeNum(a.ano)-gradeNum(b.ano));}
function dossierGetBadge(value){return window.GRA_GETS?.isGet?.(value)?'<span class="dossier-get-badge" style="display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;margin-left:2.5mm;padding:1.1mm 2.6mm;border-radius:99px;background:#0a66d9;color:#fff;font-size:7pt;font-weight:900;letter-spacing:.4px">GET</span>':'';}
function pageTop(kicker,title,school,no){return `<div class="top"><div><div class="kicker">${esc(kicker)}</div><h1>${esc(title)}</h1></div><div class="top-right"><span class="unit">${esc(school)}${dossierGetBadge(school)}</span><span class="page-no">${String(no).padStart(2,'0')}</span></div></div>`;}
function footer(text){return `<div class="footer"><span>${esc(text)}</span><span>GRA · Gestão para Resultados de Aprendizagem</span></div>`;}
function hbar(label,value,max=100,color='#1680b7',suffix=''){return `<div class="hrow"><span>${esc(label)}</span><div class="track"><i style="width:${clamp((num(value)/max)*100)}%;background:${color}"></i></div><b>${finite(value)?esc(fmt(value,Number.isInteger(num(value))?0:1)+suffix):'—'}</b></div>`;}
function stack(row){const vals=[['Abaixo',num(row.abaixo),'#c84a4a'],['Básico',num(row.basico),'#e4a72a'],['Adequado',num(row.adequado),'#1680b7'],['Avançado',num(row.avancado),'#238b70']].filter(x=>finite(x[1])&&x[1]>0);return `<div class="stack">${vals.map(([n,v,c])=>`<i title="${esc(n)} ${pct(v,0)}" style="width:${clamp(v)}%;background:${c}">${v>=8?fmt(v,0)+'%':''}</i>`).join('')}</div><div class="stackleg">${vals.map(([n,,c])=>`<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</div>`;}
function idebTrack(row,demo){
 const a=num(row.ideb2023),b=num(row.ideb2025??row.principal),target=finite(row.meta2025)?num(row.meta2025):NaN;const max=10;let marker='';
 if(finite(target)){const tp=clamp(target/max*100),rp=clamp(b/max*100);const textPos=b<target?Math.max(5,tp-7):Math.min(95,tp+7);marker=`<i class="target" style="left:${tp}%"></i><em class="targetlab" style="left:${tp}%">Meta ${fmt(target,1)}</em><strong class="resultlab" style="left:${textPos}%">${fmt(b,1)}</strong>`;}
 return `<div class="idebpair"><div class="idebmini"><i style="width:${clamp(a/max*100)}%;background:#aab8c4"></i><span>2023</span><b>${fmt(a,1)}</b></div><div class="idebmini"><i style="width:${clamp(b/max*100)}%;background:#1680b7"></i><span>2025</span>${finite(target)?marker:`<b>${fmt(b,1)}</b>`}</div></div>`;
}
function coverPage(data,logo){const r=data.record,t=totals(data),segment=(data.context?.etapa||r.planoAcao||r.tipoUnidade||'').replace('EF ','')||'—',mod=data.context?.modalidade||r.turnoEF||'—';return `<section class="page cover"><div class="covergrid"><div><div class="cover-kicker">FERRAMENTA GRA</div><h1>Dossiê da Unidade</h1><h2>${esc(r.unidade)}${dossierGetBadge(r)}</h2>${data.demo?'<div class="demo-badge">DADOS FICTÍCIOS · DEMONSTRAÇÃO</div>':''}<div class="badges"><span>${esc(r.creLabel||creLabel(r.cre))}</span><span>${esc(mod)}</span></div></div><div class="logo"><img src="${esc(logo)}"></div></div><div class="covercards"><article><small>ALUNOS</small><b>${fmt0(t.totalAlunos)}</b><span>matrículas no Ensino Fundamental</span></article><article><small>TURMAS</small><b>${fmt0(t.totalTurmas)}</b><span>turmas registradas</span></article><article><small>SEGMENTOS</small><b>${esc(segment)}</b><span>oferta da unidade</span></article><article class="wide"><small>AGENTE GRA</small><b>${esc(r.agente||'—')}</b><span>${esc(r.creLabel||creLabel(r.cre))}</span></article></div>${data.demo?'<div class="demo-note">Unidade criada exclusivamente para demonstração da ferramenta. Nenhum resultado desta página integra os agregados oficiais.</div>':''}</section>`;}
function contextPage(data,no){const r=data.record,t=totals(data),years=yearEntries(data),max=Math.max(1,...years.map(x=>x.alunos));return `<section class="page">${pageTop('01 · CONTEXTO DA UNIDADE','Matrículas e turmas',r.unidade,no)}<div class="grid2"><div class="panel tall"><div class="ptitle">Estudantes por ano escolar</div><div class="bars">${years.length?years.map(x=>hbar(x.ano,x.alunos,max,'#1680b7')).join(''):'<div class="empty">Dados de matrícula por ano não disponíveis.</div>'}</div></div><div class="rightcol"><div class="panel"><div class="ptitle">Síntese</div><div class="kpis"><article><span>Alunos</span><b>${fmt0(t.totalAlunos)}</b></article><article><span>Turmas</span><b>${fmt0(t.totalTurmas)}</b></article><article><span>Anos Iniciais</span><b>${fmt0(data.context?.alunosAI)}</b></article><article><span>Anos Finais</span><b>${fmt0(data.context?.alunosAF)}</b></article></div></div><div class="panel"><div class="ptitle">Turmas por ano escolar</div><div class="bars compact">${years.length?years.map(x=>hbar(x.ano,x.turmas,Math.max(1,...years.map(y=>y.turmas)),'#238b70')).join(''):'<div class="empty">Sem distribuição de turmas.</div>'}</div></div></div></div>${footer('Contexto cadastral disponível na Ferramenta GRA.')}</section>`;}
function ctxFinite(v){return v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));}
function ctxPct(v,d=1){const n=Number(v);if(!ctxFinite(v))return '—';const x=Math.abs(n)<=1.00001?n*100:n;return `${fmt(x,d)}%`;}
function ctxMedian(data,field){const c=data.context||{};if(data.demo&&c.demoPredMedian&&ctxFinite(c.demoPredMedian[field]))return Number(c.demoPredMedian[field]);const vals=contextRows().filter(x=>Number(x.cre)===Number(c.cre||data.record.cre)).map(x=>x[field]).filter(ctxFinite).map(Number).sort((a,b)=>a-b);if(!vals.length)return NaN;const m=Math.floor(vals.length/2);return vals.length%2?vals[m]:(vals[m-1]+vals[m])/2;}
function ctxShare(data,year){const c=data.context||{},own=Number(c.anos?.[year]?.[0])||0;if(!own)return {own:0,total:0,pct:NaN};let total=0;if(data.demo&&ctxFinite(c.demoCreTotals?.[year]))total=Number(c.demoCreTotals[year]);else total=contextRows().filter(x=>Number(x.cre)===Number(c.cre||data.record.cre)).reduce((a,x)=>a+(Number(x.anos?.[year]?.[0])||0),0);return {own,total,pct:total?own/total*100:NaN};}
function ctxIr(values){const yrs=[2023,2024,2025],a=Array.isArray(values)?values:[];if(!a.some(ctxFinite))return '<div class="ctx-empty">Sem série disponível.</div>';return yrs.map((y,i)=>{const raw=a[i],v=Number(raw),w=ctxFinite(raw)?clamp(v*100):0;return `<div class="ctx-ir-row"><span>${y}</span><div class="ctx-ir-track"><i style="width:${w}%"></i></div><b>${ctxFinite(raw)?fmt(v,3):'—'}</b></div>`}).join('');}
function ctxPrograms(c,field){const a=Array.isArray(c?.[field])?c[field]:[];return a.length?a.map(x=>`<span class="ctx-chip">${esc(x)}</span>`).join(''):'<span class="ctx-muted">Nenhum registro.</span>';}
function ctxConditionChips(c){const out=[];if(c?.violenciaDias!=null&&finite(c.violenciaDias)){const n=Number(c.violenciaDias);out.push(`<span class="ctx-chip ${n>0?'warn':'ok'}">${n>0?`${fmt0(n)} dia${n===1?'':'s'} com funcionamento impactado pela violência`:'0 dias impactados registrados'}</span>`)}else out.push('<span class="ctx-chip">Violência: sem registro no campo</span>');if(c?.semCP)out.push('<span class="ctx-chip bad">Sem coordenador pedagógico</span>');if(c?.semDiretor)out.push('<span class="ctx-chip bad">Sem diretor</span>');if(c?.semAdjunto)out.push('<span class="ctx-chip warn">Sem diretor-adjunto</span>');if(!c?.semCP&&!c?.semDiretor&&!c?.semAdjunto)out.push('<span class="ctx-chip ok">Sem sinalização de ausência de CP/direção</span>');return out.join('');}
function contextIdentityPage(data,no){const r=data.record,c=data.context||{},t=totals(data),years=yearEntries(data),max=Math.max(1,...years.map(x=>x.alunos)),avg=t.totalTurmas?t.totalAlunos/t.totalTurmas:NaN,s4=ctxShare(data,'4º'),s8=ctxShare(data,'8º');return `<section class="page context-page">${pageTop('01 · CONTEXTO DA UNIDADE','Identificação, porte e composição',r.unidade,no)}<div class="ctx-id-grid"><div class="panel"><div class="ptitle">Identificação</div><div class="ctx-meta-grid"><article><small>CRE</small><b>${esc(creLabel(c.cre||r.cre))}</b></article><article><small>Bairro</small><b>${esc(c.bairro||r.bairro||'—')}</b></article><article><small>Etapa</small><b>${esc(c.etapa||'—')}</b></article><article><small>Modalidade</small><b>${esc(c.modalidade||r.turnoEF||'—')}</b></article><article><small>6º Carioca</small><b>${c.sextoCarioca?'Sim':'Não'}</b></article><article><small>Código SME</small><b>${esc(c.sme||r.codigoSME||'—')}</b></article><article><small>INEP</small><b>${esc(c.inep||r.codigoINEP||'—')}</b></article><article><small>Média por turma</small><b>${finite(avg)?fmt(avg,1):'—'}</b></article></div></div><div class="panel"><div class="ptitle">Síntese</div><div class="ctx-kpi-grid"><article><small>Estudantes</small><b>${fmt0(t.totalAlunos)}</b></article><article><small>Turmas</small><b>${fmt0(t.totalTurmas)}</b></article><article><small>Anos Iniciais</small><b>${fmt0(c.alunosAI)}</b><span>${fmt0(c.turmasAI)} turmas</span></article><article><small>Anos Finais</small><b>${fmt0(c.alunosAF)}</b><span>${fmt0(c.turmasAF)} turmas</span></article></div><div class="ctx-share-grid"><article><small>4º ano · participação na ${esc(creLabel(c.cre||r.cre))}</small><b>${finite(s4.pct)?ctxPct(s4.pct):'—'}</b><span>${s4.own?`${fmt0(s4.own)} de ${fmt0(s4.total)} matrículas do 4º ano`:'Unidade sem 4º ano na base'}</span></article><article><small>8º ano · participação na ${esc(creLabel(c.cre||r.cre))}</small><b>${finite(s8.pct)?ctxPct(s8.pct):'—'}</b><span>${s8.own?`${fmt0(s8.own)} de ${fmt0(s8.total)} matrículas do 8º ano`:'Unidade sem 8º ano na base'}</span></article></div></div></div><div class="panel ctx-years-panel"><div class="ptitle">Matrículas e turmas por ano escolar</div><div class="ctx-years-grid">${years.length?years.map(x=>`<article><b>${esc(x.ano)}</b><strong>${fmt0(x.alunos)}</strong><span>alunos</span><em>${fmt0(x.turmas)} turma${x.turmas===1?'':'s'}</em></article>`).join(''):'<div class="ctx-empty">Sem distribuição por ano escolar.</div>'}</div></div>${footer(data.demo?'Contexto fictício para demonstração. Nenhum dado desta unidade integra os agregados oficiais.':'Fonte: MINHA ESCOLA - 2026.xlsx · base de referência 27/08/2026.')}</section>`;}
function contextOperationsPage(data,no){const r=data.record,c=data.context||{};return `<section class="page context-page">${pageTop('01 · CONTEXTO DA UNIDADE','Apoios, funcionamento e contexto socioeducacional',r.unidade,no)}<div class="ctx-two"><div class="panel"><div class="ptitle">Apoios e programas</div><div class="ctx-segment"><h3>Anos Iniciais</h3><div class="ctx-chips">${ctxPrograms(c,'apoiosAI')}</div></div><div class="ctx-segment"><h3>Anos Finais</h3><div class="ctx-chips">${ctxPrograms(c,'apoiosAF')}</div></div></div><div class="panel"><div class="ptitle">Condições de funcionamento</div><div class="ctx-chips ctx-condition">${ctxConditionChips(c)}</div><div class="ctx-ref-grid"><article><small>Impacto por violência</small><b>04/02 a 22/05/2026</b></article><article><small>CP / direção</small><b>Referência 17/08/2026</b></article></div></div></div><div class="panel ctx-socio-panel"><div class="ptitle">Contexto socioeducacional</div><div class="ctx-socio-grid"><article><small>INSE 2023 · Anos Iniciais</small><b>${c.inseAI!=null?esc(c.inseAI):'—'}</b></article><article><small>INSE 2023 · Anos Finais</small><b>${c.inseAF!=null?esc(c.inseAF):'—'}</b></article><article><small>Estudantes vulneráveis · 07/2025</small><b>${c.vulneraveis!=null?ctxPct(c.vulneraveis):'—'}</b></article></div></div>${footer(data.demo?'Dados contextuais fictícios · demonstração.':'Fonte: MINHA ESCOLA - 2026.xlsx · referências preservadas conforme o botão Contexto.')}</section>`;}
function ctxPredict(data,field,label){const c=data.context||{},raw=c[field],v=Number(raw),med=ctxMedian(data,field);if(!ctxFinite(raw))return `<article class="ctx-pred"><small>${esc(label)}</small><b>—</b><span>Sem valor disponível</span></article>`;const diff=Number.isFinite(med)?v-med:NaN;return `<article class="ctx-pred"><small>${esc(label)}</small><b>${ctxPct(v)}</b><span>probabilidade de retenção &gt;85%</span>${Number.isFinite(med)?`<em>Mediana da ${esc(creLabel(c.cre||data.record.cre))}: ${ctxPct(med)} · diferença ${diff>=0?'+':''}${ctxPct(diff)}</em>`:''}</article>`;}
function contextIndicatorsPage(data,no){const r=data.record,c=data.context||{},hasAi=(c.irAI||[]).some(ctxFinite),hasAf=(c.irAF||[]).some(ctxFinite);return `<section class="page context-page">${pageTop('01 · CONTEXTO DA UNIDADE','Indicadores contextuais',r.unidade,no)}<div class="ctx-two ctx-indicators"><div class="panel"><div class="ptitle">IR · trajetória 2023–2025</div><div class="ctx-ir-split">${hasAi?`<div><h3>Anos Iniciais</h3>${ctxIr(c.irAI)}</div>`:'<div><h3>Anos Iniciais</h3><div class="ctx-empty">Sem série disponível.</div></div>'}${hasAf?`<div><h3>Anos Finais</h3>${ctxIr(c.irAF)}</div>`:'<div><h3>Anos Finais</h3><div class="ctx-empty">Sem série disponível.</div></div>'}</div></div><div class="panel"><div class="ptitle">Preditor de retenção · 1º dia</div><div class="ctx-pred-grid">${ctxPredict(data,'predAI','Anos Iniciais')}${ctxPredict(data,'predAF','Anos Finais')}</div><div class="ctx-smallnote">Anos Iniciais: indicador considera estudantes do 3º ao 5º ano. Percentual de estudantes com mais de 85% de probabilidade de retenção.</div></div></div>${footer(data.demo?'Indicadores fictícios para demonstração.':'IR: 2023–2025 · Preditor: 1º dia · comparação com mediana da CRE.')}</section>`;}

function idebPage(data,no){if(!data.ideb.length)return'';const r=data.record,rows=[...data.ideb].sort((a,b)=>String(a.anoEscolar).localeCompare(String(b.anoEscolar)));const meta=data.meta2026||{};const cards=rows.map(x=>`<article><small>${esc(x.anoEscolar)}</small><b>${fmt(x.ideb2025??x.principal,1)}</b><span>2025</span></article>`).join('');return `<section class="page">${pageTop('02 · RESULTADOS EXTERNOS','IDEB e referências de meta',r.unidade,no)}<div class="grid2 idebgrid"><div class="panel"><div class="ptitle">IDEB oficial · evolução 2023 → 2025</div><div class="ideblist">${rows.map(x=>`<div class="idebrow"><strong>${esc(x.anoEscolar)}</strong>${idebTrack(x,data.demo)}<em class="delta ${num(x.ideb2025)-num(x.ideb2023)>=0?'pos':'neg'}">${finite(x.ideb2023)&&finite(x.ideb2025)?(num(x.ideb2025)-num(x.ideb2023)>=0?'+':'')+fmt(num(x.ideb2025)-num(x.ideb2023),1):'—'}</em></div>`).join('')}</div></div><div class="panel"><div class="ptitle">Proficiências SAEB · 2025</div><div class="metriccards">${rows.flatMap(x=>[['Língua Portuguesa',x.lp],['Matemática',x.mt]].map(([c,v])=>`<article><small>${esc(x.anoEscolar)} · ${esc(c)}</small><b>${fmt(v,2)}</b></article>`)).join('')}</div></div></div>${meta?`<div class="panel targets"><div class="ptitle">Metas 2026 da unidade</div><div class="targetgrid">${[['2º · LP',meta.meta2LP,100,'#29a7d0'],['2º · MT',meta.meta2MT,100,'#238b70'],['4º · IDERio',meta.meta4IDERio,8,'#1680b7'],['5º · IDERio',meta.meta5IDERio,8,'#1680b7'],['8º · IDERio',meta.meta8IDERio,8,'#6d64d8'],['9º · IDERio',meta.meta9IDERio,8,'#6d64d8']].filter(x=>finite(x[1])).map(x=>hbar(x[0],x[1],x[2],x[3],x[2]===100?'%':'')).join('')}</div></div>`:''}${footer('IDEB 2025 oficial · INEP/MEC. Metas exibidas somente quando cadastradas na ferramenta.')}</section>`;}
function adrPairs(rows,comps){const groups=new Map();rows.filter(x=>comps.includes(x.componente)).forEach(x=>{const k=`${x.ano}|${x.componente}`;if(!groups.has(k))groups.set(k,{ano:x.ano,comp:x.componente,stages:{}});groups.get(k).stages[x.adr]=x});return [...groups.values()].sort((a,b)=>gradeNum(a.ano)-gradeNum(b.ano)||a.comp.localeCompare(b.comp));}
function adrCard(g){const metric=['LP','MT'].includes(g.comp)?'adequado':'acerto',editions=['ADR 1','ADR 2','ADR 3'],values=editions.map(ed=>num(g.stages[ed]?.[metric]));const delta=(a,b)=>finite(values[a])&&finite(values[b])?values[b]-values[a]:null;return `<article class="adrcard"><div class="adrtop"><b>${esc(g.ano)} · ${esc(compLabel(g.comp))}</b></div>${editions.map((ed,i)=>`<div class="pairbar"><span>${ed}</span><div class="track"><i style="width:${finite(values[i])?clamp(values[i]):0}%;background:${i===0?'#aab8c4':g.comp==='MT'?'#238b70':'#1680b7'}"></i></div><b>${pct(values[i],0)}</b></div>`).join('')}<small>${[[0,1],[1,2]].map(([a,b])=>{const d=delta(a,b);return `${editions[a]}→${editions[b]}: ${finite(d)?(d>=0?'+':'')+fmt(d,0)+' p.p.':'—'}`;}).join(' · ')}</small></article>`;}
function adrPage(data,no,science=false,part=0){const comps=science?['CN','História','Geografia','CH']:['LP','MT'];const pairs=adrPairs(data.adr,comps).slice(part*6,part*6+6);if(!pairs.length)return'';const title=science?'ADR - Ciências Humanas e da Natureza':'ADR - Língua Portuguesa e Matemática';return `<section class="page">${pageTop(science?'04 · ADRs · OUTROS COMPONENTES':'03 · ADRs · LP E MT',title,data.record.unidade,no)}<div class="adrgrid">${pairs.map(adrCard).join('')}</div>${footer(science?'Percentual de acerto total · ADR 1 → ADR 2 → ADR 3.':'Percentual de estudantes no nível Adequado · ADR 1 → ADR 2 → ADR 3. Dados por habilidade da ADR 3 ainda não disponíveis.')}</section>`;}
function simPage(data,no){if(!data.sim.length)return'';const rows=[...data.sim].sort((a,b)=>gradeNum(a.anoEscolar)-gradeNum(b.anoEscolar)||String(a.componente).localeCompare(String(b.componente)));return `<section class="page">${pageTop('05 · AVALIAÇÃO SOMATIVA','Simulado 2026',data.record.unidade,no)}<div class="simgrid">${rows.map(x=>{const val=x.anoEscolar==='2º ano'?(x.componente==='LP'?(x.alfabetizacaoPct??x.adqAv):x.adqAv):(x.notaPadronizada??x.principal);const label=x.anoEscolar==='2º ano'?(x.componente==='LP'?'Alfabetizados':'Adequado + Avançado'):'Nota Padronizada';return `<article class="simcard ${x.componente==='MT'?'green':''}"><header><b>${esc(x.anoEscolar)} · ${esc(compLabel(x.componente))}</b><span>${esc(label)}</span></header><strong>${x.anoEscolar==='2º ano'?pct(val,1):fmt(val,1)}</strong><div class="micro">${finite(x.participacaoPct)?`Participação ${pct(x.participacaoPct,0)}`:''}${finite(x.avaliados)?` · ${fmt0(x.avaliados)} avaliados`:''}</div>${x.anoEscolar==='2º ano'&&x.componente==='MT'?'':stack(x)}</article>`}).join('')}</div>${footer('Simulado 2026 · resultados disponíveis para a unidade.')}</section>`;}
function provaPage(data,no){if(!data.prova.length)return'';const rows=[...data.prova].sort((a,b)=>gradeNum(a.anoEscolar)-gradeNum(b.anoEscolar)||String(a.componente).localeCompare(String(b.componente)));return `<section class="page">${pageTop('06 · RESULTADOS POR ANO E COMPONENTE','Prova Rio 2025',data.record.unidade,no)}<div class="prgrid">${rows.map(x=>`<article class="prcard"><div class="prhead"><b>${esc(x.anoEscolar)} · ${esc(compLabel(x.componente))}</b><strong>${pct(x.adqAv??x.principal,0)}</strong></div>${stack(x)}<div class="micro">${finite(x.avaliados)&&finite(x.previstos)?`${fmt0(x.avaliados)}/${fmt0(x.previstos)} avaliados`:''}</div></article>`).join('')}</div>${footer('Prova Rio 2025 · distribuição por níveis de desempenho.')}</section>`;}
function saebReference(grade,comp){
  const year=grade===2?'2':grade===4?'5':grade===8?'9':'';
  if(!year||!['LP','MT'].includes(comp))return null;
  // As mesmas réguas adotadas pelo Simulado: 2º, 5º (referência do 4º) e 9º (referência do 8º).
  const canonical=window.__GRA_V352_SAEB__?.data?.[year]?.[comp];
  if(canonical?.levels?.length)return {year,source:canonical.source,levels:canonical.levels};
  // Fallback fiel aos intervalos cadastrados na régua, caso o módulo de habilidades ainda não tenha carregado.
  const base=year==='2'?650:year==='5'?125:200;
  const max=year==='2'?(comp==='LP'?8:9):year==='5'?(comp==='LP'?9:10):(comp==='LP'?8:9);
  const levels=Array.from({length:max+1},(_,k)=>{
    const low=base+(k-1)*25,high=base+k*25;
    return {k:String(k),name:k===0&&year==='2'?'Nível Abaixo de 1':`Nível ${k}`,
      range:k===0?`Desempenho menor que ${base}`:k===max?`Desempenho maior ou igual a ${low}`:`Desempenho maior ou igual a ${low} e menor que ${high}`};
  });
  return {year,source:`Inep — Escala de Proficiência SAEB do ${year}º ano · ${comp==='LP'?'Língua Portuguesa':'Matemática'}.`,levels};
}
function saebBandRange(level,next){
  const str=String(level?.range||'');
  const lower=str.match(/maior ou igual a\s+(\d+)/i),upper=str.match(/menor que\s+(\d+)/i);
  if(lower){
    const low=Number(lower[1]),following=String(next?.range||'').match(/maior ou igual a\s+(\d+)/i);
    const high=upper?Number(upper[1]):following?Number(following[1]):null;
    return high!==null&&high>low?`${low}–${high-1}`:`≥${low}`;
  }
  return upper?`<${upper[1]}`:str;
}
function saebLevelKey(label){
  const s=String(label??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  if(/abaixo/.test(s)||/^(?:nivel|n)\s*0\b/.test(s))return '0';
  const m=s.match(/(?:nivel|n)\s*(\d{1,2})\b/)||s.match(/^(\d{1,2})$/);
  return m?String(Number(m[1])):'';
}
function saebDistribution(row){
  const map=new Map(),records=Array.isArray(row?.niveis)?row.niveis:[];
  for(const raw of records){
    const label=Array.isArray(raw)?raw[0]:raw?.nivel??raw?.nivelDesempenho??raw?.level??raw?.label;
    const k=saebLevelKey(label);
    if(!k)continue;
    const count=Array.isArray(raw)?raw[1]:raw?.alunos??raw?.quantidade??raw?.count??raw?.total;
    const percent=Array.isArray(raw)?raw[2]:raw?.percentual??raw?.porcentagem??raw?.pct??raw?.percent;
    if(!finite(count)&&!finite(percent))continue;
    map.set(k,{count:finite(count)?Number(count):null,percent:finite(percent)?Number(percent):null});
  }
  return map;
}
function saebRuler(data,grade,comp){
  const row=data.sim.find(x=>gradeNum(x.anoEscolar)===grade&&x.componente===comp);
  const scale=saebReference(grade,comp);
  if(!scale)return '';
  const dist=saebDistribution(row),hasDistribution=dist.size>0;
  const levels=scale.levels;
  const evaluated=finite(row?.avaliados)?Number(row.avaliados):null;
  const proficiency=finite(row?.proficiencia)?` · proficiência média ${fmt(row.proficiencia,0)}`:'';
  const head=`${compLabel(comp)} · escala do ${scale.year}º ano`;
  const grid=levels.map((level,i)=>{
    const hit=dist.get(String(level.k)),count=hit?.count,share=hit?.percent;
    const percentage=finite(share)?share:(finite(count)&&evaluated>0?count/evaluated*100:null);
    const label=level.k==='0'&&scale.year==='2'?'Abaixo N1':`N${level.k}`;
    return `<article class="saeb-ruler-level"><b>${esc(label)}</b><small>${esc(saebBandRange(level,levels[i+1]))}</small>${finite(count)?`<strong>${fmt0(count)}</strong>`:''}${finite(percentage)?`<span>${pct(percentage,1)}</span>`:''}</article>`;
  }).join('');
  const note=hasDistribution?`${finite(evaluated)?`${fmt0(evaluated)} estudantes avaliados`:''}${proficiency}`:'Distribuição de estudantes por nível não disponível nesta avaliação.';
  return `<section class="saeb-ruler-panel"><div class="saeb-ruler-title"><h3>${esc(head)}</h3><span>${esc(note)}</span></div><div class="saeb-ruler-grid" style="--saeb-cols:${levels.length}">${grid}</div><p class="saeb-ruler-note">${esc(scale.source)}</p></section>`;
}
function saebPage(data,no,grade){
  const offered=schoolGradeSet(data.context,data.record);
  const simHas=data.sim.some(x=>gradeNum(x.anoEscolar)===grade&&['LP','MT'].includes(x.componente));
  if(offered?!offered.has(grade):!simHas)return '';
  const year=grade===2?'2º':grade===4?'4º':'8º';
  const note=grade===4?'Réguas de referência: SAEB do 5º ano.':grade===8?'Réguas de referência: SAEB do 9º ano.':'Réguas SAEB do 2º ano.';
  return `<section class="page saebpage">${pageTop('ESCALA SAEB · SIMULADO 2026',`${year} ano · Língua Portuguesa e Matemática`,data.record.unidade,no)}<div class="saeb-ruler-list">${saebRuler(data,grade,'LP')}${saebRuler(data,grade,'MT')}</div>${footer(note+' Resultados por nível exibidos somente quando disponíveis.')}</section>`;
}
function reportCss(){return `
@page{size:A4 landscape;margin:0}*{box-sizing:border-box}html,body{margin:0;background:#dfe7ee;font-family:Arial,Helvetica,sans-serif;color:#18324a;-webkit-print-color-adjust:exact;print-color-adjust:exact}.page{width:297mm;height:210mm;padding:10mm 12mm 9mm;background:#f4f8fb;page-break-after:always;position:relative;overflow:hidden}.page:last-of-type{page-break-after:auto}.top{height:20mm;display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid #dce7ef;margin-bottom:6mm}.kicker{font-size:8pt;font-weight:800;letter-spacing:1.4px;color:#29a7d0;margin-bottom:2mm}h1{margin:0;font-size:22pt;line-height:1.05;color:#0b2e4f}.top-right{display:flex;gap:5mm;align-items:center}.unit{font-size:8.5pt;font-weight:700;color:#667788;max-width:38mm;text-align:right}.page-no{width:9mm;height:9mm;border-radius:50%;background:#0b2e4f;color:#fff;display:flex;align-items:center;justify-content:center;font-size:8pt;font-weight:800}.footer{position:absolute;left:12mm;right:12mm;bottom:5mm;border-top:1px solid #dce7ef;padding-top:2mm;display:flex;justify-content:space-between;font-size:6.4pt;color:#718292}.panel{background:#fff;border:1px solid #dce7ef;border-radius:5mm;padding:5mm}.ptitle{font-size:12pt;font-weight:800;color:#0b2e4f;margin-bottom:3mm}.grid2{display:grid;grid-template-columns:1.15fr .85fr;gap:5mm}.tall{height:155mm}.rightcol{display:flex;flex-direction:column;gap:5mm}.rightcol>.panel{flex:1}.bars{display:flex;flex-direction:column;gap:4mm}.bars.compact{gap:2.2mm}.hrow{display:grid;grid-template-columns:28mm 1fr 18mm;gap:3mm;align-items:center;font-size:8pt}.hrow>span{font-weight:700}.track{height:5.5mm;border-radius:99px;background:#eaf0f5;overflow:hidden}.track i{display:block;height:100%;border-radius:99px}.hrow>b{text-align:right;color:#0b2e4f}.kpis{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.kpis article,.metriccards article{background:#f1f7fa;border-radius:4mm;padding:4mm}.kpis span,.metriccards small{display:block;font-size:7pt;color:#667788;text-transform:uppercase;font-weight:800}.kpis b,.metriccards b{display:block;font-size:20pt;color:#0b2e4f;margin-top:1mm}.empty{padding:12mm;text-align:center;color:#718292}.cover{background:linear-gradient(120deg,#06233e,#0b4f78 60%,#087c9c);color:#fff;padding:15mm 16mm}.covergrid{display:grid;grid-template-columns:1.55fr .7fr;align-items:center;min-height:112mm}.cover-kicker{font-size:10pt;font-weight:800;letter-spacing:2px;color:#84d8f0;margin-bottom:5mm}.cover h1{font-size:40pt;color:#fff;margin:0 0 4mm}.cover h2{font-size:24pt;margin:0 0 7mm;color:#bfeafa}.logo{display:flex;justify-content:center}.logo img{width:62mm;height:62mm;object-fit:contain}.badges{display:flex;gap:2mm;flex-wrap:wrap;margin-top:7mm}.badges span,.demo-badge{display:inline-block;border:0;border-radius:99px;background:rgba(255,255,255,.14);padding:2.3mm 5mm;font-size:9pt;font-weight:800}.demo-badge{background:#fff0ba;color:#654900;margin-top:2mm}.covercards{display:grid;grid-template-columns:.7fr .7fr .8fr 1.8fr;gap:4mm}.covercards article{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:4mm;padding:4mm;min-height:27mm}.covercards small,.covercards span{display:block;color:#bfe0ee;font-size:7pt}.covercards b{display:block;color:#fff;font-size:22pt;margin:1.5mm 0}.covercards .wide b{font-size:14pt}.demo-note{position:absolute;left:16mm;bottom:9mm;font-size:8pt;color:#dff4ff}.idebgrid{grid-template-columns:1.05fr .95fr}.ideblist{display:flex;flex-direction:column;gap:8mm;margin-top:5mm}.idebrow{display:grid;grid-template-columns:28mm 1fr 18mm;gap:3mm;align-items:center;font-size:8pt}.idebpair{display:grid;grid-template-columns:1fr 1fr;gap:3mm}.idebmini{height:7mm;background:#eaf0f5;border-radius:2mm;position:relative;overflow:visible}.idebmini>i:not(.target){display:block;height:100%;border-radius:2mm}.idebmini>span{position:absolute;left:2mm;top:1.5mm;font-size:6pt;font-weight:800;color:#4c6274}.idebmini>b{position:absolute;right:2mm;top:1mm;font-size:8pt}.target{position:absolute;top:-1mm;bottom:-1mm;width:1.2mm;background:#238b70;border-radius:1mm}.targetlab{position:absolute;top:8mm;transform:translateX(-50%);font-size:6pt;font-weight:800;color:#238b70;white-space:nowrap}.resultlab{position:absolute;top:1mm;transform:translateX(-50%);font-size:7.5pt;background:#fff;padding:0 1mm;color:#0b2e4f}.delta{font-style:normal;font-weight:900;text-align:right}.pos{color:#1f8a70}.neg{color:#c84a4a}.metriccards{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.targets{margin-top:5mm}.targetgrid{display:grid;grid-template-columns:1fr 1fr;gap:2.2mm 7mm}.adrgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}.adrcard{background:#fff;border:1px solid #dce7ef;border-radius:4mm;padding:4mm;min-height:38mm}.adrtop{display:flex;justify-content:space-between;gap:2mm;margin-bottom:3mm;font-size:8pt}.adrtop em{font-style:normal;font-weight:900}.pairbar{display:grid;grid-template-columns:14mm 1fr 14mm;gap:2mm;align-items:center;font-size:6.8pt;margin:2mm 0}.pairbar>b{text-align:right}.simgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm}.simcard{background:#fff;border:1px solid #dce7ef;border-radius:5mm;padding:5mm;min-height:66mm}.simcard header{display:flex;justify-content:space-between;gap:3mm}.simcard header b{font-size:10pt}.simcard header span{font-size:6.8pt;color:#667788;text-align:right}.simcard>strong{display:block;font-size:27pt;color:#1680b7;margin:4mm 0 1mm}.simcard.green>strong{color:#238b70}.micro{font-size:6.8pt;color:#667788;margin-bottom:4mm}.stack{height:8mm;background:#edf2f5;border-radius:2mm;overflow:hidden;display:flex}.stack>i{height:100%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:6pt;font-weight:800;font-style:normal}.stackleg{display:flex;gap:2.5mm;flex-wrap:wrap;margin-top:1.6mm;font-size:6.2pt;color:#667788}.stackleg span{display:flex;align-items:center;gap:1mm}.stackleg i{width:2.5mm;height:2.5mm;border-radius:1mm}.prgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm}.prcard{background:#fff;border:1px solid #dce7ef;border-radius:5mm;padding:5mm;min-height:58mm}.prhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:5mm}.prhead b{font-size:10pt}.prhead strong{font-size:18pt;color:#0b2e4f}.saebpage .top{margin-bottom:4mm}
.saeb-ruler-list{display:flex;flex-direction:column;gap:5mm}
.saeb-ruler-panel{background:#fff;border:1px solid #dce7ef;border-radius:4mm;padding:5mm 5mm 4mm;min-height:67mm}
.saeb-ruler-title{display:flex;justify-content:space-between;align-items:baseline;gap:5mm;margin-bottom:4mm}
.saeb-ruler-title h3{font-size:12pt;font-weight:800;margin:0;color:#0b2e4f}
.saeb-ruler-title>span{font-size:7.4pt;color:#5b7389;text-align:right}
.saeb-ruler-grid{display:grid;grid-template-columns:repeat(var(--saeb-cols),minmax(0,1fr));gap:1.5mm;align-items:stretch}
.saeb-ruler-level{min-height:32mm;padding:3mm 1mm;background:#eff5f9;border:1px solid #dce7ef;border-radius:2.5mm;text-align:center;display:flex;flex-direction:column;align-items:center;gap:2mm;justify-content:flex-start}
.saeb-ruler-level b{font-size:8pt;font-weight:850;color:#0b2e4f}
.saeb-ruler-level small{font-size:6.7pt;line-height:1.2;color:#536b80;font-weight:750;white-space:nowrap}
.saeb-ruler-level strong{font-size:17pt;line-height:1.15;color:#1275ad;font-weight:850;margin-top:1mm}
.saeb-ruler-level span{font-size:7pt;font-weight:800;color:#527088}
.saeb-ruler-note{font-size:7pt;color:#627b8d;margin:3mm 0 0;line-height:1.25}.context-page .top{margin-bottom:5mm}.ctx-id-grid{display:grid;grid-template-columns:1.08fr .92fr;gap:5mm;margin-bottom:5mm}.ctx-meta-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm}.ctx-meta-grid article,.ctx-socio-grid article,.ctx-ref-grid article,.ctx-share-grid article,.ctx-kpi-grid article,.ctx-pred{background:#f4f8fb;border:1px solid #e0e9f0;border-radius:3.5mm;padding:3.2mm;min-width:0}.ctx-meta-grid small,.ctx-socio-grid small,.ctx-ref-grid small,.ctx-share-grid small,.ctx-kpi-grid small,.ctx-pred small{display:block;font-size:6.4pt;text-transform:uppercase;letter-spacing:.35px;color:#667788;font-weight:800}.ctx-meta-grid b{display:block;font-size:9pt;color:#0b2e4f;margin-top:1mm;overflow-wrap:anywhere}.ctx-kpi-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:3mm}.ctx-kpi-grid b{display:block;font-size:19pt;color:#0b2e4f;margin-top:1mm}.ctx-kpi-grid span,.ctx-share-grid span{display:block;font-size:6.4pt;color:#667788;margin-top:.7mm;line-height:1.25}.ctx-share-grid{display:grid;grid-template-columns:1fr 1fr;gap:3mm;margin-top:3mm}.ctx-share-grid b{display:block;font-size:14pt;color:#1680b7;margin-top:1mm}.ctx-years-panel{min-height:72mm}.ctx-years-grid{display:grid;grid-template-columns:repeat(9,1fr);gap:2.2mm}.ctx-years-grid article{background:#f3f7fa;border:1px solid #e0e8ee;border-radius:3mm;padding:3mm 2mm;text-align:center}.ctx-years-grid article>b{display:block;font-size:8pt;color:#0b2e4f}.ctx-years-grid strong{display:block;font-size:18pt;color:#1680b7;margin:1mm 0}.ctx-years-grid span{display:block;font-size:6.2pt;color:#667788}.ctx-years-grid em{display:block;font-style:normal;font-size:7pt;font-weight:800;color:#23536d;margin-top:1.4mm}.ctx-two{display:grid;grid-template-columns:1fr 1fr;gap:5mm;margin-bottom:5mm}.ctx-two>.panel{min-height:76mm}.ctx-segment{border:1px solid #e3ebf1;border-radius:3mm;padding:3.5mm;margin-top:3mm}.ctx-segment h3,.ctx-ir-split h3{font-size:8.5pt;margin:0 0 2.5mm;color:#0b2e4f}.ctx-chips{display:flex;flex-wrap:wrap;gap:2mm}.ctx-chip{display:inline-flex;align-items:center;padding:2mm 2.8mm;border-radius:99px;background:#eef7fb;border:1px solid #d6e7f1;font-size:7pt;font-weight:800;color:#24516f}.ctx-chip.ok{background:#eef9f5;border-color:#d0eadf;color:#176b4e}.ctx-chip.warn{background:#fff7ea;border-color:#f1dfbb;color:#895900}.ctx-chip.bad{background:#fff0f0;border-color:#efcece;color:#9b3838}.ctx-muted,.ctx-empty{font-size:7pt;color:#718292}.ctx-condition{align-content:flex-start;min-height:29mm}.ctx-ref-grid{display:grid;grid-template-columns:1fr 1fr;gap:3mm;margin-top:5mm}.ctx-ref-grid b{display:block;font-size:8.2pt;color:#0b2e4f;margin-top:1mm}.ctx-socio-panel{min-height:52mm}.ctx-socio-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}.ctx-socio-grid b{display:block;font-size:20pt;color:#0b2e4f;margin-top:2mm}.ctx-indicators>.panel{min-height:118mm}.ctx-ir-split{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.ctx-ir-split>div{background:#f8fbfd;border:1px solid #e3ebf1;border-radius:3.5mm;padding:4mm}.ctx-ir-row{display:grid;grid-template-columns:16mm 1fr 17mm;gap:2mm;align-items:center;margin:4mm 0}.ctx-ir-row span{font-size:7pt;color:#667788}.ctx-ir-track{height:5mm;background:#e8eff5;border-radius:99px;overflow:hidden}.ctx-ir-track i{display:block;height:100%;background:#1680b7;border-radius:99px}.ctx-ir-row b{text-align:right;font-size:7.4pt;color:#0b2e4f}.ctx-pred-grid{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.ctx-pred b{display:block;font-size:24pt;color:#0b2e4f;margin:2mm 0 1mm}.ctx-pred span{display:block;font-size:6.5pt;color:#667788;line-height:1.25}.ctx-pred em{display:block;font-style:normal;font-size:6.6pt;color:#23536d;font-weight:800;margin-top:3mm}.ctx-smallnote{margin-top:5mm;padding:3mm;border-radius:3mm;background:#f4f8fb;font-size:6.6pt;line-height:1.35;color:#667788}.screenbar{position:fixed;right:18px;top:18px;z-index:9999;display:flex;gap:8px}.screenbar button{border:0;border-radius:10px;padding:10px 14px;background:#12385d;color:#fff;font-weight:800;cursor:pointer}@media print{.screenbar{display:none}body{background:#fff}}
`;}
function buildReportHtml(data){
 const logo=assetUrl('assets/gra_loading_wheel.png');let no=1;const pages=[coverPage(data,logo)];if(data.context){pages.push(contextIdentityPage(data,++no),contextOperationsPage(data,++no),contextIndicatorsPage(data,++no));}const add=fn=>{const h=fn(data,++no);if(h)pages.push(h);else no--;};add(idebPage);add((d,n)=>adrPage(d,n,false));add((d,n)=>adrPage(d,n,false,1));add((d,n)=>adrPage(d,n,true));add((d,n)=>adrPage(d,n,true,1));add(simPage);add(provaPage);[2,4,8].forEach(year=>add((d,n)=>saebPage(d,n,year)));
 const title=`Dossiê - ${data.record.unidade}${data.demo?' - DADOS FICTÍCIOS':''}`;
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${reportCss()}</style></head><body><div class="screenbar"><button id="dossierPdfBtn" type="button">Salvar em PDF</button></div>${pages.join('')}</body></html>`;
}
function bindReportControls(win){
 if(!win||win.closed)return false;
 const doc=win.document,btn=doc.getElementById('dossierPdfBtn');
 if(!btn)return false;
 if(btn.dataset.v416Bound==='1')return true;
 btn.dataset.v416Bound='1';
 btn.addEventListener('click',function(e){
  e.preventDefault();e.stopPropagation();
  try{
   win.focus();
   win.print();
  }catch(err){
   console.error('v416 Dossiê PDF',err);
   toast('Não foi possível abrir a janela para salvar o PDF. Tente Ctrl+P dentro do Dossiê.');
  }
 },false);
 doc.documentElement.dataset.dossierReady='1';
 return true;
}
function loadingHtml(name,logo){return `<!doctype html><html><head><meta charset="utf-8"><title>Gerando Dossiê</title><style>body{margin:0;font-family:Arial;background:#f4f8fb;color:#12385d;display:grid;place-items:center;height:100vh}.box{text-align:center}.wheel{width:95px;height:95px;object-fit:contain;animation:spin 1.4s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}h1{font-size:22px;margin:18px 0 6px}p{color:#667788}</style></head><body><div class="box"><img class="wheel" src="${esc(logo)}"><h1>Preparando o Dossiê</h1><p>${esc(name||'Unidade selecionada')}</p></div></body></html>`;}
async function generate(explicitName,opts={}){
 if(state.generating&&!opts.test)return null;const selected=resolveSelection(explicitName);if(!selected){toast('Selecione uma escola antes de gerar o Dossiê.');return null;}
 const record=selected.record;let win=null;const logo=assetUrl('assets/gra_loading_wheel.png');
 if(opts.open!==false){win=window.open('','_blank');if(!win){toast('O navegador bloqueou a abertura do Dossiê. Permita pop-ups para esta página.');return null;}win.document.open();win.document.write(loadingHtml(record.unidade,logo));win.document.close();}
 state.generating=true;const t0=performance.now();try{const data=await collect(record,selected.demo);const t1=performance.now();const html=buildReportHtml(data);const t2=performance.now();state.lastTiming={school:record.unidade,collectMs:Math.round(t1-t0),buildMs:Math.round(t2-t1),totalMs:Math.round(t2-t0),pages:(html.match(/<section class="page(?: |")/g)||[]).length};state.lastSchool=record.unidade;if(win){win.document.open();win.document.write(html);win.document.close();bindReportControls(win);}return {data,html,timing:state.lastTiming};}catch(e){console.error('v416 Dossiê',e);if(win){win.document.open();win.document.write(`<h2 style="font-family:Arial;color:#a33">Não foi possível gerar o Dossiê.</h2><pre>${esc(e?.message||e)}</pre>`);win.document.close();}toast('Não foi possível gerar o Dossiê desta escola.');return null;}finally{state.generating=false;}
}
function installDemoSearch(){
 const input=$('globalSearch'),panel=$('globalSearchPanel');if(!input||!panel)return;
 const inject=()=>{const q=norm(input.value);if(!q.includes('teste'))return; if(panel.querySelector('[data-v416-demo]'))return;const item=document.createElement('div');item.className='search-result';item.dataset.unidade=DEMO_NAME;item.dataset.v416Demo='1';item.innerHTML=`<b>${DEMO_NAME}</b><span>2ª CRE · unidade fictícia para demonstração</span><div class="meta"><i class="chip">DADOS FICTÍCIOS</i><i class="chip">Dossiê completo</i></div>`;panel.prepend(item);panel.classList.add('open');};
 input.addEventListener('input',()=>setTimeout(inject,0));input.addEventListener('focus',()=>setTimeout(inject,0));new MutationObserver(()=>setTimeout(inject,0)).observe(panel,{childList:true,subtree:true});
 window.addEventListener('click',e=>{const item=e.target?.closest?.('[data-v416-demo]');if(!item)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();input.value=DEMO_NAME;panel.classList.remove('open');window.__GRA_SELECTED_SCHOOL__=DEMO_NAME;toast('E.M. Teste selecionada. Os dados são fictícios e não entram nos resultados oficiais.');},true);
}
function installButton(){const b=$('pdfExportBtn');if(!b)return;b.removeAttribute('onclick');b.setAttribute('aria-label','Gerar Dossiê da escola selecionada');b.title='Gerar Dossiê da escola selecionada';const icon=b.querySelector('.export-action-icon'),lab=b.querySelector('.export-action-label');if(icon)icon.textContent='DOS';if(lab)lab.textContent='Dossiê';b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();generate();},true);
 document.querySelectorAll('[data-action="pdf"]').forEach(x=>x.textContent='Gerar Dossiê da escola selecionada');
 // The mobile menu is authored with the Dossier label; no body-wide observer.
}
function boot(){stamp();installButton();installDemoSearch();setTimeout(stamp,100);setTimeout(stamp,1200);window.__GRA_DASHBOARD26__={version:VERSION,feature:'dynamic-school-dossier'};window.__GRA_V416_DOSSIER__={version:VERSION,generate,collect,buildReportHtml,demoData,resolveSelection,state};}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
