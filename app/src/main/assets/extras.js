/* ===== MyRun extras: helpers, navigation, search, stats, share, replay, 3D ===== */

/* ---------- small UI helpers ---------- */
function openSheet(title,items){$('#sht').textContent=title;const box=$('#shi');box.innerHTML='';
 items.forEach(([l,f,d])=>{const b=document.createElement('button');b.textContent=l;if(d)b.className='danger';b.onclick=()=>{closeSheet();if(f)f()};box.append(b)});$('#sheet').hidden=false}
function closeSheet(){$('#sheet').hidden=true}
$('#sheet').onclick=e=>{if(e.target.id==='sheet')closeSheet()};
function askText(title,val,cb,ph){$('#akt').textContent=title;const i=$('#aki');i.value=val||'';i.placeholder=ph||'';$('#ask').hidden=false;setTimeout(()=>i.focus(),60);
 $('#akok').onclick=()=>{const v=i.value.trim();$('#ask').hidden=true;if(v)cb(v)};$('#akno').onclick=()=>{$('#ask').hidden=true}}
$('#aki').onkeydown=e=>{if(e.key==='Enter')$('#akok').click()};
$('#ask').onclick=e=>{if(e.target.id==='ask')$('#ask').hidden=true};
function openPicker(title,items,cb){$('#pkt').textContent=title;const box=$('#pkl');box.innerHTML=items.length?'':'<div class="empty">Nothing to add</div>';
 items.forEach(it=>{const l=document.createElement('label');l.className='pickrow';l.innerHTML='<input type="checkbox" value="'+it.id+'"><span>'+esc(it.label)+'</span>';box.append(l)});
 const upd=()=>{const n=box.querySelectorAll('input:checked').length;$('#pkd').textContent=n?'Done ('+n+')':'Done';$('#pka').textContent=n&&n===box.querySelectorAll('input').length?'Select none':'Select all'};
 box.onchange=upd;upd();
 $('#pka').onclick=()=>{const all=[...box.querySelectorAll('input')],on=all.some(i=>!i.checked);all.forEach(i=>{i.checked=on});upd()};
 $('#pick').hidden=false;$('#pkx').onclick=()=>{$('#pick').hidden=true};
 $('#pkd').onclick=()=>{const ids=[...box.querySelectorAll('input:checked')].map(i=>i.value);$('#pick').hidden=true;if(ids.length)cb(ids)}}
function openUrl(u){if(AND&&AND.openUrl)AND.openUrl(u);else window.open(u,'_blank')}
$('#ig').onclick=e=>{e.preventDefault();openUrl('https://instagram.com/zombie_crumble')};

/* ---------- turn-by-turn navigation for followed routes ---------- */
const NV=new WeakMap();
function densify(P,step){const o=[P[0]];for(let i=1;i<P.length;i++){const d=hav(P[i-1],P[i]),n=Math.ceil(d/step)-1;for(let j=1;j<=n;j++){const f=j/(n+1);o.push([P[i-1][0]+(P[i][0]-P[i-1][0])*f,P[i-1][1]+(P[i][1]-P[i-1][1])*f])}o.push(P[i])}return o}
const brg=(a,b)=>{const dl=(b[1]-a[1])*rad,y=Math.sin(dl)*Math.cos(b[0]*rad),x=Math.cos(a[0]*rad)*Math.sin(b[0]*rad)-Math.sin(a[0]*rad)*Math.cos(b[0]*rad)*Math.cos(dl);return Math.atan2(y,x)/rad};
function navGet(r){let n=NV.get(r);if(n)return n;const P=densify(r.pts,20),c=[0];for(let i=1;i<P.length;i++)c.push(c[i-1]+hav(P[i-1],P[i]));
 const back=(k,d)=>{let j=k;while(j>0&&c[k]-c[j]<d)j--;return j},fwd=(k,d)=>{let j=k;while(j<P.length-1&&c[j]-c[k]<d)j++;return j},ang=new Array(P.length).fill(0);
 for(let k=1;k<P.length-1;k++){const a=back(k,35),b=fwd(k,35);if(c[k]-c[a]<15||c[b]-c[k]<15)continue;let d=brg(P[k],P[b])-brg(P[a],P[k]);ang[k]=((d+540)%360)-180}
 const turns=[];let i=1;
 while(i<P.length-1){if(Math.abs(ang[i])>=40){let j=i,best=i;while(j<P.length-1&&Math.abs(ang[j])>=25&&c[j]-c[i]<60){if(Math.abs(ang[j])>Math.abs(ang[best]))best=j;j++}turns.push({k:best,d:c[best],a:ang[best]});i=j+1}else i++}
 turns.forEach(t=>{const A=Math.abs(t.a),L=t.a<0,s=L?'left':'right';
  t.dir=A>=165?'uturn':A>=120?'sharp '+s:A>=60?s:'slight '+s;
  t.txt=A>=165?'Make a U-turn':A>=120?'Sharp '+s:A>=60?'Turn '+s:'Bear '+s});
 n={P,c,turns,total:c[c.length-1]};NV.set(r,n);return n}
function navPayload(r){const n=navGet(r);return JSON.stringify({v:Cfg.nv?1:0,pts:n.P.map(p=>[+p[0].toFixed(5),+p[1].toFixed(5)]),turns:n.turns.map(t=>({k:t.k,t:t.txt}))})}
const ARW={left:'⬅',right:'➡','slight left':'↖','slight right':'↗','sharp left':'↙','sharp right':'↘',uturn:'↩'};
function fmtD(m){if(Cfg.mi){const ft=m*3.281;return ft<1000?Math.max(50,Math.round(ft/50)*50)+' ft':(m/1609.344).toFixed(1)+' mi'}return m<1000?Math.max(10,Math.round(m/10)*10)+' m':(m/1000).toFixed(1)+' km'}
let NI=0,NIr=null;
function updNav(){const nb=$('#nb'),r=routes.find(x=>x.id===followId);if(!r||!me||r.pts.length<2){nb.hidden=true;return}
 const n=navGet(r);if(NIr!==r.id){NIr=r.id;NI=0}
 let bd=1e12,bi=NI;const a=Math.max(0,NI-10),b=Math.min(n.P.length-1,NI+150);
 for(let i=a;i<=b;i++){const d=hav(me,n.P[i]);if(d<bd){bd=d;bi=i}}
 if(bd>60){let gd=1e12,gi=0;for(let i=0;i<n.P.length;i++){const d=hav(me,n.P[i]);if(d<gd){gd=d;gi=i}}if(gd>60){nb.hidden=false;nb.innerHTML='<div class="ar">⚠</div><div><b>Off route</b><small>'+Math.round(gd)+' m from the route</small></div>';return}bi=gi}
 NI=bi;const rem=n.total-n.c[NI],nt=n.turns.find(t=>t.k>NI),after=nt?n.turns.find(t=>t.k>nt.k):null,voice=Cfg.nv&&rec?' · 🔊':'';
 nb.hidden=false;
 if(rem<25){nb.innerHTML='<div class="ar">🏁</div><div><b>You have arrived</b><small>Route complete</small></div>';return}
 if(nt){const d=n.c[nt.k]-n.c[NI];nb.innerHTML='<div class="ar">'+(ARW[nt.dir]||'⬆')+'</div><div><b>'+(d<40?'Now: ':'')+nt.txt+'</b><small>in '+fmtD(d)+(after?' · then '+after.txt.toLowerCase()+' in '+fmtD(n.c[after.k]-n.c[nt.k]):'')+' · '+fmtD(rem)+' left'+voice+'</small></div>'}
 else nb.innerHTML='<div class="ar">⬆</div><div><b>Continue straight</b><small>'+fmtD(rem)+' to the finish'+voice+'</small></div>'}

