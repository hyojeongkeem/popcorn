const TAU=Math.PI*2;
function rng(seed){let x=(seed*4294967295)|0;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296}}
function path(ctx,pts){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()}
function ellipse(ctx,x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=color;ctx.fill()}
const sprites=[];
function sprite(i){
 if(sprites[i])return sprites[i];const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),r=rng(.018+i*.026);g.translate(48,48);
 g.shadowColor='#29170955';g.shadowBlur=3;g.shadowOffsetY=2;
 const centers=[[-14,-5],[2,-18],[16,-2],[10,16],[-10,15],[0,1]];
 for(const [x,y] of centers){const rad=15+r()*9,xx=x+(r()-.5)*5,yy=y+(r()-.5)*5;
  const col=g.createRadialGradient(xx-5,yy-6,1,xx,yy,rad);col.addColorStop(0,'#fffef2');col.addColorStop(.58,'#fff0c6');col.addColorStop(.86,'#e9ca8a');col.addColorStop(1,'#ba914e');
  g.beginPath();for(let j=0;j<11;j++){let a=j*TAU/11,rr=rad*(.85+r()*.24);j?g.lineTo(xx+Math.cos(a)*rr,yy+Math.sin(a)*rr):g.moveTo(xx+Math.cos(a)*rr,yy+Math.sin(a)*rr)}g.closePath();g.fillStyle=col;g.fill();g.shadowBlur=0;g.shadowOffsetY=0;
 }
 g.fillStyle='#b88233aa';g.beginPath();g.ellipse(2,8,6,3,-.4,0,TAU);g.fill();g.fillStyle='#8e5e29aa';g.fillRect(1,7,4,2);
 for(let j=0;j<22;j++){g.fillStyle=j%2?'#ffffff60':'#9f703522';ellipse(g,(r()-.5)*47,(r()-.5)*42,.7+r()*1.1,.7,g.fillStyle)}
 sprites[i]=c;return c
}
export function popcorn(ctx,x,y,r,spin=0,seed=.5){ctx.save();ctx.translate(x,y);ctx.rotate(spin);ctx.drawImage(sprite(Math.floor(Math.abs(seed)*12)%12),-r*1.35,-r*1.35,r*2.7,r*2.7);ctx.restore()}
export function kernel(ctx,x,y,r,angle,held=false){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.shadowColor='#3d1b0c70';ctx.shadowBlur=r*.25;ctx.shadowOffsetY=r*.15;ctx.beginPath();ctx.moveTo(-r*.72,-r*.25);ctx.bezierCurveTo(-r*.86,-r*.98,r*.56,-r*1.18,r*.77,-r*.33);ctx.bezierCurveTo(r*.94,r*.32,r*.25,r*.98,-r*.13,r*.86);ctx.bezierCurveTo(-r*.46,r*.54,-r*.62,r*.22,-r*.72,-r*.25);ctx.closePath();
 const g=ctx.createLinearGradient(-r*.65,-r*.8,r*.7,r*.6);g.addColorStop(0,'#fff0a4');g.addColorStop(.28,'#f7cb4c');g.addColorStop(.76,'#e49a22');g.addColorStop(1,'#b55c15');ctx.fillStyle=g;ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.strokeStyle='#a45b1e';ctx.lineWidth=Math.max(.7,r*.07);ctx.stroke();ctx.beginPath();ctx.moveTo(-r*.47,-r*.42);ctx.quadraticCurveTo(-r*.41,-r*.78,r*.25,-r*.71);ctx.strokeStyle='#fff7bb';ctx.lineWidth=r*.14;ctx.lineCap='round';ctx.stroke();
 if(held){ctx.strokeStyle='#fff7d9b0';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,r*1.18,0,TAU);ctx.stroke()}ctx.restore()
}
// Fill the rim across its width first. Staggered depth layers, small stable
// variations and a shallow curved top make the pile look hand-poured.
const pileRows=[
 {count:10,half:63,y:7,order:[4,7,1,9,0,5,2,8,3,6]},
 {count:10,half:62,y:-3,order:[5,2,8,0,9,4,7,1,6,3]},
 {count:9,half:59,y:-15,order:[4,7,1,8,0,5,2,6,3]},
 {count:8,half:54,y:-27,order:[3,6,1,7,0,4,2,5]},
 {count:5,half:44,y:-36,order:[2,0,4,1,3]}
];
const pileSlots=(()=>{
 const r=rng(.582),slots=[];
 for(const [layer,row] of pileRows.entries())for(const col of row.order){
  const x=-row.half+col*row.half*2/(row.count-1)+(r()-.5)*4.2;
  const y=row.y+Math.pow(Math.abs(x)/70,1.7)*(layer>=2?13:10)+(r()-.5)*7;
  slots.push({x,y,layer,radius:10.5+r()*2.5,spin:r()*TAU});
 }
 return slots;
})();
export function pileLayout(pile){
 return pileSlots.slice(0,pile.length).map((p,i)=>({...p,seed:pile[i].seed})).sort((a,b)=>b.layer-a.layer||a.y-b.y);
}
export function cup(ctx,l,pile,alpha=1){
 const {x,y,bw:w,bh:h}=l,seed=rng(.123);
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(w/150,w/150);const H=h/w*150;
 ellipse(ctx,0,H+4,64,11,'#17100c39');
 // Back wall and open elliptical mouth.
 ctx.shadowColor='#2d140e55';ctx.shadowBlur=6;ctx.shadowOffsetY=4;
 path(ctx,[[-74,-3],[-53,H],[53,H],[74,-3]]);ctx.fillStyle='#e9d3a4';ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
 ellipse(ctx,0,0,75,24,'#b3372c');ellipse(ctx,0,0,70,20,'#5d3527');
 const interior=ctx.createLinearGradient(0,-18,0,24);interior.addColorStop(0,'#775039');interior.addColorStop(1,'#be8e62');ellipse(ctx,0,1,68,18,interior);
 // Draw the back of the mound first, with front pieces overlapping it.
 for(const p of pileLayout(pile)){
  ctx.save();
  if(p.layer===0){ctx.beginPath();ctx.ellipse(0,1,70,20,0,0,TAU);ctx.clip()}
  popcorn(ctx,p.x,p.y,p.radius,p.spin,p.seed);ctx.restore();
 }
 // The curved front lip occludes the lower portion of the first layer.
 ctx.beginPath();ctx.moveTo(-74,0);ctx.quadraticCurveTo(-56,18,0,21);ctx.quadraticCurveTo(55,18,74,0);ctx.lineTo(53,H);ctx.quadraticCurveTo(0,H+6,-53,H);ctx.closePath();
 ctx.save();ctx.clip();ctx.fillStyle='#f7e8c5';ctx.fillRect(-80,0,160,H+5);
 for(let i=-4;i<=4;i++){const xx=i*23;path(ctx,[[xx-8,0],[xx+8,0],[xx*.71+6,H+5],[xx*.71-6,H+5]]);ctx.fillStyle='#ba3b30';ctx.fill()}
 const shade=ctx.createLinearGradient(-74,0,74,0);shade.addColorStop(0,'#58331e50');shade.addColorStop(.25,'#fff6dc20');shade.addColorStop(.65,'#fff8d800');shade.addColorStop(1,'#4b201f44');ctx.fillStyle=shade;ctx.fillRect(-76,0,152,H+8);
 for(let i=0;i<500;i++){ctx.fillStyle=i%2?'#7c472419':'#ffffff36';ctx.fillRect((seed()-.5)*148,seed()*H,1,1)}
 ctx.restore();
 ctx.strokeStyle='#a2362b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-73,1);ctx.quadraticCurveTo(-55,22,0,23);ctx.quadraticCurveTo(55,22,73,1);ctx.stroke();
 ctx.restore()
}
// Fit a pair of cardboard glasses to the eye line and the two temple landmarks.
// Screen-space landmarks already account for the mirrored camera.
export function glassesFit(eye,left,right,w,ang,bridge,nose,temples){
 const c=Math.cos(ang),s=Math.sin(ang),local=(p,origin)=>({x:(p.x-origin.x)*c+(p.y-origin.y)*s,y:-(p.x-origin.x)*s+(p.y-origin.y)*c});
 const yaw=Math.max(-1,Math.min(1,local(nose,eye).x/(w*.24)));
 const b=local(bridge,eye),dx=Math.max(-w*.12,Math.min(w*.12,b.x*.68)),dy=Math.max(-w*.025,Math.min(w*.03,b.y*.18));
 const center={x:eye.x+dx*c-dy*s,y:eye.y+dx*s+dy*c};
 const span=Math.hypot(right.x-left.x,right.y-left.y),width=Math.max(w*.68,Math.min(w*1.04,span*1.50))*(1-Math.abs(yaw)*.07);
 const arms=temples.map(p=>local(p,center)).sort((a,b)=>a.x-b.x).map((p,i)=>{
  const side=i===0?-1:1,near=Math.max(0,-side*yaw);
  // The hinge sits at the frame edge. On the near side, the visible folded
  // earpiece extends only to the tracked temple, rather than floating off the head.
  const end=Math.max(78,Math.min(118,side*p.x/width*140+5));
  return {x:side*Math.max(78+near*18,end),y:Math.max(-19,Math.min(9,p.y/width*140*.35-5))};
 });
 return {...center,width,yaw,arms};
}
export function glasses(ctx,x,y,w,angle=0,alpha=1,fit=null){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(w/140,w/140);ctx.globalAlpha*=alpha;
 // Folded side pieces are behind the front of the glasses. Their length
 // follows the temple perspective, while the farther arm is mostly hidden.
 for(const side of [-1,1]){
  const yaw=fit?.yaw||0,near=Math.max(0,-side*yaw),far=Math.max(0,side*yaw);
  const anchor=fit?.arms?.[side<0?0:1]||{x:side*80,y:-9};
  const end=side*(Math.abs(anchor.x)*(1-far*.13)+76*far*.13);
  const ey=anchor.y,hinge=side*72;
  ctx.save();ctx.beginPath();ctx.moveTo(hinge,-16);ctx.lineTo(end,ey-5);
  ctx.quadraticCurveTo(end+side*2,ey-4,end+side*2,ey+2);
  ctx.lineTo(end-side*.5,ey+7);ctx.lineTo(hinge,0);ctx.closePath();
  const shade=ctx.createLinearGradient(hinge,-16,end,ey+7);shade.addColorStop(0,'#cfc09d');shade.addColorStop(1,near>.2?'#e0d1b0':'#bbb092');
  ctx.fillStyle=shade;ctx.shadowColor='#21180e40';ctx.shadowBlur=1.5;ctx.shadowOffsetY=1;ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.strokeStyle='#998a70';ctx.lineWidth=.65;ctx.stroke();ctx.restore();
 }
 // Matte die-cut cardboard: narrow paper borders, broad opaque cellophane lenses.
 ctx.shadowColor='#1b16123b';ctx.shadowBlur=2.4;ctx.shadowOffsetY=1.6;
 ctx.beginPath();ctx.moveTo(-65,-24);ctx.bezierCurveTo(-71,-24.5,-76,-22,-76,-15);ctx.lineTo(-75.5,15);ctx.quadraticCurveTo(-75,22.5,-66,23);ctx.lineTo(-12,23);ctx.quadraticCurveTo(-5,23,-4,16);ctx.quadraticCurveTo(0,9,4,16);ctx.quadraticCurveTo(6,23,12,23);ctx.lineTo(65,23);ctx.quadraticCurveTo(75.5,23,76,15);ctx.lineTo(75.5,-15);ctx.quadraticCurveTo(75,-24,65,-24);ctx.closePath();
 ctx.fillStyle='#f2e8cc';ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.strokeStyle='#b5a78f';ctx.lineWidth=.7;ctx.stroke();
 ctx.save();ctx.clip();const r=rng(.417);for(let i=0;i<180;i++){ctx.fillStyle=i%2?'#8b79501c':'#fffdf645';ctx.fillRect((r()-.5)*153,(r()-.5)*48,.4+r()*.9,.5)}ctx.restore();
 for(const [cx,top,bottom] of [[-37,'#c84743','#aa302e'],[37,'#249bb0','#08788d']]){
  ctx.beginPath();ctx.roundRect(cx-30,-18.5,60,36,6);const g=ctx.createLinearGradient(cx,-18.5,cx,18.5);g.addColorStop(0,top);g.addColorStop(1,bottom);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#453b3055';ctx.lineWidth=.65;ctx.stroke();
 }
 // Fold lines at the temples, no specular glare.
 ctx.strokeStyle='#c1b397';ctx.lineWidth=.65;for(const x of [-72,72]){ctx.beginPath();ctx.moveTo(x,-17);ctx.lineTo(x,16);ctx.stroke()}
 ctx.restore()
}
export function burst(ctx,e,u){
 const t=e.age/.50,fade=1-t;ctx.save();ctx.translate(e.x,e.y);ctx.globalAlpha=fade;ctx.strokeStyle='#fff5d1';ctx.lineWidth=Math.max(1,u*.004*fade);ctx.lineCap='round';
 for(let i=0;i<8;i++){const a=i*TAU/8+e.seed*3,rr=u*(.025+t*.10);ctx.beginPath();ctx.moveTo(Math.cos(a)*rr*.55,Math.sin(a)*rr*.55);ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);ctx.stroke()}
 ctx.restore()
}
let grain;
function paper(ctx,w,h){
 if(!grain){grain=document.createElement('canvas');grain.width=grain.height=180;const c=grain.getContext('2d'),r=rng(.77);for(let i=0;i<6000;i++){c.fillStyle=i%2?'#71482b0a':'#ffffff1b';c.fillRect(r()*180,r()*180,r()*1.6+1,1)}}
 ctx.fillStyle='#e9d8b8';ctx.fillRect(0,0,w,h);ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(0,0,w,h);
}
export function opening(ctx,w,h,now){
 paper(ctx,w,h);const bw=Math.min(Math.min(w,h)*.46,h*.29),bh=bw*1.12,x=w*.5,y=h*.5-bh*.5;
 // A single upright carton centered on both axes, with popcorn resting on the floor.
 const floor=y+bh,scatter=[[-.75,.01,.078],[-.59,.10,.095],[-.43,.17,.073],[-.22,.09,.065],[.15,.19,.085],[.43,.11,.072],[.67,.05,.10],[.82,.17,.072],[-.90,.17,.064]];
 for(const [i,[dx,dy,r]] of scatter.entries()){
  const px=x+dx*bw,py=floor+dy*bw;ellipse(ctx,px,py+bw*.042,bw*r*.95,bw*.025,'#66432d26');popcorn(ctx,px,py,bw*r, i*.81,(i*.127+.1)%1);
 }
 const pile=Array.from({length:42},(_,i)=>({seed:(i*.093)%1}));cup(ctx,{x,y,bw,bh},pile);
 // Three pieces sit in front of the bottom edge, not behind it.
 for(const [i,[dx,dy,r]] of [[-.48,.14,.07],[.23,.13,.076],[.54,.05,.065]].entries()){
  const px=x+dx*bw,py=floor+dy*bw;ellipse(ctx,px,py+bw*.046,bw*r*.90,bw*.022,'#66432d28');popcorn(ctx,px,py,bw*r,i*.53,(i*.19+.4)%1);
 }
}
export function cinemaLight(ctx,w,h,t,now){
 if(t<.002)return;ctx.fillStyle='rgba(10,9,18,'+(t*.51)+')';ctx.fillRect(0,0,w,h);
 const a=.10+.025*Math.sin(now*.0014)+.018*Math.sin(now*.007);const g=ctx.createRadialGradient(w*.5,h*.23,0,w*.5,h*.28,Math.max(w,h)*.85);g.addColorStop(0,'rgba(135,164,213,'+a*t+')');g.addColorStop(.48,'rgba(103,122,188,'+a*.4*t+')');g.addColorStop(1,'rgba(10,6,16,'+.30*t+')');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
}
