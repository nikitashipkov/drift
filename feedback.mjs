const AudioEngine=window.AudioContext||window.webkitAudioContext
let audio,master
const settings={sound:true,haptic:true}
try{
  const saved=JSON.parse(localStorage.driftFeedback)
  for(const name in settings)settings[name]=saved?.[name]!==false
}catch{}

function unlock(){
  if(!AudioEngine||!settings.sound||document.hidden)return
  try{
    if(!audio){
      audio=new AudioEngine()
      master=audio.createGain()
      master.gain.value=.45
      master.connect(audio.destination)
    }
    if(audio.state!=='running')audio.resume().catch(()=>{})
  }catch{settings.sound=false}
}
for(const event of ['pointerdown','pointerup','keydown','touchend']){
  document.addEventListener(event,unlock,{capture:true,passive:true})
}

function pulse(pattern){
  if(settings.haptic&&!document.hidden)navigator.vibrate?.(pattern)
}

// Each voice has its own soft attack and exponential release.
function tone(hz,volume,duration,delay=0,end=hz,attack=.012){
  if(!master||!settings.sound||document.hidden||audio.state==='closed')return
  const t=audio.currentTime+delay
  const voice=audio.createOscillator(),env=audio.createGain()
  voice.frequency.setValueAtTime(hz,t)
  voice.frequency.exponentialRampToValueAtTime(end,t+duration)
  env.gain.setValueAtTime(0,t)
  env.gain.linearRampToValueAtTime(volume,t+attack)
  env.gain.exponentialRampToValueAtTime(.0001,t+duration)
  voice.connect(env).connect(master)
  voice.start(t)
  voice.stop(t+duration+.01)
}
function bell(hz,delay=0,volume=.19){
  tone(hz,volume,1.35,delay)
  tone(hz*2.004,volume*.23,.49,delay)
  tone(hz,volume*.18,1.1,delay+.21)
}
export function silence(){
  navigator.vibrate?.(0)
  if(!master)return
  const old=master
  old.gain.setTargetAtTime(0,audio.currentTime,.008)
  setTimeout(()=>old.disconnect(),80)
  master=audio.createGain()
  master.gain.value=.45
  master.connect(audio.destination)
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)audio?.suspend().catch(()=>{})
  else if(audio)unlock()
})

for(const name in settings){
  const button=document.getElementById(name)
  button.hidden=name==='sound'?!AudioEngine:!navigator.vibrate||!matchMedia('(any-pointer:coarse)').matches
  button.setAttribute('aria-pressed',String(settings[name]))
  button.onclick=()=>{
    settings[name]=!settings[name]
    button.setAttribute('aria-pressed',String(settings[name]))
    try{localStorage.driftFeedback=JSON.stringify(settings)}catch{}
    if(name==='sound'){
      if(settings.sound){unlock();bell(587)}
      else silence()
    }else if(settings.haptic)pulse(18)
    else navigator.vibrate?.(0)
  }
}

export function feedback(event,n){
  switch(event){
    case 'warp':
      pulse([8,45,9])
      tone(180,.16,.34,0,920)
      bell(660,.1,.07)
      break
    case 'pull':
      pulse(8)
      tone(220,.11,.14,0,294)
      break
    case 'tension':
      pulse(n===4?18:5)
      tone([0,294,370,440,587][n],.09,n===4?.38:.16)
      break
    case 'launch':
      pulse(15)
      tone(150+n*2,.24,.43,0,66)
      tone(294,.08,.28,0,880)
      break
    case 'star':
      pulse(10)
      bell([587.33,739.99,880][n-1])
      break
    case 'collision':
      pulse(45)
      tone(178,.42,.55,0,39,.004)
      tone(83,.24,.34,0,54)
      break
    case 'out':
    case 'timeout':
      tone(330,.12,.43,0,196)
      break
    case 'win':
      pulse([14,55,18])
      ;[293.66,440,587.33,880].forEach((hz,i)=>bell(hz,i*.095,.14))
  }
}

const motif=[146.83,220,293.66,370,440,587.33,440,659.26,587.33,880]
export function soundtrack(from,to,gold){
  const crossed=t=>from<t&&to>=t
  for(const [i,hz] of motif.entries()){
    if(crossed(1.3+i*.29))bell(hz,0,.1)
  }
  if(crossed(4.6))tone(146.83,.24,3.8,0,293.66,2.4)
  if(crossed(7.7))pulse([8,95,13,95,19,95,28])
  if(crossed(8.2)){
    tone(116,.36,2,0,49)
    const chord=gold?[146.83,220,293.66,370,440,587.33]:[110,164.81,220,293.66,329.63]
    chord.forEach((hz,i)=>tone(hz,.14,5.25,i*.065,hz*1.001,.45))
  }
  if(crossed(9.7)){
    const notes=gold?[587.33,739.99,880,1174.66]:[659.26,440,329.63]
    notes.forEach((hz,i)=>bell(hz,i*.42,.13))
  }
}

export function ambience(scene,beat){
  const root=[110,130.81,82.41,98,146.83,123.47,164.81,196,98][scene]
  tone(root,.085,8,0,root*1.003,1.7)
  tone(root*1.5,.052,7.8,0,root*1.497,2.1)
  bell(root*[3,4,5,6,4,3][beat%6],1.2,.044)
}