/* ---------- place search (routes tab) ---------- */
async function doSearch(){const q=$('#q').value.trim();if(q.length<2){$('#qr').hidden=true;return}
 const box=$('#qr');box.hidden=false;box.innerHTML='<div class="mut" style="padding:10px">Searching…</div>';
 const t=await net('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q='+encodeURIComponent(q));
 let L=[];try{L=JSON.parse(t)||[]}catch(e){}
 box.innerHTML=L.length?'':'<div class="mut" style="padding:10px">'+(t?'No places found':'Search needs an internet connection')+'</div>';
 L.forEach(p=>{const d=document.createElement('div');d.className='qi';d.textContent=p.display_name;d.onclick=()=>{box.hidden=true;$('#q').value=p.display_name.split(',')[0];sres=[+p.lat,+p.lon];m2.lat=sres[0];m2.lon=sres[1];m2.z=16;m2.free=1;paintR()};box.append(d)})}
$('#qb').onclick=doSearch;$('#q').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();doSearch()}};

/* ---------- streak + overall stats ---------- */
const dayN=t=>{const d=new Date(t);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5};
function streakInfo(){const days=[...new Set(acts.map(a=>dayN(a.date)))].sort((x,y)=>x-y);let best=0,run=0,prev=null;
 for(const d of days){run=prev!==null&&d-prev===1?run+1:1;if(run>best)best=run;prev=d}
 const today=dayN(Date.now()),set=new Set(days);let cur=0,d=set.has(today)?today:today-1;while(set.has(d)){cur++;d--}
 return{cur,best,set,today,doneToday:set.has(today)}}
BG.push(['🔥','3-day streak','Be active 3 days in a row',()=>streakInfo().best>=3],['⚡','7-day streak','Be active 7 days in a row',()=>streakInfo().best>=7],['👑','30-day streak','Be active 30 days in a row',()=>streakInfo().best>=30],['👣','10,000 steps','10,000 steps in one activity',A=>A.some(a=>(a.steps||0)>=10000)]);
function renderStats(){renderDue();const si=streakInfo(),days=['S','M','T','W','T','F','S'];let dots='';
 for(let i=6;i>=0;i--){const d=si.today-i,dt=new Date(d*864e5);dots+='<span><i class="'+(si.set.has(d)?'on':'')+'"></i>'+days[dt.getUTCDay()]+'</span>'}
 $('#stk').innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><div><b style="font-size:22px">🔥 '+si.cur+'-day streak</b><div class="mut">'+(si.cur?(si.doneToday?'Today’s done — nice work':'Move today to keep it going'):'Start a new streak today')+'</div></div><div class="mut" style="text-align:right">Best<br><b style="color:var(--ink);font-size:18px">'+si.best+'</b></div></div><div class="dots">'+dots+'</div>';
 const A=acts,tile=(v,l)=>'<div><b>'+v+'</b><span class="mut">'+l+'</span></div>',tk=sum(A,a=>a.dist),tt=sum(A,mt),nr=A.filter(a=>a.type!=='Ride'&&a.dist>0);
 let h='<div class="tot" style="margin-top:12px">'+tile(A.length,'activities')+tile(fK(tk)+' '+uD(),'total distance')+tile(fT(tt),'total time')+tile(fE(sum(A,a=>a.elev))+' '+uE(),'total climb')+tile(sum(A,cal).toLocaleString(),'calories burned')+tile(sum(A,a=>a.steps||0).toLocaleString(),'steps counted')+tile(nr.length?fP(sum(nr,a=>a.dist),sum(nr,mt))+'/'+uD():'–','average pace')+tile(si.best+(si.best===1?' day':' days'),'longest streak')+'</div>'+chartsHtml();
 if(!A.length){$('#stc').innerHTML=h+'<div class="mut">Record an activity to see your best stats here.</div>';bindCharts();return}
 const pick=(f,better)=>A.reduce((b,a)=>{const v=f(a);if(v==null||!isFinite(v)||v<=0)return b;return !b||better(v,b.v)?{v,a}:b},null),lo=(x,y)=>x<y,hi=(x,y)=>x>y;
 const row=(l,v,s,id)=>'<div class="sr" data-id="'+(id||'')+'" style="cursor:pointer"><span>'+l+'</span><div style="text-align:right"><b>'+v+'</b><div class="mut">'+s+'</div></div></div>',rw=[];
 const fp=pick(a=>a.dist>=1000&&a.type!=='Ride'?mt(a)/(a.dist/1000):null,lo);if(fp)rw.push(row('Fastest average pace',fT(fp.v*KM())+' /'+uD(),dd_(fp.a.date),fp.a.id));
 [[1000,'Fastest 1 km'],[5000,'Fastest 5 km'],[10000,'Fastest 10 km']].forEach(([D,n])=>{const b=pick(a=>a.be&&a.be[D],lo);if(b)rw.push(row(n,fT(b.v),dd_(b.a.date),b.a.id))});
 const ld=pick(a=>a.dist,hi),lt=pick(mt,hi),le=pick(a=>a.elev,hi),ls=pick(a=>a.steps,hi),ts=pick(a=>a.type==='Ride'?a.dist/mt(a)*3.6:null,hi);
 if(ld)rw.push(row('Longest distance',fK(ld.v)+' '+uD(),dd_(ld.a.date),ld.a.id));if(lt)rw.push(row('Longest time',fT(lt.v),dd_(lt.a.date),lt.a.id));if(le)rw.push(row('Biggest climb',fE(le.v)+' '+uE(),dd_(le.a.date),le.a.id));
 if(ls)rw.push(row('Most steps',ls.v.toLocaleString(),dd_(ls.a.date),ls.a.id));if(ts)rw.push(row('Top average speed (ride)',fS(ts.v)+' '+uS(),dd_(ts.a.date),ts.a.id));
 const wk=weeks(52).reduce((b,w)=>w.d>(b?b.d:0)?w:b,null);if(wk)rw.push(row('Best week',fK(wk.d)+' '+uD(),'week of '+dd_(wk.s)));
 $('#stc').innerHTML=h+'<b>Personal bests</b>'+rw.join('');bindCharts()}

/* ---------- stats graphs ---------- */
let stM='dist',stP='w';
const cssv=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const MET={dist:['Distance','#0b9f76'],time:['Time','#2f6bff'],elev:['Climb','#f59e0b'],steps:['Steps','#8b5cf6'],cal:['Calories','#ff3d81']};
const mval=(a,m)=>m==='dist'?a.dist:m==='time'?mt(a):m==='elev'?a.elev:m==='steps'?(a.steps||estSteps(a.type,a.dist)):cal(a);
function fAxis(m,v){return m==='dist'?(v/1000/KM()).toFixed(v/1000/KM()<10?1:0):m==='time'?(v/3600).toFixed(1)+'h':m==='elev'?String(fE(v)):m==='steps'?(v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)):String(Math.round(v))}
function fMet(m,v){return m==='dist'?fK(v)+' '+uD():m==='time'?fT(v):m==='elev'?fE(v)+' '+uE():m==='steps'?Math.round(v).toLocaleString():Math.round(v).toLocaleString()+' kcal'}
function prepC(cv){const d=devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return null;cv.width=W*d;cv.height=H*d;const x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);return{x,W,H}}
function bubble(x,W,text,px,py){x.font='11px system-ui';const tw=x.measureText(text).width+16,bh=22,bx=Math.max(2,Math.min(W-tw-2,px-tw/2)),by=Math.max(2,py-bh-8);
 x.fillStyle=cssv('--ink');rr_(x,bx,by,tw,bh,8);x.fill();x.fillStyle=cssv('--bg');x.textAlign='left';x.textBaseline='middle';x.fillText(text,bx+8,by+bh/2)}
