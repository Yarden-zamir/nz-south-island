{
const {tracks,camps,routes,base,C}=DATA;
const R=C.regions, META=C.meta, ORDER=Object.keys(R);
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=n=>Math.round(n).toLocaleString('he-IL');
/* icons: Lucide symbols in the page's sprite */
const ic=(n,c='')=>`<svg class="ic${c?' '+c:''}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
/* the data marks places with an emoji; each kind gets an icon */
const KIND={'🐋':'binoculars','🐬':'fish','♨️':'bath','🛶':'sailboat','💧':'droplets','🕳️':'flashlight','🔦':'flashlight','🌊':'waves','🧗':'mountain','🥝':'bird','🐧':'bird','🚁':'plane-landing','🛩️':'plane-landing','🪢':'waves','🚤':'ship','⛴️':'ship','🪂':'zap','✨':'sparkles','🧊':'snowflake','🌌':'telescope','🏜️':'mountain','👀':'eye','🛖':'house','🧭':'compass','🌉':'landmark'};
const kind=a=>KIND[a.t]||'star';
/* status marks inside the notes become coloured icons */
const MARK={'🟢':['circle-check','ok'],'⚪':['circle','alt'],'🟠':['circle-alert','warn'],'🔴':['triangle-alert','bad'],'⚠️':['triangle-alert','warn'],'🏁':['flag','ok'],'⭐':['star','warn'],'💎':['gem','gemc']};
const rich=s=>{let h=esc(s);for(const [e,[n,c]] of Object.entries(MARK))h=h.split(e).join(ic(n,c));return h};
const MODE={run:'ריצה ביום',over:'לילה בבקתה',multi:'כמה ימים',short:'הליכה קצרה'};
const XL=['רגיל','קשה','אקסטרים'], XC=['#1f7a5c','#c9a227','#c63b22'], GEMC='#7b4bd6';
for(const t of tracks){const m=META[t.id]; if(!m) throw new Error('missing meta '+t.id); Object.assign(t,{region:m.r,mode:m.mode,x:m.x,he:m.he,gem:!!m.g,part:R[m.r].part})}
const col=t=>t.gem?GEMC:XC[t.x];
const byId=id=>tracks.find(t=>t.id==id);
const ret=t=>/return/i.test(t.time||'');
let part='all';
const inPart=p=>part==='all'||p!=='north';
const hav=(a,b)=>{const r=Math.PI/180,dl=(b[0]-a[0])*r,dg=(b[1]-a[1])*r,h=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dg/2)**2;return 12742*Math.asin(Math.sqrt(h))};
const nearest=(p,arr,get,n)=>arr.map((x,i)=>({x,i,d:hav(p,get(x))})).sort((a,b)=>a.d-b.d).slice(0,n);
const gmap=p=>`https://www.google.com/maps/dir/?api=1&destination=${p[0]},${p[1]}`;
const mobile=matchMedia('(max-width:900px)');
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
/* the main line of a track, from its start, and the distance along it at each point */
for(const t of tracks){
  let m=t.lines[0]; if(hav(m[m.length-1],t.start)<hav(m[0],t.start)) m=[...m].reverse();
  const cum=[0]; for(let i=1;i<m.length;i++) cum.push(cum[i-1]+hav(m[i-1],m[i]));
  t.main=m; t.cum=cum;
}
const highAt=t=>{const v=t.profile;if(!v||v.length<2)return t.start;let i=0;v.forEach((e,j)=>{if(e>v[i])i=j});return pointAt(t,i/(v.length-1))};
const pointAt=(t,f)=>{const L=t.cum[t.cum.length-1]*f;let i=t.cum.findIndex(c=>c>=L);if(i<=0)return t.main[0];const a=t.main[i-1],b=t.main[i],s=(L-t.cum[i-1])/((t.cum[i]-t.cum[i-1])||1);return [a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s]};

/* ---------- figures (plan view) ---------- */
const coreDays=C.plan.filter(p=>p.p==='core').reduce((s,p)=>s+p.d,0), allDays=C.plan.reduce((s,p)=>s+p.d,0);
function figs(){const ts=tracks.filter(t=>inPart(t.part)),gs=C.gems.filter(a=>inPart(R[a.r].part));
$('figs').innerHTML=[[ts.length,'שבילים עם קו מה-DOC'],[ts.filter(t=>t.x===2).length,'אקסטרים'],[ts.filter(t=>t.gem).length+gs.length,'מקומות נסתרים'],[camps.length,'חניוני DOC לרכב'],[part==='all'?allDays:coreDays,'ימים בתוכנית'],[nf(routes.core.legs.reduce((s,l)=>s+l[0],0)+(part==='all'?routes.north.legs.reduce((s,l)=>s+l[0],0):0)),'ק"מ נסיעה']].map(([b,s])=>`<div><b><bdi>${b}</bdi></b><span>${s}</span></div>`).join('')}
figs();

/* ---------- map ---------- */
const map=L.map('map',{zoomControl:false,scrollWheelZoom:true,attributionControl:true}).setView([-43.6,170.6],7);
window.__map=map;
/* banners and the tab bar change the map's size: tell Leaflet */
if(window.ResizeObserver) new ResizeObserver(()=>map.invalidateSize({pan:false})).observe($('map'));
if(!mobile.matches) L.control.zoom({position:'bottomleft'}).addTo(map);
map.createPane('basePane').style.zIndex=150;
for(const p of base.land) L.polygon(p,{pane:'basePane',stroke:true,color:'#8a9a7e',weight:1,fillColor:'#e6ead9',fillOpacity:1,interactive:false,className:'land'}).addTo(map);
for(const p of base.lakes) L.polygon(p,{pane:'basePane',stroke:false,fillColor:'#8fc9e3',fillOpacity:1,interactive:false,className:'lake'}).addTo(map);
const LINZ='https://basemaps.linz.govt.nz/v1/tiles/';
/* LINZ wants an API key for tiles outside its CDN cache. Like the LINZ basemaps site, make a temporary key from a
   ULID (valid for 90 days from its time). Saved packs are stored without the key, and the worker ignores it. */
const KEY=(()=>{const A='0123456789abcdefghjkmnpqrstvwxyz';let t=Date.now(),s='';for(let i=0;i<10;i++){s=A[t%32]+s;t=Math.floor(t/32)}const r=crypto.getRandomValues(new Uint8Array(16));for(const b of r)s+=A[b%32];return 'c'+s})();
const topo=L.tileLayer(LINZ+'topo-raster/WebMercatorQuad/{z}/{x}/{y}.webp?api='+KEY,{maxZoom:17,attribution:'NZ Topo50 © <a href="https://www.linz.govt.nz/">LINZ</a> CC BY 4.0 · DOC · © <a href="https://www.openstreetmap.org/copyright">OSM</a>'}).addTo(map);
let noteT=0;
function mapNote(t,kind){const n=$('mapnote');n.textContent=t;n.className='mapnote'+(kind?' '+kind:'');n.hidden=false;clearTimeout(noteT);noteT=setTimeout(()=>n.hidden=true,5000)}
const aerial=L.tileLayer(LINZ+'aerial/WebMercatorQuad/{z}/{x}/{y}.webp?api='+KEY,{maxZoom:18,attribution:'© <a href="https://www.linz.govt.nz/">LINZ</a> CC BY 4.0'});

topo.on('tileerror',()=>{if(!navigator.onLine)mapNote('המפה של האזור הזה לא שמורה במכשיר. אפשר להוריד אותה בכפתור המפות השמורות כשיש רשת.')});
aerial.on('tileerror',()=>{if(!navigator.onLine)mapNote('תצלומי האוויר צריכים רשת. בכפתור השכבות אפשר לחזור למפה הטופוגרפית.')});
const layers={route:L.layerGroup().addTo(map),tracks:L.layerGroup().addTo(map),gems:L.layerGroup().addTo(map),camps:L.layerGroup(),attr:L.layerGroup().addTo(map),sel:L.layerGroup().addTo(map)};
const routeLines={core:L.polyline(routes.core.line,{color:'#0e3b32',weight:5,opacity:.85,interactive:false}),north:L.polyline(routes.north.line,{color:'#c9a227',weight:5,opacity:.9,interactive:false}),mil:L.polyline(routes.mil.line,{color:'#c63b22',weight:4,dashArray:'6 8',interactive:false})};
const trackVis=new Map(), trackGroup=new Map();
for(const t of tracks){
  const vis=L.featureGroup(t.lines.map(l=>L.polyline(l,{color:col(t),weight:4,opacity:.95,dashArray:t.gem?'7 5':null,interactive:false})));
  /* a wide, almost invisible line on top takes the taps: a 4 px line is too thin for a finger */
  const hit=L.featureGroup(t.lines.map(l=>L.polyline(l,{color:'#000',weight:mobile.matches?26:16,opacity:.01})));
  hit.on('click',e=>{L.DomEvent.stop(e);open('t='+t.id)});
  hit.on('add',()=>hit.eachLayer(l=>{const el=l.getElement();if(el){el.setAttribute('tabindex','-1');el.setAttribute('aria-hidden','true')}}));
  if(!mobile.matches) hit.bindTooltip(t.name,{sticky:true,className:'lname',direction:'top'});
  trackVis.set(t.id,vis); trackGroup.set(t.id,L.featureGroup([vis,hit]));
}
camps.forEach((c,i)=>{
  const m=L.marker([c.lat,c.lng],{icon:L.divIcon({className:'',html:`<div class="hitw"><div class="mk camp">${ic('tent')}</div></div>`,iconSize:[34,34],iconAnchor:[17,17]}),keyboard:true,title:c.name});
  m.on('click',e=>{L.DomEvent.stop(e);open('c='+i)});
  m.addTo(layers.camps);
});
const gemMarkers=C.gems.map((a,i)=>{const m=L.marker([a.lat,a.lng],{icon:L.divIcon({className:'',html:`<div class="hitw"><div class="mk gem">${ic(kind(a))}</div></div>`,iconSize:[38,38],iconAnchor:[19,19]}),title:a.n});m.on('click',e=>{L.DomEvent.stop(e);open('g='+i)});return {a,m}});
const attrMarkers=C.attractions.map((a,i)=>{const m=L.marker([a.lat,a.lng],{icon:L.divIcon({className:'',html:`<div class="hitw"><div class="mk">${ic(kind(a))}</div></div>`,iconSize:[38,38],iconAnchor:[19,19]}),title:a.n});m.on('click',e=>{L.DomEvent.stop(e);open('a='+i)});return {a,m}});

function draw(){
  for(const k of ['route','tracks','gems','attr']) layers[k].clearLayers();
  routeLines.core.addTo(layers.route); routeLines.mil.addTo(layers.route); if(part==='all') routeLines.north.addTo(layers.route);
  for(const t of tracks) if(inPart(t.part)) trackGroup.get(t.id).addTo(t.gem?layers.gems:layers.tracks);
  for(const {a,m} of gemMarkers) if(inPart(R[a.r].part)) m.addTo(layers.gems);
  for(const {a,m} of attrMarkers) if(inPart(R[a.r].part)) m.addTo(layers.attr);
}
draw();
const zc=()=>map.getContainer().classList.toggle('lowz',map.getZoom()<9); map.on('zoomend',zc);
map.fitBounds(routeLines.core.getBounds().extend(routeLines.north.getBounds()),{padding:[4,4],maxZoom:8,animate:false});

/* layers popover */
const lyr=$('layers'), lyrBtn=$('layersbtn');
function toggleLayers(open){lyr.hidden=!open;lyrBtn.setAttribute('aria-expanded',open);if(open&&mobile.matches&&sheet.dataset.state!=='peek')setSheet('peek')}
lyr.addEventListener('keydown',e=>{if(e.key==='Escape'){toggleLayers(false);lyrBtn.focus()}});
lyrBtn.onclick=e=>{e.stopPropagation();toggleLayers(lyr.hidden)};
document.addEventListener('click',e=>{if(!lyr.hidden&&!lyr.contains(e.target)&&e.target!==lyrBtn)toggleLayers(false)});
document.querySelectorAll('[data-layer]').forEach(b=>b.addEventListener('click',()=>{
  const on=b.getAttribute('aria-pressed')!=='true'; b.setAttribute('aria-pressed',on); const l=layers[b.dataset.layer];
  on?l.addTo(map):map.removeLayer(l);
  if(b.dataset.layer==='van') $('vkrow').hidden=!on;
  if(on) hintArmed=true;
  renderExtra();
}));
document.querySelectorAll('[name=basemap]').forEach(r=>r.onchange=()=>{if(r.value==='aerial'){map.removeLayer(topo);aerial.addTo(map)}else{map.removeLayer(aerial);topo.addTo(map)}});
document.querySelectorAll('[data-part]').forEach(b=>b.addEventListener('click',()=>{
  part=b.dataset.part; document.querySelectorAll('[data-part]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.part===part)); draw(); fillRegions(); renderPlan(); renderTable(); renderGems(); figs(); if(!sel) intro();
}));

/* ---------- the sheet: a side panel on a wide screen, a bottom sheet on a phone ---------- */
const sheet=$('sheet'), panel=$('panel');
function setSheet(s){sheet.dataset.state=s;sheet.style.height='';sheet.classList.remove('drag');$('grab').setAttribute('aria-expanded',s!=='peek')}
function sheetPx(){if(!mobile.matches)return 0;const H=sheet.parentElement.clientHeight,st=sheet.dataset.state;return (st==='peek'?(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--peek'))||158):st==='half'?H*.54:H*.5)+12}
/* Drag the sheet from anywhere on it, like a maps app: up to open it, and down from the top of its
   content to close it. Once it is full, a drag scrolls the content. A quick flick moves one step. */
(()=>{
  const grab=$('grab'), STATES=['peek','half','full'];
  let g=null, swallow=false;
  const H=()=>sheet.parentElement.clientHeight;
  const heightOf=st=>st==='peek'?(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--peek'))||158):st==='half'?H()*.54:H()-8;
  const skip=t=>t.closest('.profw,.wxs,input,select,textarea,.qres');
  function start(y,x,t){ if(!mobile.matches||skip(t)) return; g={y0:y,x0:x,h0:sheet.getBoundingClientRect().height,mode:null,t:performance.now(),y:y,v:0,head:!!t.closest('.grab,.ph')} }
  function move(y,x,e){
    if(!g) return; const dy=g.y0-y, dx=g.x0-x;
    if(!g.mode){
      if(Math.abs(dy)<7&&Math.abs(dx)<7) return;
      if(Math.abs(dx)>Math.abs(dy)){g=null;return}
      /* dy>0: the finger moves up */
      const full=sheet.dataset.state==='full';
      g.mode=g.head||!full||(dy<0&&panel.scrollTop<=0)?'drag':'scroll';
      if(g.mode==='drag'){sheet.classList.add('drag');swallow=true}
    }
    if(g.mode!=='drag') return;
    if(e.cancelable) e.preventDefault();
    const now=performance.now(); g.v=(g.y-y)/Math.max(1,now-g.t); g.t=now; g.y=y;
    sheet.style.height=Math.max(90,Math.min(H()-8,g.h0+dy))+'px';
  }
  function end(){
    if(!g) return; const d=g; g=null;
    if(d.mode!=='drag') return;
    sheet.classList.remove('drag');
    const h=sheet.getBoundingClientRect().height, cur=STATES.indexOf(sheet.dataset.state);
    let to;
    if(Math.abs(d.v)>.5) to=STATES[Math.max(0,Math.min(2,STATES.indexOf(nearest())+(d.v>0?1:-1)))];
    else to=nearest();
    function nearest(){let b='peek',bd=1e9;for(const st of STATES){const dd=Math.abs(heightOf(st)-h);if(dd<bd){bd=dd;b=st}}return b}
    setSheet(to); if(to==='peek') panel.scrollTop=0;
    setTimeout(()=>swallow=false,50);
  }
  sheet.addEventListener('touchstart',e=>start(e.touches[0].clientY,e.touches[0].clientX,e.target),{passive:true});
  sheet.addEventListener('touchmove',e=>move(e.touches[0].clientY,e.touches[0].clientX,e),{passive:false});
  sheet.addEventListener('touchend',end); sheet.addEventListener('touchcancel',end);
  /* a mouse drags by the handle and the header */
  sheet.addEventListener('mousedown',e=>{if(e.target.closest('.grab,.ph')&&!e.target.closest('button:not(.grab),a')){start(e.clientY,e.clientX,e.target);if(g)g.head=true}});
  addEventListener('mousemove',e=>move(e.clientY,e.clientX,e));
  addEventListener('mouseup',end);
  /* after a drag, the lifted finger is not a tap */
  sheet.addEventListener('click',e=>{if(swallow){e.stopPropagation();e.preventDefault();swallow=false}},true);
  grab.addEventListener('click',()=>{const st=sheet.dataset.state;setSheet(st==='peek'?'half':st==='half'?'full':'peek')});
  panel.addEventListener('scroll',()=>{const ph=panel.querySelector('.ph');if(ph)ph.classList.toggle('stuck',panel.scrollTop>4)},{passive:true});
})();
panel.addEventListener('click',e=>{if(sheet.dataset.state==='peek'&&mobile.matches&&!e.target.closest('button,a,input'))setSheet('half')});
/* Leaflet drops a new view while a zoom animation runs, so wait for it */
let noFit=false;
function fit(b,maxZoom){
  if(noFit) return;
  if(map._animatingZoom){map.once('zoomend',()=>fit(b,maxZoom));return}
  if(mobile.matches) map.fitBounds(b,{paddingTopLeft:[24,76],paddingBottomRight:[24,sheetPx()+24],maxZoom});
  else map.fitBounds(b,{padding:[30,30],maxZoom});
}
const head=(sub,title,ltr)=>`<div class="ph"><div>${sub?`<div class="sub">${sub}</div>`:''}<h3>${ltr?`<bdi dir="ltr">${title}</bdi>`:title}</h3></div><button class="btn icon" data-close aria-label="סגירה">${ic('x')}</button></div>`;
/* number ranges such as 4–5 or ~75 read backwards inside Hebrew text: isolate them */
const RANGE=/((?:NZ\$)?~?\d[\d,.]*\s?[–-]\s?\d[\d,.]*\+?|~\d[\d,.]*\+?)/;
function bidi(root){
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>RANGE.test(n.data)&&!n.parentElement.closest('script,style,bdi,[dir=ltr],code,input,select,option')?1:2});
  const ns=[];while(w.nextNode())ns.push(w.currentNode);
  for(const n of ns){const f=document.createDocumentFragment();for(const part of n.data.split(RANGE)){if(!part)continue;if(RANGE.test(part)&&new RegExp('^'+RANGE.source+'$').test(part)){const b=document.createElement('bdi');b.dir='ltr';b.textContent=part;f.append(b)}else f.append(part)}n.replaceWith(f)}
}
function show(html,state){panel.innerHTML=html;panel.scrollTop=0;bidi(panel);bindList();if(state)setSheet(state)}

/* ---------- navigation: one entry per choice, so Back undoes it ---------- */
const VIEWS=['map','plan','tracks','info'];
let view='map', sel=null, lastMap='';
function showView(v){
  if(view===v&&!$('v-'+v).hidden) return;
  view=v; for(const x of VIEWS) $('v-'+x).hidden=x!==v;
  document.querySelectorAll('[data-view]').forEach(a=>a.dataset.view===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  document.body.classList.toggle('mapmode',v==='map');
  if(v==='map') requestAnimationFrame(()=>map.invalidateSize()); else scrollTo(0,0);
}
function open(h){const u=location.pathname+location.search+(h?'#'+h:'');if(u!==location.pathname+location.search+location.hash)history.pushState(null,'',u);apply(h)}
function apply(h){
  toggleLayers(false);
  if(VIEWS.includes(h)&&h!=='map'){showView(h);return}
  showView('map');
  if(!h||h==='map'){lastMap='';clearSel();return}
  lastMap=h;
  if(h==='me'){locate();return}
  const m=/^(\w)=(.+)$/.exec(h); if(!m){clearSel();return}
  const [,k,v]=m;
  if(k==='t'&&byId(v)) return selectTrack(byId(v));
  if(k==='c'&&camps[+v]) return selectCamp(camps[+v],+v);
  if(k==='r'&&R[v]) return selectRegion(v);
  if(k==='a'&&C.attractions[+v]) return selectAttr(C.attractions[+v]);
  if(k==='g'&&C.gems[+v]) return selectAttr(C.gems[+v],true);
  if(k==='h'||k==='f'||k==='p'){X.ready.then(()=>{if(location.hash.slice(1)!==h)return;if(!X.huts.length){show(`${head('','הנתונים לא נטענו')}<p class="note">הבקתות ושירותי הוואן לא נטענו. פתחו את האפליקציה פעם אחת עם רשת.</p>`,'half');return}k==='h'?selectHut(+v):k==='f'?selectFree(+v):selectPoi(+v)});return}
  clearSel();
}
addEventListener('popstate',()=>apply(location.hash.slice(1)));
document.querySelectorAll('[data-view]').forEach(a=>a.addEventListener('click',e=>{
  e.preventDefault(); const v=a.dataset.view;
  if(v===view){ if(v==='map'){ if(sel) setSheet('half') } else scrollTo({top:0,behavior:'smooth'}); return }
  open(v==='map'?lastMap:v);
}));

/* ---------- selection ---------- */
function dim(id){for(const [k,v] of trackVis) v.setStyle({opacity:id==null||k===id?.95:.3})}
function clearSel(){sel=null;layers.sel.clearLayers();dim(null);intro()}
/* the offline state, shown as a card in the sheet instead of a banner over the page */
let OFF=null, openDlg=()=>{}, installer=null;
function offHint(){
  if(!OFF||!OFF.show) return '';
  return `<div class="offhint">${ic(OFF.icon||'hard-drive-download')}<span>${esc(OFF.msg)}</span>${OFF.go?`<button class="btn sm acc" data-off="go">${esc(OFF.go)}</button>`:''}<button class="btn icon ghost" data-off="x" aria-label="לא עכשיו">${ic('x')}</button></div>`;
}
function paintOff(){const el=$('offslot');if(el){el.innerHTML=offHint();bindOff(el)}}
function bindOff(root){
  root.querySelectorAll('[data-off=go]').forEach(b=>b.onclick=e=>{e.stopPropagation();OFF.act?OFF.act():openDlg()});
  root.querySelectorAll('[data-off=x]').forEach(b=>b.onclick=e=>{e.stopPropagation();try{localStorage.setItem('offdismiss',Date.now())}catch{}OFF.show=false;paintOff()});
}
function intro(){
  const regs=ORDER.filter(r=>inPart(R[r].part));
  show(`<div class="ph"><div><h3>מה עושים היום?</h3><div class="sub">הקישו על שביל או על סימן במפה, או חפשו למעלה.</div></div></div>
  <div class="quick"><button class="btn" data-go="me">${ic('locate-fixed')}מה קרוב אליי</button><button class="btn" data-go="plan">${ic('calendar-days')}התוכנית</button><button class="btn" data-go="tracks">${ic('footprints')}כל השבילים</button></div>
  <div id="offslot">${offHint()}</div>
  <div class="k">אזורים</div><div class="list">${regs.map(r=>`<button data-r="${r}"><span dir="ltr">${esc(R[r].name)}</span><small>${(n=>n===1?'שביל אחד':n+' שבילים')(tracks.filter(t=>t.region===r).length)}</small></button>`).join('')}</div>`, mobile.matches?'peek':null);
}
function bindList(){
  panel.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>open('r='+b.dataset.r));
  panel.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>open('t='+b.dataset.t));
  panel.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>open('c='+b.dataset.c));
  panel.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>open('a='+b.dataset.a));
  panel.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>open('g='+b.dataset.g));
  panel.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>open(b.dataset.go));
  panel.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>open(''));
  bindOff(panel);
  panel.querySelectorAll('[data-gpx]').forEach(b=>b.onclick=()=>{const t=byId(b.dataset.gpx);download(slug(t.name)+'.gpx',gpx([t],[]))});
  panel.querySelectorAll('[data-share]').forEach(b=>b.onclick=async()=>{const u=location.href;try{if(navigator.share)await navigator.share({url:u,title:b.dataset.share});else{await navigator.clipboard.writeText(u);b.innerHTML=ic('check','ok')+'הקישור הועתק'}}catch{}});
  panel.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(b.dataset.copy);b.innerHTML=ic('check','ok')+(b.classList.contains('icon')?'':'הועתק')}catch{b.title=b.dataset.copy}});
}
const cbtn=(p,nav)=>`<span class="pta"><button class="btn sm icon" data-copy="${(+p[0]).toFixed(5)}, ${(+p[1]).toFixed(5)}" aria-label="העתקת הקואורדינטות" title="העתקה">${ic('copy')}</button>${nav?`<a class="btn sm icon" href="${gmap(p)}" target="_blank" rel="noopener" aria-label="ניווט" title="ניווט">${ic('navigation-2')}</a>`:''}</span>`;
const coords=p=>`<div class="pt"><code dir="ltr">${(+p[0]).toFixed(5)}, ${(+p[1]).toFixed(5)}</code>${cbtn(p)}</div>`;
const pin=(p,c,l)=>L.marker(p,{icon:L.divIcon({className:'',html:`<div class="pin" style="width:18px;height:18px;background:${c}"></div>`,iconSize:[18,18],iconAnchor:[9,9]}),title:l,interactive:false});

