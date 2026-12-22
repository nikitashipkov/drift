import {memory} from './finale.mjs'
import {levels} from './levels.mjs'
import {circle,glow} from './art.mjs'
import {feedback} from './feedback.mjs'

const tau=Math.PI*2
const hues=['#57dbff','#ae82ff','#61ffda','#ffae62','#ff79b5']
const clamp=x=>Math.max(0,Math.min(1,x))

export function genesis({best,records}){
  const paths=levels.map((level,i)=>memory(level,records[i],best[i])?.points)
  let seed=365
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const count=matchMedia('(pointer:coarse)').matches?8200:16000
  const dust=Array.from({length:count},(_,i)=>{
    const r=28+520*random()**1.45
    const spread=random()+random()+random()-1.5
    return {r,a:(i%5)*tau/5+spread*(i%4?.38:2.6),
      h:(random()+random()-1)*(17+35*r/550),size:.6+random()**5*2.7}
  })
  let yaw=0,pitch=.63,spin=0,born=-10,selected=-1,until=0
  const stars=paths.map(()=>[0,0])
  const extra=best.length===50&&best.every(n=>n===3)?encore(random,count):null
  let epoch=2.8
  function tap(t,x,y,scale){
    if(extra&&t>=epoch&&t<epoch+15){
      extra.guide(x,y)
      return
    }
    if(extra&&t>=epoch+15&&Math.hypot(x,y)<62)epoch=t+.45
    selected=-1
    let nearest=21/scale
    if(Math.hypot(x,y)>62)stars.forEach(([u,v],i)=>{
      const d=Math.hypot(x-u,y-v)
      if(d<nearest){selected=i;nearest=d}
    })
    if(selected<0)pulse(t)
    else{
      until=t+4
      feedback('pull')
    }
  }
  function rotate(dx,dy,tall){
    yaw+=(tall?dy:dx)*.006
    pitch=Math.max(-1.54,Math.min(1.54,pitch+(tall?-dx:dy)*.005))
  }
  function pulse(t){
    if(t-born<1)return
    born=t
    feedback('genesis')
  }
  function draw(c,t,dt,gravity,theme){
    const time=t-epoch
    const fade=extra?clamp(Math.min(time/2,(15-time)/2)):0
    if(t>=until)selected=-1
    if(fade>0)born=t-10
    else if(t-born>14)pulse(t)
    if(fade===1){
      c.save()
      c.fillStyle='#020414'
      c.fillRect(-2400,-2400,4800,4800)
      selected=-1
      extra.render(c,time,dt,epoch)
      c.restore()
      return
    }
    const age=t-born,front=age*245
    spin+=dt*.15*Math.sqrt(gravity)
    const turn=yaw+spin,tilt=pitch+.095*Math.sin(t*.38)
    const sin=Math.sin(tilt),cos=Math.cos(tilt)
    const flash=Math.exp(-age*2.1)
    const colors=hues.map((_,i)=>hues[(i+theme+1)%5])
    // Project cylindrical coordinates into the inclined galactic plane.
    let x,y,z
    function project(r,a,h){
      const wave=Math.max(0,1-Math.abs(r-front)/95)
      const d=r+wave*wave*54
      const angle=a+turn-3.85*Math.log1p(r/122)*Math.sqrt(gravity)
      const v=d*Math.sin(angle)
      z=v*cos-h*sin
      const k=1700/(1700-z)
      x=d*Math.cos(angle)*k
      y=(v*sin+h*cos)*k
    }
    c.save()
    c.globalCompositeOperation='lighter'
    c.save()
    c.scale(1,.32+Math.abs(sin)*.72)
    glow(c,0,0,650,'#5632a454')
    glow(c,0,0,360,'#396be560')
    c.restore()
    // Diffuse light and resolved stars share the same spiral coordinates.
    for(let arm=0;arm<5;arm++){
      const color=colors[arm]
      for(let j=0;j<20;j++){
        project(40+j*23,arm*tau/5,0)
        glow(c,x,y,76+j*3,color+'12')
      }
      c.fillStyle=color
      for(let j=arm;j<count;j+=5){
        const p=dust[j]
        project(p.r,p.a+.09*Math.sin(spin*5+p.r*.019),p.h)
        const light=clamp(1-Math.abs(front-p.r)/62)
        const s=p.size*(1+.55*light)
        c.globalAlpha=clamp((.14+p.size*.16+light)*clamp((548-p.r)/115))
        c.fillRect(x,y,s,s)
      }
      c.globalAlpha=1
    }
    // Radial distance follows the original x coordinate. The vertical
    // deflection of each recorded shot bends its own filament in depth.
    paths.forEach((points,i)=>{
      const arm=Math.floor(i/10),color=colors[arm]
      const a=arm*tau/5+(i%10-4.5)*.032
      if(!points){
        // Scores without a valid flight get a star, never a fabricated path.
        project(125+39*(i%10),a,0)
        stars[i][0]=x;stars[i][1]=y
        return
      }
      const head=Math.floor((t*.16+i*.383)%1*points.length)
      let hx,hy,move=true
      c.beginPath()
      for(let j=0;j<points.length;j++){
        const [u,v,jump]=points[j]
        if(jump)move=true
        if(j%5&&j!==head&&j!==points.length-1)continue
        const r=27+(u-200)*.355
        const bend=(640-v)/640
        project(r,a+bend*.32,(bend-.4)*105+(i%10-5)*4)
        if(move)c.moveTo(x,y)
        else c.lineTo(x,y)
        move=false
        if(j===head){hx=x;hy=y}
      }
      c.globalAlpha=selected<0||selected===i?1:.24
      c.strokeStyle=color+'18';c.lineWidth=5;c.stroke()
      c.strokeStyle=selected===i?'#fffbd5':color+'72';c.lineWidth=selected===i?3:1.1;c.stroke()
      c.globalAlpha=1
      stars[i][0]=hx;stars[i][1]=hy
    })
    stars.forEach(([u,v],i)=>{
      const color=colors[Math.floor(i/10)]
      glow(c,u,v,17,color+'d0')
      circle(c,u,v,1.8+best[i]*.42,'#fff9e6')
      if(i===selected){
        circle(c,u,v,18+3*Math.sin(t*7),'#fffbd5',2)
        glow(c,u,v,42,color)
      }
    })
    if(age<3){
      c.save()
      c.scale(1,Math.max(.035,Math.abs(sin)))
      c.globalAlpha=(1-age/3)**2
      circle(c,0,0,front,'#b4dfff33',16)
      circle(c,0,0,front,'#fff8dfba',2)
      c.restore()
    }
    // Two opposed jets perpendicular to the disc.
    for(const side of [-1,1]){
      for(let j=0;j<360;j++){
        const h=(j*31.73+t*133)%320
        project((4+h*.053)*(1+.45*Math.sin(j)),j*13+t*3,h*side)
        c.globalAlpha=.74*(1-h/320)**2
        c.fillStyle='#b6eeff'
        c.fillRect(x,y,1.7,side*(3+flash*18))
      }
    }
    c.globalAlpha=1
    glow(c,0,0,185+320*flash,'#6398ffba')
    glow(c,0,0,85+155*flash,'#fff2cb')
    c.scale(1,.035)
    glow(c,0,0,285+280*flash,'#fff1c8')
    c.restore()
    if(fade>0){
      selected=-1
      c.save()
      c.fillStyle='#020414'
      c.globalAlpha=fade
      c.fillRect(-2400,-2400,4800,4800)
      c.globalAlpha=fade
      extra.render(c,time,dt,epoch)
      c.restore()
    }
  }
  return {count,draw,rotate,tap,get label(){
    return selected<0?'':String(selected+1).padStart(2,'0')+' / '+levels[selected].name+' · '+best[selected]+' / 3 ★'
  }}
}

