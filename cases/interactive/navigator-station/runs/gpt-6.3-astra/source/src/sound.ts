import {pulses} from './score'
export class Soundscape {
 context?:AudioContext
 bus?:GainNode
 enabled=false
 transient=new Set<OscillatorNode>()
 async switch(age=-1){
  if(!this.context){
   const c=this.context=new AudioContext()
   const master=this.bus=c.createGain();master.gain.value=0;master.connect(c.destination)
   // Slowly drifting harmonics, with two quiet moving overtones.
   for(const [index,f] of [39,58.37,78.16,117.12,174.88,234.28].entries()){
    const source=c.createOscillator(),env=c.createGain(),pan=c.createStereoPanner()
    const lfo=c.createOscillator(),depth=c.createGain()
    source.type=index===0?'triangle':'sine';source.frequency.value=f;env.gain.value=.044/(1+index*.60)
    pan.pan.value=index%2?.35:-.35;lfo.frequency.value=.037+.019*index;depth.gain.value=env.gain.value*.76
    lfo.connect(depth).connect(env.gain);source.connect(env).connect(pan).connect(master);lfo.start();source.start()
   }
  }
  this.enabled=!this.enabled
  if(this.enabled&&age>=0)this.burn(age)
  await this.context.resume();this.bus!.gain.setTargetAtTime(this.enabled?.8:0,this.context.currentTime,.10)
 }
 stop(){for(const o of this.transient)o.stop();this.transient.clear()}
 burn(age=0){
  if(!this.enabled||!this.context)return
  this.stop()
  const c=this.context,now=c.currentTime
  for(const [at,duration,from,to,level] of [...pulses.map(at=>[at-.075,.21,670,510,.048]),[3.22,3.38,36,134,.15],[4.36,2.25,66,149,.096],[6.20,3.02,186,550,.063],[9.20,3.75,131,28,.22],[9.24,2.17,78,47,.17],[9.36,2.4,303,75,.041]]){
   if(at+duration<=age)continue
   const elapsed=Math.max(0,age-at)
   const osc=c.createOscillator(),amp=c.createGain(),t=now+at-age
   osc.frequency.setValueAtTime(from*(to/from)**(elapsed/duration),t+elapsed);osc.frequency.exponentialRampToValueAtTime(to,t+duration)
   const peak=Math.max(.075,elapsed)
   const gain=level*(.0001/level)**((peak-.075)/(duration-.075))
   amp.gain.setValueAtTime(elapsed>=.075?gain:.0001,t+elapsed)
   if(elapsed<.075)amp.gain.exponentialRampToValueAtTime(level,t+.075)
   amp.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(amp).connect(this.bus!)
   osc.onended=()=>{this.transient.delete(osc);osc.disconnect();amp.disconnect()};this.transient.add(osc);osc.start(t+elapsed);osc.stop(t+duration+.03)
  }
 }
}
