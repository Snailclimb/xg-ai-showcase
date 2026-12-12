// All offsets are seconds from the ignition keypress, including the approach.
export const cuts=[0,3.2,6.05,9.2,15]
export const burnDuration=cuts[4]
export const pulses=[1.25,1.78,2.31]
export const holds=[pulses[1]+.04,5.25,8.62,10.55]
export const phaseAt=(age:number)=>age<0?-1:age<cuts[1]?0:age<cuts[2]?1:age<cuts[3]?2:3
