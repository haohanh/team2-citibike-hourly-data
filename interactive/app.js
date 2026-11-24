const D=window.PROJECT_DATA,Q=window.Q_SENSITIVITY,N=D.stations.length,$=id=>document.getElementById(id);
const state={selected:new Set(),focus:null,focusSide:0,hover:null,changed:[],labelsA:[],labelsB:[],activeProfile:null,metricFocus:null,metricHover:null};
const profileColors=['#2166ac','#b2182b','#67a9cf','#ef8a62'];
const palette=d3.quantize(d3.interpolateRainbow,32),color=x=>palette[(x-1)%palette.length];
const periodLabel=p=>p==='pooled'?'2023–2025 pooled':p.startsWith('month')?new Date(2025,+p.slice(-2)-1,1).toLocaleString('en',{month:'long'}):p[0].toUpperCase()+p.slice(1);
['ka','kb'].forEach(id=>D.k_values.forEach(k=>$(id).add(new Option(`K = ${k}`,k))));$('ka').value=25;$('kb').value=26;
['pa','pb'].forEach(id=>D.periods.forEach(p=>$(id).add(new Option(periodLabel(p),p))));
['qa','qb'].forEach(id=>{Q.q_values.forEach(q=>$(id).add(new Option(`q = ${q}`,q)));$(id).value=7});
function viewSpec(v){const side=v?'b':'a',k=+$('k'+side).value,period=$('p'+side).value,q=+$('q'+side).value;return {k,period,q,key:q===7?`${period}_${k}`:`q${q}_pooled_26`}}
function viewLabels(v){const s=viewSpec(v);return s.q===7?D.labels[s.key]:Q.labels[s.q]}
// Display spacing only: station coordinates and analytical membership stay fixed.
const stationUnitPoints=D.stations.map(s=>L.CRS.EPSG3857.latLngToPoint(L.latLng(s.lat,s.lng),0));
const nearestUnitGaps=stationUnitPoints.map((p,i)=>{
 let distance2=Infinity;
 stationUnitPoints.forEach((other,j)=>{if(i!==j){const dx=p.x-other.x,dy=p.y-other.y;distance2=Math.min(distance2,dx*dx+dy*dy)}});
 return Math.sqrt(distance2);
});
let maps=[],markers=[[],[]],overlays=[null,null],communityLayers=[null,null],communityKeys=['',''],sync=false;
for(let v=0;v<2;v++){
 // One canvas handles hit testing for areas and stations. Separate full-size
 // canvases let the upper station canvas swallow clicks on empty area fills.
 const map=L.map(v?'mapB':'mapA',{preferCanvas:true,renderer:L.canvas({padding:.3,tolerance:2})}).setView([40.744,-73.976],11);maps.push(map);
 const gray=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',{maxZoom:20,maxNativeZoom:16,attribution:'Tiles © Esri — Esri, HERE, Garmin, OpenStreetMap contributors'}).addTo(map);
 const osm=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'});
 L.control.layers({'Esri Light Gray':gray,'OpenStreetMap':osm},null,{position:'bottomleft'}).addTo(map);
 D.stations.forEach((s,i)=>{const m=L.circleMarker([s.lat,s.lng],{radius:3,weight:.6,fillOpacity:.85}).addTo(map);m.bindTooltip(s.station);m.on('click',()=>selectStation(i,v));m.on('mouseover',()=>{state.hover=i;highlightEmbedding()});m.on('mouseout',()=>{state.hover=null;highlightEmbedding()});markers[v].push(m)});
 map.on('move',()=>{if(sync)return;sync=true;maps[1-v].setView(map.getCenter(),map.getZoom(),{animate:false,reset:true});sync=false});
 map.on('zoomend',()=>refreshMarkers(v));
}
const bounds=L.latLngBounds(D.stations.map(s=>[s.lat,s.lng]));maps.forEach(m=>m.fitBounds(bounds.pad(.025)));
function hungarian(cost){const n=cost.length,u=Array(n+1).fill(0),v=Array(n+1).fill(0),p=Array(n+1).fill(0),way=Array(n+1).fill(0);for(let i=1;i<=n;i++){p[0]=i;let j0=0,minv=Array(n+1).fill(Infinity),used=Array(n+1).fill(false);do{used[j0]=true;let i0=p[j0],delta=Infinity,j1=0;for(let j=1;j<=n;j++)if(!used[j]){let cur=cost[i0-1][j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0}if(minv[j]<delta){delta=minv[j];j1=j}}for(let j=0;j<=n;j++){if(used[j]){u[p[j]]+=delta;v[j]-=delta}else minv[j]-=delta}j0=j1}while(p[j0]!==0);do{let j1=way[j0];p[j0]=p[j1];j0=j1}while(j0)}let out={};for(let j=1;j<=n;j++)out[j-1]=p[j]-1;return out}
function compare(a,b){const aa=[...new Set(a)].sort((a,b)=>a-b),bb=[...new Set(b)].sort((a,b)=>a-b),n=Math.max(aa.length,bb.length),tab=Array.from({length:n},()=>Array(n).fill(0));let ia=new Map(aa.map((x,i)=>[x,i])),ib=new Map(bb.map((x,i)=>[x,i]));a.forEach((x,i)=>tab[ia.get(x)][ib.get(b[i])]++);let match=hungarian(tab.map(r=>r.map(x=>-x))),mapping={};bb.forEach((x,j)=>mapping[x]=aa[match[j]]??(100+j));const changed=a.map((x,i)=>x!==mapping[b[i]]),choose=x=>x*(x-1)/2;let s=0,rs=0,cs=0;tab.forEach(r=>{r.forEach(x=>s+=choose(x));rs+=choose(d3.sum(r))});for(let j=0;j<n;j++)cs+=choose(d3.sum(tab,r=>r[j]));let expect=rs*cs/choose(a.length),max=(rs+cs)/2,ari=(s-expect)/(max-expect);return {changed,ari,tab,aa,bb,mapping}}
function selectStation(i,v){state.focus=i;state.focusSide=v;let labs=v?state.labelsB:state.labelsA;state.selected=new Set($('mode').value==='station'?[i]:labs.map((x,j)=>x===labs[i]?j:-1).filter(x=>x>=0));refreshSelection()}
function updateCommunityBoundaries(){
 for(let v=0;v<2;v++){
  const spec=viewSpec(v),key=spec.key;
  if(communityKeys[v]!==key){
   if(communityLayers[v])maps[v].removeLayer(communityLayers[v]);
   communityLayers[v]=L.geoJSON(spec.q===7?window.COMMUNITY_BOUNDARIES[key]:Q.boundaries[spec.q],{
    renderer:maps[v].options.renderer,
    style:f=>communityStyle(f,v),
    onEachFeature:(f,l)=>{
     l.bindTooltip(`Community C${f.properties.community} · ${f.properties.stations} stations`);
     l.on('click',()=>{if($('mode').value!=='community')return;const lab=v?state.labelsB:state.labelsA;state.focus=null;state.focusSide=v;state.selected=new Set(lab.map((c,i)=>c===f.properties.community?i:-1).filter(i=>i>=0));refreshSelection()});
    }
   });communityKeys[v]=key;
  }
  if($('showCommunities').checked){if(!maps[v].hasLayer(communityLayers[v]))communityLayers[v].addTo(maps[v]);communityLayers[v].bringToBack()}
  else maps[v].removeLayer(communityLayers[v]);
 }
}
function communityStyle(f,v){
 const cid=f.properties.community,mapped=v?state.mapping[cid]:cid;
 const labels=v?state.labelsB:state.labelsA;
 const selected=!state.selected.size||[...state.selected].some(i=>labels[i]===cid);
 return {color:color(mapped),fillColor:color(mapped),weight:selected?2:1,opacity:selected?.9:.25,fillOpacity:state.selected.size?(selected?.18:.025):.12,lineJoin:'round'};
}
function update(){
 ['a','b'].forEach(side=>{const picker=$('q'+side),available=$('k'+side).value==='26'&&$('p'+side).value==='pooled';picker.disabled=!available;picker.title=available?'Geographic nearest neighbors; fixed K=26 sensitivity':'q sensitivity is available for pooled K=26';if(!available)picker.value=7});
 let a=viewLabels(0),b=viewLabels(1);state.labelsA=a;state.labelsB=b;let cmp=compare(a,b);state.changed=cmp.changed;state.mapping=cmp.mapping;state.comparison=cmp;
 [a,b].forEach((lab,v)=>{const spec=viewSpec(v);$(`title${v?'B':'A'}`).textContent=`View ${v?'B':'A'}`;$(`title${v?'B':'A'}`).title=`K=${spec.k} · q=${spec.q} · ${periodLabel(spec.period)}`});
 updateCommunityBoundaries();
 if(state.focus!==null)selectStation(state.focus,state.focusSide);else refreshSelection();drawEmbedding();drawMetrics();drawQMetrics();}