function profile(t){
  const v=t.profile; if(!v||v.length<2) return '';
  const mn=Math.min(...v),mx=Math.max(...v),w=300,h=90,sx=w/(v.length-1),sy=mx>mn?(h-12)/(mx-mn):0;
  const pts=v.map((e,i)=>`${(i*sx).toFixed(1)},${(h-6-(e-mn)*sy).toFixed(1)}`).join(' ');
  const km=t.cum[t.cum.length-1];
  return `<div class="profw"><svg class="prof" id="prof" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="פרופיל גובה, מ-${mn} עד ${mx} מטר, לאורך ${km.toFixed(1)} ק&quot;מ"><polygon points="0,${h} ${pts} ${w},${h}" fill="${col(t)}" opacity=".22"/><polyline points="${pts}" fill="none" stroke="${col(t)}" stroke-width="2" vector-effect="non-scaling-stroke"/><line id="profx" x1="-9" x2="-9" y1="0" y2="${h}" stroke="var(--ink)" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>
  <div class="profl" dir="ltr"><span dir="rtl">התחלה · ${nf(v[0])} מ'</span><span dir="rtl" id="profv">גררו על הגרף לראות במפה</span><span dir="rtl">סוף · ${km.toFixed(1)} ק"מ · ${nf(v[v.length-1])} מ'</span></div></div>`;
}
function bindProfile(t){
  const svg=$('prof'); if(!svg) return; let mk=null;
  const at=e=>{const r=svg.getBoundingClientRect();let f=(e.clientX-r.left)/r.width;f=Math.max(0,Math.min(1,f));
    const v=t.profile, i=Math.round(f*(v.length-1)), p=pointAt(t,f);
    $('profx').setAttribute('x1',f*300);$('profx').setAttribute('x2',f*300);
    $('profv').textContent=`${(f*t.cum[t.cum.length-1]).toFixed(1)} ק"מ · ${v[i]} מ'`;
    if(!mk) mk=L.circleMarker(p,{radius:8,color:'#fff',weight:3,fillColor:'#1a73e8',fillOpacity:1,interactive:false}).addTo(layers.sel); else mk.setLatLng(p);
  };
  svg.addEventListener('pointerdown',e=>{svg.setPointerCapture(e.pointerId);at(e)});
  svg.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)at(e)});
}
function selectTrack(t){
  sel='t'+t.id; layers.sel.clearLayers(); dim(t.id);
  L.featureGroup(t.lines.map(l=>L.polyline(l,{color:'#ffffff',weight:10,opacity:.9,interactive:false}))).addTo(layers.sel);
  L.featureGroup(t.lines.map(l=>L.polyline(l,{color:col(t),weight:6,interactive:false}))).addTo(layers.sel);
  const se=[[t.start,'#1f9d55','התחלה'],...(t.loop?[]:[[t.end,'#c63b22','סוף']])];
  for(const [p,c,l] of se) pin(p,c,l).addTo(layers.sel);
  const nc=nearest(t.start,camps,c=>[c.lat,c.lng],3);
  show(`${head(`${esc(R[t.region].name)}${t.part==='north'?' · הרחבה צפונה':''}`,esc(t.name),true)}
  <div class="tags">${t.gem?`<span class="tag gemt">${ic('gem')} נסתר</span>`:''}<span class="tag">${MODE[t.mode]}</span><span class="tag x${t.x}">${XL[t.x]}</span><span class="tag" dir="ltr">DOC: ${esc(t.difficulty)}</span>${t.loop?'<span class="tag">לולאה</span>':''}</div>
  <div class="stats"><div><b>${t.km_doc}</b><span>ק"מ ${t.loop?'בלולאה':ret(t)?'לכיוון אחד':'(DOC)'}</span></div><div><b>${nf(t.up)}</b><span>מ' עלייה${t.partial?', חלקי':''}</span></div><div><b>${nf(t.maxEl)}</b><span>מ' גובה מרבי</span></div><div><b class="tm"><bdi dir="ltr">${esc(t.time)}</bdi></b><span>זמן DOC</span></div></div>
  <div class="acts"><a class="btn pri" href="${gmap(t.start)}" target="_blank" rel="noopener">${ic('navigation-2')}ניווט להתחלה</a><button class="btn" data-gpx="${t.id}">${ic('download')}GPX</button><button class="btn" data-share="${esc(t.name)}">${ic('share-2')}שיתוף</button><a class="btn" href="${esc(t.url)}" target="_blank" rel="noopener">${ic('external-link')}DOC</a></div>
  ${profile(t)}
  <p class="note">${rich(t.he)}</p>
  <div class="sub">${t.loop?`לולאה: עלייה ${nf(t.up)} מ' לכל הסיבוב.`:ret(t)?`הלוך וחזור: המרחק והעלייה כאן לכיוון אחד, אז הכפילו אותם. הזמן של DOC כבר כולל את החזרה.`:`עלייה ${nf(t.up)} מ' וירידה ${nf(t.down)} מ' בכיוון אחד. אם חוזרים באותה דרך, הכפילו.`}${t.chains>1?` לשביל ${t.chains} קטעים, והקו הראשי הוא ${t.km_main} ק"מ.`:''}</div>
  <div class="k">תחזית ל-7 ימים</div><div data-wx="t${t.id}"></div>
  <div class="k">נקודות</div>${se.map(([p,c,l])=>`<div class="pt"><span class="dot" style="background:${c}"></span><b>${l}</b><code dir="ltr">${p[0].toFixed(5)}, ${p[1].toFixed(5)}</code>${cbtn(p,1)}</div>`).join('')}
  <details><summary>${ic('chevron-left')}תיאור ה-DOC (באנגלית)</summary><div class="en">${esc(t.intro)}</div></details>
  ${hutsOnTrack(t)}
  <div class="k">חניוני DOC קרובים להתחלה</div><div class="list">${nc.map(({x,i,d})=>`<button data-c="${i}"><span dir="ltr">${esc(x.name)}</span><small>${kmTxt(d)} באוויר</small></button>`).join('')}</div>
  ${servicesNear(t.start,['park','dump','food','fuel'],'ליד ההתחלה')}`,'half');
  fit(L.latLngBounds(t.lines.flat()),14);
  bindProfile(t);
  const hp=highAt(t);
  weather('t'+t.id,[{lat:t.start[0],lng:t.start[1],el:t.profile?.[0]??t.minEl,l:'בהתחלה'},{lat:hp[0],lng:hp[1],el:t.maxEl,l:'בנקודה הגבוהה'}]);
}
const selMk=(ll,cls,icon)=>L.marker(ll,{icon:L.divIcon({className:'',html:`<div class="hitw"><div class="mk ${cls}">${ic(icon)}</div></div>`,iconSize:[34,34],iconAnchor:[17,17]}),interactive:false,zIndexOffset:900});
function selectCamp(c,i){
  sel='c'+i; layers.sel.clearLayers(); dim(null); L.circleMarker([c.lat,c.lng],{radius:16,color:'#7a5a2f',weight:3,fill:false,interactive:false}).addTo(layers.sel); selMk([c.lat,c.lng],'camp','tent').addTo(layers.sel);
  const nt=nearest([c.lat,c.lng],tracks.filter(t=>inPart(t.part)),t=>t.start,4);
  show(`${head(`חניון DOC · <bdi dir="ltr">${esc(c.cat)}</bdi>`,esc(c.name),true)}
  <div class="tags">${c.van?'<span class="tag">גישה לקמפרוואן</span>':'<span class="tag">גישה לרכב</span>'}${c.sites?`<span class="tag">${esc(c.sites)} מקומות</span>`:''}${+c.power?`<span class="tag">${esc(c.power)} עם חשמל</span>`:''}</div>
  <div class="acts"><a class="btn pri" href="${gmap([c.lat,c.lng])}" target="_blank" rel="noopener">${ic('navigation-2')}ניווט לחניון</a><button class="btn" data-share="${esc(c.name)}">${ic('share-2')}שיתוף</button></div>
  ${c.fac?`<div class="k">מתקנים</div><div class="tags">${facTags(c.fac)}</div>`:''}
  ${coords([c.lat,c.lng])}
  <p class="sub">רוב החניונים מסוג Standard ו-Basic פועלים לפי סדר הגעה, ומשלמים במקום. חניוני Serviced מזמינים מראש ב-<a href="https://bookings.doc.govt.nz/" target="_blank" rel="noopener">bookings.doc.govt.nz</a>.</p>
  <div class="k">תחזית ל-7 ימים</div><div data-wx="c${i}"></div>
  <div class="k">שבילים קרובים</div><div class="list">${nt.map(({x,d})=>`<button data-t="${x.id}"><span dir="ltr">${esc(x.name)}</span><small>${d.toFixed(0)} ק"מ</small></button>`).join('')}</div>`,'half');
  fit(L.latLngBounds([[c.lat,c.lng],[c.lat,c.lng]]),Math.max(map.getZoom(),12));
  weather('c'+i,[{lat:c.lat,lng:c.lng,l:''}]);
}
function selectAttr(a,gem){
  const i=(gem?C.gems:C.attractions).indexOf(a);
  sel=(gem?'g':'a')+i; layers.sel.clearLayers(); dim(null);
  L.circleMarker([a.lat,a.lng],{radius:18,color:gem?GEMC:'#0f8fc4',weight:3,fill:false,interactive:false}).addTo(layers.sel);
  show(`${head(`${gem?ic('gem','gemc')+' מקום נסתר · ':''}<span dir="ltr">${esc(R[a.r].name)}</span>`,`<span class="mk${gem?' gem':''}" style="display:inline-grid;width:30px;height:30px;vertical-align:-6px;margin-inline-end:6px">${ic(kind(a))}</span>${esc(a.n)}`)}
  <p class="note">${rich(a.he)}</p>
  <div class="acts"><a class="btn pri" href="${gmap([a.lat,a.lng])}" target="_blank" rel="noopener">${ic('navigation-2')}ניווט</a><button class="btn" data-share="${esc(a.n)}">${ic('share-2')}שיתוף</button><button class="btn" data-r="${a.r}">${ic('map')}כל האזור</button></div>
  ${coords([a.lat,a.lng])}`,'half');
  fit(L.latLngBounds([[a.lat,a.lng],[a.lat,a.lng]]),Math.max(map.getZoom(),11));
}
function selectRegion(r){
  sel='r'+r; layers.sel.clearLayers(); dim(null);
  const ts=tracks.filter(t=>t.region===r), as=C.attractions.map((a,i)=>({a,i})).filter(x=>x.a.r===r), gs=C.gems.map((a,i)=>({a,i})).filter(x=>x.a.r===r);
  const pts=[...ts.flatMap(t=>t.lines.flat()),...as.map(x=>[x.a.lat,x.a.lng]),...gs.map(x=>[x.a.lat,x.a.lng])];
  const ctr=pts.length?pts.reduce((s,p)=>[s[0]+p[0]/pts.length,s[1]+p[1]/pts.length],[0,0]):null;
  const bb=pts.length?L.latLngBounds(pts).pad(.25):null;
  const cs=ctr?camps.map((x,i)=>({x,i,d:hav(ctr,[x.lat,x.lng])})).filter(o=>(bb&&bb.contains([o.x.lat,o.x.lng]))||o.d<40).sort((a,b)=>a.d-b.d).slice(0,15):[];
  const pl=C.plan.find(p=>p.r===r);
  show(`${head(R[r].part==='north'?'אזור · הרחבה צפונה':'אזור',esc(R[r].name),true)}${pl?`<p class="note">${rich(pl.he)}</p>`:''}
  <div class="k">שבילים</div><div class="list">${ts.map(t=>`<button data-t="${t.id}"><span dir="ltr">${t.gem?ic('gem','gemc')+' ':''}${esc(t.name)}</span><small>${t.km_doc} ק"מ · ↗${nf(t.up)} · ${XL[t.x]}</small></button>`).join('')||'<span class="sub">אין</span>'}</div>
  ${hutsInRegion(ts)}
  ${gs.length?`<div class="k">${ic('gem','gemc')} מקומות נסתרים</div><div class="list">${gs.map(({a,i})=>`<button data-g="${i}"><span>${ic(kind(a),'gemc')} ${esc(a.n)}</span></button>`).join('')}</div>`:''}
  ${as.length?`<div class="k">אטרקציות</div><div class="list">${as.map(({a,i})=>`<button data-a="${i}"><span>${ic(kind(a),'wet')} ${esc(a.n)}</span></button>`).join('')}</div>`:''}
  ${cs.length?`<div class="k">חניוני DOC באזור</div><div class="list">${cs.map(({x,i,d})=>`<button data-c="${i}"><span dir="ltr">${esc(x.name)}</span><small>${d.toFixed(0)} ק"מ</small></button>`).join('')}</div>`:''}
  ${ctr?`<div class="k">תחזית ל-7 ימים במרכז האזור</div><div data-wx="r${r}"></div>`:''}`,'half');
  if(pts.length) fit(L.latLngBounds(pts).pad(.1),12);
  if(ctr) weather('r'+r,[{lat:ctr[0],lng:ctr[1],l:''}]);
  prefetch(ts);
}
/* a tap on an empty spot closes the selection, so panning never opens something by accident */
map.on('click',e=>{
  const p=e.containerPoint; let best=null; const vb=map.getBounds().pad(.1);
  if(map.getZoom()>=10) for(const t of tracks){ if(!inPart(t.part)||!map.hasLayer(trackGroup.get(t.id))||!vb.intersects(trackGroup.get(t.id).getBounds())) continue;
    for(const l of t.lines) for(let i=0;i<l.length;i+=1){const q=map.latLngToContainerPoint(l[i]);const d=Math.hypot(q.x-p.x,q.y-p.y);if(!best||d<best.d)best={t,d}} }
  if(best&&best.d<30) open('t='+best.t.id); else if(sel) open('');
});

/* ---------- search ---------- */
const norm=s=>String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[׳'’`\-–·]/g,' ').replace(/\s+/g,' ').trim();
const INDEX=[
  ...ORDER.map(r=>({h:'r='+r,icon:'map',name:R[r].name,sub:'אזור',ltr:1,key:norm(R[r].name)})),
  ...tracks.map(t=>({h:'t='+t.id,icon:t.gem?'gem':'footprints',name:t.name,sub:`${R[t.region].name} · ${t.km_doc} ק"מ · ${XL[t.x]}`,ltr:1,key:norm(t.name),more:norm(t.he+' '+R[t.region].name)})),
  ...camps.map((c,i)=>({h:'c='+i,icon:'tent',name:c.name,sub:'חניון DOC · '+c.cat,ltr:1,ll:[c.lat,c.lng],key:norm(c.name+' camp campsite חניון')})),
  ...C.attractions.map((a,i)=>({h:'a='+i,icon:kind(a),name:a.n,sub:R[a.r].name,key:norm(a.n),more:norm(a.he+' '+R[a.r].name)})),
  ...C.gems.map((a,i)=>({h:'g='+i,icon:kind(a),name:a.n,sub:'מקום נסתר · '+R[a.r].name,key:norm(a.n),more:norm(a.he+' '+R[a.r].name)}))];
const q=$('q'), qres=$('qres');
const CATS=[['dump',['ריקון','dump','sanitary','תחנת ריקון','שפכים']],['food',['סופר','supermarket','מכולת','grocery','קניות','אוכל']],['fuel',['דלק','fuel','petrol','diesel','סולר','תדלוק']],['water',['מים','water','ברז']],['shower',['מקלחת','מקלחות','shower']],['laundry',['כביסה','מכבסה','laundry','laundromat']],['toilet',['שירותים','toilet','toilets']],['park',['חניון','holiday park','camping','קמפינג','חניון פרטי']],['hut',['בקתה','בקתות','hut','huts']],['free',['freedom','לינה חופשית','חינם']]];
const refPoint=()=>lastFix?lastFix[0]:[map.getCenter().lat,map.getCenter().lng];
function catResults(s){
  const c=CATS.find(([,w])=>w.some(x=>norm(x)===s||(s.length>=3&&norm(x).startsWith(s))));
  if(!c||!X.huts.length) return [];
  const [k]=c, p=refPoint(), from=lastFix?'ממך':'ממרכז המפה';
  if(k==='hut') return nearestOf(p,X.huts,6).map(({o,i,d})=>({h:'h='+i,icon:'house',name:o.n,sub:`${kmTxt(d)} ${from} · ${hutCost(o)[0]}`,ltr:1}));
  if(k==='free') return nearestOf(p,X.free.map((o,i)=>({...o,i})).filter(o=>o.t!=='Prohibited'),6).map(({o,d})=>({h:'f='+o.i,icon:'caravan',name:o.n,sub:`${kmTxt(d)} ${from} · לינה חופשית בתנאים`,ltr:1}));
  return nearestOf(p,X.poi.map((o,i)=>({...o,i})).filter(o=>o.k===k),6).map(({o,d})=>({h:'p='+o.i,icon:VK[k][0],name:poiName(o),sub:`${kmTxt(d)} ${from} · ${VK[k][1]}`,ltr:!!(o.name||o.brand)}));
}
function search(){
  const s=norm(q.value); if(!s){qres.hidden=true;return}
  const words=s.split(' ');
  const cats=catResults(s);
  const scored=INDEX.map(x=>{const k=x.key,m=x.more||'';let sc=0;
    if(k.startsWith(s))sc=3;else if((' '+k).includes(' '+s))sc=2.5;else if(k.includes(s))sc=2;else if(words.every(w=>k.includes(w)))sc=1.5;else if(words.every(w=>(k+' '+m).includes(w)))sc=1;return {x,sc}}).filter(r=>r.sc).sort((a,b)=>b.sc-a.sc).slice(0,cats.length?4:8);
  const ref=refPoint(); const withD=x=>x.ll?{...x,sub:`${x.sub} · ${kmTxt(hav(ref,x.ll))}`}:x;
  const all=[...cats.map(x=>({x})),...scored.map(r=>({x:withD(r.x)}))];
  q.setAttribute('aria-expanded','true');
  qres.innerHTML=all.length?all.map(({x})=>`<button role="option" data-h="${x.h}"><span class="qi">${ic(x.icon)}</span><span><b>${x.ltr?`<bdi dir="ltr">${esc(x.name)}</bdi>`:esc(x.name)}</b><small>${esc(x.sub)}</small></span></button>`).join(''):'<div class="sub" style="padding:10px">לא נמצא. נסו שם באנגלית, למשל Ben Lomond, או סוג מקום: סופר, דלק, ריקון, מקלחת, בקתה.</div>';
  qres.hidden=false;
  qres.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{qres.hidden=true;q.value='';$('qx').hidden=true;q.blur();open(b.dataset.h)});
}
q.addEventListener('input',()=>{$('qx').hidden=!q.value;search()});
$('qx').onclick=()=>{q.value='';$('qx').hidden=true;qres.hidden=true;q.focus()};
qres.addEventListener('keydown',e=>{const bs=[...qres.querySelectorAll('[data-h]')],i=bs.indexOf(document.activeElement);if(e.key==='ArrowDown'&&i<bs.length-1){e.preventDefault();bs[i+1].focus()}if(e.key==='ArrowUp'){e.preventDefault();(i>0?bs[i-1]:q).focus()}if(e.key==='Escape'){q.focus();qres.hidden=true}});
q.addEventListener('focus',()=>{if(mobile.matches&&sheet.dataset.state!=='peek')setSheet('peek');if(q.value)search()});
q.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){const f=qres.querySelector('[data-h]');if(f){e.preventDefault();f.focus()}}if(e.key==='Enter'){const f=qres.querySelector('[data-h]');if(f)f.click()}if(e.key==='Escape'){q.value='';$('qx').hidden=true;qres.hidden=true;q.blur()}});
document.addEventListener('click',e=>{if(!e.target.closest('.msearch'))qres.hidden=true});