function barChart(cv,labels,vals,axis,col,top,tip,sel){const c=prepC(cv);if(!c)return;const{x,W,H}=c,mut=cssv('--mut'),bd=cssv('--bd'),L=36,B=22,T=16,n=vals.length,mx=Math.max(...vals,1e-9),bw=(W-L)/n,hh=H-B-T;cv._geo={kind:'bar',n,L,bw};
 x.font='10px system-ui';x.textBaseline='middle';
 for(let k=0;k<=3;k++){const y=T+hh-hh*k/3;x.strokeStyle=bd;x.lineWidth=1;x.beginPath();x.moveTo(L,y);x.lineTo(W,y);x.stroke();x.fillStyle=mut;x.textAlign='right';x.fillText(axis(mx*k/3),L-5,y)}
 const bi=vals.indexOf(mx),every=Math.ceil(n/6);
 vals.forEach((v,i)=>{const bh=hh*v/mx,bx=L+i*bw+bw*.18;x.fillStyle=col;x.globalAlpha=sel!=null?(i===sel?1:.3):(i===n-1?1:.55);x.fillRect(bx,T+hh-bh,bw*.64,Math.max(bh,v>0?1.5:0));x.globalAlpha=1;
  if((n-1-i)%every===0){x.fillStyle=mut;x.textAlign='center';x.fillText(labels[i],bx+bw*.32,H-8)}});
 if(sel!=null&&tip){const bh=hh*vals[sel]/mx;bubble(x,W,tip(sel),L+sel*bw+bw/2,T+hh-bh)}
 else if(top&&mx>0){x.fillStyle=cssv('--ink');x.textAlign='center';x.fillText(top(mx),Math.min(W-24,Math.max(L+24,L+bi*bw+bw/2)),T-6)}}
function lineChart(cv,vals,axis,col,inv,tip,sel){const c=prepC(cv);if(!c)return;const{x,W,H}=c,mut=cssv('--mut'),bd=cssv('--bd'),L=44,B=14,T=12,n=vals.length,hh=H-B-T;
 let lo=Math.min(...vals),hi=Math.max(...vals);if(hi-lo<1e-6)hi=lo+1;x.font='10px system-ui';x.textBaseline='middle';cv._geo={kind:'line',n,L,span:W-L-10};
 const X=i=>L+(n>1?i/(n-1):.5)*(W-L-10),Y=v=>{const f=(v-lo)/(hi-lo);return T+(inv?f:1-f)*hh};
 for(let k=0;k<=3;k++){const v=lo+(hi-lo)*k/3,y=Y(v);x.strokeStyle=bd;x.beginPath();x.moveTo(L,y);x.lineTo(W-10,y);x.stroke();x.fillStyle=mut;x.textAlign='right';x.fillText(axis(v),L-5,y)}
 x.beginPath();vals.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.strokeStyle=col;x.lineWidth=2.5;x.lineJoin='round';x.stroke();
 vals.forEach((v,i)=>{x.beginPath();x.arc(X(i),Y(v),i===n-1?4.5:2.5,0,7);x.fillStyle=col;x.fill()});
 if(sel!=null&&tip){x.setLineDash([4,4]);x.strokeStyle=cssv('--mut');x.beginPath();x.moveTo(X(sel),T);x.lineTo(X(sel),T+hh);x.stroke();x.setLineDash([]);
  x.beginPath();x.arc(X(sel),Y(vals[sel]),6,0,7);x.fillStyle=col;x.fill();x.lineWidth=2.5;x.strokeStyle=cssv('--card');x.stroke();bubble(x,W,tip(sel),X(sel),Y(vals[sel])-4)}}
function hbars(cv,rows,col,tip,sel){const c=prepC(cv);if(!c)return;const{x,W,H}=c,mut=cssv('--mut'),ink=cssv('--ink'),mx=Math.max(...rows.map(r=>r[1]),1e-9),rh=H/rows.length;x.font='12px system-ui';x.textBaseline='middle';cv._geo={kind:'h',n:rows.length,rh};
 rows.forEach((r,i)=>{const y=i*rh+rh/2;if(sel===i){x.fillStyle=cssv('--bd');x.globalAlpha=.5;x.fillRect(0,i*rh,W,rh);x.globalAlpha=1}
  x.fillStyle=ink;x.textAlign='left';x.fillText(r[0],0,y);const bx=78,bw=(W-bx-70)*r[1]/mx;x.fillStyle=r[3]||col;x.fillRect(bx,y-8,Math.max(bw,2),16);x.fillStyle=mut;x.fillText(r[2],bx+Math.max(bw,2)+6,y)});
 if(sel!=null&&tip)bubble(x,W,tip(sel),W/2+20,sel*rh+rh/2+4)}
/* tap or drag on a chart to read the exact value of a bar / point */
function attachTip(cv,draw){cv.style.touchAction='pan-y';let curI=null;
 const idx=e=>{const g=cv._geo;if(!g)return null;const r=cv.getBoundingClientRect(),X=e.clientX-r.left,Y=e.clientY-r.top;let i;
  if(g.kind==='bar')i=Math.floor((X-g.L)/g.bw);else if(g.kind==='line')i=g.n>1?Math.round((X-g.L)/g.span*(g.n-1)):0;else i=Math.floor(Y/g.rh);return i>=0&&i<g.n?i:null};
 const set=i=>{curI=i;draw(i)};
 cv.onpointerdown=e=>{const i=idx(e);if(i!==null)set(i===curI?null:i)};
 cv.onpointermove=e=>{if(e.buttons){const i=idx(e);if(i!==null&&i!==curI)set(i)}};
 draw(null)}
function periods(n,wk){const out=[];if(wk){const w0=weekStart(Date.now());for(let i=n-1;i>=0;i--){const d=new Date(w0);d.setDate(d.getDate()-7*i);const e=new Date(d);e.setDate(e.getDate()+7);out.push({s:d.getTime(),e:e.getTime(),l:d.getDate()+'/'+(d.getMonth()+1)})}}
 else{const now=new Date(),mn=['J','F','M','A','M','J','J','A','S','O','N','D'];for(let i=n-1;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1),e=new Date(d.getFullYear(),d.getMonth()+1,1);out.push({s:d.getTime(),e:e.getTime(),l:mn[d.getMonth()]})}}return out}
function chartsHtml(){const sg=(id,opts,v)=>'<div class="seg" id="'+id+'" style="margin:8px 0">'+opts.map(([k,l])=>'<button data-v="'+k+'" class="'+(v===k?'on':'')+'">'+l+'</button>').join('')+'</div>';
 return '<div style="margin-top:14px"><b>Trends</b></div>'+sg('stm',Object.keys(MET).map(k=>[k,MET[k][0]]),stM)+sg('stpd',[['w','Weeks'],['m','Months']],stP)+'<canvas id="sg1" style="height:160px"></canvas>'
  +'<div style="margin-top:16px"><b>Pace trend</b> <span class="mut">(last 25 walks, runs &amp; hikes)</span></div><canvas id="sg2" style="height:140px;margin-top:6px"></canvas>'
  +'<div style="margin-top:16px"><b>Distance by activity type</b></div><canvas id="sg3" style="height:120px;margin-top:6px"></canvas>'
  +'<div style="margin-top:16px"><b>Activities by weekday</b></div><canvas id="sg4" style="height:120px;margin-top:6px"></canvas><div style="height:14px"></div>'}
