const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const {shots}=await import('./shots.mjs')
 const b=await chromium.launch({channel:'chrome'})
 console.log(b.version())
 try{
 for(const touch of [false,true]){
 const p=await b.newPage({viewport:touch?{width:844,height:390}:{width:1440,height:900},hasTouch:touch, isMobile:touch,deviceScaleFactor:touch?2:1})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 if(process.env.FAST)await p.clock.install()
 const url=process.env.DRIFT_URL||'http://127.0.0.1:8080/'
 await p.goto(url+'?debug=1')
 const state=()=>p.evaluate(()=>inspectDrift())
 const wait=phase=>p.waitForFunction(x=>inspectDrift().phase===x,phase,{timeout:13000})
 const key=k=>p.keyboard.press(k)
 const click=name=>p.locator("dialog").getByText(name,{exact:true}).click()
 const cdp=await p.context().newCDPSession(p)
 const finger=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:x?[{x,y}]:[]})
 async function aim(a,power,abort=false,useTouch=touch){
   const {x,y,width:w,height:h}=await p.locator('section').boundingBox()
   const X=x+w*.6,Y=y+h*.45,dx=Math.cos(a*Math.PI/180)*power*3*w/1600,dy=Math.sin(a*Math.PI/180)*power*3*w/1600
   if(useTouch){
     await finger('Start',X,Y);await finger('Move',X-dx,Y-dy)
     await finger(abort?'Cancel':'End')
   }else{
     await p.mouse.move(X,Y);await p.mouse.down();await p.mouse.move(X-dx,Y-dy)
     if(abort)await p.evaluate(()=>dispatchEvent(new Event('blur')))
     await p.mouse.up()
   }
 }
 await wait('aim')
 async function fullPull(){
   const {x,y,width:w}=await p.locator('section').boundingBox()
   const start=x+200*w/1600, row=y+640*w/1600
   const end=start-302*w/1600
   assert.ok(end>=26)
   assert.ok(x+w<=p.viewportSize().width+1)
   await finger('Start',start,row)
   await finger('Move',end,row)
   await finger('End')
   await wait('flight')
   assert.equal((await state()).power,100)
   await key('r')
 }
 await p.locator('#fullscreen').click()
 await p.waitForFunction(()=>document.fullscreenElement!==null)
 if(touch)await fullPull()
 await p.locator('#fullscreen').click()
 await p.waitForFunction(()=>document.fullscreenElement===null)
 await p.reload()
 await wait('aim')
 if(!touch)await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true})
 await aim(-34,66,true,true)
 if(!touch)await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false})
 await aim(-34,66,true,false)
 assert.equal((await state()).power,58)
 if(touch){
   await p.setViewportSize({width:390,height:844})
   await fullPull()
   await aim(-30,60,true,false)
   await aim(-30,60,true,true)
   await aim(-15,68)
   await wait('flight')
   await p.setViewportSize({width:844,height:390})
   await key('r')
   await aim(-30,60,true,false)
 }
 assert.equal(await p.locator('main button:visible:not(#fullscreen):not(#menu)').count(),0)
 const saved=await state()
 await key('ArrowUp')
 await key('ArrowLeft')
 const changed=await state()
 assert.equal(changed.power,saved.power+.5)
 assert.ok(Math.abs((saved.angle-changed.angle)*180/Math.PI-.1)<1e-10)
 await key('ArrowDown')
 await key('ArrowRight')
 if(!touch){
   await aim(0,6)
   await wait('timeout')
   await wait('aim')
 }
 await aim(30,90)
 await wait('out')
 await wait('aim')
 const miss=(await state()).trail
 assert.deepEqual((await state()).ghosts[0],miss)
 await key('Space')
 await wait('out')
 assert.deepEqual((await state()).trail,miss)
 await wait('aim')
 await key('Space')
 await wait('flight')
 await key('r')
 assert.equal((await state()).shot,null)
 for(const [i,[a,power,ticks,offset]] of shots.entries()){
   if(i===3){
     await p.evaluate(()=>{localStorage.drift=JSON.stringify([3,3,3])})
     await p.reload()
     await wait('aim')
     assert.equal((await state()).index,3)
     assert.equal((await state()).best[3],null)
   }
   if(i===1&&!touch){
     await aim(0,68)
     await wait('collision')
     await wait('aim')
     await aim(-39.1,77)
     await wait('win')
     assert.equal((await state()).best[1],0)
     await click('Повтор')
   }
   if(i===2){
     await aim(-41.5,68)
     await key('r')
     await p.waitForTimeout(500)
     const fps=await p.evaluate(()=>new Promise(resolve=>{
       let n=0,start
       function loop(t){
         start??=t
         window.dispatchEvent(new KeyboardEvent('keydown',{code:n%2?'ArrowLeft':'ArrowRight'}))
         if(++n===301)resolve(300000/(t-start))
         else requestAnimationFrame(loop)
       }
       requestAnimationFrame(loop)
     }))
     console.log('fps',touch,fps)
   }
   if(i>0)assert.equal((await state()).ghosts.length,0)
   if(offset){
     await p.locator('#delay').press('Home')
     for(let j=0;j<offset/30;j++)await p.locator('#delay').press('ArrowRight')
     assert.equal((await state()).offset,offset)
   }
   await aim(a,power)
   if(process.env.FAST)await p.clock.fastForward(11000)
   await wait(i%10===9?'finale':'win')
   const s=await state()
   assert.equal(s.shot.ticks,ticks)
   assert.equal(s.shot.mask,7)
   assert.deepEqual(s.forecast,s.trail)
   assert.equal(s.ghosts.length,0)
   console.log(i,ticks,'OK')
   if(i%10!==9)await click('Дальше')
   else{
     assert.equal(await p.locator('#cinema button').count(),0)
     assert.equal(await p.locator('#credits').textContent(),'DRIFT30 / 30 ★')
     if(i<shots.length-1){
       await key('Escape')
       await click('Следующая глава')
     }
   }
 }
 await p.waitForFunction(()=>inspectDrift().phase==='end',null,{timeout:20000})
 assert.equal(await p.locator('dialog[open] h2').textContent(),'Сверхновая')
 await p.locator('#reward').click()
 await p.waitForSelector('#observatory')
 assert.equal(await p.locator('#scene option:enabled').count(),10)
 assert.equal(await p.locator('#scene option:checked').innerText(),'Genesis')
 await p.locator('#leave').click()
 await p.locator('#replay').click()
 await wait('finale')
 await key('Escape')
 await wait('end')
 assert.match(await p.locator('dialog p').textContent(),/30 \/ 30/)
 await p.getByText(/Twin Suns ·/).click()
 await p.locator('#menu').click()
 assert.equal(await p.locator('#progress').textContent(),'150 / 150 ★')
 await p.click('#music')
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.driftFeedback).music),false)
 await p.click('#sound')
 assert.ok(await p.isDisabled('#music'))
 await p.click('#sound')
 await p.locator('#nextChapter').click()
 await p.locator('#choices button').nth(2).click()
 await aim(-41.5,68)
 await key('r')
 await p.waitForTimeout(650)
 assert.equal((await state()).shot,null)
 assert.equal(await p.locator('#score [fill="none"]').count(),3)
 await p.screenshot({path:touch?'mobile.png':'debug.png',scale:'css'})
 if(touch){
   await p.setViewportSize({width:390,height:844})
   await p.waitForTimeout(500)
   await p.screenshot({path:'portrait.png',scale:'css'})
 }
 await p.reload()
 await wait('aim')
 assert.deepEqual((await state()).best,shots.map(()=>3))
 assert.equal(await p.locator('#music').getAttribute('aria-pressed'),'false')
 if(!touch){
   await p.goto(url)
   for(const a of [-15,-44]){
     await aim(a,68)
     await click('Дальше')
   }
   await aim(-41.5,68)
   await key('r')
   await p.waitForTimeout(1000)
   if(!process.env.NO_SCREENSHOTS)await p.screenshot({path:'slingshot.png'})
 }
 assert.deepEqual(errors,[])
 await p.close()
 }
 }finally{await b.close()}
})()