function refreshMarkers(v){
 if(!state.labelsA.length)return;
 const zoom=maps[v].getZoom(),baseRadius=zoom<=11?.7*2**(zoom-11):Math.min(7,2**(zoom-11)),scale=2**zoom;
 markers[v].forEach((m,i)=>{
  const lab=v?state.mapping[state.labelsB[i]]:state.labelsA[i],selected=!state.selected.size||state.selected.has(i),changed=state.changed[i]&&$('changes').checked;
  const radius=Math.max(.2,Math.min(baseRadius*(selected&&state.selected.size?1.2:1),nearestUnitGaps[i]*scale*.4));
  const weight=Math.min(changed?1.5:.8,radius*(changed?.45:.2));
  m.setStyle({fillColor:color(lab),color:changed?'#ff6b00':color(lab),weight,fillOpacity:selected?.88:.12,opacity:selected?1:.25,radius});
 });
}
function refreshSelection(){for(let v=0;v<2;v++)refreshMarkers(v);
 const detail=$('detail');detail.replaceChildren();detail.hidden=state.focus===null;
 if(state.focus!==null){const i=state.focus;[['Station name:',D.stations[i].station],['Community on the left:',`C${state.labelsA[i]}`],['Community on the right:',`C${state.labelsB[i]}`]].forEach(([label,value])=>{const row=document.createElement('div');row.className='station-detail-row';const name=document.createElement('strong');name.textContent=label+' ';row.append(name,document.createTextNode(value));detail.append(row)})}
 communityLayers.forEach((layer,v)=>{if(layer)layer.setStyle(f=>communityStyle(f,v))});highlightEmbedding();drawProfiles();}
