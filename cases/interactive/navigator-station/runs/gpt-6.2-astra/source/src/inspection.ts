// Order also defines the inspection tour and keyboard navigation.
export const shots=[
 {id:'windows',label:'旋转舷窗',en:'HABITAT RING'},
 {id:'shuttle',label:'穿梭机',en:'DOCK APPROACH'},
 {id:'fuel',label:'燃料球',en:'PROPELLANT'},
 {id:'moss',label:'MOSS 红眼',en:'MOSS / 550W'},
] as const;
export type ShotId=typeof shots[number]['id'];
export const indexOfShot=(id:string)=>shots.findIndex(s=>s.id===id);
