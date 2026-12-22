import {dt} from './physics.mjs'
import {glow,circle} from './art.mjs'

const mass=4500000, soft=75**2, period=24
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)

// Paired particles start in two inclined stellar discs, with near-circular
// velocities in the softened potential of their own nucleus.
function seedStars(n,vx,vy){
  const data=new Float32Array(n*6)
  let seed=81283
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<n;i++){
    const side=i%2?1:-1
    const radius=7+Math.pow(rand(),1.42)*(side===1?258:290)
    const spread=rand()<.72?.55:6.28
    const a=3.14*(rand()<.5?1:0)+radius*.018+(rand()+rand()-1)*spread+side*.9
    const u=Math.cos(a),v=Math.sin(a)
    const inc=side===1?.51:-.24
    const cs=Math.cos(inc),sn=Math.sin(inc)
    const z=(rand()+rand()+rand()-1.5)*(12+radius*.046)
    const speed=radius*Math.sqrt(mass/(radius*radius+soft)**1.5)*(.96+rand()*.08)
    const k=6*i
    data[k]=325*side+radius*u
    data[k+1]=radius*v*cs-z*sn
    data[k+2]=radius*v*sn+z*cs
    data[k+3]=-vx*side+speed*v
    data[k+4]=-vy*side-speed*u*cs
    data[k+5]=-speed*u*sn+(rand()-.5)*8
  }
  return data
}