function drawCharts(){if(!$('#sg1'))return;
 const per=periods(12,stP==='w'),vals=per.map(p=>sum(acts.filter(a=>a.date>=p.s&&a.date<p.e),a=>mval(a,stM)));
 const tip1=i=>{const p=per[i],n=acts.filter(a=>a.date>=p.s&&a.date<p.e).length,nm=stP==='w'?'Week of '+new Date(p.s).toLocaleDateString(undefined,{day:'numeric',month:'short'}):new Date(p.s).toLocaleDateString(undefined,{month:'long',year:'numeric'});return nm+' · '+fMet(stM,vals[i])+' · '+n+(n===1?' activity':' activities')};
 attachTip($('#sg1'),s=>barChart($('#sg1'),per.map(p=>p.l),vals,v=>fAxis(stM,v),MET[stM][1],v=>'max '+fMet(stM,v),tip1,s));
 const pa=acts.filter(a=>a.type!=='Ride'&&a.dist>=500).slice(0,25).reverse(),cv2=$('#sg2');
 if(pa.length>=2)attachTip(cv2,s=>lineChart(cv2,pa.map(a=>mt(a)/(a.dist/1000)*KM()),v=>fT(v),'#0b9f76',true,i=>dd_(pa[i].date)+' · '+fT(mt(pa[i])/(pa[i].dist/1000)*KM())+'/'+uD()+' · '+fK(pa[i].dist)+' '+uD(),s));
 else{cv2.onpointerdown=cv2.onpointermove=null;const c=prepC(cv2);if(c){c.x.fillStyle=cssv('--mut');c.x.font='12px system-ui';c.x.fillText('Record two or more walks or runs to see your pace trend',4,24)}}
 const types=['Walk','Run','Ride','Hike'].map(t=>[t,sum(acts.filter(a=>a.type===t),a=>a.dist),t]).filter(r=>r[1]>0),colors={Walk:'#0b9f76',Run:'#ff3d81',Ride:'#2f6bff',Hike:'#f59e0b'};
 const trows=types.map(r=>[ICON[r[0]]+' '+r[0],r[1],fK(r[1])+' '+uD(),colors[r[0]]]);
 attachTip($('#sg3'),s=>hbars($('#sg3'),trows,'#0b9f76',i=>{const n=acts.filter(a=>a.type===types[i][0]).length;return types[i][0]+' · '+fK(types[i][1])+' '+uD()+' · '+n+(n===1?' activity':' activities')},s));
 const wd=[0,0,0,0,0,0,0],wk=[0,0,0,0,0,0,0],FD=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];acts.forEach(a=>{const k=(new Date(a.date).getDay()+6)%7;wd[k]++;wk[k]+=a.dist});
 attachTip($('#sg4'),s=>barChart($('#sg4'),['M','T','W','T','F','S','S'],wd,v=>String(Math.round(v)),'#8b5cf6',null,i=>FD[i]+' · '+wd[i]+(wd[i]===1?' activity':' activities')+' · '+fK(wk[i])+' '+uD(),s))}
function bindCharts(){$$('#stm button').forEach(b=>b.onclick=()=>{stM=b.dataset.v;$$('#stm button').forEach(q=>q.classList.toggle('on',q===b));drawCharts()});
 $$('#stpd button').forEach(b=>b.onclick=()=>{stP=b.dataset.v;$$('#stpd button').forEach(q=>q.classList.toggle('on',q===b));drawCharts()});drawCharts()}
$('#stb').onclick=()=>{$('#stx').classList.toggle('open');setTimeout(drawCharts,60)};
$('#stc').onclick=e=>{const r=e.target.closest('.sr');if(r&&r.dataset.id)openDet(+r.dataset.id)};

/* ---------- share / export PNG ---------- */
const TPL=[
 {id:'route',n:'Route only',w:1080,h:1350,lay:'route',bg:'clear'},
 {id:'basic',n:'Route + basics',w:1080,h:1350,lay:'basic',bg:'dark'},
 {id:'full',n:'All stats',w:1080,h:1350,lay:'full',bg:'dark'},
 {id:'classic',n:'Classic',w:1080,h:1350,lay:'classic',bg:'dark'},
 {id:'light',n:'Light card',w:1080,h:1350,lay:'full',bg:'light'},
 {id:'map',n:'Map + stats',w:1080,h:1350,lay:'basic',bg:'map'},
 {id:'maponly',n:'Map + route',w:1080,h:1350,lay:'route',bg:'map'},
 {id:'square',n:'Square',w:1080,h:1080,lay:'basic',bg:'dark'},
 {id:'story',n:'Story',w:1080,h:1920,lay:'full',bg:'dark'},
 {id:'strip',n:'One-line',w:1080,h:1350,lay:'strip',bg:'clear'}];
let shA=null,shT=TPL[1],shBg='',shMaps={},shTok=0,shEnds=true;
function rrect(t){const L=t.lay,h=t.h,w=t.w;if(L==='route')return{x:60,y:110,w:w-120,h:h-300};if(L==='strip')return{x:60,y:110,w:w-120,h:h-380};if(L==='classic')return{x:60,y:170,w:w-120,h:h*.42};return{x:60,y:150,w:w-120,h:h===1920?h*.44:h===1080?h*.5:h*.46}}
function fitProj(P,r){let a0=90,a1=-90,o0=180,o1=-180;P.forEach(p=>{a0=Math.min(a0,p[0]);a1=Math.max(a1,p[0]);o0=Math.min(o0,p[1]);o1=Math.max(o1,p[1])});
 const k=Math.cos((a0+a1)/2*rad),sw=Math.max((o1-o0)*k,1e-6),sh=Math.max(a1-a0,1e-6),s=Math.min(r.w/sw,r.h/sh)*.9,ox=r.x+(r.w-sw*s)/2,oy=r.y+(r.h-sh*s)/2;return(la,lo)=>[ox+(lo-o0)*k*s,oy+(a1-la)*s]}
function cstat(a,k){const tm=mt(a);switch(k){case'dist':return[fK(a.dist),uD()];case'time':return[fT(tm),'time'];
 case'pace':return a.type==='Ride'?[fS(a.dist/tm*3.6),uS()]:[fP(a.dist,tm),'/'+uD()];case'elev':return[fE(a.elev),uE()+' gain'];case'cal':return[String(cal(a)),'kcal'];
 case'steps':return a.type==='Ride'?[fS(a.dist/tm*3.6),'avg '+uS()]:[(a.steps||estSteps(a.type,a.dist)).toLocaleString(),'steps']}return['','']}
function rr_(x,X,Y,W,H,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+W,Y,X+W,Y+H,r);x.arcTo(X+W,Y+H,X,Y+H,r);x.arcTo(X,Y+H,X,Y,r);x.arcTo(X,Y,X+W,Y,r);x.closePath()}
function drawLogo(x,X,Y,s){x.save();x.translate(X,Y);x.fillStyle='#0b9f76';rr_(x,0,0,s,s,s*.23);x.fill();const u=s/108;
 x.strokeStyle='#fff';x.lineWidth=8*u;x.lineJoin='miter';x.lineCap='butt';x.beginPath();x.moveTo(28*u,82*u);x.lineTo(28*u,58*u);x.lineTo(52*u,58*u);x.lineTo(52*u,34*u);x.lineTo(80*u,34*u);x.stroke();
 x.fillStyle='#fff';x.beginPath();x.arc(28*u,82*u,9*u,0,7);x.fill();x.beginPath();x.arc(80*u,34*u,9*u,0,7);x.fill();x.fillStyle='#0b9f76';x.beginPath();x.arc(80*u,34*u,3.5*u,0,7);x.fill();x.restore()}
