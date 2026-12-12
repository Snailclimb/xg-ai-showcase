// Seconds on the exhibit clock. Audio, optics, propulsion and the sky share
// these cues; the bright front arrives exactly when the shock starts.
export const burn={engine:2.8,wide:6.10,launch:6.43,impact:9.35,return:13.35,end:15.1} as const;
export const strike={x:.805,y:.525} as const; // normalized viewport coordinates, origin bottom left
export const flashes=[.66,1.46,2.18] as const;
export const beatNames=['MOSS 红眼','喷口增亮','光束传输','云层冲击'];
export const beatText=['指令舱镜头连续三次闪红，确认点火指令。','聚变喷口从暗青升至青白，尾焰逐渐拉长。','跟随亮起的波头，看它沿气流飞向木星。','金色波纹从击中点扩开，云带的余辉渐渐熄灭。'];
export const beatEn=['OPTICAL CORE','FUSION DRIVE','BEAM TRANSIT','CLOUD IMPACT'];
export function ramp(a:number,b:number,t:number){const u=Math.min(1,Math.max(0,(t-a)/(b-a)));return u*u*(3-2*u)}
export function burnCue(age:number){
 const on=age>=0&&age<burn.end;const stage=!on?-1:age<burn.engine?0:age<burn.wide?1:age<burn.impact?2:3;
 let pulse=0;if(stage===0)for(const t of flashes)pulse=Math.max(pulse,ramp(t-.19,t-.025,age)*(1-ramp(t+.055,t+.28,age)));
 const power=on?ramp(3.07,5.38,age)*(1-ramp(9.6,12.15,age)):0;
 const front=on?Math.min(1,Math.max(0,(age-burn.launch)/(burn.impact-burn.launch))):0;
 const beam=on?ramp(burn.launch,burn.launch+.18,age)*(1-ramp(burn.impact+.24,burn.impact+1.2,age)):0;
 const waveAge=on?Math.max(0,age-burn.impact):0;
 const wave=stage===3?ramp(0,.13,waveAge)*(1-ramp(1.0,4.0,waveAge)):0;
 return {stage,pulse,power,front,beam,waveAge,wave}
}
