import {circle,glow,planet} from './art.mjs'
import {bodies,waveRadius} from './physics.mjs'

export const chapters=[
  ['Origins','#51e2ff','Собирай звёзды и попади в золотой портал'],
  ['Anomalies','#c799ff','Фиолетовый вход ведёт к голубому выходу · Розовые планеты отталкивают'],
  ['Motion','#65efca','Сдвинь время старта, чтобы пройти между движущимися телами'],
  ['Singularity','#ff9d55','Чёрные дыры поглощают частицу · Кольцо сверхновой даёт толчок'],
  ['Beyond','#ff89bb','Два ядра меняют траекторию · Подбери момент старта']
]
const sprites=new Map()
function sprite(kind,r,i){
  const key=[kind,r,i].join()
  if(sprites.has(key))return sprites.get(key)
  const sheet=document.createElement('canvas'),size=kind==='core'?215:r+64
  sheet.width=sheet.height=size*3
  const c=sheet.getContext('2d')
  c.scale(1.5,1.5)
  c.translate(size,size)
  const color=['#6edbff','#ff9c6a'][i%2]
  if(kind==='moon')planet(c,[0,0,r],i%5)
  if(kind==='anti'){
    planet(c,[0,0,r],4)
    for(let j=0;j<8;j++){
      c.rotate(Math.PI/4)
      c.beginPath()
      c.moveTo(r+11,-6);c.lineTo(r+17,0);c.lineTo(r+11,6)
      c.lineWidth=2;c.strokeStyle='#ff82c4';c.stroke()
    }
  }
  if(kind==='rock'){
    c.fillStyle='#748297';c.beginPath()
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,d=r*(.92+.08*Math.sin(j*31.7))
      c.lineTo(d*Math.cos(a),d*Math.sin(a))
    }
    c.closePath();c.fill();c.clip()
    const shade=c.createLinearGradient(-r,-r,r*.4,r*.3)
    shade.addColorStop(0,'#defaff');shade.addColorStop(1,'#131832')
    c.fillStyle=shade;c.fillRect(-r,-r,r*2,r*2)
    for(let j=0;j<14;j++)circle(c,18*Math.cos(23*j),17*Math.sin(7*j),2+j%5,'#03061266')
  }
  if(kind==='core'||kind==='hole'){
    const tint=kind==='hole'?'#ff8b38':color
    glow(c,0,0,size,tint+'70')
    c.save()
    c.scale(1,kind==='hole'?.28:.65)
    c.globalCompositeOperation='lighter'
    for(let j=0;j<3400;j++){
      const f=(j*.61803399)%1
      const a=f*5.8+j%2*Math.PI+Math.sin(j*32)*.37
      const d=r*.8+(size-r-4)*f
      const angle=kind==='hole'?j*17:a
      c.fillStyle=tint
      c.globalAlpha=.72*(1-f)
      c.fillRect(Math.cos(angle)*d,Math.sin(angle)*d,1.5,1.5)
    }
    c.restore()
    circle(c,0,0,r,'#02030b')
    circle(c,0,0,r,tint,3)
    circle(c,0,0,r-2,'#fff6dc',1.3)
  }
  if(kind==='nova'){
    glow(c,0,0,size,'#ff6300')
    circle(c,0,0,r,'#fc7126')
    glow(c,0,0,r,'#fff8b6')
    circle(c,0,0,r,'#ffdc9d',2)
    for(let j=0;j<200;j++){
      c.rotate(2.4)
      circle(c,r*Math.sin(j*9),0,1.8,'#fff38655')
    }
  }
  sprites.set(key,sheet)
  return sheet
}
function mouth(c,x,y,entry,time){
  const hue=entry?'#ba79ff':'#59edff'
  glow(c,x,y,94,hue+'75')
  circle(c,x,y,33,'#05031a')
  circle(c,x,y,34,hue,2)
  c.save()
  c.translate(x,y)
  c.rotate(time*.001*(entry?1:-1))
  for(let i=0;i<5;i++){
    c.rotate(Math.PI*.4)
    c.beginPath()
    const a=entry?54:15,b=entry?15:54
    c.moveTo(a,0)
    c.bezierCurveTo(a,32,0,44,-b,0)
    c.strokeStyle=hue+'aa';c.lineWidth=1.6;c.stroke()
    circle(c,a,0,2.1,'#fff')
  }
  c.restore()
  c.textAlign='center';c.font='15px Segoe UI, sans-serif'
  c.fillStyle=hue;c.fillText(entry?'ВХОД':'ВЫХОД',x,y+78)
}
// One inclined belt per system. Only the rendered dust reacts to a flyby.
export function belt(level){
  const i=level.planets.findIndex(p=>!p[4]||p[4]==='moon')
  if(i<0)return ()=>{}
  const dust=Array.from({length:640},(_,j)=>({
    a:j*2.39996,r:1.47+.16*Math.sin(j*317)+(j%5===0?.34:0),kick:0
  }))
  const tilt=level.planets[i][1]>450?-.36:.36
  const cos=Math.cos(tilt),sin=Math.sin(tilt)
  return (c,tick,t,shot,elapsed)=>{
    const [x,y,r]=bodies(level,tick)[i]
    const dx=(shot?.x||0)-x,dy=(shot?.y||0)-y
    const px=dx*cos+dy*sin,py=dy*cos-dx*sin
    const near=shot&&dx*dx+dy*dy<r*r*6
    c.save()
    c.translate(x,y);c.rotate(tilt)
    c.fillStyle='#b8e4ff'
    const decay=Math.exp(-elapsed/460)
    for(const grain of dust){
      const a=grain.a+t*.00032/grain.r
      const u=Math.cos(a)*r*grain.r,v=Math.sin(a)*r*grain.r*.31
      grain.kick*=decay
      if(near){
        const distance=(px-u)**2+(py-v)**2
        if(distance<3600)grain.kick=Math.max(grain.kick,1-distance/3600)
      }
      const X=u*(1+grain.kick*.38),Y=v+grain.kick*42*Math.sin(grain.a*7)
      if(Y<0&&X*X+Y*Y<r*r)continue
      const size=1.2+.65*Math.cos(grain.a*17)+grain.kick
      c.globalAlpha=Math.min(1,.2+size*.19+grain.kick)
      c.fillRect(X,Y,size,size)
    }
    c.restore()
  }
}
export function drawField(c,level,tick,t,chapter){
  const accent=chapters[chapter][1]
  c.save()
  c.fillStyle=accent
  for(let i=1;i<=180;i++){
    c.globalAlpha=.22+.17*Math.sin(i+t*.0015)
    const z=1+i%3
    const x=(i*457+t*.003*z)%1600,y=(i*743.3+t*.001*z)%900
    c.fillRect(x,y,z*.61,z*.61)
    if(i%17===0)glow(c,x,y,12+z,accent+'99')
  }
  c.restore()
  if(level.gate){
    const [x,y,u,v]=level.gate
    mouth(c,x,y,true,t);mouth(c,u,v,false,t)
  }
  bodies(level,tick).forEach(([x,y,r,,type],i)=>{
    if(!type)return
    const [a,b,,,,rx,ry]=level.planets[i]
    if(rx||ry){
      c.save()
      c.beginPath()
      c.ellipse(a,b,rx||1,ry||1,0,0,2*Math.PI)
      c.setLineDash([2,8]);c.lineWidth=1.7;c.strokeStyle=accent+'75';c.stroke()
      c.restore()
    }
    if(type==='nova'){
      const d=waveRadius(tick)
      c.save()
      c.globalAlpha=1-d/750
      circle(c,x,y,d,'#ff993625',14)
      circle(c,x,y,d,'#ffcd79',2)
      c.restore()
    }
    const sheet=sprite(type,r,i),size=sheet.width/3
    c.save();c.translate(x,y)
    if(type==='core')c.rotate(tick*.004*(i?1:-1))
    if(type==='hole')c.rotate(-.27)
    if(type==='rock')c.rotate(tick*.009+i)
    c.drawImage(sheet,-size,-size,size*2,size*2)
    c.restore()
  })
}
export function drawImpact(c,level,offset,{x,y,r,index,ticks,contact}){
  const [a,b]=bodies(level,offset)[index]
  const [u,v]=contact
  const size=Math.max(16,11*Math.min(2,devicePixelRatio)/c.getTransform().a)
  c.save()
  if(Math.hypot(x-a,y-b)>r*.4){
    c.beginPath()
    c.moveTo(a,b)
    for(let i=4;i<ticks;i+=4){
      const [px,py]=bodies(level,offset+i)[index]
      c.lineTo(px,py)
    }
    c.lineTo(x,y)
    c.strokeStyle='#ffab9399'
    c.lineWidth=2
    c.stroke()
  }
  circle(c,x,y,r,'#ff836328')
  c.setLineDash([6,5])
  circle(c,x,y,r,'#ffad94',2)
  c.setLineDash([])
  glow(c,u,v,26,'#ff5738')
  circle(c,u,v,7,'#210c16')
  circle(c,u,v,6,'#ffd3b9',3)
  const label='+'+(ticks/120).toFixed(2).replace('.',',')+' с'
  c.font='500 '+size+'px "Segoe UI",sans-serif'
  c.textAlign='center'
  c.textBaseline='middle'
  const half=c.measureText(label).width/2
  const inside=r>half+size*.65
  const side=x>1350||u>x?-1:1
  const tx=inside?x:x+side*(r+half+size*.55)
  c.lineWidth=5
  c.strokeStyle='#030611'
  c.strokeText(label,tx,y)
  c.fillStyle='#ffb69e'
  c.fillText(label,tx,y)
  c.restore()
}
export function burst(c,e,t){
  const u=(t-e.start)/e.duration
  if(u>=1)return false
  c.save()
  c.globalAlpha=(1-u)**2
  circle(c,e.x,e.y,e.radius*u,e.color,2.5)
  glow(c,e.x,e.y,e.radius*.63,e.color+'aa')
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8,d=e.radius*(.55+.45*Math.sin(j*75))*u
    circle(c,e.x+Math.cos(a)*d,e.y+Math.sin(a)*d,2.8,e.color)
  }
  c.restore()
  return true
}
export function drawMap(page,index,best,levels,select){
  const box=document.querySelector('#choices')
  const [name,color,description]=chapters[page]
  const points=[
    [10,33],[30,16],[50,36],[70,18],[90,30],
    [90,77],[70,64],[50,82],[30,65],[10,81]
  ]
  const start=page*10
  const sum=arr=>arr.reduce((a,b)=>a+b,0)
  const dialog=document.querySelector('#settings')
  dialog.style.setProperty('--accent',color)
  document.querySelector('#mapTitle').textContent=['I','II','III','IV','V'][page]+'  /  '+name
  document.querySelector('#mapHint').textContent=description
  document.querySelector('#progress').textContent=sum(best)+' / 150 ★'
  document.querySelector('#chapterScore').textContent=sum(best.slice(start,start+10))+' / 30 ★'
  const chart=document.createElementNS('http://www.w3.org/2000/svg','svg')
  chart.setAttribute('viewBox','0 0 100 100')
  chart.setAttribute('preserveAspectRatio','none')
  chart.setAttribute('aria-hidden','true')
  box.replaceChildren(chart)
  points.forEach(([x,y],j)=>{
    const i=start+j
    if(j){
      const edge=document.createElementNS(chart.namespaceURI,'line')
      for(const [k,v] of Object.entries({x1:points[j-1][0],y1:points[j-1][1],x2:x,y2:y}))edge.setAttribute(k,v)
      if(best[i-1]!==null&&best[i]!==null)edge.classList.add('lit')
      chart.append(edge)
    }
    const b=document.createElement('button')
    b.style.left=x+'%';b.style.top=y+'%'
    b.title=levels[i].name
    b.setAttribute('aria-label',(i+1)+' '+levels[i].name+' · '+(best[i]===null?'не пройден':best[i]+' из 3'))
    if(i===index)b.setAttribute('aria-current','true')
    if(best[i]!==null)b.classList.add('won')
    b.textContent=String(i+1).padStart(2,'0')
    const mark=document.createElement('span')
    mark.textContent=best[i]===null?levels[i].name:'★'.repeat(best[i])+'☆'.repeat(3-best[i])
    b.append(mark)
    b.onclick=()=>select(i)
    box.append(b)
  })
}
