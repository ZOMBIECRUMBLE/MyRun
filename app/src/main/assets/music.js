/* ===== MyRun music: your own songs, playlists, player ===== */
let selMode=false,selSet=new Set(),songs=[],pls=[],Q={ids:[],i:-1,pl:null},mview='songs',mplId=null,playing=false,aurl=null,seeking=false;
const aud=new Audio();aud.preload='auto';aud.volume=Cfg.vol;
const sOf=id=>songs.find(s=>s.id===id),plOf=id=>pls.find(p=>p.id===id);
const saveMu=()=>idb('kv','put',songs,'songs').catch(()=>{});
const savePl=()=>idb('kv','put',pls,'pls').catch(()=>{});
const fDur=s=>s&&isFinite(s)?fT(s):'–:––';
async function loadMusic(){try{songs=(await idb('kv','get','songs'))||[];pls=(await idb('kv','get','pls'))||[]}catch(e){songs=[];pls=[]}updMusUI()}

/* ----- adding songs ----- */
function durOf(f){return new Promise(res=>{let u;try{u=URL.createObjectURL(f)}catch(e){return res(0)}const a=new Audio();a.preload='metadata';let done=0;
 const fin=d=>{if(done)return;done=1;try{URL.revokeObjectURL(u)}catch(e){}res(d)};a.onloadedmetadata=()=>fin(a.duration);a.onerror=()=>fin(0);a.src=u;setTimeout(()=>fin(0),4000)})}
async function addSongs(files){let n=0;let k=0;for(const f of files){k++;if(files.length>1)toast('Adding song '+k+' of '+files.length+'…');try{const id='s'+Date.now()+Math.random().toString(36).slice(2,6);
  try{await idb('mu','put',{id,blob:f})}catch(e1){await idb('mu','put',{id,buf:await f.arrayBuffer(),type:f.type||'audio/mpeg'})}
  songs.push({id,name:f.name.replace(/\.[^.]+$/,''),dur:await durOf(f),size:f.size});n++}catch(e){}}
 saveMu();renderMusic();toast(n?'Added '+n+' song'+(n>1?'s':''):'Couldn’t add those songs')}
$('#mi').onchange=e=>{const fs=[...e.target.files];addSongs(fs).then(()=>{e.target.value=''})};

/* ----- playback ----- */
async function playAt(i){if(i<0||i>=Q.ids.length)return;Q.i=i;const s=sOf(Q.ids[i]);if(!s)return nextTrack();
 let r=null;try{r=await idb('mu','get',s.id)}catch(e){}if(!r){toast('Couldn’t load that song');return}
 const blob=r.blob||new Blob([r.buf],{type:r.type||'audio/mpeg'});if(aurl)URL.revokeObjectURL(aurl);aurl=URL.createObjectURL(blob);aud.src=aurl;
 try{await aud.play()}catch(e){}updMusUI();nativeMusic();topPop(s.name)}
function playList(ids,i,pl){Q={ids:ids.slice(),i:-1,pl:pl||null};playAt(i)}
function nextTrack(auto){if(!Q.ids.length)return;let i=Q.i;if(auto&&Cfg.rep)return playAt(i);
 if(Cfg.shuf&&Q.ids.length>1){let j;do{j=Math.floor(Math.random()*Q.ids.length)}while(j===i);return playAt(j)}
 i++;if(i>=Q.ids.length){if(!auto)i=0;else{aud.pause();return}}playAt(i)}
