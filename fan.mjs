import {launch,advance} from './physics.mjs'
import {levels} from './levels.mjs'
onmessage=({data:{id,index,a,v,n}})=>{
  const paths=new Float32Array(n*602), sizes=new Uint16Array(n)
  let k=0
  for(let i=0;i<n;i++){
    const s=launch(a+(2*i/(n-1)-1)*2*Math.PI/180,v)
    const start=k
    paths[k++]=s.x
    paths[k++]=s.y
    let result
    do{
      result=advance(s,levels[index])
      if(s.ticks%4===0||result!=='flight'){
        paths[k++]=s.x
        paths[k++]=s.y
      }
    }while(result==='flight')
    sizes[i]=k-start
  }
  postMessage({id,paths,sizes,n},[paths.buffer,sizes.buffer])
}
