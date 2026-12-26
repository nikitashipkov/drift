import {observatory} from './observatory.mjs'
import {feedback,soundtrack,silence,scoreFlight} from './feedback.mjs'
import {createFinale} from './finale.mjs'
import {launch,advance,dt,bodies} from './physics.mjs'
import {chapters,drawMap,drawField,burst,belt,drawImpact} from './campaign.mjs'
import {levels} from './levels.mjs'
import {sky,objects,threadLayer,circle,glow} from './art.mjs'

const $=s=>document.querySelector(s)
const c=$('#game').getContext('2d'), threads=$('#fan').getContext('2d')
const degree=Math.PI/180, debug=new URLSearchParams(location.search).get('debug')==='1'
const dialog=$('dialog'), hint=$('#hint')
const worker=new Worker('./fan.mjs',{type:'module'})
let index=0,level,phase,angle,power,drag,shot,forecast,trail,acc=0,last=0
let activeIndex,version=0,busy=false,pending,refine,slow=false,frames=0,total=0
let intro=true,started=performance.now(),missTime
let rings,ghosts=[],skyTime=0,winTime,willWin,impact
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const best=levels.map(()=>null)
try{
  const saved=JSON.parse(localStorage.drift)
  best.forEach((_,i)=>{
    if([0,1,2,3].includes(saved?.[i]))best[i]=saved[i]
  })
}catch{}
// Snapshot the old entitlement once, before this version records any wins.
let legacyScenes=best.slice(0,10).every(n=>n!==null)
try{
  const saved=localStorage.getItem('driftLegacyScenes')
  if(saved===null)localStorage.setItem('driftLegacyScenes',String(legacyScenes))
  else legacyScenes=saved==='true'
}catch{}
let records=levels.map(()=>null)
try{
  const saved=JSON.parse(localStorage.driftFlights)
  if(Array.isArray(saved))records=records.map((_,i)=>saved[i]??null)
}catch{}
let first=0,offset=0,page=0,effects=[]
const delay=$('#delay')
let timingId=null
const chapterBest=()=>best.slice(first,first+10)
const complete=()=>chapterBest().every(n=>n!==null)
const score=()=>chapterBest().reduce((a,b)=>a+b,0)
const maximum=30
const number=i=>String(i+1).padStart(2,'0')
const format=n=>n.toFixed(1).replace(/\.0$/,'').replace('.',',').replace('-','−')
const aiming=()=>phase==='aim'
const visible=()=>aiming()&&power>0
function request(n){
  pending={id:version,index,a:angle,v:power*5,n,offset}
  if(!busy)send()
}
function send(){
  activeIndex=pending.index
  busy=true
  worker.postMessage(pending)
  pending=null
}
worker.onmessage=({data})=>{
  busy=false
  if(visible()&&(data.id===version||(data.n<=64&&activeIndex===index&&pending))){
    threadLayer(threads,data)
    $('#fan').hidden=false
  }
  if(pending)send()
}
function setAim(a,p){
  angle=a
  power=Math.max(0,Math.min(100,p))
  $('#angle').textContent=format(angle/degree)+'°'
  $('#power').textContent=format(power)+'%'
  $('#bar').style.setProperty('--p',Math.round(power*.24)*100/24+'%')
  version++
  clearTimeout(refine)
  pending=null
  impact=null
  if(!visible()){$('#fan').hidden=true;return}
  const s=launch(angle,power*5,offset)
  forecast=[[s.x,s.y]]
  let result
  do{
    result=advance(s,level)
    forecast.push([s.x,s.y])
  }while(result==='flight')
  willWin=result==='win'
  if(result==='collision'&&level.planets[s.hitIndex][7]){
    const [x,y,r]=bodies(level,offset+s.ticks)[s.hitIndex]
    impact={x,y,r,index:s.hitIndex,ticks:s.ticks,contact:[s.x,s.y]}
  }
  request(slow?32:64)
  refine=setTimeout(()=>request((matchMedia('(pointer:coarse)').matches||innerWidth<960?256:1024)/(slow?2:1)),120)
}
function stars(mask){
  $('#score').innerHTML=[1,2,4].map(bit=>`<svg viewBox="0 0 24 24"><path stroke="currentColor" stroke-width="1.4" fill="${mask&bit?'currentColor':'none'}" d="M12 2 15 9 22 9.5 16.7 14.5 18.3 22 12 18 5.7 22 7.3 14.5 2 9.5 9 9Z"/></svg>`).join('')
}
let handleRoom
function resize(){
  const {left,width}=$('section').getBoundingClientRect()
  handleRoom=188+left*1600/width
  const scale=width/1600*Math.min(2,devicePixelRatio)
  for(const canvas of document.querySelectorAll('section canvas')){
    const pad=canvas===c.canvas?120:0
    canvas.style.left=-pad/16+'%'
    canvas.style.width=100+pad/16+'%'
    canvas.width=Math.round((1600+pad)*scale)
    canvas.height=Math.round(900*scale)
    canvas.getContext('2d').setTransform(scale,0,0,scale,pad*scale,0)
  }
  sky($('#sky').getContext('2d'),level,index)
  if(aiming())setAim(angle,power)
}
function stopIntro(){
  if(intro){intro=false;hint.textContent=''}
}
function reset(){
  $('#retry').hidden=true
  timingId=null
  dialog.close()
  drag=null
  phase='aim'
  shot=null
  effects=[]
  $('#timing').hidden=!level.timed
  stars(0)
  if(!intro)hint.textContent=''
  setAim(angle,power)
}
function openLevel(i){
  index=i
  first=Math.floor(i/10)*10
  level=levels[i]
  rings=belt(level)
  ghosts=[]
  offset=0
  $('#delay').value=0
  $('#seconds').textContent='0 с'
  $('main').style.setProperty('--accent',chapters[first/10][1])
  const tips=[]
  if(level.gate)tips.push('Вход → выход без потери скорости')
  if(level.planets.some(p=>p[3]<0))tips.push('Розовый мир отталкивает')
  if(level.pulse)tips.push('Волна толкает частицу')
  if(level.timed)tips.push(matchMedia('(pointer:coarse)').matches?'Старт — вторым пальцем':'Старт — колёсиком при натяжении')
  if(!tips.length&&first===30)tips.push('Обогни горизонт чёрной дыры')
  $('#lesson').textContent=tips.join(' · ')
  $('#level').textContent=number(i)+'   /   '+level.name
  angle=-23*degree
  power=58
  phase='loading'
  resize()
  reset()
}
function setDelay(value){
  if(!aiming()||!level.timed)return
  stopIntro()
  delay.value=value
  if(offset===delay.valueAsNumber)return
  offset=delay.valueAsNumber
  $('#seconds').textContent=String(offset/120).replace('.',',')+' с'
  setAim(angle,power)
}
delay.oninput=()=>setDelay(delay.valueAsNumber)
// Native range controls can ignore a non-primary touch. Capture it independently.
function slide(e){
  if(e.pointerId!==timingId)return
  const {left,width}=delay.getBoundingClientRect()
  const thumb=16
  setDelay((e.clientX-left-thumb/2)/(width-thumb)*Number(delay.max))
}
delay.onpointerdown=e=>{
  if(e.pointerType!=='touch')return
  e.preventDefault()
  if(timingId!==null||!aiming())return
  timingId=e.pointerId
  delay.setPointerCapture(timingId)
  slide(e)
}
delay.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
delay.onpointermove=slide
delay.onpointerup=delay.onpointercancel=delay.onlostpointercapture=e=>{
  if(e.pointerId===timingId)timingId=null
}
function fire(){
  stopIntro()
  if(!aiming()||drag||power<4)return
  feedback('launch',power)
  timingId=null
  phase='flight'
  $('#retry').hidden=false
  $('#watch').hidden=true
  clearTimeout(refine)
  $('#fan').hidden=true
  $('#timing').hidden=true
  shot=launch(angle,power*5,offset)
  trail=[[shot.x,shot.y]]
  last=performance.now()
  acc=0
}
function panel(title,subtitle,buttons){
  $('#reward').hidden=phase!=='end'
  $('#replay').hidden=phase!=='end'
  dialog.classList.toggle('summary',phase==='end')
  dialog.classList.toggle('victory',phase==='win')
  $('h2').textContent=title
  $('p').textContent=subtitle
  $('#actions').replaceChildren()
  for(const [label,action] of buttons){
    const btn=document.createElement('button')
    btn.textContent=label
    btn.onclick=action
    $('#actions').append(btn)
  }
  if(phase!=='end'||buttons.length>10){
    $('#actions').lastChild.className='primary'
    $('#actions').lastChild.autofocus=true
  }
  dialog.showModal()
}
const cinema=$('#cinema')
let drawFinale,filmTime
function playFinale(){
  if(!complete()||drag)return
  stopIntro()
  dialog.close()
  const box=$('section').getBoundingClientRect()
  const [x,y]=level.goal
  const origin=phase==='win'?[(box.x+x*box.width/1600)/innerWidth,(box.y+y*box.height/900)/innerHeight]:[.5,.5]
  phase='finale'
  clearTimeout(refine)
  $('#fan').hidden=true
  cinema.hidden=false
  $('main').inert=true
  $('#credits').style.opacity=0
  cinema.classList.toggle('gold',score()===maximum)
  $('#credits strong').textContent=score()+' / '+maximum+' ★'
  drawFinale=createFinale($('#cinema canvas'),chapterBest(),records.slice(first,first+10),origin,first)
  filmTime=0
  last=0
  drawFinale(0)
}
$('#replay').onclick=playFinale
$('#watch').onclick=playFinale
$('#watch').hidden=!complete()
function finish(){
  if(phase==='finale')silence()
  $('main').inert=false
  $('main').style.opacity=''
  cinema.hidden=true
  drawFinale=null
  phase='end'
  const buttons=levels.slice(first,first+10).map((l,i)=>[number(first+i)+'  '+l.name+' · '+best[first+i]+' ★',()=>openLevel(first+i)])
  if(first+10<levels.length)buttons.push(['Следующая глава',()=>openLevel(first+10)])
  const campaignScore=best.reduce((sum,n)=>sum+(n??0),0)
  $('#reward').textContent=best.every(n=>n!==null)?'Обсерватория · Genesis ✦':'Обсерватория'
  panel(score()===maximum?'Сверхновая':'Первый свет',chapters[first/10][0]+' · '+score()+' / '+maximum+' ★\nВсего '+campaignScore+' / '+levels.length*3+' ★',buttons)
}
function flash([x,y],color,t,radius=80,duration=540){
  effects.push({x,y,color,start:t,radius,duration})
}
function tick(t){
  const before=shot.mask,jumps=shot.jumps,waves=shot.waves,result=advance(shot,level)
  trail.push([shot.x,shot.y])
  if(shot.jumps!==jumps){
    flash(level.gate,'#c798ff',t)
    flash(level.gate.slice(2),'#66edff',t)
    feedback('warp')
  }
  if(waves!==shot.waves)flash([shot.x,shot.y],'#ff9755',t)
  if(before!==shot.mask){
    level.stars.forEach((star,i)=>{if((before^shot.mask)&(1<<i))flash(star,'#ffe97b',t)})
    stars(shot.mask)
    feedback('star',shot.mask.toString(2).split('1').length-1)
  }
  if(result==='flight')return
  $('#retry').hidden=true
  feedback(result)
  phase=result
  if(result==='win'){
    winTime=t
    ghosts=[]
    flash(level.goal,'#ffb54d',t,295,1150)
    const count=shot.mask.toString(2).split('1').length-1
    const wasComplete=complete(),wasPerfect=score()===maximum
    if(count>=(best[index]??0)){
      best[index]=count
      records[index]=[angle,power,offset]
      try{
        localStorage.drift=JSON.stringify(best)
        localStorage.driftFlights=JSON.stringify(records)
      }catch{}
    }
    $('#watch').hidden=!complete()
    if(complete()&&(!wasComplete||index===first+9||(!wasPerfect&&score()===maximum))){
      playFinale()
      return
    }
    const buttons=[['Повтор',reset]]
    if(complete())buttons.push(['Итог',finish])
    if(index<first+9)buttons.push(['Дальше',()=>openLevel(index+1)])
    else if(!complete())buttons.push(['Продолжить',()=>openLevel(first+chapterBest().indexOf(null))])
    panel(level.name+' пройден',count+' / 3 ★   ·   Рекорд '+best[index],buttons)
  }else{
    ghosts.unshift(trail)
    ghosts.length=Math.min(ghosts.length,2)
    missTime=t
    hint.textContent={out:'За пределами поля',collision:'Столкновение',timeout:'Время вышло'}[result]
  }
}
$('#retry').onclick=retry
$('#dismiss').onclick=reset
function retry(){
  stopIntro()
  if(phase==='flight')silence()
  if(phase!=='end'&&!['out','timeout','collision'].includes(phase))reset()
}
function key(k){
  stopIntro()
  if(k==='KeyR')return retry()
  if(!aiming()||drag)return
  if(k==='Space')return fire()
  const da=(k==='ArrowRight')-(k==='ArrowLeft'),dp=(k==='ArrowUp')-(k==='ArrowDown')
  setAim(angle+da*degree*.1,power+dp*.5)
}
const settings=$('#settings')
function mapPage(i){
  page=(i+chapters.length)%chapters.length
  drawMap(page,index,best,levels,n=>{closeMenu();openLevel(n)})
}
$('#previousChapter').onclick=()=>mapPage(page-1)
$('#nextChapter').onclick=()=>mapPage(page+1)
function showMenu(){
  if(drag||timingId!==null||dialog.open||settings.open||phase==='finale')return
  stopIntro()
  silence()
  mapPage(first/10)
  settings.showModal()
}
function explore(){
  const source=dialog.open?dialog:settings
  source.close()
  $('main').inert=true
  const origins=best.slice(0,10)
  observatory({wins:best.filter(n=>n!==null).length,legacyScenes,perfect:origins.every(n=>n===3),
    campaign:best.every(n=>n!==null)?{best,records}:null},()=>{
    $('main').inert=false
    last=0
    source.showModal()
  })
}
$('#reward').onclick=$('#explore').onclick=explore
$('#menu').onclick=showMenu
function closeMenu(){
  settings.close()
  $('#menu').blur()
  last=0
}
$('#close').onclick=closeMenu
settings.oncancel=e=>{e.preventDefault();closeMenu()}
const full=$('#fullscreen')
function syncScreen(){
  const active=!!(document.fullscreenElement||document.webkitFullscreenElement)
  full.title=active?'Выйти из полноэкранного режима':'На весь экран'
  full.setAttribute('aria-label',full.title)
  full.querySelector('path').setAttribute('d',active
    ? 'M9 3V9H3 M21 9H15V3 M15 21V15H21 M3 15H9V21'
    : 'M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15')
}
full.hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled)
full.onclick=async()=>{
  const root=document.documentElement
  try{
    if(document.fullscreenElement||document.webkitFullscreenElement){
      await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
    }else{
      await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)
    }
  }catch{
    if(aiming()){
      hint.textContent='Полноэкранный режим недоступен'
      setTimeout(()=>{if(aiming())hint.textContent=''},2400)
    }
  }
}
document.addEventListener('fullscreenchange',syncScreen)
document.addEventListener('webkitfullscreenchange',syncScreen)
syncScreen()
dialog.oncancel=e=>{e.preventDefault();reset()}
onkeydown=e=>{
  if(settings.open||!$('#observatory').hidden)return
  if(e.code==='Escape'&&!dialog.open&&phase!=='finale'&&!document.fullscreenElement){
    if(drag)cancel()
    else showMenu()
    e.preventDefault()
    return
  }
  if(phase==='finale'){
    if(['Escape','Space'].includes(e.code)){
      e.preventDefault()
      if(!e.repeat)finish()
    }
    return
  }
  if(e.target.closest?.('input')&&e.code!=='Space'&&e.code!=='KeyR')return
  if(e.target.closest?.('button')&&e.code==='Space')return
  if(e.ctrlKey||e.altKey||e.metaKey||!['Space','KeyR','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return

  if(dialog.open&&e.code!=='KeyR')return
  e.preventDefault()
  key(e.code)
}
const main=$('main')
main.addEventListener('wheel',e=>{
  if(!drag||!level.timed||!e.deltaY||e.ctrlKey||e.metaKey)return
  e.preventDefault()
  setDelay(offset-Math.sign(e.deltaY)*Number(delay.step))
},{passive:false})
main.onpointerdown=e=>{
  if((!e.isPrimary&&timingId===null)||e.button!==0||drag)return
  stopIntro()
  if(!aiming()||e.target.closest('button,label'))return
  feedback('pull')
  main.setPointerCapture(e.pointerId)
  drag={step:0,id:e.pointerId,x:e.clientX,y:e.clientY,a:angle,p:power}
}
function move(e){
  if(e.pointerId!==drag?.id)return
  const scale=1600/$('section').getBoundingClientRect().width
  const dx=(drag.x-e.clientX)*scale,dy=(drag.y-e.clientY)*scale
  const len=Math.hypot(dx,dy)
  const step=Math.min(4,Math.floor(len/75))
  if(step>drag.step)feedback('tension',step)
  drag.step=step
  setAim(Math.atan2(dy,dx),len/3)
  return len
}
main.onpointermove=move
main.onpointerup=e=>{
  if(e.pointerId!==drag?.id)return
  if(move(e)<12)return cancel()
  drag=null
  fire()
}
function cancel(){
  if(!drag)return
  const {a,p}=drag
  drag=null
  setAim(a,p)
}
main.onpointercancel=main.onlostpointercapture=e=>{if(e.pointerId===drag?.id)cancel()}
function cancelInputs(){timingId=null;cancel()}
onblur=cancelInputs
onresize=()=>{cancelInputs();resize()}
document.onvisibilitychange=()=>{cancelInputs();last=0;acc=0}

function line(points,start,end,width,color){
  c.beginPath()
  c.moveTo(...points[start])
  for(let i=start+1;i<=end;i++){
    if(level.gate&&Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])>120)c.moveTo(...points[i])
    else c.lineTo(...points[i])
  }
  c.lineWidth=width
  c.strokeStyle=color
  c.stroke()
}
function path(points,flight){
  const end=points.length-1,from=flight?Math.max(0,end-155):0
  const to=flight||debug?end:Math.min(end,264)
  c.lineCap='round'
  for(let i=from;i<to;i+=8){
    const j=Math.min(i+8,to)
    const alpha=flight?1-(end-j)/155:debug?1:Math.min(1,(264-i)/96)
    c.globalAlpha=alpha
    line(points,i,j,16,'#a5eaff0b')
    line(points,i,j,7,flight?chapters[first/10][1]+'85':'#c7f7ff33')
    line(points,i,j,2,'#fffdf3')
  }
  c.globalAlpha=1
}
function handle(t){
  const dx=-Math.cos(angle),dy=-Math.sin(angle)
  let length=power*3
  if(intro)length*=.8-.2*Math.cos((t-started)*.005)
  if(dx<0)length=Math.min(length,-handleRoom/dx)
  if(length<9)return
  if(dy>0)length=Math.min(length,248/dy)
  const x=200+dx*length,y=640+dy*length
  c.setLineDash([1.5,6])
  line([[200,640],[x,y]],0,1,1.5,'white')
  c.setLineDash([])
  circle(c,x,y,8,'white',1.5)
}
function frame(t){
  requestAnimationFrame(frame)
  if(document.hidden||settings.open||!$('#observatory').hidden)return
  const elapsed=last?Math.max(0,t-last):0
  last=t
  if(phase==='finale'){
    soundtrack(filmTime,filmTime+elapsed/1000,score()===maximum)
    filmTime+=elapsed/1000
    drawFinale(filmTime)
    $('main').style.opacity=Math.max(0,1-filmTime/1.5)
    $('#credits').style.opacity=Math.max(0,Math.min(1,filmTime-9.6))
    if(filmTime>=14)finish()
    return
  }
  if(intro){
    const progress=Math.min(1,(t-started)/3400)
    const a=degree*(-23+2*Math.sin(progress*Math.PI*2))
    if(Math.abs(angle-a)>.08*degree||progress===1)setAim(a,58)
    if(progress===1)stopIntro()
  }
  $('#watch').hidden=!complete()||!aiming()
  if(aiming()&&elapsed){
    total+=elapsed
    if(++frames===30){slow=total>30*(innerWidth<960?36:21);frames=total=0}
  }
  const near=phase==='flight'&&bodies(level,offset+shot.ticks).some(([x,y,r])=>Math.hypot(shot.x-x,shot.y-y)<r+35)
  if(aiming()||phase==='flight')scoreFlight(first/10,shot?.mask||0,near)
  if(phase==='flight'){
    const distance=Math.hypot(shot.x-level.goal[0],shot.y-level.goal[1])
    const arrival=!reduced.matches&&willWin&&distance<105&&shot.ticks+32>=forecast.length-1
    acc+=elapsed/1000*(arrival?.46:near?.6:1)
    while(acc>=dt&&phase==='flight'){acc-=dt;tick(t)}
  }else if(['out','collision','timeout'].includes(phase)&&t-missTime>=500)reset()
  c.clearRect(-120,0,1720,900)
  if(!reduced.matches)skyTime+=elapsed
  const tickTime=offset+(shot?.ticks||0)
  drawField(c,level,tickTime,skyTime,first/10)
  rings(c,tickTime,skyTime,reduced.matches?null:shot,elapsed)
  if(aiming()&&ghosts.length){
    c.save()
    c.setLineDash([5,9])
    ghosts.forEach((g,i)=>line(g,0,g.length-1,2,i?'#bcacff45':'#bcacff88'))
    c.restore()
  }
  if(visible()){path(forecast,false);handle(t)}
  if(visible()&&impact)drawImpact(c,level,offset,impact)
  if(shot)path(trail,true)
  objects(c,level,shot?.mask||0,t)
  effects=effects.filter(e=>burst(c,e,t))
  if(phase==='win'&&!reduced.matches){
    const [gx,gy]=level.goal
    const u=(t-winTime)/1250
    if(u<1){
      c.save()
      c.globalCompositeOperation='lighter'
      c.globalAlpha=(1-u)**2
      c.translate(gx,gy)
      for(let j=0;j<3;j++)circle(c,0,0,(1-(1-u)**3)*(240+55*j),'#ffd99388',2+j)
      c.scale(1,.08)
      const beam=c.createLinearGradient(-550,0,1600-gx,0)
      const center=550/(2150-gx)
      beam.addColorStop(0,'#ffe9a900')
      beam.addColorStop(center,'#ffe9a9')
      beam.addColorStop(1,'#ffe9a900')
      for(let j=1;j<=9;j++){
        c.globalAlpha=(1-u)**2*.36/j
        c.fillStyle=beam
        c.fillRect(-550,-42*j,2150-gx,84*j)
      }
      c.restore()
    }
  }
  const {x,y}=shot||{x:200,y:640}
  glow(c,x,y,33,'#8bdcff66')
  glow(c,x,y,14,'#dcfaffbb')
  circle(c,x,y,5,'white')
  if(phase==='collision')glow(c,x,y,60*(1-(t-missTime)/500),'#fff4ce')
}
if(debug)window.inspectDrift=()=>({phase,forecast,trail,shot,index,best,angle,power,offset,ghosts,impact:visible()?impact:null})
openLevel(Math.max(0,best.indexOf(null)))
requestAnimationFrame(frame)