let embDots,embeddingZoom,embeddingTransform=d3.zoomIdentity;
function drawEmbedding(){
 const node=$('embedding'),svg=d3.select(node),w=node.clientWidth,h=node.clientHeight,m=24;
 if(!w||!h)return;
 svg.selectAll('*').remove();svg.attr('viewBox',`0 0 ${w} ${h}`);
 const x=d3.scaleLinear().domain(d3.extent(D.embedding,d=>d[0])).nice().range([m,w-m]),y=d3.scaleLinear().domain(d3.extent(D.embedding,d=>d[1])).nice().range([h-m,m]);
 svg.append('defs').append('clipPath').attr('id','embeddingClip').append('rect').attr('width',w).attr('height',h);
 svg.append('rect').attr('width',w).attr('height',h).attr('fill','transparent');
 const plot=svg.append('g').attr('clip-path','url(#embeddingClip)').append('g').attr('transform',embeddingTransform);
 embeddingZoom=d3.zoom().extent([[0,0],[w,h]]).scaleExtent([.5,32]).on('zoom',e=>{embeddingTransform=e.transform;plot.attr('transform',embeddingTransform);highlightEmbedding()});
 svg.call(embeddingZoom).on('dblclick.zoom',null).property('__zoom',embeddingTransform);
 embDots=plot.selectAll('circle').data(D.embedding).join('circle').attr('class','embedding-dot').attr('cx',d=>x(d[0])).attr('cy',d=>y(d[1])).on('click',(e,d)=>{if(!e.defaultPrevented)selectStation(D.embedding.indexOf(d),0)});
 highlightEmbedding();
}
function highlightEmbedding(){if(!embDots)return;const k=embeddingTransform.k;embDots.attr('fill',(d,i)=>color(state.labelsA[i])).attr('opacity',(d,i)=>!state.selected.size||state.selected.has(i)? .85:.10).attr('stroke',(d,i)=>state.hover===i?'#111':state.changed[i]&&$('changes').checked?'#ff6b00':'none').attr('stroke-width',(d,i)=>(state.hover===i?3:1.3)/k).attr('r',(d,i)=>(state.hover===i?6:2.6)/k)}
function drawProfiles(){
 const labs=state.focusSide?state.labelsB:state.labelsA;
 const communities=[...new Set([...state.selected].map(i=>labs[i]))].sort((a,b)=>a-b);
 const context=communities.length?`${communities.map(c=>'C'+c).join(', ')}, View ${state.focusSide?'B':'A'}${state.focus!==null&&$('mode').value==='station'?'; selected station':''}`:'All communities';
 $('profileHeading').textContent=`Daily normalized activity (${context})`;
 const svg=d3.select('#profiles');svg.selectAll('*').remove();
 const w=$('profiles').clientWidth,h=250,m={left:42,right:14,top:15,bottom:30};if(!w)return;
 svg.attr('viewBox',`0 0 ${w} ${h}`);
 const pi=D.periods.indexOf($('pa').value),ids=state.selected.size?[...state.selected]:d3.range(N),prof=d3.range(4).map(b=>d3.range(24).map(hr=>d3.mean(ids,i=>D.profiles[pi][i][b][hr])));
 const x=d3.scaleLinear().domain([0,23]).range([m.left,w-m.right]),y=d3.scaleLinear().domain([0,Math.max(.07,d3.max(prof.flat()))*1.08]).range([h-m.bottom,m.top]);
 svg.append('g').attr('transform',`translate(0,${h-m.bottom})`).call(d3.axisBottom(x).tickValues([0,6,12,18,23]));
 svg.append('g').attr('transform',`translate(${m.left},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d3.format('.0%')));
 const line=d3.line().x((d,i)=>x(i)).y(y),order=d3.range(4).sort((a,b)=>Number(a===state.activeProfile)-Number(b===state.activeProfile));
 order.forEach(i=>{const dimmed=state.activeProfile!==null&&i!==state.activeProfile;svg.append('path').datum(prof[i]).attr('class','profile-line').attr('data-profile',i).attr('d',line).attr('fill','none').attr('stroke',dimmed?'#c8cbd1':profileColors[i]).attr('stroke-width',dimmed?1.6:state.activeProfile===i?3:2).attr('opacity',dimmed?.75:1)});
 document.querySelectorAll('.legend button[data-profile]').forEach(button=>{const i=+button.dataset.profile,dimmed=state.activeProfile!==null&&i!==state.activeProfile;button.setAttribute('aria-pressed',String(state.activeProfile===i));button.classList.toggle('is-dimmed',dimmed);button.querySelector('span').style.background=dimmed?'#c8cbd1':profileColors[i]});
}
let metricLayout;
function pinMetric(point){
 const same=state.metricFocus?.k===point.k&&state.metricFocus?.field===point.field;
 state.metricFocus=same?null:{k:point.k,field:point.field};state.metricHover=null;
 $('kb').value=point.k;update();
}
function showMetricTooltip(){
 const tip=$('metricTooltip'),point=state.metricHover||state.metricFocus;
 if(!metricLayout||!point){tip.hidden=true;d3.selectAll('.temporal-point').attr('stroke','none');return}
 const {data,x,y,w,h}=metricLayout,row=data.find(d=>d.k===point.k);
 const pinned=state.metricFocus?.k===point.k&&state.metricFocus?.field===point.field;
 tip.hidden=false;tip.dataset.pinned=String(pinned);tip.style.borderLeftColor=point.field==='month'?'#296ab1':'#bb4861';
 $('metricTooltipLabel').textContent=point.field==='month'?'Month mean':'Season mean';
 $('metricTooltipValue').textContent=`ARI = ${row[point.field].toFixed(4)}`;
 $('metricTooltipClose').hidden=!pinned;
 tip.style.left=Math.max(4,Math.min(w-180,x(point.k)+12))+'px';
 tip.style.top=Math.max(3,Math.min(h-70,y(row[point.field])+12))+'px';
 d3.selectAll('.temporal-point').attr('stroke',d=>state.metricFocus?.k===d.k&&state.metricFocus?.field===d.field?'#18243b':'none').attr('stroke-width',2);
}
function drawMetrics(){
 const svg=d3.select('#metrics');svg.selectAll('*').remove();
 const w=$('metrics').clientWidth,h=260,m={left:57,right:20,top:28,bottom:43};if(!w)return;
 svg.attr('viewBox',`0 0 ${w} ${h}`);
 const data=D.k_values.map(k=>{const a=D.temporal.filter(d=>d.k===k&&d.kind==='month'),b=D.temporal.filter(d=>d.k===k&&d.kind==='season');return {k,month:d3.mean(a,d=>d.ari),season:d3.mean(b,d=>d.ari)}});
 const x=d3.scaleLinear().domain([23,29]).range([m.left,w-m.right]),y=d3.scaleLinear().domain([d3.min(D.temporal,d=>d.ari)-.01,1]).range([h-m.bottom,m.top]);
 metricLayout={data,x,y,w,h};
 svg.append('g').attr('transform',`translate(0,${h-m.bottom})`).call(d3.axisBottom(x).ticks(7).tickFormat(d3.format('d')));
 svg.append('g').attr('transform',`translate(${m.left},0)`).call(d3.axisLeft(y).ticks(4));
 svg.append('text').attr('class','ari-axis-label').attr('transform','rotate(-90)').attr('x',-(m.top+h-m.bottom)/2).attr('y',m.left-34).attr('text-anchor','middle').attr('fill','currentColor').attr('font-size',13).text('ARI');
 svg.append('text').attr('x',(m.left+w-m.right)/2).attr('y',h-5).attr('text-anchor','middle').attr('fill','currentColor').attr('font-size',13).text('Number of communities (K)');
 ['month','season'].forEach((field,i)=>{
  const col=i?'#bb4861':'#296ab1';
  svg.append('path').datum(data).attr('d',d3.line().x(d=>x(d.k)).y(d=>y(d[field]))).attr('fill','none').attr('stroke',col).attr('stroke-width',2);
  svg.selectAll(`.dots${i}`).data(data.map(d=>({...d,field}))).join('circle').attr('class',`temporal-point dots${i}`).attr('data-k',d=>d.k).attr('data-series',field).attr('cx',d=>x(d.k)).attr('cy',d=>y(d[field])).attr('r',4.5).attr('fill',col).attr('tabindex',0).attr('role','button').attr('aria-label',d=>`${field==='month'?'Month':'Season'} mean, K=${d.k}, ARI=${d[field].toFixed(4)}; click to pin`)
   .on('mouseenter focus',(e,d)=>{state.metricHover={k:d.k,field};showMetricTooltip()})
   .on('mouseleave blur',()=>{state.metricHover=null;showMetricTooltip()})
   .on('click',(e,d)=>pinMetric(d))
   .on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pinMetric(d)}});
  svg.append('text').attr('x',m.left+i*112).attr('y',17).attr('fill',col).attr('font-size',13).text(i?'Season mean':'Month mean');
 });
 showMetricTooltip();
}
function drawQMetrics(){
 const node=$('qMetrics'),svg=d3.select(node),w=node.clientWidth,h=260,m={left:68,right:20,top:25,bottom:43};if(!w)return;
 svg.selectAll('*').remove();svg.attr('viewBox',`0 0 ${w} ${h}`);
 const field='ari_vs_q7',rows=Q.metrics;
 const x=d3.scaleLinear().domain([4,12]).range([m.left,w-m.right]),y=d3.scaleLinear().domain([0,1]).range([h-m.bottom,m.top]);
 svg.append('g').attr('transform',`translate(0,${h-m.bottom})`).call(d3.axisBottom(x).tickValues(Q.q_values).tickFormat(d3.format('d')));
 svg.append('g').attr('transform',`translate(${m.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format('.2f')));
 svg.append('text').attr('class','ari-axis-label').attr('transform','rotate(-90)').attr('x',-(m.top+h-m.bottom)/2).attr('y',m.left-34).attr('text-anchor','middle').attr('fill','currentColor').attr('font-size',13).text('ARI');
 svg.append('text').attr('x',(m.left+w-m.right)/2).attr('y',h-5).attr('text-anchor','middle').attr('fill','currentColor').attr('font-size',13).text('Geographic nearest neighbors (q)');
 svg.append('line').attr('x1',x(7)).attr('x2',x(7)).attr('y1',m.top).attr('y2',h-m.bottom).attr('stroke','#687793').attr('stroke-dasharray','4 4');
 svg.append('text').attr('x',x(7)+5).attr('y',16).attr('font-size',13).attr('fill','currentColor').text('q = 7');
 svg.append('path').datum(rows).attr('d',d3.line().x(d=>x(d.q)).y(d=>y(d[field]))).attr('fill','none').attr('stroke','#296ab1').attr('stroke-width',2);
 svg.selectAll('.q-point').data(rows).join('circle').attr('class','q-point').attr('cx',d=>x(d.q)).attr('cy',d=>y(d[field])).attr('r',d=>viewSpec(1).k===26&&viewSpec(1).period==='pooled'&&d.q===viewSpec(1).q?5:3.5).attr('fill',d=>d.q===7?'#bb4861':'#296ab1').style('cursor','pointer').on('click',(e,d)=>{['a','b'].forEach(side=>{$('k'+side).value=26;$('p'+side).value='pooled'});$('qa').value=7;$('qb').value=d.q;state.focus=null;state.selected.clear();update()}).append('title').text(d=>`q = ${d.q}\nARI versus q = 7: ${d[field].toFixed(4)}\nClick to compare q=7 (left) with q=${d.q} (right), K=26`);
}
['ka','kb','qa','qb','pa','pb','changes','mode'].forEach(id=>$(id).addEventListener('change',update));$('clear').onclick=()=>{state.selected.clear();state.focus=null;state.hover=null;state.activeProfile=null;state.metricFocus=null;state.metricHover=null;embeddingTransform=d3.zoomIdentity;refreshSelection();showMetricTooltip();drawEmbedding();maps[0].stop();maps[1].stop();maps[0].fitBounds(bounds.pad(.025),{animate:false})};
$('showCommunities').addEventListener('change',updateCommunityBoundaries);
$('boundary').onchange=()=>{maps.forEach((m,i)=>{if(overlays[i])m.removeLayer(overlays[i]);let key=$('boundary').value;if(key!=='none')overlays[i]=L.geoJSON(window.BOUNDARIES[key],{interactive:false,style:{color:key==='cd'?'#182536':'#8a496f',weight:1.5,fillOpacity:0,dashArray:key==='cd'?'6 4':null}}).addTo(m)})};
$('baseline').onchange=()=>{if($('embeddingPanel').classList.contains('is-expanded'))toggleEmbeddingExpand();document.body.classList.remove('view-linked','view-map-only','view-metrics-only');document.body.classList.add('view-'+$('baseline').value);setTimeout(()=>{maps.forEach(m=>m.invalidateSize());drawEmbedding();drawMetrics();drawProfiles();drawQMetrics()},70)};
$('metricTooltipClose').onclick=()=>{state.metricFocus=null;state.metricHover=null;showMetricTooltip()};
document.querySelectorAll('.legend button[data-profile]').forEach(button=>{button.onclick=()=>{const i=+button.dataset.profile;state.activeProfile=state.activeProfile===i?null:i;drawProfiles()}});
$('embeddingZoomIn').onclick=()=>d3.select('#embedding').transition().duration(160).call(embeddingZoom.scaleBy,1.5);
$('embeddingZoomOut').onclick=()=>d3.select('#embedding').transition().duration(160).call(embeddingZoom.scaleBy,1/1.5);
$('embeddingReset').onclick=()=>d3.select('#embedding').transition().duration(160).call(embeddingZoom.transform,d3.zoomIdentity);
function toggleEmbeddingExpand(){const expanded=$('embeddingPanel').classList.toggle('is-expanded');document.body.classList.toggle('embedding-expanded',expanded);$('embeddingExpand').textContent=expanded?'Restore':'Expand';$('embeddingExpand').setAttribute('aria-expanded',String(expanded));requestAnimationFrame(drawEmbedding)}
$('embeddingExpand').onclick=toggleEmbeddingExpand;
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('embeddingPanel').classList.contains('is-expanded'))toggleEmbeddingExpand()});
window.addEventListener('resize',()=>{drawEmbedding();drawMetrics();drawProfiles();drawQMetrics()});update();window.APP={state,update,compare,maps,getCommunityLayers:()=>communityLayers,getEmbeddingTransform:()=>({k:embeddingTransform.k,x:embeddingTransform.x,y:embeddingTransform.y})};