/* ---------- more layers: DOC huts, freedom camping, and van services from OpenStreetMap ---------- */
const X={huts:[],free:[],poi:[]};
const VK={dump:['arrow-down-to-line','ריקון שירותים','#6b4f2a'],water:['glass-water','מים לשתייה','#0b6f99'],toilet:['toilet','שירותים ציבוריים','#4b6a8a'],shower:['shower-head','מקלחות','#0f8b8d'],laundry:['washing-machine','מכבסה','#5b5fc7'],fuel:['fuel','תחנת דלק','#c2410c'],food:['shopping-cart','סופרמרקט','#15803d'],park:['tent-tree','חניון פרטי','#0e7490']};
const vkOn=new Set(['dump','water','toilet','shower','laundry','fuel','food']);
const HK={'Basic/Bivvy Hut':'ביבק או בקתה בסיסית','Standard Hut':'בקתה רגילה','Serviced Hut':'בקתה עם שירותים','Serviced-Alpine Hut':'בקתה אלפינית עם שירותים','Great Walk Hut':'בקתת Great Walk'};
/* what covers a night, from the hut's type in DOC's data */
function hutCost(h){const k=h.k||'';
  if(/Great Walk/.test(k))return ['הזמנה מראש (Great Walk)','bad'];
  if(h.book)return ['הזמנה מראש','warn'];
  if(/Alpine/.test(k))return ['תשלום אלפיני, לא במנוי','warn'];
  if(/Basic/.test(k))return ['חינם','ok'];
  if(/Serviced/.test(k))return ['מנוי או כרטיס NZ$25','alt'];
  if(/Standard/.test(k))return ['מנוי או כרטיס NZ$15','alt'];
  return ['בדקו בדף DOC','alt']}