function drawCard(cv,a,t,sc,bgo,mc){const w=t.w,h=t.h;cv.width=Math.round(w*sc);cv.height=Math.round(h*sc);const x=cv.getContext('2d');x.setTransform(sc,0,0,sc,0,0);
 const bg=t.bg==='map'?'map':(bgo||t.bg),dark=bg!=='light',ink=dark?'#fff':'#10201e',mut=dark?'#b4cbc7':'#5f7673',lay=t.lay,rr=rrect(t),shade=bg==='clear'||bg==='map';
 x.clearRect(0,0,w,h);
 if(bg==='dark'){const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#10262d');g.addColorStop(1,'#091113');x.fillStyle=g;x.fillRect(0,0,w,h)}
 else if(bg==='light'){x.fillStyle='#f1f6f5';x.fillRect(0,0,w,h)}
 else if(bg==='map'){if(mc)x.drawImage(mc.cv,0,0);else{x.fillStyle='#18292a';x.fillRect(0,0,w,h);x.strokeStyle='rgba(255,255,255,.06)';x.lineWidth=2;for(let i=0;i<w;i+=90){x.beginPath();x.moveTo(i,0);x.lineTo(i,h);x.stroke()}for(let i=0;i<h;i+=90){x.beginPath();x.moveTo(0,i);x.lineTo(w,i);x.stroke()}}
  if(lay!=='route'){const g=x.createLinearGradient(0,h*.5,0,h);g.addColorStop(0,'rgba(8,16,18,0)');g.addColorStop(1,'rgba(8,16,18,.9)');x.fillStyle=g;x.fillRect(0,h*.5,w,h*.5)}}
 const P=a.pts,proj=(bg==='map'&&mc)?mc.proj:fitProj(P,rr);x.lineJoin=x.lineCap='round';
 const path=()=>{x.beginPath();P.forEach((p,i)=>{const q=proj(p[0],p[1]);i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1])})};
 if(shade||bg==='light'){path();x.strokeStyle=bg==='light'?'rgba(0,0,0,.1)':'rgba(255,255,255,.92)';x.lineWidth=21;x.stroke()}else{path();x.shadowColor=TR;x.shadowBlur=32;x.strokeStyle=TR;x.lineWidth=14;x.stroke();x.shadowBlur=0}
 path();x.strokeStyle=TR;x.lineWidth=11;x.stroke();
 if(shEnds)[[P[0],'#16a34a'],[P[P.length-1],'#e03131']].forEach(([p,c])=>{const q=proj(p[0],p[1]);x.beginPath();x.arc(q[0],q[1],15,0,7);x.fillStyle=c;x.fill();x.lineWidth=6;x.strokeStyle='#fff';x.stroke()});
 const txt=(s,X,Y,size,col,al,wt)=>{x.font=(wt||'bold')+' '+size+'px system-ui,sans-serif';x.fillStyle=col;x.textAlign=al||'left';if(shade){x.shadowColor='rgba(0,0,0,.55)';x.shadowBlur=12}x.fillText(s,X,Y);x.shadowBlur=0};
 const cols=(keys,Y,size)=>keys.forEach((k,i)=>{const s=cstat(a,k),cx=60+(w-120)*(i+.5)/keys.length;txt(s[0],cx,Y,size,ink,'center');txt(s[1],cx,Y+size*.55,Math.round(size*.42),mut,'center','normal')});
 if(lay!=='route'&&lay!=='strip'){txt(a.name,60,92,46,ink);txt(dd_(a.date),60,134,30,mut,'left','normal')}
 const sy=rr.y+rr.h;
 if(lay==='basic')cols(['dist','time','pace'],sy+100,88);
 else if(lay==='full'){const big=h===1920?96:84;cols(['dist','time','pace'],sy+100,big);cols(['elev','cal','steps'],sy+100+(h===1920?250:200),big)}
 else if(lay==='classic'){const d=cstat(a,'dist');x.font='bold 170px system-ui,sans-serif';const dw=x.measureText(d[0]).width;txt(d[0],60,sy+170,170,ink);txt(d[1],60+dw+18,sy+170,50,mut,'left','normal');cols(['time','pace','elev'],sy+330,76)}
 else if(lay==='strip'){const p=cstat(a,'pace');txt(fK(a.dist)+' '+uD()+'   •   '+fT(mt(a))+'   •   '+p[0]+' '+p[1],w/2,sy+90,50,ink,'center')}
 // watermark
 const wm='MyRun',s=64;x.font='bold 44px system-ui,sans-serif';const tw=x.measureText(wm).width,X0=w-60-tw-s-14,Y0=h-60-s;
 if(shade){x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=14}drawLogo(x,X0,Y0,s);x.shadowBlur=0;txt(wm,X0+s+14,Y0+s*.72,44,ink,'left')}
async function buildMap(a,t){const st=(TS[Cfg.map]&&TS[Cfg.map].u)?TS[Cfg.map]:TS[0],rr=rrect(t),P=a.pts;let a0=90,a1=-90,o0=180,o1=-180;P.forEach(p=>{a0=Math.min(a0,p[0]);a1=Math.max(a1,p[0]);o0=Math.min(o0,p[1]);o1=Math.max(o1,p[1])});
 const wp=(la,lo,z)=>{const s=256*2**z,r=la*rad;return[(lo+180)/360*s,(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*s]};
 const A=wp(a1,o0,0),B=wp(a0,o1,0),bw=Math.max(B[0]-A[0],1e-9),bh=Math.max(B[1]-A[1],1e-9);let z=Math.log2(Math.min(rr.w*.82/bw,rr.h*.82/bh));z=Math.max(3,Math.min(17,z));
 const c=wp((a0+a1)/2,(o0+o1)/2,z),ox=c[0]-(rr.x+rr.w/2),oy=c[1]-(rr.y+rr.h/2),zi=Math.max(0,Math.min(st.mz,Math.round(z))),ts=256*2**(z-zi),n=2**zi,cv=document.createElement('canvas');cv.width=t.w;cv.height=t.h;
 const x=cv.getContext('2d');x.fillStyle='#e6efee';x.fillRect(0,0,t.w,t.h);let any=0;
 for(const u of[st.u,st.u2]){if(!u)continue;const jobs=[];
  for(let tx=Math.floor(ox/ts);tx<=(ox+t.w)/ts;tx++)for(let ty=Math.floor(oy/ts);ty<=(oy+t.h)/ts;ty++){if(ty<0||ty>=n)continue;const wx=((tx%n)+n)%n;
   jobs.push(new Promise(res=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{x.drawImage(im,tx*ts-ox,ty*ts-oy,ts+.6,ts+.6);res(1)};im.onerror=()=>res(0);im.src=u(zi,wx,ty)}))}
  const ok=await Promise.all(jobs);if(ok.some(Boolean))any=1}
 if(!any)throw new Error('tiles');
 return{cv,proj:(la,lo)=>{const p=wp(la,lo,z);return[p[0]-ox,p[1]-oy]}}}
