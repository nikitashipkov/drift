import {launch,advance} from './physics.mjs'
import {levels} from './levels.mjs'
import {circle,glow} from './art.mjs'

const tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(1,x))
function smooth(x){
  const u=clamp(x)
  return u*u*(3-2*u)
}

// Rebuild only verified personal flights. Older saves contain scores alone.
export function memory(level,record,count){
  if(!Array.isArray(record))return null
  const [angle,power,offset=0]=record
  if(!Number.isInteger(offset)||offset<0||offset>480)return null
  if(!Number.isFinite(angle)||!Number.isFinite(power)||power<4||power>100)return null
  const s=launch(angle,power*5,offset),points=[[s.x,s.y]]
  let result
  do{
    const before=s.jumps
    result=advance(s,level)
    points.push([s.x,s.y,s.jumps!==before])
  }while(result==='flight')
  if(result!=='win'||s.mask.toString(2).split('1').length-1!==count)return null
  return {points,mask:s.mask}
}

function flare(c,x,y,r,color){
  glow(c,x,y,r*3,color+'52')
  glow(c,x,y,r,color)
  c.fillStyle='#fffef5'
  c.beginPath()
  c.moveTo(x,y-r*.88)
  c.quadraticCurveTo(x,y,x+r*1.3,y)
  c.quadraticCurveTo(x,y,x,y+r*.88)
  c.quadraticCurveTo(x,y,x-r*1.3,y)
  c.quadraticCurveTo(x,y,x,y-r*.88)
  c.fill()
  circle(c,x,y,r*.16,'white')
}

function galaxy(gold){
  const disk=document.createElement('canvas')
  disk.width=disk.height=1500
  const g=disk.getContext('2d')
  let seed=381
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  g.translate(750,750)
  g.globalCompositeOperation='lighter'
  for(let i=0;i<(gold?35000:9000);i++){
    const r=740*rand()**1.25
    const a=4.8*Math.sqrt(r/740)+i%3*tau/3+(rand()+rand()-1)*1.25
    const x=r*Math.cos(a),y=r*Math.sin(a)
    const color=gold?(i%4?'#ffac50':'#fff4c2'):'#64cfff'
    g.globalAlpha=(1-r/750)*(.1+rand()*.78)
    if(i%23===0)glow(g,x,y,10+rand()*65,color+'20')
    else{
      g.fillStyle=color
      const size=.6+rand()**6*3
      g.fillRect(x,y,size,size)
    }
  }
  return disk
}