function prevTrack(){if(Q.i<0)return;if(aud.currentTime>3){aud.currentTime=0;return}let i=Q.i-1;if(i<0)i=Q.ids.length-1;playAt(i)}
function togglePlay(){if(Q.i<0)return;if(aud.paused)aud.play().catch(()=>{});else aud.pause()}
aud.onended=()=>nextTrack(true);
aud.onplay=()=>{playing=true;updMusUI();nativeMusic()};aud.onpause=()=>{playing=false;updMusUI();nativeMusic()};
aud.ontimeupdate=()=>{if(!$('#pl').hidden)updSeek()};aud.onloadedmetadata=()=>{if(!$('#pl').hidden)updSeek()};
function nativeMusic(){const s=Q.i>=0?sOf(Q.ids[Q.i]):null;try{if(AND&&AND.music){if(s)AND.music(s.name,playing);else AND.musicStop()}}catch(e){}}
window.__music=c=>{if(c==='next')nextTrack();else if(c==='prev')prevTrack();else if(c==='toggle')togglePlay()};
function setVol(v){v=Math.max(0,Math.min(1,v));aud.volume=v;Cfg.vol=v;saveCfg();$('#pvol').value=Math.round(v*100)}
function topPop(name){if($('#mus').classList.contains('on')&&$('#pl').hidden===false)return;if($('#mus').classList.contains('on'))return;const e=$('#mtoast');e.textContent='♪ Now playing · '+name;e.classList.add('on');clearTimeout(topPop.t);topPop.t=setTimeout(()=>e.classList.remove('on'),2600)}
function updSeek(){if(!seeking&&aud.duration)$('#pls_').value=Math.round(aud.currentTime/aud.duration*1000);$('#pl1').textContent=fT(aud.currentTime||0);$('#pl2').textContent=fDur(aud.duration)}
function updMusUI(){const s=Q.i>=0?sOf(Q.ids[Q.i]):null;
 $('#mini').hidden=!s||!$('#pl').hidden;$('#mmt').textContent=s?'♪ '+s.name:'';$('#mpp').textContent=playing?'⏸':'▶';
 $('#pplay').textContent=playing?'⏸':'▶';$('#plt').textContent=s?s.name:'Nothing playing';$('#plq').textContent=s?(Q.pl?((plOf(Q.pl)||{}).name||'Playlist'):'Your library'):'';
 $('#pshuf').classList.toggle('on',!!Cfg.shuf);$('#prep').classList.toggle('on',!!Cfg.rep);$('#prep').textContent='🔂';$('#mstop').hidden=!s;renderQueue();$('#pvol').value=Math.round(aud.volume*100);
 $$('.mrow').forEach(r=>r.classList.toggle('now',!!s&&r.dataset.id===s.id))}
$('#mpp').onclick=togglePlay;$('#mpv').onclick=prevTrack;$('#mnx').onclick=()=>nextTrack();function openPlayer(){if(Q.i<0)return;$('#pl').hidden=false;updMusUI();updSeek();const n=$('#pq .qrow.now');if(n)setTimeout(()=>n.scrollIntoView({block:'nearest'}),50)}
$('#mmt').onclick=openPlayer;
$('#plx').onclick=()=>{$('#pl').hidden=true;updMusUI()};$('#pplay').onclick=togglePlay;$('#pprev').onclick=prevTrack;$('#pnext').onclick=()=>nextTrack();
$('#pshuf').onclick=()=>{Cfg.shuf=Cfg.shuf?0:1;saveCfg();updMusUI()};$('#prep').onclick=()=>{Cfg.rep=Cfg.rep?0:1;saveCfg();updMusUI();toast(Cfg.rep?'Repeating this song':'Repeat off')};
$('#vdn').onclick=()=>setVol(aud.volume-.1);$('#vup').onclick=()=>setVol(aud.volume+.1);$('#pvol').oninput=e=>setVol(e.target.value/100);
$('#pls_').oninput=e=>{seeking=true;if(aud.duration)aud.currentTime=e.target.value/1000*aud.duration;updSeek()};$('#pls_').onchange=()=>{seeking=false};

