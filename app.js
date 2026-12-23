'use strict';
const $=s=>document.querySelector(s), view=$('#view');
let items=[], queue=[], qi=-1;
const audio=new Audio();
/* ---------- storage (IndexedDB, fails gracefully) ---------- */
let db=null;
const idb = () => new Promise((resolve, reject) => {
  if (!globalThis.indexedDB) {
    reject(new Error("IndexedDB is unavailable."));
    return;
  }

  let request;
  try {
    request = indexedDB.open("wavelane", 1);
  } catch (error) {
    reject(error);
    return;
  }

  request.onupgradeneeded = () => {
    try {
      const database = request.result;
      if (!database.objectStoreNames.contains("m")) {
        database.createObjectStore("m", { keyPath: "id" });
      }
    } catch (error) {
      reject(error);
    }
  };

  request.onsuccess = () => {
    db = request.result;
    db.onversionchange = () => db.close();
    resolve(db);
  };

  request.onerror = () => {
    reject(request.error || new Error("Could not open media storage."));
  };

  request.onblocked = () => {
    reject(new Error("Media storage upgrade is blocked by another tab."));
  };
});
function save(i) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error("IndexedDB is unavailable; media cannot be saved."));
      return;
    }

    let tx;
    try {
      tx = db.transaction("m", "readwrite");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Media save failed."));
      tx.onabort = () => reject(tx.error || new Error("Media save was aborted."));
      tx.objectStore("m").put({
        id: i.id, type: i.type, name: i.name, fav: i.fav, blob: i.blob
      });
    } catch (error) {
      reject(error);
    }
  });
}
const del=id=>{if(!db)return;try{db.transaction('m','readwrite').objectStore('m').delete(id)}catch(e){}};
const loadAll=()=>new Promise(res=>{if(!db)return res([]);try{const q=db.transaction('m').objectStore('m').getAll();q.onsuccess=()=>res(q.result);q.onerror=()=>res([])}catch(e){res([])}});
/* ---------- demo media generated in-browser (no network needed) ---------- */
function demoPhoto(n,h){const s=`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},80%,60%)"/><stop offset="1" stop-color="hsl(${h+60},70%,35%)"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><circle cx="600" cy="150" r="70" fill="#fff6"/><path d="M0 600V420Q200 300 400 420T800 380V600Z" fill="#0004"/><text x="40" y="560" fill="#fff" font-size="40" font-family="sans-serif">${n}</text></svg>`;return new Blob([s],{type:'image/svg+xml'})}
function demoSong(notes,tempo){const sr=8000,d=60/tempo,N=Math.floor(sr*d*notes.length),b=new DataView(new ArrayBuffer(44+N*2));const w=(o,t)=>[...t].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)));
w(0,'RIFF');b.setUint32(4,36+N*2,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,sr,true);b.setUint32(28,sr*2,true);b.setUint16(32,2,true);b.setUint16(34,16,true);w(36,'data');b.setUint32(40,N*2,true);
for(let i=0;i<N;i++){const k=Math.floor(i/(sr*d)),t=(i%(sr*d))/sr,f=440*2**((notes[k]-9)/12),env=Math.exp(-3*t/d);b.setInt16(44+i*2,Math.sin(2*Math.PI*f*i/sr)*env*12000,true)}
return new Blob([b],{type:'audio/wav'})}
function seed(){[['Sunrise',20],['Lagoon',190],['Dusk',280],['Meadow',110],['Aurora',150],['Ember',10]].forEach(([n,h],i)=>add('photo',n,demoPhoto(n,h),'demo-p'+i));
[['Morning Walk',[0,4,7,12,7,4,0,4],110],['Night Drive',[0,3,7,10,7,3,0,-2],95],['Rain Dance',[7,5,3,5,7,7,7,3],120]].forEach(([n,nt,t],i)=>add('audio',n,demoSong(nt,t),'demo-a'+i))}
function add(type,name,blob,id){
    const key=id||crypto.randomUUID();
    const existing=items.find(i=>i.id===key);

    if(existing){
        if(existing.url) URL.revokeObjectURL(existing.url);
        Object.assign(existing,{
            type,name,blob,fav:false,
            url:URL.createObjectURL(blob)
        });
        return existing;
    }

    const i={
        id:key,type,name,blob,fav:false,
        url:URL.createObjectURL(blob)
    };
    items.push(i);
    return i;
}
/* ---------- helpers ---------- */
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const of=t=>items.filter(i=>i.type===t);
const heart=i=>`<button class="heart" data-fav="${i.id}" title="Favorite">${i.fav?'❤️':'🤍'}</button>`;
const find=id=>items.find(i=>i.id===id);
async function uploadFiles(files) {
  let uploaded = 0, failed = 0, skipped = 0;

  for (const file of Array.from(files || [])) {
    const mime = String(file.type || "").toLowerCase();
    const type = mime.startsWith("image") ? "photo" :
      mime.startsWith("video") ? "video" :
      mime.startsWith("audio") ? "audio" : null;

    if (!type) { skipped++; continue; }

    const originalName = String(file.name || "").trim();
    const name = originalName.replace(/\.[^.]+$/, "").trim();
    if (!name) { failed++; continue; }

    const item = add(type, name, file);
    try {
      await save(item);
      uploaded++;
    } catch (error) {
      if (item.url) URL.revokeObjectURL(item.url);
      items = items.filter(existing => existing !== item);
      failed++;
      console.error("Could not save uploaded media:", originalName, error);
    }
  }

  const messages = [];
  if (uploaded) messages.push("Uploaded " + uploaded + " file(s).");
  if (failed) messages.push(failed + " file(s) failed to save.");
  if (skipped) messages.push(skipped + " unsupported file(s) skipped.");

  $("#msg").textContent = messages.join(" ") || "No supported files found.";
  return { uploaded, failed, skipped };
}
/* ---------- pages ---------- */
const pages={
home(){const p=of('photo').slice(0,4),a=of('audio').slice(0,3);view.innerHTML=`<h2>Welcome to Wavelane</h2><p class="empty" style="text-align:left;padding:0 0 16px">Store and enjoy your photos, videos and music. Everything stays private in your browser.</p>
<p><a href="#/upload"><button class="pri">⬆️ Upload media</button></a></p><h3>Recent photos</h3>${grid(p)}<h3>Featured music</h3>${a.map(songRow).join('')}<p>${items.length} items · ${of('photo').length} photos · ${of('video').length} videos · ${of('audio').length} songs</p>`},
photos(){view.innerHTML=`<h2>Photos</h2>${grid(of('photo'))}`},
videos(){view.innerHTML=`<h2>Videos</h2>${grid(of('video'))||''}`},
music(){const a=of('audio');view.innerHTML=`<h2>Music</h2>${a.length?a.map(songRow).join(''):'<div class="empty">No songs yet. Upload some!</div>'}`},
favorites(){const f=items.filter(i=>i.fav);view.innerHTML=`<h2>Favorites</h2>${f.length?grid(f.filter(i=>i.type!=='audio'))+f.filter(i=>i.type==='audio').map(songRow).join(''):'<div class="empty">Tap 🤍 on anything to add it here.</div>'}`},
upload(){
  view.innerHTML=`<h2>Upload</h2><div class="drop" id="drop"><p>Drag & drop photos, videos or songs here</p><label class="pri">Choose files<input id="file" type="file" multiple accept="image/*,video/*,audio/*" hidden></label></div><p id="msg" role="status" aria-live="polite"></p>`;

  $("#file").onchange = event => uploadFiles(event.target.files);
  const drop = $("#drop");
  drop.ondragover = event => event.preventDefault();
  drop.ondrop = event => {
    event.preventDefault();
    uploadFiles(event.dataTransfer.files);
  };
}
};
function grid(l){if(!l.length)return'<div class="empty">Nothing here yet. <a href="#/upload" style="color:var(--ac)">Upload some</a>.</div>';
return`<div class="grid">${l.map(i=>`<div class="card" data-open="${i.id}">${i.type==='photo'?`<img src="${i.url}" alt="${esc(i.name)}">`:`<video src="${i.url}" preload="metadata" muted></video>`}<div class="t"><span>${esc(i.name)}</span>${heart(i)}<button class="heart" data-del="${i.id}" title="Delete">🗑️</button></div></div>`).join('')}</div>`}
function songRow(i){return`<div class="row ${queue[qi]===i?'cur':''}" data-song="${i.id}"><span>🎵</span><span class="n">${esc(i.name)}</span>${heart(i)}<button class="heart" data-del="${i.id}" title="Delete">🗑️</button></div>`}
/* ---------- router ---------- */
function route(){const r=(location.hash.replace('#/','')||'home');const k=pages[r]?r:'home';document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#/'+k));pages[k]();if(!db)view.insertAdjacentHTML('afterbegin','<p class="storage-warning" role="status">Browser storage is unavailable. Demo media works, but uploaded files and favorites cannot be saved.</p>')}
window.addEventListener('hashchange',route);
/* ---------- events (delegated) ---------- */
document.addEventListener('click',e=>{
const f=e.target.closest('[data-fav]');if(f){e.stopPropagation();const i=find(f.dataset.fav);i.fav=!i.fav;save(i).catch(error=>{i.fav=!i.fav;console.error('Could not persist favorite:',error);route()});return route()}
const d=e.target.closest('[data-del]');if(d){e.stopPropagation();const i=find(d.dataset.del);if(!i)return;if(queue[qi]===i){audio.pause();qi=-1;setNP()}URL.revokeObjectURL(i.url);items=items.filter(x=>x!==i);del(i.id);return route()}
const o=e.target.closest('[data-open]');if(o){const i=find(o.dataset.open);$('#mbody').innerHTML=i.type==='photo'?`<img src="${i.url}">`:`<video src="${i.url}" controls autoplay></video>`;$('#modal').hidden=false;return}
const s=e.target.closest('[data-song]');if(s){queue=of('audio');playAt(queue.indexOf(find(s.dataset.song)))}});
$('#mclose').onclick=()=>{$('#modal').hidden=true;$('#mbody').innerHTML=''};
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#mclose').click()});
/* ---------- player ---------- */
function setNP(){$('#np').textContent=qi>=0?queue[qi].name:'Nothing playing';$('#play').textContent=audio.paused?'▶':'⏸'}
function playAt(n){if(!queue.length)return;qi=(n+queue.length)%queue.length;audio.src=queue[qi].url;audio.play().catch(()=>{});setNP();if(location.hash==='#/music'||location.hash==='#/home')route()}
$('#play').onclick=()=>{if(qi<0){queue=of('audio');return playAt(0)}audio.paused?audio.play():audio.pause()};
$('#next').onclick=()=>{if(!queue.length)queue=of('audio');playAt(qi+1)};$('#prev').onclick=()=>{if(!queue.length)queue=of('audio');playAt(qi<0?0:qi-1)};
audio.onplay=audio.onpause=setNP;audio.onended=()=>playAt(qi+1);
audio.ontimeupdate=()=>{if(audio.duration)$('#seek').value=audio.currentTime/audio.duration*100};
$('#seek').oninput=e=>{if(audio.duration)audio.currentTime=e.target.value/100*audio.duration};
$('#vol').oninput=e=>{audio.volume=+e.target.value};audio.volume=.8;
/* ---------- boot ---------- */
(async()=>{let saved=[];try{await idb();saved=await loadAll()}catch(error){db=null;console.error('Storage initialization failed:',error)}seed();saved.forEach(s=>{const i=add(s.type,s.name,s.blob,s.id);i.fav=s.fav});route()})();
