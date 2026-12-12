import {burn,flashes} from './ignition';
export class Sound {
 voices=new Set<OscillatorNode>();
 stopIgnition(){for(const o of this.voices){try{o.stop()}catch{}}this.voices.clear()}
 ctx?:AudioContext;bus?:GainNode;enabled=false;
 async toggle(){
 if(!this.ctx){const c=this.ctx=new AudioContext();let v=this.bus=c.createGain();v.gain.value=0;v.connect(c.destination);
 [48,72.18,96.37,144.2].forEach((hz,i)=>{let o=c.createOscillator(),g=c.createGain(),lfo=c.createOscillator(),mod=c.createGain();o.frequency.value=hz;o.type=i===0?'triangle':'sine';g.gain.value=.034/(1+i*.35);lfo.frequency.value=.041+i*.018;mod.gain.value=.013/(1+i);lfo.connect(mod).connect(g.gain);o.connect(g).connect(v);o.start();lfo.start()});
 }
 const c=this.ctx;await c.resume();this.enabled=!this.enabled;this.bus!.gain.setTargetAtTime(this.enabled?.67:0,c.currentTime,.19);return this.enabled
 }
 ignition(){if(!this.enabled||!this.ctx)return;const c=this.ctx,now=c.currentTime;
 this.stopIgnition();const cues=[...flashes.map(t=>[t-.08,.17,620,475,.060]),[burn.engine+.25,2.6,35,125,.115],[burn.engine+1.35,1.9,68,194,.048],[burn.launch,2.92,125,470,.050],[burn.impact,3.4,98,29,.18],[burn.impact+.12,1.35,186,54,.06]];
 for(const [at,dur,start,end,amp] of cues){let o=c.createOscillator(),g=c.createGain();this.voices.add(o);o.onended=()=>{this.voices.delete(o);o.disconnect();g.disconnect()};o.type='sine';o.frequency.setValueAtTime(start,now+at);o.frequency.exponentialRampToValueAtTime(end,now+at+dur);g.gain.setValueAtTime(.0001,now+at);g.gain.exponentialRampToValueAtTime(amp,now+at+.09);g.gain.exponentialRampToValueAtTime(.0001,now+at+dur);o.connect(g).connect(this.bus!);o.start(now+at);o.stop(now+at+dur+.1)}
 }
}
