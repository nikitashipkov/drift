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
export function launch(angle,speed){
  return {x:200,y:640,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle),ticks:0,mask:0}
}
export function advance(s,level){
  step(s,level.planets)
  s.ticks++
  const hit=([x,y],r)=>(x-s.x)**2+(y-s.y)**2 <= (r+5)**2
  for(const p of level.planets) if(hit(p,p[2])) return 'collision'
  if(s.x<0||s.x>1600||s.y<0||s.y>900)return 'out'
  for(let i=0;i<level.stars.length;i++) if(hit(level.stars[i],16))s.mask|=1<<i
  if(hit(level.goal,28)) return 'win'
  return s.ticks>=1200?'timeout':'flight'
}