function hutNote(h){const k=h.k||'';
  if(/Great Walk/.test(k))return 'בקתת Great Walk: רק בהזמנה מראש, גם לאוהל לידה.';
  if(h.book)return 'צריך להזמין מראש. הקישור להזמנה נמצא בדף הבקתה ב-DOC. חלק מהבקתות, כמו ב-Old Ghost Road, מוזמנות דרך הארגון שמפעיל אותן.';
  if(/Alpine/.test(k))return 'בקתה אלפינית: Backcountry Hut Pass וכרטיס רגיל לא תקפים בה. משלמים לפי ההוראות בדף הבקתה.';
  if(/Basic/.test(k))return 'בקתה בסיסית או ביבק: חינם, לפי סדר הגעה.';
  if(/Serviced/.test(k))return 'לפי סדר הגעה. Backcountry Hut Pass (NZ$140 לשנה) או כרטיס ללילה, NZ$25 לאדם.';
  if(/Standard/.test(k))return 'לפי סדר הגעה. Backcountry Hut Pass (NZ$140 לשנה) או כרטיס ללילה, NZ$15 לאדם.';
  return 'ל-DOC אין כאן סוג בקתה. בדקו בדף הבקתה מה המחיר.'}
const FREE_C=[[/self.?contained/i,'רק לרכב self-contained'],[/no more than (4|four) nights/i,'עד 4 לילות בחודש קלנדרי'],[/maximum of 2 nights/i,'עד 2 לילות בחודש קלנדרי'],[/5\.00 ?pm to 9/i,'רק בין 17:00 ל-9:00'],[/1 November to 30 April/i,'ההגבלות חלות בין 1 בנובמבר ל-30 באפריל'],[/tenting only/i,'רק לאוהלים']];
const freeCond=c=>{for(const [re,he] of FREE_C) if(re.test(c)) return esc(he); return `<span dir="ltr">${esc(c)}</span>`};
const poiName=p=>p.name||p.brand||VK[p.k][1];
layers.huts=L.layerGroup().addTo(map); layers.stay=L.layerGroup(); layers.van=L.layerGroup();
const mkCache=new Map();
function mk(key,ll,cls,icon,size,go,title){
  let m=mkCache.get(key);
  if(!m){m=L.marker(ll,{icon:L.divIcon({className:'',html:`<div class="hitw"><div class="mk ${cls}">${ic(icon)}</div></div>`,iconSize:[size,size],iconAnchor:[size/2,size/2]}),title,keyboard:true});m.on('click',e=>{L.DomEvent.stop(e);open(go)});mkCache.set(key,m)}
  return m;
}
let zoomHint=0, VAN_ORDER=[], hintArmed=false;
const VRANK=['dump','shower','laundry','fuel','food','water','toilet'];
function renderExtra(){
  if(!X.huts.length) return;
  const z=map.getZoom(), b=map.getBounds().pad(.25);
  let capped=0;
  const fill=(layer,minZ,list)=>{layer.clearLayers();if(!map.hasLayer(layer)||z<minZ)return 0;let n=0;for(const [o,make] of list){if(!b.contains([o.lat,o.lng]))continue;if(n>=500){capped++;continue}make().addTo(layer);n++}return n};
  fill(layers.huts,9,X.huts.map((h,i)=>[h,()=>mk('h'+i,[h.lat,h.lng],'hut'+(h.open?'':' closed'),'house',34,'h='+i,h.n)]));
  fill(layers.stay,9,[...X.free.map((f,i)=>[f,()=>mk('f'+i,[f.lat,f.lng],f.t==='Prohibited'?'ban':'free',f.t==='Prohibited'?'ban':'caravan',32,'f='+i,f.n)]),
    ...X.poi.map((p,i)=>[p,i]).filter(([p])=>p.k==='park').map(([p,i])=>[p,()=>mk('p'+i,[p.lat,p.lng],'v park','tent-tree',30,'p='+i,poiName(p))])]);
  fill(layers.van,11,VAN_ORDER.filter(([p])=>vkOn.has(p.k)&&(z>=13||(p.k!=='toilet'&&p.k!=='water'))).map(([p,i])=>[p,()=>mk('p'+i,[p.lat,p.lng],'v '+p.k,VK[p.k][0],30,'p='+i,poiName(p))]));
  if(capped) mapNote(`מוצגים 500 סימנים. ${capped} נוספים יופיעו כשתתקרבו.`,'hint');
  const want=[[layers.huts,9,'בקתות'],[layers.stay,9,'מקומות לינה'],[layers.van,11,'שירותי ואן']].filter(([l,mz])=>map.hasLayer(l)&&z<mz);
  if(want.length&&hintArmed&&Date.now()-zoomHint>15000){zoomHint=Date.now();hintArmed=false;mapNote(`התקרבו במפה כדי לראות ${want.map(w=>w[2]).join(' ו')}.`,'hint')}
  else if(!want.length&&!capped&&$('mapnote').classList.contains('hint')) $('mapnote').hidden=true;
}
map.on('moveend',renderExtra);
document.querySelectorAll('[data-vk]').forEach(b=>b.onclick=()=>{const k=b.dataset.vk;vkOn.has(k)?vkOn.delete(k):vkOn.add(k);b.setAttribute('aria-pressed',vkOn.has(k));renderExtra()});
const nearestOf=(p,list,n)=>list.map((o,i)=>({o,i,d:hav(p,[o.lat,o.lng])})).sort((a,b)=>a.d-b.d).slice(0,n);
const kmTxt=d=>d<1?`${Math.round(d*1000)} מ'`:`${d<10?d.toFixed(1):Math.round(d)} ק"מ`;
const tag=(t,c='')=>`<span class="tag ${c}">${t}</span>`;
const FAC=[[/^Toilets - non-flush/,'שירותי בור','toilet'],[/^Toilets - flush/,'שירותים עם הדחה','toilet'],[/^Mattresses/,'מזרנים','bed-double'],[/^Heating/,'הסקה','flame'],[/^Water from stream/,'מים מנחל','droplets'],[/^Water from tap - not treated/,'מים מברז, לא מטופלים','droplets'],[/boil before use/i,'להרתיח לפני שתייה','triangle-alert'],[/^Water from tap - treated|^Water suitable for drinking/,'מי שתייה מברז','glass-water'],[/^Lighting/,'תאורה','lightbulb'],[/^Cooking|^Cookers/,'בישול','flame'],[/^Shelter for cooking/,'סככת בישול','house'],[/^Non-powered/,'מקומות בלי חשמל','tent'],[/^Powered sites/,'מקומות עם חשמל','zap'],[/^Wheelchair/,'נגיש לכיסא גלגלים','check'],[/^Campfires/,'מותר להדליק מדורה, בהגבלות','flame'],[/^Boat Launching/,'השקת סירות','sailboat'],[/^Shower - hot/,'מקלחת חמה','shower-head'],[/^Shower - cold/,'מקלחת קרה','shower-head'],[/Jetty/,'מזח','sailboat'],[/^BBQ/,'מנגל','flame'],[/^Phone/,'טלפון','check'],[/^Shop/,'חנות','shopping-cart'],[/^Dump station/,'תחנת ריקון','arrow-down-to-line']];
function facTags(fac){
  const parts=String(fac||'').split(',').map(x=>x.trim()).filter(Boolean), out=[], seen=new Set();
  for(const x of parts){const m=FAC.find(([re])=>re.test(x));const key=m?m[1]:x;if(seen.has(key))continue;seen.add(key);out.push(m?tag(`${ic(m[2])}${m[1]}`):tag(`<span dir="ltr">${esc(x)}</span>`))}
  const water=[...seen].some(x=>/^מ(ים|י) /.test(x));
  return out.map(t=>t.includes('>Water supply<')?(water?'':tag(`${ic('droplets')}מים`)):t).join('');
}
function hutRow(h,i,extra){const [c,cls]=hutCost(h);return `<button data-go="h=${i}"><span>${ic('house','hutc')}<span dir="ltr">${esc(h.n)}</span></span><small>${extra?extra+' · ':''}${h.b?h.b+' מיטות · ':''}${c}</small></button>`}
/* huts within a kilometre of a track, in walking order */
function hutsOnTrack(t){
  if(!X.huts.length) return '';
  const out=[];
  X.huts.forEach((h,i)=>{const p=[h.lat,h.lng];let best=1e9,at=0;t.main.forEach((q,j)=>{const d=hav(p,q);if(d<best){best=d;at=j}});
    let side=1e9;for(const l of t.lines.slice(1)) for(const q of l) side=Math.min(side,hav(p,q));
    if(best<=0.6) out.push({h,i,km:t.cum[at],d:best});
    else if(side<=0.6) out.push({h,i,km:null,d:side})});
  if(!out.length) return '';
  out.sort((a,b)=>(a.km??1e9)-(b.km??1e9));
  return `<div class="k">בקתות על השביל</div><div class="list">${out.map(({h,i,km,d})=>hutRow(h,i,km==null?'בקטע צדדי':`ק"מ ${km.toFixed(1)}${d>0.25?`, ${Math.round(d*1000)} מ' מהשביל`:''}`)).join('')}</div>`;
}
function hutsInRegion(ts){
  if(!X.huts.length||!ts.length) return '';
  const pts=ts.flatMap(t=>t.lines.flat().filter((_,j)=>j%3===0));
  const out=X.huts.map((h,i)=>({h,i,d:Math.min(...pts.map(q=>hav([h.lat,h.lng],q)))})).filter(x=>x.d<=1).sort((a,b)=>a.h.n.localeCompare(b.h.n)).slice(0,20);
  return out.length?`<div class="k">בקתות על השבילים באזור</div><div class="list">${out.map(({h,i})=>hutRow(h,i)).join('')}</div>`:'';
}
function servicesNear(p,kinds,title){
  if(!X.poi.length) return '';
  const rows=[];
  for(const k of kinds||['dump','water','toilet','fuel','food','shower','laundry','park']){
    const n=nearestOf(p,X.poi.map((o,i)=>({...o,i})).filter(o=>o.k===k),1)[0]; if(!n||n.d>80) continue;
    rows.push(`<button data-go="p=${n.o.i}"><span>${ic(VK[k][0],'vk-'+k)}<span><b>${VK[k][1]}</b> <span dir="auto" class="sub">${esc(n.o.name||n.o.brand||'')}</span></span></span><small>${kmTxt(n.d)} באוויר</small></button>`);
  }
  const fr=nearestOf(p,X.free.map((o,i)=>({...o,i})).filter(o=>o.t!=='Prohibited'),1)[0];
  if(fr&&fr.d<80&&(!kinds||kinds.includes('park'))) rows.push(`<button data-go="f=${fr.o.i}"><span>${ic('caravan','ok')}<span><b>לינה חופשית (DOC)</b> <span dir="ltr" class="sub">${esc(fr.o.n)}</span></span></span><small>${kmTxt(fr.d)} באוויר</small></button>`);
  const hu=nearestOf(p,X.huts,1)[0];
  if(hu&&hu.d<80&&!kinds) rows.push(hutRow(hu.o,hu.i,kmTxt(hu.d)));
  return rows.length?`<div class="k">${title||'שירותים קרובים'}</div><div class="list">${rows.join('')}</div>`:'';
}
function selectHut(i){
  const h=X.huts[i]; if(!h) return clearSel();
  sel='h'+i; layers.sel.clearLayers(); dim(null);
  L.circleMarker([h.lat,h.lng],{radius:22,color:'#d9541e',weight:3,fill:false,interactive:false}).addTo(layers.sel); selMk([h.lat,h.lng],'hut'+(h.open?'':' closed'),'house').addTo(layers.sel);
  const [cost,cc]=hutCost(h);
  const near=tracks.map(t=>({t,d:Math.min(...t.lines.flat().map(q=>hav([h.lat,h.lng],q)))})).filter(x=>x.d<3).sort((a,b)=>a.d-b.d).slice(0,5);
  const url=h.url?(h.url.startsWith('http')?h.url:`https://www.doc.govt.nz/link/${h.url}.aspx`):'';
  show(`${head(`${esc(HK[h.k]||h.k||'בקתה')}${h.place?` · <span dir="ltr">${esc(h.place)}</span>`:''}`,esc(h.n),true)}
  <div class="tags">${tag(cost,'cost-'+cc)}${h.b?tag(`${ic('bed-double')}${h.b} מיטות`):''}${h.open?'':tag('סגורה','x2')}</div>
  <div class="acts">${url?`<a class="btn pri" href="${esc(url)}" target="_blank" rel="noopener">${ic('external-link')}דף הבקתה ב-DOC</a>`:''}<button class="btn" data-share="${esc(h.n)}">${ic('share-2')}שיתוף</button></div>
  ${h.fac?`<div class="k">מתקנים</div><div class="tags">${facTags(h.fac)}</div>`:''}
  <p class="note">${hutNote(h)}</p><p class="sub">${ic('info')} לפי סוג הבקתה בנתוני DOC. בדקו בדף הבקתה לפני היציאה.</p>
  ${coords([h.lat,h.lng])}
  ${near.length?`<div class="k">שבילים קרובים</div><div class="list">${near.map(({t,d})=>`<button data-t="${t.id}"><span dir="ltr">${esc(t.name)}</span><small>${kmTxt(d)}</small></button>`).join('')}</div>`:''}
  <div class="k">תחזית ל-7 ימים</div><div data-wx="h${i}"></div>`,'half');
  fit(L.latLngBounds([[h.lat,h.lng],[h.lat,h.lng]]),Math.max(map.getZoom(),13));
  weather('h'+i,[{lat:h.lat,lng:h.lng,l:''}]);
}
function selectFree(i){
  const f=X.free[i]; if(!f) return clearSel();
  sel='f'+i; layers.sel.clearLayers(); dim(null);
  const no=f.t==='Prohibited';
  L.circleMarker([f.lat,f.lng],{radius:20,color:no?'#b8321a':'#15803d',weight:3,fill:false,interactive:false}).addTo(layers.sel); selMk([f.lat,f.lng],no?'ban':'free',no?'ban':'caravan').addTo(layers.sel);
  show(`${head(no?'שטח DOC · אסור ללון כאן':'שטח DOC · לינה חופשית בתנאים',esc(f.n),true)}
  <div class="tags">${no?tag(`${ic('ban')}אסור ללון`,'x2'):tag(`${ic('caravan')}מותר בתנאים`,'cost-ok')}</div>
  ${f.c.length?`<div class="k">תנאים</div><ul class="conds">${f.c.map(c=>`<li>${freeCond(c)}</li>`).join('')}</ul>`:''}
  <div class="acts"><a class="btn pri" href="${gmap([f.lat,f.lng])}" target="_blank" rel="noopener">${ic('navigation-2')}ניווט</a><button class="btn" data-share="${esc(f.n)}">${ic('share-2')}שיתוף</button></div>
  <p class="sub">${ic('info')} מתוך רשימת השטחים של DOC שבהם הלינה החופשית מוגבלת או אסורה. ברוב שטחי DOC האחרים מותר ללון ברכב self-contained, אלא אם שלט אומר אחרת. מחוץ לשטחי DOC חלים כללי המועצה המקומית.</p>
  ${coords([f.lat,f.lng])}`,'half');
  fit(L.latLngBounds([[f.lat,f.lng],[f.lat,f.lng]]),Math.max(map.getZoom(),13));
}
function selectPoi(i){
  const p=X.poi[i]; if(!p) return clearSel();
  sel='p'+i; layers.sel.clearLayers(); dim(null);
  L.circleMarker([p.lat,p.lng],{radius:20,color:VK[p.k][2],weight:3,fill:false,interactive:false}).addTo(layers.sel); selMk([p.lat,p.lng],'v '+p.k,VK[p.k][0]).addTo(layers.sel);
  const yn=(v,t)=>v==='yes'?tag(`${ic('check')}${t}`,'cost-ok'):v==='no'?tag(`${ic('x')}${t}`):'';
  const fee=p.fee==='no'?tag('חינם','cost-ok'):p.charge?tag(`<span dir="ltr">${esc(p.charge)}</span>`):p.fee==='yes'?tag('בתשלום'):'';
  show(`${head(`${ic(VK[p.k][0])} ${VK[p.k][1]}`,esc(poiName(p)),!!(p.name||p.brand))}
  <div class="tags">${fee}${p.k==='park'?yn(p.shower,'מקלחת')+yn(p.drinking_water,'מים')+yn(p.toilets,'שירותים')+yn(p.power_supply,'חשמל')+yn(p.caravans,'ואנים'):''}</div>
  ${p.opening_hours?`<div class="pt">${ic('calendar-days')}<code dir="ltr">${esc(p.opening_hours)}</code></div>`:''}
  ${p.operator&&p.operator!==p.name?`<p class="sub" dir="auto">${esc(p.operator)}</p>`:''}
  <div class="acts"><a class="btn pri" href="${gmap([p.lat,p.lng])}" target="_blank" rel="noopener">${ic('navigation-2')}ניווט</a>${p.website?`<a class="btn" href="${esc(p.website)}" target="_blank" rel="noopener">${ic('external-link')}אתר</a>`:''}<button class="btn" data-share="${esc(poiName(p))}">${ic('share-2')}שיתוף</button></div>
  ${coords([p.lat,p.lng])}
  <p class="src">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors (ODbL). ייתכן שהמידע לא עדכני.</p>`,'half');
  fit(L.latLngBounds([[p.lat,p.lng],[p.lat,p.lng]]),Math.max(map.getZoom(),14));
}
X.ready=fetch('extra.json').then(r=>r.ok?r.json():null).then(d=>{
  if(!d) return;
  Object.assign(X,d);
  VAN_ORDER=X.poi.map((p,i)=>[p,i]).filter(([p])=>p.k!=='park').sort((a,b)=>VRANK.indexOf(a[0].k)-VRANK.indexOf(b[0].k));
  X.huts.forEach((h,i)=>INDEX.push({h:'h='+i,icon:'house',name:h.n,sub:`${HK[h.k]||'בקתה'} · ${hutCost(h)[0]}`,ltr:1,ll:[h.lat,h.lng],key:norm(h.n+' hut')}));
  X.free.forEach((f,i)=>INDEX.push({h:'f='+i,icon:f.t==='Prohibited'?'ban':'caravan',name:f.n,sub:f.t==='Prohibited'?'שטח DOC · אסור ללון':'לינה חופשית בתנאים (DOC)',ltr:1,ll:[f.lat,f.lng],key:norm(f.n)}));
  X.poi.forEach((p,i)=>{if((p.k==='park'||p.k==='food'||p.k==='fuel'||p.k==='laundry'||p.k==='dump')&&(p.name||p.brand))INDEX.push({h:'p='+i,icon:VK[p.k][0],name:poiName(p),sub:VK[p.k][1],ltr:1,ll:[p.lat,p.lng],key:norm(poiName(p)+' '+(p.brand||''))})});
  renderExtra();
  /* the open card can now list huts and services */
  noFit=true;
  try{ if(sel==='me'&&lastFix) whereAmI(...lastFix); else if(sel&&/^(t|r)/.test(sel)) apply(location.hash.slice(1)) } finally { noFit=false }
}).catch(()=>{});

