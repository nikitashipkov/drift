import assert from 'node:assert/strict'
import {levels} from './levels.mjs'
import {launch,advance} from './physics.mjs'
function run(level,deg,v=340,offset=0){
  const s=launch(deg*Math.PI/180,v,offset)
  let result
  do {result=advance(s,level)} while(result==='flight' && s.ticks<1201)
  return [result,s.mask,s.ticks]
}
import {shots} from './shots.mjs'
assert.equal(levels.length,50)
assert.equal(shots.length,levels.length)
let previous=Infinity
for(const [i,[a,p,ticks,offset]] of shots.entries()){
  const level=levels[i]
  assert.deepEqual(run(level,a,p*5,offset),['win',7,ticks],level.name)
  if(i>=10){
    const s=launch(a*Math.PI/180,p*5,offset)
    while(advance(s,level)==='flight'){}
    if(level.gate)assert.equal(s.jumps,1)
    if(level.pulse)assert.ok(s.waves>0)
    continue
  }
  if(i<2)continue
  let perfect=0,wins=0
  for(let x=-10;x<=10;x++)for(let y=-8;y<=8;y++){
    const [result,mask]=run(level,a+x*.2,(p+y*.5)*5)
    if(result==='win'){
      wins++
      if(mask===7)perfect++
    }
  }
  console.log(level.name,{ticks,wins,perfect})
  assert.ok(perfect<previous && perfect>0)
  previous=perfect
}
assert.equal(run(levels[1],0)[0],'collision')
assert.equal(run(levels[0],90)[0],'out')
assert.equal(run(levels[0],0,0)[0],'timeout')
const stats={}
for(let i=0;i<1024;i++){
  const [result]=run(levels[2],-41.5+2*(2*i/1023-1))
  stats[result]=(stats[result]||0)+1
}
console.log(stats)
assert(stats.win && stats.collision && stats.out)
console.log('Verified',shots.length,'three-star routes')