async function mapFor(t){if(!shMaps[t.id])shMaps[t.id]=await buildMap(shA,t);return shMaps[t.id]}
async function renderShare(){const tok=++shTok,t=shT;$('#shm').textContent=t.bg==='map'?'Loading map…':'';let mc=null;
 if(t.bg==='map'){try{mc=await mapFor(t)}catch(e){mc=null;if(tok===shTok)$('#shm').textContent='Map tiles unavailable – showing a plain background'}}
 if(tok!==shTok)return;drawCard($('#shp'),shA,t,Math.min(1,560/t.w),shBg,mc);if(t.bg!=='map'||mc)$('#shm').textContent=t.bg==='map'?'':''}
function openShare(a){shA=a;shMaps={};shBg='';shT=TPL[1];$$('#she button').forEach(q=>q.classList.toggle('on',(q.dataset.e==='1')===shEnds));$$('#shb button').forEach(b=>b.classList.toggle('on',b.dataset.b===''));
 const box=$('#shl');box.innerHTML='';TPL.forEach(t=>{const d=document.createElement('div');d.className='tp'+(t===shT?' on':'');d.innerHTML='<canvas></canvas>'+esc(t.n);
  d.onclick=()=>{shT=t;$$('#shl .tp').forEach(q=>q.classList.toggle('on',q===d));renderShare()};box.append(d);drawCard(d.firstChild,a,t,86/t.w,'',null)});
 $('#sh').hidden=false;renderShare();setTimeout(updAr,60)}
function redrawThumbs(){const cs=$$('#shl .tp canvas');TPL.forEach((t,i)=>{if(cs[i])drawCard(cs[i],shA,t,86/t.w,'',null)})}
$$('#she button').forEach(b=>b.onclick=()=>{shEnds=b.dataset.e==='1';$$('#she button').forEach(q=>q.classList.toggle('on',q===b));redrawThumbs();renderShare()});
$$('#shb button').forEach(b=>b.onclick=()=>{shBg=b.dataset.b;$$('#shb button').forEach(q=>q.classList.toggle('on',q===b));renderShare()});
$('#shx').onclick=()=>{$('#sh').hidden=true};
async function exportCard(save){const t=shT;let mc=null;if(t.bg==='map'){try{mc=await mapFor(t)}catch(e){}}
 const cv=document.createElement('canvas');drawCard(cv,shA,t,1,shBg,mc);let b64;
 try{b64=cv.toDataURL('image/png').split(',')[1]}catch(e){toast('That map style can’t be exported – try Streets');drawCard(cv,shA,{...t,bg:'dark'},1,'',null);b64=cv.toDataURL('image/png').split(',')[1]}
 const name=(shA.name||'MyRun').replace(/[^A-Za-z0-9 _-]/g,'')+' - '+t.id+'.png';
 if(save&&AND&&AND.saveImage){toast(AND.saveImage(name,b64)?'Saved to Pictures/MyRun':'Couldn’t save – use Share instead')}else shareFile(name,'image/png',b64,true)}
$('#shs').onclick=()=>exportCard(false);$('#shg').onclick=()=>exportCard(true);

/* ---------- replay ---------- */
let RP=null;
function rpPos(t){const T=RP.T,P=RP.P,c=D.c;let lo=0,hi=T.length-1;if(t>=T[hi])lo=Math.max(0,hi-1);else{while(hi-lo>1){const m=(lo+hi)>>1;if(T[m]<=t)lo=m;else hi=m}}
 hi=Math.min(T.length-1,lo+1);const f=T[hi]>T[lo]?Math.max(0,Math.min(1,(t-T[lo])/(T[hi]-T[lo]))):0,al=P[lo][2]==null||P[hi][2]==null?null:P[lo][2]+(P[hi][2]-P[lo][2])*f;
 return{i:lo,la:P[lo][0]+(P[hi][0]-P[lo][0])*f,lo:P[lo][1]+(P[hi][1]-P[lo][1])*f,d:c[lo]+(c[hi]-c[lo])*f,al}}
function rpUpd(t,fromSlider){const p=rpPos(t),pa=rpPos(Math.max(0,t-8)),pb=rpPos(Math.min(RP.tmax,t+8)),p0=rpPos(Math.max(0,t-20)),dd=p.d-p0.d,dt=t-Math.max(0,t-20),pace=dd>5&&dt>0?dt/(dd/1000):null;
 const trail=RP.P.slice(0,p.i+1).map(q=>[q[0],q[1]]);trail.push([p.la,p.lo]);
 m5.lines=[{p:RP.P,c:'rgba(130,150,150,.7)',w:4,nh:1},{p:trail,c:TR,w:6}];m5.dots=[{p:RP.P[0],c:'#16a34a'},{p:[p.la,p.lo],c:'#2f6bff',r:10}];
 if(m5.tilt&&hav([pa.la,pa.lo],[pb.la,pb.lo])>3){const b=brg([pa.la,pa.lo],[pb.la,pb.lo]);if(RP.bearing==null)RP.bearing=b;RP.bearing+=(((b-RP.bearing+540)%360)-180)*.12;m5.tilt.bearing=RP.bearing}
 if(RP.follow&&!m5.free){if(m5.tilt){m5.lat=p.la;m5.lon=p.lo}else{m5.lat+=(p.la-m5.lat)*.2;m5.lon+=(p.lo-m5.lon)*.2}}
 $('#rt').textContent=fT(t);$('#rd').textContent=fK(p.d);$('#rpc').textContent=pace?fT(pace*KM()):'–:––';$('#re').textContent=p.al==null?'–':fE(p.al);
 if(!fromSlider)$('#rsk').value=Math.round(t/RP.tmax*1000);m5.sched()}
function rpLoop(now){if(!RP||!RP.play)return;if($('#rpl').hidden){RP.play=false;return}const dt=Math.min(.05,(now-RP.last)/1000);RP.last=now;RP.t+=dt*(RP.tmax/40)*RP.spd;
 if(RP.t>=RP.tmax){RP.t=RP.tmax;RP.play=false;$('#rpp').textContent='▶'}rpUpd(RP.t);if(RP.play)requestAnimationFrame(rpLoop)}
function openReplay(a){cur=a;prep(a);const P=a.pts;m5.tilt=null;$('#r3d').classList.remove('pri');RP={a,P,T:P.map(p=>p[3]),tmax:Math.max(1,P[P.length-1][3]),t:0,play:false,spd:1,follow:true,bearing:null};
 $('#rdu').textContent=uD();$('#rpu').textContent='min/'+uD();$('#reu').textContent=uE();$$('#rsp button').forEach(b=>b.classList.toggle('on',b.dataset.s==='1'));$('#rpp').textContent='▶';$('#rfl').classList.add('pri');
 $('#rpl').hidden=false;m5.fit(P);m5.free=0;rpUpd(0)}
$('#rpp').onclick=()=>{if(!RP)return;if(RP.play){RP.play=false;$('#rpp').textContent='▶';return}if(RP.t>=RP.tmax)RP.t=0;
 if(RP.follow&&m5.z<15){m5.z=16;m5.free=0}RP.play=true;RP.last=performance.now();$('#rpp').textContent='⏸';requestAnimationFrame(rpLoop)};
