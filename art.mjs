export function circle(c,x,y,r,color,width=0){
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  else{c.fillStyle=color;c.fill()}
}
export function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(.52,color.slice(0,7)+Math.round(parseInt(color.slice(7)||'ff',16)*.22).toString(16).padStart(2,'0'))
  g.addColorStop(1,color.slice(0,7)+'00')
  circle(c,x,y,r,g)
}
let seed
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
}
const mix=(a,b,t)=>a+(b-a)*t
function noise(grid,x,y){
  const i=Math.floor(x)+512*Math.floor(y)
  return mix(mix(grid[i],grid[i+1],x%1),mix(grid[i+512],grid[i+513],x%1),y%1)
}
const palettes=[
  ['#51E2FF',40,270,305],
  ['#F07A40',320,115,45],
  ['#AB89FF',168,108,320],
  ['#55EBC0',55,297,199],
  ['#FF739B',315,80,144]
]
export function planet(c,[x,y,r],index){
  if(seed===undefined)seed=775
  const [color,red,green,blue]=palettes[index]
  const warm=index===1
  c.setLineDash([1.5,6])
  circle(c,x,y,r+(warm?56:36),'#ced9eeab',1.1)
  c.setLineDash([])
  glow(c,x-r*.6,y-r*.6,r*1.1,color+'49')
  const disk=document.createElement('canvas')
  const d=disk.width=disk.height=r*4, ctx=disk.getContext('2d')
  const pixels=ctx.createImageData(d,d), data=pixels.data
  const grid=Float32Array.from({length:512*512},random)
  for(let j=0;j<d;j++)for(let i=0;i<d;i++){
    const u=(i+.5)*2/d-1,v=(j+.5)*2/d-1,q=u*u+v*v
    if(q>1)continue
    const z=Math.sqrt(1-q),k=(j*d+i)*4
    let rock=0
    for(let f=8;f<=128;f*=2)rock+=noise(grid,(2+u+.35*z)*f,(2+v+.3*z)*f)-.5
    const sun=Math.max(0,-.66*u-.75*v-.49*z)
    const rim=Math.exp(-70*(1-q))
    const light=Math.pow(sun,2.1)*(.8+.46*rock+random()*.27)+rim*(.04+sun)
    data[k]=2+light*red+rim*sun*158
    data[k+1]=4+light*green+rim*sun*102
    data[k+2]=11+light*blue+rim*sun*95
    data[k+3]=255
  }
  ctx.putImageData(pixels,0,0)
  c.drawImage(disk,x-r,y-r,2*r,2*r)
  const edge=c.createLinearGradient(x-r*.72,y-r*.72,x+r*.6,y+r*.6)
  edge.addColorStop(0,warm?'#ffebac':index===0?'#c6ffff':'#fff4ff')
  edge.addColorStop(.22,color+'aa')
  edge.addColorStop(.55,color+'18')
  edge.addColorStop(1,color+'0b')
  c.save()
  c.shadowBlur=9
  c.shadowColor=color
  circle(c,x,y,r,edge,1.5)
  c.restore()
}
// Bake the billows at low resolution. The fine dust is drawn separately.
function nebula(c,index){
  const layer=document.createElement('canvas')
  layer.width=448
  layer.height=252
  const ctx=layer.getContext('2d'),image=ctx.createImageData(448,252)
  seed=9087+index
  const grid=Float32Array.from({length:512*512},random)
  const tint=[[48,136,208],[156,82,233],[51,178,159],[222,108,52],[222,82,168]][Math.floor(index/10)]
  for(let y=0;y<252;y++)for(let x=0;x<448;x++){
    const u=x/448,v=y/252,k=(y*448+x)*4
    let f=0
    for(let s=4;s<=256;s*=2)f+=(noise(grid,u*s,v*s*.6)-.5)/Math.sqrt(s)
    const d=v-.5-(u-.5)*(index%2?-.88:.88)-f*.8
    const band=Math.exp(-d*d*30)*(.4+Math.abs(f)*3)
    const edge=Math.min(1,u*10,(1-u)*10,v*10,(1-v)*10)
    for(let j=0;j<3;j++)image.data[k+j]=mix(tint[j],[57,82,208][j],u)
    image.data[k+3]=edge*band*(16+37*Math.exp(-Math.abs(f-.08)*30))
  }
  ctx.putImageData(image,0,0)
  c.drawImage(layer,0,0,1600,900)
}
export function sky(c,level,index){
  c.fillStyle='#030611'
  c.fillRect(0,0,1600,900)
  nebula(c,index)
  seed=775
  for(let i=0;i<31000;i++){
    const b=i%2,x=random()*970+800*b
    const y=(b?1260-x*.32:410-x*.72)+(random()+random()+random()-1.5)*110
    c.fillStyle='rgba(78,141,255,'+random()**3*.28*Math.min(1,y/80,(900-y)/80)+')'
    c.fillRect(x,y,1,1)
  }
  for(let i=0;i<1650;i++){
    const x=random()*1600,y=random()*900,r=random()**5
    if(r>.91)glow(c,x,y,4,'#598aff33')
    circle(c,x,y,.3+r*.64,'rgba(200,218,255,'+(.15+r*.75)+')')
  }
  level.planets.forEach((p,i)=>{if(!p[4])planet(c,p,i%5)})
}
export function objects(c,l,mask,t){
  const [x,y]=l.goal,pulse=Math.sin(t*.004)
  glow(c,x,y,70+6*pulse,'#ff760067')
  c.save()
  c.shadowColor='#ff8300'
  c.shadowBlur=10
  for(const r of [17+2*pulse,28]){
    circle(c,x,y,r,'#FFAB38',3.6)
    circle(c,x,y,r,'#fffacf',1.6)
  }
  c.restore()
  l.stars.forEach(([x,y],i)=>{
    if(mask&(1<<i))return
    glow(c,x,y,31,'#ffbd3166')
    glow(c,x,y,14,'#ffe773ad')
    c.save()
    c.translate(x,y)
    c.fillStyle='#fff4a8'
    c.beginPath()
    c.moveTo(0,-14)
    for(let j=0;j<4;j++){
      c.quadraticCurveTo(1,-1,14,0)
      c.rotate(Math.PI/2)
    }
    c.fill()
    c.restore()
  })
}
export function threadLayer(c,{paths,sizes,n}){
  c.clearRect(0,0,1600,900)
  let k=0
  c.lineWidth=.77
  for(let i=0;i<n;i++){
    const end=k+sizes[i]
    c.beginPath()
    c.moveTo(paths[k++],paths[k++])
    while(k<end){
      if(Number.isNaN(paths[k])){k+=2;c.moveTo(paths[k++],paths[k++])}
      else c.lineTo(paths[k++],paths[k++])
    }
    // Keep a sparse set of bright filaments even in the dense preview.
    const emphasis=Math.pow(.5+.5*Math.cos(i*2.39996),12)
    c.strokeStyle=emphasis>.72?'#8aeeff':'#219eda'
    c.globalAlpha=.06*64/n+emphasis*.24*Math.min(1,150/n)
    if(i%Math.max(3,Math.floor(n/31))===1){
      c.strokeStyle='#47d6ff'
      c.globalAlpha=.24+.17*Math.sin(i*1.7)
    }
    c.stroke()
  }
  c.globalAlpha=1
}