/* ---------- plan view ---------- */
function renderPlan(){
  let day=1;
  $('plansub').textContent=part==='all'?`6 שבועות: ${allDays} ימים, ועוד ימי רזרבה למזג אוויר. החלק הצפוני מסומן בצהוב.`:`4 שבועות: ${coreDays} ימים, בלי החלק הצפוני. מ-Christchurch נוסעים ישר ל-Arthur's Pass.`;
  $('plan').innerHTML=C.plan.map(p=>{const on=inPart(p.p);const s=on?day:null;if(on)day+=p.d;return `<button class="step ${p.p}${on?'':' off'}" data-pr="${p.r}" ${on?'':'disabled'}><div class="days"><span dir="ltr">${on?(p.d>1?`${s}–${s+p.d-1}`:s):'—'}</span><small>${p.d} ${p.d>1?'ימים':'יום'}</small></div><div><h3><bdi dir="ltr">${esc(R[p.r].name)}</bdi></h3><div>${rich(p.he)}</div><small class="more">${(n=>n===1?'שביל אחד':n+' שבילים')(tracks.filter(t=>t.region===p.r).length)} <span aria-hidden="true">·</span> הצגה במפה ${ic('arrow-left')}</small></div></button>`}).join('');
  document.querySelectorAll('[data-pr]').forEach(b=>b.onclick=()=>open('r='+b.dataset.pr));
  bidi($('plan'));
}
function renderGems(){
  const items=[...tracks.filter(t=>t.gem&&inPart(t.part)).map(t=>({h:'t='+t.id,n:t.name,r:t.region,s:`${t.km_doc} ק"מ · ↗${nf(t.up)}`})),...C.gems.map((a,i)=>({h:'g='+i,n:a.n,icon:kind(a),r:a.r,s:''})).filter(x=>inPart(R[x.r].part))].sort((a,b)=>ORDER.indexOf(a.r)-ORDER.indexOf(b.r));
  const el=$('gemlist');
  el.innerHTML=items.map(x=>`<button data-h="${x.h}"><span><b dir="auto">${ic(x.icon||'footprints','gemc')} ${esc(x.n)}</b><br><small dir="ltr">${esc(R[x.r].name)}</small></span><small>${x.s}</small></button>`).join('');
  el.querySelectorAll('button').forEach(b=>b.onclick=()=>open(b.dataset.h));
}
document.querySelectorAll('[data-mt]').forEach(a=>a.onclick=e=>{e.preventDefault();open('t='+a.dataset.mt)});

