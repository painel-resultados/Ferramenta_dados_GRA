/* Dashboard Definitivo 33 · v441 HF11 · progressão multicurricular ADR (dois gráficos por métrica); componente na grade principal. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();
 const schoolKey=s=>norm(s).replace(/^\d{5,}\s*/,'').replace(/^get\s+/,'').replace(/^e m\s+/,'escola municipal ').replace(/^em\s+/,'escola municipal ').replace(/^c m\s+/,'creche municipal ').trim();
 const num=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
 const compOrder=['LP','MT','CN','Geografia','História','CH'];
 const titles={LP:'Língua Portuguesa',MT:'Matemática',CN:'Ciências da Natureza',Geografia:'Geografia','História':'História',CH:'Ciências Humanas'};
 const colors={'LP':'#1670b8','MT':'#15835b','CN':'#db8621','Geografia':'#8d58c7','História':'#d34b68','CH':'#19a3aa'};
 const ADRS=['ADR 1','ADR 2','ADR 3']; // lista mutável apenas para o intervalo da aba ADR
 const agentPalette=['#12385d','#1c79b8','#1d8f68','#d9861c','#8b5cf6','#ef4444','#0ea5a4','#6366f1','#f59e0b','#10b981','#ec4899','#7c3aed','#14b8a6','#f97316','#64748b'];
 const CRE_LINES='__gra_adr_cre_lines__';
 const crePalette=['#12385d','#1c79b8','#1d8f68','#d9861c','#8b5cf6','#ef4444','#0ea5a4','#6366f1','#c07908','#b6407c','#55748b'];
 const style=`
 #adrProgressAllToolbar{display:none;flex-wrap:wrap;gap:12px;align-items:end;padding:10px 0 2px}
 #adrProgressAllToolbar label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:800;color:#38556b;min-width:180px}
 #adrProgressAllToolbar select{border-radius:9px;border:1px solid #bed4e6;background:#fff;padding:10px 12px;color:#12385d;font-size:14px;font-weight:750;max-width:100%;min-height:42px}
 #adrs.adr-multi-progression #adrProgressAllToolbar{display:none!important}
 #adrs.adr-multi-progression #adrComp{display:none!important}
 /* O filtro de progressão ocupa a coluna que a grade já reservava ao Componente. */
 #adrs .adr-controls .adr-all-comp-inline{display:none!important;min-width:0;width:100%}
 #adrs.adr-multi-progression .adr-controls .adr-all-comp-inline{display:grid!important;order:40}
 #adrs.adr-multi-progression .adr-controls .v222-field-label:has(> #adrComp){display:none!important}
 #adrs .adr-controls #adrProgressAllComp{width:100%;min-width:0;max-width:100%;min-height:42px;border:1px solid #bed4e6;border-radius:10px;background:#fff;padding:9px 12px;color:#12385d;font-size:14px;font-weight:750}
 @media(min-width:1101px){#adrs.adr-multi-progression .adr-controls .adr-all-comp-inline{grid-column:4;grid-row:1}}
 #adrAllChartCard{display:none;margin-top:16px;min-width:0}
 #adrs.adr-multi-progression.adr-multi-all #adrAllChartCard{display:block}
 #adrs.adr-multi-progression.adr-multi-all #adrKpis,#adrs.adr-multi-progression.adr-multi-all #adrCreCompareCard,#adrs.adr-multi-progression.adr-multi-all #adrProgressCard{display:none!important}
 #adrs.adr-multi-progression.adr-multi-all #adrKpis + .grid,#adrs.adr-multi-progression.adr-multi-all #adrSchoolBars{display:none!important}
 #adrs.adr-multi-progression.adr-multi-all #adrSchoolBars{display:none!important}
 #adrs.adr-multi-progression.adr-multi-all #adrSchoolBars{display:none!important}
 #adrs.adr-multi-progression.adr-multi-all .adr-dashboard-grid,#adrs.adr-multi-progression.adr-multi-all #adrSchoolBars{display:none!important}
 #adrs.adr-multi-progression.adr-multi-all #adrTable{display:none!important}
 #adrs.adr-multi-progression.adr-multi-all .adr-all-hide-detail{display:none!important}
 #adrs.adr-multi-progression.adr-multi-all .adr-dashboard-grid + .grid.two-col{display:none!important}
 #adrs.adr-multi-progression.adr-multi-all #adrTable{display:none!important}
 #adrs.adr-multi-progression.adr-multi-all .adr-all-hide-detail{display:none!important}
 #adrAllChartCard h3{font-size:19px;margin:0 0 6px;color:#12385d}
 #adrAllChartSubtitle{color:#526f85;line-height:1.55;font-size:13px;margin:0 0 12px}
 #adrAllChartPlot{background:linear-gradient(180deg,#fff,#fbfdff);border:1px solid #e3edf5;border-radius:12px;padding:10px 8px 2px}
 #adrAllChartPlot svg{display:block;width:100%;height:auto;min-height:240px;max-height:390px}
 /* Duas escalas semanticamente distintas; painéis lado a lado somente quando há ambos os grupos. */
 #adrAllChartPlot.adr-all-split{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;padding:0;background:transparent;border:0}
 #adrAllChartPlot.adr-all-split .adr-all-plot-panel{min-width:0;background:linear-gradient(180deg,#fff,#fbfdff);border:1px solid #e3edf5;border-radius:13px;padding:14px 14px 10px}
 #adrAllChartPlot .adr-all-plot-panel h4{margin:0 0 4px;color:#12385d;font-size:16px;font-weight:850;line-height:1.3}
 #adrAllChartPlot .adr-all-plot-panel .adr-plot-metric{font-size:12px;color:#536f86;line-height:1.5;margin:0 0 10px}
 #adrAllChartPlot.adr-all-split svg{width:100%;height:auto;min-height:0;max-height:none}
 #adrAllChartPlot .adr-plot-legend{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0 0;align-items:center}
 #adrAllChartPlot .adr-plot-legend button{display:inline-flex;align-items:center;gap:7px;border:1px solid #d7e4ee;border-radius:20px;background:white;color:#27485f;padding:7px 10px;font-size:12px;font-weight:800;line-height:1.35;cursor:pointer;max-width:100%;white-space:normal}
 #adrAllChartPlot .adr-plot-legend button[aria-pressed="true"]{border-color:#438abf;background:#edf7ff;box-shadow:0 3px 10px #12385d19}
 #adrAllChartPlot .adr-plot-legend .swatch{display:inline-block;flex-shrink:0;height:11px;width:11px;border-radius:50%}
 #adrAllChartPlot .adr-plot-legend button.adr-all-clear{color:#16628f;border-color:#bcd7e9}
 @media(max-width:980px){#adrAllChartPlot.adr-all-split{grid-template-columns:1fr}#adrAllChartPlot.adr-all-split .adr-all-plot-panel{width:100%}}
 @media(max-width:540px){#adrAllChartPlot.adr-all-split .adr-all-plot-panel{padding:11px 8px}#adrAllChartPlot .adr-all-plot-panel h4{font-size:15px}#adrAllChartPlot .adr-plot-legend button{font-size:11px}}
 #adrAllChartLegend{display:flex;gap:8px;flex-wrap:wrap;margin:15px 0 6px;align-items:center}
 #adrAllChartLegend button{border:1px solid #d7e4ee;border-radius:22px;background:white;color:#27485f;padding:8px 12px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:7px;line-height:1.3}
 #adrAllChartLegend button[aria-pressed="true"]{border-color:#438abf;background:#edf7ff;box-shadow:0 3px 10px #12385d19}
 #adrAllChartLegend .adr-all-clear{color:#16628f;border-color:#bcd7e9}
 #adrAllChartLegend .swatch{display:inline-block;height:11px;width:11px;border-radius:50%;flex-shrink:0}
 #adrAllChartTable{overflow-x:auto;margin-top:15px}
 #adrAllChartTable table{width:100%;border-collapse:collapse;min-width:480px;font-size:12.5px}
 #adrAllChartTable th,#adrAllChartTable td{padding:10px 12px;text-align:center;border-bottom:1px solid #e4edf5;white-space:nowrap}
 #adrAllChartTable th:first-child,#adrAllChartTable td:first-child{text-align:left;font-weight:800}
 #adrAllChartTable tr[data-component]{transition:opacity .15s}
 #adrAllMethod{font-size:12px;line-height:1.6;color:#526c80;margin:14px 0 2px}
 #adrAllMethod strong{color:#244c69}
 #adrAllChartCard .adr-empty{padding:24px;color:#64748b;text-align:center}
 @media(max-width:680px){#adrProgressAllToolbar label{min-width:145px;flex:1}#adrAllChartCard h3{font-size:17px}#adrAllChartLegend button{font-size:11px}}
 `;
 const st=document.createElement('style');st.id='adr-all-style-hf6';st.textContent=style;document.head.appendChild(st);
 let chosen='ALL',chosenLines=new Set();let chosenGroupLines={desempenho:new Set(),acerto:new Set()};let signature='',lastSchool='',lastCre=null;let updating=false,schoolScopeWanted=false,creScopeWanted=false;
 function currentRows(){try{return (typeof ADR_ROWS!=='undefined'&&Array.isArray(ADR_ROWS))?ADR_ROWS:(Array.isArray(window.ADR_ROWS)?window.ADR_ROWS:[])}catch(_){return []}}
 function masterCre(){return Number($('regionalScopeSelect')?.value||0)}
 function currentSchool(rows){
   // A busca digitada tem prioridade sobre a seleção global anterior.
   const q=schoolKey($('adrSearch')?.value||'');
   if(q){
     const hits=rows.filter(r=>schoolKey(r.escola).includes(q));
     return new Set(hits.map(r=>schoolKey(r.escola))).size===1 ? (hits[0]?.escola||'') : '';
   }
   const explicit=schoolKey(window.__GRA_SELECTED_SCHOOL__||'');
   return explicit ? (rows.find(r=>schoolKey(r.escola)===explicit)?.escola||'') : '';
 }
 // O seletor Abrangência original (#adrAgente) é a única fonte de seleção.
 // Opções especiais usam os mesmos filtros Master e dados do controle já existente.
 function syncUnifiedScope(rows){
   const sel=$('adrAgente');if(!sel)return;
   const cre=masterCre(),school=currentSchool(rows);
   const aggregate=[...sel.options].find(o=>o.value==='');
   if(aggregate)aggregate.textContent=cre?`CRE ${String(cre).padStart(2,'0')} — todos os agentes`:'SME — toda a rede';
   // Apenas na progressão e quando um componente é escolhido.
   // O Master continua delimitando o conjunto de CREs comparadas.
   const showCreLines=$('adrMode')?.value==='progressao'&&(!cre||chosen!=='ALL');
   let creOption=sel.querySelector(`option[value="${CRE_LINES}"]`);
   if(cre!==lastCre&&lastCre!==null)creScopeWanted=false;
   if(showCreLines){
     if(!creOption){creOption=document.createElement('option');creOption.value=CRE_LINES;creOption.textContent='CREs';sel.insertBefore(creOption,aggregate||sel.firstChild)}
     if(creScopeWanted)sel.value=CRE_LINES;
   } else if(creOption){
     creScopeWanted=false;const wasSelected=sel.value===CRE_LINES;creOption.remove();if(wasSelected)sel.value='';
   }
   const old=sel.querySelector('option[value="__gra_adr_school__"]');
   if(!school){if(old)old.remove();if(sel.value==='__gra_adr_school__')sel.value='';schoolScopeWanted=false;}
   else{
     let option=old;
     if(!option){option=document.createElement('option');option.value='__gra_adr_school__';sel.insertBefore(option,sel.firstChild)}
     option.textContent=`Escola — ${school}`;
     if(school!==lastSchool)schoolScopeWanted=true;
     if(schoolScopeWanted)sel.value='__gra_adr_school__';
   }
 }
 function scopeState(rows){
   const school=currentSchool(rows),cre=masterCre(),selected=$('adrAgente')?.value||'';
   lastSchool=school;lastCre=cre;
   const scope=school?'Escola':selected===CRE_LINES?'CREs':selected && selected!=='__todas_escolas__'?'Agente':cre?'CRE':'SME';
   return {school,cre,scope,agent:scope==='Agente'?selected:''};
 }
 function baseRows(){
   const ano=$('adrAno')?.value||'',cre=masterCre();
   const priorityOnly=$('adrPriority')?.value==='sim';
   const valid= currentRows().filter(r=>{
     if(r.ano!==ano || !ADRS.includes(r.adr) || !r.componente)return false;
     if(cre&&Number(String(r.regional||'').match(/\d+/)?.[0]||0)!==cre)return false;
     if(typeof window.graMasterAllowsRow==='function'&&!window.graMasterAllowsRow(r))return false;
     if(priorityOnly && typeof window.priorityMatchesContext==='function' && !window.priorityMatchesContext(r.escola,ano,'ADR',r.regional))return false;
     return true;
   });
   return valid;
 }
 function seriesForScope(rows,scope,school,agent='',lpMetric='adequado'){
   if(scope==='Escola' && school)rows=rows.filter(r=>schoolKey(r.escola)===schoolKey(school));
   if(scope==='Agente' && agent)rows=rows.filter(r=>norm(typeof adrRowAgent==='function'?adrRowAgent(r):r.agente)===norm(agent));
   const comps=[...new Set(rows.map(r=>r.componente))].sort((a,b)=>(compOrder.indexOf(a)<0?99:compOrder.indexOf(a))-(compOrder.indexOf(b)<0?99:compOrder.indexOf(b))||String(a).localeCompare(String(b),'pt-BR'));
   return comps.map(comp=>{
     // LP/MT seguem o indicador de desempenho selecionado; outros componentes usam acerto total.
     const metric=['LP','MT'].includes(comp)?(lpMetric==='abaixo'?'abaixo':'adequado'):'acerto';
     const byEdition=new Map();
     const subset=rows.filter(r=>r.componente===comp && num(r[metric])!==null && num(r.avaliados)>0);
     const editions=ADRS.filter(a=>subset.some(r=>r.adr===a));
     const pair=window.adrMainPair?.()||['ADR 1','ADR 4'];
     if(!pair.every(a=>editions.includes(a)))return null;
     // Uma mesma unidade compõe todas as edições válidas desse componente.
     const coverage=new Map();
     subset.forEach(r=>{const k=norm(r.regional)+'|'+schoolKey(r.escola);if(!r.escola)return;if(!coverage.has(k))coverage.set(k,new Set());coverage.get(k).add(r.adr)});
     const paired=new Set([...coverage].filter(([,ed])=>pair.every(a=>ed.has(a))).map(([k])=>k));
     for(const a of ADRS){
       let numerator=0,denominator=0;
       for(const r of subset){if(r.adr!==a||!paired.has(norm(r.regional)+'|'+schoolKey(r.escola)))continue;
         const v=num(r[metric]), w=num(r.avaliados);if(v===null||!(w>0))continue;
         numerator+=v*w;denominator+=w;
       }
       byEdition.set(a,denominator?numerator/denominator:null);
     }
     return {key:comp,label:titles[comp]||comp,metric,values:ADRS.map(a=>byEdition.get(a)),schools:paired.size,color:colors[comp]||'#607d8b'};
   }).filter(s=>s&&s.values.some(v=>v!==null));
 }
 // Comparação regional: uma linha por CRE, na métrica e no componente escolhidos.
 // Em cada CRE, usam-se as MESMAS escolas nas edições em que há indicador válido.
 function seriesForCres(rows,component,metric){
   if(!component||component==='ALL'||!['adequado','abaixo','acerto'].includes(metric))return [];
   const valid=rows.filter(r=>r.componente===component && ADRS.includes(r.adr) && num(r[metric])!==null && num(r.avaliados)>0);
   const cres=[...new Set(valid.map(r=>Number(String(r.regional||'').match(/\d+/)?.[0]||0)))].filter(n=>n>=1&&n<=11).sort((a,b)=>a-b);
   return cres.map(cre=>{
     const subset=valid.filter(r=>Number(String(r.regional||'').match(/\d+/)?.[0]||0)===cre);
     const editions=ADRS.filter(a=>subset.some(r=>r.adr===a));
     const pair=window.adrMainPair?.()||['ADR 1','ADR 4'];
     if(!pair.every(a=>editions.includes(a)))return null;
     const schools=new Map();
     for(const r of subset){if(!r.escola)continue;const k=norm(r.escola);if(!schools.has(k))schools.set(k,new Set());schools.get(k).add(r.adr)}
     const paired=new Set([...schools].filter(([,ed])=>pair.every(a=>ed.has(a))).map(([k])=>k));
     if(!paired.size)return null;
     const values=ADRS.map(a=>{
       if(!editions.includes(a))return null;
       let sum=0,weight=0;
       for(const r of subset){if(r.adr!==a||!paired.has(norm(r.escola)))continue;
         const v=num(r[metric]),w=num(r.avaliados);if(v===null||!(w>0))continue;
         sum+=v*w;weight+=w;
       }
       return weight?sum/weight:null;
     });
     if(values.filter(v=>v!==null).length<2)return null;
     return {key:`CRE ${String(cre).padStart(2,'0')}`,label:`CRE ${String(cre).padStart(2,'0')}`,metric,values,schools:paired.size,color:crePalette[(cre-1)%crePalette.length],cre};
   }).filter(Boolean);
 }
 function fmt(v){return v===null?'—':Number(v).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%'}
 function delta(s){const available=s.values.filter(v=>v!==null);if(available.length<2)return '—';const diff=available.at(-1)-available[0];return (diff>0?'+':'')+diff.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' p.p.'}
 function ensure(){
   if($('adrAllChartCard'))return;
   const filter=$('adrFiltersCard'),anchor=$('adrKpis');if(!filter||!anchor)return;
   const compField=document.createElement('label');compField.className='v222-field-label adr-all-comp-inline';compField.htmlFor='adrProgressAllComp';
   compField.innerHTML='<span>Componente</span><select id="adrProgressAllComp" aria-label="Componente"><option value="ALL">Todos</option></select>';
   const originalComp=$('adrComp'),compSlot=originalComp?.closest('.v222-field-label')||originalComp;
   if(compSlot?.parentElement)compSlot.insertAdjacentElement('beforebegin',compField);
   const card=document.createElement('div');card.id='adrAllChartCard';card.className='card';card.innerHTML='<div class="panel-title"><div><h3 id="adrAllChartTitle">Evolução dos componentes curriculares</h3><p id="adrAllChartSubtitle"></p></div></div><div id="adrAllChartPlot"></div><div id="adrAllChartLegend"></div><div class="table-wrap" id="adrAllChartTable"></div><p id="adrAllMethod"></p>';
   anchor.parentNode.insertBefore(card,anchor);
   [$('adrSchoolBars')?.closest('.grid'),$('adrTable')?.closest('.card')].forEach(x=>x?.classList.add('adr-all-hide-detail'));
   $('adrProgressAllComp').addEventListener('change',()=>{
     chosen=$('adrProgressAllComp').value;chosenLines.clear();
     if(chosen!=='ALL' && $('adrComp').value!==chosen){$('adrComp').value=chosen;$('adrComp').dispatchEvent(new Event('change',{bubbles:true}));}
     else render();
   });
   // O mesmo padrão de legenda funciona tanto no gráfico único quanto em cada painel independente.
   $('adrAllChartCard').addEventListener('click',e=>{
     const b=e.target.closest('button[data-component]');if(!b)return;
     const group=b.closest('[data-adr-group]')?.dataset.adrGroup;
     const active=group&&chosenGroupLines[group]?chosenGroupLines[group]:chosenLines;
     const key=b.dataset.component;
     if(key==='*')active.clear();
     else if(e.shiftKey){if(active.has(key))active.delete(key);else active.add(key)}
     else if(active.size===1&&active.has(key))active.clear();
     else{active.clear();active.add(key)}
     updateVisibility();
   });
 }
 function updateVisibility(){
   const area=$('adrAllChartCard');if(!area)return;
   const visible=(key,group)=>{
     const active=group&&chosenGroupLines[group]?chosenGroupLines[group]:chosenLines;
     return !active.size||active.has(key);
   };
   area.querySelectorAll('g[data-component]').forEach(el=>{el.style.opacity=visible(el.dataset.component,el.closest('[data-adr-group]')?.dataset.adrGroup)?'1':'.10'});
   area.querySelectorAll('tr[data-component]').forEach(el=>{el.style.opacity=visible(el.dataset.component,el.dataset.adrGroup)?'1':'.24'});
   area.querySelectorAll('button[data-component]').forEach(el=>{
     const group=el.closest('[data-adr-group]')?.dataset.adrGroup;
     const active=group&&chosenGroupLines[group]?chosenGroupLines[group]:chosenLines;
     const yes=active.has(el.dataset.component);
     el.setAttribute('aria-pressed',String(yes));el.style.opacity=!active.size||yes?'1':'.55';
   });
 }
 function drawSvg(data,split=false){
   const W=split?550:960,H=350,L=split?65:70,R=split?52:52,T=26,B=58,plotH=H-T-B;
   const X=i=>L+(W-L-R)*(i/(ADRS.length-1)),Y=v=>T+plotH*(1-v/100);
   const grids=[0,20,40,60,80,100].map(v=>`<g><line x1="${L}" y1="${Y(v)}" x2="${W-R}" y2="${Y(v)}" stroke="#e3edf5"/><text x="${L-12}" y="${Y(v)+5}" fill="#6e8191" font-size="15" text-anchor="end">${v}%</text></g>`).join('');
   const labels=ADRS.map((a,i)=>`<text x="${X(i)}" y="${H-18}" text-anchor="middle" fill="#34566f" font-size="17" font-weight="800">${a}</text>`).join('');
   const groups=data.map(s=>{
     const segments=[];let segment=[];
     s.values.forEach((v,i)=>{if(v===null){if(segment.length)segments.push(segment);segment=[]}else segment.push([i,v])});if(segment.length)segments.push(segment);
     const lines=segments.map(points=>points.length>1?`<polyline points="${points.map(([i,v])=>X(i)+','+Y(v)).join(' ')}" stroke="${s.color}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`:'').join('');
     const dots=s.values.map((v,i)=>v===null?'':`<circle cx="${X(i)}" cy="${Y(v)}" r="5.5" fill="${s.color}" stroke="white" stroke-width="2"><title>${esc(s.label)} · ${ADRS[i]}: ${fmt(v)}</title></circle>`).join('');
     return `<g data-component="${esc(s.key)}" class="adr-all-series" style="transition:opacity .15s">${lines}${dots}</g>`;
   }).join('');
   return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Progressão entre ${ADRS.join(' e ')}"><text x="${L}" y="15" font-size="14" fill="#526f86">Percentual (%)</text>${grids}<line x1="${L}" y1="${Y(0)}" x2="${W-R}" y2="${Y(0)}" stroke="#c5d5e4"/>${groups}${labels}</svg>`;
 }
 function legendButtons(data){return (data.length?'<button type="button" data-component="*" class="adr-all-clear">Mostrar todas</button>':'')+data.map(s=>`<button type="button" data-component="${esc(s.key)}" aria-pressed="false"><span class="swatch" style="background:${s.color}"></span>${esc(s.label)}</button>`).join('')}
 function draw(data,sc,mode='components'){
   const title=$('adrAllChartTitle'),sub=$('adrAllChartSubtitle'),plot=$('adrAllChartPlot'),legend=$('adrAllChartLegend'),tab=$('adrAllChartTable'),method=$('adrAllMethod');
   const where=sc.scope==='Escola'?sc.school:sc.scope==='CRE'?`CRE ${String(sc.cre).padStart(2,'0')}`:sc.scope==='Agente'?`Agente: ${sc.agent}`:'Toda a SME';
   const perCre=mode==='cres';
   const componentName=titles[chosen]||chosen;
   const metricName=$('adrMetric')?.selectedOptions?.[0]?.textContent||$('adrMetric')?.value||'';
   title.textContent=perCre?`Evolução das CREs — ${componentName}`:`Progressão das ADRs — ${where}`;
   sub.textContent=perCre?`${$('adrAno').value} · ${metricName} · ${data.length} CRE${data.length===1?'':'s'} com resultados no recorte Master · ${ADRS.join(' → ')}. Clique na legenda para destacar uma linha; use Shift para selecionar várias.`:`${$('adrAno').value} · ${data.length} componente${data.length===1?'':'s'} com resultados · ${ADRS.join(' → ')}. Selecione uma linha na legenda para destacá-la.`;
   const desempenho=data.filter(s=>['LP','MT'].includes(s.key));
   const acerto=data.filter(s=>!['LP','MT'].includes(s.key));
   const split=!perCre&&desempenho.length>0&&acerto.length>0;
   plot.classList.toggle('adr-all-split',split);
   if(split){
     const perfMetric=desempenho[0].metric==='abaixo'?'% Abaixo do Básico':'% Adequado';
     const acertoTitle=acerto.length===3&&['CN','Geografia','História'].every(c=>acerto.some(s=>s.key===c))?'Ciências da Natureza, Geografia e História':acerto.map(s=>s.label).join(', ').replace(/, ([^,]+)$/,' e $1');
     const panels=[{group:'desempenho',heading:'Língua Portuguesa e Matemática',metric:perfMetric,data:desempenho},
                   {group:'acerto',heading:acertoTitle,metric:'% Acerto Total',data:acerto}];
     plot.innerHTML=panels.map(p=>`<section class="adr-all-plot-panel" data-adr-group="${p.group}" aria-label="${esc(p.heading)}: ${esc(p.metric)}"><h4>${esc(p.heading)}</h4><p class="adr-plot-metric">Indicador: <strong>${esc(p.metric)}</strong></p>${drawSvg(p.data,true)}<div class="adr-plot-legend">${legendButtons(p.data)}</div></section>`).join('');
     legend.innerHTML='';legend.style.display='none';
     sub.textContent=`${$('adrAno').value} · ${data.length} componentes · ${ADRS.join(' → ')}. Indicadores separados em dois gráficos; selecione linhas nas respectivas legendas.`;
   }else{
     plot.innerHTML=data.length?drawSvg(data):'<div class="adr-empty">Não há resultados disponíveis para este ano e esta abrangência.</div>';
     legend.innerHTML=legendButtons(data);legend.style.display='';
   }
   tab.innerHTML=data.length?`<table><thead><tr><th>${perCre?'CRE / indicador':'Componente / indicador'}</th>${ADRS.map(s=>`<th>${s}</th>`).join('')}<th>Variação</th><th>Escolas pareadas</th></tr></thead><tbody>${data.map(s=>`<tr data-component="${esc(s.key)}" data-adr-group="${perCre?'':(['LP','MT'].includes(s.key)?'desempenho':'acerto')}"><td><span style="color:${s.color}">●</span> ${esc(s.label)}<div style="font-size:11px;font-weight:500;color:#667e90">${perCre?esc(metricName):(s.metric==='abaixo'?'% Abaixo do Básico':s.metric==='adequado'?'% Adequado':'% Acerto Total')}</div></td>${s.values.map(v=>`<td>${fmt(v)}</td>`).join('')}<td>${delta(s)}</td><td>${s.schools.toLocaleString('pt-BR')}</td></tr>`).join('')}</tbody></table>`:'';
   const perfMetric=desempenho[0]?.metric==='abaixo'?'Abaixo do Básico':'Adequado';
   method.innerHTML=perCre?'<strong>Critério de cálculo:</strong> Cada linha representa uma CRE no componente, ano e indicador selecionados. Em cada regional, somente escolas com o indicador disponível em todas as ADRs comparáveis dessa CRE integram a média. Cada ADR é ponderada pelo número de estudantes avaliados (sem atribuir peso a registros sem avaliados). CREs com menos de duas ADRs comparáveis são omitidas. Ausência de resultado é indicada por “—”, jamais como 0%. A opção respeita o Master e o filtro de prioridade.': `<strong>Critério de cálculo:</strong> LP e Matemática usam o percentual de estudantes no indicador <strong>${perfMetric}</strong> selecionado; Ciências da Natureza, Geografia e História usam o <strong>percentual de acerto total</strong>. São indicadores distintos, ${split?'apresentados em gráficos separados para evitar interpretações equivocadas':'explicitados individualmente'}. Cada componente utiliza as mesmas escolas com informação válida em todas as ADRs disponíveis para ele; o resultado de cada ADR é ponderado pelo número de estudantes avaliados. Ausências aparecem como “—”, nunca como 0%. A tabela explicita a métrica de cada linha.`;
   updateVisibility();
 }

 function seriesForAgents(rows,comp,metric){
   const subset=rows.filter(r=>r.componente===comp);
   const agent=r=>adrRowAgent(r);
   const names=[...new Set(rows.map(agent).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'pt-BR'));
   const pair=adrMainPair(), key=r=>String(`${r.regional||''}|${r.escola||''}`).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
   return names.map((name,i)=>{
     const rs=subset.filter(r=>agent(r)===name), coverage=new Map();
     rs.forEach(r=>{if(!r.escola||!adrHasValue(r[metric]))return;const k=key(r);if(!coverage.has(k))coverage.set(k,new Set());coverage.get(k).add(r.adr)});
     const paired=new Set([...coverage].filter(([,ed])=>pair.every(a=>ed.has(a))).map(([k])=>k));
     const values=ADRS.map(a=>adrWeightAvg(rs.filter(r=>r.adr===a&&paired.has(key(r))&&adrHasValue(r[metric])),metric));
     return {key:name,label:name,color:agentPalette[i%agentPalette.length],metric,values,schools:paired.size};
   }).filter(s=>s.schools&&pair.every(a=>adrHasValue(s.values[ADRS.indexOf(a)])));
 }
 function agentSvg(data){
   const flat=data.flatMap(s=>s.values).filter(v=>v!==null&&Number.isFinite(v));
   const min=Math.max(0,Math.min(...flat)-5),max=Math.min(100,Math.max(...flat)+5);
   const W=760,H=280,L=54,R=28,T=24,B=44;
   const X=i=>L+(W-L-R)*i/Math.max(1,ADRS.length-1),Y=v=>H-B-(H-T-B)*(v-min)/(max-min||1);
   const grid=[0,.25,.5,.75,1].map(t=>{const v=min+(max-min)*t;return `<g><line x1="${L}" y1="${Y(v)}" x2="${W-R}" y2="${Y(v)}" stroke="#e4edf5"/><text x="${L-10}" y="${Y(v)+4}" text-anchor="end" fill="#7b8da0" font-size="11">${fmt(v)}</text></g>`}).join('');
   const lines=data.map((s,i)=>{let segments=[],seg=[];s.values.forEach((v,j)=>{if(v===null){if(seg.length)segments.push(seg);seg=[]}else seg.push(`${X(j)},${Y(v)}`)});if(seg.length)segments.push(seg);
     const paths=segments.map(p=>`<polyline class="adr-progress-line" points="${p.join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${p.join(' ')}" fill="none" stroke="transparent" stroke-width="12" pointer-events="stroke"/>`).join('');
     return `<g class="adr-progress-series" data-progress-idx="${i}" style="cursor:pointer;transition:opacity .18s,filter .18s">${paths}${s.values.map((v,j)=>v===null?'':`<circle cx="${X(j)}" cy="${Y(v)}" r="4.2" fill="${s.color}" stroke="white" stroke-width="1.3"><title>${esc(s.label)} · ${ADRS[j]}: ${fmt(v)}</title></circle>`).join('')}</g>`;
   }).join('');
   return `<svg class="adr-expandable-chart" viewBox="0 0 ${W} ${H}" aria-label="Progressão comparativa">${grid}${lines}${ADRS.map((a,i)=>`<text x="${X(i)}" y="${H-14}" text-anchor="middle" fill="#6c8192" font-size="12">${a}</text>`).join('')}</svg>`;
 }
 function bindAgentPanel(panel,initial=null,expanded=false){
   let selected=initial;
   const apply=()=>{panel.querySelectorAll('.adr-progress-series').forEach(el=>{const yes=el.dataset.progressIdx===selected;el.style.opacity=selected===null||yes?'1':'.13';el.style.filter=yes?'drop-shadow(0 5px 12px rgba(18,56,93,.26))':'none';el.querySelectorAll('.adr-progress-line').forEach(l=>l.setAttribute('stroke-width',yes?'5.2':'2.6'))});panel.querySelectorAll('.adr-progress-legend').forEach(el=>{const yes=el.dataset.progressIdx===selected;el.setAttribute('aria-pressed',String(yes));el.style.background=yes?'#edf7ff':'#fff';el.style.borderColor=yes?'#7fb4d8':'#d8e6f1';el.style.fontWeight=yes?'900':'800';el.style.boxShadow=yes?'0 8px 18px rgba(14,90,145,.13)':'none'})};
   panel.onclick=e=>{const hit=e.target.closest('[data-progress-idx]');if(hit){e.stopPropagation();const k=hit.dataset.progressIdx;selected=k==='*'||k===selected?null:k;apply();return}if(!expanded&&e.target.closest('svg,.adr-agent-expand')){e.stopPropagation();const modal=adrEnsureProgressModal(),body=modal.querySelector('.adr-progress-modal-body');body.innerHTML=panel.innerHTML;bindAgentPanel(body,selected,true);modal.classList.add('open')}};apply();
 }
 function drawAgents(rows,sc,metric){
   const regional=sc.scope==='CREs';
   const comps=[...new Set(rows.map(r=>r.componente))].sort((a,b)=>compOrder.indexOf(a)-compOrder.indexOf(b));
   const panels=comps.filter(c=>chosen==='ALL'||c===chosen).map(c=>{const m=['LP','MT'].includes(c)?metric:'acerto';return {c,m,data:regional?seriesForCres(rows,c,m):seriesForAgents(rows,c,m)}});
   const plot=$('adrAllChartPlot');plot.classList.toggle('adr-all-split',panels.length>1);
   $('adrAllChartTitle').textContent=regional?'Progressão por CRE — SME':`Progressão por agente — CRE ${String(sc.cre).padStart(2,'0')}`;
   $('adrAllChartSubtitle').textContent=`${$('adrAno').value} · ${ADRS.join(' → ')}. Clique na linha ou legenda para destacar; clique no fundo do gráfico para expandir.`;
   plot.innerHTML=panels.map(p=>`<section class="adr-all-plot-panel adr-agent-panel"><h4>${esc(titles[p.c]||p.c)}</h4><p class="adr-plot-metric">Indicador: <strong>${esc(adrMetricLabel(p.m))}</strong></p>${p.data.length?agentSvg(p.data)+'<div class="adr-plot-legend"><button class="adr-progress-legend" data-progress-idx="*">Mostrar todas</button>'+p.data.map((s,i)=>`<button class="adr-progress-legend" data-progress-idx="${i}"><span class="swatch" style="background:${s.color}"></span>${esc(s.label)}</button>`).join('')+'</div><button type="button" class="adr-agent-expand" style="margin-top:8px">Expandir gráfico</button>':'<div class="adr-empty">Sem resultados pareados neste intervalo.</div>'}</section>`).join('')||'<div class="adr-empty">Sem componentes disponíveis.</div>';
   plot.querySelectorAll('.adr-agent-panel').forEach(p=>bindAgentPanel(p));
   $('adrAllChartLegend').innerHTML='';$('adrAllChartLegend').style.display='none';
   $('adrAllChartTable').innerHTML=`<table><thead><tr><th>Componente / ${regional?'CRE':'agente'}</th>${ADRS.map(a=>`<th>${a}</th>`).join('')}<th>Variação</th><th>Escolas pareadas</th></tr></thead><tbody>${panels.flatMap(p=>p.data.map(s=>`<tr><td>${esc(p.c)} · ${esc(s.label)}</td>${s.values.map(v=>`<td>${fmt(v)}</td>`).join('')}<td>${delta(s)}</td><td>${s.schools}</td></tr>`)).join('')}</tbody></table>`;
   $('adrAllMethod').textContent=`Cada linha representa o conjunto de escolas ${regional?'da CRE':'do agente'} pareadas nas ADRs inicial e final do intervalo, usando a mesma média ponderada da progressão individual. Componentes sem indicador de desempenho usam acerto total. Ausência não equivale a zero.`;
 }

 function render(){
   if(updating)return;
   ensure();const section=$('adrs');if(!section||!$('adrMode'))return;
   const progress=$('adrMode').value==='progressao';
   const code=$('adrEvolucao')?.value||'14';
   ADRS.splice(0,ADRS.length,...(window.adrEditionsForInterval(code)));
   section.classList.toggle('adr-multi-progression',progress);
   const requestedCreLines=$('adrAgente')?.value===CRE_LINES;
   section.classList.toggle('adr-multi-all',progress&&(chosen==='ALL'||requestedCreLines&&chosen!=='ALL'));
   if(!progress)return;
   updating=true;
   try{
     const rows=baseRows();syncUnifiedScope(rows);const sc=scopeState(rows);
     const comps=[...new Set(rows.map(r=>r.componente))].sort((a,b)=>(compOrder.indexOf(a)<0?99:compOrder.indexOf(a))-(compOrder.indexOf(b)<0?99:compOrder.indexOf(b))||String(a).localeCompare(String(b),'pt-BR'));
     const compSel=$('adrProgressAllComp');
     if(chosen!=='ALL'&&!comps.includes(chosen))chosen='ALL';
     compSel.innerHTML='<option value="ALL">Todos</option>'+comps.map(c=>`<option value="${esc(c)}">${esc(titles[c]||c)}</option>`).join('');compSel.value=chosen;
     const perCre=sc.scope==='CREs';
     const perSchool=sc.scope==='Escola'&&!!sc.school;
     // A seleção de uma escola sempre usa a série histórica completa, inclusive com um componente isolado.
     section.classList.toggle('adr-multi-all',chosen==='ALL'||perCre||perSchool);
     if(chosen==='ALL'||perCre||perSchool){
       const metric=$('adrMetric')?.value||'adequado';
       const key=[$('adrAno')?.value,sc.scope,sc.school,sc.cre,sc.agent,$('adrPriority')?.value,$('adrEvolucao')?.value,metric,chosen,rows.length].join('|');if(signature!==key){chosenLines.clear();chosenGroupLines.desempenho.clear();chosenGroupLines.acerto.clear();signature=key}
       if(perCre||(chosen==='ALL'&&sc.scope==='CRE'&&sc.cre===2&&($('adrAgente')?.value||'')==='')){const qRaw=$('adrSearch')?.value||'',q=norm(qRaw);const filtered=q?rows.filter(r=>norm(`${r.escola} ${r.regional} ${adrRowAgent(r)} ${adrRowTerritorio(r)} ${r.adr} ${r.ano} ${r.componente} ${r.fonte} ${prioritySearchText(r.escola,r.regional)}`).includes(q)):rows;drawAgents(filtered,sc,metric);return;}
       draw(perCre?seriesForCres(rows,chosen,metric):seriesForScope(rows,sc.scope,sc.school,sc.agent,metric).filter(x=>chosen==='ALL'||x.key===chosen),sc,perCre?'cres':'components');
     }
   }catch(e){console.error('[ADR componentes HF6] Falha ao renderizar',e);const card=$('adrAllChartPlot');if(card)card.innerHTML='<div class="adr-empty">Não foi possível gerar a comparação. Verifique o recorte selecionado.</div>'}
   finally{updating=false}
 }
 function boot(){
   ensure();
   const previous=window.renderADRs;
   if(typeof previous==='function'&&!previous.__graAdrAll){
     const fn=function(){const out=previous.apply(this,arguments);render();return out};fn.__graAdrAll=true;window.renderADRs=fn;try{renderADRs=fn}catch(_){ }
   }
   // Captura a escolha ANTES do renderizador original da aba ADR.
   document.addEventListener('change',e=>{if(e.target?.id==='adrAgente'){schoolScopeWanted=e.target.value==='__gra_adr_school__';creScopeWanted=e.target.value===CRE_LINES;}},true);
   const relevant=['adrMode','adrAno','adrComp','adrMetric','adrEvolucao','adrAgente','adrPriority','adrSearch','regionalScopeSelect'];
   document.addEventListener('change',e=>{if(relevant.includes(e.target?.id)){if(e.target?.id==='adrMode'&&e.target.value==='progressao'){chosen='ALL';chosenLines.clear();chosenGroupLines.desempenho.clear();chosenGroupLines.acerto.clear();}setTimeout(render,45)}},true);
   let searchTimer=0;document.addEventListener('input',e=>{if(e.target?.id==='adrSearch'){clearTimeout(searchTimer);searchTimer=setTimeout(render,140)}},true);
   document.addEventListener('click',e=>{if(e.target.closest?.('button[data-section="adrs"]'))setTimeout(render,140)},true);
   setTimeout(render,250);
   window.__GRA_ADR_ALL_COMPONENTS__={version:'v448-HF-CRES-MULTI',render,seriesForAgents,seriesForScope,seriesForCres,baseRows,scopeState,get selected(){return chosen}};
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
