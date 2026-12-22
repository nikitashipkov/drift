import {step,dt} from './physics.mjs'
import {planet,glow,circle} from './art.mjs'
import {ambience,silence} from './feedback.mjs'
import {solarSystem} from './solar.mjs'
import {collision} from './collision.mjs'
import {genesis} from './genesis.mjs'

const $=id=>document.getElementById(id)
const debug=new URLSearchParams(location.search).get('debug')==='1'
const root=$('observatory'),field=$('cores')
const sky=$('space').getContext('2d'),ink=$('streams').getContext('2d'),top=field.getContext('2d')
const scenes=[
  ['Orbit',[[0,0,112,49500000]],.55,0],
  ['Binary',[[-238,0,74,18500000],[238,0,74,18500000]],1,1],
  ['Black Hole',[[0,0,89,96000000]],.37,2],
  ['Chaos',[[-265,67,61,24000000],[48,-127,50,17500000],[335,116,69,25000000]],1,3],
  ['Galaxy',[[0,0,33,24100000]],.69,4],
  ['Infinity',[[-245,0,57,18500000],[245,0,57,18500000]],1,0],
  ['Supernova',[[0,0,28,1500000]],1,2],
  ['Solar System',[[0,0,48,1150000]],.52,0],
  ['Collision',[],1,1],
  ['Genesis',[],1,4]
]
let order,campaign,galaxy
let solar,position,merger
const defaultHint=$('obsHint').textContent
const genesisHint='Вращай галактику · Коснись звезды или ядра'
const colors=[
  ['#2d90eb','#51e2ff','#afffff','#898aff'],
  ['#ff7848','#ffc276','#50dfff','#5882ff'],
  ['#ff6231','#ffab36','#ffde96','#fff2dc'],
  ['#644dff','#d872ff','#ff697f','#44faff'],
  ['#426dff','#ab82ff','#68dfff','#ffce94']
]
const tau=Math.PI*2,rand=Math.random
const speeds=[1,.5,.25]
let scene,world,projection,theme,speed,auto,clock,sceneTime,beat,previous,acc
let width,height,scale,tall,tilt,drag,extra,particles,count,limit,cost,frames,exit
let immersive=false,enteredFull=false,animation
const sprites=new Map()
function sprite(radius,index){
  const key=radius+':'+index
  if(!sprites.has(key)){
    const sheet=document.createElement('canvas'),s=radius+62
    sheet.width=sheet.height=s*4
    const c=sheet.getContext('2d')
    c.scale(2,2)
    planet(c,[s,s,radius],index)
    sprites.set(key,sheet)
  }
  return sprites.get(key)
}
function resize(){
  width=innerWidth
  height=innerHeight
  tall=height>width
  scale=Math.min((tall?height:width)/1450,(tall?width:height)/900)
  const dpr=Math.min(devicePixelRatio,2,2200/Math.max(width,height))
  for(const c of [sky,ink,top]){
    c.canvas.width=Math.round(width*dpr)
    c.canvas.height=Math.round(height*dpr)
    c.setTransform(dpr,0,0,dpr,0,0)
  }
  sky.fillStyle='#020410'
  sky.fillRect(0,0,width,height)
  glow(sky,width*.45,height*.46,Math.max(width,height)*.58,'#12356a36')
  for(let i=0;i<1800;i++){
    sky.globalAlpha=rand()**3*.9
    sky.fillStyle=i%4?'#b0c6ff':'#fff'
    sky.fillRect(rand()*width,rand()*height,rand()*1.7,1)
  }
  sky.globalAlpha=1
  for(const c of [ink,top]){
    c.translate(width/2,height/2)
    c.scale(scale,scale)
    c.rotate(tilt+(tall?Math.PI/2:0))
  }
}
function point(e){
  const a=tilt+(tall?Math.PI/2:0),x=(e.clientX-width/2)/scale,y=(e.clientY-height/2)/scale
  return [x*Math.cos(a)+y*Math.sin(a),(-x*Math.sin(a)+y*Math.cos(a))/projection]
}
function clear(c){
  c.save()
  c.resetTransform()
  c.clearRect(0,0,c.canvas.width,c.canvas.height)
  c.restore()
}
function orbit(s,body,r,a,factor){
  const [x,y,,mu]=body
  const v=Math.sqrt(mu*r*r/(r*r+144)**1.5)*factor
  s.x=x+r*Math.cos(a)
  s.y=y+r*Math.sin(a)
  s.vx=-v*Math.sin(a)
  s.vy=v*Math.cos(a)
}
function spawn(s,i){
  const group=i%4,body=world[0],a=rand()*tau
  s.life=6+rand()*12
  switch(scene){
    case 7:
      orbit(s,body,321+(rand()+rand()-1)*29,a,1+(rand()-.5)*.032)
      break
    case 0:
      orbit(s,body,[254,339,415,515][group]+(rand()+rand()-1)*[38,66,21,81][group],a,1+(rand()-.5)*.045)
      break
    case 1:
      orbit(s,world[group>>1],102+rand()*139,a,(group<2?1:-1)*(.78+rand()*.32))
      s.life=3+rand()*7
      break
    case 2:
      orbit(s,body,210+rand()*467,a,.68+rand()*.31)
      s.life=2+rand()*6
      break
    case 3:
      s.x=-990;s.y=-124+(rand()-.5)*46
      s.vx=380+rand()*25;s.vy=-14+rand()*18
      s.life=5
      break
    case 4:{
      const r=57+rand()**.88*460
      orbit(s,body,r,group*tau/4-2.3*Math.log(r/225)+clock*.52+rand()*.26,1+(rand()-.5)*.09)
      // Refresh the spiral arms before differential rotation erases them.
      const angularSpeed=Math.sqrt(body[3]/(r*r+144)**1.5)
      s.life=(.42+rand()*.36)/Math.max(.4,angularSpeed-.52)
      break
    }
    case 5:
      s.x=(world[0][0]+world[1][0])/2
      s.y=(world[0][1]+world[1][1])/2
      s.vx=(group<2?1:-1)*(215+rand()*21)
      s.vy=(group<2?1:-1)*(273+rand()*80)
      s.life=3.1+rand()*2.2
      break
    case 6:{
      const v=260+group*74+rand()**3*135+35*Math.cos(a*11)
      s.x=body[0]+23*Math.cos(a);s.y=body[1]+23*Math.sin(a)
      s.vx=v*Math.cos(a);s.vy=v*Math.sin(a)
      s.life=20
      break
    }
  }
  s.px=s.x;s.py=s.y
}
function integrate(s,i){
  step(s,world)
  s.life-=dt
  if(scene===6)return
  if(scene===2){s.vx*=.999;s.vy*=.999}
  if(s.life<=0||Math.abs(s.x)>1180||Math.abs(s.y)>950){spawn(s,i);return}
  for(const [x,y,r] of world){
    if((s.x-x)**2+(s.y-y)**2<r*r){spawn(s,i);break}
  }
}
function fill(n){
  // Sample whole simulated streams instead of starting every particle at the nozzle.
  const paths=scene===3||scene===5
  const templates=[]
  // Reuse a trajectory bank only during this initialization pass.
  for(let i=particles.length;i<n;i++){
    const s={}
    spawn(s,i)
    if(paths){
      const k=i%144
      if(!templates[k]){
        const v={...s},line=[]
        for(let j=0;j<520;j++){
          integrate(v,i)
          line.push({...v})
        }
        templates[k]=line
      }
      Object.assign(s,templates[k][Math.floor(rand()*520)])
    }
    s.px=s.x;s.py=s.y
    particles.push(s)
  }
}
function paint(){
  const palette=colors[theme]
  ink.globalCompositeOperation='lighter'
  for(let k=0;k<4;k++){
    ink.strokeStyle=palette[k]
    ink.lineWidth=1.1
    const exposure=[1,1,1,.24,.68,.5,1,.53][scene]
    ink.globalAlpha=Math.min(.74,.48*Math.sqrt(8000/count))*exposure
    ink.beginPath()
    for(let i=k;i<count;i+=4){
      const s=particles[i]
      ink.moveTo(s.px,s.py*projection)
      ink.lineTo(s.x+(solar?1.1:.28),s.y*projection+.18)
      s.px=s.x;s.py=s.y
    }
    ink.stroke()
  }
  ink.globalAlpha=1
  ink.globalCompositeOperation='source-over'
}
function cores(){
  clear(top)
  const light=colors[theme][2]
  solar?.draw(top,projection,tilt+(tall?Math.PI/2:0),scale,light,clock,!immersive)
  world.forEach(([x,v,r],i)=>{
    if(solar&&i===0)return
    const y=v*projection
    if(i===extra){
      glow(top,x,y,98,light+'bb')
      circle(top,x,y,15,'#ffffff',1.8)
    }else if(scene===2){
      glow(top,x,y,245,light+'88')
      circle(top,x,y,r,'#010108')
      top.save()
      top.shadowColor=light;top.shadowBlur=15
      circle(top,x,y,r,light,5)
      circle(top,x,y,r-2,'#fff7e2',2)
      top.restore()
    }else if(scene===4||scene===6){
      const size=scene===6?80+310*Math.exp(-clock*2):146
      glow(top,x,y,size*1.7,light+'88')
      glow(top,x,y,size,light)
      glow(top,x,y,size*.56,'#ffffff')
      circle(top,x,y,r*.54,'white')
    }else{
      const d=r+62
      top.drawImage(sprite(r,(theme+i)%5),x-d,y-d,d*2,d*2)
    }
  })
}
function release(){
  if(drag&&solar)solar.release()
  if(extra>=0)world.splice(extra,1)
  extra=-1
  drag=null
}
function switchScene(i){
  release()
  merger?.dispose()
  merger=null
  position=(i+limit)%limit
  scene=order[position]
  const [,bodies,ratio,palette]=scenes[scene]
  world=bodies.map(b=>b.slice())
  projection=ratio
  tilt=[-.26,-.32,-.17,0,-.32,-.22,0,-.12,0,0][scene]
  galaxy=scene===9?genesis(campaign):null
  solar=scene===7?solarSystem(world,orbit):null
  $('obsHint').textContent=solar?'Перетащи планету на новую орбиту · Масштаб условный':defaultHint
  theme=palette
  $('scene').value=position
  $('gravity').value=100
  $('force').textContent='100%'
  clock=sceneTime=acc=beat=cost=frames=0
  previous=0
  particles=[]
  $('encounter').hidden=scene!==8
  if(galaxy)$('obsHint').textContent=genesisHint
  if(scene===8){
    $('obsHint').textContent='Потяни, чтобы повернуть камеру'
    merger=collision(root,field,top)
  }
  count=matchMedia('(pointer:coarse)').matches?5000:10000
  if(scene===6)count*=2
  if(solar)count=1600
  if(galaxy)count=galaxy.count
  else if(merger)count=merger.count
  else fill(count)
  resize()
  sync()
  silence()
  ambience(scene,beat++)
}
function sync(){
  $('pace').textContent=String(speeds[speed]).replace('.',',')+'×'
  $('cycle').setAttribute('aria-pressed',String(auto))
  $('palette').style.setProperty('--swatch','linear-gradient(125deg,'+colors[theme].join(',')+')')
}
function frame(t){
  if(root.hidden)return
  animation=requestAnimationFrame(frame)
  if(document.hidden){previous=0;return}
  const elapsed=previous?Math.min(.1,(t-previous)/1000):0
  previous=t
  if(width!==innerWidth||height!==innerHeight)resize()
  sceneTime+=elapsed
  if(debug)root.dataset.particles=count
  if(auto&&sceneTime>=24&&!drag){switchScene(position+1);return}
  if(sceneTime>=beat*4.8)ambience(scene,beat++)
  $('obsHint').style.opacity=galaxy?.label||sceneTime<=5?1:0
  acc+=elapsed*speeds[speed]
  cost+=elapsed
  if(!merger&&!solar&&!galaxy&&++frames===60){
    const mobile=matchMedia('(pointer:coarse)').matches
    const max=mobile?12000:50000
    if(cost>(mobile?2.12:1.18))count=Math.max(5000,Math.floor(count*.78))
    else if(cost<(mobile?1.56:1.04)&&count<max)count=Math.min(max,count+2500)
    if(scene===6&&count>particles.length)count=particles.length
    else if(count>particles.length)fill(count)
    else particles.length=count
    frames=cost=0
  }
  if(acc<dt)return
  const ticks=Math.floor(acc/dt)
  acc-=ticks*dt
  clock+=ticks*dt
  if(galaxy){
    clear(top)
    galaxy.draw(top,clock,ticks*dt,$('gravity').value/100,theme)
    const hint=galaxy.label||genesisHint
    if($('obsHint').textContent!==hint)$('obsHint').textContent=hint
    return
  }
  if(merger){
    const palette=colors[theme]
    merger.draw(ticks,scale,tall,$('gravity').value/100,[palette[2],palette[0]])
    return
  }
  solar?.advance(ticks)
  if(scene===6&&clock>=3.65){
    clock=0
    for(let i=0;i<count;i++)spawn(particles[i],i)
    clear(ink)
  }
  for(let i=0;i<count;i++){
    const s=particles[i]
    for(let j=0;j<ticks;j++)integrate(s,i)
  }
  ink.globalCompositeOperation='destination-out'
  ink.fillStyle='rgba(0,0,0,'+(1-Math.exp(-ticks*dt*[7,7,7,4.2,22,4.2,7,34][scene]))+')'
  ink.fillRect(-2400,-2400,4800,4800)
  paint()
  cores()
}
field.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||drag)return
  field.setPointerCapture(e.pointerId)
  const [x,y]=point(e)
  const hit=world.findIndex(([u,v,r])=>Math.hypot(x-u,(y-v)*projection)<=Math.max(r,23/scale))
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,hit,t:performance.now()}
  if(galaxy)return
  if(merger)return merger.start(e)
  if(solar?.grab(x,y,projection,scale))drag.planet=true
  else if(hit<0)extra=world.push([x,y,9,(solar?180000:18000000)*$('gravity').value/100])-1
}
field.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return
  if(galaxy){
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
    galaxy.rotate((e.clientX-drag.x)/scale,(e.clientY-drag.y)/scale,tall)
    drag.x=e.clientX;drag.y=e.clientY
    drag.moved=true
    return
  }
  if(merger)return merger.move(e)
  const body=world[drag.hit<0?extra:drag.hit]
  const [x,y]=point(e)
  if(drag.planet)return solar.move(x,y)
  body[0]=x;body[1]=y
}
field.onpointerup=e=>{
  if(e.pointerId!==drag?.id)return
  if(galaxy&&!drag.moved&&!immersive)galaxy.tap(clock,...point(e),scale)
  if(immersive&&performance.now()-drag.t<400&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<10)showUI()
  release()
}
field.onpointercancel=field.onlostpointercapture=e=>{if(e.pointerId===drag?.id)release()}
addEventListener('blur',release)
document.addEventListener('visibilitychange',()=>{previous=0;release()})
$('prev').onclick=()=>switchScene(position-1)
$('next').onclick=()=>switchScene(position+1)
$('scene').onchange=e=>switchScene(Number(e.target.value))
$('gravity').oninput=e=>{
  $('force').textContent=e.target.value+'%'
  world.forEach((b,i)=>b[3]=(scenes[scene][1][i]?.[3]??(solar?180000:18000000))*e.target.value/100)
  solar?.predict()
}
$('palette').onclick=()=>{theme=(theme+1)%colors.length;sync();clear(ink)}
$('pace').onclick=()=>{speed=(speed+1)%speeds.length;sync()}
$('cycle').onclick=()=>{auto=!auto;sceneTime=0;beat=1;sync()}
$('restart').onclick=()=>{
  if(merger){merger.reset();sceneTime=0;beat=1}
  else switchScene(position)
}
for(const id of ['impact','approach']){
  const slider=$(id)
  slider.oninput=()=>slider.nextElementSibling.textContent=slider.value+(id==='impact'?'°':'')
  slider.onchange=()=>{
    if(!merger)return
    merger.reset()
    sceneTime=0
    beat=1
    previous=0
  }
}
for(const event of ['fullscreenchange','webkitfullscreenchange']){
  document.addEventListener(event,()=>{
    if(!document.fullscreenElement&&!document.webkitFullscreenElement){
      enteredFull=false
      showUI()
    }
  })
}
function showUI(){
  root.classList.remove('immersive')
  immersive=false
}
$('immerse').onclick=async()=>{
  immersive=true
  root.classList.add('immersive')
  if(!document.fullscreenElement&&!document.webkitFullscreenElement){
    const el=document.documentElement
    try{await (el.requestFullscreen||el.webkitRequestFullscreen).call(el);enteredFull=true}catch{}
  }
}
function leave(){
  release()
  merger?.dispose()
  merger=null
  cancelAnimationFrame(animation)
  root.hidden=true
  showUI()
  if(enteredFull&&(document.fullscreenElement||document.webkitFullscreenElement)){
    (document.exitFullscreen||document.webkitExitFullscreen).call(document)
  }
  enteredFull=false
  silence()
  particles=[]
  galaxy=campaign=null
  exit()
}
$('leave').onclick=leave
addEventListener('keydown',e=>{
  if(root.hidden)return
  if(e.code==='Escape'){
    e.preventDefault()
    if(immersive)showUI()
    else leave()
  }
})
export function observatory({wins,legacyScenes,perfect,campaign:archive},onExit){
  exit=onExit
  campaign=archive
  const milestones=[2,3,4,5]
  const unlocked=legacyScenes?4:Math.min(4,Math.floor(wins/10))
  order=[0,1,7,8,...milestones.slice(0,unlocked)]
  if(perfect)order.push(6)
  if(campaign)order.push(9)
  limit=order.length
  root.hidden=false
  $('scene').replaceChildren(...[...order,...milestones.slice(unlocked)].map((id,i)=>{
    const name=scenes[id][0]
    const progress=i>=limit?' · пройдено '+wins+' из '+(milestones.indexOf(id)+1)*10+' уровней':''
    const option=new Option(name+progress,i)
    option.disabled=i>=limit
    return option
  }))
  speed=0
  auto=false
  switchScene(campaign?limit-1:0)
  $('leave').focus({preventScroll:true})
  animation=requestAnimationFrame(frame)
}