function encore(random,count){
  const points=[]
  const groups=[[],[],[],[]]
  for(let i=0;i<count;i++){
    const u=random(),v=i<75?1:random()**.59
    const band=u*.99+.005
    const a=band*2.59-1.42
    const lobe=band<.56?band/.56:(band-.56)/.44
    const length=(band<.56?406:256)*(.49+.51*Math.sin(Math.PI*lobe)**.48)
    const edge=length*(1+.024*Math.cos(band*93))
    const vein=Math.abs(Math.sin(band*37+v*v*1.6))
    const r=edge*(i%9===0?1:v)
    const p={x:r*Math.cos(a),y:r*Math.sin(a)*.86,phase:random()*tau,
      d:random()*720+140,size:i<75?2.9:.7+random()**3*1.65}
    points.push(p)
    groups[i<75?3:i%9===0||vein<.11?2:v>.78?1:0].push(p)
  }
  const colors=['#418aff','#ac67ff','#7cfaff','#ffdf91']
  let targetX=0,targetY=0,x=0,y=0,last=-1
  function guide(u,v){
    targetX=Math.max(-260,Math.min(260,u))
    targetY=Math.max(-140,Math.min(140,v))
    feedback('star',1+Math.floor(random()*3))
  }
  function render(c,t,dt,epoch){
    if(last!==epoch){
      feedback('encore')
      last=epoch
      targetX=targetY=x=y=0
    }
    const f=1-Math.exp(-dt*3)
    x+=(targetX-x)*f;y+=(targetY-y)*f
    const spread=1-clamp(Math.min(t/3,(15-t)/3))
    const phase=t*3.35+.55*Math.sin(t*1.7)
    const fold=.61+.58*Math.sin(phase)
    const drift=.27*Math.sin(t*.86)
    c.globalCompositeOperation='lighter'
    for(let i=0;i<150;i++){
      const p=points[i],angle=p.phase+t*.08
      const r=60+(p.d+t*34)%810
      c.globalAlpha=.48+.34*Math.cos(phase+i)
      c.fillStyle=colors[i%4]
      c.fillRect(r*Math.cos(angle),r*Math.sin(angle),2,2)
    }
    c.globalAlpha=1
    c.translate(x+54*Math.sin(t*.73),y+32*Math.cos(t*1.44))
    c.rotate(drift*.47)
    const zoom=.86+.08*Math.sin(t*1.14)
    c.scale(zoom,zoom)
    glow(c,0,0,460,'#4e38ce55')
    for(const side of [-1,1]){
      glow(c,side*190*Math.cos(fold),-60,205,'#408fff45')
      for(let k=0;k<4;k++){
        c.fillStyle=colors[k]
        c.globalAlpha=[.48,.68,.89,1][k]
        for(const p of groups[k]){
          const angle=fold+drift*side+.00075*p.y
          const z=p.x*Math.sin(angle)
          const depth=1000/(1000-z)
          const a=p.phase+spread*3
          const sx=side*(p.x*Math.cos(angle)*depth+spread*p.d*Math.cos(a))
          const sy=(p.y+z*.16)*depth+spread*p.d*Math.sin(a)
          const s=p.size*depth
          c.fillRect(sx,sy,s,s)
          if(k===3){
            c.fillRect(sx-s,sy+s*.4,s*3,.85)
            c.fillRect(sx+s*.4,sy-s,.85,s*3)
          }
        }
      }
      c.globalAlpha=1-spread
      c.beginPath()
      c.moveTo(0,-62)
      c.quadraticCurveTo(side*42,-162,side*91,-176+8*Math.sin(phase))
      c.strokeStyle='#ffdf98';c.lineWidth=1.6;c.stroke()
      glow(c,side*91,-176+8*Math.sin(phase),13,'#ffeeb9')
    }
    for(let j=0;j<24;j++){
      const r=9-5*j/24
      glow(c,0,j*7-67,r*3,'#ffb04ea8')
      circle(c,0,j*7-67,r,'#fff8cd')
    }
  }
  return {render,guide}
}
