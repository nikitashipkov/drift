import {launch,advance} from './physics.mjs'
import {levels} from './levels.mjs'
onmessage=({data:{id,index,a,v,n,offset}})=>{
  const paths=new Float32Array(n*606), sizes=new Uint16Array(n)
  let k=0
  for(let i=0;i<n;i++){
    const s=launch(a+(2*i/(n-1)-1)*2*Math.PI/180,v,offset)
    const start=k
    paths[k++]=s.x
    paths[k++]=s.y
    let result
    do{
      const jumps=s.jumps
      result=advance(s,levels[index])
      if(s.jumps!==jumps){
        paths[k++]=NaN
        paths[k++]=NaN
        paths[k++]=s.x
        paths[k++]=s.y
      }
      if(s.ticks%4===0||result!=='flight'){
        paths[k++]=s.x
        paths[k++]=s.y
      }
    }while(result==='flight')
    sizes[i]=k-start
  }
  postMessage({id,paths,sizes,n},[paths.buffer,sizes.buffer])
}
