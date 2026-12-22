import assert from 'node:assert/strict'
import {levels} from './levels.mjs'
import {launch,advance} from './physics.mjs'
function run(level,deg,v=340){
  const s=launch(deg*Math.PI/180,v)
  let result
  do {result=advance(s,level)} while(result==='flight' && s.ticks<1201)
  return [result,s.mask,s.ticks]
}
for(const [i,d] of [-15,-44,-41.5].entries()){
  const result=run(levels[i],d)
  console.log(levels[i].name,d,result)
  assert.deepEqual(result.slice(0,2),['win',7])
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
