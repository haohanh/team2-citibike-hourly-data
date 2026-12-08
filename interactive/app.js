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
 D.stations.forEach((s,i)=>{const m=L.circleMarker([s.lat,s.lng],{radius:3,weight:.6,fillOpacity:.85}).addTo(map);m.bindTooltip(s.station);m.on('click',e=>selectStation(i,v,e.originalEvent.shiftKey));m.on('mouseover',()=>{state.hover=i;highlightEmbedding()});m.on('mouseout',()=>{state.hover=null;highlightEmbedding()});markers[v].push(m)});
 map.on('move',()=>{if(sync)return;sync=true;maps[1-v].setView(map.getCenter(),map.getZoom(),{animate:false,reset:true});sync=false});
 map.on('zoomend',()=>refreshMarkers(v));
}
const bounds=L.latLngBounds(D.stations.map(s=>[s.lat,s.lng]));maps.forEach(m=>m.fitBounds(bounds.pad(.025)));
function hungarian(cost){const n=cost.length,u=Array(n+1).fill(0),v=Array(n+1).fill(0),p=Array(n+1).fill(0),way=Array(n+1).fill(0);for(let i=1;i<=n;i++){p[0]=i;let j0=0,minv=Array(n+1).fill(Infinity),used=Array(n+1).fill(false);do{used[j0]=true;let i0=p[j0],delta=Infinity,j1=0;for(let j=1;j<=n;j++)if(!used[j]){let cur=cost[i0-1][j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0}if(minv[j]<delta){delta=minv[j];j1=j}}for(let j=0;j<=n;j++){if(used[j]){u[p[j]]+=delta;v[j]-=delta}else minv[j]-=delta}j0=j1}while(p[j0]!==0);do{let j1=way[j0];p[j0]=p[j1];j0=j1}while(j0)}let out={};for(let j=1;j<=n;j++)out[j-1]=p[j]-1;return out}
function compare(a,b){const aa=[...new Set(a)].sort((a,b)=>a-b),bb=[...new Set(b)].sort((a,b)=>a-b),n=Math.max(aa.length,bb.length),tab=Array.from({length:n},()=>Array(n).fill(0));let ia=new Map(aa.map((x,i)=>[x,i])),ib=new Map(bb.map((x,i)=>[x,i]));a.forEach((x,i)=>tab[ia.get(x)][ib.get(b[i])]++);let match=hungarian(tab.map(r=>r.map(x=>-x))),mapping={};bb.forEach((x,j)=>mapping[x]=aa[match[j]]??(100+j));const changed=a.map((x,i)=>x!==mapping[b[i]]),choose=x=>x*(x-1)/2;let s=0,rs=0,cs=0;tab.forEach(r=>{r.forEach(x=>s+=choose(x));rs+=choose(d3.sum(r))});for(let j=0;j<n;j++)cs+=choose(d3.sum(tab,r=>r[j]));let expect=rs*cs/choose(a.length),max=(rs+cs)/2,ari=(s-expect)/(max-expect);return {changed,ari,tab,aa,bb,mapping}}
function selectItems(ids,v,add=false,focus=null){
 state.focusSide=v;
 if(add){const remove=ids.every(i=>state.selected.has(i));ids.forEach(i=>remove?state.selected.delete(i):state.selected.add(i))}
 else state.selected=new Set(ids);
 state.focus=focus!==null&&state.selected.has(focus)?focus:null;
 refreshSelection();
}
function selectStation(i,v,add=false){
 const labs=v?state.labelsB:state.labelsA;
 const ids=$('mode').value==='station'?[i]:labs.flatMap((x,j)=>x===labs[i]?[j]:[]);
 selectItems(ids,v,add,i);
}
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
     l.on('click',e=>{if($('mode').value!=='community')return;const lab=v?state.labelsB:state.labelsA;selectItems(lab.flatMap((c,i)=>c===f.properties.community?[i]:[]),v,e.originalEvent.shiftKey)});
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
 refreshSelection();drawEmbedding();drawMetrics();drawQMetrics();}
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
 ['A','B'].forEach(side=>{$('mapSelection'+side).textContent=`Selected stations: ${state.selected.size}`});
 const detail=$('detail');detail.replaceChildren();detail.hidden=state.focus===null;
 if(state.focus!==null){const i=state.focus;[['Last selected station:',D.stations[i].station],['Community on the left:',`C${state.labelsA[i]}`],['Community on the right:',`C${state.labelsB[i]}`]].forEach(([label,value])=>{const row=document.createElement('div');row.className='station-detail-row';const name=document.createElement('strong');name.textContent=label+' ';row.append(name,document.createTextNode(value));detail.append(row)})}
 communityLayers.forEach((layer,v)=>{if(layer)layer.setStyle(f=>communityStyle(f,v))});highlightEmbedding();drawProfiles();}
