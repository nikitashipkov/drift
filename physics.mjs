export const dt = 1/120
export function step(s, planets) {
  let ax=0, ay=0
  for(const [x,y,r,mu] of planets){
    const dx=x-s.x, dy=y-s.y, q=dx*dx+dy*dy+144
    const k=mu/(q*Math.sqrt(q))
    ax+=k*dx
    ay+=k*dy
  }
  s.vx+=ax*dt
  s.vy+=ay*dt
  s.x+=s.vx*dt
  s.y+=s.vy*dt
}
export function launch(angle,speed,offset=0){
  return {x:200,y:640,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle),ticks:0,mask:0,offset,jumps:0,waves:0}
}
// Shared by preview, worker and flight. Motion is sampled at fixed ticks.
const ephemeris=new WeakMap()
export function bodies(level,t){
  if(!level.timed)return level.planets
  let cache=ephemeris.get(level)
  if(!cache){cache=[];ephemeris.set(level,cache)}
  return cache[t]??=level.planets.map(p=>{
    if(!p[7])return p
    const [x,y,r,mu,type,rx,ry,period,phase]=p
    const a=phase+t*Math.PI*2/period
    return [x+rx*Math.cos(a),y+ry*Math.sin(a),r,mu,type]
  })
}
export const waveRadius=t=>(t%300)*2.5
export function advance(s,level){
  const t=s.ticks+s.offset
  const field=bodies(level,t)
  if(level.pulse){
    const [x,y]=field[level.pulse-1],dx=s.x-x,dy=s.y-y
    const d=Math.hypot(dx,dy),delta=d-waveRadius(t)
    if(t%300===0)s.crossed=false
    if(!s.crossed&&delta<=0&&d>0){
      s.crossed=true
      s.waves++
      s.vx+=dx*72/d
      s.vy+=dy*72/d
    }
  }
  step(s,field)
  s.ticks++
  const hit=([x,y],r)=>(x-s.x)**2+(y-s.y)**2 <= (r+5)**2
  if(level.gate&&!s.jumps&&hit(level.gate,33)){
    const [x,y,u,v]=level.gate
    s.x+=u-x;s.y+=v-y
    s.jumps++
  }
  const next=bodies(level,t+1)
  for(let i=0;i<next.length;i++){
    if(hit(next[i],next[i][2])){
      s.hitIndex=i
      return 'collision'
    }
  }
  if(s.x<0||s.x>1600||s.y<0||s.y>900)return 'out'
  for(let i=0;i<level.stars.length;i++) if(hit(level.stars[i],16))s.mask|=1<<i
  if(hit(level.goal,28)) return 'win'
  return s.ticks>=1200?'timeout':'flight'
}