$('#rp0').onclick=()=>{if(!RP)return;RP.t=0;rpUpd(0)};
$('#rfl').onclick=()=>{if(!RP)return;if(m5.tilt&&RP.follow){toast('3D view always follows you');return}RP.follow=!RP.follow;m5.free=0;$('#rfl').classList.toggle('pri',RP.follow);if(RP.follow&&m5.z<15)m5.z=16;rpUpd(RP.t)};
$('#rsk').oninput=()=>{if(!RP)return;RP.t=$('#rsk').value/1000*RP.tmax;rpUpd(RP.t,true)};
$$('#rsp button').forEach(b=>b.onclick=()=>{if(!RP)return;RP.spd=+b.dataset.s;$$('#rsp button').forEach(q=>q.classList.toggle('on',q===b))});
$('#r3d').onclick=()=>{if(!RP)return;if(m5.tilt){m5.tilt=null;$('#r3d').classList.remove('pri');m5.size();rpUpd(RP.t);return}
 m5.tilt={pitch:58,bearing:RP.bearing||0};RP.follow=true;m5.free=0;$('#rfl').classList.add('pri');if(m5.z<16.5)m5.z=17;$('#r3d').classList.add('pri');toast('3D on · tap 3D again for flat');m5.size();rpUpd(RP.t)};
$('#rpb').onclick=()=>{if(RP)RP.play=false;m5.tilt=null;$('#rpl').hidden=true};

/* ---------- heatmap panel: extra stats + mini graphs ---------- */
const WDN=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],MONN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function heatHtml(){const A=acts,tile=(v,l)=>'<div><b>'+v+'</b><span class="mut">'+l+'</span></div>',fact=(l,v)=>'<div class="sr"><span>'+l+'</span><b>'+v+'</b></div>';
 const wd=[0,0,0,0,0,0,0],ct={};A.forEach(a=>{wd[(new Date(a.date).getDay()+6)%7]++;ct[a.type]=(ct[a.type]||0)+1});
 const per=periods(12,false).map(p=>({l:p.l,d:sum(A.filter(a=>a.date>=p.s&&a.date<p.e),x=>x.dist),s:p.s})),bm=per.reduce((b,q)=>q.d>b.d?q:b,per[0]);
 const fav=Object.keys(ct).sort((a,b)=>ct[b]-ct[a])[0],avgH=A.reduce((s,a)=>{const d=new Date(a.date);return s+d.getHours()+d.getMinutes()/60},0)/A.length,lng=A.reduce((b,a)=>!b||a.dist>b.dist?a:b,null),si=streakInfo();
 return '<div class="tot" style="margin-top:0">'+tile(A.length,'activities')+tile(fK(sum(A,a=>a.dist))+' '+uD(),'distance')+tile(fT(sum(A,mt)),'moving time')+tile(fE(sum(A,a=>a.elev))+' '+uE(),'climb')+tile(sum(A,cal).toLocaleString(),'calories')+tile(sum(A,a=>a.steps||0).toLocaleString(),'steps')+'</div>'
  +fact('Favourite activity',(ICON[fav]||'')+' '+fav+' ('+ct[fav]+')')+fact('Most active day',WDN[wd.indexOf(Math.max(...wd))])
  +fact('Busiest month',bm.d>0?MONN[new Date(bm.s).getMonth()]+' · '+fK(bm.d)+' '+uD():'–')+fact('Typical start time',String(Math.floor(avgH)).padStart(2,'0')+':'+String(Math.round((avgH%1)*60)%60).padStart(2,'0'))
  +fact('Longest activity',lng?fK(lng.dist)+' '+uD()+' · '+dd_(lng.date):'–')+fact('Current streak',si.cur+(si.cur===1?' day':' days'))
  +'<div style="margin-top:14px"><b>Distance per month</b></div><canvas id="hm1" style="height:130px;margin-top:6px"></canvas>'
  +'<div style="margin-top:14px"><b>Activities by weekday</b></div><canvas id="hm2" style="height:110px;margin-top:6px"></canvas>'
  +'<div style="margin-top:14px"><b>Distance by activity type</b></div><canvas id="hm3" style="height:120px;margin-top:6px"></canvas>'
  +'<div class="mut" style="margin-top:12px">The brighter a road, the more often you’ve been there.</div>'}
function drawGraphs(){if(!$('#hm1'))return;
 const per=periods(12,false),pv=per.map(p=>sum(acts.filter(a=>a.date>=p.s&&a.date<p.e),x=>x.dist));
 attachTip($('#hm1'),s=>barChart($('#hm1'),per.map(p=>p.l),pv,v=>fAxis('dist',v),'#2f6bff',null,i=>new Date(per[i].s).toLocaleDateString(undefined,{month:'long',year:'numeric'})+' · '+fK(pv[i])+' '+uD(),s));
 const wd=[0,0,0,0,0,0,0],FD=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];acts.forEach(a=>{wd[(new Date(a.date).getDay()+6)%7]++});
 attachTip($('#hm2'),s=>barChart($('#hm2'),['M','T','W','T','F','S','S'],wd,v=>String(Math.round(v)),'#8b5cf6',null,i=>FD[i]+' · '+wd[i]+(wd[i]===1?' activity':' activities'),s));
 const colors={Walk:'#0b9f76',Run:'#ff3d81',Ride:'#2f6bff',Hike:'#f59e0b'},ty=['Walk','Run','Ride','Hike'].filter(t=>acts.some(a=>a.type===t)),rows=(ty.length?ty:['Walk']).map(t=>[ICON[t]+' '+t,sum(acts.filter(a=>a.type===t),x=>x.dist),fK(sum(acts.filter(a=>a.type===t),x=>x.dist))+' '+uD(),colors[t]]);
 attachTip($('#hm3'),s=>hbars($('#hm3'),rows,'#0b9f76',i=>rows[i][0]+' · '+rows[i][2]+' · '+acts.filter(a=>ICON[a.type]+' '+a.type===rows[i][0]).length+' activities',s))}

/* ---------- share templates: arrows that page through the list ---------- */
function updAr(){const s=$('#shl');$('#shl0').disabled=s.scrollLeft<=2;$('#shl1').disabled=s.scrollLeft+s.clientWidth>=s.scrollWidth-2}
const arScroll=d=>()=>{const s=$('#shl'),dx=Math.max(120,s.clientWidth*.85)*d;if(s.scrollBy)s.scrollBy({left:dx,behavior:'smooth'});else s.scrollLeft+=dx;setTimeout(updAr,380)};
$('#shl0').onclick=arScroll(-1);$('#shl1').onclick=arScroll(1);$('#shl').addEventListener('scroll',updAr);

/* ---------- minimise the bottom panel (swipe down / tap the handle) to see the whole map ---------- */
function bindGrab(g){const pn=g.parentElement;let y0=null;
 const setMin=v=>{pn.classList.toggle('min',v);setTimeout(()=>{m1.size();m2.size()},30)};
 g.onpointerdown=e=>{if(e.target.closest('button'))return;y0=e.clientY;try{g.setPointerCapture(e.pointerId)}catch(x){}};
 g.onpointerup=e=>{if(y0===null)return;const dy=e.clientY-y0;y0=null;if(dy>24)setMin(true);else if(dy<-24)setMin(false);else if(Math.abs(dy)<10)setMin(!pn.classList.contains('min'))};
 g.onpointercancel=()=>{y0=null}}
bindGrab($('#g1'));bindGrab($('#g2'));
$('#gbtn').onclick=()=>{if(rec)$('#ps').click();else $('#go').click()};

/* ---------- support card ---------- */
$('#contact').onclick=()=>openUrl('mailto:myrun.support@gmail.com?subject=MyRun');
$('#ig2').onclick=e=>{e.preventDefault();openUrl('https://instagram.com/zombie_crumble')};

