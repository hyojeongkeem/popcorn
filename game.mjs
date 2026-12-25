export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function layout(w,h){
 const u=Math.min(w,h),bw=Math.min(u*.31,180),bh=bw*1.12,bottom=h-Math.max(20,h*.035);
 return {u,bw,bh,x:w/2,y:bottom-bh,bottom,left:w/2-bw/2,right:w/2+bw/2,glasses:{x:Math.max(48,w/2-bw*.94),y:bottom-bw*.43},glassesW:bw*.63};
}
export function handPose(l,world,previous){
 const p=world?.length===21?world:l;if(!p||p.length!==21)return 'other';
 const d=(a,b)=>Math.hypot(p[a].x-p[b].x,p[a].y-p[b].y,(p[a].z||0)-(p[b].z||0)),s=Math.max(.0001,d(0,9));
 const fs=[[8,6,5],[12,10,9],[16,14,13],[20,18,17]];
 let straight=0,curled=0;
 for(const [tip,pip,mcp] of fs){
  const a=[p[pip].x-p[mcp].x,p[pip].y-p[mcp].y,(p[pip].z||0)-(p[mcp].z||0)],b=[p[tip].x-p[pip].x,p[tip].y-p[pip].y,(p[tip].z||0)-(p[pip].z||0)],ab=Math.hypot(...a)*Math.hypot(...b);
  const cos=ab?(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/ab:0;
  if(d(0,tip)>d(0,pip)*1.045||(cos>.46&&d(0,tip)>d(0,pip)*.97))straight++;
  if(d(tip,9)<s*.94&&d(0,tip)<d(0,pip)*1.12)curled++;
 }
 const tipGap=d(4,8)/s,pinchReach=d(8,9)/s,threshold=previous==='pinch'?.42:.34;
 if(tipGap<threshold&&(curled<3||pinchReach>.88))return 'pinch';
 if(curled>=3&&straight<=1)return 'fist';
 return straight>=3?'open':'other';
}
// Joint geometry, not palm-facing direction: valid from the back or side.
export function gripEvidence(points){
 if(points?.length!==21)return false;
 const d=(a,b)=>Math.hypot(points[a].x-points[b].x,points[a].y-points[b].y,(points[a].z||0)-(points[b].z||0));
 const s=Math.max(.0001,d(0,9),d(5,17)*.8);let bent=0,clearlyOpen=0;
 for(const [tip,pip,mcp] of [[8,6,5],[12,10,9],[16,14,13],[20,18,17]]){
  const a=points[mcp],b=points[pip],c=points[tip],dz=(x,y)=>(x.z||0)-(y.z||0);
  const u=[b.x-a.x,b.y-a.y,dz(b,a)],v=[c.x-b.x,c.y-b.y,dz(c,b)],len=Math.hypot(...u)*Math.hypot(...v);
  const dot=len?(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/len:1;
  if((dot<.40&&d(tip,9)<s*1.35)||d(0,tip)<d(0,pip)*1.06&&d(tip,9)<s*1.05)bent++;
  if(dot>.64&&d(0,tip)>d(0,pip)*1.10)clearlyOpen++;
 }
 return bent>=3&&clearlyOpen<=1;
}
// A quick, open-handed sweep across the eye line, never a food/cup grip.
export class GlassesSwipe{
 constructor(){this.reset()}
 reset(){this.paths=new Map();this.last=-Infinity}
 forget(id){this.paths.delete(id)}
 update(id,p,face,now){
  const w=face?.width;if(!w||!p){this.forget(id);return null}
  const c=Math.cos(face.ang||0),s=Math.sin(face.ang||0),dx=p.x-face.eye.x,dy=p.y-face.eye.y;
  const q={x:(dx*c+dy*s)/w,y:(-dx*s+dy*c)/w,sx:p.x,sy:p.y,now};
  if(Math.abs(q.x)>1.3||Math.abs(q.y)>.85){this.forget(id);return null}
  const a=(this.paths.get(id)||[]).filter(v=>now-v.now<680);let answer=null;
  if(now-this.last>900)for(const v of a){
   if(now-v.now<55||Math.hypot(q.sx-v.sx,q.sy-v.sy)<w*.28)continue;
   const x=q.x-v.x,y=q.y-v.y,cross=(a,b)=>Math.min(a,b)<.13&&Math.max(a,b)>-.13;
   const horizontal=Math.abs(x)>.36&&Math.abs(x)>Math.abs(y)*1.25&&cross(q.x,v.x)&&Math.abs((q.y+v.y)/2)<.34&&Math.abs(y)<.36;
   const vertical=Math.abs(y)>.34&&Math.abs(y)>Math.abs(x)*1.32&&cross(q.y,v.y)&&Math.abs((q.x+v.x)/2)<.46&&Math.abs(x)<.30;
   if(horizontal||vertical){answer={axis:horizontal?'x':'y',dir:Math.sign(horizontal?x:y)};break}
  }
  if(answer){this.last=now;this.paths.clear();return answer}
  a.push(q);this.paths.set(id,a.slice(-12));return null;
 }
}
export class PopGame{
 constructor(w,h,random=Math.random){this.r=random;this.reset(w,h)}
 reset(w=this.w,h=this.h){this.w=w;this.h=h;this.home=layout(w,h);this.l={...this.home};this.cupOwner=null;this.cupOffset=null;this.kernels=[];this.flying=[];this.pile=[];this.hands=new Map();this.effects=[];this.events=[];this.stage='make';this.dark=0;this.worn=false;this.wipe=null;this.swipe=new GlassesSwipe();this.face=null;this.next=0;this.capacity=42;this.emptyFor=0;for(let i=0;i<20;i++)this.spawn()}
 spawn(){const r=this.r,u=this.l.u,id=this.next++;this.kernels.push({id,x:this.w*(.10+r()*.80),y:this.h*(.14+r()*.43),vx:(r()-.5)*u*.23,vy:(r()-.5)*u*.16,spin:r()*6.28,owner:null,seed:r()})}
 resize(w,h){if(w===this.w&&h===this.h)return;let sx=w/this.w,sy=h/this.h;for(const a of [...this.kernels,...this.flying]){a.x*=sx;a.y*=sy}for(const h of this.hands.values())this.cancel(h);this.w=w;this.h=h;this.home=layout(w,h);this.l={...this.home};this.hands.clear();this.cupOwner=null;this.cupOffset=null;this.swipe.reset();for(const a of this.kernels)a.owner=null}
 moveCup(x,y){const {bw,bh}=this.l;x=clamp(x,bw*.52,this.w-bw*.52);y=clamp(y,bw*.25,this.h-bh*.42);Object.assign(this.l,{x,y,bottom:y+bh,left:x-bw/2,right:x+bw/2})}
 releaseCup(){this.cupOwner=null;this.cupOffset=null}
 setFace(face){this.face=face}
 emit(name,x,y){this.events.push({name,x,y})}
 pop(x,y,count=1){
  const u=this.l.u,n=Math.min(25,count*(3+Math.floor(this.r()*2)));
  for(let i=0;i<n;i++)this.flying.push({x:x+(this.r()-.5)*u*.035,y:y-3,vx:(this.r()-.5)*u*.30,vy:-u*(.23+this.r()*.27),r:u*(.0185+this.r()*.0085),spin:this.r()*6.28,omega:(this.r()-.5)*8,seed:this.r(),age:0});
  this.effects.push({x,y,age:0,seed:this.r()});this.emit('pop',x,y);
 }
 cupContact(h){
  const {x,y,bw,bh}=this.l,pad=clamp(h.size*.32,this.l.u*.025,bw*.28);
  return [h,h.knuckles].filter(Boolean).some(p=>Math.abs(p.x-x)<bw*.80+pad&&p.y>y+bh*.30&&p.y<y+bh+pad*1.4);
 }
 takeCup(h){
  if(this.cupOwner!==null||h.held||!this.cupContact(h))return false;
  this.cupOwner=h.id;this.cupOffset={x:this.l.x-h.x,y:this.l.y-h.y};return true;
 }
 nextRound(){
  this.stage='make';this.worn=false;this.wipe=null;this.swipe.reset();this.emptyFor=0;this.releaseCup();this.flying=[];this.effects=[];this.kernels=[];this.hands.clear();
  for(let i=0;i<20;i++)this.spawn();
 }
 grab(hand,old,pinch=false,allowKernel=true){
  const radius=clamp(hand.size*.95,this.l.u*.070,this.l.u*.17);
  const {x,y,bw,bh}=this.l,at=pinch?(hand.pinch||hand):hand;
  // Grip the striped body with a fist; the open top is reserved for food.
  if(!pinch&&this.takeCup(hand))return;
  if(this.stage==='make'){
   if(pinch||!allowKernel)return;
   const nearest=k=>Math.min(dist(k,hand),old?dist(k,old):Infinity);
   const hits=this.kernels.filter(k=>k.owner===null&&nearest(k)<radius).sort((a,b)=>nearest(a)-nearest(b)).slice(0,5);
   if(hits.length){hits.forEach(a=>a.owner=hand.id);hand.held={kind:'kernel',ids:hits.map(a=>a.id)}}return;
  }
  const nearRim=p=>p&&Math.abs(p.x-x)<bw*.65+radius*.35&&p.y>y-Math.max(radius,bw*.55)&&p.y<y+bh*.31;
  if(this.stage==='cinema'&&this.pile.length&&(nearRim(at)||nearRim(old))){
   const n=Math.min(this.pile.length,pinch?2+Math.floor(this.r()*2):3+Math.floor(this.r()*3));
   hand.held={kind:'food',pieces:this.pile.splice(-n),from:{x:at.x,y:at.y},at:hand.at};
  }
 }
 mouthHit(h){
  if(!this.face||h.held?.kind!=='food')return false;
  const {mouth,width}=this.face,at=h.pinch||h,points=[h,at];
  const rx=Math.max(25,width*.44),ry=Math.max(20,width*.33);
  return points.some(p=>((p.x-mouth.x)/rx)**2+((p.y-mouth.y)/ry)**2<=1)&&h.at-h.held.at>=60;
 }
 release(h,x,y){
  if(!h.held)return;const k=h.held;
  if(k.kind==='kernel'){
   const ids=k.ids.filter(id=>this.kernels.some(a=>a.id===id));
   this.kernels=this.kernels.filter(a=>!ids.includes(a.id));if(ids.length){this.pop(x,y,ids.length);if(this.stage==='make')ids.forEach(()=>this.spawn())}
  }
  if(k.kind==='food'){h.foodAt=h.at;if(this.mouthHit(h))this.emit('eat',x,y);else this.pile.push(...k.pieces)}
  h.held=null;
 }
 updateHands(observations,now){
  const seen=new Set();
  for(const o of observations){
   seen.add(o.id);let h=this.hands.get(o.id);
   if(!h||now-h.at>(this.cupOwner===o.id?900:600)){if(h)this.cancel(h);h={...o,pose:'other',candidate:null,frames:0,held:null,at:now,lastOpen:null};this.hands.set(o.id,h)}
   const old={x:h.x,y:h.y};h.x=o.x;h.y=o.y;h.pinch=o.pinch;h.knuckles=o.knuckles;h.landmarks=o.landmarks;h.rawPose=o.pose;h.size=o.size;h.at=now;
   if(o.pose===h.candidate)h.frames++;else{h.candidate=o.pose;h.frames=1}
   const grip=o.pose==='fist'||o.grip===true;h.gripFrames=grip?(h.gripFrames||0)+1:0;
   if(h.gripFrames>=2&&this.cupOwner===null&&!h.held)this.takeCup(h);
   if(h.frames>=2&&o.pose!==h.pose&&o.pose!=='other'){
    const before=h.pose,wasCup=this.cupOwner===h.id;h.pose=o.pose;
    if(wasCup&&o.pose==='open'&&!grip)this.releaseCup();
    if(!wasCup&&o.pose==='fist'&&!h.held)this.grab(h,h.lastOpen||old,false,before==='open');
    if(!wasCup&&o.pose==='pinch'&&!h.held&&this.stage==='cinema')this.grab(h,h.pinch||h,true);
    if(before==='fist'&&o.pose==='open'&&h.held?.kind==='kernel')this.release(h,h.x,h.y);
   }
   if(this.cupOwner===h.id&&o.pose==='open'&&!grip&&h.frames>=2)this.releaseCup();
   if(h.pose==='open'&&o.pose==='open')h.lastOpen={x:h.x,y:h.y};
   // Food remains held through uncertain poses and pinch/fist changes;
   // only a sustained, fully open hand drops it.
   if(h.held?.kind==='food'&&o.pose==='open'&&h.frames>=3)this.release(h,h.x,h.y);
   if(this.cupOwner===h.id&&this.cupOffset)this.moveCup(h.x+this.cupOffset.x,h.y+this.cupOffset.y);
   if(h.held?.kind==='kernel'){const ids=h.held.ids;ids.forEach((id,i)=>{const a=this.kernels.find(k=>k.id===id);if(a){const angle=i*2.4,rad=i?this.l.u*.027:0;a.x=h.x+Math.cos(angle)*rad;a.y=h.y+Math.sin(angle)*rad}})}
   const at=h.pose==='pinch'?(h.pinch||h):h;
   if(this.mouthHit(h)){h.held=null;h.foodAt=now;this.emit('eat',at.x,at.y)}
   if(this.stage==='cinema'&&this.face&&o.pose==='open'&&!o.grip&&!h.held&&this.cupOwner!==h.id&&now-(h.foodAt??-Infinity)>650){
    const swipe=this.swipe.update(h.id,h.knuckles||h,this.face,now);if(swipe){this.worn=!this.worn;this.wipe={...swipe,show:this.worn,at:now}}
   }else this.swipe.forget(h.id)
  }
  for(const [id,h] of this.hands)if(!seen.has(id)&&now-h.at>(this.cupOwner===id?900:600)){this.cancel(h);this.hands.delete(id);this.swipe.forget(id)}
 }
 cancel(h){if(this.cupOwner===h.id)this.releaseCup();if(h.held?.kind==='kernel'){for(const id of h.held.ids){const a=this.kernels.find(k=>k.id===id);if(a){a.owner=null;a.vy=-this.l.u*.035}}}if(h.held?.kind==='food')this.pile.push(...h.held.pieces);h.held=null}
 tick(dt){
  if(this.cupOwner===null){const k=1-Math.exp(-dt*8);this.moveCup(this.l.x+(this.home.x-this.l.x)*k,this.l.y+(this.home.y-this.l.y)*k)}
  const {u,x,y,bw}=this.l;
  this.dark+=(Number(this.stage==='cinema')-this.dark)*(1-Math.exp(-dt*1.7));
  for(const a of this.kernels){
   if(a.owner!==null)continue;
   a.x+=a.vx*dt;a.y+=a.vy*dt;a.spin+=dt*.6;
   if(a.x<this.w*.08||a.x>this.w*.92){a.x=clamp(a.x,this.w*.08,this.w*.92);a.vx*=-1}
   if(a.y<this.h*.12||a.y>this.home.y-u*.06){a.y=clamp(a.y,this.h*.12,Math.max(this.h*.14,this.home.y-u*.06));a.vy*=-1}
  }
  for(let i=this.flying.length-1;i>=0;i--){const p=this.flying[i],oldY=p.y;p.age+=dt;p.vy+=u*1.7*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.spin+=p.omega*dt;p.vx*=Math.exp(-dt*.35);
   if(p.vy>0&&oldY<=y&&p.y>=y&&Math.abs(p.x-x)<bw*.53+p.r*.45){if(this.pile.length<this.capacity){this.pile.push({seed:p.seed});this.emit('land',p.x,p.y)}this.flying.splice(i,1);if(this.pile.length>=this.capacity&&this.stage==='make'){this.stage='cinema';this.worn=true;this.wipe=null;this.swipe.reset();this.kernels=[];for(const h of this.hands.values())if(h.held?.kind==='kernel')h.held=null;this.emit('complete',x,y)}}
   else if(p.y>this.h+u*.15||p.age>8)this.flying.splice(i,1);
  }
  for(const e of this.effects)e.age+=dt;this.effects=this.effects.filter(e=>e.age<.50);
  if(this.stage==='cinema'&&!this.pile.length&&![...this.hands.values()].some(h=>h.held?.kind==='food')){this.emptyFor+=dt;if(this.emptyFor>.72)this.nextRound()}else this.emptyFor=0;
 }
}