/* ----- library / playlist screens ----- */
function sortable(box,getIds,setIds){box.querySelectorAll('.hd').forEach(hd=>{hd.onpointerdown=e=>{e.preventDefault();const row=hd.closest('.mrow'),rows=[...box.children],from=rows.indexOf(row),y0=e.clientY,rects=rows.map(r=>r.getBoundingClientRect());let to=from;
  row.classList.add('drag');hd.setPointerCapture(e.pointerId);
  hd.onpointermove=ev=>{const dy=ev.clientY-y0;row.style.transform='translateY('+dy+'px)';const cy=rects[from].top+rects[from].height/2+dy;to=rects.findIndex(r=>cy<r.top+r.height);if(to<0)to=rows.length-1;
   rows.forEach((r,i)=>{if(r===row)return;let sh=0;if(from<to&&i>from&&i<=to)sh=-rects[from].height;if(from>to&&i<from&&i>=to)sh=rects[from].height;r.style.transition='transform .15s';r.style.transform='translateY('+sh+'px)'})};
  const end=()=>{hd.onpointermove=hd.onpointerup=hd.onpointercancel=null;if(to!==from){const ids=getIds().slice(),[m]=ids.splice(from,1);ids.splice(to,0,m);setIds(ids)}else rows.forEach(r=>{r.style.transform='';r.classList.remove('drag')})};
  hd.onpointerup=end;hd.onpointercancel=end}})}
function songRow(s,ids,plId,sel){const d=document.createElement('div');d.className='mrow'+(Q.i>=0&&Q.ids[Q.i]===s.id?' now':'');d.dataset.id=s.id;
 d.innerHTML=(sel?'<span class="ck">'+(selSet.has(s.id)?'☑':'☐')+'</span>':'<span class="hd">☰</span>')+'<span class="art">♪</span><div class="mi"><b>'+esc(s.name)+'</b><small class="mut">'+fDur(s.dur)+'</small></div>'+(sel?'':'<button class="mm" aria-label="More">⋮</button>');
 if(sel){d.style.cursor='pointer';d.onclick=()=>{if(selSet.has(s.id))selSet.delete(s.id);else selSet.add(s.id);renderMusic()};return d}
 const play=()=>{if(Q.i>=0&&Q.ids[Q.i]===s.id){openPlayer();return}playList(ids,ids.indexOf(s.id),plId)};d.querySelector('.mi').onclick=play;d.querySelector('.art').onclick=play;d.querySelector('.mm').onclick=()=>songMenu(s,plId);return d}
function moveIn(s,plId,where){const arr=plId?plOf(plId).ids:songs.map(x=>x.id),ids=arr.filter(x=>x!==s.id);if(where==='top')ids.unshift(s.id);else ids.push(s.id);setOrder(plId,ids)}
function setOrder(plId,ids){if(plId){plOf(plId).ids=ids;savePl()}else{songs=ids.map(sOf).filter(Boolean);saveMu()}renderMusic()}
function songMenu(s,plId){const it=[['▶ Play',()=>{const ids=plId?plOf(plId).ids:songs.map(x=>x.id);playList(ids,ids.indexOf(s.id),plId)}],
 ['✏️ Rename',()=>askText('Rename song',s.name,v=>{s.name=v;saveMu();renderMusic();updMusUI();nativeMusic()})],
 ['➕ Add to playlist',()=>addToPlaylist(s)],['⤒ Move to top',()=>moveIn(s,plId,'top')],['⤓ Move to bottom',()=>moveIn(s,plId,'bottom')]];
 if(plId)it.push(['➖ Remove from this playlist',()=>{const p=plOf(plId);p.ids=p.ids.filter(x=>x!==s.id);savePl();renderMusic()}]);
 it.push(['🗑 Delete from library',()=>openSheet('Delete “'+s.name+'” permanently?',[['Delete everywhere',()=>delSong(s.id),true],['Cancel']]),true]);openSheet(s.name,it)}
function addToPlaylist(s){const it=pls.map(p=>['📁 '+p.name+(p.ids.includes(s.id)?' ✓':''),()=>{if(!p.ids.includes(s.id)){p.ids.push(s.id);savePl();renderMusic()}toast('Added to '+p.name)}]);
 it.push(['➕ New playlist…',()=>askText('New playlist','',v=>{const p={id:'p'+Date.now(),name:v,ids:[s.id]};pls.push(p);savePl();renderMusic();toast('Added to '+v)},'Playlist name')]);openSheet('Add “'+s.name+'” to…',it)}