const tsneData=window.PROJECT_TSNE;
const tsneReady=tsneData?.stations.length===D.stations.length&&tsneData.stations.every((name,i)=>name===D.stations[i].station)&&D.k_values.every(k=>tsneData.layouts?.[k]?.coordinates.length===D.stations.length);
let embeddingMethod=tsneReady?'tsne':'pca';
const projectionButtons=document.querySelectorAll('#embeddingMethod button');
projectionButtons.forEach(button=>{button.disabled=button.dataset.method==='tsne'&&!tsneReady;button.setAttribute('aria-pressed',String(button.dataset.method===embeddingMethod))});
let embDots=[null,null],embeddingZoom=[null,null];
let embeddingTransform=[d3.zoomIdentity,d3.zoomIdentity],embeddingKey=[null,null];
function drawEmbedding(){
 for(let v=0;v<2;v++){
 const suffix=v?'B':'',node=$('embedding'+suffix),svg=d3.select(node);
 const w=node.clientWidth,h=node.clientHeight,m=24;if(!w||!h)continue;
 const method=embeddingMethod,k=viewSpec(v).k,key=`${method}-${k}`;
 if(key!==embeddingKey[v]){embeddingTransform[v]=d3.zoomIdentity;embeddingKey[v]=key}
 const layout=tsneData?.layouts?.[k];
 const points=method==='tsne'&&tsneReady?layout.coordinates:(layout?.pca_coordinates||D.embedding);
 svg.selectAll('*').remove();svg.attr('viewBox',`0 0 ${w} ${h}`);
 const xd=d3.extent(points,d=>d[0]),yd=d3.extent(points,d=>d[1]);
 const unit=Math.min((w-2*m)/(xd[1]-xd[0]||1),(h-2*m)/(yd[1]-yd[0]||1));
 const x=p=>w/2+(p-(xd[0]+xd[1])/2)*unit,y=p=>h/2-(p-(yd[0]+yd[1])/2)*unit;
 node.setAttribute('aria-label',`${method==='tsne'?'t-SNE':'PCA'} projection for View ${v?'B':'A'}, K=${k}`);
 $('embeddingTitle'+suffix).textContent=`View ${v?'B':'A'} (K = ${k} spectral dimensions)`;
 $('embeddingNote'+suffix).textContent=(method==='tsne'?'t-SNE: perplexity 30, seed 42.':`PCA retained ${(100*(layout?.pca_variance||D.embedding_pca_variance).reduce((a,b)=>a+b,0)).toFixed(2)}% variance.`)+` Colors follow View ${v?'B':'A'}'s selected partition.`;
 const clip='embeddingClip'+suffix;
 svg.append('defs').append('clipPath').attr('id',clip).append('rect').attr('width',w).attr('height',h);
 svg.append('rect').attr('width',w).attr('height',h).attr('fill','transparent');
 const plot=svg.append('g').attr('clip-path',`url(#${clip})`).append('g').attr('transform',embeddingTransform[v]);
 embeddingZoom[v]=d3.zoom().extent([[0,0],[w,h]]).scaleExtent([.5,32]).on('zoom',e=>{embeddingTransform[v]=e.transform;plot.attr('transform',e.transform);highlightEmbedding()});
 svg.call(embeddingZoom[v]).on('dblclick.zoom',null).property('__zoom',embeddingTransform[v]);
 embDots[v]=plot.selectAll('circle').data(points.map((position,index)=>({position,index})),d=>D.stations[d.index].station).join('circle').attr('class','embedding-dot').attr('cx',d=>x(d.position[0])).attr('cy',d=>y(d.position[1])).on('click',(e,d)=>{if(!e.defaultPrevented)selectStation(d.index,v,e.shiftKey)});
 }
 highlightEmbedding();
}
function highlightEmbedding(){
 embDots.forEach((dots,v)=>{if(!dots)return;const k=embeddingTransform[v].k;
 dots.attr('fill',d=>color(v?state.mapping[state.labelsB[d.index]]:state.labelsA[d.index])).attr('opacity',d=>!state.selected.size||state.selected.has(d.index)?.85:.10).attr('stroke',d=>state.changed[d.index]&&$('changes').checked?'#ff6b00':'none').attr('stroke-width',d=>(state.hover===d.index?3:1.3)/k).attr('r',d=>(state.hover===d.index?6:state.selected.has(d.index)?3.8:2.6)/k);
 });
}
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
['ka','kb','qa','qb','pa','pb','changes','mode'].forEach(id=>$(id).addEventListener('change',update));$('clear').onclick=()=>{state.selected.clear();state.focus=null;state.hover=null;state.activeProfile=null;state.metricFocus=null;state.metricHover=null;embeddingTransform=[d3.zoomIdentity,d3.zoomIdentity];refreshSelection();showMetricTooltip();drawEmbedding();maps[0].stop();maps[1].stop();maps[0].fitBounds(bounds.pad(.025),{animate:false})};
$('showCommunities').addEventListener('change',updateCommunityBoundaries);
$('boundary').onchange=()=>{maps.forEach((m,i)=>{if(overlays[i])m.removeLayer(overlays[i]);let key=$('boundary').value;if(key!=='none')overlays[i]=L.geoJSON(window.BOUNDARIES[key],{interactive:false,style:{color:key==='cd'?'#182536':'#8a496f',weight:1.5,fillOpacity:0,dashArray:key==='cd'?'6 4':null}}).addTo(m)})};
[['toggleMaps','hide-maps'],['toggleEmbeddings','hide-embeddings'],['toggleSensitivity','hide-sensitivity']].forEach(([id,cls])=>{
 $(id).onclick=()=>{
  if(id==='toggleMaps'&&expandedMap!==null)toggleMapExpand(expandedMap);
  if(id==='toggleEmbeddings'&&$('embeddingPanel').classList.contains('is-expanded'))toggleEmbeddingExpand();
  const hidden=document.body.classList.toggle(cls);$(id).setAttribute('aria-pressed',String(!hidden));
  requestAnimationFrame(()=>{maps.forEach(m=>m.invalidateSize());drawEmbedding();drawMetrics();drawProfiles();drawQMetrics()});
 };
});
$('metricTooltipClose').onclick=()=>{state.metricFocus=null;state.metricHover=null;showMetricTooltip()};
document.querySelectorAll('.legend button[data-profile]').forEach(button=>{button.onclick=()=>{const i=+button.dataset.profile;state.activeProfile=state.activeProfile===i?null:i;drawProfiles()}});
projectionButtons.forEach(button=>{button.onclick=()=>{embeddingMethod=button.dataset.method;projectionButtons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));embeddingTransform=[d3.zoomIdentity,d3.zoomIdentity];drawEmbedding()}});
for(let v=0;v<2;v++){
 const suffix=v?'B':'';
 $('embeddingZoomIn'+suffix).onclick=()=>d3.select('#embedding'+suffix).transition().duration(160).call(embeddingZoom[v].scaleBy,1.5);
 $('embeddingZoomOut'+suffix).onclick=()=>d3.select('#embedding'+suffix).transition().duration(160).call(embeddingZoom[v].scaleBy,1/1.5);
 $('embeddingReset'+suffix).onclick=()=>d3.select('#embedding'+suffix).transition().duration(160).call(embeddingZoom[v].transform,d3.zoomIdentity);
}
const mapHandles=document.querySelectorAll('.map-resize'),mapGrid=document.querySelector('main');
function setMapHeight(height){
 const value=Math.max(260,Math.round(height));
 maps.forEach(map=>{map.getContainer().style.height=value+'px'});
 mapHandles.forEach(handle=>handle.setAttribute('aria-valuenow',value));
}
function mapColumnWidth(){return $('mapA').closest('.mapPanel').getBoundingClientRect().width}
function setMapWidth(width){
 if(matchMedia('(max-width:700px)').matches)return;
 const style=getComputedStyle(mapGrid),available=mapGrid.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-parseFloat(style.columnGap);
 const minimum=Math.min(280,available/2),left=Math.max(minimum,Math.min(available-minimum,width));
 mapGrid.style.setProperty('--map-columns',`${left}px minmax(0,1fr)`);
}
mapHandles.forEach(handle=>{
 const node=$(handle.dataset.map);let drag=null;
 handle.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  e.preventDefault();handle.focus();drag={id:e.pointerId,x:e.clientX,y:e.clientY,height:node.clientHeight,width:mapColumnWidth()};handle.setPointerCapture(e.pointerId);
 });
 handle.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  setMapHeight(drag.height+e.clientY-drag.y);setMapWidth(drag.width+e.clientX-drag.x);
 });
 handle.addEventListener('lostpointercapture',()=>{drag=null});
 handle.addEventListener('pointerup',e=>{if(handle.hasPointerCapture(e.pointerId))handle.releasePointerCapture(e.pointerId)});
 handle.addEventListener('pointercancel',()=>{drag=null});
 handle.addEventListener('keydown',e=>{
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();setMapHeight(node.clientHeight+(e.key==='ArrowUp'?-20:20))}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setMapWidth(mapColumnWidth()+(e.key==='ArrowLeft'?-20:20))}
 });
});
window.addEventListener('resize',()=>{if(expandedMap===null)setMapWidth(mapColumnWidth())});
const mapResizeObserver=new ResizeObserver(()=>{
 const previousSync=sync;sync=true;
 maps.forEach((map,v)=>{if(map.getContainer().clientHeight){map.invalidateSize({animate:false});refreshMarkers(v)}});
 sync=previousSync;
});
maps.forEach(map=>mapResizeObserver.observe(map.getContainer()));
let expandedMap=null;
function toggleMapExpand(v){
 const expanding=expandedMap!==v,center=maps[v].getCenter(),zoom=maps[v].getZoom();
 if(expandedMap!==null){
  const previous=expandedMap,button=$('mapExpand'+(previous?'B':'A'));
  $('map'+(previous?'B':'A')).closest('.mapPanel').classList.remove('is-expanded');
  button.textContent='Expand';button.setAttribute('aria-expanded','false');button.setAttribute('aria-label',`Expand map ${previous?'B':'A'}`);
 }
 expandedMap=expanding?v:null;document.body.classList.toggle('map-expanded',expanding);
 if(expanding){
  if($('embeddingPanel').classList.contains('is-expanded'))toggleEmbeddingExpand();
  document.body.classList.remove('hide-maps');$('toggleMaps').setAttribute('aria-pressed','true');
  const button=$('mapExpand'+(v?'B':'A'));
  $('map'+(v?'B':'A')).closest('.mapPanel').classList.add('is-expanded');
  button.textContent='Restore';button.setAttribute('aria-expanded','true');button.setAttribute('aria-label',`Restore map ${v?'B':'A'}`);
 }
 requestAnimationFrame(()=>{
  sync=true;
  maps.forEach((map,i)=>{map.stop();map.invalidateSize({pan:false});map.setView(center,zoom,{animate:false,reset:true});refreshMarkers(i)});
  sync=false;
  $('mapExpand'+(v?'B':'A')).focus();
 });
}
['A','B'].forEach((side,v)=>{$('mapExpand'+side).onclick=()=>toggleMapExpand(v)});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&expandedMap!==null)toggleMapExpand(expandedMap)});
function toggleEmbeddingExpand(){const expanded=$('embeddingPanel').classList.toggle('is-expanded');document.body.classList.toggle('embedding-expanded',expanded);$('embeddingExpand').textContent=expanded?'Restore':'Expand';$('embeddingExpand').setAttribute('aria-expanded',String(expanded));requestAnimationFrame(drawEmbedding)}
$('embeddingExpand').onclick=toggleEmbeddingExpand;
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('embeddingPanel').classList.contains('is-expanded'))toggleEmbeddingExpand()});
window.addEventListener('resize',()=>{drawEmbedding();drawMetrics();drawProfiles();drawQMetrics()});update();window.APP={state,update,compare,maps,getCommunityLayers:()=>communityLayers,getEmbeddingTransform:(v=0)=>({k:embeddingTransform[v].k,x:embeddingTransform[v].x,y:embeddingTransform[v].y})};