// Transform feedback writes one updated position and velocity per star.
// The same draw renders the stars with additive, soft-edged point sprites.
const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 velocity;
uniform vec2 centers[12];
uniform int ticks;
uniform float strength, size, zoom;
uniform vec3 first, second;
uniform mat3 camera;
uniform vec2 viewport;
out vec3 nextP;
out vec3 nextV;
out vec3 tint;
vec3 gravity(vec3 d){
  float k=inversesqrt(dot(d,d)+5625.);
  return d*(k*k*k);
}
void main(){
  vec3 p=position, v=velocity;
  for(int j=0;j<ticks;j++){
    vec3 a=vec3(centers[j],0.);
    v+=(gravity(a-p)+gravity(-a-p))*strength/120.;
    p+=v/120.;
  }
  nextP=p; nextV=v;
  vec3 view=camera*p;
  float perspective=clamp(1700./max(600.,1700.-view.z),.55,1.8);
  gl_Position=vec4(view.xy*zoom*perspective/viewport,0.,1.);
  float h=fract(float(gl_VertexID)*.75487766);
  float bright=pow(h,16.);
  gl_PointSize=clamp(size*(2.5+bright*4.)*perspective,1.7,12.);
  vec3 base=gl_VertexID%2==0?first:second;
  tint=mix(base,vec3(1.),bright*.64)*(.28+bright*.68);
}`
const fragment=`#version 300 es
precision highp float;
in vec3 tint;
out vec4 color;
void main(){
  vec2 uv=gl_PointCoord*2.-1.;
  float d=dot(uv,uv);
  color=vec4(tint*(exp(-d*10.)+.17*exp(-d*3.)),1.);
}`

function gpu(gl){
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.transformFeedbackVaryings(program,['nextP','nextV'],gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const uniforms={}
  for(const name of ['centers[0]','ticks','strength','size','zoom','first','second','camera','viewport']){
    uniforms[name]=gl.getUniformLocation(program,name)
  }
  const buffers=[gl.createBuffer(),gl.createBuffer()]
  const arrays=buffers.map(buffer=>{
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)
    }
    return vao
  })
  let current=0
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE)
  return {
    reset(data){
      current=0
      buffers.forEach((b,i)=>{
        gl.bindBuffer(gl.ARRAY_BUFFER,b)
        gl.bufferData(gl.ARRAY_BUFFER,i?data.byteLength:data,gl.DYNAMIC_COPY)
      })
      gl.bindBuffer(gl.ARRAY_BUFFER,null)
    },
    draw({centers,ticks,strength,zoom,matrix,colors,n}){
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
      gl.viewport(0,0,w,h)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2fv(uniforms['centers[0]'],centers)
      gl.uniform1i(uniforms.ticks,ticks)
      gl.uniform1f(uniforms.strength,strength)
      gl.uniform1f(uniforms.zoom,zoom)
      gl.uniform1f(uniforms.size,Math.max(.7,zoom)*(n<80000?1.26:1))
      gl.uniform2f(uniforms.viewport,w/2,-h/2)
      gl.uniform3fv(uniforms.first,rgb(colors[0]))
      gl.uniform3fv(uniforms.second,rgb(colors[1]))
      gl.uniformMatrix3fv(uniforms.camera,false,matrix)
      gl.bindVertexArray(arrays[current])
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffers[1-current])
      gl.beginTransformFeedback(gl.POINTS)
      gl.drawArrays(gl.POINTS,0,n)
      gl.endTransformFeedback()
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
      current=1-current
    },
    dispose(){
      gl.bindVertexArray(null)
      gl.useProgram(null)
      arrays.forEach(a=>gl.deleteVertexArray(a))
      buffers.forEach(b=>gl.deleteBuffer(b))
      gl.deleteProgram(program)
    }
  }
}

function project(m,x,y,z,zoom){
  const depth=m[2]*x+m[5]*y+m[8]*z
  const k=zoom*Math.min(1.8,Math.max(.55,1700/Math.max(600,1700-depth)))
  return [(m[0]*x+m[3]*y+m[6]*z)*k,(m[1]*x+m[4]*y+m[7]*z)*k]
}

function cpu(c){
  let stars
  return {
    reset(data){stars=data},
    draw({centers,ticks,strength,zoom,matrix,colors,n}){
      const w=c.canvas.width,h=c.canvas.height
      c.clearRect(0,0,w,h)
      c.globalCompositeOperation='lighter'
      for(let side=0;side<2;side++){
        c.fillStyle=colors[side]
        for(let i=side;i<n;i+=2){
          const k=i*6
          let x=stars[k],y=stars[k+1],z=stars[k+2]
          for(let j=0;j<ticks;j++){
            const a=centers[2*j],b=centers[2*j+1]
            const m=soft+z*z,q=m+(a-x)**2+(b-y)**2,r=m+(a+x)**2+(b+y)**2
            const l=strength*dt/(q*Math.sqrt(q)),f=strength*dt/(r*Math.sqrt(r))
            stars[k+3]+=(a-x)*l-(a+x)*f
            stars[k+4]+=(b-y)*l-(b+y)*f
            stars[k+5]-=z*(l+f)
            x+=stars[k+3]*dt;y+=stars[k+4]*dt;z+=stars[k+5]*dt
          }
          stars[k]=x;stars[k+1]=y;stars[k+2]=z
          const [sx,sy]=project(matrix,x,y,z,zoom)
          const size=Math.max(1.2,zoom*(i%13?1.5:2.4))
          c.globalAlpha=i%13?.58:1
          c.fillRect(w/2+sx,h/2+sy,size,size)
        }
      }
      c.globalAlpha=1
    },
    dispose(){stars=null}
  }
}

export function collision(parent,field,layer){
  let canvas,engine,n,x,y,vx,vy,clock,spin,pitch,hold,mode
  const centers=new Float32Array(24)
  const coarse=matchMedia('(pointer:coarse)').matches
  const speed=document.getElementById('approach'),angle=document.getElementById('impact')
  function create(){
    canvas=document.createElement('canvas')
    canvas.id='merger'
    parent.insertBefore(canvas,field)
    canvas.style.mixBlendMode='screen'
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false})
    if(gl){
      try{
        engine=gpu(gl)
        mode='WebGL2'
        n=coarse?50000:100000
        canvas.onwebglcontextlost=e=>{
          e.preventDefault()
          fallback()
          reset()
        }
        return
      }catch(error){console.warn(error)}
    }
    fallback()
  }
  function fallback(){
    const next=canvas.cloneNode()
    canvas.replaceWith(next)
    canvas=next
    engine=cpu(canvas.getContext('2d'))
    mode='Canvas'
    n=coarse?9000:20000
  }
  function reset(){
    const a=Number(angle.value)*Math.PI/180
    x=-325;y=0
    vx=Number(speed.value)*Math.cos(a)
    vy=Number(speed.value)*Math.sin(a)
    engine.reset(seedStars(n,vx,vy))
    clock=0
    spin=-.28
    pitch=.68
    canvas.dataset.renderer=mode
    canvas.dataset.count=n
  }
  function draw(ticks,scale,tall,force,colors){
    if(canvas.width!==field.width||canvas.height!==field.height){
      canvas.width=field.width;canvas.height=field.height
    }
    if(clock>=period)reset()
    const strength=mass*force
    for(let i=0;i<ticks;i++){
      centers[2*i]=x;centers[2*i+1]=y
      // Equal and opposite cores. Drag approximates loss of orbital energy.
      const q=4*(x*x+y*y)+soft
      const k=2*strength/(q*Math.sqrt(q))
      const drag=.29*32400/(q+32400)
      vx-=(x*k+vx*drag)*dt;vy-=(y*k+vy*drag)*dt
      x+=vx*dt;y+=vy*dt
      clock+=dt
    }
    const a=spin+clock*.026,b=pitch
    const u=Math.cos(a),v=Math.sin(a),s=Math.sin(b),c=Math.cos(b)
    const matrix=[u,v*c,v*s,-v,u*c,u*s,0,-s,c]
    if(tall)for(let i=0;i<9;i+=3)[matrix[i],matrix[i+1]]=[-matrix[i+1],matrix[i]]
    const zoom=scale*field.width/innerWidth
    engine.draw({centers,ticks,strength,zoom,matrix,colors,n})
    layer.save()
    layer.resetTransform()
    layer.clearRect(0,0,field.width,field.height)
    layer.translate(field.width/2,field.height/2)
    layer.scale(zoom,zoom)
    layer.globalCompositeOperation='lighter'
    for(let i=0;i<2;i++){
      const side=i?-1:1
      const [cx,cy]=project(matrix,x*side,y*side,0,1)
      glow(layer,cx,cy,187,colors[i]+'49')
      glow(layer,cx,cy,72,colors[i]+'a8')
      glow(layer,cx,cy,28,'#fff5dcf0')
      circle(layer,cx,cy,4,'#fffef2')
    }
    layer.restore()
  }
  create()
  reset()
  return {
    draw,reset,
    get count(){return n},
    start(e){hold=[e.clientX,e.clientY,spin,pitch]},
    move(e){
      if(!hold)return
      spin=hold[2]+(e.clientX-hold[0])*.008
      pitch=Math.max(-1.5,Math.min(1.5,hold[3]+(e.clientY-hold[1])*.007))
    },
    dispose(){
      canvas.onwebglcontextlost=null
      engine.dispose()
      canvas.remove()
    }
  }
}
