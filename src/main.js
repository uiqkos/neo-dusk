import {Renderer} from './render.js';
import {Sound} from './sound.js';
import {SPEED_SCALE} from './pace.js';
import {step,reset} from './race.js';
import {center,clamp,mix,tunnel,sector,SEG,sectors} from './route.js';
import {forecasts} from './climate.js';
import {cues} from './direction.js';

const $=id=>document.getElementById(id);
const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')+'.'+String(Math.floor(100*(t%1))).padStart(2,'0');
const km=d=>(d/1000).toFixed(1).replace('.',',')+' км';
const number=n=>String(n).padStart(2,'0');
const cameraNames=['Погоня','Обзор','От первого лица','Кино','Крупный план'];
const sound=new Sound(SPEED_SCALE);
const get=key=>{try{return localStorage.getItem('neo-dusk.'+key)}catch{return null}};
const save=(key,value)=>{try{localStorage.setItem('neo-dusk.'+key,value)}catch{}};
const opt=Object.assign({mode:0,location:0,bike:1,muted:false,music:1,quality:0,camera:0,cruiseCamera:3,
 reduced:+matchMedia('(prefers-reduced-motion: reduce)').matches},readOptions());
// Preserve display/audio preferences from the 24 km edition. Its district
// numbers no longer point at the same locations on this route.
function readOptions(){
 try{
  const prefs=JSON.parse(get('options'))||{};
  if(prefs.route!==2){prefs.location=0;prefs.route=2}
  return prefs;
 }catch{return {route:2}}
}
opt.location=clamp(Math.trunc(opt.location)||0,0,sectors.length-1);
const records=p=>['v2','best',p.bike?'bike':'car',p.sprint?'sprint':'race',p.start*SEG,p.finishAt].join('-');
const distance=p=>p.finishAt-p.start*SEG;
const splitLength=p=>p.sprint?SEG/4:SEG;
const cameraPref=()=>opt.mode===1?'cruiseCamera':'camera';
const newRun=(location=opt.location,mode=opt.mode)=>{
 const p=reset(!!opt.bike,location,mode===1,mode===3);
 if(mode===2){p.solo=true;p.rivals=[]}
 return Object.assign(p,
 {cam:mode===1?opt.cruiseCamera:opt.camera,reduced:!!opt.reduced,passes:0,streak:0,streakUntil:0,splitUntil:0,splitAt:0,splits:0});
};
let renderer,worldTime=0,scene='boot',previous='drive',count=0,clock0=0,acc=0,hidden=false,race=reset(),notice=0;
let pauseFrame=false,finishAudio=0,lastThunder=-1;
const keys=new Set();
let touch=matchMedia('(pointer:coarse)').matches;
function touchMode(on){
 touch=on;document.documentElement.classList.toggle('touch',on);
 if(renderer){renderer.mobile=on;renderer.resize()}
 if(scene)show('pads',on&&(scene==='drive'||scene==='count'));
}
const diagnostic=location.search==='?test';
const show=(id,visible)=>$(id).hidden=!visible;
function text(id,str){let el=$(id);if(el.textContent!==String(str))el.textContent=str}
function enter(name){
 clearTimeout(finishAudio);
 document.body.classList.remove('inspect');
 scene=document.body.dataset.scene=name;
 show('boot',name==='boot');
 show('menu',name==='menu');show('profile',name==='menu');show('hints',name==='menu');
 show('toolbar',['menu','prefs','pause','end'].includes(name));
 show('settings',name==='menu');
 show('options',name==='prefs'||name==='pause');show('sub',name==='pause');
 show('result',name==='end');
 show('count',name==='count');
 show('hud',(name==='drive'||name==='count')&&!hidden);
 show('toast',false);
 show('pads',touch&&(name==='drive'||name==='count'));
 for(const b of $('pads').children)b.classList.remove('on');
 if(name==='prefs'||name==='pause'){
  text('heading',name==='prefs'?'Настройки':'Пауза');
  text('resumeLabel',name==='prefs'?'Назад':'Продолжить');
 }
 sound.set({paused:name==='pause'||name==='prefs'||document.hidden});
 document.activeElement?.blur();
 clock0=performance.now();acc=0;
 if(name==='drive'){remember(race,7);race.rivals.forEach(remember)}
}
function profile(p){
 // Fit the visible route to the panel, including the climb to orbit.
 const begin=p.start*SEG,len=distance(p),n=len/75;
 const heights=Array.from({length:n+1},(_,i)=>center(begin+i*75).y);
 const low=Math.min(...heights),range=Math.max(1,Math.max(...heights)-low);
 const y=i=>51-(heights[i]-low)/range*46;
 const x=i=>4.5+i/n*311;
 let d='';
 for(let i=0;i<=n;i++)d+=(i?'L':'M')+x(i).toFixed(2)+' '+y(i).toFixed(2);
 $('ridge').setAttribute('d',d);$('mount').setAttribute('d',d+'L315.5 58H4.5Z');
 let html='';
 for(let i=0;i<=n;i+=splitLength(p)/75){
  const cx=x(i),cy=y(i);
  html+='<path stroke="#fff6" stroke-dasharray="2 3" d="M'+cx+' '+cy+'V58"/><circle cx="'+cx+'" cy="'+cy+'" r="2" fill="#fafcff"/>';
 }
 html+='<circle cx="'+x(0)+'" cy="'+y(0)+'" fill="#ff492b" stroke="#fff" stroke-width="1.25" r="3.55"/>';
 $('ticks').innerHTML=html;
 text('kilometers',km(len));
 text('routeTitle',p.sprint?'Спринт':p.start===sectors.length-1?'Трасса':'Трасса  '+number(p.start+1)+' — '+number(sectors.length));
 const best=+get(records(p));
 text('record',p.solo?'Без соперников  ·  Бесконечный форсаж':p.cruise?'Автопилот   ·   '+cameraNames[opt.cruiseCamera]:best?'Рекорд  '+clock(best):'');
}
// Menu-only camera. Keep the chosen angle while the rider switches
// vehicles. The race uses a fresh pose and never inherits an orbit.
const orbit={yaw:0,lift:0,zoom:1,clean:false},canvas=$('view');
let drag=null;
function inspect(on){
 orbit.clean=on;
 document.body.classList.toggle('inspect',on);
}
canvas.onpointerdown=e=>{
 if(scene!=='menu'||picker.open||!e.isPrimary||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:orbit.yaw,lift:orbit.lift};
};
canvas.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId||scene!=='menu')return;
 orbit.yaw=drag.yaw+(drag.x-e.clientX)*7.5/innerWidth;
 orbit.lift=clamp(drag.lift+(e.clientY-drag.y)*2.46/innerHeight,-.166,.89);
};
canvas.onlostpointercapture=()=>drag=null;
canvas.addEventListener('wheel',e=>{
 if(scene!=='menu'||picker.open||e.metaKey||e.ctrlKey)return;
 e.preventDefault();
 const px=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;
 if(Math.abs(e.deltaX)>Math.abs(e.deltaY))orbit.yaw+=px*e.deltaX*.0045;
 else orbit.zoom=clamp(orbit.zoom*Math.exp(px*e.deltaY*.0012),.47,1.3);
},{passive:false});
canvas.ondblclick=()=>{
 if(scene!=='menu')return;
 orbit.yaw=Math.round(orbit.yaw/(2*Math.PI))*2*Math.PI;
 orbit.zoom=1;orbit.lift=0;
};
function preview(location){
 race=newRun(location);
 orbit.clean=document.body.classList.contains('inspect');
 race.orbit=orbit;
 profile(race);
 race.s+=([356,632,345,220,271,681,294,191,37,920,650,1600,1720,660][location]??540);
 race.rivals=[];race.menu=true;race.time=worldTime;
}
function apply(){
 save('options',JSON.stringify(opt));
 for(let id of ['car','bike']){
  let selected=id==='bike'?!!opt.bike:!opt.bike;
  $(id).classList.toggle('active',selected);$(id).setAttribute('aria-pressed',selected);
 }
 $('audio').querySelector('use').setAttribute('href',opt.muted?'#mute':'#volume');
 $('audio').title=(opt.muted?'Включить':'Выключить')+' звук (M)';
 sound.set({muted:opt.muted,music:!!opt.music,bike:!!opt.bike});
 let q=['auto','ultra','eco'][opt.quality];
 if(renderer&&renderer.quality!==q){
  renderer.quality=q;renderer.scale=1;renderer.resize();
 }
 document.querySelectorAll('.choice').forEach(e=>e.update());
 if(scene==='menu'||scene==='boot'){
  text('districtIndex',number(opt.location+1)+' / '+number(sectors.length));
  preview(opt.location);
 }
 race.cam=opt[cameraPref()];
 race.reduced=!!opt.reduced;
 if(scene==='prefs'||scene==='pause'||scene==='end')renderer.render(race,0);
}
function cycle(id,items){
 let row=$(id),label=row.querySelector('label').textContent;
 const pref=id==='camera'?cameraPref:()=>id;
 for(const [cls,delta] of [['prev',-1],['choice',1],['next',1]]){
  let b=document.createElement('button');b.className=cls;
  if(cls==='choice')b.update=()=>{b.textContent=items[opt[pref()]];b.setAttribute('aria-label',label+' — '+b.textContent)};
  else{b.innerHTML='<svg><use href="#arrow"/></svg>';b.setAttribute('aria-label',label+(delta>0?' вперёд':' назад'))}
  b.onclick=()=>{opt[pref()]=(opt[pref()]+delta+items.length)%items.length;apply()};
  if(cls==='choice'&&id==='location'){
   b.title='Выбрать район старта';
   b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls','districts');
   b.onclick=openDistricts;
  }
  row.appendChild(b);
 }
}
cycle('mode',['Гонка','Автопилот','Свободный','Спринт']);cycle('location',sectors);
cycle('quality',['Авто','Ультра','Эконом']);cycle('music',['Выкл.','Вкл.']);cycle('camera',cameraNames);
cycle('reduced',['Обычные','Слабее']);

