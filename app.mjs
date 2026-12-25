import {PopGame,handPose,gripEvidence,clamp} from './game.mjs?v=7';
import {kernel,popcorn,cup,glasses,burst,opening,cinemaLight,glassesFit} from './art.mjs?v=8';
const $=id=>document.getElementById(id),video=$('video'),canvas=$('stage'),ctx=canvas.getContext('2d',{alpha:false});
let W=1,H=1,DPR=1,game,stream,live=false,busy=false,facing='user',handModel,faceModel,modelsPromise,face=null,faceAt=-Infinity,lastHand=-Infinity,lastFace=-Infinity,lastHV=-1,lastFV=-1,lastFrame=0,msgTimer,session=0,sound,photoURL,photoBlob;
function resize(){const r=canvas.getBoundingClientRect();W=r.width;H=r.height;DPR=Math.min(devicePixelRatio||1,1.75,Math.sqrt(1900000/Math.max(1,W*H)));canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);if(game)game.resize(W,H);else game=new PopGame(W,H);face=null;game.setFace(null)}
resize();addEventListener('resize',resize);
function notice(s,time=3800){clearTimeout(msgTimer);$('notice').textContent=s;$('notice').hidden=false;msgTimer=setTimeout(()=>$('notice').hidden=true,time)}
function cover(){let w=video.videoWidth||W,h=video.videoHeight||H,s=Math.max(W/w,H/h);return {x:(W-w*s)/2,y:(H-h*s)/2,w:w*s,h:h*s}}
function project(p,c){return {x:c.x+(facing==='user'?1-p.x:p.x)*c.w,y:c.y+p.y*c.h}}
function camera(){const c=cover();ctx.save();if(facing==='user'){ctx.translate(W,0);ctx.scale(-1,1)}ctx.drawImage(video,c.x,c.y,c.w,c.h);ctx.restore()}
function initSound(){try{sound??=new (window.AudioContext||window.webkitAudioContext)();sound.resume()}catch{}}
function play(name){if(!sound||sound.state!=='running')return;try{
 const t=sound.currentTime,noise=sound.createBuffer(1,Math.floor(sound.sampleRate*(name==='complete'?.19:.095)),sound.sampleRate),a=noise.getChannelData(0),n=a.length;
 for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*Math.exp(-i/(n*.16));const src=sound.createBufferSource();src.buffer=noise;const filter=sound.createBiquadFilter();filter.type='bandpass';filter.frequency.value=name==='pop'?850:name==='eat'?1650:240;filter.Q.value=.75;const gain=sound.createGain();gain.gain.value=name==='pop'?.23:name==='eat'?.13:.028;src.connect(filter).connect(gain).connect(sound.destination);src.start(t);
 if(name==='pop'){const osc=sound.createOscillator(),g=sound.createGain();osc.type='sine';osc.frequency.setValueAtTime(170,t);osc.frequency.exponentialRampToValueAtTime(66,t+.07);g.gain.setValueAtTime(.11,t);g.gain.exponentialRampToValueAtTime(.001,t+.10);osc.connect(g).connect(sound.destination);osc.start(t);osc.stop(t+.11)}
 }catch{}}