export function createFinale(canvas,best,records,origin,first=0){
  const c=canvas.getContext('2d')
  const gold=best.every(n=>n===3)
  const color=gold?'#ffbc53':'#63dfff'
  const memories=levels.slice(first,first+10).map((l,i)=>memory(l,records[i],best[i]))
  const disk=galaxy(gold)
  const nodes=best.flatMap((count,i)=>{
    const mask=memories[i]?.mask??((1<<count)-1)
    return [0,1,2].map(j=>{
      const a=tau*(3*i+j)/30-.85
      const r=265+55*Math.cos(5*a)+32*Math.sin(9*a)
      return [1.32*r*Math.cos(a),r*Math.sin(a),mask&(1<<j)]
    })
  })
  return function draw(t){
    const w=canvas.clientWidth,h=canvas.clientHeight
    const dpr=Math.min(devicePixelRatio,2)
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr)
      canvas.height=Math.round(h*dpr)
    }
    const scale=Math.min(w/1040,h/830)
    c.setTransform(dpr,0,0,dpr,0,0)
    c.clearRect(0,0,w,h)
    c.globalAlpha=smooth(t/1.45)
    c.fillStyle='#020510'
    c.fillRect(0,0,w,h)
    c.fillStyle='#c2ddff'
    for(let i=1;i<820;i++){
      c.globalAlpha=smooth(t/1.6)*(.32+.26*Math.sin(i*12.7+t*.7))
      const size=i%12===0?1.5:.75
      c.fillRect(w*((i*.618034)%1),h*((i*i*.414214)%1),size,size)
    }
    c.globalAlpha=1
    const pull=smooth((t-6.55)/1.7)
    const burst=Math.max(0,t-8.2)
    const drift=smooth((t-9)/1.7)
    const cx=w/2,cy=h*(.5-.21*drift)
    c.translate(cx,cy)
    c.scale(scale,scale)
    c.globalCompositeOperation='lighter'
    if(t<2.8){
      const u=1-smooth(t/2.5)
      const x=(origin[0]-.5)*w*u/scale,y=(origin[1]-.5)*h*u/scale
      flare(c,x,y,34+70*Math.sin(u*Math.PI),'#ffb138')
      circle(c,x,y,28*u,'#ffb138',2)
    }
    if(t>1.3&&t<8.25){
      c.save()
      const k=(1-pull)*Math.min(.78,w/(1350*scale))
      c.rotate(pull*1.25)
      c.scale(k,k)
      c.translate(-800,-450)
      memories.forEach((m,i)=>{
        if(!m)return
        const progress=clamp((t-1.3-i*.29)/1.65)
        if(!progress)return
        const end=Math.floor(progress*(m.points.length-1))
        c.beginPath()
        c.moveTo(...m.points[0])
        for(let j=1;j<=end;j++){
          const [x,y,jump]=m.points[j]
          if(jump)c.moveTo(x,y)
          else c.lineTo(x,y)
        }
        c.globalAlpha=(1-.7*smooth((t-4.9)/1.5))*(1-pull)
        c.strokeStyle='#57caff26'
        c.lineWidth=9
        c.stroke()
        c.lineWidth=1.65
        c.strokeStyle=i%2?'#ffcf88':'#8deaff'
        c.stroke()
        flare(c,m.points[end][0],m.points[end][1],17,color)
      })
      c.restore()
    }
    if(t>2&&t<8.25){
      c.save()
      c.rotate((t-6)*.038+pull*1.7)
      c.scale(1-pull,1-pull)
      nodes.forEach(([x,y,lit],i)=>{
        const reveal=smooth((t-2.1-i*.116)/.8)
        if(!reveal)return
        const [px,py]=nodes[(i+29)%30]
        c.globalAlpha=reveal*(1-pull)
        if(i||t>6.2){
          c.beginPath()
          c.moveTo(px,py)
          c.lineTo(px+(x-px)*reveal,py+(y-py)*reveal)
          c.lineWidth=1
          c.strokeStyle=color+'72'
          c.stroke()
        }
        if(lit)flare(c,x,y,17+4*Math.sin(t*3+i),color)
        else circle(c,x,y,4,'#586880',1.5)
      })
      c.restore()
    }
    if(burst>0){
      c.save()
      c.globalAlpha=smooth(burst/.65)
      c.rotate(-.27)
      c.scale(1.48,.48)
      c.rotate(burst*.065)
      const r=80+680*(1-Math.exp(-burst*1.9))
      c.drawImage(disk,-r,-r,r*2,r*2)
      c.restore()
      for(let j=0;j<(gold?3:1);j++){
        const u=clamp((burst-.25*j)/2.6)
        c.globalAlpha=(1-u)**2
        circle(c,0,0,730*Math.sqrt(u),color,2)
      }
      c.globalAlpha=1
      glow(c,0,0,1100,color+Math.round(155*Math.exp(-burst*4)).toString(16).padStart(2,'0'))
    }
    if(t>1.5){
      const r=25+38*pull+20*drift+220*Math.exp(-Math.abs(t-8.25)*4)
      flare(c,0,0,r*(1+.04*Math.sin(t*4)),t<8?'#96edff':color)
    }
    c.globalCompositeOperation='source-over'
    c.globalAlpha=1
  }
}