const picker=$('districts'),list=$('stops');
const symbols=['moon','bolt','inverted','drizzle','fog','bolt','fog','dusk','drizzle','fog','wind','ice','dusk','orbit'];
let previewTimer,mouseX,mouseY;
function highlight(i){
 clearTimeout(previewTimer);
 for(const b of list.children)b.classList.toggle('selected',b===list.children[i]);
 // Ignore rows crossed in passing. A new scene can stream hundreds of buildings.
 if(i!==race.start)previewTimer=setTimeout(()=>{if(picker.open)preview(i)},110);
}
function openDistricts(event){
 mouseX=event?.clientX;mouseY=event?.clientY;
 picker.returnValue='';
 for(const [i,b] of Array.from(list.children).entries())b.setAttribute('aria-current',String(i===opt.location));
 picker.showModal();
 list.children[opt.location].focus();
}
for(const [i,area] of sectors.entries()){
 const b=document.createElement('button');
 b.innerHTML='<small>'+number(i+1)+'</small><strong>'+area+'</strong><svg aria-hidden="true"><use href="#'+symbols[i]+'"/></svg><span>'+forecasts[i]+'</span>';
 b.onfocus=()=>highlight(i);
 // Opening the list places rows under the stationary pointer. Only an
 // actual mouse move should replace a keyboard or existing selection.
 b.onmousemove=e=>{
  if(e.clientX===mouseX&&e.clientY===mouseY)return;
  mouseX=e.clientX;mouseY=e.clientY;
  if(document.activeElement!==b)b.focus({preventScroll:true});
 };
 b.onclick=()=>{
  opt.location=i;clearTimeout(previewTimer);
  picker.close('select');apply();$('start').focus({preventScroll:true});
 };
 list.appendChild(b);
}
$('closeDistricts').onclick=()=>picker.close();
picker.onclick=e=>{
 if(e.target!==picker)return;
 const r=picker.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)picker.close();
};
picker.onclose=()=>{
 clearTimeout(previewTimer);
 if(scene!=='menu'||picker.open)return;
 if(race.start!==opt.location)preview(opt.location);
 if(picker.returnValue!=='select')$('location').querySelector('.choice').focus({preventScroll:true});
};
picker.onkeydown=e=>{
 const arrows={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1};
 if(!arrows[e.code]&&!['Home','End'].includes(e.code))return;
 e.preventDefault();
 const n=sectors.length,focus=Array.from(list.children).indexOf(document.activeElement);
 const i=e.code==='Home'?0:e.code==='End'?n-1:((focus<0?opt.location:focus)+arrows[e.code]+n)%n;
 list.children[i].focus();
};
function menu(){
 keys.clear();enter('menu');apply();
}
function start(){
 keys.clear();hidden=false;notice=0;lastThunder=-1;
 race=newRun();
 configureHUD();
 count=3;enter('count');text('countValue',3);$('count').style.setProperty('--left',1);
 sound.unlock();sound.cue('tick');display();
}
function configureHUD(){
 const n=distance(race)/splitLength(race);
 $('markers').innerHTML=Array.from({length:n},(_,i)=>'<i style="left:'+((i+1)/n*100)+'%"></i>').join('');
 show('place',!race.solo);show('clock',!race.solo);
 $('rank').classList.toggle('scenic',race.cruise);show('field',!race.cruise);
 show('tank',!race.cruise&&!race.solo);show('draft',!race.cruise&&!race.solo);
 show('split',false);show('streak',false);
 $('pads').classList.toggle('cruise',race.cruise);
}
function stop(){
 if(scene==='drive'||scene==='count'){previous=scene;keys.clear();enter('pause')}
}
function resume(){
 if(scene==='prefs')menu();
 else if(scene==='pause'){enter(previous);sound.unlock()}
}
function finish(){
 const key=records(race),best=+get(key);
 let record=!race.cruise&&!race.solo&&(!best||best>race.elapsed);
 if(record)save(key,race.elapsed);
 text('position',race.cruise||race.solo?'Финиш':race.rank+'-е место');
 text('peak',Math.round(race.peak*3.6)+' км/ч');
 text('finishTime',clock(race.elapsed));text('finishKm',km(distance(race)-(race.skipped||0)));
 text('passes',race.passes);$('passes').parentElement.hidden=!!(race.cruise||race.solo);
 text('best',record?'Новый рекорд':clock(best));
 $('best').parentElement.hidden=!!(race.cruise||race.solo);enter('end');
 sound.update({time:worldTime});
 finishAudio=setTimeout(()=>sound.set({paused:true}),1450);
}
function toast(title,kicker='',caption=''){
 const card=$('toast');
 notice=caption?3:kicker?2.1:1.84;
 text('toastKicker',kicker);text('toastTitle',title);text('toastSub',caption);
 show('toastKicker',!!kicker);show('toastSub',!!caption);
 card.style.setProperty('--life',notice+'s');
 card.hidden=true;card.getBoundingClientRect();card.hidden=hidden;
}
function cue(e,strength){
 if(e==='sector')toast(sectors[race.section],number(race.section+1)+' / '+number(sectors.length),forecasts[race.section]);
 if(e==='pass'){
  race.passes++;race.streak++;race.streakUntil=race.elapsed+2.35;
  return;
 }
 if(e==='hit'){race.streak=0;race.streakUntil=0}
 sound.cue(e,strength,race.hitType,race.hitX);
}
function checkSplit(p){
 if(p.solo)return;
 const next=p.start*SEG+(p.splits+1)*splitLength(p);
 if(p.s<next||next>=p.finishAt)return;
 p.splits++;
 const label=p.sprint?'Отсечка '+p.splits+' / 4':'Сектор '+number(p.start+p.splits);
 text('split',label+'  ·  '+clock(p.elapsed-p.splitAt));
 p.splitAt=p.elapsed;p.splitUntil=p.elapsed+4.4;
}
function display(){
 let p=race;
 const left=Math.max(0,p.finishAt-p.s);
 text('rank',p.cruise?'Автопилот':p.rank);text('clock',clock(p.elapsed));
 text('area',number(p.section+1)+'  /  '+sectors[p.section]);
 text('distance',(left<1000?Math.ceil(left)+' м':km(left))+' до финиша');
 show('split',p.elapsed<p.splitUntil);
 show('streak',p.elapsed<p.streakUntil);
 if(p.streak)text('streak','Обгон вплотную'+(p.streak>1?'   ×'+p.streak:''));
 text('speed',Math.round(p.speed*3.6));
 $('pace').style.width=clamp(1-left/distance(p))*100+'%';
 $('nitro').style.transform='scaleX('+p.charge+')';
 $('nitro').classList.toggle('burn',p.boost>.45);
 $('draft').classList.toggle('reward',p.bonus>0);
 text('draft',p.bonus>0?'Форсаж +24%':p.draft?'Слипстрим':p.spent?'Зарядка':'Форсаж');
 text('assist',p.cruise&&p.elapsed<8?'← →  Планы　 ↑ ↓  Районы　 C  Камера　 H  Интерфейс':!p.cruise&&p.speed<2?'W или ↑   ·   Газ':p.solo&&p.elapsed<6?'Shift  ·  Бесконечный форсаж':'');
}
// Optional chapter navigation only in the unranked tour. Move the entire
// formation and reset interpolation so a cut doesn't render the intervening
// scenery or count skipped kilometres as distance travelled.
function browseTour(code){
 const p=race,s=p.s,begin=p.start*SEG;
 let dest;
 if(code==='ArrowLeft')dest=cues.findLast(row=>row[0]<s-240)?.[0]??begin;
 if(code==='ArrowRight')dest=cues.find(row=>row[0]>s+35)?.[0]??s;
 if(code==='ArrowUp')dest=(p.section-1)*SEG;
 if(code==='ArrowDown')dest=(p.section+1)*SEG;
 if(dest===undefined||dest>=p.finishAt)return;
 dest=Math.max(begin,dest);
 const delta=dest-s;
 if(Math.abs(delta)<1)return;
 p.skipped=(p.skipped||0)+delta;
 p.s=dest;p.section=sector(dest);p.splitAt=p.elapsed;p.splitUntil=0;p.splits=p.section-p.start;
 for(const a of p.rivals)a.s+=delta;
 remember(p,7);p.rivals.forEach(remember);
 renderer.rig.lastS=-1e5;
 toast(sectors[p.section],number(p.section+1)+' / '+number(sectors.length),km(p.s));
}
function toggleMute(){opt.muted=!opt.muted;apply();if(!opt.muted)sound.unlock()}
async function fullscreen(){
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else{await document.documentElement.requestFullscreen();if(touch)screen.orientation?.lock?.('landscape').catch(()=>{})}
 }
 catch{toast('Недоступно','Полный экран')}
}
document.onfullscreenchange=()=>$('fullscreen').querySelector('use').setAttribute('href',document.fullscreenElement?'#collapse':'#expand');
$('fullscreen').onclick=fullscreen;$('audio').onclick=toggleMute;
$('settings').onclick=()=>enter('prefs');$('pauseGame').onclick=stop;
$('resume').onclick=resume;$('exit').onclick=$('home').onclick=menu;
$('start').onclick=$('retry').onclick=$('restart').onclick=start;
$('car').onclick=()=>{opt.bike=0;apply()};$('bike').onclick=()=>{opt.bike=1;apply()};
document.addEventListener('pointerup',e=>e.target.closest('button')?.blur());
window.addEventListener('keydown',e=>{
 const code=e.code;
 if(e.metaKey||e.altKey||e.ctrlKey||scene==='boot'||picker.open)return;
 if((code==='Space'||code==='Enter')&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
 if(['Space','Enter','ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(code))e.preventDefault();
 if(e.repeat)return;
 keys.add(code);
 if(scene==='menu'&&(code==='KeyH'||code==='Escape'&&orbit.clean)){
  inspect(!orbit.clean);return;
 }
 if(scene==='drive'&&race.cruise&&code.startsWith('Arrow'))browseTour(code);
 if(code==='KeyF')fullscreen();
 if(code==='KeyM')toggleMute();
 if(code==='Escape'||code==='KeyP'){if(['drive','count'].includes(scene))stop();else if(scene==='end')menu();else resume()}
 if(code==='Enter'){
  if(scene==='menu'||scene==='end')start();
  else if(scene==='pause'||scene==='prefs')resume();
 }
 if(code==='KeyC')nextCamera();
 if(code==='KeyH'&&(scene==='drive'||scene==='count')){
  hidden=!hidden;show('hud',!hidden);show('toast',false);
 }
 if(scene==='menu'){
  if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(code)){opt.bike=1-opt.bike;apply()}
  if(['ArrowUp','ArrowDown'].includes(code)){opt.location=(opt.location+sectors.length+(code==='ArrowDown'?1:-1))%sectors.length;apply()}
 }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function nextCamera(){
 const pref=cameraPref();
 opt[pref]=(opt[pref]+1)%cameraNames.length;apply();
 if(scene==='drive')toast(cameraNames[opt[pref]],'Камера');
}
for(const [id,code] of [['padLeft','PadLeft'],['padRight','PadRight'],['padBrake','PadBrake'],['padBoost','PadBoost']]){
 const b=$(id),release=()=>{keys.delete(code);b.classList.remove('on')};
 b.onpointerdown=e=>{
  e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}
  if(race.cruise&&scene==='drive'&&id!=='padBrake'&&id!=='padBoost'){browseTour(code==='PadLeft'?'ArrowLeft':'ArrowRight');return}
  keys.add(code);b.classList.add('on');
 };
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=release;
 b.oncontextmenu=e=>e.preventDefault();
}
$('padCam').onclick=nextCamera;
window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!touch)touchMode(true)},true);
if(!document.fullscreenEnabled&&!document.webkitFullscreenEnabled)$('fullscreen').hidden=true;
touchMode(touch);
window.addEventListener('blur',stop);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)stop();
 sound.set({paused:document.hidden||scene==='pause'||scene==='prefs'||scene==='end'});
 clock0=performance.now();
});
window.addEventListener('resize',()=>{renderer?.resize();if(renderer&&scene!=='boot')renderer.render(race,0)});
const held=(...codes)=>codes.some(code=>keys.has(code));
function control(){
 return {
  gas:held('KeyW','ArrowUp')||touch,brake:held('KeyS','ArrowDown','Space','PadBrake'),boost:held('ShiftLeft','ShiftRight','PadBoost'),
  turn:+held('KeyD','ArrowRight','PadRight')-held('KeyA','ArrowLeft','PadLeft')
 };
}
const sample=[];let lastAdjust=0;
function adapt(now,frame){
 if(renderer.quality!=='auto'||now-lastAdjust<1600||frame>110||scene!=='drive')return;
 sample.push(frame);
 if(sample.length<95)return;
 sample.sort((a,b)=>a-b);
 let typical=sample[47],slow=sample[84];sample.length=0;
 let scale=renderer.scale;
 if(typical>18.8||slow>25)scale=Math.max(.56,scale-.115);
 else if(slow<17.45&&typical<16.95)scale=Math.min(1,scale+.046);
 if(scale!==renderer.scale){lastAdjust=now;renderer.scale=scale;renderer.resize()}
}
// Render between physics samples to keep motion smooth at variable refresh rates.
const lastPose=Array.from({length:8},()=>({}));
function remember(a,i){
 const prev=lastPose[i];
 prev.s=a.s;prev.x=a.x;prev.steer=a.steer;
}
function interpolated(a,i){
 const prev=lastPose[i],t=clamp(120*acc);
 return {...a,s:mix(prev.s,a.s,t),x:mix(prev.x,a.x,t),steer:mix(prev.steer,a.steer,t)};
}
function update(now){
 if(document.hidden||pauseFrame)return;
 const ms=now-clock0;
 if(ms<1||scene==='menu'&&!drag&&!race.orbit.clean&&ms<30)return;
 let dt=Math.min(.09,ms*.001);clock0=now;
 if(scene==='pause'||scene==='prefs'||scene==='end')return;
 adapt(now,ms);worldTime+=dt;race.time=worldTime;
 if(scene==='count'){
  let old=Math.ceil(count);count-=dt;
  if(count<=0){enter('drive');sound.cue('go')}
  else if(old!==Math.ceil(count)){sound.cue('tick');text('countValue',Math.ceil(count))}
  $('count').style.setProperty('--left',count>0?count-Math.floor(count)||1:0);
 }else if(scene==='drive'){
  acc+=dt;
  let input=control();
  while(acc>=1/120){
   remember(race,7);race.rivals.forEach(remember);
   step(race,input,1/120,cue);
   if(race.solo)race.charge=1;
   checkSplit(race);acc-=1/120;
  }
  race.peak=Math.max(race.speed,race.peak);
  if(!hidden)display();
  if(race.finished)finish();
 }
 if(notice>0){notice-=dt;if(notice<=0)show('toast',false)}
 if(scene==='drive'){
  const pose=interpolated(race,7);
  pose.rivals=race.rivals.map(interpolated);
  renderer.render(pose,dt);
 }else renderer.render(race,dt);
 if(scene!=='end'&&sound.ctx){
  const u=renderer.mat.u;
  if(scene!=='menu'&&u.flash.value>.13&&u.strike.value!==lastThunder){
   lastThunder=u.strike.value;sound.cue('thunder');
  }
  const district=[4,2,0][race.section]??race.section-3;
  sound.update({...race,tunnel:tunnel(race.s),district,rain:clamp(u.rain.value),space:u.space.value,
   rivals:race.rivals.map(a=>({x:a.x-race.x,z:a.s-race.s,speed:a.speed}))});
 }
}
function tick(now){update(now);requestAnimationFrame(tick)}
async function initialize(){
 try{
  renderer=new Renderer($('view'));
  renderer.mobile=touch;renderer.resize();
  await renderer.mat.ready;
  menu();
  renderer.render(race,0);
  clock0=performance.now();requestAnimationFrame(tick);
  if(diagnostic)window.demo=diagnostics();
 }catch(e){console.error(e);show('boot',true);text('status','Не удалось запустить 3D. Откройте файл в Chrome или Safari с поддержкой WebGL 2.')}
}
function diagnostics(){
 return {
  shot(arg){
   if(arg.includes('live')){pauseFrame=false;return scene}
   pauseFrame=true;hidden=arg.includes('clean');opt.bike=+arg.includes('bike');
   if(picker.open)picker.close();
   if(arg.includes('menu')){
    opt.location=clamp(parseInt(arg)||0,0,sectors.length-1);menu();
    if(arg.includes('list'))openDistricts();
   }
   else{
    const s=parseInt(arg)||0,boost=+arg.includes('boost'),speed=(boost?132:100)*SPEED_SCALE;
    race=newRun(0,arg.includes('auto')?1:0);
    Object.assign(race,{s,section:sector(s),
     speed,elapsed:s/speed,cam:arg.includes('high')?1:arg.includes('front')?2:arg.includes('cinema')?3:arg.includes('detail')?4:0,
     time:arg.includes('flash')?5.21:12,steer:arg.includes('turn')?.68:0,boost,throttle:1});
    if(arg.includes('hit'))Object.assign(race,{x:race.bike?8:7.67,hit:.93,hitX:-1,hitZ:-.55,hitType:'wall',wallTime:.59,kick:-9,slip:.81});
    race.rivals=race.rivals.slice(0,4);race.rivals.forEach((v,i)=>{v.s+=s;v.speed=96*SPEED_SCALE;v.x=[4,-3.6,1.3,6][i]});
    race.rank=5;configureHUD();enter('drive');display();
   }
   renderer.render(race,.5);
   return [renderer.r.info.render.calls,renderer.r.info.render.triangles];
  },
  state:()=>({scene,...race,ms:performance.now(),scale:renderer.scale,sound:sound.ctx?.state}),
  jump(s){for(let v of race.rivals)v.s+=s-race.s;race.s=s},
  async perf(){
   pauseFrame=true;let out=[];
   for(let s of [40,5600,7640,16000,22000,25400,30000,34350,36500,38800,39500,40160,41150,42000,48700,55200,62900,65000]){
    const bike=[7640,25400,36500,39500,41150,55200,65000].includes(s);
    let frames=[];race=reset(bike);race.s=s;race.section=sector(s);race.speed=100*SPEED_SCALE;
    race.rivals.forEach(v=>{v.s+=s;v.speed=race.speed});
    for(let i=0;i<128;i++){
     let now=performance.now();
     race.time+=1/60;race.s+=race.speed/60;race.rivals.forEach(v=>v.s+=v.speed/60);
     renderer.render(race,1/60);
     await new Promise(requestAnimationFrame);
     if(i>7)frames.push(performance.now()-now);
    }
    frames.sort((a,b)=>a-b);out.push({s,bike,width:renderer.hdr.width,fps:Math.round(120000/frames.reduce((a,b)=>a+b)),p50:frames[60],p95:frames[114],max:frames[119]});
   }
   return out;
  }
 };
}
requestAnimationFrame(initialize);
