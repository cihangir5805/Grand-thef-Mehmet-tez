import * as THREE from 'three';
import './style.css';
import { ensurePlayer, getRooms, createRoom, joinRoom, connectRoom, sendPosition, leaveRoom, type PlayerMove } from './multiplayer';
type Character={name:string;job:string;icon:string;work:string;reward:number;task:string;desc:string};
const characters:Character[]=[
{name:'Erdem',job:'TIR tamircisi',icon:'🔧',work:'Sanayi',reward:450,task:'Bir TIR bakımını tamamla',desc:'Sanayiye git ve bekleyen TIR bakımını üstlen.'},
{name:'Lütfi',job:'Cami imamı',icon:'☪',work:'Merkez Camii',reward:300,task:'Cami hazırlıklarını yap',desc:'Merkez Camii çevresini kontrol et.'},
{name:'Battal',job:'Çiftçi',icon:'🌾',work:'Çiftlik',reward:400,task:'Tarlayı kontrol et',desc:'Çiftliğe git ve günlük tarla işlerini tamamla.'},
{name:'Ali Varış',job:'Hayvancı',icon:'🐄',work:'Hayvan Çiftliği',reward:420,task:'Hayvanları besle',desc:'Hayvan çiftliğine uğra ve bakım görevini yap.'},
{name:'Mustafa',job:'Beton santrali operatörü',icon:'🏗',work:'Beton Santrali',reward:500,task:'Üretim kontrolü yap',desc:'Santralde üretim panelini kontrol et.'},
{name:'Muammer',job:'Tavuk satıcısı',icon:'🐔',work:'Pazar',reward:350,task:'Siparişleri hazırla',desc:'Pazardaki tavuk tezgâhına git.'},
{name:'Polat',job:'Mermerci',icon:'🪨',work:'Mermer Atölyesi',reward:480,task:'Mermer siparişini hazırla',desc:'Atölyeye git ve tezgâh siparişini hazırla.'},
{name:'Orhan',job:'Forklift operatörü',icon:'🚜',work:'Depo',reward:430,task:'Depo yüklemesini tamamla',desc:'Depoda yükleme alanını kontrol et.'},
{name:'Selim',job:'Belediye çalışanı',icon:'🏛',work:'Belediye',reward:380,task:'Kasaba kontrolü yap',desc:'Belediyeye git ve günlük kontrolü başlat.'},
{name:'Muhterem',job:'Kombici',icon:'♨',work:'Teknik Servis',reward:460,task:'Kombi bakım çağrısına git',desc:'Teknik servis aracını bul ve bakım çağrısını tamamla.'}];
const el=(id:string)=>document.getElementById(id)!;let selected:Character|null=null,money=2500,completed=false,hour=8,minute=0;
function toast(s:string){const t=el('toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2300)}
characters.forEach(c=>{const b=document.createElement('button');b.className='character-option';b.innerHTML='<span class="char-icon">'+c.icon+'</span><b>'+c.name+'</b><small>'+c.job+'</small>';b.onclick=()=>{document.querySelectorAll('.character-option').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');selected=c;(el('start-btn') as HTMLButtonElement).disabled=false};el('character-grid').appendChild(b)});
function hud(){if(!selected)return;el('player-name').textContent=selected.name;el('player-job').textContent=selected.job;el('avatar').textContent=selected.name[0];el('cash').textContent='₺ '+money.toLocaleString('tr-TR');el('task-title').textContent=completed?'Günlük görev tamamlandı':selected.task;el('task-desc').textContent=completed?'Harika iş! Yeni görevler yakında.':selected.desc;el('task-btn').textContent=completed?'TAMAMLANDI ✓':'GÖREVİ AL  ↗'}
el('start-btn').addEventListener('click',()=>{if(!selected)return;el('character-modal').classList.remove('visible');hud();toast(selected.name+' olarak kasabaya girdin!')});
function panel(title:string,body:string){el('panel-content').innerHTML='<div class="modal-eyebrow">ŞEHİR HAYATI RP</div><h2>'+title+'</h2>'+body;el('panel-modal').classList.add('visible')}
el('close-panel').onclick=()=>el('panel-modal').classList.remove('visible');
el('task-btn').onclick=()=>{if(!selected)return;if(completed){toast('Bugünkü görevi tamamladın.');return}completed=true;money+=selected.reward;hud();toast('Görev tamamlandı! +₺'+selected.reward)};
el('jobs-btn').onclick=()=>panel('Meslekler','<p>Her karakterin kendine ait işi ve görevleri var. Bu ilk sürümde seçtiğin karakterin mesleği aktif.</p><div class="panel-list">'+characters.map(c=>'<div class="panel-row"><div><b>'+c.icon+' '+c.name+'</b><small>'+c.job+'</small></div><span>'+(selected?.name===c.name?'AKTİF':'KARAKTER')+'</span></div>').join('')+'</div>');
el('map-btn').onclick=()=>panel('Kasaba haritası','<p>Kasabada keşfedilecek yerler:</p><div class="panel-list">'+['Merkez Meydan','Sanayi Bölgesi','Çiftlik Yolu','Hayvan Çiftliği','Beton Santrali','Pazar Alanı','Mermer Atölyesi','Lojistik Deposu','Belediye','Teknik Servis'].map(n=>'<div class="panel-row"><b>⌖ '+n+'</b><small>Keşfedilebilir bölge</small></div>').join('')+'</div>');

const characterId=(c:Character)=>({'Erdem':'erdem','Lütfi':'lutfi','Battal':'battal','Ali Varış':'ali-varis','Mustafa':'mustafa','Muammer':'muammer','Polat':'polat','Orhan':'orhan','Selim':'selim','Muhterem':'muhterem'} as Record<string,string>)[c.name];
let onlineName='Oyuncu',activeRoomId:string|null=null;
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));
async function openOnlineRooms(){
 if(!selected){panel('Önce karakter seç','<p>Çevrim içi odaya girmek için önce bir karakter seçmelisin.</p>');return}
 panel('Çevrim içi kasaba','<p>Sunucuya bağlanılıyor...</p>');
 try{
  onlineName=onlineName==='Oyuncu'?(prompt('Oyuncu adın ne olsun?','Oyuncu')||'Oyuncu').slice(0,20):onlineName;
  await ensurePlayer(onlineName);
  const rooms=await getRooms();
  const rows=rooms.map(r=>{const taken=r.taken.includes(characterId(selected!));return '<div class="panel-row"><div><b>🏘 '+escapeHtml(r.name)+'</b><small>'+r.player_count+'/'+r.max_players+' oyuncu • '+(taken?'Seçtiğin karakter dolu':'Karakterin müsait')+'</small></div><button class="room-join" data-room="'+r.id+'" '+(taken?'disabled':'')+'>'+(taken?'DOLU':'KATIL')+'</button></div>'}).join('');
  el('panel-content').innerHTML='<div class="modal-eyebrow">SUPABASE REALTIME</div><h2>Çevrim içi kasaba</h2><p>Oyuncular aynı haritada buluşur. Oda kapasitesi 10 kişidir; her karakter yalnızca bir kez seçilebilir.</p><div class="panel-list">'+(rows||'<div class="panel-row"><b>Şu an açık oda yok.</b><small>İlk odayı sen kurabilirsin.</small></div>')+'</div><button class="primary-btn" id="create-online-room" style="margin-top:18px;width:100%">YENİ ODA OLUŞTUR →</button><p id="online-status" aria-live="polite"></p>';
  el('create-online-room').onclick=async()=>{try{const name=prompt('Oda adı','Yozgat Kasabası')||'Yozgat Kasabası';const id=await createRoom(name,characterId(selected!));await enterOnlineRoom(id)}catch(e){onlineError(e)}};
  document.querySelectorAll<HTMLButtonElement>('.room-join').forEach(b=>b.onclick=async()=>{try{await joinRoom(b.dataset.room!,characterId(selected!));await enterOnlineRoom(b.dataset.room!)}catch(e){onlineError(e)}});
 }catch(e){onlineError(e)}
}
function onlineError(e:unknown){const msg=e instanceof Error?e.message:String(e);const target=document.getElementById('online-status');if(target)target.textContent='Bağlantı hatası: '+msg;else panel('Bağlantı hatası','<p>'+escapeHtml(msg)+'</p>')}
async function enterOnlineRoom(id:string){
 activeRoomId=id;
 await connectRoom(id,characterId(selected!),onlineName,(m)=>updateRemote(m),(players)=>{players.forEach(updateRemote)});
 el('panel-content').innerHTML='<div class="modal-eyebrow">BAĞLANTI KURULDU</div><h2>Kasabaya girdin!</h2><p>Oda kodu: <b>'+id.slice(0,8)+'</b></p><p>Diğer oyuncuların karakterleri ve hareketleri haritada görünür.</p><div class="panel-row"><b>🟢 Çevrim içi</b><small>Supabase Realtime</small></div><button class="primary-btn" id="leave-online-room" style="margin-top:18px;width:100%">ODADAN AYRIL</button>';
 el('leave-online-room').onclick=async()=>{await leaveRoom();activeRoomId=null;Object.values(remoteAvatars).forEach(a=>scene.remove(a));Object.keys(remoteAvatars).forEach(k=>delete remoteAvatars[k]);openOnlineRooms()};
 toast('Çevrim içi odaya bağlandın!');
}
el('room-btn').onclick=openOnlineRooms;
el('menu-btn').onclick=()=>panel('Oyun menüsü','<div class="panel-list"><div class="panel-row"><b>Kontroller</b><small>WASD / sanal joystick</small></div><div class="panel-row"><b>Oyun sürümü</b><small>Alfa 0.1 • Tek oyunculu prototip</small></div></div>');
el('interact-btn').onclick=()=>toast('Yakındaki görev noktalarını keşfet!');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9ab7c0);scene.fog=new THREE.Fog(0x9ab7c0,35,115);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,300);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;el('game-root').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xddeeff,0x59614c,2));const sun=new THREE.DirectionalLight(0xffe0b2,2.6);sun.position.set(-25,40,20);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const material=(c:number)=>new THREE.MeshStandardMaterial({color:c,roughness:1});
const remoteAvatars:Record<string,THREE.Group>={};
function updateRemote(m:PlayerMove){if(!m?.user_id)return;let a=remoteAvatars[m.user_id];if(!a){a=new THREE.Group();const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.75,4,8),material(0x8c7653));torso.position.y=1.02;a.add(torso);const h=new THREE.Mesh(new THREE.SphereGeometry(.28,10,8),material(0xd4a77d));h.position.y=1.8;a.add(h);scene.add(a);remoteAvatars[m.user_id]=a}a.position.set(m.x||0,m.y||0,m.z||0);a.rotation.y=m.rotation||0}
function cube(x:number,y:number,z:number,w:number,h:number,d:number,c:number){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m}
function building(x:number,z:number,w:number,d:number,h:number,c:number,r:number){cube(x,h/2,z,w,h,d,c);cube(x,h+.12,z,w+.3,.3,d+.3,r);cube(x,h*.42,z-d/2-.04,w*.17,h*.3,.07,0x5c4434);[-1,1].forEach(v=>cube(x+v*w*.28,h*.64,z-d/2-.05,.65,.7,.08,0x8cb3b9))}
function tree(x:number,z:number){const t=new THREE.Mesh(new THREE.CylinderGeometry(.16,.22,1.3,5),material(0x76543b));t.position.set(x,.65,z);scene.add(t);const a=new THREE.Mesh(new THREE.ConeGeometry(.95,2.4,6),material(0x466d4d));a.position.set(x,2.25,z);a.castShadow=true;scene.add(a)}
const ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180),material(0x7c916d));ground.rotation.x=-Math.PI/2;ground.position.y=-.08;ground.receiveShadow=true;scene.add(ground);
building(0,-16,13,9,5.5,0xd2c2a0,0x8a6046);building(-17,-4,9,8,5,0xc7b18d,0x8a6046);building(18,-7,10,9,6,0xb9c4b2,0x5c6f66);building(-20,18,12,9,5,0xcbb38e,0x8c664b);building(19,19,12,10,5.5,0xc9c1aa,0x79594b);building(0,21,10,8,4.5,0xb5c4b8,0x6a776a);
cube(0,.02,0,8,.08,100,0x555a58);cube(0,.03,0,100,.08,8,0x555a58);for(let i=-45;i<48;i+=6){cube(i,.08,0,.18,.02,1.8,0xe6d6a3);cube(0,.08,i,1.8,.02,.18,0xe6d6a3)}
for(let i=0;i<18;i++){tree(-30+(i%6)*11,-28+Math.floor(i/6)*12);tree(31-(i%6)*10,-24+Math.floor(i/6)*13)}
[[-12,-17,0xb18a5e],[-26,-3,0x8caa78],[27,-8,0x9b8767],[-28,22,0x8a9a9c],[27,24,0xb18a5e],[0,32,0x9c815d]].forEach(p=>{cube(p[0],.45,p[1],3,.9,2,p[2]);cube(p[0],1.1,p[1],2.6,.15,1.6,0xe4d0a6)});
const avatar=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(.42,.8,4,8),material(0x354f60));body.position.y=1.05;body.castShadow=true;avatar.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.3,10,8),material(0xd4a77d));head.position.y=1.83;avatar.add(head);const cap=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.13,10),material(0x27363b));cap.position.y=2.08;avatar.add(cap);scene.add(avatar);
const velocity=new THREE.Vector3(0,0,0);avatar.position.set(0,0,4);camera.position.set(0,6,11);
const keys=new Set<string>();addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase()))e.preventDefault()});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
let joyX=0,joyY=0,joyActive=false;const joy=el('joystick'),stick=el('stick');
function moveJoy(e:PointerEvent){const r=joy.getBoundingClientRect();let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),max=36;if(len>max){dx=dx/len*max;dy=dy/len*max}joyX=dx/max;joyY=dy/max;stick.style.transform='translate('+dx+'px,'+dy+'px)'}
joy.addEventListener('pointerdown',e=>{joyActive=true;joy.setPointerCapture(e.pointerId);moveJoy(e)});joy.addEventListener('pointermove',e=>{if(joyActive)moveJoy(e)});function stopJoy(){joyActive=false;joyX=0;joyY=0;stick.style.transform='translate(0,0)'}joy.addEventListener('pointerup',stopJoy);joy.addEventListener('pointercancel',stopJoy);
el('jump-btn').addEventListener('pointerdown',()=>{velocity.y=5.5});
let last=performance.now(),lastNet=0;function animate(now:number){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.04);last=now;const f=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0)-joyY;const s=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+joyX;const dir=new THREE.Vector3(s,0,f);if(dir.length()>1)dir.normalize();const speed=keys.has('shift')?7.4:4.5;avatar.position.x=THREE.MathUtils.clamp(avatar.position.x+dir.x*speed*dt,-43,43);avatar.position.z=THREE.MathUtils.clamp(avatar.position.z-dir.z*speed*dt,-43,43);if(dir.lengthSq()>.01){avatar.rotation.y=Math.atan2(dir.x,dir.z);body.position.y=1.05+Math.sin(now*.012)*.035}velocity.y-=14*dt;avatar.position.y+=velocity.y*dt;if(avatar.position.y<0){avatar.position.y=0;velocity.y=0}const target=new THREE.Vector3(avatar.position.x,avatar.position.y+2.5,avatar.position.z+7.2);camera.position.lerp(target,.09);camera.lookAt(avatar.position.x,1.2,avatar.position.z);if(activeRoomId&&now-lastNet>120){lastNet=now;sendPosition({user_id:'',display_name:onlineName,character_id:selected?characterId(selected):'',x:avatar.position.x,y:avatar.position.y,z:avatar.position.z,rotation:avatar.rotation.y}).catch(()=>{})}renderer.render(scene,camera)}
requestAnimationFrame(animate);
setInterval(()=>{minute+=2;if(minute>=60){minute=0;hour=(hour+1)%24}el('clock').textContent=String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0');const night=hour>=19||hour<6;scene.background.set(night?0x293b53:0x9ab7c0);scene.fog.color.set(night?0x293b53:0x9ab7c0);sun.intensity=night?.65:2.6},18000);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});