/* ---------- tracks view: filter, sort, open ---------- */
let sortK='region',sortDir=1;
const F={q:'',r:'',x:'',m:''};
function fillRegions(){if(F.r&&!inPart(R[F.r].part))F.r='';$('fr').innerHTML='<option value="">כל האזורים</option>'+ORDER.filter(r=>inPart(R[r].part)).map(r=>`<option value="${r}"${F.r===r?' selected':''}>${esc(R[r].name)}</option>`).join('')}
fillRegions();
const val=(t,k)=>k==='region'?ORDER.indexOf(t.region):k==='km'?t.km_doc:k==='mode'?MODE[t.mode]:t[k];
function renderTable(){
  const s=norm(F.q);
  const rows=tracks.filter(t=>inPart(t.part)&&(!F.r||t.region===F.r)&&(F.x===''||t.x==+F.x)&&(!F.m||t.mode===F.m)&&(!s||norm(t.name+' '+t.he+' '+R[t.region].name).includes(s)))
    .sort((a,b)=>{const x=val(a,sortK),y=val(b,sortK);return (x>y?1:x<y?-1:0)*sortDir||ORDER.indexOf(a.region)-ORDER.indexOf(b.region)});
  $('fcount').textContent=`${rows.length} שבילים`;
  document.querySelector('#tbl tbody').innerHTML=rows.map(t=>`<tr tabindex="0" data-id="${t.id}"><td class="nm">${t.gem?ic('gem','gemc')+' ':''}${esc(t.name)}</td><td dir="ltr" style="text-align:right">${esc(R[t.region].name)}</td><td>${MODE[t.mode]}</td><td class="n">${t.km_doc}</td><td class="n">${t.partial?'~':''}${nf(t.up)}</td><td class="n">${nf(t.maxEl)}</td><td dir="ltr" style="text-align:right">${esc(t.time)}</td><td><span class="tag x${t.x}">${XL[t.x]}</span></td></tr>`).join('')||'<tr><td colspan="8" class="sub">אין שבילים שמתאימים לסינון.</td></tr>';
  $('tcards').innerHTML=rows.map(t=>`<button class="tcard" data-id="${t.id}"><b>${t.gem?ic('gem','gemc')+' ':''}<bdi dir="ltr">${esc(t.name)}</bdi></b><span class="tag x${t.x}">${XL[t.x]}</span><small><span dir="ltr">${esc(R[t.region].name)}</span> · ${MODE[t.mode]}</small><span class="num">${t.km_doc} ק"מ · ↗ ${t.partial?'~':''}${nf(t.up)} מ' · עד ${nf(t.maxEl)} מ' · <span dir="ltr">${esc(t.time)}</span></span></button>`).join('')||'<p class="sub">אין שבילים שמתאימים לסינון.</p>';
  $('tcards').querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>open('t='+b.dataset.id));
  document.querySelectorAll('#tbl tbody tr[data-id]').forEach(tr=>{const go=()=>open('t='+tr.dataset.id);tr.onclick=go;tr.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});
  document.querySelectorAll('#tbl th').forEach(th=>th.setAttribute('aria-sort',th.dataset.k===sortK?(sortDir>0?'ascending':'descending'):'none'));
}
document.querySelectorAll('#tbl th').forEach(th=>{th.tabIndex=0;const go=()=>{const k=th.dataset.k;sortDir=sortK===k?-sortDir:1;sortK=k;const o=[...$('fs').options].find(o=>o.value===`${k}:${sortDir}`);$('fs').value=o?o.value:'';renderTable()};th.onclick=go;th.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});
$('fq').addEventListener('input',e=>{F.q=e.target.value;renderTable()});
$('fr').addEventListener('change',e=>{F.r=e.target.value;renderTable()});
$('fm').addEventListener('change',e=>{F.m=e.target.value;renderTable()});
$('fs').addEventListener('change',e=>{const [k,d]=e.target.value.split(':');sortK=k;sortDir=+d;renderTable()});
document.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{F.x=b.dataset.fx;document.querySelectorAll('[data-fx]').forEach(x=>x.setAttribute('aria-pressed',x===b));renderTable()});
addEventListener('claude:export',e=>e.detail.setRows('#tbl',tracks.map(t=>({'שביל':t.name,'אזור':R[t.region].name,'סוג':MODE[t.mode],'ק"מ':t.km_doc,'עלייה':t.up,'גובה מרבי':t.maxEl,'זמן DOC':t.time,'רמה':XL[t.x],'הערות':t.he,'DOC':t.url,'התחלה':t.start.join(', ')}))));

/* van compare */
const V=[['שכירות, תקציבי','#0f8fc4',5000,7000,'כ-NZ$140 ליום × 42, ועוד ביטוח'],['קנייה, הפסד במכירה','#1f7a5c',2000,4000,'קונים ב-~10,000 ומוכרים ב-6,500–8,000'],['קנייה, עלויות נוספות','#c9a227',600,1500,'בדיקה, ביטוח, רישוי ותיקונים']];
const vmax=8000;
document.getElementById('cmp').innerHTML=V.map(([n,c,a,b,s])=>`<div class="row"><div><b>${n}</b> <b dir="ltr" class="amt">NZ$${a.toLocaleString('en')}–${b.toLocaleString('en')}</b><div class="sub">${s}</div></div><div class="track"><div class="fill" style="width:${b/vmax*100}%;background:${c}"></div></div></div>`).join('');

/* tips */
const TIPS=[
 ['בטיחות',['🔴 שכרו משואת מצוקה (PLB): בערך NZ$30 ל-3 ימים. יש עשרות נקודות השכרה, למשל מרכז ה-DOC ב-Te Anau ו-Macpac ב-Wānaka. החילוץ בניו זילנד חינם.','לפני כל טרק, השאירו תוכנית עם תאריך חזרה ב-AdventureSmart.','🔴 חציית נהרות היא הסכנה מספר 1. אחרי גשם מחכים שהמים ירדו, גם יום שלם.','תחזית לרכסים: MetService mountain forecasts. בפיורדלנד ובחוף המערבי השאירו ימי רזרבה.','השבילים טכניים, עם שורשים, בוץ ולוחות סלע. אל תתכננו לפי קצב ריצה בכביש.']],
 ['בקתות ואישורים',['Great Walk ביום אחד לא דורש הזמנה. לילה בבקתת Great Walk עולה לתייר כ-NZ$132.','כרטיס ללילה עולה NZ$15 בבקתה רגילה ו-NZ$25 בבקתה עם שירותים, וקונים אותו באתר ה-DOC. Backcountry Hut Pass שנתי עולה NZ$140. בקתות אלפיניות ובקתות להזמנה לא כלולות.','בקתות שצריך להזמין עכשיו: Mueller Hut, ‏Welcome Flat (Copland), ‏Angelus Hut. מזמינים ב-bookings.doc.govt.nz.','ישראלים: NZeTA ומס תיירות (IVL). הפטור מוויזה הוא עד 3 חודשים.']],
 ['מרוצים בזמן שלכם',['🏁 Shotover Moonlight, ‏Queenstown: ‏20 בפברואר 2027, מרחקים של 10–56 ק"מ.','🏁 Old Ghost Ultra, ‏85 ק"מ: ‏20 בפברואר 2027.','🏁 Motatapu, מ-Wānaka עד Arrowtown: ‏6 במרץ 2027, 15–52 ק"מ. בתוכנית של 6 שבועות אתם ב-Wānaka בדיוק אז.','בדקו את ההרשמה באתר המארגנים. התאריכים לקוחים מלוחות שנה חיצוניים.']],
 ['ואן ויומיום',['🔴 ביוסקיוריטי: נקו את נעלי השטח ואת האוהל לפני הטיסה, והצהירו עליהם בנחיתה. בודקים את זה ברצינות.','"Check, Clean, Dry": בין נהרות, נקו וייבשו ציוד שנרטב, נגד האצה Didymo.','קמפינג חופשי מותר רק עם green warrant. חניוני DOC עולים בערך NZ$10–25 ללילה. מקלחות יש בחניוני Holiday Park ובבריכות עירוניות.','אפליקציות: CamperMate ו-Rankers לחניונים, ו-NZ Topo50 במפות אופליין. ברוב ההרים אין קליטה.','מלאו דלק ואוכל לפני Haast Pass ולפני החוף המערבי. Pak\'nSave היא רשת הסופרמרקטים הזולה ביותר.','זבובי חול: דוחה כמו Bushman. תוכי קיאה: אל תשאירו נעליים בחוץ.','שעות אור: באמצע פברואר מחשיך בערך ב-20:45, ובסוף מרץ בערך ב-19:45.']]
];
document.getElementById('tipcols').innerHTML=TIPS.map(([h,l])=>`<div class="box"><h3>${h}</h3><ul>${l.map(x=>`<li>${rich(x)}</li>`).join('')}</ul></div>`).join('');