/* ---------- body log: weekly weight & height (drives calorie and step estimates) ---------- */
let body=[],bdEdit=null;
const saveBody=()=>idb('kv','put',body,'body').catch(()=>{});
async function loadBody(){try{body=(await idb('kv','get','body'))||[]}catch(x){body=[]}body.sort((a,b)=>a.date-b.date);applyBody()}
function applyBody(){if(body.length){const l=body[body.length-1];Cfg.kg=l.kg;Cfg.h=l.cm;saveCfg()}renderBody();renderDue()}
const bodyDue=()=>{const l=body[body.length-1];return !l||Date.now()-l.date>7*864e5};
function renderDue(){const b=$('#bdue');if(!b)return;b.innerHTML=bodyDue()?'<div class="box" style="margin-top:12px;display:flex;align-items:center;gap:10px"><span style="font-size:22px">⚖️</span><div style="flex:1"><b>Weekly check-in</b><div class="mut">Log your weight &amp; height to keep calories accurate</div></div><button class="pri" id="bdgo" style="flex:none">Log</button></div>':'';
 const g=$('#bdgo');if(g)g.onclick=()=>openBody()}
function bodyChart(cv,sel){const W=cv.clientWidth,H=cv.clientHeight,d=devicePixelRatio||1;if(!W||!H)return;cv.width=W*d;cv.height=H*d;const x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);
 const L=body.slice(-16),ys=L.map(q=>q.kg),cs=getComputedStyle(document.documentElement),mut=cs.getPropertyValue('--mut').trim(),bd=cs.getPropertyValue('--bd').trim();
 let lo=Math.min(...ys),hi=Math.max(...ys);if(hi-lo<.5){lo-=.5;hi+=.5}const l=40,r=8,t=8,b=18,w=W-l-r,h=H-t-b,X=i=>l+w*i/Math.max(1,L.length-1),Y=v=>t+(1-(v-lo)/(hi-lo))*h;cv._geo={kind:'line',n:L.length,L:l,span:w};
 x.font='10px system-ui';x.textBaseline='middle';x.textAlign='right';x.lineWidth=1;
 for(let k=0;k<=2;k++){const v=lo+(hi-lo)*k/2;x.strokeStyle=bd;x.beginPath();x.moveTo(l,Y(v));x.lineTo(W-r,Y(v));x.stroke();x.fillStyle=mut;x.fillText(v.toFixed(1),l-5,Y(v))}
 x.beginPath();ys.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.strokeStyle='#8b5cf6';x.lineWidth=2;x.lineJoin='round';x.stroke();
 ys.forEach((v,i)=>{x.beginPath();x.arc(X(i),Y(v),i===sel?5.5:3,0,7);x.fillStyle='#8b5cf6';x.fill()});
 x.textAlign='center';x.fillStyle=mut;[0,L.length-1].forEach(i=>{if(L[i]){const dt=new Date(L[i].date);x.fillText(dt.getDate()+'/'+(dt.getMonth()+1),Math.min(Math.max(X(i),l+8),W-r-8),H-6)}});
 if(sel!=null&&L[sel])bubble(x,W,dd_(L[sel].date)+' · '+L[sel].kg.toFixed(1)+' kg · '+L[sel].cm+' cm',X(sel),Y(ys[sel])-4)}
function renderBody(){const box=$('#bodyc');if(!box)return;const L=body[body.length-1],P=body[body.length-2];
 const bmi=L?L.kg/((L.cm/100)**2):null,dl=L&&P?L.kg-P.kg:0;
 let h='<div class="box"><div style="display:flex;justify-content:space-between;align-items:flex-end"><div><div class="mut">Weight</div><b style="font-size:28px">'+(L?L.kg.toFixed(1):Cfg.kg)+' kg</b>'
  +(P?'<div class="mut">'+(dl>0?'▲':dl<0?'▼':'•')+' '+Math.abs(dl).toFixed(1)+' kg since '+dd_(P.date)+'</div>':'')+'</div><div style="text-align:right"><div class="mut">Height</div><b style="font-size:22px">'+(L?L.cm:Cfg.h)+' cm</b>'+(bmi?'<div class="mut">BMI '+bmi.toFixed(1)+'</div>':'')+'</div></div>'
  +(L?'':'<div class="mut" style="margin-top:8px">No entries yet. Log yours so calories and step estimates are accurate.</div>')
  +(body.length>1?'<canvas id="bdc" style="height:110px;margin-top:10px"></canvas>':'')
  +'<button class="pri" id="bdadd" style="width:100%;margin-top:12px">＋ Log this week</button>'
  +(L?'<div class="mut" style="margin-top:8px;text-align:center">'+(bodyDue()?'Last logged '+Math.round((Date.now()-L.date)/864e5)+' days ago':'Logged '+dd_(L.date)+' · next check-in in '+Math.max(1,Math.round((sod(L.date)+7*864e5-sod(Date.now()))/864e5))+' day(s)')+'</div>':'')+'</div>';
 h+='<div id="bdlist" class="bdl'+(Cfg.bo?' open':'')+'">'+body.slice().reverse().slice(0,30).map(q=>'<div class="sr" data-id="'+q.id+'" style="cursor:pointer"><span>'+dd_(q.date)+'</span><b>'+q.kg.toFixed(1)+' kg · '+q.cm+' cm ✏️</b></div>').join('')+'</div>';
 $('#bdh3').innerHTML='<span>Body log</span><small>'+body.length+(body.length===1?' entry':' entries')+'</small><i>▾</i>';$('#bdh3').classList.toggle('open',!!Cfg.bo);
 box.innerHTML=h;$('#bdadd').onclick=()=>openBody();box.querySelectorAll('.sr').forEach(r=>r.onclick=()=>openBody(body.find(q=>String(q.id)===r.dataset.id)));
 if($('#bdc'))attachTip($('#bdc'),s=>bodyChart($('#bdc'),s))}
const sod=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
const ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function openBody(en){bdEdit=en||null;const l=body[body.length-1];$('#bdt').textContent=en?'Edit entry':'Log your body stats';
 $('#bdk').value=en?en.kg:(l?l.kg:Cfg.kg);$('#bdh').value=en?en.cm:(l?l.cm:Cfg.h);$('#bdd').value=ymd(en?en.date:Date.now());$('#bddel').hidden=!en;$('#bd').hidden=false}
$('#bdx').onclick=()=>{$('#bd').hidden=true};
$('#bd').onclick=ev=>{if(ev.target.id==='bd')$('#bd').hidden=true};
$('#bdok').onclick=()=>{const kg=+$('#bdk').value,cm=+$('#bdh').value,ds=$('#bdd').value.split('-').map(Number);
 if(!(kg>=20&&kg<=300)){toast('Enter a weight between 20 and 300 kg');return}if(!(cm>=100&&cm<=250)){toast('Enter a height between 100 and 250 cm');return}
 const date=ds.length===3&&ds[0]?new Date(ds[0],ds[1]-1,ds[2],12).getTime():Date.now();
 if(bdEdit){bdEdit.kg=Math.round(kg*10)/10;bdEdit.cm=Math.round(cm*10)/10;bdEdit.date=date}else body.push({id:Date.now(),date,kg:Math.round(kg*10)/10,cm:Math.round(cm*10)/10});
 body.sort((a,b)=>a.date-b.date);saveBody();$('#bd').hidden=true;applyBody();toast('Saved')};
$('#bddel').onclick=()=>{if(!bdEdit)return;body=body.filter(q=>q!==bdEdit);saveBody();$('#bd').hidden=true;applyBody();toast('Entry deleted')};

$('#bdh3').onclick=()=>{Cfg.bo=Cfg.bo?0:1;saveCfg();const l=$('#bdlist');if(l)l.classList.toggle('open',!!Cfg.bo);$('#bdh3').classList.toggle('open',!!Cfg.bo)};