async function loadModels(){
 if(modelsPromise)return modelsPromise;
 modelsPromise=(async()=>{
 const {FilesetResolver,HandLandmarker,FaceLandmarker}=await import('./vendor/vision_bundle.mjs');
 const files=await FilesetResolver.forVisionTasks('./vendor/wasm');
 async function create(cls,options){try{return await cls.createFromOptions(files,options)}catch{options.baseOptions.delegate='CPU';return await cls.createFromOptions(files,options)}}
 handModel=await create(HandLandmarker,{baseOptions:{modelAssetPath:'./vendor/hand_landmarker.task',delegate:'GPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.48,minHandPresenceConfidence:.48,minTrackingConfidence:.48});
 try{faceModel=await create(FaceLandmarker,{baseOptions:{modelAssetPath:'./vendor/face_landmarker.task',delegate:'GPU'},runningMode:'VIDEO',numFaces:1,minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,minTrackingConfidence:.45})}catch(e){console.warn(e)}
 })().catch(e=>{modelsPromise=null;throw e});return modelsPromise
}
function trackHands(now){
 lastHand=now;lastHV=video.currentTime;
 try{const r=handModel.detectForVideo(video,now),c=cover(),observations=[],ids=new Set();
 for(const [i,l] of (r.landmarks||[]).entries()){
  const p=l.map(q=>project(q,c)),a=p[0],b=p[9],m=p[5],n=p[17],x=(a.x+b.x+m.x+n.x)/4,y=(a.y+b.y+m.y+n.y)/4,
   size=Math.max(Math.hypot(a.x-b.x,a.y-b.y),Math.hypot(m.x-n.x,m.y-n.y));
  let id=r.handedness?.[i]?.[0]?.categoryName||r.handednesses?.[i]?.[0]?.categoryName||'hand'+i;
  // Prefer an already-tracked nearby hand to guard against transient label flips.
  const candidates=[...game.hands.values()].filter(h=>!ids.has(h.id)&&now-h.at<350&&Math.hypot(h.x-x,h.y-y)<Math.max(size*1.15,35)).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));
  if(candidates.length)id=candidates[0].id;
  if(ids.has(id))id='hand'+i;ids.add(id);
  const pose=handPose(l,r.worldLandmarks?.[i],game.hands.get(id)?.pose);
  const knuckles={x:(p[5].x+p[9].x+p[13].x+p[17].x)/4,y:(p[5].y+p[9].y+p[13].y+p[17].y)/4};
  observations.push({id,x,y,size,knuckles,landmarks:p,grip:gripEvidence(r.worldLandmarks?.[i]||l)||gripEvidence(p),pinch:{x:(p[4].x+p[8].x)/2,y:(p[4].y+p[8].y)/2},pose:game.stage==='make'&&pose==='pinch'?'other':pose});
 }game.updateHands(observations,now)
 }catch(e){console.warn(e);game.updateHands([],now)}
}
function trackFace(now){
 lastFace=now;lastFV=video.currentTime;
 try{const r=faceModel.detectForVideo(video,now),l=r.faceLandmarks?.[0];if(!l)return;const c=cover(),a=project(l[33],c),b=project(l[263],c),q=project(l[234],c),z=project(l[454],c),mouth=project(l[13],c);
 const left=a.x<b.x?a:b,right=a.x<b.x?b:a,eye={x:(a.x+b.x)/2,y:(a.y+b.y)/2},w=Math.hypot(q.x-z.x,q.y-z.y),ang=Math.atan2(right.y-left.y,right.x-left.x);
 if(w<22)return;const next={eye,mouth,width:w,ang,fit:glassesFit(eye,left,right,w,ang,project(l[168],c),project(l[1],c),[project(l[127],c),project(l[356],c)])};
 if(face&&now-faceAt<420){const k=.74;for(const m of ['eye','mouth'])next[m]={x:face[m].x+(next[m].x-face[m].x)*k,y:face[m].y+(next[m].y-face[m].y)*k};next.width=face.width+(w-face.width)*k;next.ang=face.ang+Math.atan2(Math.sin(ang-face.ang),Math.cos(ang-face.ang))*k;
 if(face.fit){for(const key of ['x','y','width','yaw'])next.fit[key]=face.fit[key]+(next.fit[key]-face.fit[key])*k;next.fit.arms=next.fit.arms.map((a,i)=>({x:face.fit.arms[i].x+(a.x-face.fit.arms[i].x)*k,y:face.fit.arms[i].y+(a.y-face.fit.arms[i].y)*k}));}}
 face=next;faceAt=now;game.setFace(face)
 }catch(e){console.warn(e)}
}
function drawGlasses(now){
 if(game.stage!=='cinema'||!face)return;
 const wipe=game.wipe,t=wipe?clamp((now-wipe.at)/300,0,1):1;
 if(!game.worn&&t>=1)return;
 const fit=face.fit||{x:face.eye.x,y:face.eye.y,width:face.width*1.04,yaw:0,arms:null};
 ctx.save();ctx.translate(fit.x,fit.y);ctx.rotate(face.ang);
 const width=fit.width;
 if(t<1){
  const u=t*t*(3-2*t),d=width*.9,edge=wipe.dir>0?-d+2*d*u:d-2*d*u,showLeading=wipe.show=== (wipe.dir>0);
  ctx.beginPath();if(wipe.axis==='x'){if(showLeading)ctx.rect(-d,-d,edge+d,2*d);else ctx.rect(edge,-d,d-edge,2*d)}
  else{if(showLeading)ctx.rect(-d,-d,2*d,edge+d);else ctx.rect(-d,edge,2*d,d-edge)}ctx.clip();
 }
 glasses(ctx,0,0,width,0,Math.min(1,game.dark*3),fit);ctx.restore();
 // Keep the swiping hand in front of the filter; reuse the camera pixels.
 for(const h of game.hands.values()){
  if(h.rawPose!=='open'||h.held||game.cupOwner===h.id||now-h.at>160||Math.hypot(h.x-face.eye.x,h.y-face.eye.y)>face.width*.85||!h.landmarks)continue;
  const pts=[...h.landmarks].sort((a,b)=>a.x-b.x||a.y-b.y),cross=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x);let lo=[],hi=[];
  for(const p of pts){while(lo.length>1&&cross(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p)}
  for(const p of pts.reverse()){while(hi.length>1&&cross(hi.at(-2),hi.at(-1),p)<=0)hi.pop();hi.push(p)}
  const hull=lo.slice(0,-1).concat(hi.slice(0,-1));if(hull.length<3)continue;
  ctx.save();ctx.beginPath();hull.forEach((p,i)=>{const x=h.x+(p.x-h.x)*1.06,y=h.y+(p.y-h.y)*1.06;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.clip();camera();cinemaLight(ctx,W,H,game.dark,now);ctx.restore();
 }
}
function draw(now){
 requestAnimationFrame(draw);const dt=clamp((now-lastFrame)/1000||.016,.001,.05);lastFrame=now;ctx.setTransform(DPR,0,0,DPR,0,0);
 if(!live||video.readyState<2){opening(ctx,W,H,now);return}
 if(handModel||faceModel){const due=[];if(handModel&&now-lastHand>=60&&lastHV!==video.currentTime)due.push([Math.min(1000,now-lastHand)/72,trackHands]);const interval=game.stage==='cinema'?90:210;if(faceModel&&now-lastFace>=interval&&lastFV!==video.currentTime)due.push([Math.min(1000,now-lastFace)/interval,trackFace]);due.sort((a,b)=>b[0]-a[0]);if(due.length)due[0][1](now)}
 const eating=[...game.hands.values()].some(h=>h.held?.kind==='food');
 if(now-faceAt>(eating?1350:900)){face=null;game.setFace(null)}
 game.tick(dt);camera();cinemaLight(ctx,W,H,game.dark,now);
 for(const a of game.kernels){const held=a.owner!==null,r=game.l.u*(held?.028:.034)*(0.9+a.seed*.22);kernel(ctx,a.x,a.y,r,a.spin,held)}
 drawGlasses(now);
 cup(ctx,game.l,game.pile);
 for(const p of game.flying){const grow=clamp(p.age/.12,.22,1);popcorn(ctx,p.x,p.y,p.r*grow,p.spin,p.seed)}
 for(const e of game.effects)burst(ctx,e,game.l.u);
 for(const h of game.hands.values()){
  const a=h.pose==='pinch'?(h.pinch||h):h;
  if(h.held?.kind==='food')h.held.pieces.forEach((p,i)=>{const angle=i*2.4,rad=i?game.l.u*.023:0;popcorn(ctx,a.x+Math.cos(angle)*rad,a.y+Math.sin(angle)*rad,game.l.u*.023,i*.7,p.seed)});
 }
 for(const e of game.events.splice(0))if(e.name==='pop'||e.name==='eat'||e.name==='land'||e.name==='complete')play(e.name)
}
requestAnimationFrame(draw);
async function start(){
 if(busy)return;busy=true;const token=++session;initSound();$('start').disabled=true;notice('카메라 연결 중',60000);
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('camera unavailable');
  stream?.getTracks().forEach(t=>t.stop());stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}}});video.srcObject=stream;await video.play();if(token!==session)return;
  live=true;game.reset(W,H);face=null;faceAt=-Infinity;lastHV=lastFV=-1;$('intro').hidden=true;$('tools').hidden=false;$('capture').hidden=false;notice('손동작 인식 준비 중',60000);
  await loadModels();if(token===session){$('notice').hidden=true;if(!faceModel)notice('안경 인식 모델을 불러오지 못했어요.')}
 }catch(e){console.warn(e);notice(live?'인식 모델을 불러오지 못했어요. 새로고침해 주세요.':'카메라를 연결할 수 없어요. 브라우저의 카메라 권한을 확인해 주세요.',7000)}
 finally{busy=false;$('start').disabled=false}
}
$('start').onclick=start;$('reset').onclick=()=>{game.reset(W,H);face=null;faceAt=-Infinity;initSound()};$('flip').onclick=()=>{facing=facing==='user'?'environment':'user';start()};$('help').onclick=()=>$('manual').showModal();$('closeHelp').onclick=()=>$('manual').close();
$('capture').onclick=()=>{if(!live)return;canvas.toBlob(b=>{if(!b)return;photoBlob=b;if(photoURL)URL.revokeObjectURL(photoURL);photoURL=URL.createObjectURL(b);$('picture').src=photoURL;$('photo').showModal()},'image/jpeg',.94);$('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),60)};
$('closePhoto').onclick=()=>$('photo').close();$('savePhoto').onclick=async()=>{if(!photoBlob)return;const file=new File([photoBlob],'popcorn.jpg',{type:'image/jpeg'});if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}}const a=document.createElement('a');a.href=photoURL;a.download='popcorn.jpg';a.click()};
addEventListener('pagehide',()=>stream?.getTracks().forEach(t=>t.stop()));