async function delSong(id,q){songs=songs.filter(s=>s.id!==id);pls.forEach(p=>{p.ids=p.ids.filter(x=>x!==id)});try{await idb('mu','delete',id)}catch(e){}saveMu();savePl();
 const playingNow=Q.i>=0&&Q.ids[Q.i]===id;Q.ids=Q.ids.filter(x=>x!==id);
 if(playingNow){aud.pause();aud.removeAttribute('src');Q={ids:[],i:-1,pl:null};nativeMusic()}else if(Q.i>=0){Q.i=Math.min(Q.i,Q.ids.length-1)}
 if(!q){renderMusic();updMusUI();toast('Song deleted')}}
function newPlaylist(){askText('New playlist','',v=>{pls.push({id:'p'+Date.now(),name:v,ids:[]});savePl();mview='pls';mplId=null;renderMusic()},'Playlist name')}
$('#mnp').onclick=newPlaylist;
$$('#mseg button').forEach(b=>b.onclick=()=>{mview=b.dataset.m;mplId=null;renderMusic()});
function renderMusic(){const box=$('#mlist');$$('#mseg button').forEach(b=>b.classList.toggle('on',b.dataset.m===mview));
 if(!mplId&&mview==='songs'){box.innerHTML='';
  if(!songs.length)box.innerHTML='<div class="empty">No songs yet.<br>Tap “Add songs” and pick MP3 files from your phone.</div>';
  else{const bar=document.createElement('div');bar.className='row';bar.style.margin='0 0 8px';
   bar.innerHTML=selMode?'<button id="mall">'+(selSet.size===songs.length?'None':'All')+'</button><button class="pri" id="mpl">➕ Playlist ('+selSet.size+')</button><button id="mdl">🗑 ('+selSet.size+')</button><button id="mcn">Done</button>':'<button id="msel">☑ Select several songs</button>';box.append(bar);
   const rows=document.createElement('div'),ids=songs.map(s=>s.id);rows.id='mrows';box.append(rows);songs.forEach(s=>rows.append(songRow(s,ids,null,selMode)));if(!selMode)sortable(rows,()=>songs.map(s=>s.id),ids2=>setOrder(null,ids2));
   const b=id=>box.querySelector('#'+id);
   if(b('msel'))b('msel').onclick=()=>{selMode=true;selSet=new Set();renderMusic()};
   if(b('mcn'))b('mcn').onclick=()=>{selMode=false;renderMusic()};
   if(b('mall'))b('mall').onclick=()=>{selSet=selSet.size===songs.length?new Set():new Set(songs.map(s=>s.id));renderMusic()};
   if(b('mpl'))b('mpl').onclick=()=>{if(selSet.size)bulkToPlaylist([...selSet])};
   if(b('mdl'))b('mdl').onclick=()=>{if(!selSet.size)return;const n=selSet.size,ids3=[...selSet];openSheet('Delete '+n+' song'+(n===1?'':'s')+' permanently?',[['Delete everywhere',async()=>{for(const id of ids3)await delSong(id,true);selMode=false;renderMusic();updMusUI();toast('Deleted '+n+' song'+(n===1?'':'s'))},true],['Cancel']])}}}
 else if(!mplId){box.innerHTML=pls.length?'':'<div class="empty">No playlists yet.<br>Tap “New playlist” to make a folder for your favourite songs.</div>';
  pls.forEach(p=>{const d=document.createElement('div');d.className='mrow';d.innerHTML='<span class="art">📁</span><div class="mi"><b>'+esc(p.name)+'</b><small class="mut">'+p.ids.length+' song'+(p.ids.length===1?'':'s')+'</small></div><span class="mut">›</span>';d.onclick=()=>{mplId=p.id;renderMusic()};box.append(d)})}
 else{const p=plOf(mplId);if(!p){mplId=null;return renderMusic()}
  box.innerHTML='<div class="row" style="margin:0 0 6px;align-items:center"><button id="pbk" style="flex:none">‹ Back</button><b style="flex:1;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(p.name)+'</b><button id="pmn" style="flex:none">⋮</button></div><div class="row" style="margin:0 0 8px"><button class="pri" id="ppl">▶ Play</button><button id="psh">🔀 Shuffle</button><button id="pad">➕ Add songs</button></div><div id="pls_list"></div>';
  const lb=$('#pls_list');if(!p.ids.length)lb.innerHTML='<div class="empty">This playlist is empty.<br>Tap “Add songs”.</div>';
  const valid=p.ids.filter(id=>sOf(id));valid.forEach(id=>lb.append(songRow(sOf(id),valid,p.id)));sortable(lb,()=>p.ids.slice(),ids=>setOrder(p.id,ids));
  $('#pbk').onclick=()=>{mplId=null;renderMusic()};
  $('#ppl').onclick=()=>{if(valid.length)playList(valid,0,p.id)};$('#psh').onclick=()=>{if(!valid.length)return;Cfg.shuf=1;saveCfg();playList(valid,Math.floor(Math.random()*valid.length),p.id)};
  $('#pad').onclick=()=>openPicker('Add songs',songs.filter(s=>!p.ids.includes(s.id)).map(s=>({id:s.id,label:s.name})),ids=>{p.ids.push(...ids);savePl();renderMusic()});
  $('#pmn').onclick=()=>openSheet(p.name,[['✏️ Rename playlist',()=>askText('Rename playlist',p.name,v=>{p.name=v;savePl();renderMusic()})],
   ['🗑 Delete playlist',()=>openSheet('Delete playlist “'+p.name+'”? Songs stay in your library.',[['Delete playlist',()=>{pls=pls.filter(x=>x!==p);savePl();mplId=null;renderMusic()},true],['Cancel']]),true]])}
 updMusUI()}

