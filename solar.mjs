import {step} from './physics.mjs'
import {circle,glow} from './art.mjs'

// Compressed distances and enlarged discs for a single-screen orrery.
const planets=[
  ['Меркурий',100,7,2.1,'#afa099'],
  ['Венера',155,12,4.4,'#ffb25d'],
  ['Земля',214,14,.2,'#439dff'],
  ['Марс',275,10,2.65,'#ef643e'],
  ['Юпитер',386,36,3.8,'#dca478'],
  ['Сатурн',480,29,.9,'#ecc582'],
  ['Уран',562,20,2.88,'#75e4ef'],
  ['Нептун',644,19,5.75,'#4166fa']
]
function texture(i){
  const disc=document.createElement('canvas')
  disc.width=disc.height=160
  const c=disc.getContext('2d')
  c.translate(80,80)
  circle(c,0,0,80,planets[i][4])
  c.clip()
  for(let j=0;j<800;j++){
    const x=Math.random()*160-80,y=Math.random()*160-80
    if(i===2){
      const land=Math.sin(x*.1+y*.025)+Math.cos(y*.14)+Math.sin((x+y)*.12)
      if(land>.3)circle(c,x,y,6,land>1?'#73b285':'#449f88')
      if(j%7===0){c.fillStyle='#ffffff88';c.fillRect(x,y,20,2)}
    }else if(i>=4||i===1){
      c.fillStyle=j%3?'#522b290f':'#ffffff1c'
      c.fillRect(-80,y,160,1.3)
    }else circle(c,x,y,Math.random()*7,j%2?'#ffffff24':'#380e2033')
  }
  if(i===4){
    for(const y of [-42,-18,21,48]){
      c.fillStyle='#8c402680';c.fillRect(-80,y,160,9)
      c.fillStyle='#ffefc699';c.fillRect(-80,y+9,160,5)
    }
    c.beginPath();c.ellipse(32,26,17,9,0,0,Math.PI*2);c.fillStyle='#a64120';c.fill()
  }
  return disc
}
const textures=[]
export function solarSystem(world,orbit){
  const sun=world[0]
  const bodies=planets.map(([,r,,a],i)=>{
    textures[i]??=texture(i)
    const s={}
    orbit(s,sun,r,a,1)
    return s
  })
  let held=-1,paths=[]
  function predict(){
    const sources=[sun]
    paths=bodies.map(body=>{
      const s={...body},line=new Path2D()
      line.moveTo(s.x,s.y)
      const start=Math.atan2(s.y-sun[1],s.x-sun[0])
      let last=start,swept=0
      for(let j=0;j<20000;j++){
        step(s,sources)
        if(j%12!==0)continue
        line.lineTo(s.x,s.y)
        const a=Math.atan2(s.y-sun[1],s.x-sun[0])
        swept+=Math.atan2(Math.sin(a-last),Math.cos(a-last))
        last=a
        if(swept>=Math.PI*2||Math.hypot(s.x-sun[0],s.y-sun[1])<sun[2]||Math.hypot(s.x,s.y)>1550)break
      }
      return line
    })
  }
  predict()
  function grab(x,y,projection,scale){
    let best=Infinity
    bodies.forEach((s,i)=>{
      const d=Math.hypot(s.x-x,(s.y-y)*projection)
      if(d<best&&d<Math.max(planets[i][2],19/scale)){best=d;held=i}
    })
    return held>=0
  }
  function move(x,y){
    if(held<0)return
    const radius=Math.max(84,Math.min(680,Math.hypot(x-sun[0],y-sun[1])))
    orbit(bodies[held],sun,radius,Math.atan2(y-sun[1],x-sun[0]),1)
  }
  function advance(ticks){
    let restored=false
    bodies.forEach((s,i)=>{
      if(i===held)return
      for(let j=0;j<ticks;j++)step(s,world)
      if(Math.hypot(s.x-sun[0],s.y-sun[1])<sun[2]||Math.hypot(s.x,s.y)>1250){
        orbit(s,sun,planets[i][1],planets[i][3],1)
        restored=true
      }
    })
    if(restored)predict()
  }
  function draw(c,q,angle,scale,color,time,labels){
    c.save()
    c.scale(1,q)
    c.lineWidth=1.2/scale
    c.strokeStyle=color+'38'
    if(world.length===1)paths.forEach((path,i)=>{if(path&&held!==i)c.stroke(path)})
    c.restore()
    const [x,y,r]=sun
    glow(c,x,y*q,206,'#ff791849')
    glow(c,x,y*q,104+6*Math.cos(time*2),'#ff9105ef')
    const fire=c.createRadialGradient(x-9,y*q-9,3,x,y*q,r)
    fire.addColorStop(0,'#ffffe4')
    fire.addColorStop(.8,'#ffdf67')
    fire.addColorStop(1,'#ff910d')
    circle(c,x,y*q,r,fire)
    circle(c,x,y*q,r,'#fff6bb',1.8)
    const tags=[]
    bodies.forEach((s,i)=>{
      const [name,,size,,tint]=planets[i]
      const u=s.x,v=s.y*q
      c.save()
      c.translate(u,v)
      c.rotate(-.16)
      const ring=a=>{
        for(let j=0;j<10;j++){
          c.beginPath()
          c.ellipse(0,0,43+j*2.15,10+j*.55,0,a,a+Math.PI)
          c.lineWidth=1.8;c.strokeStyle=j===6?'#99704766':'#ffe6b5ba';c.stroke()
        }
      }
      if(i===5)ring(Math.PI)
      glow(c,0,0,size*2,tint+'48')
      c.drawImage(textures[i],-size,-size,size*2,size*2)
      c.rotate(Math.atan2(v-y*q,u-x)+.16)
      const shade=c.createLinearGradient(-size,0,size,0)
      shade.addColorStop(0,'#fff9d69f');shade.addColorStop(.32,'#00000000')
      shade.addColorStop(.75,'#01051abf');shade.addColorStop(1,'#020416f8')
      circle(c,0,0,size,shade)
      circle(c,0,0,size,tint+'a0',1)
      c.rotate(-Math.atan2(v-y*q,u-x)-.16)
      if(i===5)ring(0)
      c.restore()
      tags.push([name,u,v,size])
    })
    if(!labels)return
    c.save()
    c.font=Math.max(14,11/scale)+'px "Segoe UI",sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.lineWidth=3/scale;c.strokeStyle='#030611eb';c.fillStyle='#d5e6ff'
    const occupied=[]
    const sunX=x*Math.cos(angle)-y*q*Math.sin(angle)
    const sunY=x*Math.sin(angle)+y*q*Math.cos(angle)
    for(const [name,u,v,size] of tags){
      c.save();c.translate(u,v);c.rotate(-angle)
      const half=c.measureText(name).width/2
      for(const sign of [1,-1]){
        const dy=sign*(size+13/scale)
        const tx=u*Math.cos(angle)-v*Math.sin(angle),ty=u*Math.sin(angle)+v*Math.cos(angle)+dy
        if(Math.hypot(Math.max(0,Math.abs(tx-sunX)-half),ty-sunY)<r+7/scale)continue
        if(occupied.some(([a,b,w])=>Math.abs(tx-a)<w+half&&Math.abs(ty-b)<16/scale))continue
        if(tags.some(([,a,b,r])=>Math.abs(tx-a*Math.cos(angle)+b*Math.sin(angle))<half+r&&Math.abs(ty-a*Math.sin(angle)-b*Math.cos(angle))<r+6/scale))continue
        c.strokeText(name,0,dy);c.fillText(name,0,dy)
        occupied.push([tx,ty,half]);break
      }
      c.restore()
    }
    c.restore()
  }
  return {advance,draw,grab,move,predict,release(){held=-1;predict()}}
}