/* ---------- GPX, built in the browser so it works offline ---------- */
const slug=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w]+/g,'-').replace(/^-|-$/g,'').toLowerCase()||'track';
const xe=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function gpx(ts,wpts){
  const w=wpts.map(p=>`<wpt lat="${p.lat}" lon="${p.lng}"><name>${xe(p.name)}</name>${p.desc?`<desc>${xe(p.desc)}</desc>`:''}${p.sym?`<sym>${p.sym}</sym>`:''}</wpt>`).join('\n');
  const tk=ts.map(t=>`<trk><name>${xe(t.name)}</name><desc>${xe(`${t.km_doc} km · +${t.up} m · ${t.time} · DOC ${t.difficulty}`)}</desc><link href="${xe(t.url)}"/>${t.lines.map(l=>`<trkseg>${l.map(p=>`<trkpt lat="${p[0]}" lon="${p[1]}"/>`).join('')}</trkseg>`).join('')}</trk>`).join('\n');
  const st=ts.length===1?[{lat:ts[0].start[0],lng:ts[0].start[1],name:ts[0].name+' (start)',sym:'Trailhead'},...(ts[0].loop?[]:[{lat:ts[0].end[0],lng:ts[0].end[1],name:ts[0].name+' (end)',sym:'Flag, Red'}])]:[];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="nz-south-island" xmlns="http://www.topografix.com/GPX/1/1">\n${st.map(p=>`<wpt lat="${p.lat}" lon="${p.lng}"><name>${xe(p.name)}</name><sym>${p.sym}</sym></wpt>`).join('\n')}\n${w}\n${tk}\n</gpx>\n`;
}
function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/gpx+xml'}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}
document.querySelectorAll('[data-gpxall]').forEach(b=>b.onclick=()=>download('nz-south-island.gpx',gpx(tracks.filter(t=>inPart(t.part)),[
  ...camps.map(c=>({lat:c.lat,lng:c.lng,name:'DOC '+c.name,desc:c.cat,sym:'Campground'})),
  ...C.attractions.map(a=>({lat:a.lat,lng:a.lng,name:a.n,desc:a.he,sym:'Scenic Area'})),
  ...C.gems.map(a=>({lat:a.lat,lng:a.lng,name:a.n+' (hidden gem)',desc:a.he,sym:'Scenic Area'})),
  ...X.huts.map(h=>({lat:h.lat,lng:h.lng,name:h.n,desc:`${h.k}${h.b?', '+h.b+' bunks':''}${h.book?', book ahead':''}`,sym:'Lodge'}))])));

/* ---------- weather: Open-Meteo, the last answer kept for offline ---------- */
const WMO=c=>{const n=c===0?'sun':c<=2?'cloud-sun':c===3?'cloud':c<=48?'cloud-fog':c<=57?'cloud-drizzle':c<=67?'cloud-rain':c<=77?'cloud-snow':c<=82?'cloud-rain':c<=86?'cloud-snow':'cloud-lightning';return ic(n,'wi'+(n==='sun'?' sun':''))};
const ago=ms=>{const m=Math.round(ms/60000);return m<1?'עכשיו':m<60?`לפני ${m} דק'`:m<48*60?`לפני ${Math.round(m/60)} שע'`:`לפני ${Math.round(m/1440)} ימים`};
async function weather(key,pts){
  const el=()=>panel.querySelector(`[data-wx="${key}"]`);
  const k='wx:'+key, old=store.get(k);
  const show=(rec,note)=>{const e=el();if(e)e.innerHTML=wxHtml(rec,pts)+`<div class="src">Open-Meteo · ${ago(Date.now()-rec.at)}${note?' · '+note:''}</div>`};
  if(old) show(old,navigator.onLine?'מתעדכן…':'עותק שמור, אין רשת');
  else {const e=el();if(e)e.innerHTML=`<div class="sub">${navigator.onLine?'טוען תחזית…':'אין רשת, ואין תחזית שמורה למקום הזה. פתחו אותו פעם אחת עם רשת כדי לשמור.'}</div>`}
  if(!navigator.onLine) return;
  const qs=new URLSearchParams({latitude:pts.map(p=>p.lat.toFixed(3)).join(','),longitude:pts.map(p=>p.lng.toFixed(3)).join(','),daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max',timezone:'Pacific/Auckland',forecast_days:'7'});
  if(pts.every(p=>p.el!=null)) qs.set('elevation',pts.map(p=>Math.round(p.el)).join(','));
  try{
    const r=await fetch('https://api.open-meteo.com/v1/forecast?'+qs,{cache:'no-store'}); if(!r.ok) throw 0;
    let d=await r.json(); if(!Array.isArray(d)) d=[d];
    const rec={at:Date.now(),d:d.map(x=>x.daily)}; store.set(k,rec); show(rec);
  }catch{ if(old) show(old,'עותק שמור'); else {const e=el();if(e)e.innerHTML='<div class="sub">התחזית לא נטענה.</div>'} }
}
const todayNZ=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Pacific/Auckland'}).format(new Date());
const deg=v=>v==null?'—':`<bdi dir="ltr">${Math.round(v)}°</bdi>`;
/* when a region opens online, save the forecast of each of its tracks for use offline */
async function prefetch(ts){
  const want=ts.filter(t=>{const o=store.get('wx:t'+t.id);return !o||Date.now()-o.at>3*36e5});
  if(!navigator.onLine||!want.length) return;
  const pts=want.flatMap(t=>{const hp=highAt(t);return [[t.start[0],t.start[1],t.profile?.[0]??t.minEl],[hp[0],hp[1],t.maxEl]]});
  const qs=new URLSearchParams({latitude:pts.map(p=>p[0].toFixed(3)).join(','),longitude:pts.map(p=>p[1].toFixed(3)).join(','),elevation:pts.map(p=>Math.round(p[2])).join(','),daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max',timezone:'Pacific/Auckland',forecast_days:'7'});
  try{const r=await fetch('https://api.open-meteo.com/v1/forecast?'+qs,{cache:'no-store'});if(!r.ok)return;let d=await r.json();if(!Array.isArray(d))d=[d];
    want.forEach((t,i)=>store.set('wx:t'+t.id,{at:Date.now(),d:[d[2*i].daily,d[2*i+1].daily]}))}catch{}
}
function wxHtml(rec,pts){
  const all=rec.d[0].time, hi=rec.d[rec.d.length-1], lo=rec.d[0], warns=[], today=todayNZ();
  const idx=all.map((t,i)=>i).filter(i=>all[i]>=today);
  if(!idx.length) return '<div class="stale">התחזית השמורה ישנה מדי ואין בה ימים קדימה. פתחו את המקום שוב עם רשת.</div>';
  const age=Date.now()-rec.at;
  const wd=['א','ב','ג','ד','ה','ו','ש'];
  const cells=idx.map(i=>{const t=all[i];
    const g=Math.max(...rec.d.map(x=>x.wind_gusts_10m_max[i]??0)), pr=Math.max(...rec.d.map(x=>x.precipitation_sum[i]??0)), tmin=hi.temperature_2m_min[i], frost=tmin!=null&&tmin<=0;
    const bad=g>=70||pr>=25||frost; const dn=(t===today?'היום':wd[new Date(t+'T12:00').getDay()]+"'")+' '+(+t.slice(8));
    if(g>=70) warns.push(`${ic('wind','bad')}${dn}: משבי רוח עד ${Math.round(g)} קמ"ש${pts.length>1?' ברכס':''}.`);
    if(pr>=25) warns.push(`${ic('triangle-alert','bad')}${dn}: ${Math.round(pr)} מ"מ גשם. נחלים עולים מהר, אל תחצו.`);
    else if(pr>=10) warns.push(`${ic('cloud-rain','warn')}${dn}: ${Math.round(pr)} מ"מ גשם.`);
    if(frost) warns.push(`${ic('snowflake','cold')}${dn}: ${deg(tmin)}${pts.length>1?' בנקודה הגבוהה':''}, קרה ושלג אפשריים.`);
    return `<div class="${bad?'warn':''}" title="${t}"><span class="d">${dn}</span>${WMO(lo.weather_code[i])}<span class="t">${deg(lo.temperature_2m_max[i])}<small> / ${deg(lo.temperature_2m_min[i])}</small></span>${pts.length>1?`<span class="hi">${ic('mountain')}${deg(hi.temperature_2m_max[i])} / ${deg(hi.temperature_2m_min[i])}</span>`:''}<span class="m${pr>=10?' wet':''}">${ic('droplets')}${pr>=0.5?pr.toFixed(0):'0'}</span><span class="m">${ic('wind')}${Math.round(g)}</span></div>`});
  return `${age>12*36e5?`<div class="stale">${ic('triangle-alert','warn')} תחזית מ${ago(age)}. התחזית למקום הזה אולי השתנתה.</div>`:''}<div class="wxs"><div class="wx" dir="rtl">${cells.join('')}</div></div><div class="wxkey"><span>${ic('droplets','wet')}גשם במ"מ</span><span>${ic('wind')}משבי רוח בקמ"ש</span>${pts.length>1?`<span>${ic('mountain')}${pts[1].l}, ${nf(pts[1].el)} מ'</span><span>שורה עליונה: ${pts[0].l}, ${nf(pts[0].el)} מ'</span>`:''}</div>${warns.length?`<div class="warns">${warns.slice(0,warns.length>6?5:6).map(w=>`<div>${w.replace(/^(<svg.*?<\/svg>)/,'$1<span>')}</span></div>`).join('')}${warns.length>6?`<div class="sub">ועוד ${warns.length-5} אזהרות בימים האלה. הימים המסומנים באדום.</div>`:''}</div>`:''}`;
}