/* ----- up-next list inside the player + full stop ----- */
function renderQueue(){const box=$('#pq');if(!box||$('#pl').hidden)return;
 box.innerHTML=Q.ids.length?'<b>'+(Q.pl?esc((plOf(Q.pl)||{}).name||'Playlist'):'Your library')+' · '+Q.ids.length+' songs</b>':'';
 Q.ids.forEach((id,i)=>{const s=sOf(id);if(!s)return;const d=document.createElement('div');d.className='qrow'+(i===Q.i?' now':'');d.innerHTML='<span class="mut" style="width:22px;text-align:center">'+(i===Q.i?'▶':i+1)+'</span><b>'+esc(s.name)+'</b><span class="mut">'+fDur(s.dur)+'</span>';d.onclick=()=>playAt(i);box.append(d)})}
function stopMusic(){aud.pause();aud.removeAttribute('src');try{aud.load()}catch(e){}if(aurl){try{URL.revokeObjectURL(aurl)}catch(e){}aurl=null}
 Q={ids:[],i:-1,pl:null};playing=false;$('#pl').hidden=true;try{if(AND&&AND.musicStop)AND.musicStop()}catch(e){}updMusUI();renderMusic();toast('Music stopped')}
$('#mstop').onclick=stopMusic;
Cfg.rep=Cfg.rep?1:0;

function bulkToPlaylist(ids){const it=pls.map(p=>['📁 '+p.name,()=>{let n=0;ids.forEach(id=>{if(!p.ids.includes(id)){p.ids.push(id);n++}});savePl();selMode=false;renderMusic();toast('Added '+n+' song'+(n===1?'':'s')+' to '+p.name)}]);
 it.push(['➕ New playlist…',()=>askText('New playlist','',v=>{pls.push({id:'p'+Date.now(),name:v,ids:ids.slice()});savePl();selMode=false;renderMusic();toast('Added '+ids.length+' songs to '+v)},'Playlist name')]);
 openSheet('Add '+ids.length+' song'+(ids.length===1?'':'s')+' to…',it)}