const sectionInfo=[
 ['#titleA','Geographic map, View A','Each point represents a Citi Bike station; colors indicate mobility communities. Compare the maps to inspect community splits, merges, and station reassignments across K, periods, and available q settings.'],
 ['#titleB','Geographic map, View B','Each point represents a Citi Bike station; colors indicate mobility communities. Colors are matched to View A by station overlap. Compare boundaries and selected stations across configurations.'],
 ['#embeddingPanel>.embedding-head>h2','Spectral embeddings','Each point is a station projected from K-dimensional spectral space into two dimensions. Nearby points tend to have similar spectral representations, but group gaps are not quantitative distances. Select stations to locate them on both maps. Layouts use pooled q=7 data; period and q changes affect colors only.'],
 ['#profileHeading','Daily normalized activity','The four curves show normalized hourly departures and arrivals on weekdays and weekends for period A. Selected stations are averaged together; clearing selection restores all stations. Compare curve shapes to explore mobility behavior.'],
 ['.sensitivity-panel>h2','Temporal reproducibility','For each K at q=7, Month mean averages the 12 ARI scores comparing monthly clusterings with the pooled 2023–2025 clustering. Season mean averages the four corresponding scores for winter, spring, summer, and fall. Higher ARI indicates greater agreement; 1 means identical partitions and 0 is chance-level agreement. Click a point to set View B’s K and pin its value.'],
 ['#qPanel>h2','q sensitivity','At pooled K=26, adjusted Rand index (ARI) compares each geographic neighbor count q with q=7. Higher values mean greater agreement; 1 means identical partitions and 0 is chance-level agreement. Click a point to compare q=7 in View A with that q in View B.']
];
const infoPopover=document.createElement('div');
infoPopover.id='sectionInfo';infoPopover.className='info-popover';
infoPopover.setAttribute('role','tooltip');infoPopover.hidden=true;
document.body.append(infoPopover);
let activeInfo=null,pinnedInfo=false,infoTimer;
function closeInfo(){clearTimeout(infoTimer);if(activeInfo){activeInfo.setAttribute('aria-expanded','false');activeInfo.removeAttribute('aria-describedby')}activeInfo=null;pinnedInfo=false;infoPopover.hidden=true}
function positionInfo(){
 if(!activeInfo)return;
 const rect=activeInfo.getBoundingClientRect(),box=infoPopover.getBoundingClientRect();
 const left=Math.max(8,Math.min(innerWidth-box.width-8,rect.left));
 const top=rect.top>=box.height+14?rect.top-box.height-6:rect.bottom+6;
 infoPopover.style.left=left+'px';infoPopover.style.top=Math.max(8,Math.min(innerHeight-box.height-8,top))+'px';
}
function openInfo(button,text){
 clearTimeout(infoTimer);if(activeInfo!==button)closeInfo();activeInfo=button;
 infoPopover.textContent=text;infoPopover.hidden=false;
 button.setAttribute('aria-expanded','true');button.setAttribute('aria-describedby',infoPopover.id);positionInfo();
}
function deferInfoClose(){clearTimeout(infoTimer);if(!pinnedInfo)infoTimer=setTimeout(closeInfo,150)}
sectionInfo.forEach(([selector,label,text])=>{
 const heading=document.querySelector(selector),wrap=document.createElement('div');
 wrap.className='section-title';heading.before(wrap);wrap.append(heading);
 const button=document.createElement('button');button.type='button';button.className='info-icon';button.textContent='ⓘ';
 button.setAttribute('aria-label',`About ${label}`);button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',infoPopover.id);wrap.append(button);
 button.addEventListener('mouseenter',()=>{if(!pinnedInfo)openInfo(button,text)});
 button.addEventListener('mouseleave',deferInfoClose);
 button.addEventListener('focus',()=>{if(!pinnedInfo)openInfo(button,text)});
 button.addEventListener('blur',deferInfoClose);
 button.addEventListener('click',()=>{if(activeInfo===button&&pinnedInfo)closeInfo();else{openInfo(button,text);pinnedInfo=true}});
});
infoPopover.addEventListener('mouseenter',()=>clearTimeout(infoTimer));
infoPopover.addEventListener('mouseleave',deferInfoClose);
document.addEventListener('click',e=>{if(!e.target.closest('.info-icon')&&!infoPopover.contains(e.target))closeInfo()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activeInfo){e.stopImmediatePropagation();closeInfo()}},true);
window.addEventListener('resize',positionInfo);
document.addEventListener('scroll',positionInfo,true);