/* ---------- where am I: GPS only, no network ---------- */
let meLayer=null, watchId=null, lastFix=null;
const far=p=>hav(p,[-43.6,170.6])>600;
function whereAmI(p,acc){
  sel='me'; lastFix=[p,acc]; dim(null);
  if(meLayer) map.removeLayer(meLayer);
  meLayer=L.layerGroup([L.circle(p,{radius:acc,color:'#1a73e8',weight:1,fillOpacity:.1,interactive:false}),L.marker(p,{icon:L.divIcon({className:'',html:'<div class="me"></div>',iconSize:[22,22],iconAnchor:[11,11]}),title:'אתם כאן',zIndexOffset:1000,interactive:false})]).addTo(map);
  let best=null;
  for(const t of tracks){const m=t.main;for(let i=0;i<m.length;i++){const d=hav(p,m[i]);if(!best||d<best.d)best={t,i,d}}}
  let on='';
  if(best&&best.d<0.5){
    const t=best.t, tot=t.cum[t.cum.length-1], done=t.cum[best.i], f=tot?done/tot:0, pr=t.profile?t.profile[Math.round(f*(t.profile.length-1))]:null;
    const left=t.profile?t.profile.slice(Math.round(f*(t.profile.length-1))):[]; let climb=0; for(let i=1;i<left.length;i++) climb+=Math.max(0,left[i]-left[i-1]);
    on=`<div class="prog"><b dir="ltr">${esc(t.name)}</b> · ${Math.round(best.d*1000)} מ' מהקו<br>עברתם ${done.toFixed(1)} ק"מ מתוך ${tot.toFixed(1)}. נשארו ${(tot-done).toFixed(1)} ק"מ${climb?` ועוד כ-${nf(climb)} מ' עלייה`:''}${pr!=null?`. הגובה כאן בערך ${nf(pr)} מ'`:''}.<div class="bar2"><i style="width:${(f*100).toFixed(0)}%"></i></div><button class="btn sm" data-t="${t.id}" style="margin-top:6px">פתיחת השביל</button></div>`;
  }
  const nt=nearest(p,tracks.filter(t=>inPart(t.part)),t=>t.start,5), nc=nearest(p,camps,c=>[c.lat,c.lng],5);
  const na=nearest(p,[...C.attractions.map((a,i)=>({a,k:'a',i})),...C.gems.map((a,i)=>({a,k:'g',i}))],x=>[x.a.lat,x.a.lng],4);
  layers.sel.clearLayers();
  show(`${head(`דיוק ${nf(acc)} מ'`,ic('locate-fixed','wet')+' אתם כאן')}
  <div class="pt"><code dir="ltr">${p[0].toFixed(5)}, ${p[1].toFixed(5)}</code>${cbtn(p)}<button class="btn sm" id="relocate">${ic('refresh-cw')}עדכון</button></div>${on}
  ${servicesNear(p)}
  <div class="k">התחלות שבילים קרובות</div><div class="list">${nt.map(({x,d})=>`<button data-t="${x.id}"><span dir="ltr">${esc(x.name)}</span><small>${kmTxt(d)} באוויר</small></button>`).join('')}</div>
  <div class="k">חניוני DOC קרובים</div><div class="list">${nc.map(({x,i,d})=>`<button data-c="${i}"><span dir="ltr">${esc(x.name)}</span><small>${kmTxt(d)}</small></button>`).join('')}</div>
  <div class="k">מקומות קרובים</div><div class="list">${na.map(({x,d})=>`<button data-${x.k}="${x.i}"><span>${ic(kind(x.a),x.k==='g'?'gemc':'wet')} ${esc(x.a.n)}</span><small>${kmTxt(d)}</small></button>`).join('')}</div>
  <div class="k">תחזית כאן</div><div data-wx="me"></div>`,'half');
  if(far(p)) panel.querySelector('.ph').insertAdjacentHTML('afterend','<p class="stale">אתם מחוץ לאי הדרומי, אז המרחקים כאן גדולים. בניו זילנד הכפתור יראה את השבילים והחניונים הקרובים.</p>');
  else fit(L.latLngBounds([p,p]),Math.min(Math.max(map.getZoom(),12),15));
  $('relocate').onclick=locate;
  if(watchId==null&&navigator.geolocation) watchId=navigator.geolocation.watchPosition(pos=>{
    if(sel!=='me'){navigator.geolocation.clearWatch(watchId);watchId=null;return}
    const q=[pos.coords.latitude,pos.coords.longitude]; meLayer.eachLayer(l=>{l.setLatLng(q);if(l.setRadius)l.setRadius(pos.coords.accuracy)});
  },()=>{},{enableHighAccuracy:true,maximumAge:15000});
  weather('me',[{lat:p[0],lng:p[1],l:''}]);
}
function locate(){
  const b=$('locate');
  if(!navigator.geolocation){show(`${head('',ic('locate-fixed','bad')+' אין GPS בדפדפן הזה')}`,'half');return}
  b.classList.add('busy');
  show(`${head('',ic('locate-fixed','wet')+' מאתר את המיקום…')}<p class="sub">בחוץ, עם שמיים פתוחים, זה מהיר יותר. לא צריך רשת.</p>`,mobile.matches?'peek':null);
  navigator.geolocation.getCurrentPosition(pos=>{b.classList.remove('busy');if(location.hash!=='#me')return;whereAmI([pos.coords.latitude,pos.coords.longitude],pos.coords.accuracy)},
    e=>{b.classList.remove('busy');if(location.hash!=='#me')return;const why=e.code===1?'לא נתתם לאתר הרשאת מיקום. פתחו אותה בהגדרות הדפדפן או הטלפון, ונסו שוב.':e.code===3?'ה-GPS לא מצא מיקום בזמן. צאו לשטח פתוח ונסו שוב.':'הטלפון לא הצליח לקבוע מיקום. נסו שוב בעוד רגע.';show(`${head('',ic('locate-fixed','bad')+' המיקום לא התקבל')}<p class="note">${why}</p><div class="acts"><button class="btn pri" id="relocate">ניסיון נוסף</button></div>`,'half');$('relocate').onclick=locate},
    {enableHighAccuracy:true,timeout:30000,maximumAge:60000});
}
$('locate').onclick=()=>open('me');

/* ---------- network status ---------- */
const net=$('net');
function netState(){net.hidden=navigator.onLine;document.body.classList.toggle('offline',!navigator.onLine)}
addEventListener('online',()=>{if(!$('mapnote').classList.contains('hint'))$('mapnote').hidden=true});
addEventListener('online',netState);addEventListener('offline',netState);netState();

/* ---------- the installed app: service worker, map packs, install ---------- */
if(APP&&'serviceWorker' in navigator){
  const hadCtl=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadCtl)$('updbanner').hidden=false});
  const TILE=(z,x,y)=>`${LINZ}topo-raster/WebMercatorQuad/${z}/${x}/${y}.webp`;
  const dlg=$('offdlg');
  let INDEX=null, busy=false, ctrl=null;
  const mb=b=>b>=1e9?(b/1e9).toFixed(1)+' ג"ב':(b/1e6).toFixed(b<1e7?1:0)+' מ"ב';
  async function have(){if(!window.caches)return {};const c=await caches.open('tiles-meta');const out={};for(const p of INDEX.packs){const r=await c.match('/__pack/'+p.id);out[p.id]=r?(await r.text())===p.sha256?'ok':'old':null}return out}
  const label=p=>p.region==='base'?`בסיס: כל האי ודרך הנסיעה, חלק ${p.id.split('-').pop()}`:R[p.region]?.name||p.id;
  async function refresh(){
    if(!INDEX) return;
    const h=await have(), all=INDEX.packs, n=all.filter(p=>h[p.id]==='ok').length, tot=all.reduce((s,p)=>s+p.bytes,0), miss=all.filter(p=>h[p.id]!=='ok');
    const ctl=!!navigator.serviceWorker.controller;
    const OK=ic('circle-check','ok');
    const state=`${ctl?OK+' האפליקציה שמורה במכשיר.':'האפליקציה נשמרת במכשיר…'} ${n===all.length?OK+' כל המפות שמורות.':`מפות: ${n} מתוך ${all.length} חבילות שמורות.`}`;
    $('offstate').innerHTML=state; $('offcard').innerHTML=state;
    $('packs').innerHTML=all.map(p=>`<label class="pack"><input type="checkbox" value="${p.id}" ${h[p.id]==='ok'?'':'checked'}><span dir="auto" style="text-align:start">${esc(label(p))}</span><small>${h[p.id]==='ok'?`<span class="ok">${ic('circle-check','ok')} שמור</span>`:h[p.id]==='old'?'יש עדכון · '+mb(p.bytes):mb(p.bytes)}</small></label>`).join('');
    $('dlall').innerHTML=ic(miss.length?'download':'circle-check',miss.length?'':'ok')+(miss.length?`הורדת כל המפות (${mb(miss.reduce((s,p)=>s+p.bytes,0))})`:'כל המפות שמורות');
    $('dlall').disabled=!miss.length||busy; $('dlsel').disabled=busy; $('dldel').disabled=busy||!n;
    if(navigator.storage?.estimate){const e=await navigator.storage.estimate();const pst=navigator.storage.persisted?await navigator.storage.persisted():false;$('storage').textContent=`בשימוש: ${mb(e.usage||0)} מתוך ${mb(e.quota||0)} שהדפדפן נותן לאתר.${pst?' הדפדפן לא ימחק אותן כשחסר מקום.':''}`}
    let dis=null; try{dis=+localStorage.getItem('offdismiss')||0}catch{}
    $('offdot').hidden=!miss.length;
    const on=navigator.onLine;
    $('dlall').disabled=$('dlall').disabled||!on; $('dlsel').disabled=busy||!on;
    if(!on&&!busy) $('dlmsg').textContent='אין רשת. אפשר להוריד מפות כשתחזור קליטה, עדיף ב-Wi-Fi.';
    const iosWeb=(/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))&&!navigator.standalone;
    OFF={show:!!miss.length&&!busy&&Date.now()-dis>3*864e5,
      icon:iosWeb&&n===0?'smartphone':!on?'wifi-off':'hard-drive-download',
      msg:iosWeb&&n===0?'באייפון: קודם "הוסף למסך הבית", ואז הורידו את המפות מתוך האפליקציה.':!on?(n===0?'אין רשת, והמפות לא שמורות במכשיר.':`${miss.length} חבילות מפה לא שמורות.`):n===0?`המפות לא שמורות לאופליין (${mb(tot)}). כדאי להוריד ב-Wi-Fi.`:`${miss.length} חבילות מפה עוד לא שמורות.`,
      go:iosWeb&&n===0?'איך':on?'הורדה':''};
    paintOff();
  }
  async function getPack(p,onBytes){
    const r=await fetch('tiles/'+p.file,{cache:'no-store',signal:ctrl.signal}); if(!r.ok) throw new Error('HTTP '+r.status);
    const rd=r.body.getReader(), parts=[]; let got=0;
    for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;onBytes(value.length)}
    const buf=new Uint8Array(got);let o=0;for(const v of parts){buf.set(v,o);o+=v.length}
    if(crypto.subtle){const hx=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(b=>b.toString(16).padStart(2,'0')).join('');if(hx!==p.sha256)throw new Error('checksum')}
    const hl=new DataView(buf.buffer).getUint32(0,true), hd=JSON.parse(new TextDecoder().decode(buf.subarray(4,4+hl))), b0=4+hl;
    const c=await caches.open('tiles');
    for(let i=0;i<hd.tiles.length;i+=64){if(ctrl.signal.aborted)throw new DOMException('aborted','AbortError');await Promise.all(hd.tiles.slice(i,i+64).map(([z,x,y,off,len])=>c.put(TILE(z,x,y),new Response(buf.slice(b0+off,b0+off+len),{headers:{'content-type':'image/webp'}}))))}
    await (await caches.open('tiles-meta')).put('/__pack/'+p.id,new Response(p.sha256));
  }
  async function fetchPacks(ids){
    if(busy||!ids.length) return; busy=true;
    try{await navigator.storage?.persist?.()}catch{}
    const list=INDEX.packs.filter(p=>ids.includes(p.id)), tot=list.reduce((s,p)=>s+p.bytes,0); let got=0; const failed=[];
    ctrl=new AbortController(); $('dlstop').hidden=false;
    const pr=$('dlprog'); pr.hidden=false; pr.max=tot; pr.value=0; await refresh();
    for(const p of list){
      const start=got, msg=()=>$('dlmsg').textContent=`מוריד: ${label(p)} · ${mb(got)} מתוך ${mb(tot)}. אפשר להמשיך להשתמש באפליקציה.`;
      msg();
      try{await getPack(p,n=>{got+=n;pr.value=got;msg()})}
      catch(e){if(ctrl.signal.aborted)break;failed.push(label(p)+(e.message==='checksum'?' (הקובץ הגיע פגום)':e.name==='QuotaExceededError'?' (אין מספיק מקום במכשיר)':''));got=start}
    }
    busy=false; pr.hidden=true; $('dlstop').hidden=true;
    const h=await have(), n=INDEX.packs.filter(p=>h[p.id]==='ok').length, N=INDEX.packs.length;
    $('dlmsg').textContent=ctrl.signal.aborted?`ההורדה הופסקה. נשמרו ${n} מתוך ${N} חבילות.`:failed.length?`לא ירדו: ${failed.join(', ')}. נשמרו ${n} מתוך ${N}. נסו שוב כשיש רשת: מה שכבר ירד לא יורד שוב.`:n===N?'כל המפות שמורות. המפה תעבוד גם בלי קליטה.':`נשמרו ${n} מתוך ${N} חבילות. אזורים אחרים יופיעו בלי מפה כשאין רשת.`;
    topo.redraw(); refresh();
  }
  openDlg=()=>{dlg.showModal();refresh()};
  addEventListener('online',()=>{if(!busy)$('dlmsg').textContent='';refresh()});addEventListener('offline',refresh);
  $('offbtn').hidden=false; $('offcardbtn').hidden=false;
  $('offbtn').onclick=openDlg; $('offcardbtn').onclick=openDlg;
  $('offclose').onclick=()=>dlg.close();
  $('dlstop').onclick=()=>ctrl&&ctrl.abort();
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
  $('dlall').onclick=async()=>{if(!INDEX){$('dlmsg').textContent='רשימת המפות לא נטענה. פתחו את האפליקציה עם רשת ונסו שוב.';return}const h=await have();fetchPacks(INDEX.packs.filter(p=>h[p.id]!=='ok').map(p=>p.id))};
  $('packs').addEventListener('change',()=>{$('dlsel').disabled=busy||!navigator.onLine||!$('packs').querySelector('input:checked')});
  $('dlsel').onclick=()=>INDEX&&fetchPacks([...$('packs').querySelectorAll('input:checked')].map(i=>i.value));
  $('dldel').onclick=async()=>{if(!confirm('למחוק את כל המפות השמורות מהמכשיר?'))return;await caches.delete('tiles');await caches.delete('tiles-meta');$('dlmsg').textContent='המפות נמחקו מהמכשיר.';refresh()};
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(ios&&!navigator.standalone){document.querySelectorAll('.ioshint').forEach(e=>e.hidden=false);$('install').hidden=false}
  let deferred=null;
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;$('install').hidden=false});
  $('install').onclick=async()=>{if(!deferred){openDlg();return}deferred.prompt();await deferred.userChoice;deferred=null;$('install').hidden=true};
  addEventListener('appinstalled',()=>{$('install').hidden=true;openDlg()});
  fetch('tiles/index.json').then(r=>r.json()).then(j=>{INDEX=j;refresh()}).catch(()=>{});
  navigator.serviceWorker.ready.then(refresh);
}

/* ---------- theme: automatic, or fixed light for sunlight, or dark ---------- */
function theme(v){if(v)document.documentElement.dataset.theme=v;else delete document.documentElement.dataset.theme;document.querySelectorAll('[data-theme-set]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.themeSet===(v||'')));try{localStorage.setItem('theme',v||'')}catch{}}
document.querySelectorAll('[data-theme-set]').forEach(b=>b.onclick=()=>theme(b.dataset.themeSet));
try{theme(localStorage.getItem('theme')||'')}catch{}

/* ---------- start ---------- */
/* a stacked table on a phone shows each cell with its column name */
for(const tb of document.querySelectorAll('table.stack:not(#tbl)')){const hs=[...tb.rows[0].cells].map(c=>c.textContent);for(const r of [...tb.rows].slice(1))[...r.cells].forEach((c,i)=>{c.dataset.l=hs[i]||'';if(c.classList.contains('nm'))c.innerHTML=`<bdi dir="ltr">${c.innerHTML}</bdi>`;if(/^[~\d][\d,~–+\s-]*$/.test(c.textContent.trim()))c.innerHTML=`<bdi dir="ltr">${c.innerHTML}</bdi>`})}
renderPlan(); renderGems(); renderTable();
for(const v of document.querySelectorAll('.view.page')) bidi(v);
apply(location.hash.slice(1));
}
