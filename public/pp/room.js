var RMH=3.9,RMD=RMH-3,PETX=[];/* 재승 11/24: 블렌더 몸 + 새 옷 13개(C_키). tmp/blender/*.py → pea_body_clothes.glb → 가중치·그늘색 1바이트로 줄임(shrinkGLB). ?oldbody 면 예전 몸, ?bare 면 맨몸 */
/* 재승 11/25: 용량 줄이기. 몸·옷 GLB를 위치·UV 16비트, 노멀 8비트로 줄이고 gzip → 브라우저에서 풀어서 원래 GLB로 되돌림 */
window.BODYGLB=1;
window.gunzipB64=async function(b64){const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);
 return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()};
window.unpackBody=function(ab){const dv=new DataView(ab),ml=dv.getUint32(0,true),meta=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,4,ml)));
 const out=new Uint8Array(meta.t),rest=new Uint8Array(ab,4+ml,meta.r);let rp=0,op=0,sp=4+ml+meta.r;
 for(const g of meta.g){const len=g.o-op;out.set(rest.subarray(rp,rp+len),op);rp+=len;op=g.o;const N=g.n,C=g.c,f=new Float32Array(N*C);
  if(g.k==='n'){const s=new Int8Array(ab,sp,N*3);sp+=N*3;for(let i=0;i<N;i++){const x=s[i],y=s[N+i],z=s[2*N+i],l=Math.hypot(x,y,z)||1;f[i*3]=x/l;f[i*3+1]=y/l;f[i*3+2]=z/l}}
  else{const by=N*C*2,s=new Uint16Array(ab.slice(sp,sp+by));sp+=by;for(let c=0;c<C;c++){let v=0;const mn=g.mn[c],sc=(g.mx[c]-mn)/65535;for(let i=0;i<N;i++){v=(v+s[c*N+i])&65535;f[i*C+c]=mn+v*sc}}}
  out.set(new Uint8Array(f.buffer),op);op+=f.byteLength}
 out.set(rest.subarray(rp),op);return out.buffer};
window.BODYBUF_P=gunzipB64(window.BODYGZ).then(unpackBody);
'use strict';
/* knock 3D 방 실험실 - 엔진, 가구 모델, 아바타
   가구 모델: Kenney Furniture Kit (CC0, kenney.nl) / 렌더러: three.js r147 (MIT) */
const $=(s,p)=>(p||document).querySelector(s),$$=(s,p)=>[...(p||document).querySelectorAll(s)];
const PI=Math.PI,V3=THREE.Vector3,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const C=h=>new THREE.Color(h).convertSRGBToLinear();
const mat=(h,o)=>new THREE.MeshStandardMaterial(Object.assign({color:C(h),roughness:.82,metalness:0},o||{}));
/* 저사양 대응: LOWP=1 이면 둥근 도형 면 수를 줄이고, NOSHAD=1 이면 그림자를 안 드리움 (광장에 사람 많을 때) */
let LOWP=0,NOSHAD=0;
function mesh(geo,m,x,y,z,p){const o=new THREE.Mesh(geo,(typeof m==='string')?mat(m):m);o.position.set(x||0,y||0,z||0);o.castShadow=!NOSHAD;o.receiveShadow=!NOSHAD;if(p)p.add(o);return o}
const G={box:(w,h,d,r)=>r?new THREE.RoundedBoxGeometry(w,h,d,LOWP?1:3,Math.min(r,w/2,h/2,d/2)):new THREE.BoxGeometry(w,h,d),
 sph:(r,ps,pl,ts,tl)=>new THREE.SphereGeometry(r,LOWP?14:32,LOWP?10:22,ps||0,pl===undefined?PI*2:pl,ts||0,tl===undefined?PI:tl),
 cyl:(a,b,h,open,ts,tl)=>new THREE.CylinderGeometry(a,b,h,LOWP?12:32,1,!!open,ts||0,tl===undefined?PI*2:tl),
 cap:(r,l)=>new THREE.CapsuleGeometry(r,Math.max(.001,l),LOWP?3:6,LOWP?8:16),
 tor:(r,t,arc)=>new THREE.TorusGeometry(r,t,LOWP?6:10,LOWP?14:28,arc===undefined?PI*2:arc)};
function ctex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t}

/* ---------- renderer / camera ---------- */
const cv=$('#cv');
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
R.outputEncoding=THREE.sRGBEncoding;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
const S=new THREE.Scene();
const cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,400);
S.add(new THREE.HemisphereLight(0xffffff,0xf0e6d6,.66));
const sun=new THREE.DirectionalLight(0xffffff,.52);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0005;sun.shadow.normalBias=.035;S.add(sun);S.add(sun.target);
/* 재승 11/22: 광장·골목·나들이 카메라 높이. 원래 1.75(약 48도) → 1.3(약 39도, 덜 위에서 내려다봄). 숫자가 작을수록 눕혀서 봄 */
const SQ_TILT=1.3;
const DIRS={iso:new V3(1,.82,1).normalize(),front:new V3(.36,.2,1).normalize(),sq:new V3(1,SQ_TILT,1.25).normalize()};
const vw={tx:0,ty:1.1,tz:0,hw:4.8,hh:5.2,sh:.16,sb:8,dir:'iso'},vt=Object.assign({},vw);
function setView(o,snap){Object.assign(vt,o);if(snap||vt.dir!==vw.dir)Object.assign(vw,vt)}
/* 방 확대 (12/4 테스터 피드백): 방·친구 방에서 두 손가락/휠/버튼으로 확대, 확대 중엔 끌어서 이동 */
let RZ=1,RPX=0,RPZ=0;function rzOn(){return view==='room'||view==='friend'}
function applyCam(){const w=cv.clientWidth||1,h=cv.clientHeight||1,a=w/h,rz=rzOn()?RZ:1,hw=Math.max(vw.hw,vw.hh*a)/rz,hh=hw/a,d=DIRS[vw.dir],ox=rzOn()?RPX:0,oz=rzOn()?RPZ:0;
 cam.left=-hw;cam.right=hw;cam.top=hh;cam.bottom=-hh;cam.updateProjectionMatrix();
 cam.position.set(vw.tx+ox+d.x*90,vw.ty+d.y*90,vw.tz+oz+d.z*90);cam.lookAt(vw.tx+ox,vw.ty,vw.tz+oz);cam.translateY(-(window.ppSh?ppSh(vw.sh,w,h,hw):vw.sh)*hh);cam.updateMatrixWorld();
 sun.position.set(vw.tx+7,vw.ty+13,vw.tz+4.5);sun.target.position.set(vw.tx,vw.ty,vw.tz);
 const sc=sun.shadow.camera;if(sc.right!==vw.sb){sc.left=-vw.sb;sc.right=vw.sb;sc.top=vw.sb;sc.bottom=-vw.sb;sc.near=1;sc.far=70;sc.updateProjectionMatrix()}}
/* 화질 단계 (자동): 2 = 기본, 1 = 해상도 1.5배·그림자 1024, 0 = 해상도 1배·그림자 끔. 프레임이 계속 42 아래면 한 단계씩 내림 */
let QUAL=2;const QPR=()=>QUAL>=2?2:QUAL===1?1.5:1;
function setQual(q){QUAL=Math.max(0,Math.min(2,q));if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}const ms=QUAL>=2?2048:1024;sun.shadow.mapSize.set(ms,ms);sun.castShadow=QUAL>0;resize()}
function resize(){R.setPixelRatio(Math.min(QPR(),window.devicePixelRatio||1));R.setSize(cv.clientWidth,cv.clientHeight,false)}
addEventListener('resize',resize);

/* ---------- labels ---------- */
const LB=[];
function label(cls,txt,get,dy){const el=document.createElement('div');el.className='tag '+cls;el.textContent=txt;$('#lbl').appendChild(el);const o={el,get,dy:dy||0,z:cls==='zone'};LB.push(o);return o}
function clearLabels(){LB.splice(0).forEach(o=>o.el.remove())}
const _v=new V3();
function proj(p){_v.copy(p).project(cam);return [(_v.x+1)/2*cv.clientWidth,(1-_v.y)/2*cv.clientHeight]}
function updLabels(){for(const o of LB){const p=o.get();if(!p){o.el.style.display='none';continue}o.el.style.display='';const q=proj(p);if(o.z){const W=cv.clientWidth,hw=o.hw||(o.hw=o.el.offsetWidth/2+8);if(q[0]>-110&&q[0]<W+110)q[0]=Math.max(hw,Math.min(W-hw,q[0]))}o.el.style.transform='translate('+q[0].toFixed(1)+'px,'+(q[1]+o.dy).toFixed(1)+'px) translate(-50%,-50%)';if(!o.bw||(o.bn=(o.bn||0)+1)%90===0){o.bw=o.el.offsetWidth/2;o.bh=o.el.offsetHeight/2}o.px=q[0];o.py=q[1]+o.dy;o.sh=1}
 for(const z of LB){if(!z.z||!z.sh)continue;let hit=false;for(const n of LB){if(n.z||!n.sh||!n.bw)continue;if(Math.abs(z.px-n.px)<z.bw+n.bw-2&&Math.abs(z.py-n.py)<z.bh+n.bh-1){hit=true;break}}if(z.fd!==hit){z.fd=hit;z.el.style.opacity=hit?'.16':''}}
 for(const o of LB)o.sh=0}

/* ---------- furniture models ---------- */
const MD={},FAB=['#8fa98a','#ece3cf','#d98f6c','#5d6b7a','#2f2d2b','#e6b8b0','#e8c65a','#7aa7c7','#b79ad6','#fbfaf5'];
const MSCALE={chairCushion:1.6,chairRounded:1.6,chairDesk:1.15,benchCushion:1.45,stoolBar:1.15,plantSmall1:1.9,plantSmall2:1.9,plantSmall3:1.9,trashcan:.62,books:1.35,lampRoundTable:1.1,pillow:1.05,cabinetBedDrawerTable:1.15};
const RECOL={plant:'#6aa86a',wood:'#dcaa76',woodDark:'#b9895b',lamp:'#fff1c9',metal:'#cdd6d8',carpetWhite:'#fbfaf5',_defaultMat:'#f6f3ec',metalLight:'#f4f6f3'};
const SURF={bedSingle:.56,bedDouble:.56,loungeSofa:.43,loungeSofaLong:.43,loungeChair:.43,loungeDesignSofa:.46,loungeDesignChair:.46,chairCushion:.47,chairRounded:.47,chairDesk:.36,benchCushion:.47,stoolBar:1};
function b2a(b){if(b instanceof ArrayBuffer)return b;const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer}
async function loadModels(onp,only){if(window.MODELS_P)await window.MODELS_P;const L=new THREE.GLTFLoader(),ks=(only||Object.keys(MODELS)).filter(k=>!MD[k]);let n=0;
 for(const k of ks){const sc=await new Promise((res,rej)=>L.parse(b2a(MODELS[k]),'',x=>res(x.scene),rej));
  sc.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;const m=o.material;if(!m.userData.fx){m.userData.fx=1;m.metalness=0;m.roughness=.85;
    if(RECOL[m.name])m.color.copy(C(RECOL[m.name]));else m.color.convertSRGBToLinear();
    if(m.name==='lamp'){m.emissive=C('#ffe7a0');m.emissiveIntensity=.4}
    if(m.name==='glass'){m.transparent=true;m.opacity=.5}}}});
  MD[k]=sc;onp&&onp(++n/ks.length);if(n%8===0)await new Promise(r=>setTimeout(r,0))}}
function setFab(p,i){p.userData.fab=i;p.traverse(o=>{if(o.isMesh&&o.material.userData.fabk){const c=C(FAB[i]);if(o.material.userData.fabk===2)c.multiplyScalar(.74);o.material.color.copy(c)}})}
function inst(k,fab){const g=MD[k].clone(true);g.scale.setScalar(2.2*(MSCALE[k]||1));let fb=false;
 g.traverse(o=>{if(o.isMesh&&/^carpet(Blue|Darker)?$/.test(o.material.name)){const dk=o.material.name==='carpetDarker';o.material=o.material.clone();o.material.userData.fabk=dk?2:1;fb=true}});
 const bx=new THREE.Box3().setFromObject(g),sz=bx.getSize(new V3()),c=bx.getCenter(new V3());g.position.set(-c.x,-bx.min.y,-c.z);
 const p=new THREE.Group();p.add(g);p.userData={k:k,sz:sz,fabable:fb};if(fb)setFab(p,fab==null?0:fab);return p}
MD.mirrorStand=(function(){const g=new THREE.Group(),wd=new THREE.MeshStandardMaterial({color:C(RECOL.wood),roughness:.85,metalness:0});wd.name='wood';wd.userData.fx=1;
 const gl=new THREE.MeshBasicMaterial({map:ctex(64,128,(x,W,H)=>{const gr=x.createLinearGradient(0,0,W,H);gr.addColorStop(0,'#f3f7f8');gr.addColorStop(.45,'#d3e1e6');gr.addColorStop(.56,'#e7eff1');gr.addColorStop(1,'#cddce1');x.fillStyle=gr;x.fillRect(0,0,W,H);x.strokeStyle='rgba(255,255,255,.8)';x.lineWidth=5;x.lineCap='round';x.beginPath();x.moveTo(W*.2,H*.13);x.lineTo(W*.6,H*.04);x.moveTo(W*.2,H*.2);x.lineTo(W*.42,H*.15);x.stroke()})});gl.userData.fabk=3;/* fabk: 색 고르기가 유리까지 칠하지 않게 */
 const bx=(w,h,d,x,y,z,q)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wd);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;q.add(o);return o};
 const m=new THREE.Group();m.rotation.x=-.13;g.add(m);bx(.27,.7,.022,0,.365,0,m);const pl=new THREE.Mesh(new THREE.PlaneGeometry(.226,.656),gl);pl.position.set(0,.365,.0122);m.add(pl);
 bx(.022,.64,.02,0,.31,-.12,g).rotation.x=.17;bx(.2,.018,.022,0,.011,-.172,g);return g})();

/* ---------- thumbnails (second small renderer) ---------- */
const TR=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});TR.setPixelRatio(1);TR.setSize(176,176);TR.outputEncoding=THREE.sRGBEncoding;
const TS=new THREE.Scene();TS.add(new THREE.HemisphereLight(0xffffff,0xf0e6d6,.74));
{const l=new THREE.DirectionalLight(0xffffff,.46);l.position.set(7,13,4.5);TS.add(l)}
const TC=new THREE.OrthographicCamera(-1,1,1,-1,.1,200);
function thumb(o,dir,box){TS.add(o);o.updateMatrixWorld(true);const b=box||new THREE.Box3().setFromObject(o),c=b.getCenter(new V3()),r=b.getSize(new V3()).length()/2*1.04;
 TC.left=-r;TC.right=r;TC.top=r;TC.bottom=-r;TC.updateProjectionMatrix();TC.position.copy(c).addScaledVector(DIRS[dir||'iso'],60);TC.lookAt(c);
 TR.render(TS,TC);TS.remove(o);return TR.domElement.toDataURL('image/png')}

/* ---------- avatar ---------- */
const SKIN=['#f8dcc8','#f0c6a6','#dba77f','#b07a56','#7d543a'];
const HAIRC=['#2b2622','#5b3a29','#a8703f','#d9b36c','#ebe6dc','#c75b5b','#5f7fa8','#8fa98a'];
const CLOTH=['#f4f1ea','#2f2d2b','#8fa98a','#d98f6c','#5d6b7a','#e8c65a','#e6b8b0','#7aa7c7','#b79ad6','#c9463d'];
const OPT={face:[['dot','기본'],['smile','방긋'],['sleepy','졸림'],['big','초롱']],
 hair:[['bob','단발'],['short','숏컷'],['long','긴 머리'],['bun','똥머리'],['twin','양갈래'],['curly','뽀글'],['none','민머리']],
 top:[['tee','티셔츠'],['stripe','스트라이프'],['hood','후드'],['shirt','셔츠'],['sleeveless','민소매'],['dress','원피스']],
 bot:[['pants','긴바지'],['wide','와이드'],['shorts','반바지'],['skirt','치마']],
 shoe:[['sneaker','스니커즈'],['boot','부츠'],['slipper','슬리퍼']],
 acc:[['none','없음'],['glasses','안경'],['beanie','비니'],['cap','캡모자'],['headphone','헤드폰'],['sprout','새싹'],['bunny','토끼 귀'],['star','별 핀'],['crown','왕관']]};
const Z4=[0,0,0,0];
const POSES={stand:{hy:.74,legs:Z4,arms:[0,.09,0,0,.09,0]},
 coffee:{hy:.74,legs:Z4,arms:[0,.09,0,-.95,.05,-1.35],prop:'cup'},
 phone:{hy:.74,legs:Z4,arms:[0,.09,0,-.75,0,-1.2],hx:.26,prop:'phone'},
 happy:{hy:.74,legs:Z4,arms:[0,2.55,0,0,2.55,0]},
 sitF:{hy:.085,legs:[-1.5,0,-1.5,0],arms:[.3,.14,0,.3,.14,0],lean:-.14},
 workF:{hy:.085,legs:[-1.5,0,-1.5,0],arms:[-.7,0,-.8,-.7,0,-.8],hx:.22,prop:'laptop'},
 sitC:{hy:0,legs:[-1.5,1.45,-1.5,1.45],arms:[-.3,.07,-.35,-.3,.07,-.35]},
 workC:{hy:0,legs:[-1.5,1.45,-1.5,1.45],arms:[-.7,0,-.8,-.7,0,-.8],hx:.22,prop:'laptop'},
 sleep:{hy:.74,legs:Z4,arms:[0,.22,0,0,.22,0],rx:-PI/2,y0:.14},
 fishC:{hy:0,legs:[-1.5,1.45,-1.5,1.45],arms:[-1.05,.12,-.25,-1.05,.12,-.25],lean:.06},
 drinkC:{hy:0,legs:[-1.5,1.45,-1.5,1.45],arms:[-.3,.07,-.35,-.95,.05,-1.35],prop:'cup'},
 /* 나들이(계절 장소) 자세. hy<.55 는 골반 높이 그대로 (짧은 다리 보정 없음) */
 ski:{hy:.29,legs:[-.6,1.0,-.6,1.0],arms:[-.6,.22,-.55,-.6,.22,-.55],lean:.26,prop:'poles'},
 sled:{hy:.085,legs:[-1.4,.3,-1.4,.3],arms:[-.95,.16,-.35,-.95,.16,-.35],lean:-.06,y0:.13},
 float:{hy:.085,legs:[-1.15,.95,-1.15,.95],arms:[-.1,1.05,-.4,-.1,1.05,-.4],lean:-.22,y0:.05},
 lounge:{hy:.085,legs:[-1.5,0,-1.5,0],arms:[.15,.42,-.2,.15,.42,-.2],lean:-.9,hx:.42},
 kneel:{hy:.21,legs:[0,1.62,0,1.62],arms:[-.9,.12,-.6,-.9,.12,-.6],lean:.12},
 sitM:{hy:.085,legs:[-1.5,.3,-1.5,.3],arms:[.3,.14,0,.3,.14,0],lean:-.08},
 sitCup:{hy:.085,legs:[-1.5,.3,-1.5,.3],arms:[.3,.14,0,-.95,.05,-1.35],lean:-.08,prop:'cup'},
 photo:{hy:.74,legs:Z4,arms:[-1.25,-.2,-1.0,-1.25,-.2,-1.0],hx:.05,prop:'phone'},
 kite:{hy:.74,legs:Z4,arms:[-.3,.1,-.3,-2.5,.15,-.2],hx:-.35},
 jump:{hy:.74,legs:[-.7,1.2,-.7,1.2],arms:[0,2.6,0,0,2.6,0]},
 dive:{hy:.74,legs:Z4,arms:[0,2.95,0,0,2.95,0],rx:1.25,y0:.2}};
const AVS=[],AS=1.25;
/* 몸 비율 (재승 결정 2026-11-15: 동숲처럼 짧고 귀엽게, 비율만. 약 2등신)
   leg 다리 길이, body 몸통 길이, arm 팔 길이, head 머리 크기 (원래 = 1). CB=null 이면 예전 피규어 비율. */
let CB={leg:.4,body:.58,arm:.6,head:1.03,wide:.86};/* 재승 11/24: 짧뚱 (건우 요청, 재승 OK). 그 전: leg .6 body .66 arm .68 *//* 재승 11/24: 하체 길게·상체 짧게 (원래 leg .46 body .74 arm .72) */
// 그룹 안 도형을 세로로만 줄인다 (자식 그룹은 위치만 당기고, deep 이면 안쪽 도형도 줄임)
function shrinkY(g,k,deep){g.children.slice().forEach(c=>{c.position.y*=k;if(c.isMesh)c.scale.y*=k;else if(deep&&deep(c))shrinkY(c,k,deep)})}
function chibi(A){if(!CB)return;const legs=[A.legL,A.legR],arms=[A.armL,A.armR];
 // 다리: 허벅지·종아리만 짧게, 신발 모양은 그대로
 legs.forEach(l=>shrinkY(l.p,CB.leg,c=>c===l.knee));
 // 치마·원피스·골반도 다리 길이에 맞춰
 A.hip.children.forEach(c=>{if(c.isMesh){c.position.y*=CB.leg+.12;c.scale.y*=CB.leg+.12}});
 // 몸통: 팔·머리는 위치만 내리고, 팔은 따로 줄임
 shrinkY(A.up,CB.body,null);arms.forEach(a=>shrinkY(a.p,CB.arm,c=>c===a.el));
 // 팔다리 이음새 (건우 11/16: 무릎·팔꿈치가 풍선 두 개 이어 붙인 것 같음)
 // 줄어든 캡슐(끝이 납작한 풍선) → 같은 굵기 원통으로 바꾸고, 아래 마디 위쪽에 같은 굵기 관절 공을 붙여 한 줄로 이어 보이게
 const pipe=(grp,joint)=>grp.children.slice().forEach(m=>{if(!m.isMesh)return;const gt=m.geometry.type;
  if(gt==='SphereGeometry'&&Math.abs(m.position.y)<.02){m.scale.y=m.scale.x;return}
  if(gt==='SphereGeometry'&&m.scale.y<.99&&!joint){return}
  if(gt!=='CapsuleGeometry')return;const gp=m.geometry.parameters,r=gp.radius,l=gp.length!=null?gp.length:gp.height,h=(l+2*r)*m.scale.y;
  m.geometry=new THREE.CylinderGeometry(r,r,h,LOWP?10:20);m.scale.y=1;
  if(joint){const s=new THREE.Mesh(G.sph(r),m.material);s.position.set(m.position.x,m.position.y+h/2,m.position.z);s.castShadow=m.castShadow;s.receiveShadow=m.receiveShadow;grp.add(s)}});
 legs.forEach(l=>{pipe(l.p,false);pipe(l.knee,true)});
 arms.forEach(a=>{pipe(a.p,false);pipe(a.el,true);a.el.children.forEach(m=>{if(m.isMesh&&m.geometry.type==='SphereGeometry'&&m.position.y<-.05)m.scale.y=m.scale.x})});
 A.head.scale.setScalar(CB.head);
 // 몸 폭: 몸통·팔을 옆으로 좁히고(머리는 그대로), 다리 간격·골반도 조금
 if(CB.wide&&CB.wide!==1){const W=CB.wide;A.up.scale.x*=W;A.head.scale.x/=W;legs.forEach(l=>l.p.position.x*=(1+W)/2);A.hip.children.forEach(c=>{if(c.isMesh)c.scale.x*=(1+W)/2})}
 // 머리카락: 머리가 커지고 몸이 짧아져서 긴 머리가 바닥까지 내려옴 → 어깨 아래 부분만 절반으로 접는다 (머리 단위 좌표)
 const T0=-.22,KC=.48,bx=new THREE.Box3(),g=y=>y>T0?y:T0+(y-T0)*KC;
 A.head.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(A.head.matrixWorld).invert();
 A.head.children.forEach(m=>{if(!m.isMesh||!m.geometry)return;m.geometry.computeBoundingBox();bx.copy(m.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld));
  if(bx.min.y>=T0)return;const lo=bx.min.y,hi=bx.max.y,nlo=g(lo),nhi=g(hi),f=hi-lo>1e-4?(nhi-nlo)/(hi-lo):1;
  m.scale.y*=f;m.position.y=nlo+(m.position.y-lo)*f})}
function hipY(hy){if(!CB)return hy;const k=Math.max(0,Math.min(1,(hy-.55)/.19));return hy-.74*(1-CB.leg)*k}
function Avatar(look){const A=this;A.g=new THREE.Group();A.g.userData.kind='av';A.g.scale.setScalar(AS);A.g.userData.av=A;A.look=normLook(Object.assign({},look));A.pose='stand';A.seatH=.45;A.t0=Math.random()*20;A.poke=0;A.walk=null;A.yawT=PI/4;
 A.s={hy:.74,l:[0,0,0,0],a:[0,.09,0,0,.09,0],hx:0,rx:0,lean:0,y0:0};A.build();AVS.push(A)}
Avatar.prototype.dispose=function(){const i=AVS.indexOf(this);if(i>=0)AVS.splice(i,1);this.g.parent&&this.g.parent.remove(this.g)};
Avatar.prototype.setLook=function(l){Object.assign(this.look,l);normLook(this.look);this.rebuild()};
/* 화면에서 뺀 것을 그래픽 메모리에서도 푼다. 빼기만 하면 옷·벽지·장식을 바꿀 때마다 쌓여 휴대폰에서 3D가 끊긴다 */
function freeG(o){if(window.ppFree)ppFree(o)}
Avatar.prototype.rebuild=function(){const old=new THREE.Group();this.g.children.slice().forEach(c=>old.add(c));this.build();freeG(old)};
Avatar.prototype.setPose=function(p,seatH){const A=this,was=A.pose;A.pose=POSES[p]?p:'stand';if(seatH!=null)A.seatH=seatH;A.walk=null;if((was==='sleep')!==(A.pose==='sleep'))A.rebuild();else A.setProp()};
Avatar.prototype.snap=function(){const A=this,P=POSES[A.pose],s=A.s;s.hy=(A.pose==='sitC'||A.pose==='workC')?A.seatH+.08:P.hy;s.l=P.legs.slice();s.a=P.arms.slice();s.hx=P.hx||0;s.rx=P.rx||0;s.lean=P.lean||0;s.y0=P.y0||0;A.g.rotation.y=A.yawT};
Avatar.prototype.walkTo=function(x,z,done){this.walk={x:x,z:z,done:done}};
Avatar.prototype.headPos=function(dy){const p=new V3(0,CB?.75*CB.body+.03+.25*(CB.head-1):.78,0);this.hip.localToWorld(p);p.y+=dy||0;return p};
Avatar.prototype.setProp=function(){const A=this;if(A.prop&&A.prop.parent)A.prop.parent.remove(A.prop);A.prop=null;if(A.prop2&&A.prop2.parent)A.prop2.parent.remove(A.prop2);A.prop2=null;const P=POSES[A.pose];if(!P||!P.prop)return;if(P.prop==='laptop'&&A.noLaptop)return;const g=new THREE.Group(),sum=P.arms[3]+P.arms[5];
 if(P.prop==='cup'){mesh(G.cyl(.046,.036,.105),'#fbfaf5',0,0,0,g);mesh(G.cyl(.048,.048,.016),'#8a5a3c',0,.058,0,g);g.position.set(0,-.25,.045);g.rotation.x=-sum;A.armR.el.add(g)}
 else if(P.prop==='poles'){[A.armL,A.armR].forEach((ar,i)=>{const q=new THREE.Group();mesh(G.cyl(.012,.012,.72),'#5d6b7a',0,-.36,0,q);mesh(G.cyl(.04,.04,.012),'#2f2d2b',0,-.62,0,q);q.position.set(0,-.17,.02);q.rotation.x=-(P.arms[i*3]+P.arms[i*3+2])+.35;ar.el.add(q);if(i)A.prop2=q;else A.prop=q});return}
 else if(P.prop==='phone'){mesh(G.box(.075,.15,.014,.006),'#2f2d2b',0,0,0,g);g.position.set(0,-.27,.05);g.rotation.x=-sum-.5;A.armR.el.add(g)}
 else{const l=inst('laptop');l.scale.setScalar(.78);l.rotation.y=PI;g.add(l);g.position.set(0,.07,.33);A.hip.add(g)}
 A.prop=g};
/* ---------- 패션 · 헤어 목록 (재승 쪽 추가, 2026-11-14) ----------
   헤어 28 · 상의 33 · 하의 32 · 아우터(걸쳐 입기) 33. 전부 도형 + 캔버스 무늬로 코드에서 만든다.
   기존 저장값(bob, tee, pants ...)은 그대로 쓸 수 있게 키를 유지했다.
   나중에 퀘스트/잠금으로 열 아이템은 각 항목에 q:'조건' 을 붙이면 됨 (지금은 전부 열림). */
CLOTH.push('#c49a6c','#8a8f5c','#7c2f3a','#4f6d92','#e9d8b4','#a7c4a0');
const shade=(hex,k)=>{const c=new THREE.Color(hex);return k<0?c.lerp(new THREE.Color('#000'),-k):c.lerp(new THREE.Color('#fff'),k)},hexOf=c=>'#'+c.getHexString();
const lum=hex=>{const c=new THREE.Color(hex);return .299*c.r+.587*c.g+.114*c.b};
const ink2=hex=>lum(hex)>.62?'#2f2d2b':'#fbfaf5';
const PTX={};
function patTex(base,pat,rep){const key=base+pat+(rep||1);if(PTX[key])return PTX[key];
 const t=ctex(128,128,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);const dk=hexOf(shade(base,-.28)),lt=hexOf(shade(base,.45)),cn=ink2(base);
  const R=(n)=>{let s=n*9301+49297;return()=>((s=(s*9301+49297)%233280)/233280)};
  switch(pat){
   case 'stripe':x.fillStyle=cn;for(let i=0;i<8;i++)x.fillRect(0,i*16+5,w,6);break;
   case 'border':x.fillStyle=cn;for(let i=0;i<4;i++)x.fillRect(0,i*32+8,w,14);break;
   case 'check':x.globalAlpha=.45;x.fillStyle=cn;for(let i=0;i<8;i++){x.fillRect(i*16,0,8,h);x.fillRect(0,i*16,w,8)}break;
   case 'tartan':x.globalAlpha=.35;x.fillStyle=dk;for(let i=0;i<4;i++){x.fillRect(i*32,0,14,h);x.fillRect(0,i*32,w,14)}x.globalAlpha=.8;x.fillStyle='#e8c65a';for(let i=0;i<4;i++){x.fillRect(i*32+22,0,2,h);x.fillRect(0,i*32+22,w,2)}break;
   case 'dot':x.fillStyle=cn;for(let i=0;i<6;i++)for(let j=0;j<6;j++){x.beginPath();x.arc(i*22+(j%2)*11+6,j*22+6,4,0,7);x.fill()}break;
   case 'rib':x.fillStyle=dk;x.globalAlpha=.35;for(let i=0;i<w;i+=6)x.fillRect(i,0,2,h);break;
   case 'cord':x.fillStyle=dk;x.globalAlpha=.45;for(let i=0;i<w;i+=8)x.fillRect(i,0,3,h);break;
   case 'pleat':x.fillStyle=dk;x.globalAlpha=.4;for(let i=0;i<w;i+=16){const g=x.createLinearGradient(i,0,i+16,0);g.addColorStop(0,'rgba(0,0,0,.35)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(i,0,16,h)}break;
   case 'jersey':{const r=R(21);for(let i=0;i<1400;i++){x.globalAlpha=.07;x.fillStyle=r()>.5?lt:dk;x.fillRect(r()*w,r()*h,1.2,1.2)}x.globalAlpha=.05;x.fillStyle=dk;for(let j=0;j<h;j+=3)x.fillRect(0,j,w,1)}break;
   case 'twill':{const r=R(23);x.globalAlpha=.28;x.strokeStyle=lt;x.lineWidth=1.2;for(let i=-h;i<w;i+=3.2){x.beginPath();x.moveTo(i,0);x.lineTo(i+h*.55,h);x.stroke()}x.globalAlpha=.16;x.strokeStyle=dk;for(let i=-h+1.6;i<w;i+=3.2){x.beginPath();x.moveTo(i,0);x.lineTo(i+h*.55,h);x.stroke()}for(let i=0;i<18;i++){x.globalAlpha=.06;x.fillStyle=lt;x.fillRect(r()*w,0,1+r()*3,h)}x.globalAlpha=.12;x.fillStyle='#fff';for(let i=0;i<220;i++)x.fillRect(r()*w,r()*h,1,1)}break;
   case 'denim':{const r=R(3);x.globalAlpha=.25;x.strokeStyle=lt;for(let i=-h;i<w;i+=4){x.beginPath();x.moveTo(i,0);x.lineTo(i+h,h);x.stroke()}x.globalAlpha=.15;x.fillStyle='#fff';for(let i=0;i<300;i++)x.fillRect(r()*w,r()*h,1.5,1.5)}break;
   case 'tweed':{const r=R(7);const cs=[lt,dk,'#e8c65a','#e6b8b0'];for(let i=0;i<900;i++){x.fillStyle=cs[(r()*4)|0];x.globalAlpha=.6;x.fillRect(r()*w,r()*h,2,2)}}break;
   case 'boa':{const r=R(5);for(let i=0;i<500;i++){x.fillStyle=r()>.5?lt:hexOf(shade(base,-.1));x.beginPath();x.arc(r()*w,r()*h,2.5,0,7);x.fill()}}break;
   case 'camo':{const r=R(11);const cs=[dk,lt,hexOf(shade(base,-.12))];for(let i=0;i<26;i++){x.fillStyle=cs[i%3];x.beginPath();x.ellipse(r()*w,r()*h,8+r()*14,5+r()*9,r()*3,0,7);x.fill()}}break;
   case 'tiedye':{const cs=['#e6b8b0','#b79ad6','#7aa7c7','#e8c65a','#a7c4a0'];for(let i=10;i>0;i--){x.fillStyle=cs[i%5];x.beginPath();x.arc(64,64,i*9,0,7);x.fill()}}break;
   case 'argyle':x.fillStyle=dk;for(let i=0;i<4;i++)for(let j=0;j<2;j++){x.beginPath();x.moveTo(i*32+16,j*64);x.lineTo(i*32+32,j*64+32);x.lineTo(i*32+16,j*64+64);x.lineTo(i*32,j*64+32);x.fill()}break;
   case 'floral':{const r=R(13);for(let i=0;i<14;i++){const cx=r()*w,cy=r()*h;x.fillStyle=['#fbfaf5','#e6b8b0','#e8c65a'][i%3];for(let k=0;k<5;k++){x.beginPath();x.arc(cx+Math.cos(k*1.26)*4,cy+Math.sin(k*1.26)*4,3,0,7);x.fill()}x.fillStyle='#e8c65a';x.beginPath();x.arc(cx,cy,2,0,7);x.fill()}}break;
   case 'heart':x.fillStyle=cn==='#2f2d2b'?'#d9665b':'#f3c0bb';for(let i=0;i<4;i++)for(let j=0;j<4;j++){const cx=i*32+(j%2)*16+8,cy=j*32+10;x.beginPath();x.arc(cx-3,cy,4,0,7);x.arc(cx+3,cy,4,0,7);x.moveTo(cx-7,cy+1);x.lineTo(cx,cy+9);x.lineTo(cx+7,cy+1);x.fill()}break;
   case 'star':x.fillStyle=cn;for(let i=0;i<4;i++)for(let j=0;j<4;j++){const cx=i*32+(j%2)*16+8,cy=j*32+10;x.beginPath();for(let k=0;k<10;k++){const a=k*PI/5-PI/2,rr=k%2?2.5:6;x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.fill()}break;
   case 'leopard':{const r=R(17);for(let i=0;i<30;i++){const cx=r()*w,cy=r()*h;x.fillStyle=dk;x.beginPath();x.ellipse(cx,cy,6,4,r()*3,0,7);x.fill();x.fillStyle=hexOf(shade(base,-.08));x.beginPath();x.ellipse(cx,cy,3,2,0,0,7);x.fill()}}break;
  }});
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep||2,rep||2);return PTX[key]=t}
function clothMat(hex,pat,o){o=o||{};const b={roughness:o.leather?.35:(o.roughness||.82),metalness:o.leather?.08:0};if(!pat||pat==='solid')return mat(hex,b);return new THREE.MeshStandardMaterial(Object.assign(b,{map:patTex(hex,pat,o.rep)}))}
// 가슴 프린트 (그림 한 장을 앞판에 붙임)
function printTex(kind,base){return ctex(128,128,(x,w,h)=>{x.clearRect(0,0,w,h);const cn=ink2(base);x.textAlign='center';x.textBaseline='middle';
 if(kind==='logo'){x.fillStyle=cn;x.font='900 40px sans-serif';x.save();x.translate(64,64);x.rotate(-.12);x.fillText('peapod',0,0);x.restore()}
 else if(kind==='num'){x.fillStyle=cn;x.font='900 64px sans-serif';x.fillText('07',64,70)}
 else if(kind==='smile'){x.fillStyle='#e8c65a';x.beginPath();x.arc(64,64,40,0,7);x.fill();x.fillStyle='#2f2d2b';x.beginPath();x.arc(50,56,5,0,7);x.arc(78,56,5,0,7);x.fill();x.lineWidth=6;x.strokeStyle='#2f2d2b';x.beginPath();x.arc(64,66,22,.3,PI-.3);x.stroke()}
 else if(kind==='heart'){x.fillStyle='#d9665b';x.beginPath();x.arc(48,54,20,0,7);x.arc(80,54,20,0,7);x.moveTo(30,62);x.lineTo(64,100);x.lineTo(98,62);x.fill()}
 else if(kind==='case'){x.fillStyle='#f3e7d6';x.beginPath();if(x.roundRect)x.roundRect(36,10,56,108,14);else x.rect(36,10,56,108);x.fill();x.strokeStyle='#5b3a29';x.lineWidth=4;x.beginPath();x.moveTo(50,104);x.lineTo(50,62);x.arc(64,62,14,PI,0);x.lineTo(78,104);x.stroke();x.fillStyle='#2f2d2b';x.fillRect(58,70,12,12);x.fillStyle='#2f2d2b';x.beginPath();x.arc(48,24,6,0,7);x.fill()}
 else if(kind==='varsity'){x.fillStyle=cn;x.font='900 72px serif';x.fillText('K',64,70)}
 else if(kind==='bear'){x.fillStyle='#8a5a3c';x.beginPath();x.arc(64,70,32,0,7);x.arc(38,40,13,0,7);x.arc(90,40,13,0,7);x.fill();x.fillStyle='#f3e7d6';x.beginPath();x.arc(64,80,13,0,7);x.fill();x.fillStyle='#2f2d2b';x.beginPath();x.arc(52,64,4,0,7);x.arc(76,64,4,0,7);x.arc(64,76,4,0,7);x.fill()}})}
// 헤어 28
const HAIRS=[['bob','단발'],['short','숏컷'],['long','긴 머리'],['bun','똥머리'],['twin','양갈래'],['curly','뽀글'],['none','민머리'],
 ['seethru','시스루뱅 단발'],['cbob','C컬 단발'],['hime','히메컷'],['hush','허쉬컷'],['wolf','울프컷'],['layer','레이어드 장발'],['wave','긴 웨이브'],
 ['pony','포니테일'],['hipony','하이포니'],['sidepony','사이드포니'],['twinbun','양쪽 똥머리'],['halfup','반묶음'],['braid','땋은 머리'],['twinbraid','양갈래 땋기'],
 ['comma','쉼표머리'],['dandy','댄디컷'],['twoblock','투블럭'],['regent','리젠트'],['buzz','버즈컷'],['mullet','멀릿'],['manbun','남자 꽁지머리']];
// 상의 33: [키, 이름, {fit:n|big|tight, sl:s|l|none|puff|q(7부), neck:round|hood|collar|polo|turtle|v|square, pat, print, crop, dress:길이, alt:팔 색}]
/* 재승 11/24: 옷 싹 정리 → 상의 5 · 하의 5 · 신발 3, 아우터·색 고르기 없앰. 블렌더로 새로 만드는 중 */
const TOPS=[['tee','반팔티',{}],['mtm','맨투맨',{fit:'big',sl:'l',neck:'rib'}],['knit','니트',{fit:'big',sl:'l',pat:'rib',neck:'rib'}],['hood','후드티',{fit:'big',sl:'l',neck:'hood'}],['shirt','셔츠',{sl:'l',neck:'collar'}]];
const BOTS=[['jeans','청바지',{k:'pants',pat:'denim'}],['slacks','슬랙스',{k:'pants',crease:1}],['longskirt','롱치마',{k:'skirt',len:.62}],['mini','짧은 치마',{k:'skirt',len:.2}],['shorts','반바지',{k:'shorts'}]];
const OUTS=[['none','없음',{}]];
const SHOES=[['sneaker','스니커즈'],['loafer','구두'],['longboot','롱부츠']];
/* 옷마다 색 하나로 고정 (색 고르기 없음) */
const ITEMC={tee:'#f4f1ea',mtm:'#c9c4bc',knit:'#e9dcc6',hood:'#5d6b7a',shirt:'#dfe7ef',jeans:'#5f7ea3',slacks:'#3f3c3a',longskirt:'#cdb89a',mini:'#2f2d2b',shorts:'#b9aa8a',sneaker:'#f7f5f0',loafer:'#3a2a22',longboot:'#6b4a33'};
/* 예전 옷 → 제일 비슷한 새 옷 (저장된 캐릭터·데모 친구·세트용) */
const OLDTOP={longtee:'mtm',bearmtm:'mtm',border:'mtm',rugby:'mtm',turtle:'knit',vknit:'knit',argyle:'knit',checkshirt:'shirt',denimshirt:'shirt',blouse:'shirt',dottee:'shirt'};
const OLDBOT={pants:'jeans',wide:'slacks',slim:'slacks',widejeans:'jeans',bootcut:'jeans',jogger:'slacks',cargo:'jeans',training:'slacks',parachute:'jeans',cordpants:'slacks',checkpants:'slacks',camo:'jeans',leggings:'slacks',
 bermuda:'shorts',denimshorts:'shorts',cargoshorts:'shorts',sweatshorts:'shorts',bike:'shorts',skirt:'mini',midi:'longskirt',pleats:'mini',tennis:'mini',checkskirt:'mini',denimskirt:'mini',flare:'longskirt',dotskirt:'longskirt',leopard:'mini'};
const OLDDRESS={dress:'mini',floral:'longskirt',longdress:'longskirt',checkdress:'mini'};
function normLook(L){if(!L)return L;if(OLDDRESS[L.top]){L.bot=OLDDRESS[L.top];L.top='tee'}if(!TOPS.some(t=>t[0]===L.top))L.top=OLDTOP[L.top]||'tee';if(!BOTS.some(t=>t[0]===L.bot))L.bot=OLDBOT[L.bot]||'jeans';
 if(!SHOES.some(t=>t[0]===L.shoe))L.shoe=L.shoe==='boot'?'longboot':'sneaker';L.out='none';return L}
const TOPM={},BOTM={},OUTM={};TOPS.forEach(t=>TOPM[t[0]]=t[2]);BOTS.forEach(t=>BOTM[t[0]]=t[2]);OUTS.forEach(t=>OUTM[t[0]]=t[2]);
OPT.hair=HAIRS.map(h=>[h[0],h[1]]);OPT.top=TOPS.map(t=>[t[0],t[1]]);OPT.bot=BOTS.map(t=>[t[0],t[1]]);OPT.out=OUTS.map(t=>[t[0],t[1]]);OPT.shoe=SHOES.map(t=>[t[0],t[1]]);

Avatar.prototype.build=function(){
 const A=this,L=A.look,g=A.g;for(let i=g.children.length-1;i>=0;i--)g.remove(g.children[i]);
 const T=TOPM[L.top]||TOPM.tee,Bt=BOTM[L.bot]||BOTM.pants,O=OUTM[L.out||'none']||{},hasO=L.out&&L.out!=='none';
 const skin=mat(SKIN[L.skin],{roughness:.62}),tc=ITEMC[L.top]||CLOTH[0],bc=ITEMC[L.bot]||CLOTH[0],oc=CLOTH[4];
 const botM=clothMat(bc,Bt.pat,{rep:Bt.pat==='denim'?3:2}),shoeM=mat(ITEMC[L.shoe]||CLOTH[0]),ink=mat('#2b2622',{roughness:.5});
 const topM=clothMat(tc,T.pat),dress=!!T.dress,fit=T.fit||'n',big=fit==='big';
 const root=A.root=new THREE.Group();g.add(root);const hip=A.hip=new THREE.Group();hip.position.y=A.s.hy;root.add(hip);
 {const _b=mesh(G.sph(.1),dress?topM:(Bt.k==='skirt'?botM:botM),0,0,0,hip);_b.scale.set(1.25,.85,.95);_b.userData.base=1}
 /* ---- 하의 + 다리 ---- */
 const k=dress?'none':Bt.k,cov=k==='pants'||k==='tight',bf=Bt.fit||'n';
 const rU=k==='tight'?.058:bf==='wide'?.082:bf==='slim'?.064:.072,rL=k==='tight'?.05:bf==='wide'?.088:bf==='slim'?.054:.062,rB=bf==='flare'?.11:k==='tight'?.046:bf==='wide'?.1:bf==='slim'?.05:.057;
 const mkLeg=sx=>{const p=new THREE.Group();p.position.set(sx*.078,0,0);hip.add(p);const knee=new THREE.Group();knee.position.y=-.36;p.add(knee);
  if(cov){mesh(G.cyl(rU,rU*.9,.37),botM,0,-.18,0,p);mesh(G.sph(rL),botM,0,0,0,knee);mesh(G.cyl(rL,rB,.3),botM,0,-.15,0,knee);
   if(Bt.cuff){const c=mesh(G.cyl(rB*.82,rB*.8,.05),mat(hexOf(shade(bc,-.12))),0,-.29,0,knee)}
   if(Bt.cargo)mesh(G.box(.03,.1,.09,.015),mat(hexOf(shade(bc,-.1))),sx*(rU+.008),-.22,0,p);
   if(Bt.side){mesh(G.box(.012,.36,.02),'#fbfaf5',sx*rU*.98,-.18,0,p);mesh(G.box(.012,.3,.02),'#fbfaf5',sx*rL*.98,-.15,0,knee)}
   if(Bt.crease)mesh(G.box(.006,.62,.006),mat(hexOf(shade(bc,-.25))),0,-.3,rU*.98,p)}
  else{mesh(G.cap(.052,.26),skin,0,-.18,0,p);mesh(G.cap(.047,.22),skin,0,-.15,0,knee);
   if(k==='shorts')mesh(G.cyl(.076,.084,.2),botM,0,-.09,0,p);
   else if(k==='knee'){mesh(G.cyl(bf==='wide'?.084:.077,bf==='wide'?.092:.082,.34),botM,0,-.17,0,p);if(Bt.cargo)mesh(G.box(.03,.09,.08,.015),mat(hexOf(shade(bc,-.1))),sx*.085,-.2,0,p)}
   else if(k==='bike')mesh(G.cyl(.058,.056,.26),botM,0,-.13,0,p);
   if(k==='shorts'&&Bt.side)mesh(G.box(.012,.18,.02),'#fbfaf5',sx*.08,-.09,0,p)}
  const s=new THREE.Group();s.position.y=-.34;knee.add(s);
  if(L.shoe==='slipper'){mesh(G.box(.085,.05,.17,.02),skin,0,-.012,.03,s);mesh(G.box(.105,.022,.21,.008),shoeM,0,-.03,.04,s);mesh(G.box(.11,.045,.075,.015),shoeM,0,-.004,.075,s)}
  else if(L.shoe==='loafer'){mesh(G.box(.1,.06,.21,.03),shoeM,0,-.008,.04,s);mesh(G.box(.104,.018,.214,.008),mat('#1f1714'),0,-.034,.04,s)}
  else if(L.shoe==='longboot'){mesh(G.box(.108,.075,.215,.03),shoeM,0,-.002,.04,s);mesh(G.box(.112,.02,.22,.008),mat('#2e2018'),0,-.032,.04,s);mesh(G.cyl(.066,.062,.3),shoeM,0,.17,0,s)}
  else{mesh(G.box(.108,.075,.215,.03),shoeM,0,-.002,.04,s);mesh(G.box(.113,.026,.222,.01),'#fbfaf5',0,-.03,.04,s)}
  return {p:p,knee:knee}};
 A.legL=mkLeg(-1);A.legR=mkLeg(1);
 if(dress){const ln=T.dress;mesh(G.cyl(.125,.2+ln*.12,ln),topM,0,-ln/2+.04,0,hip)}
 else if(k==='skirt'){const ln=Bt.len||.27,fl=Bt.flare?.06:0;mesh(G.cyl(.125,.17+ln*.15+fl,ln),botM,0,-ln/2+.035,0,hip)}
 /* ---- 상의 ---- */
 const up=A.up=new THREE.Group();hip.add(up);
 const r0=big?.158:fit==='tight'?.12:.128,r1=big?.168:fit==='tight'?.118:.125,y0=T.crop?.15:-.03;
 if(T.crop){const sp=[[0,-.03],[.115,-.03],[.118,0],[.12,.16],[0,.16]].map(p=>new THREE.Vector2(p[0],p[1]));const _b=mesh(new THREE.LatheGeometry(sp,24),skin,0,0,0,up);_b.scale.set(1.16,1,.86);_b.userData.base=1}
 const pts=[[0,y0],[r1*.9,y0],[r1,y0+.03],[r1,Math.max(.06,y0+.04)],[r0,.36],[r0*.86,.42],[.055,.455],[0,.455]].map(p=>new THREE.Vector2(p[0],p[1]));
 {const _b=mesh(new THREE.LatheGeometry(pts,32),topM,0,0,0,up);_b.scale.set(1.16,1,.86);_b.userData.base=1}
 const fz=r0*.86;// 앞판 z
 mesh(G.cyl(.046,.05,.09),skin,0,.48,0,up).userData.base=1;
 if(T.print){const pl=new THREE.Mesh(new THREE.PlaneGeometry(.17,.17),new THREE.MeshStandardMaterial({map:printTex(T.print,tc),transparent:true,roughness:.8}));pl.position.set(0,.25,fz*.99+.012);up.add(pl)}
 const shx=r0*1.16+.02,ar=big?.052:.043,sl=dress&&!T.sl?'none':(T.sl||'s');
 const slM=T.alt?mat(T.alt):topM;
 const oSl=hasO&&O.sl!==0,oM=hasO?clothMat(oc,O.pat,{leather:O.leather,roughness:O.shiny?.35:.82,rep:O.pat==='denim'?3:2}):null,oArmM=hasO?(O.alt?mat(O.alt):oM):null;
 const mkArm=sx=>{const p=new THREE.Group();p.position.set(sx*shx,.385,0);up.add(p);const el=new THREE.Group();el.position.y=-.2;p.add(el);
  if(sl==='l'){mesh(G.cap(ar+.004,.15),slM,0,-.1,0,p);mesh(G.cap(ar,.15),slM,0,-.1,0,el)}
  else{mesh(G.cap(ar-.002,.15),skin,0,-.1,0,p);if(sl==='q'){mesh(G.cap(ar+.006,.15),slM,0,-.1,0,p);mesh(G.cap(ar+.002,.07),slM,0,-.04,0,el);mesh(G.cap(ar-.005,.15),skin,0,-.1,0,el)}else mesh(G.cap(ar-.005,.15),skin,0,-.1,0,el);
   if(sl==='s')mesh(G.cap(ar+.014,.06),slM,0,-.035,0,p);else if(sl==='puff')mesh(G.sph(ar+.04),slM,0,-.04,0,p).scale.set(1,.85,1)}
  if(oSl){const pr=O.puff?.03:.018;mesh(G.cap(ar+pr+.004,.15),oArmM,0,-.1,0,p);mesh(G.cap(ar+pr,.15),oArmM,0,-.1,0,el);
   if(O.puff){[-.05,-.14].forEach(y=>{const t=mesh(G.tor(ar+pr+.004,.012),oArmM,0,y,0,p);t.rotation.x=PI/2});const t2=mesh(G.tor(ar+pr,.012),oArmM,0,-.1,0,el);t2.rotation.x=PI/2}
   if(O.stripe)[-1,1].forEach(q=>mesh(G.box(.008,.32,.008),'#fbfaf5',sx*(ar+pr)*.9*(q>0?1:.6),-.15,q*.02,p));
   if(O.rib||O.alt)mesh(G.cyl(ar+pr-.004,ar+pr-.004,.04),mat(O.alt?hexOf(shade(O.alt,-.1)):hexOf(shade(oc,-.15))),0,-.27,0,el)}
  mesh(G.sph(.048),skin,0,-.225,0,el);return {p:p,el:el}};
 A.armL=mkArm(-1);A.armR=mkArm(1);
 const nk=T.neck||'round',trim=mat(hexOf(shade(tc,-.12)));
 if(nk==='hood'){const h=mesh(G.tor(.105,.046),topM,0,.445,-.03,up);h.rotation.x=PI/2;h.scale.set(1.15,1,1);[-1,1].forEach(s=>mesh(G.cyl(.006,.006,.11),'#fbfaf5',s*.035,.35,fz*.97,up))}
 else if(nk==='collar'||nk==='polo'){[-1,1].forEach(s=>{const c=mesh(G.box(.08,.036,.03,.01),nk==='polo'?trim:mat(T.pat==='denim'?hexOf(shade(tc,-.1)):'#fbfaf5'),s*.043,.44,.068,up);c.rotation.z=-s*.5});(nk==='polo'?[.4,.35]:[.33,.23,.13]).forEach(y=>mesh(G.sph(.011),'#fbfaf5',0,y,fz*.99,up))}
 else if(nk==='turtle'){mesh(G.cyl(.062,.066,.1),topM,0,.49,0,up)}
 else if(nk==='rib'){const r=mesh(G.tor(.062,.014),trim,0,.455,0,up);r.rotation.x=PI/2;r.scale.set(1.1,1,1)}
 else if(nk==='v'||nk==='square'){const s2=new THREE.Mesh(nk==='v'?new THREE.CircleGeometry(.06,3,-PI/2):new THREE.PlaneGeometry(.12,.06),skin);s2.position.set(0,nk==='v'?.4:.415,fz*.93+.03);s2.rotation.x=-.45;up.add(s2)}
 /* ---- 아우터 (걸쳐 입기) ---- */
 if(hasO){const o0=r0+(O.puff?.035:O.big?.03:.016),o1=r1+(O.puff?.04:.02),gap=O.closed?0:.42,yb=O.len==='crop'?.16:-.05;
  const op=[[o1*.95,yb],[o1,yb+.03],[o1,Math.max(.06,yb+.04)],[o0,.36],[o0*.9,.415],[.07,.45]].map(p=>new THREE.Vector2(p[0],p[1]));
  const shell=mesh(new THREE.LatheGeometry(op,32,gap/2,PI*2-gap),oM,0,0,0,up);shell.scale.set(1.16,1,.86);shell.material.side=THREE.DoubleSide;
  if(O.puff)[.06,.18,.3].forEach(y=>{if(y<yb+.02)return;const t=mesh(G.tor(o0+.005,.02),oM,0,y,0,up);t.rotation.x=PI/2;t.scale.set(1.16,.86,1)});
  if(O.len==='long'){const lp=[[o1*.98,0],[o1*1.25,-.5]].map(p=>new THREE.Vector2(p[0],p[1]));const ls=mesh(new THREE.LatheGeometry(lp,32,gap/2,PI*2-gap),oM,0,-.05,0,hip);ls.scale.set(1.2,1,.95);ls.material.side=THREE.DoubleSide}
  else if(O.len==='hip'){const lp=[[o1*.98,0],[o1*1.08,-.12]].map(p=>new THREE.Vector2(p[0],p[1]));const ls=mesh(new THREE.LatheGeometry(lp,32,gap/2,PI*2-gap),oM,0,-.05,0,hip);ls.scale.set(1.18,1,.92);ls.material.side=THREE.DoubleSide}
  const oz=o0*.86,ink3=mat(hexOf(shade(oc,-.3)));
  if(O.collar==='lapel')[-1,1].forEach(s=>{const c=mesh(G.box(.05,.16,.02,.008),oM,s*.06,.37,oz*.98,up);c.rotation.z=s*.35;c.rotation.x=-.2});
  else if(O.collar==='shirt')[-1,1].forEach(s=>{const c=mesh(G.box(.085,.04,.035,.01),oM,s*.06,.445,.06,up);c.rotation.z=-s*.5});
  else if(O.collar==='stand'){const c=mesh(G.cyl(.07,.078,.06,true,gap/2,PI*2-gap),O.rib||O.alt?ink3:oM,0,.47,0,up);c.material.side=THREE.DoubleSide}
  else if(O.collar==='hood'){const h=mesh(G.tor(.11,.05),oM,0,.45,-.04,up);h.rotation.x=PI/2;h.scale.set(1.2,1,1)}
  else if(O.collar==='fur'){const f=mesh(G.tor(.1,.05),clothMat('#f1ebe0','boa'),0,.45,-.01,up);f.rotation.x=PI/2;f.scale.set(1.2,1,1)}
  if(O.zip&&!O.closed)[-1,1].forEach(s=>mesh(G.box(.006,.36,.008),ink3,s*.05,.2,oz*.97,up));
  if(O.button)[.34,.24,.14].forEach(y=>mesh(G.sph(.012),ink3,O.closed?0:.05,y,oz*.99,up));
  if(O.toggle)[.33,.22,.11].forEach(y=>{const t=mesh(G.cyl(.01,.01,.05),'#e9d8b4',.05,y,oz*.99,up);t.rotation.z=PI/2});
  if(O.pocket)[-1,1].forEach(s=>mesh(G.box(.06,.05,.01,.006),ink3,s*.09,O.len==='crop'?.27:.12,oz*.96,up));
  if(O.belt){const b=mesh(G.tor(o1+.004,.018),ink3,0,.04,0,up);b.rotation.x=PI/2;b.scale.set(1.16,.86,1)}
  if(O.print){const pl=new THREE.Mesh(new THREE.PlaneGeometry(.09,.09),new THREE.MeshStandardMaterial({map:printTex(O.print,oc),transparent:true}));pl.position.set(-.075,.3,oz*.97+.012);up.add(pl)}}
 /* ---- 머리 ---- */
 const head=A.head=new THREE.Group();head.position.y=.75;up.add(head);const hr=.25;
 mesh(G.sph(hr),skin,0,0,0,head).scale.set(1.05,1,1);
 [-1,1].forEach(s=>mesh(G.sph(.046),skin,s*hr*1.04,-.03,0,head));
 const F=(x,y,dz)=>new V3(x,y,Math.sqrt(hr*hr-(x/1.05)*(x/1.05)-y*y)+(dz||0)),face=A.pose==='sleep'?'sleepy':L.face,lip=mat('#8a4a40');
 A.eyes=[];[-1,1].forEach(s=>{let e;
  if(face==='smile')e=mesh(G.tor(.027,.0075,PI),ink);
  else if(face==='sleepy')e=mesh(G.box(.052,.011,.012,.005),ink);
  else{e=mesh(G.sph(face==='big'?.034:.024),ink);e.scale.set(1,1.12,.45);if(face==='big')mesh(G.sph(.011),'#ffffff',.012,.012,.03,e)}
  e.position.copy(F(s*.088,-.035,.004));e.castShadow=false;head.add(e);A.eyes.push(e)});
 let m;if(face==='big')m=mesh(G.tor(.016,.006),lip);else if(face==='sleepy')m=mesh(G.box(.03,.008,.01,.004),lip);else{m=mesh(G.tor(face==='smile'?.04:.028,.0065,PI),lip);m.rotation.z=PI}
 m.position.copy(F(0,face==='smile'?-.1:-.115,.003));m.castShadow=false;head.add(m);A.mouth=m;/* 재승 11/22: 밀기 표정용 */
 [-1,1].forEach(s=>{const p=F(s*.148,-.09,.007),b=new THREE.Mesh(new THREE.CircleGeometry(.04,24),new THREE.MeshStandardMaterial({color:C('#f29b90'),transparent:true,opacity:.5,roughness:1}));b.position.copy(p);b.quaternion.setFromUnitVectors(new V3(0,0,1),p.clone().normalize());head.add(b)});
 buildHair(head,L,hr);
 /* accessory */
 const am=mat(CLOTH[L.accC==null?1:L.accC]),R1=hr*1.06;
 if(L.acc==='glasses'){[-1,1].forEach(s=>{const e=mesh(G.tor(.06,.0075),ink);e.position.copy(F(s*.09,-.035,.035));e.castShadow=false;head.add(e)});mesh(G.box(.05,.008,.008),ink,0,-.03,hr+.022,head)}
 else if(L.acc==='beanie'||L.acc==='cap'){const gr=new THREE.Group(),bn=L.acc==='beanie',th=PI*(bn?.47:.44),r=R1*1.07;gr.rotation.x=bn?-.3:-.22;head.add(gr);
  mesh(G.sph(r,0,PI*2,0,th),am,0,0,0,gr).scale.set(1.06,1.05,1.03);
  if(bn){const rim=mesh(G.tor(r*Math.sin(th)*1.02,.036),am,0,r*Math.cos(th),0,gr);rim.rotation.x=PI/2;rim.scale.set(1.06,1.03,1);mesh(G.sph(.055),am,0,r*1.05+.035,0,gr)}
  else mesh(G.cyl(.21,.21,.02,false,-.8,1.6),am,0,r*Math.cos(th)+.01,r*Math.sin(th)*.5,gr)}
 else if(L.acc==='headphone'){mesh(G.tor(R1*1.05,.017,PI),ink,0,0,0,head);[-1,1].forEach(s=>{mesh(G.cyl(.068,.068,.055),am,s*R1*1.1,-.02,0,head).rotation.z=PI/2})}
 else if(L.acc==='sprout'){mesh(G.cyl(.008,.008,.1),'#6aa86a',0,R1+.045,0,head);[-1,1].forEach(s=>{const l=mesh(G.sph(.048),'#7fbf6f',s*.042,R1+.1,0,head);l.scale.set(1,.3,.6);l.rotation.z=-s*.5})}
 else if(L.acc==='bunny'){[-1,1].forEach(s=>{const e=mesh(G.cap(.045,.2),am,s*.1,R1+.14,-.02,head);e.rotation.z=-s*.18;const i=mesh(G.cap(.022,.14),'#f0b7b0',s*.1,R1+.15,.022,head);i.rotation.z=-s*.18});const b=mesh(G.tor(R1*1.0,.014,PI),am,0,0,0,head);b.rotation.y=PI/2}
 else if(L.acc==='star'){const st=mesh(new THREE.OctahedronGeometry(.06,0),'#f2c94c',R1*.72,R1*.5,R1*.5,head);st.scale.set(1,1,.45);st.rotation.z=.4}
 else if(L.acc==='crown'){const gold=mat('#e2b84b',{roughness:.35,metalness:.4}),cy=R1*.9;const ring=mesh(G.cyl(R1*.5,R1*.55,.09,true),gold,0,cy,0,head);ring.material.side=THREE.DoubleSide;
  for(let i=0;i<5;i++){const a=i/5*PI*2;mesh(new THREE.ConeGeometry(.035,.09,8),gold,Math.sin(a)*R1*.5,cy+.08,Math.cos(a)*R1*.5,head);mesh(G.sph(.016),'#c9463d',Math.sin(a)*R1*.52,cy,Math.cos(a)*R1*.52+.004,head)}}
 chibi(A);skinLimbs(A);if(window.BODYGLB&&!window.OLDBODY)newBody(A);A.setProp();A.apply(0)};
function buildHair(head,L,hr){
 const R1=hr*1.06,hm=mat(HAIRC[L.hairC],{roughness:.9,side:THREE.DoubleSide});
 const capm=(th,tilt,sc)=>{const c=mesh(G.sph(R1*(sc||1),0,PI*2,0,th),hm,0,0,0,head);c.scale.set(1.06,1.02,1.03);c.rotation.x=-tilt;return c};
 const curtain=(len,a0,a1,r0,r1)=>{const c=mesh(G.cyl(R1*(r0||1.01),R1*(r1||.9),len,true,a0==null?PI*.4:a0,a1==null?PI*1.2:a1),hm,0,-len/2+.03,0,head);c.scale.set(1.06,1,1.03);return c};
 const lump=(x,y,z,w,h,d)=>{const o=mesh(G.sph(.1),hm,x,y,z,head);o.scale.set(w,h,d||.6);return o};
 const longBack=(len,w)=>mesh(G.cyl(R1*.99,R1*.78,len,true,PI*(1-(w||.8))/2+PI*.5,PI*(w||.8)),hm,0,-.22-len/2,0,head).scale.set(1.06,1,1.03);
 const bangs=t=>{if(t==='full')lump(0,.17,.16,2.0,.55);else if(t==='side'){const b=lump(.06,.175,.15,1.7,.55);b.rotation.z=-.25}else if(t==='center'){[-1,1].forEach(s=>{[.04,.1,.16].forEach((x,i)=>strand(s*x,.16-i*.03,.215-i*.035,1.25-i*.15,s*(.5+i*.25),-.4,.55))})}
  else if(t==='see'){[-.12,-.06,0,.06,.12].forEach(x=>strand(x*1.05,.13-Math.abs(x)*.3,.225-Math.abs(x)*.42,1.35,-x*1.4,-.42,.48))}};
 const strand=(x,y,z,len,rz,rx,w)=>{const o=mesh(G.sph(.05),hm,x,y,z,head);o.scale.set(w||.5,len,.38);o.rotation.z=rz||0;o.rotation.x=rx||0;return o};
 const tailChain=(x0,y0,z0,n,dx,dy,dz,r)=>{for(let i=0;i<n;i++)mesh(G.sph(r*(1-i*.08)),hm,x0+dx*i,y0+dy*i,z0+dz*i,head)};
 switch(L.hair){
  case 'short':capm(PI*.47,.42);lump(.06,.175,.15,1.7,.55);break;
  case 'bob':capm(PI*.5,.24);curtain(.3);break;
  case 'long':capm(PI*.5,.24);curtain(.3);longBack(.5);break;
  case 'bun':capm(PI*.47,.42);lump(0,.185,.14,1.9,.5);mesh(G.sph(.11),hm,0,.27,-.1,head);break;
  case 'twin':capm(PI*.5,.24);[-1,1].forEach(s=>{mesh(G.sph(.1),hm,s*.28,-.03,-.05,head).scale.set(.9,1.3,.9);mesh(G.sph(.07),hm,s*.31,-.2,-.05,head)});break;
  case 'curly':capm(PI*.5,.45);for(let i=0;i<26;i++){const y=1-i/25*1.05,r=Math.sqrt(Math.max(0,1-y*y)),a=i*2.39996;const p=new V3(Math.cos(a)*r,y*.92+.06,Math.sin(a)*r-.12).multiplyScalar(R1);if(p.z>.12&&p.y<.12)continue;mesh(G.sph(.078),hm,p.x,p.y,p.z,head)}break;
  case 'seethru':capm(PI*.5,.42);curtain(.28);bangs('see');break;
  case 'cbob':capm(PI*.5,.42);{const pr=[[1.0,.14],[1.05,.02],[1.11,-.1],[1.14,-.19],[1.11,-.26],[1.0,-.32],[.86,-.345],[.74,-.335],[.66,-.3],[.63,-.25]].map(p=>new THREE.Vector2(R1*p[0],p[1]));const sh=mesh(new THREE.LatheGeometry(pr,40,PI*.42,PI*1.16),hm,0,0,0,head);sh.scale.set(1.06,1,1.03)}bangs('see');break;
  case 'hime':capm(PI*.5,.18);curtain(.3);longBack(.55);bangs('full');[-1,1].forEach(s=>mesh(G.box(.06,.2,.08,.02),hm,s*.25,-.08,.08,head));break;
  case 'hush':capm(PI*.5,.4);curtain(.2);bangs('see');for(let i=0;i<17;i++){const a=PI*.42+i*PI*.072,x=Math.sin(a)*R1*.97,z=Math.cos(a)*R1*.9;strand(x,-.24-(i%2)*.04,z,1.5+(i%3)*.35,0,0,.95)}[-1,1].forEach(s=>strand(s*.2,-.12,.12,1.9,s*.1,0,.55));break;
  case 'wolf':capm(PI*.48,.38);curtain(.14);bangs('center');for(let i=0;i<15;i++){const a=PI*.45+i*PI*.078,x=Math.sin(a)*R1*.96,z=Math.cos(a)*R1*.9;strand(x,-.19-(i%2)*.04,z,1.25+(i%3)*.3,0,0,.95)}for(let i=0;i<7;i++)strand(-.12+i*.04,-.3,-.2,2.0,0,.25,.9);break;
  case 'layer':capm(PI*.5,.38);curtain(.32);longBack(.62);bangs('center');[-1,1].forEach(s=>{const b=lump(s*.22,-.25,.06,.6,1.2,.6)});break;
  case 'wave':capm(PI*.5,.24);curtain(.28);for(let i=0;i<14;i++){const a=PI*.45+i*PI*.08,y=-.32-(i%3)*.12;mesh(G.sph(.065),hm,Math.sin(a)*R1*.9,y,Math.cos(a)*R1*.85,head)}longBack(.5);break;
  case 'pony':capm(PI*.5,.32);bangs('side');tailChain(0,.02,-.27,5,0,-.075,-.02,.075);break;
  case 'hipony':capm(PI*.5,.32);mesh(G.sph(.06),hm,0,.2,-.2,head);tailChain(0,.16,-.29,6,0,-.07,-.025,.072);break;
  case 'sidepony':capm(PI*.5,.3);bangs('side');tailChain(.22,-.02,-.12,5,.02,-.07,.01,.07);break;
  case 'twinbun':capm(PI*.47,.38);bangs('full');[-1,1].forEach(s=>mesh(G.sph(.085),hm,s*.18,.22,-.06,head));break;
  case 'halfup':capm(PI*.5,.24);curtain(.3);longBack(.42);mesh(G.sph(.07),hm,0,.12,-.25,head);break;
  case 'braid':capm(PI*.5,.3);bangs('side');for(let i=0;i<7;i++)mesh(G.sph(.055),hm,(i%2?.012:-.012),-.05-i*.075,-.25-i*.005,head);break;
  case 'twinbraid':capm(PI*.5,.26);bangs('full');[-1,1].forEach(s=>{for(let i=0;i<6;i++)mesh(G.sph(.048),hm,s*(.22+(i%2?.01:-.01)),-.08-i*.07,.02,head)});break;
  case 'comma':capm(PI*.46,.4);{const b=lump(.05,.17,.15,1.7,.55);b.rotation.z=-.2;const c=mesh(G.tor(.04,.018,PI*1.4),hm,-.1,.08,.21,head);c.rotation.z=1.2}break;
  case 'dandy':capm(PI*.47,.38);bangs('full');break;
  case 'twoblock':capm(PI*.36,.5,1.03);capm(PI*.5,.3,.985);lump(.04,.18,.14,1.8,.55);break;
  case 'regent':capm(PI*.45,.48);{const l=lump(0,.23,.1,1.7,.65,.9);l.rotation.x=.4}break;
  case 'buzz':capm(PI*.49,.32,.975);break;
  case 'mullet':capm(PI*.47,.4);lump(.06,.175,.15,1.7,.55);longBack(.3,.55);break;
  case 'manbun':capm(PI*.46,.45);lump(.03,.18,.15,1.7,.5);mesh(G.sph(.075),hm,0,.12,-.26,head);break}}

Avatar.prototype.apply=function(bob){const A=this,s=A.s;A.hip.position.y=hipY(s.hy);A.root.position.y=s.y0+(bob||0);A.root.rotation.x=s.rx;A.up.rotation.x=s.lean;A.head.rotation.x=s.hx;
 A.legL.p.rotation.x=s.l[0];A.legL.knee.rotation.x=s.l[1];A.legR.p.rotation.x=s.l[2];A.legR.knee.rotation.x=s.l[3];
 A.armL.p.rotation.x=s.a[0];A.armL.p.rotation.z=-s.a[1];A.armL.el.rotation.x=s.a[2];A.armR.p.rotation.x=s.a[3];A.armR.p.rotation.z=s.a[4];A.armR.el.rotation.x=s.a[5];if(A._sk)for(const k of A._sk)k.b1.rotation.copy(k.j.rotation);if(A._nb)A._nb()};
Avatar.prototype.tick=function(t,dt){const A=this,P=POSES[A.pose],s=A.s,k=1-Math.exp(-dt*12),tt=t+A.t0;
 let l=P.legs,a=A.armOv||P.arms,hy=/C$/.test(A.pose)?A.seatH+.08:P.hy,bob=0;
 if(A.walk){const w=A.walk,dx=w.x-A.g.position.x,dz=w.z-A.g.position.z,d=Math.hypot(dx,dz),st=dt*2;
  if(d<=st){A.g.position.x=w.x;A.g.position.z=w.z;A.walk=null;A.yawT=PI/4;w.done&&w.done()}
  else{A.g.position.x+=dx/d*st;A.g.position.z+=dz/d*st;A.yawT=Math.atan2(dx,dz);const q=Math.sin(tt*11);l=[q*.6,Math.max(0,-q)*.6,-q*.6,Math.max(0,q)*.6];a=[-q*.5,.08,-.2,q*.5,.08,-.2];hy=.74;bob=Math.abs(Math.cos(tt*11))*.025}}
 else if(A.poke>t){a=[0,2.55,0,0,2.55,0];bob=Math.abs(Math.sin(tt*8))*.18}
 else if(A.pose==='happy')bob=Math.abs(Math.sin(tt*6))*.14;
 else if(A.pose!=='sleep')bob=Math.sin(tt*2)*.006;
 s.hy+=(hy-s.hy)*k;for(let i=0;i<4;i++)s.l[i]+=(l[i]-s.l[i])*k;for(let i=0;i<6;i++)s.a[i]+=(a[i]-s.a[i])*k;
 s.hx+=((P.hx||0)-s.hx)*k;s.rx+=((P.rx||0)-s.rx)*k;s.lean+=((P.lean||0)-s.lean)*k;s.y0+=((P.y0||0)-s.y0)*k;
 const dy=((A.yawT-A.g.rotation.y+PI)%(2*PI)+2*PI)%(2*PI)-PI;A.g.rotation.y+=dy*k;
 A.apply(bob);
 if(A.pose!=='sleep'){A.up.rotation.z=Math.sin(tt*1.3)*.014;const b=(tt%3.7)<.12?.12:1;A.eyes.forEach(e=>{if(e.geometry.type==='SphereGeometry')e.scale.y=1.12*b})}};

/* ===== 재승 11/24: 팔꿈치·무릎 이음새 없애기 (스키닝) =====
   위 마디와 아래 마디가 따로 된 원통이라 접히면 관절이 튀어나와 보였음.
   같은 재질끼리 짝지어 한 덩어리로 합치고 뼈 2개로 묶어서, 관절 근처는 두 뼈가 섞여 부드럽게 휘게 함.
   신발·손·소매 끝처럼 짝이 없는 건 그대로 아래 마디에 붙어서 따라감. 관절 공(이음새 가리개)은 이제 필요 없어서 뺌. */
function skinLimbs(A){A._sk=[];if(typeof THREE.SkinnedMesh!=='function')return;
 A.g.updateMatrixWorld(true);
 const limbs=[[A.legL.p,A.legL.knee,.07],[A.legR.p,A.legR.knee,.07],[A.armL.p,A.armL.el,.05],[A.armR.p,A.armR.el,.05]];
 const tubeLike=m=>m.isMesh&&m.geometry&&/^(Cylinder|Capsule)Geometry$/.test(m.geometry.type)&&Math.abs(m.position.x)<.02&&Math.abs(m.position.z)<.02;
 for(const [p,j,B] of limbs){const jy=j.position.y;let made=0;
  const ups=p.children.filter(tubeLike),lows=j.children.filter(tubeLike);
  for(const u of ups){const l=lows.find(x=>x.material===u.material);if(!l)continue;lows.splice(lows.indexOf(l),1);
   const gU=u.geometry.clone();u.updateMatrix();gU.applyMatrix4(u.matrix);
   const jm=new THREE.Matrix4().compose(j.position,new THREE.Quaternion(),j.scale);l.updateMatrix();const gL=l.geometry.clone();gL.applyMatrix4(new THREE.Matrix4().multiplyMatrices(jm,l.matrix));
   const parts=[gU,gL].map(g=>g.index?g.toNonIndexed():g);
   const cat=(name,size)=>{const arrs=parts.map(g=>g.attributes[name]?g.attributes[name].array:null);if(arrs.some(a=>!a))return null;const n=arrs.reduce((s,a)=>s+a.length,0),out=new Float32Array(n);let o=0;arrs.forEach(a=>{out.set(a,o);o+=a.length});return new THREE.BufferAttribute(out,size)};
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',cat('position',3));const nm=cat('normal',3);if(nm)geo.setAttribute('normal',nm);const uv=cat('uv',2);if(uv)geo.setAttribute('uv',uv);
   const pos=geo.attributes.position,cnt=pos.count,si=new Uint16Array(cnt*4),sw=new Float32Array(cnt*4);
   for(let i=0;i<cnt;i++){const y=pos.getY(i);let t=(jy+B-y)/(2*B);t=t<0?0:t>1?1:t;const w=t*t*(3-2*t);si[i*4]=0;si[i*4+1]=1;sw[i*4]=1-w;sw[i*4+1]=w}
   geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));
   const b0=new THREE.Bone(),b1=new THREE.Bone();b1.position.copy(j.position);b0.add(b1);p.add(b0);
   const sm=new THREE.SkinnedMesh(geo,u.material);sm.castShadow=u.castShadow;sm.receiveShadow=u.receiveShadow;sm.frustumCulled=false;p.add(sm);
   A.g.updateMatrixWorld(true);sm.bind(new THREE.Skeleton([b0,b1]));
   p.remove(u);j.remove(l);A._sk.push({b1,j});made++;
   // 어깨: 팔이면 윗끝을 둥글게 막고, 몸통 쪽으로 살짝 붙임 (원통 윗면 테두리가 링처럼 보이던 것)
   if(B<.06){geo.computeBoundingBox();const bb=geo.boundingBox,r=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z)/2;const cap=new THREE.Mesh(new THREE.SphereGeometry(r*1.02,20,14),u.material);cap.position.set((bb.max.x+bb.min.x)/2,bb.max.y-r*.35,(bb.max.z+bb.min.z)/2);cap.castShadow=u.castShadow;p.add(cap)}}
  if(B<.06&&made&&!p.userData.tucked){p.userData.tucked=1;p.position.x*=.94;p.position.y-=.008}
  if(made)j.children.slice().forEach(m=>{if(m.isMesh&&m.geometry.type==='SphereGeometry'&&Math.abs(m.position.y)<.03&&Math.abs(m.position.x)<.02&&p.children.some(c=>c.isSkinnedMesh&&c.material===m.material))j.remove(m)})}}

/* ===== 재승 11/24: 블렌더 몸 (모든 캐릭터 공통) =====
   몸통+팔+다리+손이 한 덩어리인 GLB 몸(tmp/blender/body_v2.py)을 한 번만 읽고, 캐릭터마다 뼈만 복제해서 붙임.
   기존 관절 그룹(골반·몸통·윗팔·아랫팔·허벅지·종아리) 회전을 그대로 뼈에 옮김 → 포즈·걷기·밀기 등 기존 동작 그대로.
   머리·신발·후드·끈·프린트·치마·원피스·겉옷 몸통은 기존 것을 그대로 쓰고, 기본 몸통·팔다리 원통만 숨김.
   부위별 재질(top/up_arm/fore_arm/hip_b/thigh/shin/skin)에 옷 종류대로 색: 반팔이면 아랫팔 피부, 반바지면 종아리 피부, 치마면 다리 피부 등.
   주소 뒤 ?oldbody 면 예전 몸. */
if(/[?&]oldbody/.test(location.search))window.OLDBODY=1;
let BODY_T=null,BODY_LOADING=false;
function loadBodyT(){if(BODY_T||BODY_LOADING||!THREE.GLTFLoader)return;BODY_LOADING=true;
 (window.BODYBUF_P||Promise.resolve(b2a(window.BODYGLB))).then(buf=>new THREE.GLTFLoader().parse(buf,'',gltf=>{BODY_T=gltf.scene;BODY_T.updateMatrixWorld(true);AVS.slice().forEach(A=>{if(A._needBody){A._needBody=0;newBody(A)}})},e=>{console.warn('body load',e)})).catch(e=>console.warn('body unpack',e))}
function cloneBody(){const c=BODY_T.clone(true),src={},dst={};BODY_T.traverse(o=>{if(o.isBone)src[o.name]=o});c.traverse(o=>{if(o.isBone)dst[o.name]=o});
 c.traverse(o=>{if(o.isSkinnedMesh){const sk=o.skeleton;o.bind(new THREE.Skeleton(sk.bones.map(b=>dst[b.name]),sk.boneInverses.map(m=>m.clone())),o.bindMatrix.clone())}});return c}
/* 재승 11/24: 블렌더 옷 무늬(UV 있는 옷만) + 그늘(정점 색) */
const SHC={lace:mat('#fbfaf5',{roughness:.7}),mid:mat('#f2efe8',{roughness:.6}),out:mat('#b4aa9c',{roughness:.9}),acc:mat('#c6bbe0',{roughness:.75})};/* 스니커즈 부위 색 */
const GPAT={tee:'jersey',jeans:'twill',mtm:'jersey',hood:'jersey',slacks:'jersey'},GMC={};
function gMat(base,map,vc){const k=base.uuid+(map?map.uuid:'')+(vc?1:0);if(GMC[k])return GMC[k];const m=new THREE.MeshStandardMaterial({color:map?0xffffff:base.color.clone(),map:map||null,roughness:base.roughness,metalness:base.metalness||0,vertexColors:!!vc});return GMC[k]=m}
function newBody(A){if(!BODY_T){A._needBody=1;loadBodyT();return}
 const L=A.look,T=TOPM[L.top]||TOPM.tee,Bt=BOTM[L.bot]||BOTM.pants,O=OUTM[L.out||'none']||{},hasO=L.out&&L.out!=='none',dress=!!T.dress;
 const tc=ITEMC[L.top]||CLOTH[0],bc=ITEMC[L.bot]||CLOTH[0],oc=CLOTH[4];
 const M={top:clothMat(tc,T.pat),bot:clothMat(bc,Bt.pat,{rep:Bt.pat==='denim'?3:2}),skin:mat(SKIN[L.skin],{roughness:.62}),out:hasO?clothMat(oc,O.pat,{leather:O.leather,roughness:O.shiny?.35:.82}):null};
 const sl=dress&&!T.sl?'none':(T.sl||'s'),k=dress?'none':Bt.k;
 const armU=hasO&&O.sl!==0?M.out:sl==='none'?M.skin:M.top,armF=hasO&&O.sl!==0?M.out:sl==='l'?M.top:M.skin;
 const legT=k==='pants'||k==='tight'||k==='knee'||k==='shorts'||k==='bike'?M.bot:M.skin,legS=k==='pants'||k==='tight'?M.bot:M.skin;
 const BARE=/[?&]bare/.test(location.search);let CLOTHED=false;BODY_T.traverse(o=>{if(/^C_/.test(o.name))CLOTHED=true});/* 재승 11/24: 블렌더 옷(C_키)이 있으면 몸은 맨살, 옷은 골라 입힘 *//* 재승 11/24: ?bare = 옷·신발 없이 맨몸 (옷 입체감 고민용) */
 const RM=(BARE||CLOTHED)?{top:M.skin,up_arm:M.skin,fore_arm:M.skin,hip_b:M.skin,thigh:M.skin,shin:M.skin,skin:M.skin}:{top:M.top,up_arm:armU,fore_arm:armF,hip_b:dress?M.top:M.bot,thigh:legT,shin:legS,skin:M.skin};
 const sc=cloneBody();A.g.add(sc);sc.updateMatrixWorld(true);A.g.updateMatrixWorld(true);
 if(CLOTHED){const want=BARE?[]:[L.top,L.bot,L.shoe],roots=[];sc.traverse(o=>{if(/^C_/.test(o.name)&&!(o.parent&&/^C_/.test(o.parent.name)))roots.push(o)});
  roots.forEach(o=>{const key=o.name.slice(2).replace(/[._]\d+$/,'');if(want.indexOf(key)<0){o.parent.remove(o);return}const hex=ITEMC[key]||'#cccccc',gl=key==='loafer'||key==='longboot',mm=mat(hex,{roughness:gl?.42:.85}),rm=mat(hexOf(shade(hex,key==='knit'?-.07:-.1)),{roughness:.95}),tm=mat(key==='sneaker'?'#d9d4cb':'#fbfaf5',{roughness:.7}),dm=mat('#2a1f1a',{roughness:.6});
   o.traverse(m=>{if(!m.isMesh)return;const g=m.geometry,vc=!!(g.attributes.color),uv=!!(g.attributes.uv),pat=uv&&GPAT[key];
    const f=x=>{const n=(x&&x.name||'').replace(/\.\d+$/,'');const base=n==='g_trim'?(key==='sneaker'?SHC.lace:tm):(n==='g_dark'||n==='g_lodark')?dm:n==='g_mid'?SHC.mid:n==='g_out'?SHC.out:n==='g_acc'?SHC.acc:(n==='g_rib'||/^pr_/.test(n))?rm:mm;const isMain=base===mm;return gMat(base,isMain&&pat?patTex(hex,pat,1):null,vc)};m.material=Array.isArray(m.material)?m.material.map(f):f(m.material);m.userData.cloth=key})})}
 const sms=[];sc.traverse(o=>{if(o.isSkinnedMesh)sms.push(o)});if(!sms.length)return;
 /* 재승 11/24: 옷에 가려지는 몸 부위는 안 그림 (굽힐 때 몸이 옷 밖으로 비치지 않게) */
 const LONG=['mtm','knit','hood','shirt'].indexOf(L.top)>=0,PANTS=['jeans','slacks'].indexOf(L.bot)>=0,SHORTS=L.bot==='shorts';
 const HIDE=(CLOTHED&&!BARE)?{top:1,hip_b:PANTS||SHORTS,thigh:PANTS,shin:PANTS,up_arm:LONG,fore_arm:LONG}:{};
 sms.forEach(o=>{o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;const ms=Array.isArray(o.material)?o.material:[o.material];const on=ms[0]&&ms[0].name?ms[0].name.replace(/\.\d+$/,''):'';let inC=false;for(let p=o;p;p=p.parent)if(/^C_/.test(p.name)){inC=true;break}if(!inC&&HIDE[on])o.visible=false;const nm=ms.map(m=>RM[m.name.replace(/\.\d+$/,'')]||m);o.material=Array.isArray(o.material)?nm:nm[0]});
 const sm=sms[0],K=n=>{const s=n.replace(/[^a-z]/gi,'');return s.replace(/(L|R)$/,'.$1')};const bones={};sm.skeleton.bones.forEach(b=>bones[K(b.name)]=b);
 const inv=new THREE.Matrix4().copy(A.g.matrixWorld).invert(),tmp=new THREE.Matrix4();
 const restQ=b=>{tmp.multiplyMatrices(inv,b.matrixWorld);const p=new THREE.Vector3(),qq=new THREE.Quaternion(),s=new THREE.Vector3();tmp.decompose(p,qq,s);return {p,q:qq}};
 const R={};Object.keys(bones).forEach(n=>R[n]=restQ(bones[n]));const PR=restQ(bones.hips.parent);
 // 기존 기본 몸 숨기기
 [A.up,A.hip].forEach(g=>g.children.forEach(c=>{if(c.isMesh&&c.userData.base)c.visible=false}));
 const hideAll=g=>g.children.forEach(c=>{if(c===A.armL.el||c===A.armR.el||c===A.legL.knee||c===A.legR.knee)return;if(c.isMesh||c.isSkinnedMesh)c.visible=false});
 [A.armL.p,A.armL.el,A.armR.p,A.armR.el,A.legL.p,A.legL.knee,A.legR.p,A.legR.knee].forEach(hideAll);
 [A.armL.el,A.armR.el].forEach(el=>el.traverse(o=>{if(o.isMesh)o.visible=false}));
 const map=[['hips',[A.root,A.hip]],['spine',[A.root,A.hip,A.up]],['upperarm.L',[A.root,A.hip,A.up,A.armL.p]],['forearm.L',[A.root,A.hip,A.up,A.armL.p,A.armL.el]],['upperarm.R',[A.root,A.hip,A.up,A.armR.p]],['forearm.R',[A.root,A.hip,A.up,A.armR.p,A.armR.el]],['thigh.L',[A.root,A.hip,A.legL.p]],['shin.L',[A.root,A.hip,A.legL.p,A.legL.knee]],['thigh.R',[A.root,A.hip,A.legR.p]],['shin.R',[A.root,A.hip,A.legR.p,A.legR.knee]]].filter(m=>bones[m[0]]);
 const want={},cq=new THREE.Quaternion(),hp=new THREE.Vector3(),gi=new THREE.Matrix4();
 const CL=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),.09),CR=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-.09);/* 재승 11/24: 게임 기본 팔 벌림(5°)은 블렌더 몸에 이미 들어있어서 빼줌 */
 A._nb=()=>{map.forEach(([n,chain])=>{cq.identity();chain.forEach(g=>{cq.multiply(g.quaternion);if(g===A.armL.p)cq.multiply(CL);else if(g===A.armR.p)cq.multiply(CR)});want[n]=cq.clone().multiply(R[n].q)});
  map.forEach(([n])=>{const b=bones[n],pn=b.parent&&b.parent.isBone?K(b.parent.name):null;const pq=pn&&want[pn]?want[pn]:PR.q;b.quaternion.copy(pq.clone().invert().multiply(want[n]))});
  A.root.updateMatrixWorld(true);A.hip.getWorldPosition(hp);gi.copy(A.g.matrixWorld).invert();hp.applyMatrix4(gi);bones.hips.position.copy(hp.sub(PR.p).applyQuaternion(PR.q.clone().invert()))};
 A._nb();if(BARE||CLOTHED){const under=(o,g)=>{for(let p=o;p;p=p.parent)if(p===g)return true;return false};A.g.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&!(A.head&&under(o,A.head)))o.visible=false})}}

/* ================= 데이터 ================= */
const CAT=[['bedSingle','싱글 침대','f',0],['bedDouble','더블 침대','f',1],['loungeSofa','2인 소파','f',0],['loungeSofaLong','코너 소파','f',0],['loungeChair','1인 소파','f',0],['loungeDesignSofa','디자인 소파','f',3],['loungeDesignChair','디자인 체어','f',3],['chairCushion','쿠션 의자','f',1],['chairDesk','책상 의자','f',4],['chairRounded','나무 의자','f'],['benchCushion','벤치','f',1],['stoolBar','스툴','f',2],['desk','책상','f'],['table','테이블','f'],['tableRound','원형 테이블','f'],['tableCoffee','커피 테이블','f'],['tableCoffeeGlass','유리 테이블','f'],['sideTable','협탁','f'],['sideTableDrawers','서랍 협탁','f'],['cabinetBedDrawerTable','침대 협탁','f'],['bookcaseOpen','책장','f'],['bookcaseOpenLow','낮은 책장','f'],['bookcaseClosedWide','넓은 책장','f'],['cabinetTelevision','TV장','f'],['kitchenFridgeSmall','미니 냉장고','f'],['mirrorStand','스탠드 거울','f'],
['lampRoundFloor','스탠드','p'],['lampSquareFloor','무드등','p'],['lampRoundTable','테이블 램프','p',0,1],['pottedPlant','큰 화분','p'],['plantSmall1','작은 화분','p',0,1],['plantSmall2','선인장','p',0,1],['plantSmall3','다육이','p',0,1],['televisionModern','TV','p',0,1],['televisionVintage','옛날 TV','p',0,1],['laptop','노트북','p',0,1],['computerScreen','모니터','p',0,1],['computerKeyboard','키보드','p',0,1],['radio','라디오','p',0,1],['speaker','스피커','p'],['books','책','p',0,1],['pillow','쿠션','p',1,1],['pillowBlue','납작 쿠션','p',0,1],['trashcan','휴지통','p'],['cardboardBoxOpen','택배 상자','p'],['kitchenCoffeeMachine','커피머신','p',0,1],['coatRackStanding','옷걸이','p'],
['rugRound','원형 러그','r',1],['rugRectangle','사각 러그','r',1],['rugRounded','둥근 러그','r',0],['rugSquare','정사각 러그','r',2]];
const CATM={};CAT.forEach(c=>CATM[c[0]]={k:c[0],n:c[1],tab:c[2],f:c[3]||0,small:!!c[4]});
const WALLS=[{n:'크림',c:'#f5f1e6'},{n:'세이지',c:'#dfe7d6'},{n:'피치',c:'#f5e3d3'},{n:'스카이',c:'#dbe7ef'},{n:'라일락',c:'#e7e1f1'},{n:'체크',c:'#f0f0ee',p:'check',c2:'#a3a3a1'},{n:'스트라이프',c:'#f5f1e6',p:'stripe',c2:'#e2d6bd'},{n:'차콜',c:'#55555a'}];
const FLOORS=[{n:'원목',c:'#dbbb8e',p:'plank',c2:'#c9a878'},{n:'밝은 원목',c:'#ecdabc',p:'plank',c2:'#dcc7a3'},{n:'체크 타일',c:'#f3f3f1',p:'check',c2:'#3f3f42'},{n:'카펫',c:'#d5cec1'},{n:'민트 타일',c:'#e3f1ec',p:'check',c2:'#c2e0d7'},{n:'다크 우드',c:'#6a5f59',p:'plank',c2:'#5a504b'}];
const STATUS=[['rest','쉬는 중','stand'],['work','과제 중','work'],['coffee','커피 수혈 중','coffee'],['sleep','자는 중','sleep'],['happy','신나요','happy'],['phone','폰 보는 중','phone'],['sit','멍 때리는 중','sit'],['chill','소파에서 쉬는 중','sit']];
const STM={};STATUS.forEach(s=>STM[s[0]]={id:s[0],t:s[1],pose:s[2]});
const DECO={window:['창문',1.5,1.6],frame:['액자',.8,1],poster:['포스터',.9,1.2],clock:['시계',.7,.7],shelf:['선반',1.4,.6],aircon:['에어컨',1.5,.45],mirror:['전신거울',.7,1.5],tart:['케이스 포스터',.9,1.2],mycase:['내 케이스',.5,.95],neon:['PeaPod 네온',1.4,.62]};
const SZ={};
/* 배치 도우미: ['B',가구,x,색] 뒷벽에 붙임 / ['L',가구,z,색] 왼쪽 벽에 붙임 / ['F',가구,x,z,방향,색] 자유 */
function growRoom(r){if(!r||r.sz)return r;const sh=v=>typeof v==='number'?v-RMD:v,ob=v=>typeof v==='number'?(v>3?v+RMD:v-RMD):v;(r.items||[]).forEach(i=>{i.x=sh(i.x);i.z=sh(i.z)});(r.deco||[]).forEach(d=>{d.u=sh(d.u)});if(Array.isArray(r.spot))r.spot=[sh(r.spot[0]),sh(r.spot[1])];if(Array.isArray(r.mbox))r.mbox=[ob(r.mbox[0]),ob(r.mbox[1])];r.sz=1;return r}
function lay(list){return list.map(e=>{const k=e[1],s=SZ[k];if(e[0]==='B')return {k:k,x:e[2],z:-3+s.z/2+.04,r:0,f:e[3]==null?CATM[k].f:e[3]};
 if(e[0]==='L')return {k:k,x:-3+s.z/2+.04,z:e[2],r:1,f:e[3]==null?CATM[k].f:e[3]};return {k:k,x:e[2],z:e[3],r:e[4]||0,f:e[5]==null?CATM[k].f:e[5]}})}
const D=(k,w,u,v,c)=>({k:k,w:w,u:u,v:v,c:c||0});
function myRoom(){return growRoom(myRoom0())}
function myRoom0(){return {wall:0,floor:0,spot:[.9,1.6],items:lay([['B','bedSingle',-2.32,0],['B','cabinetBedDrawerTable',-1.28],['F','lampRoundTable',-1.28,-2.7],['B','pottedPlant',-.6],['B','bookcaseOpen',.3],['B','desk',1.95],['F','laptop',1.85,-2.5],['F','plantSmall2',2.55,-2.7],['F','chairDesk',1.95,-1.5,2,1],['L','loungeSofa',1.3,0],['F','pillow',-2.6,.7,1,1],['F','rugRound',-.9,1.3,0,1],['F','tableCoffee',-1.05,1.3,1],['F','books',-1.05,1.0],['F','lampRoundFloor',-2.72,2.74]]),
 deco:[D('window','B',-1.8,2.05),D('clock','B',-.5,2.6),D('frame','B',1.95,2.05,0),D('poster','L',-1.6,2.05,1)],
 notes:[{t:'집들이 언제 해?',from:'민지',c:0},{t:'소파 색 예쁘다',from:'하린',c:2},{t:'과제 화이팅',from:'서준',c:3}]}}
let FR=[],FRM={};
function mkFriends(){FR=[
 {id:'minji',name:'민지',status:'coffee',look:{skin:0,face:'smile',hair:'long',hairC:1,top:'knit',bot:'longskirt',shoe:'loafer',shoeC:0,acc:'none',accC:1},
  room:{wall:2,floor:1,spot:[2.2,.3],items:lay([['B','bedDouble',-1.9,5],['B','sideTableDrawers',-.2],['F','lampRoundTable',-.2,-2.72],['B','bookcaseClosedWide',1.9],['F','plantSmall1',1.5,-2.7],['F','rugRound',.6,1.25,0,5],['F','tableRound',.6,1.25],['F','chairCushion',.6,-.15,0,1],['F','chairCushion',.6,2.6,2,1],['L','loungeChair',1.7,1],['F','pottedPlant',-2.65,2.72],['F','lampSquareFloor',2.8,-2.05]]),
   deco:[D('window','B',-1.9,2.1),D('mirror','L',-1.2,1.95),D('frame','B',1.9,2.45,2)],notes:[{t:'오늘 카페 갈 사람',from:'민지',c:1}]}},
 {id:'seojun',name:'서준',status:'work',look:{skin:1,face:'dot',hair:'short',hairC:0,top:'hood',bot:'slacks',shoe:'sneaker',shoeC:0,acc:'headphone',accC:1},
  room:{wall:7,floor:2,spot:[1,.3],items:lay([['B','desk',-1.9],['F','computerScreen',-1.9,-2.72],['F','computerKeyboard',-1.9,-2.35],['F','chairDesk',-1.9,-1.5,2,4],['B','kitchenFridgeSmall',-.55],['B','speaker',.14],['B','cabinetTelevision',1.25],['F','televisionModern',1.25,-2.72],['B','speaker',2.55],['L','loungeDesignSofa',1.2,4],['F','rugSquare',-.7,1.2,0,3],['F','tableCoffeeGlass',-1.1,1.2,1],['F','trashcan',-2.78,-.55],['F','cardboardBoxOpen',2.4,2.5]]),
   deco:[D('aircon','B',1.25,2.9),D('poster','B',-1.9,2.25,1),D('clock','L',-1.6,2.5)],notes:[{t:'건들지 마시오',from:'서준',c:3}]}},
 {id:'harin',name:'하린',status:'sleep',look:{skin:0,face:'dot',hair:'bun',hairC:3,top:'tee',bot:'shorts',shoe:'sneaker',shoeC:5,acc:'none',accC:1},
  room:{wall:4,floor:3,spot:[.4,1.7],items:lay([['L','bedSingle',-2.3,8],['B','bookcaseOpenLow',.2],['F','plantSmall3',.2,-2.72],['B','bookcaseOpen',1.2],['B','pottedPlant',2.02],['B','coatRackStanding',2.6],['L','benchCushion',1.5,6],['F','rugRounded',.5,1.1,0,8],['F','loungeChair',1.9,.9,3,8],['F','lampRoundFloor',-2.75,-1.35],['F','plantSmall1',-.3,.5]]),
   deco:[D('window','B',-1.6,2.1),D('shelf','B',.2,1.95),D('frame','L',-2.2,2.05,3)],notes:[{t:'깨우지 마',from:'하린',c:2}]}},
 {id:'doyun',name:'도윤',status:'happy',look:{skin:2,face:'big',hair:'curly',hairC:2,top:'shirt',bot:'jeans',shoe:'longboot',shoeC:1,acc:'cap',accC:9},
  room:{wall:3,floor:4,spot:[.5,2.1],items:lay([['B','loungeSofaLong',-1.85,7],['B','sideTable',.5],['F','televisionVintage',.5,-2.72],['B','bookcaseOpen',1.65],['B','lampRoundFloor',2.6],['F','rugRectangle',-.9,.2,0,6],['F','tableCoffee',-1.2,-.1],['F','radio',-1.2,-.1],['F','stoolBar',1.4,1,0,2],['L','benchCushion',2,9],['F','pottedPlant',2.65,2.6]]),
   deco:[D('poster','B',-1.85,2.3,0),D('clock','B',.5,2.4),D('window','L',-.7,2.1)],notes:[{t:'놀러 와',from:'도윤',c:0}]}}];
 FRM={};FR.forEach(f=>FRM[f.id]=f)}
const KEY='peapod_room_v2'+((location.protocol==='file:'||/[?&]demo=1(&|$)/.test(location.search))?'_demo':'');let ST;
function defState(){return {look:{skin:0,face:'dot',hair:'bob',hairC:0,top:'hood',bot:'jeans',shoe:'sneaker',shoeC:0,acc:'none',accC:1},status:'rest',room:myRoom(),fn:{}}}
function loadState(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.room&&s.look){s.room.items=s.room.items.filter(i=>CATM[i.k]);s.room.deco=s.room.deco.filter(d=>DECO[d.k]);s.fn=s.fn||{};return s}}catch(e){}return defState()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}}

/* ================= 방 ================= */
function ptex(sp,rx,ry){if(sp.draw){const t=ctex(256,256,sp.draw);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);return t}const t=ctex(128,128,(x,w,h)=>{x.fillStyle=sp.c;x.fillRect(0,0,w,h);x.fillStyle=sp.c2||sp.c;
  if(sp.p==='check'){x.fillRect(0,0,w/2,h/2);x.fillRect(w/2,h/2,w/2,h/2)}
  else if(sp.p==='stripe'){x.fillRect(0,0,w/4,h);x.fillRect(w/2,0,w/4,h)}
  else if(sp.p==='plank'){for(let i=0;i<4;i++){x.fillRect(0,i*32,w,2);x.fillRect(i%2?40:96,i*32,2,32)}}});
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);return t}

/* ================= 케이스 테마 (knock 색 입히기 7번: 케이스 디자인 = 방 테마) =================
   실물 케이스 디자인 하나 = 방 테마 하나. 그 케이스를 산 사람만 열림 (코인으로는 못 삼).
   테마 = 벽지 + 바닥 + 패브릭 색(소파·침대·러그) + 케이스 그림 포스터.
   케이스 디자인은 데모 사이트(knock-demo)의 직접 그린 디자인 3개에서 가져옴: 노을 구름 / 곰돌이 낙서 / knock 문. */
const THM={
 sunset:{n:'노을 구름',fab:'#ee9f86',
  wall:{n:'노을 구름',c:'#f6d3bf',rx:1,ry:1,draw:(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#f2ab93');g.addColorStop(.45,'#f7cdb6');g.addColorStop(1,'#fbeee2');x.fillStyle=g;x.fillRect(0,0,w,h);
   x.fillStyle='rgba(255,226,170,.9)';x.beginPath();x.ellipse(w*.72,h*.42,26,44,0,0,7);x.fill();
   x.fillStyle='rgba(255,255,255,.88)';[[.18,.2,34,9],[.3,.24,22,7],[.55,.14,30,8],[.82,.26,36,9],[.92,.3,20,6],[.4,.36,26,7]].forEach(e=>{x.beginPath();x.ellipse(e[0]*w,e[1]*h,e[2],e[3],0,0,7);x.fill()})}},
  floor:{n:'노을 원목',c:'#f0dcc4',p:'plank',c2:'#e2c6a6'},
  art:(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ef9f86');g.addColorStop(.6,'#f8d2b8');g.addColorStop(1,'#fdf0e3');x.fillStyle=g;x.fillRect(0,0,w,h);
   x.fillStyle='#ffd99c';x.beginPath();x.arc(w/2,h*.62,30,PI,0);x.fill();x.fillStyle='#fbeee2';x.fillRect(0,h*.62,w,h);
   x.fillStyle='#fff';[[.25,.3,26,9],[.7,.22,30,10],[.5,.45,20,7]].forEach(e=>{x.beginPath();x.ellipse(e[0]*w,e[1]*h,e[2],e[3],0,0,7);x.fill()})}},
 doodle:{n:'곰돌이 낙서',fab:'#c99a72',
  wall:{n:'곰돌이 낙서',c:'#fbf8f1',rx:3,ry:1.8,draw:(x,w,h)=>{x.fillStyle='#fbf8f1';x.fillRect(0,0,w,h);x.strokeStyle='#9a7458';x.lineWidth=3;x.lineCap='round';
   const bear=(cx,cy,s)=>{x.beginPath();x.arc(cx,cy,14*s,0,7);x.stroke();[-1,1].forEach(q=>{x.beginPath();x.arc(cx+q*11*s,cy-11*s,5*s,0,7);x.stroke()});x.fillStyle='#9a7458';[-1,1].forEach(q=>{x.beginPath();x.arc(cx+q*5*s,cy-2*s,1.8*s,0,7);x.fill()});x.beginPath();x.ellipse(cx,cy+5*s,4.5*s,3.2*s,0,0,7);x.stroke()};
   bear(w*.27,h*.3,1.6);bear(w*.75,h*.76,1.6);x.strokeStyle='#e7b3a4';x.lineWidth=2.5;[[.78,.22],[.2,.8]].forEach(p=>{const cx=p[0]*w,cy=p[1]*h;x.beginPath();x.moveTo(cx,cy+5);x.bezierCurveTo(cx-9,cy-3,cx-4,cy-9,cx,cy-3);x.bezierCurveTo(cx+4,cy-9,cx+9,cy-3,cx,cy+5);x.stroke()})}},
  floor:{n:'곰돌이 카펫',c:'#efe6d8',rx:4,ry:4,draw:(x,w,h)=>{x.fillStyle='#efe6d8';x.fillRect(0,0,w,h);x.fillStyle='#e3d5c0';for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.beginPath();x.arc(i*64+(j%2?32:0)+16,j*64+16,5,0,7);x.fill()}}},
  art:(x,w,h)=>{x.fillStyle='#fbf6ec';x.fillRect(0,0,w,h);x.strokeStyle='#8a664c';x.lineWidth=4;x.lineCap='round';const cx=w/2,cy=h*.5;
   x.beginPath();x.arc(cx,cy,38,0,7);x.stroke();[-1,1].forEach(q=>{x.beginPath();x.arc(cx+q*30,cy-30,12,0,7);x.stroke()});x.fillStyle='#8a664c';[-1,1].forEach(q=>{x.beginPath();x.arc(cx+q*13,cy-6,4,0,7);x.fill()});
   x.beginPath();x.ellipse(cx,cy+12,11,8,0,0,7);x.stroke();x.fillStyle='#f0b7a7';[-1,1].forEach(q=>{x.beginPath();x.ellipse(cx+q*24,cy+8,7,4,0,0,7);x.fill()})}},
 door:{n:'PeaPod 문',fab:'#6f8a6a',
  wall:{n:'PeaPod 문',c:'#e2e9da',rx:2,ry:1,draw:(x,w,h)=>{x.fillStyle='#e2e9da';x.fillRect(0,0,w,h);const y0=h*.6;x.fillStyle='#b7c8ad';x.fillRect(0,y0,w,h-y0);
   x.fillStyle='#fbfaf5';x.fillRect(0,y0-5,w,8);x.strokeStyle='#a6b99c';x.lineWidth=3;for(let i=0;i<4;i++)x.strokeRect(i*64+9,y0+16,46,h-y0-30)}},
  floor:{n:'짙은 원목',c:'#7d6250',p:'plank',c2:'#6a5242'},
  art:(x,w,h)=>{x.fillStyle='#e2e9da';x.fillRect(0,0,w,h);x.fillStyle='#c79a6b';x.fillRect(w*.26,h*.14,w*.48,h*.76);x.fillStyle='#6f8a6a';x.fillRect(w*.3,h*.18,w*.4,h*.72);
   x.strokeStyle='#5d7659';x.lineWidth=3;x.strokeRect(w*.36,h*.25,w*.28,h*.24);x.strokeRect(w*.36,h*.55,w*.28,h*.26);x.fillStyle='#e8c65a';x.beginPath();x.arc(w*.64,h*.54,4.5,0,7);x.fill();
   x.fillStyle='#2f2d2b';x.font='italic 900 17px sans-serif';x.textAlign='center';x.fillText('peapod',w/2,h*.1+4)}}};
const THK=Object.keys(THM);
// 테마 패브릭 색은 FAB 끝에 붙여서 기존 색 바꾸기와 같이 씀
THK.forEach(k=>{THM[k].fi=FAB.length;FAB.push(THM[k].fab)});
const FABLE={};function fabOk(k){if(!MD[k])return false;if(FABLE[k]==null)FABLE[k]=!!inst(k).userData.fabable;return FABLE[k]}
const THA={};function themeArt(k){return THA[k]||(THA[k]=ctex(128,160,THM[k].art))}
function applyTheme(d,k){const old=d.theme;d.theme=k||null;d.deco=(d.deco||[]).filter(dc=>dc.k!=='tart');
 if(k){const T=THM[k];(d.items||[]).forEach(it=>{if(fabOk(it.k))it.f=T.fi});
  const hasP=d.deco.findIndex(dc=>dc.k==='poster');const pos=hasP>=0?d.deco.splice(hasP,1)[0]:null;d.deco.push(D('tart',pos?pos.w:'L',pos?pos.u:-1.6,pos?pos.v:2.05,THK.indexOf(k)))}
 else if(old){d.deco.push(D('poster','L',-1.6,2.05,1))}}

function shell(d,base){const TT=d.theme&&THM[d.theme],g=new THREE.Group(),ws=TT?TT.wall:(WALLS[d.wall]||WALLS[0]),fs=TT?TT.floor:(FLOORS[d.floor]||FLOORS[0]),H=3.3;
 const side=mat(fs.c);side.color.multiplyScalar(.8);
 const fl=new THREE.Mesh(G.box(2*RMH,.3,2*RMH),[side,side,new THREE.MeshStandardMaterial({map:ptex(fs,(fs.rx||3)*RMH/3,(fs.ry||3)*RMH/3),roughness:.92}),side,side,side]);fl.position.y=-.15;fl.receiveShadow=true;g.add(fl);
 const out=mat(ws.c);out.color.multiplyScalar(.88);const capM=mat('#fdfcf8'),rx=ws.rx||(ws.p==='check'?3:ws.p==='stripe'?6:1),ry=ws.ry||(ws.p==='check'?1.8:1);
 const wm=()=>new THREE.MeshStandardMaterial({map:ptex(ws,rx*RMH/3,ry),roughness:.95});
 const wl=new THREE.Mesh(G.box(.2,H+.3,2*RMH+.2),[wm(),out,capM,out,out,out]);wl.position.set(-(RMH+.1),H/2-.15,-.1);
 const wb=new THREE.Mesh(G.box(2*RMH,H+.3,.2),[out,out,capM,out,wm(),out]);wb.position.set(0,H/2-.15,-(RMH+.1));
 [wl,wb].forEach(w=>{w.receiveShadow=true;g.add(w)});
 const bb=mat(d.wall===7?'#3d3d41':'#fdfcf8');mesh(G.box(.04,.16,2*RMH),bb,-(RMH-.02),.08,0,g);mesh(G.box(2*RMH,.16,.04),bb,0,.08,-(RMH-.02),g);
 if(base)mesh(G.box(2*RMH+.2,3.3,2*RMH+.2),'#f3f0e9',-.1,-.3-1.65,-.1,g);
 return {g:g,fl:fl}}
function artTex(seed){return ctex(128,160,(x,w,h)=>{let s=seed*7919+13;const rnd=()=>{s=(s*9301+49297)%233280;return s/233280};
 const pal=[['#f3ead8','#d98f6c','#8fa98a','#5d6b7a'],['#e9efe6','#e8c65a','#7aa7c7','#2f2d2b'],['#f6e4dd','#c9463d','#e6b8b0','#8fa98a'],['#e7e9f2','#b79ad6','#5d6b7a','#e8c65a']][seed%4];
 x.fillStyle=pal[0];x.fillRect(0,0,w,h);for(let i=0;i<4;i++){x.fillStyle=pal[1+i%3];x.beginPath();x.ellipse(rnd()*w,rnd()*h,18+rnd()*34,12+rnd()*26,rnd()*3,0,7);x.fill()}})}
function mkDeco(k,c){const g=new THREE.Group(),w=DECO[k][1],h=DECO[k][2],wood='#dcaa76',wh='#fbfaf5';c=c||0;
 const pl=(pw,ph,m,z)=>{const a=new THREE.Mesh(new THREE.PlaneGeometry(pw,ph),m);a.position.z=z;a.receiveShadow=true;g.add(a);return a};
 if(k==='window'){mesh(G.box(w,h,.08),wh,0,0,.04,g);pl(w-.2,h-.2,new THREE.MeshBasicMaterial({map:ctex(128,128,(x,W,Hh)=>{const gr=x.createLinearGradient(0,0,0,Hh);gr.addColorStop(0,'#a9d4ee');gr.addColorStop(1,'#e8f4f6');x.fillStyle=gr;x.fillRect(0,0,W,Hh);x.fillStyle='#fff';[[36,44,26,11],[86,76,30,12],[62,36,18,8]].forEach(e=>{x.beginPath();x.ellipse(e[0],e[1],e[2],e[3],0,0,7);x.fill()})})}),.085);
  mesh(G.box(.05,h-.2,.03),wh,0,0,.095,g);mesh(G.box(w-.2,.05,.03),wh,0,0,.095,g);mesh(G.box(w+.14,.06,.2),wh,0,-h/2,.1,g)}
 else if(k==='frame'){mesh(G.box(w,h,.06,.02),wood,0,0,.03,g);pl(w-.16,h-.16,new THREE.MeshStandardMaterial({map:artTex(c),roughness:.9}),.062)}
 else if(k==='mycase'){mesh(G.box(w,h,.05,.06),'#fbfaf5',0,0,.025,g);pl(w-.05,h-.05,new THREE.MeshStandardMaterial({map:caseTex(THK[c]||'sunset'),roughness:.6}),.052);mesh(G.box(w*.7,.05,.14),'#dcaa76',0,-h/2-.02,.07,g)}
 else if(k==='neon'){mesh(G.box(w,h,.04,.03),'#2f2d2b',0,0,.02,g);pl(w-.08,h-.08,new THREE.MeshBasicMaterial({transparent:true,map:ctex(256,112,(x,W,Hh)=>{x.font='italic 900 64px sans-serif';x.textAlign='center';x.textBaseline='middle';x.shadowColor='#ff8fb1';x.shadowBlur=18;x.fillStyle='#ffd1e0';x.fillText('peapod',W/2,Hh/2+4);x.fillText('peapod',W/2,Hh/2+4)})}),.045)}
 else if(k==='cork'){mesh(G.box(w,h,.05,.02),'#a97b50',0,0,.025,g);pl(w-.08,h-.08,new THREE.MeshStandardMaterial({map:corkTex(),roughness:.95}),.052)}
 else if(k==='tart')pl(w,h,new THREE.MeshStandardMaterial({map:themeArt(THK[c]||THK[0]),roughness:.9}),.012);
 else if(k==='poster')pl(w,h,new THREE.MeshStandardMaterial({map:artTex(c+2),roughness:.9}),.012);
 else if(k==='clock'){mesh(G.cyl(.33,.33,.05),wh,0,0,.03,g).rotation.x=PI/2;mesh(G.tor(.33,.03),'#2f2d2b',0,0,.04,g);mesh(G.box(.03,.2,.02),'#2f2d2b',0,.09,.065,g);mesh(G.box(.025,.26,.02),'#2f2d2b',.09,.06,.065,g).rotation.z=-1}
 else if(k==='shelf'){mesh(G.box(w,.06,.32,.015),wood,0,-.2,.17,g);[[-.5,'#8fa98a',.3],[-.4,'#ece3cf',.26],[-.31,'#d98f6c',.32],[-.2,'#5d6b7a',.24]].forEach(b=>mesh(G.box(.08,b[2],.2,.01),b[1],b[0],-.17+b[2]/2,.17,g));mesh(G.cyl(.08,.06,.12),'#c7835a',.42,-.11,.17,g);mesh(G.sph(.1),'#6aa86a',.42,.03,.17,g)}
 else if(k==='aircon'){mesh(G.box(w,h,.3,.07),wh,0,0,.15,g);mesh(G.box(w-.2,.04,.02),'#cfd5d6',0,-.13,.305,g);mesh(G.sph(.015),'#7fbf6f',w/2-.15,.1,.3,g)}
 else if(k==='mirror'){mesh(G.box(w,h,.06,.05),wood,0,0,.03,g);pl(w-.12,h-.12,new THREE.MeshBasicMaterial({map:ctex(64,128,(x,W,Hh)=>{const gr=x.createLinearGradient(0,0,W,Hh);gr.addColorStop(0,'#f0f5f6');gr.addColorStop(.5,'#d8e4e7');gr.addColorStop(1,'#f0f5f6');x.fillStyle=gr;x.fillRect(0,0,W,Hh)})}),.062)}
 g.userData={kind:'deco',k:k,w:w,h:h};return g}
const NC=['#ffe98a','#ffd3cf','#cfeedd','#d6e4ff'];
function mkNote(n){const t=ctex(256,256,(x,W,H)=>{x.fillStyle=NC[(n.c||0)%4];x.fillRect(0,0,W,H);x.fillStyle='rgba(0,0,0,.06)';x.fillRect(0,0,W,24);x.fillStyle='#3a3530';x.font='bold 34px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';x.textBaseline='top';
  let ln='',y=44,n3=0;for(const ch of [...n.t]){if(x.measureText(ln+ch).width>214){if(n3===2){ln=ln.slice(0,-1)+'…';break}x.fillText(ln,20,y);y+=44;n3++;ln=ch}else ln+=ch}x.fillText(ln,20,y);
  x.font='600 23px -apple-system,"Apple SD Gothic Neo",sans-serif';x.fillStyle='rgba(0,0,0,.45)';x.fillText('- '+n.from,20,212)});
 const m=new THREE.Mesh(new THREE.PlaneGeometry(.5,.5),new THREE.MeshStandardMaterial({map:t,roughness:.95}));m.userData={kind:'note',n:n};m.receiveShadow=true;return m}
const BEDS=['bedSingle','bedDouble'],SEATS=['loungeSofa','loungeDesignSofa','loungeChair','loungeDesignChair','loungeSofaLong','benchCushion','chairCushion','chairDesk','chairRounded'];
function Room(d,opt){growRoom(d);const T=this;T.d=d;T.opt=opt||{};T.g=new THREE.Group();T.items=[];T.decos=[];T.notes=[];T.sh=shell(d,T.opt.base);T.g.add(T.sh.g);
 d.items.forEach(it=>T.addItem(it));d.deco.forEach(dc=>T.addDeco(dc));T.restack();T.setNotes([])}
Room.prototype.reshell=function(){this.g.remove(this.sh.g);freeG(this.sh.g);this.sh=shell(this.d,this.opt.base);this.g.add(this.sh.g)};
Room.prototype.addItem=function(it){const p=inst(it.k,it.f);if(it.t!=null)applyTint(p,it.t);p.userData.kind='item';p.userData.it=it;this.g.add(p);this.items.push(p);this.clampItem(p);this.poseItem(p);return p};
Room.prototype.half=function(p){const s=p.userData.sz,o=p.userData.it.r%2;return [(o?s.z:s.x)/2,(o?s.x:s.z)/2]};
Room.prototype.clampItem=function(p){const it=p.userData.it,h=this.half(p),m=RMH-.02;it.x=clamp(it.x,-m+h[0],m-h[0]);it.z=clamp(it.z,-m+h[1],m-h[1])};
Room.prototype.poseItem=function(p){const it=p.userData.it;p.position.set(it.x,(p.userData.y||0)+(p.userData.lift||0),it.z);p.rotation.y=it.r*PI/2};
Room.prototype.restack=function(){let rug=0;for(const p of this.items){const c=CATM[p.userData.k],it=p.userData.it;let y=0;
  if(c.tab==='r')y=(rug++)*.006;
  else if(c.small)for(const q of this.items){const cq=CATM[q.userData.k];if(q===p||cq.small||cq.tab==='r')continue;const h=this.half(q),qi=q.userData.it;if(Math.abs(it.x-qi.x)<=h[0]&&Math.abs(it.z-qi.z)<=h[1])y=Math.max(y,q.userData.sz.y*(SURF[q.userData.k]||1))}
  p.userData.y=y;p.position.y=y+(p.userData.lift||0)}};
Room.prototype.removeItem=function(p){this.g.remove(p);this.items.splice(this.items.indexOf(p),1);const i=this.d.items.indexOf(p.userData.it);if(i>=0)this.d.items.splice(i,1);this.restack()};
Room.prototype.addDeco=function(dc){const g=mkDeco(dc.k,dc.c);g.userData.dc=dc;this.g.add(g);this.decos.push(g);this.poseDeco(g);return g};
Room.prototype.poseDeco=function(g){const dc=g.userData.dc,w=g.userData.w,h=g.userData.h;dc.u=clamp(dc.u,-(RMH-.05)+w/2,(RMH-.05)-w/2);dc.v=clamp(dc.v,h/2+.25,3.25-h/2);
 if(dc.w==='B'){g.position.set(dc.u,dc.v,-RMH);g.rotation.y=0}else{g.position.set(-RMH,dc.v,dc.u);g.rotation.y=PI/2}};
Room.prototype.removeDeco=function(g){this.g.remove(g);freeG(g);this.decos.splice(this.decos.indexOf(g),1);const i=this.d.deco.indexOf(g.userData.dc);if(i>=0)this.d.deco.splice(i,1)};
Room.prototype.setNotes=function(list){this.notes.forEach(m=>{this.g.remove(m);freeG(m)});this.notes=[];list.slice(-12).forEach((n,i)=>{const m=mkNote(n),col=i%4,row=(i/4)|0,j=((i*37)%7-3)/3;m.position.set(-(RMH-.015),2.85-row*.56+j*.03,.55+col*.56);m.rotation.set(0,PI/2,j*.09);this.g.add(m);this.notes.push(m)})};
Room.prototype.place=function(av,status,spot,pick){const T=this,st=STM[status]||STM.rest;let pose=st.pose;if(av.g.parent!==T.g)T.g.add(av.g);
 const fnd=ks=>{if(pick&&ks.indexOf(pick.userData.k)>=0)return pick;if(spot){try{const c=T.items.find(p=>{if(ks.indexOf(p.userData.k)<0)return false;const a=approachOf(p);return Math.hypot(a[0]-spot[0],a[1]-spot[1])<.45});if(c)return c}catch(e){}}for(const k of ks){const p=T.items.find(p=>p.userData.k===k);if(p)return p}};
 const off=(p,dx,dz)=>{const a=p.rotation.y;return [p.position.x+Math.cos(a)*dx+Math.sin(a)*dz,p.position.z-Math.sin(a)*dx+Math.cos(a)*dz]};
 let x=spot?spot[0]:.7,z=spot?spot[1]:1.5,yaw=PI/4,y=0,seat=null;
 av._on=null;const frontOf=it=>approachOf(it);
 if(pose==='sleep'){const b=fnd(BEDS);if(b){av._on=frontOf(b);const o=off(b,b.userData.k==='bedDouble'?-.5:0,.94);x=o[0];z=o[1];yaw=b.rotation.y;y=b.userData.sz.y*SURF[b.userData.k]}}
 else if(pose==='sit'||pose==='work'){const s=fnd(pose==='work'?['chairDesk','chairRounded'].concat(SEATS):SEATS);if(s){av._on=frontOf(s);const o=off(s,s.userData.k==='loungeSofaLong'?.55:0,0);x=o[0];z=o[1];yaw=s.rotation.y;seat=s.userData.sz.y*SURF[s.userData.k]/AS;pose+='C'}else pose+='F'}
 av.g.position.set(x,y,z);av.yawT=yaw;av.noLaptop=pose==='workC'&&T.items.some(p=>(p.userData.k==='laptop'||p.userData.k==='computerScreen')&&Math.hypot(p.position.x-x,p.position.z-z)<1.4);av.setPose(pose,seat);av.snap();av.apply(0)};
Room.prototype.blocked=function(x,z){return this.items.some(p=>{const c=CATM[p.userData.k];if(c.tab==='r'||c.small)return false;const h=this.half(p),it=p.userData.it;return Math.abs(x-it.x)<h[0]+.18&&Math.abs(z-it.z)<h[1]+.18})};

/* ================= 화면 전환 ================= */
let view='room',prevView='room',cur=null,me=null,edit=false,sel=null,selMark=null,VG=null,picks=[],fid=null,myBub=null;
const CAMS={sqx:{tx:-.75,ty:.6,tz:-.75,hw:3.25,hh:7.2,sh:-.07,sb:11,dir:'sq'},door:{tx:-.3,ty:1.35,tz:0,hw:2.25,hh:2.7,sh:.04,sb:6,dir:'front'},room:{tx:0,ty:1.15,tz:0,hw:4.6*RMH/3,hh:5.5*RMH/3,sh:.13,sb:10,dir:'iso'},edit:{tx:0,ty:1.15,tz:0,hw:4.9*RMH/3,hh:7.4*RMH/3,sh:.42,sb:10,dir:'iso'},sq:{tx:0,ty:1.25,tz:0,hw:3.7,hh:4.2,sh:0,sb:9,dir:'iso'},apt:{tx:0,ty:.4,tz:0,hw:9.2*RMH/3,hh:11.5*RMH/3,sh:-.05,/* 재승 11/22: 아파트 조금 당겨서 화면 채우기 (원래 hw:10, sh:0) */sb:18,dir:'iso'},av:CB?{tx:0,ty:AS*(.74*CB.leg+.75*CB.body+.25*CB.head)*.56,tz:0,hw:AS*(.74*CB.leg+.75*CB.body+.25*CB.head)*.65,hh:AS*(.74*CB.leg+.75*CB.body+.25*CB.head)*1.14,sh:.36,sb:4,dir:'front'}:{tx:0,ty:1.2,tz:0,hw:1.25,hh:2.4,sh:.36,sb:4,dir:'front'}};
function ground(){const m=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.ShadowMaterial({opacity:.13}));m.rotation.x=-PI/2;m.receiveShadow=true;VG.add(m)}
function placeFree(av,status,x,z){const st=STM[status]||STM.rest;let pose=st.pose,y=0;VG.add(av.g);if(av.bed){VG.remove(av.bed);av.bed=null}
 if(pose==='sleep'){const b=inst('bedSingle',1);b.position.set(x,0,z);b.rotation.y=PI/4;VG.add(b);av.bed=b;y=b.userData.sz.y*SURF.bedSingle;x+=Math.sin(PI/4)*.94;z+=Math.cos(PI/4)*.94}
 else if(pose==='sit'||pose==='work')pose+='F';
 av.tag=/F$/.test(pose)?.72:0;av.g.position.set(x,y,z);av.yawT=PI/4;av.setPose(pose);av.snap();av.apply(0)}
function bubble(av,txt){return label('bub',txt,()=>av.headPos(.36),-24)}
function go(v,arg){try{dn=null}catch(x){}try{if(v!==view)clearTimeout(nbanner.t)}catch(x){}try{const bg=document.getElementById('beang');if(bg&&bg._x)bg._x()}catch(x){}try{const g=window.__ppG;if(g&&g.alive){/* 놀이터 게임 중 화면이 바뀌면 거기까지 정산 */try{g.onX&&g.onX()}catch(x){}g.close()}}catch(x){}if(v==='av'&&view!=='av'){try{window.__ppLook0=JSON.stringify(ST.look)}catch(x){}}if(v!==view){RZ=1;RPX=0;RPZ=0}['beang','ppgame','mailov'].forEach(i=>{const e=document.getElementById(i);if(e)e.remove()});if(v==='room')window.__roomN=(window.__roomN||0)+1;/* 재승: 내 방 들어온 횟수 */
 {const oV=VG,oA=AVS.map(a=>a.g);if(VG)S.remove(VG);AVS.slice().forEach(a=>a.dispose());if(window.ppFree)setTimeout(()=>{try{if(oV)ppFree(oV);oA.forEach(g=>ppFree(g))}catch(e){}},90)}clearLabels();VG=new THREE.Group();S.add(VG);cur=null;sel=null;selMark=null;edit=false;picks=[];fid=null;myBub=null;hideSel();closeSheet();$('#lbl').classList.remove('hide');
 DOOR=null;SQX=null;SSN=null;MBOX=null;PET=null;PETX=[];GARD=null;TALK=[];if(v!=='av'&&v!=='friend'&&v!=='door')prevView=v;view=v;$('#app').className='v-'+v;
 if(v==='room'){eco();if(ST.cases.length&&!ST.room.deco.some(x=>x.k==='mycase'))ST.room.deco.push(D('mycase','L',.25,1.85,THK.indexOf(ST.cases[0])));ensureCork();cur=new Room(ST.room);VG.add(cur.g);placeMailbox(cur,true);me=new Avatar(ST.look);cur.place(me,ST.status,ST.room.spot);myBub=bubble(me,STM[ST.status].t);footprints(cur,today().friends);GARD=spawnGarden(cur,myGarden(),'me',[ST.room.spot]);PETX=spawnPets(cur,petList(ST.room),[ST.room.spot,[GARD.sp[0],GARD.sp[1]]]);PET=PETX[0]||null;showVisitor()}
 else if(v==='friend'){const f=FRM[arg];fid=arg;cur=new Room(f.room,{notes:f.room.notes.concat(ST.fn[arg]||[])});VG.add(cur.g);placeMailbox(cur,false);GARD=spawnGarden(cur,f.garden,arg,[f.room.spot,[2.35,2.35],[1.5,2.55]]);footprints(cur,fTrace(arg).friends);PETX=spawnPets(cur,petList(f.room),[f.room.spot,[2.35,2.35],[1.5,2.55]].concat(GARD?[[GARD.sp[0],GARD.sp[1]]]:[]));PET=PETX[0]||null;const a=new Avatar(f.look);a.fid=arg;cur.place(a,f.status,f.room.spot);bubble(a,STM[f.status].t);label('name',f.name,()=>{const p=a.g.position.clone();p.y=0;return p},16);
  me=new Avatar(ST.look);cur.g.add(me.g);const vq=[[2.35,2.35],[1.5,2.55],[2.55,1.4],[.6,2.6],[2.6,.4],[3.2,3.2],[3.3,1.2],[1.2,3.3]],vok=q=>!cur.blocked(q[0],q[1])&&Math.hypot(q[0]-a.g.position.x,q[1]-a.g.position.z)>1.25,vd=a.g.position.x-a.g.position.z;/* 화면에서 위아래로 겹치면 내 머리가 주인 이름표를 가린다 → 옆으로 비켜 선 자리를 먼저 */const vs=vq.find(q=>vok(q)&&Math.abs((q[0]-q[1])-vd)>1.1)||vq.find(vok)||[2.35,2.35];me.g.position.set(vs[0],0,vs[1]);me.yawT=-PI*.75;me.snap();me.yawT=-PI*.6;label('name','나',()=>new V3(vs[0],0,vs[1]),16)}
 else if(v==='sq'){SQX=buildPlaza()}
 else if(v==='season'){SSN=buildSeason(arg||window.__ppSS);window.__ppSS=SSN&&SSN.k}
 else if(v==='hub'){SSN=buildSeason('hub')}
 else if(v==='apt'){const s=6.4*RMH/3,h=3.6*RMH/3;[['me',0,0,0],[FR[0].id,-s,h,0],[FR[1].id,0,h,-s],[FR[2].id,s,-h,0],[FR[3].id,0,-h,s]].forEach(q=>{const id=q[0],f=FRM[id],d=id==='me'?ST.room:f.room,
   r=new Room(d,{base:true,notes:id==='me'?ST.room.notes:f.room.notes.concat(ST.fn[id]||[])});r.g.position.set(q[1],q[2],q[3]);VG.add(r.g);
   const a=new Avatar(id==='me'?ST.look:f.look);r.place(a,id==='me'?ST.status:f.status,d.spot);
   const pk=new THREE.Mesh(G.box(2*RMH,3.3,2*RMH),new THREE.MeshBasicMaterial({visible:false}));pk.position.set(q[1],q[2]+1.65,q[3]);pk.userData.id=id;VG.add(pk);picks.push(pk);
   label('plate',id==='me'?'내 방':f.name+'네',()=>new V3(q[1]-(RMH-.4),q[2]+3.9,q[3]-(RMH-.4)))})}
 else if(v==='av'){ground();me=new Avatar(ST.look);VG.add(me.g);me.yawT=.3;me.snap()}
 else if(v==='door'){DOOR=buildDoor(arg)}
 setView(v==='sq'?CAMS.sqx:(v==='season'||v==='hub')?CAMS.ssn:(CAMS[v]||CAMS.room),true);chrome();if(v==='av')avSheet('hair')}


/* ================= 문 앞 (knock 색 입히기 1번: 문 두 번 두드려서 들어가기) =================
   QR 을 찍고 들어오면 방이 바로 뜨지 않고, 그 방의 문 앞에 먼저 선다.
   문을 두 번 두드리면(똑, 똑) 문이 열리고 방으로 들어간다.
   go('door') 로 다시 볼 수 있음. 콘솔: APP.go('door') */
let DOOR=null,READY=null,SQX=null;
function quickLook(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.look)return s.look}catch(e){}return {skin:0,face:'dot',hair:'bob',hairC:0,top:'hood',bot:'jeans',shoe:'sneaker',shoeC:0,acc:'none',accC:1}}
function knockSound(){try{const A=knockSound.ctx||(knockSound.ctx=new (window.AudioContext||window.webkitAudioContext)()),t=A.currentTime;
 const o=A.createOscillator(),g=A.createGain();o.type='sine';o.frequency.setValueAtTime(170,t);o.frequency.exponentialRampToValueAtTime(70,t+.12);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.55,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+.16);o.connect(g).connect(A.destination);o.start(t);o.stop(t+.18);
 const n=A.createBuffer(1,A.sampleRate*.05,A.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);
 const s=A.createBufferSource(),f=A.createBiquadFilter(),g2=A.createGain();s.buffer=n;f.type='lowpass';f.frequency.value=900;g2.gain.value=.35;s.connect(f).connect(g2).connect(A.destination);s.start(t)}catch(e){}}
function buildDoor(fid){const owner=fid&&FRM[fid]?FRM[fid].name:PPL.me.name;
 const g=new THREE.Group(),W='#efe7d8',WOOD='#dcaa76',DOORC='#8fa98a';
 // 바닥 + 현관 매트
 ground();
 const floor=mesh(G.box(7,.12,3.2,.04),'#e6dccb',0,-.06,1.1,g);floor.castShadow=false;
 mesh(G.box(1.5,.04,.8,.03),'#c9b79a',0,.02,.75,g);
 const mat0=ctex(256,128,(c,w,h)=>{c.fillStyle='#c9b79a';c.fillRect(0,0,w,h);c.fillStyle='#8a7354';c.font='800 54px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('peapod',w/2,h/2+4)});
 const mt=new THREE.Mesh(new THREE.PlaneGeometry(1.36,.66),new THREE.MeshStandardMaterial({map:mat0,roughness:.95}));mt.rotation.x=-PI/2;mt.position.set(0,.045,.75);mt.receiveShadow=true;g.add(mt);
 // 벽 (문 자리는 비워 둠: 폭 1.3, 높이 2.4)
 const ow=1.3,oh=2.4,wh=3.6,ww=7,wd=.3;
 mesh(G.box((ww-ow)/2,wh,wd),W,-(ow/2+(ww-ow)/4),wh/2,-wd/2,g);
 mesh(G.box((ww-ow)/2,wh,wd),W,(ow/2+(ww-ow)/4),wh/2,-wd/2,g);
 mesh(G.box(ow,wh-oh,wd),W,0,oh+(wh-oh)/2,-wd/2,g);
 // 문틀
 mesh(G.box(.12,oh+.12,.38,.03),WOOD,-ow/2-.04,(oh+.12)/2,-wd/2,g);
 mesh(G.box(.12,oh+.12,.38,.03),WOOD,ow/2+.04,(oh+.12)/2,-wd/2,g);
 mesh(G.box(ow+.2,.12,.38,.03),WOOD,0,oh+.06,-wd/2,g);
 // 문 안쪽: 따뜻한 방 불빛 (문이 열리면 보임)
 const glow=new THREE.Mesh(new THREE.BoxGeometry(ow,oh,.05),new THREE.MeshBasicMaterial({color:C('#f7dfb0')}));glow.position.set(0,oh/2,-wd-.4);g.add(glow);
 const inner=new THREE.Mesh(new THREE.BoxGeometry(ow,oh,.4),new THREE.MeshBasicMaterial({color:C('#ecd1a0'),side:THREE.BackSide}));inner.position.set(0,oh/2,-wd-.2);g.add(inner);
 // 문 (왼쪽 경첩 기준으로 열림)
 const hinge=new THREE.Group();hinge.position.set(-ow/2+.02,0,-.06);g.add(hinge);
 const leaf=new THREE.Group();leaf.position.set((ow-.04)/2,0,0);hinge.add(leaf);
 mesh(G.box(ow-.04,oh-.02,.09,.04),DOORC,0,(oh-.02)/2,0,leaf);
 [[.62],[1.62]].forEach(q=>mesh(G.box(ow-.36,.78,.03,.03),'#a3b99e',0,q[0],.055,leaf));
 const knob=mesh(G.sph(.055),mat('#d9b36c',{metalness:.35,roughness:.4}),(ow-.04)/2-.16,1.08,.1,leaf);
 mesh(G.cyl(.05,.05,.03),'#c9a35e',(ow-.04)/2-.16,1.08,.06,leaf).rotation.x=PI/2;
 // 노크 자국 자리 (작은 동그란 판)
 mesh(G.cyl(.09,.09,.02),'#7f9a7a',0,1.55,.055,leaf).rotation.x=PI/2;
 // 문패
 const plate=ctex(512,160,(c,w,h)=>{c.fillStyle='#fbf7ee';c.fillRect(0,0,w,h);c.fillStyle='#2f2d2b';c.font='800 64px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText((!fid&&window.__plate)||owner+'네 방',w/2,h/2+4)});
 const pl=new THREE.Mesh(new THREE.BoxGeometry(.78,.24,.03),[mat(WOOD),mat(WOOD),mat(WOOD),mat(WOOD),new THREE.MeshStandardMaterial({map:plate,roughness:.8}),mat(WOOD)]);
 pl.position.set(0,oh+.42,.02);pl.castShadow=true;g.add(pl);
 // 문 옆 작은 등 + 화분 (가구 세트에서 가져옴)
 mesh(G.box(.14,.2,.1,.03),'#2f2d2b',ow/2+.42,1.95,.03,g);
 const bulb=new THREE.Mesh(G.sph(.075),new THREE.MeshBasicMaterial({color:C('#fff1c9')}));bulb.position.set(ow/2+.42,1.95,.12);g.add(bulb);
 if(MD.pottedPlant){const p=inst('pottedPlant');p.position.set(-ow/2-.75,0,.45);g.add(p)}
 VG.add(g);
 // 우편함 (편지 넣기)
 MBOX=mailboxMesh(false);MBOX.position.set(-ow/2-1.4,0,.55);MBOX.rotation.y=.25;VG.add(MBOX);label('zone','편지 넣기',()=>MBOX.localToWorld(new V3(0,1.45,0)),0);
 // 나 (문 앞에 선 손님)
 me=new Avatar(ST.look);VG.add(me.g);me.g.position.set(1.3,0,1.05);me.yawT=-PI*.62;me.snap();
 const D={fid,g,hinge,leaf,knob,glow,n:0,shake:0,open:0,opening:false,t0:0,hint:null,
  hit:[leaf],
  tick(dt){if(D.shake>0)D.shake=Math.max(0,D.shake-dt);const s=D.shake>0?Math.sin(D.shake*70)*D.shake*.18:0;
   if(D.opening)D.open=Math.min(1,D.open+dt*1.35);const e=1-Math.pow(1-D.open,3);hinge.rotation.y=e*1.75+s}};
 return D}
function knock(e){const D=DOOR;if(!D||D.opening)return;
 const h=ray.intersectObjects(D.hit,true)[0];
 if(!h){doorHint(D.n?'문을 눌러서 한 번 더 콩 해봐':'문을 눌러서 콩콩 두 번 해봐');return}
 D.n++;D.shake=.22;knockSound();if(navigator.vibrate)navigator.vibrate(18);
 const p=h.point.clone().add(new V3(0,.05,.25)),o=label('knk',D.n===1?'콩':'콩!',()=>p,0);o.el.style.setProperty('--r',(D.n===1?-8:10)+'deg');setTimeout(()=>{const i=LB.indexOf(o);if(i>=0)LB.splice(i,1);o.el.remove()},700);
 clearTimeout(D.reset);
 if(D.n===1){doorHint('한 번 더!');D.reset=setTimeout(()=>{D.n=0;doorHint('문을 콩콩 두 번 해봐')},2200);return}
 doorHint('누구세요~?');D.opening=true;
 setTimeout(()=>{if(DOOR!==D||!me)return;me.setPose('happy');doorHint('들어와!')},650);
 setTimeout(()=>{if(DOOR===D)setView({tx:0,ty:1.2,tz:-.2,hw:.9,hh:1.4,sh:0})},900);
 setTimeout(()=>{if(DOOR===D)$('#fade').classList.add('on')},1350);
 setTimeout(async()=>{if(READY)await READY;if(DOOR!==D){$('#fade').classList.remove('on');return}if(D.fid){const ft=fTrace(D.fid);ft.knock++;}D.fid?go('friend',D.fid):go('room');if(D.fid){const nm=FRM[D.fid].name;setTimeout(()=>toast((window.__ppReal?nm+'네 방에 다녀간 흔적을 남겼어':nm+'한테 "'+PPL.me.name+' 놀러 왔어" 알림 갔어')),1600)}requestAnimationFrame(()=>$('#fade').classList.remove('on'))},1750)}
function doorHint(t){const e=$('#dhint');if(!e)return;e.textContent=t;e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')}



/* ================= 광장 = 내 친구창 =================
   광장은 "내 친구들이 지금 뭐 하는지" 보는 곳. 사람마다 자기 광장이 따로 있고, 자기 친구만 나온다.
   - 친구가 있는 곳(바다, 포차, 카페)에 맞는 장면으로 나타남 (바닷가 = 낚시, 포차 = 마주 앉아 짠)
   - knock 사용자끼리 실제로 만나 있으면(범프) 한 테이블에 같이 앉음.
     같이 있는 사람이 내 친구가 아니면 이름·얼굴 없이 실루엣("누군가")으로만 보임.
   - 친구 맺기: 친구 케이스 QR 을 찍고 친구 신청 → 상대가 수락하면 서로 광장에 나타남.
   데모라 사람, 친구 관계, 장소는 전부 가짜 데이터.
   PV = 지금 보고 있는 광장의 주인(항상 나). 다른 사람 시점은 PV 만 바꾸면 같은 규칙으로 그려진다. */
const PPL={
 me:{name:'두부'},
 gunwoo:{name:'건우',look:{skin:1,face:'smile',hair:'short',hairC:1,top:'mtm',bot:'jeans',shoe:'sneaker',shoeC:0,acc:'cap',accC:2}},
 minji:{name:'민지'},seojun:{name:'서준'},harin:{name:'하린'},doyun:{name:'도윤'}};
const FRIENDS={me:['gunwoo','harin'],gunwoo:['me','minji','seojun'],minji:['gunwoo'],seojun:['gunwoo'],harin:['me'],doyun:[]};
const WHERE={gunwoo:'bar',minji:'bar',seojun:'autumn',harin:'cafe',doyun:'shop'};/* 나들이 키(winter/summer/spring/autumn)도 됨 */
const BUMPS=[['gunwoo','minji']];
const PTXT={cafe:'카페에서 수다 중',bar:'포차',study:'독서실에서 공부 중',shop:'쇼핑 중'};
let PV='me',REQ={from:'doyun',st:'pending'};
const isFr=(a,b)=>(FRIENDS[a]||[]).indexOf(b)>=0;
function lookOf(id){if(id==='me')return ST.look;if(PPL[id].look)return PPL[id].look;return FRM[id]?FRM[id].look:ST.look}
function nameIn(id,viewer){return id===viewer?'나':PPL[id].name}
// u: 화면 가로(오른쪽 +), v: 화면 깊이(아래쪽 +). 등각 화면에 맞춘 좌표 → 월드 좌표
const R2=Math.SQRT1_2,PW=(u,v,y)=>new V3(R2*(u+v),y||0,R2*(v-u));
const YAW_UP=-3*PI/4,YAW_R=3*PI/4,YAW_L=-PI/4;
function seg(a,b,r,c,p){const d=b.clone().sub(a),m=mesh(G.cyl(r,r,d.length()),c,0,0,0,p);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new V3(0,1,0),d.normalize());return m}
function at(o,u,v,y){o.position.copy(PW(u,v,y));return o}
function ghost(){const g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:C('#bdb5a8'),transparent:true,opacity:.55,roughness:.9});
 const b=new THREE.Mesh(G.cap(.2,.35),m);b.position.y=.42;g.add(b);const h=new THREE.Mesh(G.sph(.24),m);h.position.y=1.0;g.add(h);g.scale.setScalar(AS);return g}
/* ================= 광장 v2: 친구 수만큼 넓어짐 =================
   - 크기가 정해져 있지 않음. 친구가 늘면 마당 줄이 아래로 계속 붙고, 13명 넘으면 옆으로도 넓어짐.
   - 바닷가 낚시 자리, 카페 테이블, 포차 테이블도 사람 수만큼 늘어남.
   - 한 손가락으로 끌면 둘러보기, 두 손가락(PC 는 휠)으로 확대/축소.
   - 한 화면에 그리는 사람은 최대 40명 (폰 성능). 넘으면 "+N명" 표시.
   - 데모: 콘솔 APP.fake(20) → 가짜 친구 20명 추가해서 넓어지는 것 확인. APP.fake(0) 원래대로. */
let PZB=null;const PZMAX=40;
const PZN=['지우','서연','하준','유나','시우','예린','도현','수아','민재','채원','준호','다은','현우','소율','지호','나연','태윤','하은','은우','서아','우진','지안','성민','예준','가은','정우','수빈','건희','유진','시은','동현','아린','재원','윤서','승우','다인','주원','소희','태민','연우','지민','혜원','상우','보람','준서','나은','민혁','세아','은호','라희'];
function fakeLook(i){const r=k=>(i*7919+k*104729+13)%997;return{skin:r(1)%3,face:r(2)%2?'smile':'dot',hair:HAIRS[r(3)%HAIRS.length][0],hairC:r(4)%4,top:TOPS[r(5)%TOPS.length][0],topC:r(6)%16,bot:BOTS[r(7)%BOTS.length][0],botC:r(8)%16,shoe:'sneaker',shoeC:r(9)%4,acc:'none',accC:1}}
function fakeFriends(n){Object.keys(PPL).filter(k=>k[0]==='x'&&/^x\d+$/.test(k)).forEach(k=>{delete PPL[k];delete FRIENDS[k];delete WHERE[k]});
 FRIENDS.me=FRIENDS.me.filter(k=>!/^x\d+$/.test(k));for(let i=BUMPS.length-1;i>=0;i--)if(/^x\d+$/.test(BUMPS[i][0]))BUMPS.splice(i,1);
 for(let i=0;i<n;i++){const id='x'+i;PPL[id]={name:PZN[i%PZN.length],look:fakeLook(i)};FRIENDS[id]=['me'];FRIENDS.me.push(id);const r=i%9;WHERE[id]=r===0||r===4?'study':r===2||r===3?'cafe':r===7?'shop':r===8?'shop':r===1?SSK[((i/9)|0)%4]:null}
 for(let i=5;i+1<n;i+=9){BUMPS.push(['x'+i,'x'+(i+1)]);WHERE['x'+i]=WHERE['x'+(i+1)]='bar'}
 go('sq')}
function gHalf(r){return[Math.abs(Math.cos(r))*.68+Math.abs(Math.sin(r))*.23,Math.abs(Math.sin(r))*.68+Math.abs(Math.cos(r))*.23]}
function gHits(x,z,r,skip){if(!cur)return false;const h=gHalf(r);return cur.items.some(p=>{if(p===skip)return false;const c=CATM[p.userData.k];if(c.tab==='r'||c.small)return false;const q=cur.half(p),it=p.userData.it;return Math.abs(x-it.x)<h[0]+q[0]-.02&&Math.abs(z-it.z)<h[1]+q[1]-.02})}
function itemHitsGarden(o){if(view!=='room'||!GARD)return false;const c=CATM[o.userData.k];if(c.tab==='r'||c.small)return false;const it=o.userData.it,q=cur.half(o),g=GARD.g.position,h=gHalf(GARD.g.rotation.y);return Math.abs(it.x-g.x)<h[0]+q[0]-.02&&Math.abs(it.z-g.z)<h[1]+q[1]-.02}
function sqFit(hw){const w=cv.clientWidth||390,h=cv.clientHeight||844,pxu=w/(2*hw)*DIRS.sq.y,top=70,bot=h-215;return{half:(bot-top)/2/pxu,off:(h/2-(top+bot)/2)/pxu,hu:hw*.95}}
function sqMax(){if(!PZB)return 7;const w=cv.clientWidth||390,h=cv.clientHeight||844,D=PZB.v1-PZB.v0,dfit=D/2*w*DIRS.sq.y/Math.max(200,h-285);return Math.max((PZB.u1-PZB.u0)/2+1.2,dfit*1.08)}
function sqClamp(){if(!PZB)return;const F=sqFit(vt.hw);
 let u=(vt.tx-vt.tz)*R2,v=(vt.tx+vt.tz)*R2-F.off;const mu=(PZB.u0+PZB.u1)/2,mv=(PZB.v0+PZB.v1)/2;
 u=(PZB.u1-PZB.u0)<2*F.hu?mu:Math.min(PZB.u1-F.hu,Math.max(PZB.u0+F.hu,u));
 v=(PZB.v1-PZB.v0)<2*F.half?mv:Math.min(PZB.v1-F.half,Math.max(PZB.v0+F.half,v));
 const p=PW(u,v+F.off);vt.tx=p.x;vt.tz=p.z}
function buildPlaza(){const _crowd=([PV].concat(FRIENDS[PV]||[])).length>10;LOWP=_crowd?1:0;NOSHAD=_crowd?1:0;try{return buildPlaza0()}finally{LOWP=0;NOSHAD=0}}
function buildPlaza0(){
 /* 광장 v4 (재승 11/15): 가게 = 정해진 크기의 칸 하나.
    친구들이 뭘 하느냐에 따라 그 가게가 생기고, 자리가 다 차면 같은 가게가 남는 칸에 하나 더 생김.
    (카페 4명 · 포차 2테이블+카운터 3명 · 독서실 6명 · 쇼핑 6명). 기본 4곳은 비어 있어도 보임.
    배치: 왼쪽 줄 · 오른쪽 줄 + 가운데 길(뽑기통·나·아무 데도 안 간 친구), 아래로 계속 늘어남.
    화면보다 크면 끌어서 넘기고, 놓으면 관성으로 부드럽게 미끄러짐. */
 const g=new THREE.Group();VG.add(g);ground();const V=PV;const ACT=[];
 const all=[V].concat(FRIENDS[V]||[]),vis=all.slice(0,QUAL===0?24:PZMAX),more=all.length-vis.length,n=vis.length;
 const few=n<=8;let meAv=null;const own=(id,a)=>{if(id===V)meAv=a};
 const yawTo=(du,dv)=>{const w=PW(du,dv);return Math.atan2(w.x,w.z)};
 const mkAv=id=>{const a=new Avatar(lookOf(id));a.pid=id;if(FRM[id])a.fid=id;VG.add(a.g);return a};
 const P={cafe:[],study:[],shop:[],bar1:[]},pairs=[],free=[];
 const outs=[];vis.forEach(id=>{const w=WHERE[id];
  if(SEASONS[w]&&id!==V){outs.push(id);return}
  if(w==='bar'){const pr=BUMPS.find(p=>p.indexOf(id)>=0);if(pr){if(!pairs.some(q=>q===pr))pairs.push(pr);return}P.bar1.push(id);return}
  if(P[w]&&id!==V){P[w].push(id);return}free.push(id)});
 const SW=4.4,SD=4.6,GAP=1.9,ROWG=1.7,uL=-GAP-SW,uR=GAP,FS=.8;
 // 가게 칸 목록
 const chunk=(arr,k)=>{const o=[];for(let i=0;i<arr.length;i+=k)o.push(arr.slice(i,i+k));return o.length?o:[[]]};
 const base=[],extra=[];const addM=(list)=>list.forEach((m,i)=>(i?extra:base).push(m));
 addM(chunk(P.cafe,4).map(x=>({t:'cafe',ids:x})));
 {const pc=chunk(pairs,2),sc=chunk(P.bar1,3),k=Math.max(pc.length,sc.length),l=[];for(let i=0;i<k;i++)l.push({t:'bar',prs:pc[i]||[],ids:sc[i]||[]});addM(l)}
 addM(chunk(P.study,6).map(x=>({t:'study',ids:x})));
 addM(chunk(P.shop,6).map(x=>({t:'shop',ids:x})));
 const MODS=base.concat(extra);
 MODS.forEach((m,i)=>{m.u0=i%2?uR:uL;m.v0=Math.floor(i/2)*(SD+ROWG);m.u1=m.u0+SW;m.v1=m.v0+SD});
 // 공통 도구
 const slab=(u0,v0,wu,lv,y,h,c)=>{const m=new THREE.Mesh(G.box(wu,h,lv,.03),mat(c));m.rotation.y=PI/4;m.position.copy(PW(u0,v0,y));m.castShadow=m.receiveShadow=!NOSHAD;g.add(m);return m};
 const signTex=(txt,bg,fg)=>ctex(256,80,(x,w,h)=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle=fg;x.font='800 40px -apple-system,"Apple SD Gothic Neo",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(txt,w/2,h/2+2)});
 const shell=(M,name,wall,awn,signBg,signFg)=>{const {u0,u1,v0}=M;
  slab((u0+u1)/2,v0,SW,.1,.7,1.4,wall);slab(u0,v0+SD/2,.1,SD,.7,1.4,wall);
  for(let i=0;i<8;i++)slab(u0+SW*(i+.5)/8,v0+.28,SW/8+.005,.5,1.52,.05,i%2?'#fbfaf5':awn);
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.47),new THREE.MeshBasicMaterial({map:signTex(name,signBg,signFg)}));sg.position.copy(PW((u0+u1)/2,v0+.1,1.85));sg.rotation.y=yawTo(0,1);g.add(sg);
  const bd=mesh(G.box(1.62,.56,.04,.02),'#2f2d2b',0,0,0,g);bd.position.copy(PW((u0+u1)/2,v0+.02,1.85));bd.rotation.y=yawTo(0,1)};
 const seatK='chairCushion',seatY=SZ[seatK].y*SURF[seatK]*FS/AS,tH=SZ.tableRound.y*FS,deskY=SZ.chairDesk.y*SURF.chairDesk*FS;
 const put=(k,u,v,yaw,f,sc)=>{const o=inst(k,f);if(sc!==1)o.scale.multiplyScalar(sc||FS);at(o,u,v,0);o.rotation.y=yaw;g.add(o);return o};
 const talk=(a,txt)=>{if(few)bubble(a,txt)};
 const nameTag=(id,u,v)=>label('name',nameIn(id,V),()=>PW(u,v),16);
 const bulbs=[],tables=[];
 const B={
  cafe(M){shell(M,'카페','#efe3cf','#8fa98a','#fbfaf5','#2f2d2b');
   put('kitchenCoffeeMachine',M.u0+.5,M.v0+.45,yawTo(0,1));put('pottedPlant',M.u1-.4,M.v0+.4,0);put('plantSmall1',M.u0+.35,M.v1-.4,0);
   for(let i=0;i<2;i++){const tu=M.u0+1.15+i*2.2,tv=M.v0+2.4;put('tableRound',tu,tv,0);
    [[-1,yawTo(1,0)],[1,yawTo(-1,0)]].forEach((q,j)=>{const cu=tu+q[0]*.58;put(seatK,cu,tv,q[1],1);const id=M.ids[i*2+j];if(!id)return;
     const a=mkAv(id);a.setPose('drinkC',seatY);at(a.g,cu,tv,0);a.yawT=q[1];a.snap();a.apply(0);talk(a,PTXT.cafe);nameTag(id,cu+.3,tv+.3);own(id,a);ACT.push({a,k:'cafe',t:1+Math.random()*3})})}},
  bar(M){shell(M,'포차','#e9d6c2','#c9463d','#c9463d','#fbfaf5');
   for(let i=0;i<2;i++){const bu=M.u0+1.15+i*2.15,bv=M.v0+1.95;put('tableRound',bu,bv,0);put(seatK,bu-.62,bv,YAW_R,1);put(seatK,bu+.62,bv,YAW_L,1);
    at(mesh(G.cyl(.12,.12,.04),'#f4efe4',0,0,0,g),bu,bv,tH+.02);at(mesh(G.cyl(.045,.055,.26),'#6f9b6a',0,0,0,g),bu+.05,bv-.25,tH+.13);
    const pr=M.prs[i];if(!pr)continue;
    const sjP=PW(bu-.62,bv),dyP=PW(bu+.62,bv),dir=dyP.clone().sub(sjP).normalize(),seats=[],shown=pr.map(id=>vis.indexOf(id)>=0);
    pr.forEach((id,j)=>{const Pp=j?dyP:sjP;let o;
     if(shown[j]){const a=mkAv(id);a.setPose('drinkC',seatY);a.g.position.copy(Pp);a.yawT=j?YAW_L:YAW_R;a.snap();a.apply(0);o=a;label('name',nameIn(id,V),()=>Pp.clone(),16);own(id,a);ACT.push({a,k:'bar',t:2+Math.random()*3})}
     else{const gh=ghost();gh.position.copy(Pp);gh.position.y=seatY;gh.rotation.y=j?YAW_L:YAW_R;VG.add(gh);o={g:gh,ghost:true};label('name','누군가',()=>Pp.clone(),16)}
     seats.push(o)});
    const nm=pr.map((id,j)=>shown[j]?nameIn(id,V):null).filter(Boolean);
    label('bump',(shown.every(Boolean)?nm.join(' · ')+' 같이 있어':nm[0]+' · 누군가랑 같이 있어'),()=>PW(bu,bv,2.1),0);
    tables.push({seats,sjP,dyP,dir,bu,bv,next:1.4+tables.length*1.3,clink:-9})}
   for(let k0=1;k0<14;k0++){const k=k0/14,y=1.36-Math.sin(k*PI)*.12;const m=new THREE.Mesh(G.sph(.04),new THREE.MeshBasicMaterial({color:C('#ffe2a0')}));at(m,M.u0+.1+k*(SW-.2),M.v0+.55,y);g.add(m);bulbs.push(m)}
   const cv0=M.v0+3.55;put('table',M.u0+SW/2,cv0,yawTo(0,1));
   for(let j=0;j<3;j++){const su=M.u0+1.2+j*1.0,sv=cv0+.62;put('stoolBar',su,sv,yawTo(0,-1));const id=M.ids[j];if(!id)continue;
    const a=mkAv(id);a.setPose('drinkC',SZ.stoolBar.y*.92*FS/AS);at(a.g,su,sv,0);a.yawT=yawTo(0,-1);a.snap();a.apply(0);nameTag(id,su,sv+.3);own(id,a);ACT.push({a,k:'bar',t:1+Math.random()*3})}},
  study(M){shell(M,'독서실','#e4e8ec','#5d6b7a','#5d6b7a','#fbfaf5');
   put('bookcaseOpen',M.u0+.55,M.v0+.35,yawTo(0,1));put('bookcaseOpen',M.u1-.55,M.v0+.35,yawTo(0,1));
   for(let i=0;i<6;i++){const du=M.u0+.85+(i%3)*1.4,dv=M.v0+1.3+Math.floor(i/3)*1.85;put('desk',du,dv,yawTo(0,1));if(i%3===1)put('books',du+.25,dv-.05,0).position.y=SZ.desk.y;
    const cvv=dv+.52;put('chairDesk',du,cvv,yawTo(0,-1),4);const id=M.ids[i];if(!id)continue;
    const a=mkAv(id);a.setPose('workC',deskY/AS);at(a.g,du,cvv,0);a.yawT=yawTo(0,-1);a.snap();a.apply(0);talk(a,PTXT.study);nameTag(id,du+.35,cvv+.35);own(id,a);ACT.push({a,k:'study',t:2+Math.random()*4})}},
  shop(M){shell(M,'쇼핑','#f3e6ea','#e6b8b0','#e6b8b0','#2f2d2b');
   [[.5,.45],[1.3,.45],[2.1,.45]].forEach(q=>put('coatRackStanding',M.u0+q[0],M.v0+q[1],0));
   put('sideTable',M.u1-.8,M.v0+.5,yawTo(0,1));put('cardboardBoxOpen',M.u1-.8,M.v0+.5,0).position.y=SZ.sideTable.y;
   put('table',M.u1-.6,M.v0+1.6,yawTo(-1,0));put('lampSquareFloor',M.u0+.4,M.v1-.4,0);
   const POZ=['phone','stand','stand'];M.ids.forEach((id,i)=>{const su=M.u0+.75+(i%3)*1.25,sv=M.v0+1.7+Math.floor(i/3)*1.5;const a=mkAv(id);a.setPose(POZ[i%3],0);at(a.g,su,sv,0);a.yawT=yawTo(i%2?1:-1,-1);a.snap();a.apply(0);talk(a,PTXT.shop);label('name',nameIn(id,V),()=>new V3(a.g.position.x,0,a.g.position.z),16);own(id,a);
    const spots=[[M.u0+.6,M.v0+1.05],[M.u0+1.4,M.v0+1.05],[M.u0+2.2,M.v0+1.05],[M.u1-1.2,M.v0+1.1],[su,sv]];ACT.push({a,k:'shop',t:1+Math.random()*3,spots,home:[su,sv]})})}};
 MODS.forEach(M=>B[M.t](M));
 /* 가운데 길: 뽑기통, 나, 아무 데도 안 간 친구 */
 const GM=new THREE.Group();GM.userData.kind='gacha';g.add(GM);const gu=0,gv=-.15;at(GM,gu,gv,0);GM.rotation.y=PI/4;GM.scale.setScalar(1.4);
 mesh(G.box(.62,.62,.56,.06),'#c9463d',0,.31,0,GM);mesh(G.box(.5,.2,.02,.03),'#fbfaf5',0,.42,.285,GM);
 const knob=new THREE.Group();knob.position.set(0,.42,.3);GM.add(knob);mesh(G.cyl(.08,.08,.05),'#e8c65a',0,0,0,knob).rotation.x=PI/2;mesh(G.box(.13,.03,.04,.01),'#2f2d2b',0,0,.03,knob);
 mesh(G.box(.18,.1,.04,.02),'#2f2d2b',0,.14,.285,GM);mesh(G.cyl(.2,.24,.06),'#b23a32',0,.65,0,GM);
 const dome=new THREE.Mesh(G.sph(.3),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.28,roughness:.1}));dome.position.y=.92;GM.add(dome);
 const capC=['#e6b8b0','#7aa7c7','#e8c65a','#8fa98a','#b79ad6','#d98f6c'];for(let i=0;i<14;i++){const a=i*2.4,r=.07+((i*37)%10)/60,y=.74+((i*53)%10)/50;const cp=new THREE.Group();cp.position.set(Math.cos(a)*r,y,Math.sin(a)*r);GM.add(cp);mesh(G.sph(.06,0,PI*2,0,PI/2),capC[i%6],0,0,0,cp);mesh(G.sph(.06,0,PI*2,PI/2,PI/2),'#fbfaf5',0,0,0,cp);cp.rotation.set(i,i*.7,0)}
 mesh(G.cyl(.08,.1,.06),'#c9463d',0,1.24,0,GM);GM.visible=false;/* 재승 11/22: 골목 뽑기통은 광장 뽑기 가게로 합침 (모델은 남겨두고 숨김, 라벨·누르기 없앰) */
 /* 나들이 표지판: 누르면 나들이. 나들이 간 친구가 있으면 "OO 단풍 나들이 중" */
 const OS=new THREE.Group();OS.userData.kind='osign';g.add(OS);at(OS,-1.2,2.9,0);OS.rotation.y=PI/4;OS.scale.setScalar(1.6);
 mesh(G.cyl(.035,.035,1.3),'#8A6A55',0,.65,0,OS);{const bd=mesh(G.box(.78,.3,.05,.03),'#BBA8DA',.18,1.15,0,OS);const tp=new THREE.Mesh(new THREE.PlaneGeometry(.72,.26),new THREE.MeshBasicMaterial({map:ctex(192,64,(x,w,h)=>{x.fillStyle='#BBA8DA';x.fillRect(0,0,w,h);x.fillStyle='#2A2433';x.font='800 34px -apple-system,"Apple SD Gothic Neo",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('나들이 ›',w/2,h/2+2)})}));tp.position.set(.18,1.15,.03);OS.add(tp)}
 const osK=outs.length?WHERE[outs[0]]:realSeason();
 if(outs.length)label('bump',ssNames(outs,V)+' '+SEASONS[osK].s+' 나들이 중',()=>PW(-1.2,2.9,2.3),0);
 const hash=(s,k)=>{let h=k*131;for(const ch of s)h=(h*31+ch.charCodeAt(0))%1000;return h/1000};
 let fi=0;const STAND=['stand','phone','coffee','stand'];
 free.forEach(id=>{let u,v;if(id===V){u=0;v=1.95}else{const r=Math.floor(fi/2),c=fi%2;fi++;u=(c?.6:-.6)+(hash(id,1)-.5)*.2;v=3.0+r*1.35}
  const p=PW(u,v),a=mkAv(id);if(id==='me'){placeFree(a,ST.status,p.x,p.z);if(V==='me')myBub=bubble(a,STM[ST.status].t)}
  else{a.setPose(STAND[Math.floor(hash(id,3)*4)],0);a.g.position.copy(p);a.yawT=PI/4+(hash(id,4)-.5)*.9;a.snap();a.apply(0);ACT.push({a,k:'street',t:2+Math.random()*5})}
  label('name',nameIn(id,V),()=>new V3(a.g.position.x+(a.tag||0),0,a.g.position.z+(a.tag||0)),16);own(id,a)});
 const streetEnd=3.0+Math.ceil(Math.max(0,fi)/2)*1.35,rows=Math.ceil(MODS.length/2),modEnd=rows*(SD+ROWG)-ROWG;
 const L=Math.max(modEnd,streetEnd);
 if(more>0)label('zone','+'+more+'명 더',()=>PW(0,L+.3,.2),0);
 me=meAv||mkAv(V);
 // 범위 + 첫 카메라: 폰은 맨 위 두 가게가 보이게, 나머지는 끌어서
 const HU=SW+GAP+.3;PZB={u0:-HU,u1:HU,v0:-.8,v1:L+.5};
 const cw0=cv.clientWidth||390,ch0=cv.clientHeight||844,hw0=cw0>ch0?Math.min(sqMax()/1.08,Math.max(HU+.55,9)):5.6,F0=sqFit(hw0),mv=(PZB.v0+PZB.v1)/2;
 const vC=((PZB.v1-PZB.v0)<2*F0.half?mv:PZB.v0+F0.half)+F0.off,c0=PW(0,vC);CAMS.sqx={tx:c0.x,ty:0,tz:c0.z,hw:hw0,hh:1,sh:0,sb:Math.max(11,L*.9),dir:'sq'};
 const CL=[-.3,.07,-.35,-1.55,.05,-.45];const X={t:0,mods:MODS.map(m=>m.t)};
 X.big=(PZB.v1-PZB.v0)>=2*F0.half||2*HU>2*F0.hu;if(X.big&&!window.__pzh){window.__pzh=1;setTimeout(()=>toast('끌어서 둘러봐 · 두 손가락으로 확대'),700)}
 X.tick=function(dt){X.t+=dt;const t=X.t;
  tables.forEach(T0=>{if(T0.seats.length!==2)return;
   if(t>T0.next){T0.clink=t;T0.next=t+4.2+Math.random()*2;const p=PW(T0.bu,T0.bv,tH+.9);const o=label('cheers','짠!',()=>p,0);setTimeout(()=>{const i=LB.indexOf(o);if(i>=0)LB.splice(i,1);o.el.remove()},900)}
   const ctt=t-T0.clink,upp=ctt>=0&&ctt<1.0,lean=upp?Math.sin(Math.min(1,ctt/.35)*PI/2)*.12:0;
   T0.seats.forEach((s,i)=>{if(!s.ghost&&upp)s.armOv=CL;else if(!s.ghost&&ctt<1.1&&ctt>=1.0)s.armOv=null;s.g.position.copy(i?T0.dyP:T0.sjP).addScaledVector(T0.dir,i?-lean:lean);if(s.ghost)s.g.position.y=seatY})});
  bulbs.forEach((b,i)=>{const k=.82+.18*Math.sin(t*2+i);b.material.color.setRGB(k,k*.88,k*.62)});
  if(X.spin>0){X.spin=Math.max(0,X.spin-dt);knob.rotation.z+=dt*9}
  ACT.forEach(c=>actTick(c,t,dt))};
 X.gacha=null;X.knob=knob;X.spin=0;X.osign=OS;X.osignK=osK;
 return X}

/* 광장 동작 (재승 11/15: 짠 말고도 움직이게)
   카페: 커피 홀짝·웃기 / 포차: 안주 집어 먹기·웃기 (짠은 따로) / 독서실: 타이핑·기지개·책장 넘기기 / 쇼핑: 옷걸이 사이 돌아다니며 고르기 / 길: 손 흔들기·폰 보기·두리번 */
const EMO={cafe:['ㅋㅋ','맛있다','☕'],bar:['ㅋㅋㅋ','캬','배불러'],study:['으아~','집중','…'],shop:['오!','이거 예쁘다','고민…'],street:['안녕!','♪','심심해']};
function emo(a,txt){const o=label('emo',txt,()=>a.headPos(.32),-18);setTimeout(()=>{const i=LB.indexOf(o);if(i>=0)LB.splice(i,1);o.el.remove()},1500)}
function actTick(c,t,dt){const a=c.a;if(!a||!a.g.parent)return;
 if(c.until&&t<c.until){if(c.fn)c.fn(t-c.s);return}
 if(c.until){c.until=0;c.fn=null;a.armOv=null}
 if(c.k==='study'){const s=Math.sin(t*16+c.t);a.armOv=[-.7+s*.1,0,-.8,-.7-s*.1,0,-.8]}
 if(t<c.t)return;c.t=t+3+Math.random()*5;c.s=t;const r=Math.random();
 if(c.k==='cafe'){if(r<.6){c.until=t+1.1;c.fn=e=>{const k=Math.sin(Math.min(1,e/.35)*PI/2)*(e>.8?Math.max(0,1-(e-.8)/.3):1);a.armOv=[-.3,.07,-.35,-.95-k*.8,.05+k*.15,-1.35-k*.6]}}else{emo(a,EMO.cafe[(Math.random()*3)|0]);a.poke=performance.now()/1000+.35}}
 else if(c.k==='bar'){if(r<.55){c.until=t+.9;c.fn=e=>{const k=Math.sin(Math.min(1,e/.3)*PI)*1;a.armOv=[-.3-k*.9,.1,-.35-k*.9,-.95,.05,-1.35]}}else emo(a,EMO.bar[(Math.random()*3)|0])}
 else if(c.k==='study'){if(r<.35){c.until=t+1.4;c.fn=()=>{a.armOv=[0,2.6,0,0,2.6,0]};emo(a,'으아~')}else if(r<.6){c.until=t+.7;c.fn=e=>{a.armOv=[-.7,0,-.8,-1.2,.4+Math.sin(e*9)*.3,-.4]}}}
 else if(c.k==='shop'){if(r<.6&&!a.walk){const q=c.spots[(Math.random()*c.spots.length)|0];a.setPose('stand',0);a.walkTo(q[0]>-99?PW(q[0],q[1]).x:0,PW(q[0],q[1]).z,()=>{a.yawT=Math.atan2(PW(0,-1).x,PW(0,-1).z);if(Math.random()<.5)emo(a,EMO.shop[(Math.random()*3)|0])})}else{a.poke=performance.now()/1000+.5;emo(a,'오!')}}
 else if(c.k==='street'){if(r<.4){c.until=t+1.4;c.fn=e=>{a.armOv=[0,.09,0,0,2.3+Math.sin(e*12)*.35,-.3]};emo(a,'안녕!')}else if(r<.7){c.until=t+.9;c.fn=e=>{a.yawT=a.yawT+Math.sin(e*4)*.02}}else emo(a,EMO.street[(Math.random()*3)|0])}}
// 친구 신청 (QR 찍고 → 신청 → 수락)
function reqCard(){ppReqSync();const fb=$('#fabs');if(PV!=='me'||!REQ||REQ.st!=='pending')return;const f=PPL[REQ.from];
 const c=el('div','reqcard');const tx=el('div','reqtx',f.name+'님이 내 케이스 QR 찍고');tx.appendChild(el('b',null,'친구 신청했어'));c.appendChild(tx);
 const r=el('div','reqbtns');r.appendChild(el('button','pill','나중에',()=>{REQ.st='later';chrome()}));
 r.appendChild(el('button','pill dark','수락',()=>{REQ.st='ok';FRIENDS.me.push(REQ.from);FRIENDS[REQ.from].push('me');try{if(!window.__ppDemo){ST.hints=ST.hints||{};ST.hints.reqok=1;save()}}catch(e){}toast(josa(f.name,'이랑','랑')+' 친구가 됐어 · 광장에 나타났어');go(view==='hub'?'hub':'sq')}));c.appendChild(r);fb.appendChild(c)}
function qrSheet(){const s=sheet();head(s,'QR로 친구 맺기');
 const b=el('div','qrhow');[['1','친구 폰케이스 뒤 QR을 찍어'],['2','문을 콩콩 두 번 두드리면 친구 방에 들어가'],['3','다녀간 흔적이 친구한테 남아 · QR로 바로 친구 맺기는 준비 중이야']].forEach(x=>{const r=el('div','qrstep');r.appendChild(el('i',null,x[0]));r.appendChild(el('span',null,x[1]));b.appendChild(r)});s.appendChild(b);
 const r=el('div','row');r.appendChild(el('button','btn k','확인',closeSheet));s.appendChild(r)}

/* ================= 반려동물 (강아지 5종 · 고양이 5종, 종마다 색 3가지, 이름 직접) =================
   품종은 KB경영연구소 「2025 한국 반려동물 보고서」에서 실제로 많이 키우는 순서로 골랐다.
   강아지: 몰티즈(20.4%) 푸들(18.9%) 믹스견(15.1%) 포메라니안(12.8%) 비숑 프리제(7.0%)
   고양이: 코리안숏헤어(44.7%) 러시안블루(12.8%) 페르시안(9.6%) 스코티시폴드(7.9%) 샴(5.9%)
   ('잘 모르겠다' 응답은 품종이 아니라 뺐다.) 모양은 도형으로 직접 만든 것 (외부 3D 파일 없음).
   저장: ST.room.pet = {t:'dog'|'cat', b:품종키, c:색번호, n:이름}  */
// 색: [이름, 몸 색, 보조 색(무늬/포인트/가슴)]
const PETS={
 dog:[
  {k:'maltese',n:'몰티즈',fluff:1,ear:'drop',snout:.06,tail:'plume',cols:[['화이트','#fbf8f2','#efe7da'],['크림','#f3e3c4','#e6d0a8'],['아이보리','#f6efe0','#e9dcc3']]},
  {k:'poodle',n:'푸들',fluff:2,ear:'drop',snout:.1,tail:'pom',cols:[['애프리콧','#e3b27f','#cf9a64'],['화이트','#f7f3ec','#e9e1d4'],['블랙','#3a3532','#2a2624']]},
  {k:'mix',n:'믹스견',fluff:0,ear:'half',snout:.11,tail:'stick',cols:[['누렁이','#d6a86e','#f4ead8'],['흰둥이','#f3efe6','#e2d8c8'],['검둥이','#4a423c','#e9dfcf']]},
  {k:'pom',n:'포메라니안',fluff:3,ear:'up',snout:.05,tail:'over',cols:[['오렌지','#e9a35a','#f3c58f'],['크림','#f2dfbd','#f8ecd6'],['블랙','#3b3633','#57504b']]},
  {k:'bichon',n:'비숑 프리제',fluff:4,ear:'hidden',snout:.05,tail:'plume',cols:[['화이트','#fffdf8','#f1ebe0'],['크림','#f5e7cd','#ebd8b5'],['애프리콧 얼룩','#fbf6ee','#e8c9a0']]}],
 cat:[
  {k:'korshort',n:'코리안숏헤어',pat:'tabby',ear:'up',cols:[['치즈','#e8a964','#c9803f'],['고등어','#9c9384','#5e574d'],['턱시도','#34302d','#f6f2ea']]},
  {k:'russian',n:'러시안블루',pat:'solid',ear:'up',cols:[['블루그레이','#8f99a3','#7d8790'],['라이트 블루','#aab3bb','#98a2aa'],['다크 블루','#6d7781','#5f6871']]},
  {k:'persian',n:'페르시안',pat:'solid',ear:'small',fluff:1,flat:1,cols:[['화이트','#fbf8f2','#ece4d6'],['크림','#f0dcbc','#e2c79f'],['실버','#d7d7d3','#b9b9b4']]},
  {k:'scottish',n:'스코티시폴드',pat:'tabby',ear:'fold',round:1,cols:[['크림','#ecd2a8','#d8b483'],['그레이','#a7a49e','#7f7b74'],['브라운 태비','#b08a63','#7a5b3f']]},
  {k:'siamese',n:'샴',pat:'point',ear:'big',cols:[['실 포인트','#efe4cf','#4a3a30'],['블루 포인트','#f1ece4','#6e7682'],['초코 포인트','#f2e6d2','#7a5845']]}]};
const PETF={};['dog','cat'].forEach(t=>PETS[t].forEach(b=>PETF[b.k]=b));
function petMesh(t,bk,ci,v){
 const B=PETF[bk],col=(v&&PCIM[v]&&PCIM[v].fur)?['',PCIM[v].fur[0],PCIM[v].fur[1]]:(B.cols[ci]||B.cols[0]),M=mat(col[1],{roughness:.9}),S=mat(col[2],{roughness:.9}),dark=mat('#2b2622',{roughness:.5}),pink=mat('#e9a7a0');
 const g=new THREE.Group(),body=new THREE.Group(),head=new THREE.Group(),tail=new THREE.Group();g.add(body);body.add(head);body.add(tail);
 const sm=(geo,m,x,y,z,sx,sy,sz,p)=>{const o=mesh(geo,m,x,y,z,p||body);if(sx)o.scale.set(sx,sy,sz);return o};
 const legs=[];
 if(t==='dog'){
  const f=B.fluff||0,br=.19+(f?.03:0);
  sm(G.sph(br),M,0,.3,0,1,.85,1.3);
  if(B.k==='mix')sm(G.sph(.13),S,0,.27,.16,1,.9,.8);
  if(f===3){sm(G.sph(.2),M,0,.4,.14,1.1,1,.9);sm(G.sph(.15),S,0,.34,.2,1,1,.8)}
  head.position.set(0,.5,.24);body.add(head);
  sm(G.sph(f===4?.2:.16),M,0,0,0,1,f===4?1:.95,1,head);
  if(f===1||f===2){sm(G.sph(.1),M,0,.13,-.02,1.2,.7,1,head)}
  sm(G.sph(.075),f===4?M:S,0,-.04,.13+B.snout*.6,1,.8,1+B.snout*3,head);
  sm(G.sph(.028),dark,0,-.02,.2+B.snout*.9,1,.85,1,head);
  [-1,1].forEach(s=>{sm(G.sph(.026),dark,s*.065,.04,.135,1,1.1,.8,head);
   if(B.ear==='drop')sm(G.sph(.07),f===2?M:M,s*.14,-.01,-.01,.55,1.15,.8,head).rotation.z=s*.25;
   else if(B.ear==='half'){const e=sm(G.cyl(0,.055,.11),M,s*.1,.13,-.02,1,1,1,head);e.rotation.z=-s*.5;e.rotation.x=.5}
   else if(B.ear==='up'){const e=sm(G.cyl(0,.045,.1),M,s*.075,.14,-.01,1,1,1,head);e.rotation.z=-s*.2}});
  if(f===2){[-1,1].forEach(s=>sm(G.sph(.07),M,s*.15,-.06,0,1,1,1,head))}
  if(f===4){[-1,1].forEach(s=>sm(G.sph(.075),S,s*.16,-.02,-.02,.7,1.1,.9,head))}
  [[-.1,.17],[.1,.17],[-.1,-.17],[.1,-.17]].forEach(q=>{const l=new THREE.Group();l.position.set(q[0],.2,q[1]);body.add(l);sm(G.cyl(.042,.04,.2),f===2?S:M,0,-.1,0,1,1,1,l);if(f===2)sm(G.sph(.06),M,0,-.17,0,1,1,1,l);legs.push(l)});
  tail.position.set(0,.36,-.25);
  if(B.tail==='over'){sm(G.sph(.12),f===3?S:M,0,.08,.05,1,.8,1.3,tail)}
  else if(B.tail==='pom'){sm(G.cyl(.02,.02,.14),M,0,.06,-.02,1,1,1,tail).rotation.x=-.5;sm(G.sph(.065),M,0,.13,-.06,1,1,1,tail)}
  else if(B.tail==='plume'){sm(G.sph(.08),M,0,.06,-.03,1,1.2,1.3,tail)}
  else{sm(G.cyl(.025,.035,.18),M,0,.07,-.04,1,1,1,tail).rotation.x=-.7}
 }else{
  const point=B.pat==='point',tuxedo=B.k==='korshort'&&ci===2;
  sm(G.sph(.16),M,0,.25,0,1,.85,1.55);
  if(B.fluff)sm(G.sph(.17),M,0,.27,.05,1.15,.95,1.4);
  if(tuxedo)sm(G.sph(.1),S,0,.24,.17,1,1.05,.8);
  if(B.pat==='tabby'&&!tuxedo)[-.12,0,.12].forEach(z=>{const b=mesh(G.tor(.13,.022,PI),S,0,.29,z,body);b.rotation.y=PI/2;b.scale.set(1,.85,1.2)});
  head.position.set(0,.43,.22);
  sm(G.sph(.14),M,0,0,0,B.round||B.flat?1.12:1,B.round?1:.95,B.flat?.85:1,head);
  if(point)sm(G.sph(.1),S,0,-.03,.06,1.1,1,.9,head);
  sm(G.sph(.06),point?S:(tuxedo?S:M),0,-.045,.1,1.25,.75,B.flat?.6:1,head);
  sm(G.sph(.02),pink,0,-.025,B.flat?.145:.155,1,.8,1,head);
  [-1,1].forEach(s=>{sm(G.sph(.028),dark,s*.06,.02,B.flat?.1:.115,1,1.15,.7,head);
   const em=point?S:M;
   if(B.ear==='fold'){const e=sm(G.sph(.05),em,s*.08,.115,.0,1,.45,1,head);e.rotation.z=-s*.3}
   else{const h=B.ear==='big'?.12:B.ear==='small'?.06:.09,r=B.ear==='big'?.06:.05;const e=sm(G.cyl(0,r,h),em,s*.085,.1+h/2,0,1,1,.6,head);e.rotation.z=-s*.25}});
  [[-.08,.15],[.08,.15],[-.08,-.15],[.08,-.15]].forEach(q=>{const l=new THREE.Group();l.position.set(q[0],.16,q[1]);body.add(l);sm(G.cyl(.035,.032,.17),(point||tuxedo)?S:M,0,-.085,0,1,1,1,l);legs.push(l)});
  tail.position.set(0,.28,-.24);
  const tm=point?S:M;[[0,.02,-.04],[0,.08,-.08],[0,.15,-.1],[0,.22,-.09]].forEach((q,i)=>sm(G.sph(B.fluff?.055:.035-i*.002),tm,q[0],q[1],q[2],1,1,1,tail));
 }
 if(v)petDeco(g,t,v,head,tail,body);/* 펫 캡슐 꾸밈 (luck.js) */
 g.userData={t:t,legs:legs,body:body,head:head,tail:tail};
 return g}
let PET=null;
function spawnPet(room,d,avoid){if(!d||!PETF[d.b])return null;avoid=avoid||[];
 const PS_=1.15,/* 아바타 비율 줄인 만큼 같이 줄임 (1.65 → 1.15) */g=petMesh(d.t,d.b,d.c,d.v);g.userData.kind='pet';g.scale.setScalar(PS_);room.g.add(g);
 const spots=[[-.6,2.3],[2.3,.3],[1.9,2.3],[-1.7,1.5],[1.2,-.7],[.3,2.6],[2.5,1.4],[-.9,.9]].filter(q=>!room.blocked(q[0],q[1])&&avoid.every(a=>Math.hypot(a[0]-q[0],a[1]-q[1])>1.1));
 const start=spots[0]||[1.8,1.8];g.position.set(start[0],0,start[1]);
 const P={g,d,room,tgt:null,wait:1.5,t:0,hop:0,yaw:PI/4};
 g.rotation.y=P.yaw;
 P.lb=label('pet',petTag(d),()=>new V3(g.position.x,.72*PS_,g.position.z),0);
 P.tick=function(dt){P.t+=dt;const t=P.t,U=g.userData;
  if(!P.tgt){P.wait-=dt;if(P.wait<=0){const s=spots.length?spots[(Math.random()*spots.length)|0]:start;P.tgt=s}}
  let moving=false;
  if(P.tgt){const dx=P.tgt[0]-g.position.x,dz=P.tgt[1]-g.position.z,dd=Math.hypot(dx,dz),st=dt*(d.t==='dog'?1.1:.8);
   if(dd<=st){P.tgt=null;P.wait=2+Math.random()*3}else{moving=true;g.position.x+=dx/dd*st;g.position.z+=dz/dd*st;P.yaw=Math.atan2(dx,dz)}}
  const dyw=((P.yaw-g.rotation.y+PI)%(2*PI)+2*PI)%(2*PI)-PI;g.rotation.y+=dyw*Math.min(1,dt*8);
  U.legs.forEach((l,i)=>{l.rotation.x=moving?Math.sin(t*14+(i%2?PI:0)+(i>1?PI:0))*.55:0});
  const hopY=P.hop>0?Math.sin((1-P.hop)*PI)*.18:0;if(P.hop>0)P.hop=Math.max(0,P.hop-dt*2.2);
  U.body.position.y=(moving?Math.abs(Math.sin(t*14))*.02:Math.sin(t*2)*.006)+hopY;
  U.tail.rotation.y=Math.sin(t*(d.t==='dog'?(P.hop>0?22:9):2.2))*(d.t==='dog'?.5:.3);
  U.head.rotation.x=moving?0:Math.sin(t*.7)*.08};
 P.poke=function(){if(view==='room'){eco();const k=dkey();ST.petc[k]=ST.petc[k]||0;if(ST.petc[k]<ECO.petMax){ST.petc[k]++;addCoin(ECO.pet,d.n+' 쓰다듬기')}}P.hop=1;knockSoundSoft();const p=g.position.clone();const o=label('heart','♥ '+d.n,()=>new V3(p.x,1.5,p.z),0);setTimeout(()=>{const i=LB.indexOf(o);if(i>=0)LB.splice(i,1);o.el.remove()},1000)};
 return P}
function knockSoundSoft(){}
// 반려동물 고르기 시트
const PTH={};
function petSheet(tab){const s=sheet();const cur0=PEDIT>=0?((ST.room.pets||[])[PEDIT]||null):null;tab=tab||(cur0?cur0.t:'dog');
 head(s,'반려동물',cur0?cur0.n+' ('+PETF[cur0.b].n+')':'우리 방에 데려오기');
 tabsRow(s,[['dog','강아지'],['cat','고양이']],tab,petSheet);
 const sel=PS.t===tab?PS:(PS={t:tab,b:PETS[tab][0].k,c:0,n:(PS&&PS.n)||''});
 const g=el('div','grid');g.style.maxHeight='22vh';
 PETS[tab].forEach(b=>{const key=tab+b.k+'0';if(!PTH[key])PTH[key]=thumb(petMesh(tab,b.k,0),'iso');const c=el('button','cell'+(sel.b===b.k?' on':''),null,()=>{PS.b=b.k;PS.c=0;petSheet(tab)}),im=el('img');im.src=PTH[key];c.appendChild(im);c.appendChild(el('span',null,b.n));g.appendChild(c)});
 s.appendChild(g);
 const B=PETF[sel.b];s.appendChild(el('div','sub','색 · '+B.cols[sel.c][0]));
 const sw=el('div','sw');B.cols.forEach((cc,i)=>{const b=el('button',sel.c===i?'on':'',null,()=>{PS.c=i;petSheet(tab)});b.style.background='linear-gradient(135deg,'+cc[1]+' 55%,'+cc[2]+' 55%)';b.title=cc[0];sw.appendChild(b)});s.appendChild(sw);
 {luckOf();const mine=PCI.filter(x=>ST.inv[x.id]);if(sel.v===undefined)sel.v=cur0&&cur0.t===tab?cur0.v||null:null;s.appendChild(el('div','sub','꾸밈 · '+(sel.v?PCIM[sel.v].n:'없음')+(mine.length?'':' (펫 캡슐에서 모아)')));const ch=el('div','chips');ch.style.paddingTop='4px';ch.style.paddingBottom='4px';ch.appendChild(el('button',sel.v?'':'on','없음',()=>{PS.v=null;petSheet(tab)}));mine.forEach(x=>ch.appendChild(el('button',sel.v===x.id?'on':'',x.n,()=>{PS.v=x.id;petSheet(tab)})));ch.appendChild(el('button',null,'펫 캡슐 ›',()=>shopSheet('pet')));s.appendChild(ch)}
 const prev=el('div','petprev'),pk=tab+sel.b+sel.c+(sel.v||'');if(!PTH[pk])PTH[pk]=thumb(petMesh(tab,sel.b,sel.c,sel.v),'front');const pim=el('img');pim.src=PTH[pk];prev.appendChild(pim);s.appendChild(prev);
 const r=el('div','inp'),i=el('input');i.placeholder='이름 (예: 콩이)';i.maxLength=10;i.value=sel.n||(cur0&&cur0.b===sel.b?cur0.n:'');i.oninput=()=>{PS.n=i.value};r.appendChild(i);
 r.appendChild(el('button','btn k',cur0?'바꾸기':'데려오기',()=>{const n=(i.value||'').trim();if(!n){toast('이름을 지어줘');i.focus();return}petPut({t:tab,b:sel.b,c:sel.c,n:n,v:sel.v||null})}));s.appendChild(r);
 {const r2=el('div','row');r2.style.paddingTop='0';r2.appendChild(el('button','btn','‹ 반려동물 목록',()=>petsSheet()));s.appendChild(r2)}}
let PS={t:'',b:'',c:0,n:''};

function giveFriendPets(){const P={minji:{t:'dog',b:'maltese',c:0,n:'콩이'},seojun:{t:'cat',b:'russian',c:0,n:'루루'},harin:{t:'cat',b:'korshort',c:0,n:'치즈'},doyun:{t:'dog',b:'pom',c:0,n:'보리'}};Object.keys(P).forEach(k=>{if(FRM[k])FRM[k].room.pet=P[k]})}

/* ================= 텃밭 + 서리 (knock 색 입히기 후보 4번 · 5번) =================
   방마다 텃밭 상자(3칸)가 있다. 씨앗 → 새싹 → 자람 → 수확, 실제 시간이 지나야 자란다 (매일 다시 올 이유).
   친구 방 텃밭에 다 익은 게 있으면 "서리"(하나 몰래 가져가기) 가능 → 친구한테 알림 + 친구 벽에 쪽지.
   누가 내 걸 서리해 가면 내 방에 알림 카드 → "갚으러 가기" 로 그 친구 문 앞으로.
   성장 시간: 아래 HRS (작물별 12~24시간). 예전 시연용 GROW(초)는 안 씀.
   돈 내고 빨리 키우기 / 랜덤 뽑기는 넣지 않음 (BONDEE_RESEARCH 주의사항). */
const GROW=[20,25,30];
// v = 그 작물 값(코인). 내가 수확하면 내 코인, 친구가 서리해 가면 그 코인이 친구 거 (재승 11/15)
const CROPS={tomato:{n:'토마토',c:'#e0533f',leaf:'#5f9e57',v:10},strawberry:{n:'딸기',c:'#e8495b',leaf:'#6aa86a',v:12},carrot:{n:'당근',c:'#ef8a3a',leaf:'#7fbf6f',v:8},corn:{n:'옥수수',c:'#f0c64a',leaf:'#7aa65a',v:14},pumpkin:{n:'호박',c:'#e98a2f',leaf:'#6f9e4f',v:20}};
const now=()=>Date.now()/1000;
/* 다 익는 데 걸리는 시간 (재승 11/15: 접속 유지용, 12~24시간). 비싼 작물일수록 오래 걸림. 단계 = 씨앗 20% · 새싹 35% · 자라는 중 45%.
   데모 빨리 감기: 콘솔 APP.fast(3600) → 1시간이 1초 (APP.fast(1) 원래대로) */
const HRS={carrot:12,tomato:15,strawberry:18,corn:21,pumpkin:24};let GROWX=1;
function growOf(c){const T=(HRS[c]||12)*3600;return [T*.2,T*.35,T*.45]}
const ripeT=c=>(HRS[c]||12)*3600;
function stageOf(p){if(!p||!p.c)return -1;const G=growOf(p.c),e=(now()-p.t0)*GROWX;let s=0,acc=0;for(let i=0;i<G.length;i++){acc+=G[i];if(e>=acc)s=i+1}return Math.min(3,s)}
function leftOf(p){const e=(now()-p.t0)*GROWX,T=ripeT(p.c);return Math.max(0,(T-e)/GROWX)}
function fmtLeft(s){s=Math.ceil(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+'시간'+(m?' '+m+'분':''):m?m+'분':s+'초'}
function myGarden(){if(!ST.garden)ST.garden={plots:[{c:'tomato',t0:now()-ripeT('tomato')-60},{c:'strawberry',t0:now()-2*3600},{c:null}],basket:{},stolen:[{from:'doyun',c:'strawberry',t:now()-600}]};return ST.garden}
function friendGardens(){const t=now(),R=c=>ripeT(c)+60,ripe=R('pumpkin');const G0={minji:[{c:'strawberry',t0:t-ripe},{c:'tomato',t0:t-ripe},{c:'carrot',t0:t-5*3600}],seojun:[{c:'corn',t0:t-ripe},{c:null},{c:'carrot',t0:t-ripe}],harin:[{c:'pumpkin',t0:t-ripe},{c:'tomato',t0:t-9*3600},{c:'strawberry',t0:t-ripe}],doyun:[{c:'carrot',t0:t-ripe},{c:'strawberry',t0:t-ripe},{c:'tomato',t0:t-ripe}]};
 Object.keys(G0).forEach(k=>{if(FRM[k])FRM[k].garden={plots:G0[k]}})}
let GARD=null;
function plantMesh(crop,st){const g=new THREE.Group(),C0=CROPS[crop]||CROPS.tomato,lf=mat(C0.leaf),fr=mat(C0.c,{roughness:.5});
 if(st<=0){mesh(G.sph(.06),'#6b4a33',0,.02,0,g).scale.set(1.3,.5,1.3);return g}
 const h=st===1?.08:st===2?.2:.28;mesh(G.cyl(.012,.016,h),lf,0,h/2,0,g);
 const nl=st===1?2:5;for(let i=0;i<nl;i++){const a=i*2.4,l=mesh(G.sph(st===1?.04:.06),lf,Math.cos(a)*.05,h*(st===1?.9:.45+i*.12),Math.sin(a)*.05,g);l.scale.set(1,.35,.6);l.rotation.y=-a}
 if(st===3){if(crop==='carrot'){mesh(G.cyl(.045,.01,.12),fr,0,.01,0,g)}else if(crop==='pumpkin'){const p=mesh(G.sph(.1),fr,.06,.08,.03,g);p.scale.set(1.2,.8,1.2)}else if(crop==='corn'){[-1,1].forEach(s=>{const c=mesh(G.cap(.03,.08),fr,s*.04,h*.6,0,g);c.rotation.z=s*.3})}
  else{for(let i=0;i<3;i++){const a=i*2.1,f=mesh(crop==='strawberry'?G.cyl(.035,.0,.06):G.sph(.04),fr,Math.cos(a)*.08,h*.55+(i%2)*.05,Math.sin(a)*.08,g);if(crop==='strawberry')f.rotation.x=PI}}}
 return g}
function spawnGarden(room,gd,owner,avoid){if(!gd)return null;
 const spots=[[-2.15,2.25,PI/2],[2.25,-1.1,0],[-2.2,-.6,PI/2],[2.2,2.15,0],[.2,2.45,0]];
 const sp=gd.pos?gd.pos.slice():(spots.find(q=>!room.blocked(q[0],q[1])&&(avoid||[]).every(a=>Math.hypot(a[0]-q[0],a[1]-q[1])>.9))||spots[0]);
 const g=new THREE.Group();g.position.set(sp[0],0,sp[1]);g.rotation.y=sp[2];g.userData.kind='garden';room.g.add(g);
 mesh(G.box(1.35,.28,.46,.04),'#b9895b',0,.14,0,g);mesh(G.box(1.25,.04,.38,.02),'#6b4a33',0,.29,0,g);
 const slots=[-.42,0,.42],plants=[];
 const X={g,gd,owner,plants:[],sig:'',sp,
  draw(){const sig=gd.plots.map(p=>p.c+':'+stageOf(p)).join('|');if(sig===X.sig)return;X.sig=sig;X.plants.forEach(p=>g.remove(p));X.plants=[];
   gd.plots.forEach((p,i)=>{if(!p.c)return;const pm=plantMesh(p.c,stageOf(p));pm.position.set(slots[i],.31,0);pm.scale.setScalar(1.6);g.add(pm);X.plants.push(pm)});
   const ripe=gd.plots.filter(p=>stageOf(p)===3).length;if(X.tag)X.tag.el.textContent=ripe?(owner==='me'?'수확할 거 '+ripe+'개':'다 익은 거 '+ripe+'개'):(owner==='me'?'텃밭':FRM[owner].name+'네 텃밭')},
  t:0,tick(dt){X.t+=dt;if(X.t>1){X.t=0;X.draw()}X.plants.forEach((p,i)=>{p.rotation.z=Math.sin(performance.now()/700+i)*.04})}};
 const wp=new V3();X.tag=label('pet','',()=>{g.getWorldPosition(wp);wp.y=1.0;return wp},0);X.draw();return X}
function gardenSheet(){const gd=myGarden(),s=sheet();const ripe=gd.plots.filter(p=>stageOf(p)===3).length;
 head(s,'내 텃밭',ripe?'수확할 거 '+ripe+'개':'자라는 중');
 const box=el('div','plots');gd.plots.forEach((p,i)=>{const st=stageOf(p),c=el('div','plot');
  if(!p.c){c.appendChild(el('b',null,'빈 칸'));const r=el('div','seedrow');if(luckOf().seeds>0)r.appendChild(el('button','chip2 k','행운 씨앗 '+LUCK.seedHours+'시간 · '+ST.seeds+'개',()=>{if(gardenSheet.lki===i&&Date.now()-(gardenSheet.lk||0)<700)return;luckySeed(gd,i);if(GARD)GARD.draw();gardenSheet()}));Object.keys(CROPS).forEach(k=>r.appendChild(el('button','chip2',CROPS[k].n+' '+HRS[k]+'시간',()=>{if(gardenSheet.lki===i&&Date.now()-(gardenSheet.lk||0)<700)return;gd.plots[i]={c:k,t0:now()};save();if(GARD)GARD.draw();gardenSheet()})));c.appendChild(el('small',null,'뭘 심을까?'));c.appendChild(r)}
  else{c.appendChild(el('b',null,CROPS[p.c].n));c.appendChild(el('small',null,['씨앗','새싹','자라는 중','다 익었어!'][st]+(st<3?' · 다 익기까지 '+fmtLeft(leftOf(p)):'')));
   if(st===3)c.appendChild(el('button','chip2 k','수확 +'+CROPS[p.c].v+' · 황금 '+LUCK.golden.p+'%',()=>{const L=harvestLuck(p.c);gardenSheet.lk=Date.now();gardenSheet.lki=i;gd.basket[p.c]=(gd.basket[p.c]||0)+1;gd.plots[i]={c:null};save();if(GARD)GARD.draw();addCoin(L.v,(L.gold?'🌟 황금 ':'')+CROPS[p.c].n+' 수확!'+(L.gold?' (×'+LUCK.golden.mul+')':''));gardenSheet()}))}
  box.appendChild(c)});s.appendChild(box);
 const bk=Object.keys(gd.basket).filter(k=>gd.basket[k]>0);s.appendChild(el('div','sub','바구니 · '+(bk.length?bk.map(k=>CROPS[k].n+' '+gd.basket[k]).join(', '):'아직 비었어')));
 s.appendChild(probLink());const r=el('div','row');r.appendChild(el('button','btn','닫기',closeSheet));s.appendChild(r);
 clearTimeout(gardenSheet.t);gardenSheet.t=setTimeout(()=>{if($('#sheet.on .plots')&&view==='room')gardenSheet()},1000)}
function seoriSheet(fid){const f=FRM[fid],gd=f.garden,s=sheet();const ripe=gd.plots.map((p,i)=>[p,i]).filter(q=>stageOf(q[0])===3);
 head(s,f.name+'네 텃밭',ripe.length?'다 익은 거 '+ripe.length+'개':'아직 덜 익었어');
 if(!ripe.length){s.appendChild(el('div','sub','나중에 다시 와 봐'));}
 else{s.appendChild(el('div','sub','하나 몰래 가져가면 작물 값의 절반이 내 코인 · '+f.name+'한테 알림이 가'));const r=el('div','seedrow');r.style.padding='4px 16px 8px';
  ripe.forEach(([p,i])=>r.appendChild(el('button','chip2 k',CROPS[p.c].n+' 서리 +'+Math.round(CROPS[p.c].v*ECO.seoriRate),()=>{const mg=myGarden();mg.basket[p.c]=(mg.basket[p.c]||0)+1;gd.plots[i]={c:p.c,t0:now()};
   if(fid===(mg.stolen[0]||{}).from)mg.stolen.shift();save();if(GARD)GARD.draw();const sv_=Math.round(CROPS[p.c].v*ECO.seoriRate);addCoin(sv_);toast(f.name+'네 '+CROPS[p.c].n+' 서리! '+sv_+' 코인 · '+f.name+'한테 알림 갔어');closeSheet();chrome()})));s.appendChild(r)}
 const r2=el('div','row');r2.appendChild(el('button','btn','닫기',closeSheet));s.appendChild(r2)}
function stolenCard(){if((window.__roomN||0)<2)return;/* 재승 11/22: 처음 들어오자마자 '털렸어!'는 안 띄움, 두 번째부터 */const gd=myGarden(),sl=gd.stolen&&gd.stolen[0];if(!sl||!FRM[sl.from])return;const f=FRM[sl.from];
 const c=el('div','reqcard');const tx=el('div','reqtx',josa(f.name,'이가','가')+' 내 '+CROPS[sl.c].n+' 서리해 갔어');tx.appendChild(el('b',null,CROPS[sl.c].v+' 코인짜리 털렸어!'));c.appendChild(tx);
 const r=el('div','reqbtns');r.appendChild(el('button','pill','봐줄게',()=>{gd.stolen.shift();save();chrome()}));r.appendChild(el('button','pill','갚으러 가기',()=>go('door',sl.from)));c.appendChild(r);c.id='stolen';$('#app').appendChild(c)}

/* ================= 흔적 (쪽지·우체통 대신, 글 없음) =================
   knock 은 SNS 가 아니라 "케이스를 사면 생기는 내 공간". 그래서 글을 주고받는 기능(쪽지, 우체통)은 뺐다.
   대신 젠리처럼 "누가"는 숨기고 "몇 번, 몇 명"만 보여준다.
   - 오늘 내 방 노크 수 / 다녀간 친구 수 / 실물 케이스 QR 이 찍힌 수 (knock 만 할 수 있는 숫자)
   - 바닥에 오늘 다녀간 수만큼 발자국이 남음 (이름 없음)
   - 친구 방에서는 글 대신 스탬프 하나만 남길 수 있음 (스탬프는 내가 일부러 남긴 거라 이름이 보임)
   데모라 숫자는 가짜 + 이 기기에서 노크한 만큼 올라감. */
const STAMPS=['👋','💗','⭐','🔥','😂','🌷'];
const dayKey=(d)=>{const x=d||new Date();return x.getFullYear()+'-'+(x.getMonth()+1)+'-'+x.getDate()};
function myTrace(){if(!ST.trace){const T={days:{},stamps:[{from:'minji',s:'💗',t:Date.now()-3600e3},{from:'doyun',s:'👋',t:Date.now()-5400e3},{from:'harin',s:'🌷',t:Date.now()-86400e3}]};
  for(let i=6;i>=0;i--){const d=new Date(Date.now()-i*86400e3);T.days[dayKey(d)]=i?{knock:3+((i*7)%9),friends:1+(i%3),qr:1+((i*5)%6)}:{knock:12,friends:3,qr:5}}ST.trace=T}return ST.trace}
function today(){const T=myTrace(),k=dayKey();return T.days[k]||(T.days[k]={knock:0,friends:0,qr:0})}
// 친구 방 숫자 (가짜) + 내가 거기서 한 노크
const FTRACE={};function fTrace(id){return FTRACE[id]||(FTRACE[id]={knock:4+id.length,friends:2})}
function traceSheet(){const T=myTrace(),d=today(),s=sheet();head(s,'내 방 흔적','최근 24시간');
 const nums=el('div','tnums');[[d.knock,'콩'],[d.friends,'다녀간 친구'],[d.qr,'케이스 QR 찍힘']].forEach(q=>{const c=el('div','tnum');c.appendChild(el('b',null,String(q[0])));c.appendChild(el('span',null,q[1]));nums.appendChild(c)});s.appendChild(nums);
 s.appendChild(el('div','sub','누가 몇 번 왔는지는 안 보여. 횟수만 보여 (젠리처럼)'));
 const kn=k=>(T.days[k]&&+T.days[k].knock)||0,keys=(()=>{const a=[],n=new Date();for(let i=6;i>=0;i--)a.push(dayKey(new Date(n.getFullYear(),n.getMonth(),n.getDate()-i)));return a})(),mx=Math.max(1,...keys.map(kn)),bars=el('div','tbars');
 s.appendChild(el('div','sub','최근 7일 동안 받은 콩'));
 keys.forEach((k,i)=>{const b=el('div','tbar');const f=el('i');f.style.height=(kn(k)/mx*100)+'%';if(!kn(k))f.className='z';b.appendChild(f);b.appendChild(el('span',null,i===keys.length-1?'오늘':k.split('-').slice(1).join('/')));bars.appendChild(b)});s.appendChild(bars);
 /* 스탬프는 뺌 (재승 11/15: 좋아요 느낌) */
 noticeRow(s);const r=el('div','row');r.appendChild(el('button','btn','닫기',closeSheet));s.appendChild(r)}
function stampSheet(fid){const f=FRM[fid],s=sheet();head(s,f.name+'네 방에 스탬프 남기기','글은 안 돼, 스탬프 하나만');
 const g=el('div','tpick');STAMPS.forEach(x=>g.appendChild(el('button',null,x,()=>{(ST.sent=ST.sent||{})[fid]=x;save();closeSheet();popStamp(x);toast(f.name+'네 방에 '+x+' 남겼어')})));s.appendChild(g)}
function popStamp(x){if(!cur)return;const p=new V3(0,1.6,0);const o=label('stampfx',x,()=>p,0);setTimeout(()=>{const i=LB.indexOf(o);if(i>=0)LB.splice(i,1);o.el.remove()},1400)}
// 바닥 발자국 (오늘 다녀간 수만큼, 이름 없음)
function footprints(room,n){const g=new THREE.Group();room.g.add(g);const cols=['#c9b79a','#b9a68b','#d6c3a5','#a99880'];
 for(let k=0;k<Math.min(n,4);k++){const m=new THREE.MeshBasicMaterial({color:C(cols[k%4]),transparent:true,opacity:.55,depthWrite:false});
  const sx=2.6-k*.35,sz=2.4-k*.1;for(let i=0;i<4;i++){const pr=new THREE.Mesh(new THREE.CircleGeometry(.07,14),m);pr.rotation.x=-PI/2;pr.scale.set(.7,1.25,1);pr.position.set(sx-i*.42+(i%2?.06:-.06),.012,sz-i*.42+(i%2?-.06:.06));pr.rotation.z=PI/4;g.add(pr)}}
 return g}

/* ================= UI ================= */
function el(tag,cls,txt,fn){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;if(fn)e.onclick=fn;return e}
function toast(t){if(Date.now()<(toast.hold||0)){const q=toast.q||(toast.q=[]);if(q[q.length-1]!==t)q.push(t);if(q.length>3)q.shift();clearTimeout(toast.h);
 toast.h=setTimeout(toast.nx||(toast.nx=function(){const q=toast.q||[],m=q.shift();if(m==null)return;toast.hold=0;toast(m);if(q.length){toast.hold=Date.now()+1500;toast.h=setTimeout(toast.nx,1560)}}),toast.hold-Date.now()+60);return}const e=$('#toast');e.textContent=t;e.classList.add('on');try{ppToastPos(e)}catch(x){}clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),Math.max(1600,Math.min(4200,700+String(t).length*75)))}
function sheet(){const s=$('#sheet');s.innerHTML='';s.classList.remove('fold');s.classList.add('on');return s}
function closeSheet(){$('#sheet').classList.remove('on')}
function head(s,title,sub){const h=el('div','hd'),t=el('div',null,title);if(sub)t.appendChild(el('small',null,sub));h.appendChild(t);h.appendChild(el('button','x','✕',()=>{try{PDEL=-1}catch(x){}if(edit&&view==='room')catSheet(catSheet.tab||'f',true);else closeSheet()}));s.appendChild(h)}
function chrome(){const tl=$('#tl'),tr=$('#tr'),fb=$('#fabs');tl.innerHTML='';tr.innerHTML='';fb.innerHTML='';if($('#stolen'))$('#stolen').remove();if($('#chatwrap'))$('#chatwrap').remove();$('#app').classList.remove('chatting');
 const stPill=()=>{const p=el('button','pill',null,statusSheet);p.appendChild(el('span','dot'));p.appendChild(document.createTextNode(STM[ST.status].t));return p};
 // 제목: 큰 글씨 + 작은 회색 한 줄 (누를 수 있으면 ›)
 const ttl=(t,s,fn)=>{const d=el(fn?'button':'div','ttl',null,fn);d.appendChild(el('b',null,t));if(s!=null)d.appendChild(el('span','s'+(fn?' lnk':''),s));return d};
 const back=fn=>el('button','pill ic','‹',fn);
 $('#nav').classList.toggle('hide',edit||view==='av'||view==='door');$$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===(['season','sq'].indexOf(view==='friend'?prevView:view)>=0?'hub':(view==='friend'?prevView:view))));
 if($('#avhint')&&view!=='av')$('#avhint').remove();
 if(edit){tl.appendChild(ttl('방 꾸미기',PREV?'미리보기 중 · 완료하면 원래 방으로':'끌어서 옮기고 · 한 번 더 누르면 돌아가'));tr.appendChild(el('button','pill dark','완료',editOff));return}
 if(view==='room'){const d=today();tl.appendChild(ttl(PPL.me.name+'네 방','콩 '+d.knock+' · 친구 '+d.friends+' · QR '+d.qr,traceSheet));tr.appendChild(coinPill());tr.appendChild(stPill());daily();
  stolenCard();fb.appendChild(el('button','pill dark','꾸미기',editOn));tapHint('room2','침대·의자·소파, 텃밭, 반려동물은 직접 눌러봐');if(!visitDemo&&window.__ppDemo){visitDemo=true;setTimeout(()=>{if(view==='room'&&!edit&&!VISIT)visitNotify('minji')},7000)}}
 else if(view==='friend'){const f=FRM[fid];tl.appendChild(back(()=>go(prevView)));tl.appendChild(ttl(f.name+'네 방',STM[f.status].t+(f.room.theme?' · '+THM[f.room.theme].n+' 케이스 방':'')));tr.appendChild(el('button','pill','편지 넣기',()=>writeSheet(fid)));
  tapHint('friend2','친구 누르면 콕 · 텃밭은 서리 · 우편함엔 편지')}
 if((view==='room'||view==='friend')&&!edit&&chatOK()){$('#app').appendChild(chatBar());if(window.__chatOpen)$('#app').classList.add('chatting')}
 if(view==='season'&&SSN){tl.appendChild(back(()=>go('hub')));tl.appendChild(ttl(SEASONS[SSN.k].n,'친구 '+SSN.n+'명이랑 나들이'));tr.appendChild(coinPill());tr.appendChild(el('button','pill','계절',seasonPicker));tapHint('ssn_'+SSN.k,SEASONS[SSN.k].hint)}
 if(view==='hub'&&SSN){tl.appendChild(ttl('광장','친구 '+SSN.n+'명 · 같이 놀자'));tr.appendChild(coinPill());if(PV==='me'){tr.appendChild(el('button','pill','+ 친구',qrSheet));tr.appendChild(stPill())}/* 재승: 골목을 광장으로 합침 → 친구 추가·친구 신청도 광장에서 */const eb=el('div','emobar');[['jump','점프'],['wave','손 흔들기'],['heart','하트'],['dance','춤']].forEach(q=>eb.appendChild(el('button',null,q[1],()=>hubEmote(q[0]))));fb.appendChild(eb);if(PV==='me')reqCard();tapHint('hub1',SEASONS.hub.hint)}
 if(view==='sq'){tl.appendChild(back(()=>go('hub')));tl.appendChild(ttl(PV==='me'?'가게 골목':PPL[PV].name+'의 골목','친구 '+(FRIENDS[PV]||[]).length+'명 · 지금 뭐 하나'));if(PV==='me'){tr.appendChild(el('button','pill','+ 친구',qrSheet));tr.appendChild(stPill());reqCard()}}
 else if(view==='apt'){tl.appendChild(ttl('아파트','방을 누르면 놀러 가'))}
 else if(view==='av'){tl.appendChild(el('button','pill ic','✕',()=>{try{const j=window.__ppLook0;if(j&&j!==JSON.stringify(ST.look)){ST.look=JSON.parse(j);save();toast("바꾼 옷은 취소했어 · 저장은 '완료'")}}catch(x){}go(prevView)}));tr.appendChild(el('button','pill dark','완료',()=>go(prevView)));if(!$('#avhint')){const h=el('div','avhint','← 끌어서 돌려보기 →');h.id='avhint';$('#app').appendChild(h)}}
 else if(view==='door'){const nm=DOOR&&DOOR.fid&&FRM[DOOR.fid]?FRM[DOOR.fid].name:PPL.me.name;tl.appendChild(back(()=>go(prevView)));tl.appendChild(ttl(nm+'네 방 앞'));const hi=el('div','dhint','문을 콩콩 두 번 해봐');hi.id='dhint';fb.appendChild(hi)}}
// 버튼을 없앤 대신 처음 한 번만 "직접 눌러봐" 안내
function tapHint(k,msg){ST.hints=ST.hints||{};if(ST.hints[k])return;ST.hints[k]=1;save();setTimeout(()=>{toast.hold=0;toast(msg);toast.hold=Date.now()+2600},900)}
$$('#nav button').forEach(b=>b.onclick=()=>go(b.dataset.v));
function poke(id){const a=AVS.find(a=>a.fid===id);if(a)a.poke=performance.now()/1000+1.2;toast(josa(FRM[id].name,'을','를')+' 콕 찔렀어')}
function statusSheet(){const s=sheet();head(s,'지금 뭐 해?');const c=el('div','chips');STATUS.forEach(x=>{c.appendChild(el('button',x[0]===ST.status?'on':'',x[1],()=>{ST.status=x[0];save();if(view==='room')cur.place(me,ST.status,ST.room.spot);else if(view==='sq')go('sq');if(myBub)myBub.el.textContent=x[1];chrome();closeSheet()}))});s.appendChild(c)}
function friendSheet(id){const f=FRM[id],s=sheet();head(s,f.name,STM[f.status].t);const r=el('div','row');r.appendChild(el('button','btn','콕 찌르기',()=>{poke(id);closeSheet()}));r.appendChild(el('button','btn k','방 놀러가기',()=>go('door',id)));s.appendChild(r)}
function notesSheet(){const mine=view==='room',f=FRM[fid],list=mine?ST.room.notes:f.room.notes.concat(ST.fn[fid]||[]),s=sheet();head(s,mine?'내 방 쪽지':f.name+'네 방 쪽지',list.length+'개');
 const b=el('div','notes');b.style.maxHeight='30vh';list.slice().reverse().forEach(n=>{const d=el('div','note',n.t);d.style.background=NC[(n.c||0)%4];d.appendChild(el('small',null,n.from));b.appendChild(d)});s.appendChild(b);
 const r=el('div','inp'),i=el('input');i.placeholder=mine?'내 방에 메모 붙이기':f.name+'에게 한마디';i.maxLength=40;r.appendChild(i);
 const post=()=>{const t=i.value.trim();if(!t)return;const n={t:t,from:mine?'나':PPL.me.name,c:(Math.random()*4)|0};if(mine)ST.room.notes.push(n);else(ST.fn[fid]=ST.fn[fid]||[]).push(n);save();cur.setNotes(mine?ST.room.notes:f.room.notes.concat(ST.fn[fid]));toast('벽에 붙였어');chrome();closeSheet()};
 i.onkeydown=e=>{if(e.key==='Enter')post()};r.appendChild(el('button','btn k','붙이기',post));s.appendChild(r)}

/* ----- 방 꾸미기 ----- */
const TH={};
function editOn(){try{$('#app').classList.add('pp-ed')}catch(x){}window.__ppFold=innerHeight<480&&innerWidth>innerHeight;/* 가로로 눕힌 폰: 목록을 접은 채로 시작 */edit=true;$('#lbl').classList.add('hide');setView(CAMS.edit);chrome();catSheet('f',true);if(window.__ppFold)ppEditCam();if(!editOn.told){editOn.told=1;toast('끌면 옮겨지고 · 고른 걸 한 번 더 누르면 돌아가')}}
function editOff(){try{$('#app').classList.remove('pp-ed')}catch(x){}if(PREV){ST.room=JSON.parse(PREV);PREV=null;edit=false;save();go('room');toast('미리보기 끝, 원래 방으로 돌아왔어');return}edit=false;$('#lbl').classList.remove('hide');select(null);try{if(cur&&view==='room'){cur.items.forEach(p=>{p.userData.lift=0});cur.restack();if(me&&me._on)cur.place(me,ST.status,ST.room.spot);try{ppUnstick()}catch(x){}}}catch(x){}closeSheet();setView(CAMS.room);save();chrome()}
function tabsRow(s,defs,curTab,fn){const t=el('div','tabs');defs.forEach(d=>t.appendChild(el('button',d[0]===curTab?'on':'',d[1],()=>fn(d[0]))));s.appendChild(t);const on=t.querySelector('.on');if(on)requestAnimationFrame(()=>{try{t.scrollLeft=Math.max(0,on.offsetLeft-(t.clientWidth-on.offsetWidth)/2)}catch(e){}})}
function patCss(sp){return sp.p==='check'?'repeating-conic-gradient('+sp.c2+' 0 25%,'+sp.c+' 0 50%) 0 0/50% 50%':sp.p==='stripe'?'repeating-linear-gradient(90deg,'+sp.c+' 0 9px,'+sp.c2+' 9px 18px)':sp.p==='plank'?'repeating-linear-gradient(0deg,'+sp.c+' 0 13px,'+sp.c2+' 13px 15px)':sp.c}
let PREV=null;
function themeSheet(s){const own=ST.cases||(ST.cases=['sunset']),box=el('div');box.style.cssText='overflow-y:auto;max-height:34vh';
 const info=el('div','sub','내 케이스: '+(own.length?own.map(k=>THM[k].n).join(', '):'없음')+(TEST_OPEN?' · 테스트 기간이라 모든 테마가 열려 있어':' · 케이스 테마는 케이스를 사야 열려 · 나머지는 상점'));box.appendChild(info);
 const g=el('div','grid');const curT=ST.room.theme||'';
 [[''].concat(THK)].flat().forEach(k=>{const T=THM[k],lock=k&&!themeOwned(k),c=el('button','cell pat th'+(curT===k?' on':''),null,()=>{
   if(PREV&&!lock){ST.room=JSON.parse(PREV);PREV=null}
   if(!lock)undoPush();
   if(lock&&!PREV)PREV=JSON.stringify(ST.room);
   if(lock&&PREV){const b=JSON.parse(PREV);applyTheme(b,k);ST.room=b}else applyTheme(ST.room,k);
   go('room');edit=true;$('#lbl').classList.add('hide');setView(CAMS.edit,true);chrome();catSheet('tm');
   if(lock){toast(T.n+' 케이스를 사면 열려 · 지금은 미리보기');}else{save();toast(k?T.n+' 테마로 바꿨어':'기본 방으로 돌렸어')}});
  if(k&&T.wall.draw){const cv2=document.createElement('canvas');cv2.width=96;cv2.height=96;const x=cv2.getContext('2d');x.save();x.scale(96/256,96/256);T.wall.draw(x,256,256);x.restore();c.style.background='url('+cv2.toDataURL()+') center/cover'}else if(k)c.style.background=patCss(T.wall);
  else c.style.background='#f5f1e6';
  c.appendChild(el('span',null,k?T.n:'기본'));if(lock){const lb=el('i','lock',T.kind==='case'?'케이스 구매':'상점');c.appendChild(lb)}g.appendChild(c)});
 box.appendChild(g);
 {const r0=el('div','row');r0.appendChild(el('button','btn','상점 가기',()=>{editOff();shopSheet('set')}));box.appendChild(r0)}
 if(PREV){const r=el('div','row');r.appendChild(el('button','btn','미리보기 그만',()=>{ST.room=JSON.parse(PREV);PREV=null;go('room');editOn();catSheet('tm')}));box.appendChild(r)}
 s.appendChild(box)}
function catSheet(tab,keep){catSheet.tab=tab;try{PDEL=-1}catch(x){}const s=sheet();ppFoldBar(s,keep,()=>catSheet(tab,true));tabsRow(s,[['tm','케이스 테마'],['f','가구'],['p','소품'],['r','러그'],['w','벽 장식'],['s','벽지·바닥'],['pet','반려동물']],tab,t=>t==='pet'?petsSheet():catSheet(t));
 if(tab==='tm'){themeSheet(s);return}
 if(tab==='s'){const box=el('div');box.id='ssbox';box.style.cssText='overflow-y:auto;max-height:32vh';
  [['벽지',WALLS,'wall'],['바닥',FLOORS,'floor']].forEach(q=>{box.appendChild(el('div','sub',q[0]));const g=el('div','grid');q[1].forEach((sp,i)=>{const c=el('button','cell pat'+(ST.room[q[2]]===i&&!ST.room.theme?' on':''),null,()=>{const y0=box.scrollTop;undoPush();ST.room[q[2]]=i;ST.room.theme=null;cur.reshell();save();catSheet('s',true);const b2=document.getElementById('ssbox');if(b2)b2.scrollTop=y0});c.style.background=patCss(sp);c.appendChild(el('span',null,sp.n));g.appendChild(c)});box.appendChild(g)});
  const r=el('div','row');r.appendChild(el('button','btn','방 처음으로 되돌리기',()=>{if(Date.now()-(catSheet.rs||0)>3200){catSheet.rs=Date.now();toast('한 번 더 누르면 가구·벽지가 처음으로 돌아가 · 반려동물은 그대로야');return}catSheet.rs=0;undoPush();const o=ST.room,n=myRoom();['pets','pet','mbox','notes'].forEach(k=>{if(o[k]!=null)n[k]=o[k]});ST.room=n;save();go('room');editOn();catSheet('s',true);toast('처음 방으로 돌렸어 · 되돌리기로 취소돼')}));box.appendChild(r);s.appendChild(box);return}
 const g=el('div','grid');g.style.maxHeight='30vh';
 if(tab==='w')Object.keys(DECO).filter(k=>k!=='tart'&&k!=='mycase').forEach(k=>{if(!TH['d_'+k])TH['d_'+k]=thumb(mkDeco(k,0),'front');const lk=k==='neon'&&!has('neon'),c=el('button','cell',null,()=>lk?toast('뽑기에서 나와 (레어)'):addDeco(k)),im=el('img');im.src=TH['d_'+k];c.appendChild(im);c.appendChild(el('span',null,DECO[k][0]));if(lk)c.appendChild(el('i','lock','뽑기'));g.appendChild(c)});
 else CAT.filter(c=>c[2]===tab).forEach(c=>{const k=c[0];if(!TH[k])TH[k]=thumb(inst(k,CATM[k].f));const b=el('button','cell',null,()=>addItem(k)),im=el('img');im.src=TH[k];b.appendChild(im);b.appendChild(el('span',null,c[1]));g.appendChild(b)});
 s.appendChild(g)}
function addItem(k){if(cur.d.items.length>=120){toast('가구는 120개까지야 · 안 쓰는 걸 치우고 다시 해줘');return}const it={k:k,x:0,z:.6,r:0,f:CATM[k].f},sp=[[0,.6],[1.2,1.2],[-1.2,1.6],[1.6,-.4],[0,2],[-.4,-.6],[2,2]];
 for(let a=-3;a<=3;a+=.5)for(let b=-3;b<=3;b+=.5)sp.push([a,b]);
 {const s7=sp.splice(0,7);sp.sort((p,q)=>Math.hypot(p[0]-.8,p[1]-1.4)-Math.hypot(q[0]-.8,q[1]-1.4));sp.unshift.apply(sp,s7)}
 if(CATM[k].tab==='f'){const zs=SZ[k],hx=zs?zs.x/2:.3,hz=zs?zs.z/2:.3,gq=(()=>{try{if(!GARD)return null;const r=GARD.g.rotation.y;return [GARD.g.position.x,GARD.g.position.z,Math.abs(Math.cos(r))*.68+Math.abs(Math.sin(r))*.23,Math.abs(Math.sin(r))*.68+Math.abs(Math.cos(r))*.23]}catch(e){return null}})(),free=q=>Math.abs(q[0])+hx<RMH-.03&&Math.abs(q[1])+hz<RMH-.03&&!(me&&me.g&&!me._on&&Math.abs(q[0]-me.g.position.x)<hx+.32&&Math.abs(q[1]-me.g.position.z)<hz+.32)&&!(gq&&Math.abs(q[0]-gq[0])<hx+gq[2]+.04&&Math.abs(q[1]-gq[1])<hz+gq[3]+.04)&&!cur.items.some(o=>{const c=CATM[o.userData.k];if(!c||c.tab==='r'||c.small)return false;const h=cur.half(o),i=o.userData.it;return Math.abs(q[0]-i.x)<h[0]+hx+.04&&Math.abs(q[1]-i.z)<h[1]+hz+.04});
  let ok=false;for(const q of sp){if(free(q)){it.x=q[0];it.z=q[1];ok=true;break}}if(!ok)for(const q of sp){if(!cur.blocked(q[0],q[1])){it.x=q[0];it.z=q[1];break}}}
 undoPush();cur.items.forEach(q=>{q.userData.lift=0});cur.d.items.push(it);const p=cur.addItem(it);p.userData.lift=1.1;cur.restack();p.userData.pop=1;select(p);save();toast('새 가구는 공중에 떠 있어 · 끌거나 방향 패드로 옮기고 "놓기"')}
function addDeco(k){if(cur.d.deco.length>=60){toast('벽 장식은 60개까지야 · 안 쓰는 걸 치우고 다시 해줘');return}undoPush();const dc=D(k,'B',0,2.1,(Math.random()*4)|0);cur.d.deco.push(dc);const g=cur.addDeco(dc);g.userData.pop=1;select(g);save()}
function hideSel(){$('#selbar').style.display='none'}
function select(o){const cO=!!document.querySelector('#sheet.on #colg');select0(o);if(cO&&edit&&view==='room'){if(o&&o.userData.kind==='item')colorSheet(o);else catSheet('f',true)}}
function select0(o){sel=o;window.__ppAlt=null;if(selMark){selMark.parent&&selMark.parent.remove(selMark);freeG(selMark);selMark=null}if(!o){hideSel();return}
 const mm=new THREE.MeshBasicMaterial({color:0x6A4FE0,transparent:true,opacity:.5,depthWrite:false});
 if(o.userData.kind==='item'){const h=cur.half(o);selMark=new THREE.Mesh(new THREE.PlaneGeometry(h[0]*2+.46,h[1]*2+.46),mm);selMark.rotation.x=-PI/2;cur.g.add(selMark)}
 else{selMark=new THREE.Mesh(new THREE.PlaneGeometry(o.userData.w+.18,o.userData.h+.18),mm);selMark.position.z=.006;o.add(selMark)}
 ppSelEdge();const sb=$('#selbar');sb.style.display='flex';$('[data-a=rot]',sb).classList.toggle('hide',o.userData.kind!=='item');
 $('[data-a=col]',sb).classList.toggle('hide',!(o.userData.kind==='item'||o.userData.k==='frame'||o.userData.k==='poster'));{const db=$('[data-a=del]',sb);if(db)db.classList.toggle('hide',o.userData.kind!=='item'&&(o.userData.k==='mycase'||o.userData.k==='cork'))}}
$$('#selbar button').forEach(b=>b.onclick=()=>{if(!sel)return;const a=b.dataset.a,o=sel;if(!(a==='col'&&o.userData.kind==='item'))undoPush();
 if(o.userData.kind==='item'){const it=o.userData.it;
  if(a==='rot'){const or=it.r,ox=it.x,oz=it.z;it.r=(it.r+1)%4;cur.clampItem(o);if(itemHitsGarden(o)){it.r=or;it.x=ox;it.z=oz;toast('돌리면 텃밭이랑 겹쳐');return}cur.poseItem(o);cur.restack();select(o)}
  else if(a==='col'){colorSheet(o);return}
  else{select(null);cur.removeItem(o);if(!select.dt){select.dt=1;toast('치웠어 · 되돌리기로 다시 살릴 수 있어')}}}
 else{const dc=o.userData.dc;if(a==='col'){dc.c=((dc.c||0)+1)%4;select(null);const i=cur.decos.indexOf(o);cur.g.remove(o);freeG(o);const g=mkDeco(dc.k,dc.c);g.userData.dc=dc;cur.g.add(g);cur.decos[i]=g;cur.poseDeco(g);select(g)}
  else if(a==='del'){select(null);cur.removeDeco(o);if(!select.dt){select.dt=1;toast('치웠어 · 되돌리기로 다시 살릴 수 있어')}}}
 save()});

/* ----- 아바타 꾸미기 ----- */
const CBH=CB?.74*CB.leg+.75*CB.body:0,CBY=y=>CBH+(y-1.49)*CB.head,ABOX=CB?{face:[-.3*CB.head,CBY(1.2),.3*CB.head,CBY(1.85)],hair:[-.42*CB.head,0,.42*CB.head,CBY(1.95)],acc:[-.34*CB.head,CBY(1.15),.34*CB.head,CBY(1.95)],top:[-.42,.2,.42,CBH+.03],bot:[-.32,0,.32,.5],out:[-.46,.12,.46,CBH+.05],shoe:[-.14,-.03,.14,.1]}:{face:[-.3,1.2,.3,1.85],hair:[-.42,.78,.42,1.95],acc:[-.34,1.15,.34,1.95],top:[-.38,.45,.38,1.3],bot:[-.32,0,.32,.9],out:[-.42,.2,.42,1.35],shoe:[-.2,0,.2,.32]};
function avThumb(look,part){const a=new Avatar(look);a.yawT=.25;a.snap();a.apply(0);const b=ABOX[part],u=thumb(a.g,'front',new THREE.Box3(new V3(b[0]*AS,b[1]*AS,-.12),new V3(b[2]*AS,b[3]*AS,.12)));a.dispose();try{if(window.ppFree)ppFree(a.g)}catch(e){}return u}
const AVC={};let avJob=0;
function avSheet(tab){if(view==='av')setView(['hair','face','acc'].indexOf(tab)>=0?(CB?{tx:0,ty:AS*CBH-.1,tz:0,hw:.62*CB.head,hh:1.0*CB.head,sh:.3,dir:'front'}:{tx:0,ty:1.62,tz:0,hw:.62,hh:1.05,sh:.3,dir:'front'}):CAMS.av);const s=sheet(),ck={face:['skin',SKIN],hair:['hairC',HAIRC],top:['topC',CLOTH],bot:['botC',CLOTH],out:['outC',CLOTH],shoe:['shoeC',CLOTH],acc:['accC',CLOTH]}[tab];
 tabsRow(s,[['face','얼굴'],['hair','머리'],['top','상의'],['bot','하의'],['shoe','신발'],['acc','소품']],tab,avSheet);
 if(window.__ppDemo||/[?&]staff=1(&|$)/.test(location.search)||ST.admin===true){const mb=el('div','modebar');mb.appendChild(el('span',null,userView()?'일반 사용자 화면 · 잠금 보임':'운영진 화면 · 전부 열림 (회색 표시 = 사용자에겐 잠금)'));mb.appendChild(el('button',null,userView()?'운영진으로':'사용자로 보기',()=>{ST.admin=userView();save();avSheet(tab)}));s.appendChild(mb)}
 const upd=ch=>{const gs=s.querySelector('.grid'),y=gs?gs.scrollTop:0,tb=s.querySelector('.tabs'),tx=tb?tb.scrollLeft:0;Object.assign(ST.look,ch);save();me.setLook(ST.look);avSheet(tab);const g2=$('#sheet .grid'),t2=$('#sheet .tabs');if(g2)g2.scrollTop=y;if(t2)t2.scrollLeft=tx};
 if(['top','bot','out','shoe'].indexOf(tab)<0){const sw=el('div','sw');ck[1].forEach((c,i)=>{const cur=ST.look[ck[0]]==null&&ck[0]==='outC'?4:ST.look[ck[0]];const lk=ck[1]===CLOTH&&lockedCloth(i),b=el('button',(cur===i?'on':'')+(lk?' lk':''),null,()=>lk?toast('뽑기에서 나오는 색이야'):upd({[ck[0]]:i}));b.style.background=c;sw.appendChild(b)});s.appendChild(sw)}
 const list=OPT[tab],sel=ST.look[tab]==null&&tab==='out'?'none':ST.look[tab];
 s.appendChild(el('div','sub',list.length+'가지'));
 const g=el('div','grid');g.style.maxHeight='26vh';const jobs=[],job=++avJob;
 list.forEach(o=>{const gl=tab==='acc'&&!!GIM[o[0]]&&!ST.inv[o[0]],cl=lockOf(tab,o[0]),uv=userView(),lkd=uv&&(gl||cl),c=el('button','cell'+(sel===o[0]?' on':''),null,()=>{if(!lkd)return upd({[tab]:o[0]});if(gl)return toast(o[1]+'은 광장 뽑기 가게에서 나와 ('+GIM[o[0]].r+')');if(cl.t==='c')return coinUnlock(tab,o[0],o[1],cl.n,()=>avSheet(tab));toast(lockMsg(cl))}),im=el('img');c.appendChild(im);c.appendChild(el('span',null,o[1]));
  if(gl||cl)c.appendChild(el('i','lock'+(uv?'':' adm'),gl?'뽑기':cl.label));g.appendChild(c);
  const lk=Object.assign({},ST.look,{[tab]:o[0]}),key=tab+'|'+JSON.stringify(lk);if(AVC[key])im.src=AVC[key];else jobs.push([im,lk,key])});
 s.appendChild(g);
 // 썸네일은 한 번에 다 그리지 않고 몇 개씩 나눠 그린다 (폰에서 시트가 바로 열리게)
 (function next(){if(job!==avJob||!jobs.length)return;for(let n=0;n<3&&jobs.length;n++){const j=jobs.shift();AVC[j[2]]=avThumb(j[1],tab);j[0].src=AVC[j[2]]}setTimeout(next,0)})()}

/* ================= 입력 ================= */
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();let dn=null;
function cast(e){const r=cv.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(ndc,cam)}
function kindOf(o){while(o&&!(o.userData&&o.userData.kind))o=o.parent;return o}
function planeHit(ax,val){const o=ray.ray.origin,d=ray.ray.direction,t=(val-o[ax])/d[ax];return t>0?o.clone().addScaledVector(d,t):null}
const snap=v=>Math.round(v*8)/8;
function local(p){return cur?cur.g.worldToLocal(p):p}
cv.addEventListener('pointerdown',e=>{if(view==='av'&&dn&&dn.id!=null&&dn.id!==e.pointerId)return;try{cv.setPointerCapture(e.pointerId)}catch(x){}dn={x:e.clientX,y:e.clientY,moved:false,drag:null,id:e.pointerId};
 if(edit&&cur){cast(e);const hs=ray.intersectObjects(cur.items.concat(cur.decos),true),h0=hs[0]&&kindOf(hs[0].object),sH=sel&&hs.find(h=>kindOf(h.object)===sel),sU=sel&&(sel.userData.kind!=='item'||CATM[sel.userData.k].tab==='r'),h0s=h0&&h0.userData.kind==='item'&&(CATM[h0.userData.k].small||(h0.userData.sz&&Math.max(h0.userData.sz.x,h0.userData.sz.z)<.62)),hit=(sH&&h0!==sel&&(sU||h0s))?hs[0]:(sH||hs[0]);let o=ppPick(e,hit&&kindOf(hit.object));
  if(o&&view==='room'){const hd=hit?hit.distance:1e9,mH=MBOX&&ray.intersectObject(MBOX,true)[0],gH=GARD&&ray.intersectObject(GARD.g,true)[0];if((mH&&mH.distance<hd-.02)||(gH&&gH.distance<hd-.02))o=null}
  if(o){dn.was=(o===sel);if(o!==sel)select(o);if(o.userData.kind==='item'){const p=planeHit('y',0);dn.drag=p?{o:o,dx:o.userData.it.x-p.x,dz:o.userData.it.z-p.z}:null}else dn.drag={o:o}}
  else if(view==='room'&&MBOX&&ray.intersectObject(MBOX,true)[0]){select(null);window.__ppAlt='mbox';const p=planeHit('y',0);if(p)dn.drag={o:MBOX,mbox:true,dx:MBOX.position.x-p.x,dz:MBOX.position.z-p.z}}
  else if(view==='room'&&GARD&&ray.intersectObject(GARD.g,true)[0]){select(null);window.__ppAlt='garden';const p=planeHit('y',0);if(p)dn.drag={o:GARD.g,garden:true,dx:GARD.g.position.x-p.x,dz:GARD.g.position.z-p.z}}}});
cv.addEventListener('pointermove',e=>{if(!dn)return;if(view==='av'&&me){if(dn.id!=null&&e.pointerId!==dn.id)return;const dx=e.clientX-(dn.lx==null?dn.x:dn.lx);dn.lx=e.clientX;me.yawT+=dx*.012;if(Math.abs(e.clientX-dn.x)>4)dn.moved=true;return}if(Math.hypot(e.clientX-dn.x,e.clientY-dn.y)>6)dn.moved=true;if(!dn.drag||!dn.moved)return;if(!dn.undo){dn.undo=1;undoPush()}cast(e);const o=dn.drag.o;
 if(dn.drag.mbox){const p=planeHit('y',0);if(!p)return;const x=clamp(snap(p.x+dn.drag.dx),-(RMH-.3),RMH+.9),z=clamp(snap(p.z+dn.drag.dz),-(RMH-.3),RMH+.9);MBOX.position.set(x,.1,z);ST.room.mbox=[x,z];return}
 if(dn.drag.garden){const p=planeHit('y',0);if(!p)return;const r=GARD.g.rotation.y,hx=Math.abs(Math.cos(r))*.68+Math.abs(Math.sin(r))*.23,hz=Math.abs(Math.sin(r))*.68+Math.abs(Math.cos(r))*.23,m=RMH-.02;
  const x=clamp(snap(p.x+dn.drag.dx),-m+hx,RMH+1.1-hx),z=clamp(snap(p.z+dn.drag.dz),-m+hz,RMH+1.1-hz);if(gHits(x,z,r)){if(!dn.warned){dn.warned=1;toast('가구랑 겹쳐서 거긴 못 놔')}return}GARD.g.position.set(x,.1,z);GARD.gd.pos=[x,z,r];return}
 if(o.userData.kind==='item'){const p=planeHit('y',0);if(!p)return;const it=o.userData.it,ox=it.x,oz=it.z;it.x=snap(p.x+dn.drag.dx);it.z=snap(p.z+dn.drag.dz);cur.clampItem(o);if(itemHitsGarden(o)){it.x=ox;it.z=oz;if(!dn.warned){dn.warned=1;toast('텃밭이랑 겹쳐서 거긴 못 놔')}}cur.poseItem(o);o.position.y=(o.userData.y||0)+Math.max(.1,o.userData.lift||0)}
 else{const dc=o.userData.dc,pb=planeHit('z',-RMH),pl=planeHit('x',-RMH),okB=pb&&pb.x>=-RMH&&pb.x<=RMH&&pb.y>=0&&pb.y<=3.4,okL=pl&&pl.z>=-RMH&&pl.z<=RMH&&pl.y>=0&&pl.y<=3.4;
  if(okB){dc.w='B';dc.u=snap(pb.x);dc.v=snap(pb.y)}else if(okL){dc.w='L';dc.u=snap(pl.z);dc.v=snap(pl.y)}else return;cur.poseDeco(o)}});
function up(e){if(!dn)return;if(view==='av'&&dn.id!=null&&e&&e.pointerId!=null&&e.pointerId!==dn.id)return;const d=dn;dn=null;if(d.drag&&d.drag.mbox){MBOX.position.y=0;if(d.moved){save();toast('우편함 옮겼어')}return}if(d.drag&&d.drag.garden){GARD.g.position.y=0;if(d.moved){save();return}{const nr=(GARD.g.rotation.y+PI/2)%(PI*2),pp=GARD.g.position;if(gHits(pp.x,pp.z,nr)){toast('돌리면 가구랑 겹쳐');return}}undoPush();GARD.g.rotation.y=(GARD.g.rotation.y+PI/2)%(PI*2);const q=GARD.g.position;GARD.gd.pos=[q.x,q.z,GARD.g.rotation.y];const m=RMH-.02,r=GARD.g.rotation.y,hx=Math.abs(Math.cos(r))*.68+Math.abs(Math.sin(r))*.23,hz=Math.abs(Math.sin(r))*.68+Math.abs(Math.cos(r))*.23;q.x=clamp(q.x,-m+hx,RMH+1.1-hx);q.z=clamp(q.z,-m+hz,RMH+1.1-hz);GARD.gd.pos=[q.x,q.z,r];save();toast('텃밭 돌렸어');return}if(d.drag&&d.moved){if(d.drag.o&&d.drag.o.userData)d.drag.o.userData.lift=0;cur.restack();save();try{ppLiftTip()}catch(x){}}else if(!d.moved){window.__ppWas=!!d.was;tap(e);window.__ppWas=false}}
cv.addEventListener('pointerup',up);cv.addEventListener('lostpointercapture',e=>{if(view==='av'&&dn&&dn.id===e.pointerId)dn=null});cv.addEventListener('pointercancel',e=>{if(view==='av'&&dn&&dn.id!=null&&e.pointerId!==dn.id)return;if(dn&&dn.drag&&dn.moved){try{up(e)}catch(x){dn=null}}else{/* 끌지 않은 터치가 취소된 것: 들어 올린 게 없으니 그냥 놓는다 */try{if(dn&&dn.drag){if(dn.drag.mbox&&MBOX)MBOX.position.y=0;if(dn.drag.garden&&GARD)GARD.g.position.y=0}}catch(x){}dn=null}});
function tap(e){cast(e);
 if(view==='apt'){const h=ray.intersectObjects(picks,false)[0];if(h){const id=h.object.userData.id;id==='me'?go('room'):go('door',id)}return}
 if(view==='av')return;
 if(view==='door'){if(MBOX&&ray.intersectObject(MBOX,true)[0]){writeSheet(DOOR&&DOOR.fid);return}knock(e);return}
 const ah=ray.intersectObjects(AVS.map(a=>a.g),true)[0],ao=ah&&kindOf(ah.object),a=ao&&ao.userData.av;
 if(view==='sq'&&SQX&&SQX.gacha&&ray.intersectObject(SQX.gacha,true)[0]){gachaSheet();return}
 if(view==='sq'&&SQX&&SQX.osign&&ray.intersectObject(SQX.osign,true)[0]){go('season',SQX.osignK);return}
 if(view==='season'||view==='hub'){seasonTap(e,a);return}
 if(view==='sq'){if(a){if(a===me&&PV==='me')statusSheet();else if(a.fid&&FRM[a.fid]&&isFr(PV,a.fid))friendSheet(a.fid);else toast(a===me?'이건 '+PPL[PV].name+'의 골목이야':PPL[a.pid].name)}else closeSheet();return}
 if(!cur)return;
 if(edit){if(!ray.intersectObjects(cur.items.concat(cur.decos),true)[0]&&!ppNear(e))select(null);else if(window.__ppWas&&sel&&sel.userData.kind==='item'){const rb=$('#selbar [data-a=rot]');if(rb)rb.click()}return}
 if(MBOX&&ray.intersectObject(MBOX,true)[0]){view==='room'?mailSheet():writeSheet(fid);return}
 {const pp=PETX.find(p=>ray.intersectObject(p.g,true)[0]);if(pp){pp.poke();if(view==='room')petHungry(pp);return}}
 if(GARD&&ray.intersectObject(GARD.g,true)[0]){view==='room'?gardenSheet():seoriSheet(fid);return}
 if(a){if(a===me&&view==='room')statusSheet();else if(view==='room'&&a.fid&&a.fid===VISIT)visitorSheet(a);else if(a.fid)poke(a.fid);return}
 {const dh=ray.intersectObjects(cur.decos,true)[0],dk=dh&&kindOf(dh.object);if(dk&&dk.userData.k==='mycase'){if(view==='room')caseSheet(ST.cases[0]);else{const th=FRM[fid].room.theme;toast(FRM[fid].name+'의 '+(th?THM[th].n:'')+' 케이스')}return}}
 if(view==='room'){const ih=ray.intersectObjects(cur.items,true)[0],io=ih&&kindOf(ih.object);if(io&&io.userData.kind==='item'&&useItem(io))return}
 if(ray.intersectObjects(cur.notes,false)[0]){notesSheet();return}
 if($('#sheet').classList.contains('on')){closeSheet();return}
 if(view==='room'&&me&&['stand','coffee','phone','happy'].indexOf(me.pose)<0){const p=planeHit('y',0);if(p){standUp();if(Math.abs(p.x)<RMH-.25&&Math.abs(p.z)<RMH-.25&&!cur.blocked(p.x,p.z))walkPath(me,p.x,p.z,()=>{ST.room.spot=[p.x,p.z];save()});else{const q=me.g.position;ST.room.spot=[q.x,q.z];save()}return}}
 if(view==='room'&&['stand','coffee','phone','happy'].indexOf(me.pose)>=0){const p=planeHit('y',0);if(p&&Math.abs(p.x)<RMH-.25&&Math.abs(p.z)<RMH-.25&&!cur.blocked(p.x,p.z))walkPath(me,p.x,p.z,()=>{ST.room.spot=[p.x,p.z];save()})}
 if(view==='friend'&&me&&cur&&me.pose==='stand'){const p=planeHit('y',0);if(p&&Math.abs(p.x)<RMH-.25&&Math.abs(p.z)<RMH-.25&&!cur.blocked(p.x,p.z))walkPath(me,p.x,p.z)}}

// 광장 둘러보기: 끌기 = 이동 (놓으면 관성으로 미끄러짐), 두 손가락·마우스 휠 = 확대, 트랙패드 두 손가락 = 이동
const PZT=new Map();let PZP=null,PZV={x:0,z:0,t:0,on:0},PZG=0;
function panView(){return view==='sq'||view==='season'||view==='hub'}
function pzGlide(){if(!panView()||PZT.size){PZG=0;return}PZV.x*=.945;PZV.z*=.945;if(Math.hypot(PZV.x,PZV.z)<.00025){PZG=0;return}
 vt.tx+=PZV.x*16;vt.tz+=PZV.z*16;sqClamp();vw.tx=vt.tx;vw.tz=vt.tz;PZG=requestAnimationFrame(pzGlide)}
cv.addEventListener('pointerdown',e=>{if(!panView())return;if(PZG){cancelAnimationFrame(PZG);PZG=0}PZV={x:0,z:0,t:performance.now(),on:0};PZT.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(PZT.size===2){const q=[...PZT.values()];PZP={d:Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y),hw:vt.hw};if(dn)dn.moved=true}
 else{cast(e);const p=planeHit('y',0);if(dn)dn.pan=p}});
cv.addEventListener('pointermove',e=>{if(!panView()||!PZT.has(e.pointerId))return;PZT.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(PZT.size===2&&PZP){const q=[...PZT.values()],d=Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y);vt.hw=Math.min(sqMax(),Math.max(2.4,PZP.hw*PZP.d/Math.max(20,d)));sqClamp();PZV.on=0;return}
 if(!dn||!dn.pan||!dn.moved||PZP)return;cast(e);const p=planeHit('y',0);if(!p)return;const dx=dn.pan.x-p.x,dz=dn.pan.z-p.z;
 const now=performance.now(),dtm=Math.max(4,now-PZV.t);PZV.x=PZV.x*.5+dx/dtm*.5;PZV.z=PZV.z*.5+dz/dtm*.5;PZV.t=now;PZV.on=1;
 vt.tx+=dx;vt.tz+=dz;sqClamp();vw.tx=vt.tx;vw.tz=vt.tz;applyCam()});
const pzUp=e=>{const was=PZT.size===1&&PZV.on&&performance.now()-PZV.t<90;PZT.delete(e.pointerId);if(PZT.size<2)PZP=null;if(panView()&&was&&!PZG)PZG=requestAnimationFrame(pzGlide)};
cv.addEventListener('pointerup',pzUp);cv.addEventListener('pointercancel',pzUp);
cv.addEventListener('wheel',e=>{if(!panView())return;e.preventDefault();
 const zoom=e.ctrlKey||e.deltaMode===1||(e.deltaX===0&&Math.abs(e.deltaY)>=40&&Number.isInteger(e.deltaY));
 if(zoom){vt.hw=Math.min(sqMax(),Math.max(2.4,vt.hw*(e.deltaY>0?1.1:1/1.1)));sqClamp();return}
 const k=vt.hw*2/(cv.clientWidth||390),r=new V3().setFromMatrixColumn(cam.matrixWorld,0),u=new V3().setFromMatrixColumn(cam.matrixWorld,1);r.y=0;u.y=0;r.normalize();u.normalize();
 vt.tx+=(r.x*e.deltaX-u.x*e.deltaY)*k;vt.tz+=(r.z*e.deltaX-u.z*e.deltaY)*k;sqClamp()},{passive:false});

/* ----- 놀러 오면 알림 (건우 요청 11/15 5번) -----
   친구가 내 방에 들어오면 "민지가 지금 네 방에 와 있어" 알림이 뜨고, 누르면 내 방으로 가서 같이 있음.
   내가 친구 방에 들어가면 친구한테도 같은 알림이 감 (데모라 토스트로만 표시).
   진짜 서비스: Supabase 로 방 입장 기록 → 웹 푸시. 아이폰은 홈 화면에 추가한 웹앱(iOS 16.4+)만 푸시 가능 → 처음 켤 때 안내.
   데모: 내 방에 처음 들어오고 몇 초 뒤 민지가 놀러 옴. 콘솔 APP.visit('seojun') 으로 다시 볼 수 있음. */
let VISIT=null,VISIT_T=0,visitDemo=false;
const josa=(w,a,b)=>{const c=w.charCodeAt(w.length-1)-44032;return w+(c>=0&&c<11172&&c%28?a:b)};
function nbanner(title,body,fn){if((view==='room'&&edit)||document.getElementById('ppgame')||document.getElementById('beang')){clearTimeout(nbanner.t);const v0=view;nbanner.t=setTimeout(()=>{if(view!==v0)return;/* 그사이 다른 화면으로 갔으면 낡은 알림은 버린다 */nbanner(title,body,fn)},3000);return}clearTimeout(nbanner.t);let b=$('#nban');if(b)b.remove();b=el('button','nban');b.id='nban';
 const ic=el('i','nic');ic.innerHTML='<s></s><s></s><s></s>';b.appendChild(ic);/* 재승 11/22: knock 'k' → PeaPod 콩 3알 */const tx=el('div','ntx');const top=el('div','ntop');top.appendChild(el('b',null,'PeaPod'));top.appendChild(el('small',null,'지금'));tx.appendChild(top);tx.appendChild(el('strong',null,title));if(body)tx.appendChild(el('span',null,body));b.appendChild(tx);
 b.onclick=()=>{b.remove();fn&&fn()};$('#app').appendChild(b);requestAnimationFrame(()=>b.classList.add('on'));setTimeout(()=>{if(b.parentNode){b.classList.remove('on');setTimeout(()=>b.remove(),350)}},6500)}
function visitNotify(id){const f=FRM[id];if(!f)return;VISIT=id;VISIT_T=performance.now();
 const title=josa(f.name,'이가','가')+' 지금 네 방에 와 있어',body=view==='room'?'반갑게 맞아줘':'눌러서 같이 있기';
 nbanner(title,body,()=>{if(view!=='room')go('room')});
 if(window.Notification&&Notification.permission==='granted'){try{new Notification('PeaPod',{body:title})}catch(e){}}
 if(view==='room')showVisitor()}
function showVisitor(){if(!VISIT||view!=='room'||!cur)return;if(performance.now()-VISIT_T>90000){VISIT=null;return}if(AVS.some(a=>a.fid===VISIT&&a.g.parent))return;
 const f=FRM[VISIT],a=new Avatar(f.look);a.fid=VISIT;const sp=[[2.2,2.2],[2.4,.4],[-.4,2.5],[1.6,-.6],[-.3,1.9],[.4,2.4]].find(q=>!cur.blocked(q[0],q[1])&&Math.hypot(q[0]-me.g.position.x,q[1]-me.g.position.z)>1.4&&(!GARD||Math.hypot(q[0]-GARD.g.position.x,q[1]-GARD.g.position.z)>1.1)&&(!PET||Math.hypot(q[0]-PET.g.position.x,q[1]-PET.g.position.z)>.6))||[2.1,2.1];
 cur.place(a,'happy',sp);a.yawT=Math.atan2(me.g.position.x-sp[0],me.g.position.z-sp[1]);a.snap();a._lb=[bubble(a,'놀러 왔어!'),label('name',f.name,()=>a.g.position.clone(),16)];if(view==='room')setTimeout(chrome,0)}
/* 내 방에 온 친구 내보내기 (건우 11/16) */
function visitorSheet(a){const f=FRM[VISIT];if(!f)return;const s=sheet();head(s,f.name+' 놀러 와 있어','내 방 주인은 나');
 const r=el('div','row');r.appendChild(el('button','btn','콕 찌르기',()=>{closeSheet();poke(VISIT)}));r.appendChild(el('button','btn k','내보내기',()=>{closeSheet();kickVisitor()}));s.appendChild(r)}
function kickVisitor(){const id=VISIT,a=AVS.find(x=>x.fid===id&&x.g.parent);if(!id)return;const nm=FRM[id].name;VISIT=null;TALK=[];chrome();
 if(a){if(a._lb)a._lb[0].el.textContent='안녕~';a.setPose('stand',0);a.yawT=0;walkPath(a,RMH-.4,RMH-.4,()=>{(a._lb||[]).forEach(o=>{const i=LB.indexOf(o);if(i>=0)LB.splice(i,1);o.el.remove()});a.dispose()})}toast(josa(nm,'을','를')+' 내보냈어')}
/* 내보내진 쪽 (건우 11/16 · 재승: "OO가 내보냈어"로 그대로). 친구 방에 있다가 쫓겨나면 위에서 알림 + 내 방으로.
   데모: 친구 방에서 콘솔 APP.kicked() */
function kickedMe(by){const id=by||fid;if(!id||!FRM[id])return;const nm=FRM[id].name;go('room');nbanner(josa(nm,'이가','가')+' 너를 내보냈어',nm+'네 방에서 나왔어',null)}
function noticeRow(s){const r=el('div','row');const on=window.Notification&&Notification.permission==='granted';
 r.appendChild(el('button','btn',on?'폰 알림 켜져 있어':'폰 알림 켜기',()=>{if(!window.Notification){toast('이 브라우저는 알림을 못 받아. 아이폰은 홈 화면에 추가하면 돼');return}
  Notification.requestPermission().then(p=>toast(p==='granted'?'켰어 · 지금은 PeaPod 을 켜 둔 동안만 알려줘':'알림이 꺼져 있어'))}));s.appendChild(r);
 s.appendChild(el('div','sub','아이폰은 공유 → 홈 화면에 추가한 PeaPod 에서만 돼요 · 앱을 닫았을 때 오는 알림은 준비 중'))}
/* ================= 재화 · 상점 · 테마 세트 · 뽑기 · 방 채팅 · 내 케이스 (건우 11/15 메일 2~4번, 후보 8번) =================
   전부 재승이 터치업하기 전 1차 시안. 숫자(가격·확률·보상)는 아래 상수만 바꾸면 됨.
   - 코인: 수확 +10, 반려동물 쓰다듬기 +2(하루 10번까지), 서리 +5, 출석 +20(연속이면 하루 +10씩, 최대 +60)
   - 코인으로: 코인 방 테마, 코디 세트, 코인 뽑기
   - 돈(정가)으로: 테마 세트(옷 + 방). 한정 케이스 테마는 케이스를 사야만 (코인·돈으로 못 삼)
   - 뽑기: 옷 색·소품·패브릭 같은 작은 것만. 확률 처음부터 표시. 유료는 10회 안에 레어 이상, 30회째 전설 확정(천장)
   - 방 채팅: 같은 방에 있을 때만 말풍선, 5초 뒤 사라짐, 어디에도 저장 안 함. 신고하면 지금 화면에 남은 마지막 몇 줄만 같이 감 */
const PAID_GACHA=false;/* 건우 11/16: 현금 뽑기는 지금 단계에선 뺌. true 로 바꾸면 다시 보임 */
const ECO={outing:3,outMax:10,seoriRate:.5,harvest:10,pet:2,petMax:10,seori:5,daily:20,streakStep:10,streakMax:60,gachaCoin:50,gachaWon:1000,gacha10Won:9000,dup:20,pityRare:10,pityLegend:30};
const won=n=>n.toLocaleString('ko-KR')+'원';
const dkey=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
function eco(){ST.coin=ST.coin==null?120:ST.coin;ST.inv=ST.inv||{};ST.cases=ST.cases||['sunset'];ST.pity=ST.pity||{n:0,rare:0};ST.petc=ST.petc||{};return ST}
function addCoin(n,why){eco();ST.coin+=n;save();if(why)toast(why+' +'+n+' 코인');const c=$('#coinpill b');if(c){c.textContent=ST.coin;c.parentNode.classList.remove('bump');void c.parentNode.offsetWidth;c.parentNode.classList.add('bump')}}
function daily(){eco();const k=dkey();if(ST.daily===k)return;const y=new Date(Date.now()-864e5),yk=y.getFullYear()+'-'+(y.getMonth()+1)+'-'+y.getDate();
 ST.streak=ST.daily===yk?(ST.streak||1)+1:1;ST.daily=k;const n=Math.min(ECO.daily+ECO.streakStep*(ST.streak-1),ECO.daily+ECO.streakMax);
 setTimeout(()=>addCoin(n,'출석 '+ST.streak+'일째'),1500)}
function coinPill(){eco();const p=el('button','pill coin',null,()=>shopSheet('set'));p.id='coinpill';p.appendChild(el('i','cdot'));p.appendChild(el('b',null,String(ST.coin)));return p}

/* ---- 방 테마 추가: 테마 세트 3개(정가) + 코인 테마 2개 ---- */
Object.assign(THM,{
 black:{n:'블랙톤',kind:'set',fab:'#2f2d2b',
  wall:{n:'블랙톤',c:'#3a3a3e',rx:4,ry:1,draw:(x,w,h)=>{x.fillStyle='#38383c';x.fillRect(0,0,w,h);x.fillStyle='#424247';for(let i=0;i<4;i++)x.fillRect(i*64+30,0,3,h)}},
  floor:{n:'블랙 타일',c:'#2d2d30',p:'check',c2:'#3a3a3e'},
  art:(x,w,h)=>{x.fillStyle='#1f1e1c';x.fillRect(0,0,w,h);x.strokeStyle='#f4f1ea';x.lineWidth=3;x.beginPath();x.arc(w/2,h*.45,30,0,7);x.stroke();x.fillStyle='#f4f1ea';x.font='800 12px sans-serif';x.textAlign='center';x.fillText('BLACK',w/2,h*.85)}},
 plant:{n:'플랜테리어',kind:'set',fab:'#7d9a6a',plants:[['F','pottedPlant',2.6,-2.6],['F','plantSmall1',-2.65,-.4],['F','plantSmall3',2.65,2.65]],
  wall:{n:'플랜테리어',c:'#eef0e3',rx:3,ry:1.6,draw:(x,w,h)=>{x.fillStyle='#eef0e3';x.fillRect(0,0,w,h);x.fillStyle='#b9cba4';[[.25,.3,.6],[.75,.75,-.5]].forEach(q=>{x.save();x.translate(q[0]*w,q[1]*h);x.rotate(q[2]);x.beginPath();x.ellipse(0,0,34,16,0,0,7);x.fill();x.strokeStyle='#eef0e3';x.lineWidth=3;x.beginPath();x.moveTo(-30,0);x.lineTo(30,0);x.stroke();x.restore()})}},
  floor:{n:'밝은 오크',c:'#ead8b8',p:'plank',c2:'#dcc59c'},
  art:(x,w,h)=>{x.fillStyle='#f4f2e6';x.fillRect(0,0,w,h);x.fillStyle='#6f9a5e';x.beginPath();x.ellipse(w/2,h*.45,40,52,0,0,7);x.fill();x.strokeStyle='#f4f2e6';x.lineWidth=4;for(let i=-2;i<=2;i++){x.beginPath();x.moveTo(w/2,h*.45);x.lineTo(w/2+i*18,h*.45-40);x.stroke()}x.fillStyle='#c79a6b';x.fillRect(w*.38,h*.78,w*.24,h*.14)}},
 cosmic:{n:'코스믹',kind:'set',fab:'#b79ad6',
  wall:{n:'코스믹',c:'#262b55',rx:1,ry:1,draw:(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#1c2147');g.addColorStop(1,'#3b3f7c');x.fillStyle=g;x.fillRect(0,0,w,h);
   let s=7;const r=()=>{s=(s*9301+49297)%233280;return s/233280};x.fillStyle='#fff';for(let i=0;i<70;i++){x.globalAlpha=.4+r()*.6;x.fillRect(r()*w,r()*h*.85,1.6,1.6)}x.globalAlpha=1;x.fillStyle='#e8c65a';x.beginPath();x.arc(w*.8,h*.25,12,0,7);x.fill()}},
  floor:{n:'밤하늘 카펫',c:'#2b3060',rx:3,ry:3,draw:(x,w,h)=>{x.fillStyle='#2b3060';x.fillRect(0,0,w,h);x.fillStyle='rgba(255,255,255,.55)';[[40,50],[160,30],[100,140],[210,190],[30,210]].forEach(p=>x.fillRect(p[0],p[1],3,3))}},
  art:(x,w,h)=>{x.fillStyle='#1c2147';x.fillRect(0,0,w,h);x.fillStyle='#d98f6c';x.beginPath();x.arc(w/2,h*.48,26,0,7);x.fill();x.strokeStyle='#e8c65a';x.lineWidth=3;x.beginPath();x.ellipse(w/2,h*.48,44,10,-.3,0,7);x.stroke();x.fillStyle='#fff';[[20,20],[100,30],[30,130],[110,140]].forEach(p=>x.fillRect(p[0],p[1],2,2))}},
 pastel:{n:'파스텔 체크',kind:'coin',price:120,fab:'#e6b8b0',wall:{n:'파스텔 체크',c:'#f6eef2',p:'check',c2:'#efe0e8',rx:5,ry:3},floor:{n:'민트 타일',c:'#e3f1ec',p:'check',c2:'#cfe6de'},
  art:(x,w,h)=>{x.fillStyle='#f6eef2';x.fillRect(0,0,w,h);x.fillStyle='#e6b8b0';x.beginPath();x.arc(w*.4,h*.45,24,0,7);x.fill();x.fillStyle='#a7c4a0';x.beginPath();x.arc(w*.62,h*.55,20,0,7);x.fill()}},
 cabin:{n:'우드 캐빈',kind:'coin',price:150,fab:'#9b6b46',wall:{n:'우드 캐빈',c:'#c99a6c',p:'plank',c2:'#b88a5e',rx:1,ry:3},floor:{n:'짙은 원목',c:'#7d6250',p:'plank',c2:'#6a5242'},
  art:(x,w,h)=>{x.fillStyle='#e9dcc4';x.fillRect(0,0,w,h);x.fillStyle='#5d7659';x.beginPath();x.moveTo(w/2,h*.2);x.lineTo(w*.2,h*.75);x.lineTo(w*.8,h*.75);x.fill();x.fillStyle='#7a5a40';x.fillRect(w*.46,h*.75,w*.08,h*.1)}}});
['black','plant','cosmic','pastel','cabin'].forEach(k=>{THK.push(k);THM[k].fi=FAB.length;FAB.push(THM[k].fab)});
THM.sunset.kind=THM.doodle.kind=THM.door.kind='case';
/* ---- 파는 케이스 6종 = 방 테마 6개 (12/22). 순서를 바꾸면 저장된 방의 색과 포스터가 어긋나므로 뒤에만 덧붙인다 ---- */
Object.assign(THM,(function(){
 const rnd=s=>()=>{s=(s*9301+49297)%233280;return s/233280};
 const cherry=(x,cx,cy,s,leaf)=>{x.save();x.translate(cx,cy);x.scale(s,s);x.lineCap='round';x.strokeStyle='#2c5236';x.lineWidth=4;
  x.beginPath();x.moveTo(-20,14);x.quadraticCurveTo(-10,-18,14,-40);x.stroke();x.beginPath();x.moveTo(22,20);x.quadraticCurveTo(22,-10,14,-40);x.stroke();
  if(leaf!==false){x.fillStyle='#2f7040';x.beginPath();x.moveTo(14,-40);x.quadraticCurveTo(46,-44,52,-8);x.quadraticCurveTo(20,-10,14,-40);x.fill()}
  [[-20,28,18],[22,34,17]].forEach(c=>{x.fillStyle='#8f1620';x.beginPath();x.arc(c[0],c[1],c[2],0,7);x.fill();x.fillStyle='#b32430';x.beginPath();x.arc(c[0]-2,c[1]-2,c[2]*.78,0,7);x.fill();x.fillStyle='rgba(255,255,255,.35)';x.beginPath();x.ellipse(c[0]-7,c[1]-7,4,6,.6,0,7);x.fill()});x.restore()};
 const star=(x,cx,cy,r)=>{x.beginPath();for(let i=0;i<=5;i++){const a=-PI/2+i*PI*4/5,px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()};
 const ghost=(x,cx,cy,s)=>{x.beginPath();x.moveTo(cx-10*s,cy+14*s);x.lineTo(cx-10*s,cy-4*s);x.arc(cx,cy-4*s,10*s,PI,0);x.lineTo(cx+10*s,cy+14*s);x.lineTo(cx+5*s,cy+9*s);x.lineTo(cx,cy+14*s);x.lineTo(cx-5*s,cy+9*s);x.closePath();x.stroke();[-1,1].forEach(q=>{x.beginPath();x.arc(cx+q*4*s,cy-4*s,1.4*s,0,7);x.fill()})};
 const moon=(x,cx,cy,r)=>{x.beginPath();x.arc(cx,cy,r,.7,5.2);x.quadraticCurveTo(cx-r*.3,cy+r*.1,cx+Math.cos(.7)*r,cy+Math.sin(.7)*r);x.stroke()};
 const cup=(x,cx,cy,s)=>{x.beginPath();x.moveTo(cx-10*s,cy-5*s);x.lineTo(cx-8*s,cy+8*s);x.lineTo(cx+8*s,cy+8*s);x.lineTo(cx+10*s,cy-5*s);x.closePath();x.stroke();x.beginPath();x.arc(cx+12*s,cy+1*s,4*s,-1.3,1.5);x.stroke();[-4,3].forEach(q=>{x.beginPath();x.moveTo(cx+q*s,cy-9*s);x.quadraticCurveTo(cx+(q+4)*s,cy-13*s,cx+q*s,cy-18*s);x.stroke()})};
 const waves=(x,w,h,n,seed)=>{const r=rnd(seed),C=['#a9b6e2','#f1e7d3','#c3cbea','#fbf5e8','#94a4d8','#e8ddc8','#b7c1e8'];x.fillStyle='#c6cdea';x.fillRect(0,0,w,h);
  for(let i=0;i<n;i++){const y=h*(i+.2)/n,k=1+(i%2),ph=r()*6.28,am=h*(.018+r()*.03),th=h/n*(.7+r()*.8);x.fillStyle=C[(i+((r()*3)|0))%C.length];x.beginPath();x.moveTo(0,h);for(let q=0;q<=32;q++){const px=q/32*w;x.lineTo(px,y+Math.sin(px/w*6.2832*k+ph)*am)}for(let q=32;q>=0;q--){const px=q/32*w;x.lineTo(px,y+th+Math.sin(px/w*6.2832*k+ph+.35)*am)}x.closePath();x.fill();
   x.strokeStyle='rgba(255,255,255,.6)';x.lineWidth=Math.max(1,h/150);x.beginPath();for(let q=0;q<=32;q++){const px=q/32*w,py=y+Math.sin(px/w*6.2832*k+ph)*am;q?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();
   x.strokeStyle='rgba(90,105,160,.2)';x.beginPath();for(let q=0;q<=32;q++){const px=q/32*w,py=y+th*.45+Math.sin(px/w*6.2832*k+ph+.2)*am;q?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}};
 const pearl=(x,cx,cy,r)=>{x.fillStyle='rgba(120,70,75,.18)';x.beginPath();x.ellipse(cx+r*.25,cy+r*.45,r,r*.8,0,0,7);x.fill();const g=x.createRadialGradient(cx-r*.35,cy-r*.4,r*.1,cx,cy,r);g.addColorStop(0,'#ffffff');g.addColorStop(.45,'#f8ece8');g.addColorStop(1,'#d3b0ae');x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,7);x.fill()};
 const satin=(x,w,h)=>{const g=x.createLinearGradient(0,0,w,0);[[0,'#e6bfbf'],[.12,'#f4dad8'],[.27,'#dcaeb0'],[.42,'#f1d3d1'],[.55,'#e2b8b9'],[.7,'#f6dfdc'],[.86,'#dbadaf'],[1,'#e6bfbf']].forEach(s=>g.addColorStop(s[0],s[1]));x.fillStyle=g;x.fillRect(0,0,w,h)};
 const pawCat=(x,cx,cy,s)=>{x.fillStyle='#d9884a';x.beginPath();x.arc(cx,cy,20*s,0,7);x.fill();[-1,1].forEach(q=>{x.beginPath();x.moveTo(cx+q*19*s,cy-6*s);x.lineTo(cx+q*17*s,cy-27*s);x.lineTo(cx+q*4*s,cy-18*s);x.fill()});x.fillStyle='#fbeedd';x.beginPath();x.ellipse(cx,cy+8*s,10*s,7*s,0,0,7);x.fill();x.strokeStyle='#b8662e';x.lineWidth=2.6*s;x.lineCap='round';[-6,0,6].forEach(q=>{x.beginPath();x.moveTo(cx+q*s,cy-18*s);x.lineTo(cx+q*.8*s,cy-11*s);x.stroke()});x.fillStyle='#3a2a20';[-1,1].forEach(q=>{x.beginPath();x.arc(cx+q*8*s,cy-1*s,2.3*s,0,7);x.fill()});x.beginPath();x.arc(cx,cy+5*s,1.8*s,0,7);x.fill()};
 return {
 todo:{n:'할 일 없음',kind:'case',fab:'#5f77c2',
  wall:{n:'줄노트',c:'#f8f5ea',rx:1,ry:1,draw:(x,w,h)=>{x.fillStyle='#f8f5ea';x.fillRect(0,0,w,h);x.fillStyle='#a9bbdd';for(let i=1;i<13;i++)x.fillRect(0,i*h/13,w,2);x.fillStyle='#e59a94';x.fillRect(w*.09,0,2,h);
   x.strokeStyle='rgba(166,124,82,.4)';x.lineWidth=3;x.beginPath();x.ellipse(w*.62,h*.3,11,18,0,0,7);x.stroke();x.lineWidth=1.2;x.beginPath();x.ellipse(w*.625,h*.302,13,21,0,.4,4.4);x.stroke()}},
  floor:{n:'연한 원목',c:'#ecdfc7',p:'plank',c2:'#dccbad'},
  art:(x,w,h)=>{x.fillStyle='#fbf8ee';x.fillRect(0,0,w,h);x.fillStyle='#ccd6e8';for(let i=1;i<13;i++)x.fillRect(0,i*h/13,w,1);x.fillStyle='#e6a9a4';x.fillRect(12,0,1.4,h);x.fillStyle='#2f4596';x.font='600 17px "Comic Sans MS","Nanum Pen Script",cursive';x.textAlign='left';x.fillText('to do:',22,34);x.strokeStyle='#2f4596';x.lineWidth=2;x.font='600 14px "Comic Sans MS","Nanum Pen Script",cursive';['nothing','nap','stay in'].forEach((t,i)=>{const y=58+i*25;x.strokeRect(22,y-10,11,11);x.fillText(t,41,y);if(i===2){x.beginPath();x.moveTo(21,y-11);x.lineTo(35,y+2);x.moveTo(35,y-11);x.lineTo(21,y+2);x.stroke()}});x.strokeStyle='rgba(166,124,82,.45)';x.lineWidth=3;x.beginPath();x.arc(94,134,15,0,7);x.stroke()}},
 wave:{n:'물감 파도',kind:'case',fab:'#8c9cd2',
  wall:{n:'물감 파도',c:'#bac4e6',rx:1,ry:1,draw:(x,w,h)=>waves(x,w,h,13,11)},
  floor:{n:'모래색 원목',c:'#efe3cd',p:'plank',c2:'#dfcfb3'},
  art:(x,w,h)=>{waves(x,w,h,11,5);x.fillStyle='#fffdf6';x.beginPath();x.moveTo(44,44);x.lineTo(84,44);x.lineTo(74,56);x.lineTo(54,56);x.fill();x.fillStyle='#e6e2da';x.beginPath();x.moveTo(64,24);x.lineTo(78,44);x.lineTo(52,44);x.fill()}},
 chalk:{n:'혼잣말 칠판',kind:'case',fab:'#e4e0d4',
  wall:{n:'칠판',c:'#26282a',rx:1.5,ry:1,draw:(x,w,h)=>{x.fillStyle='#26282a';x.fillRect(0,0,w,h);const r=rnd(3);x.fillStyle='rgba(255,255,255,.035)';for(let i=0;i<26;i++){x.beginPath();x.ellipse(r()*w,r()*h,20+r()*40,3+r()*7,-.3,0,7);x.fill()}
   x.strokeStyle='rgba(248,246,240,.82)';x.fillStyle='rgba(248,246,240,.82)';x.lineWidth=2;x.lineCap='round';x.lineJoin='round';star(x,w*.16,h*.2,11);star(x,w*.9,h*.36,8);star(x,w*.62,h*.12,7);moon(x,w*.4,h*.2,13);ghost(x,w*.76,h*.24,1);cup(x,w*.22,h*.46,1);ghost(x,w*.5,h*.44,.75);star(x,w*.7,h*.52,6);
   x.font='600 15px "Comic Sans MS","Nanum Pen Script",cursive';x.textAlign='left';x.save();x.translate(w*.34,h*.66);x.rotate(-.05);x.fillText("it's fine",0,0);x.beginPath();x.moveTo(0,6);x.lineTo(56,5);x.stroke();x.restore()}},
  floor:{n:'교실 마루',c:'#b98f63',p:'plank',c2:'#a27a51'},
  art:(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.strokeStyle=x.fillStyle='#f5f3ec';x.lineWidth=2.4;x.lineCap='round';x.font='600 17px "Comic Sans MS","Nanum Pen Script",cursive';x.textAlign='left';x.fillText('nobody',18,72);x.fillText('texted',18,94);x.fillText("it's fine",18,120);x.beginPath();x.moveTo(18,127);x.lineTo(80,125);x.stroke();moon(x,48,30,12);star(x,90,28,10);ghost(x,98,84,1.1);star(x,102,136,7)}},
 cherry:{n:'큰 체리',kind:'case',fab:'#a92632',
  wall:{n:'체리',c:'#fbf3dc',rx:2,ry:1.2,draw:(x,w,h)=>{x.fillStyle='#fbf3dc';x.fillRect(0,0,w,h);cherry(x,w*.27,h*.3,1);cherry(x,w*.74,h*.78,1);x.fillStyle='#d8402f';[[.7,.16],[.9,.42],[.5,.52],[.12,.7],[.36,.9],[.06,.1]].forEach(p=>{x.beginPath();x.arc(p[0]*w,p[1]*h,6,0,7);x.fill()})}},
  floor:{n:'크림 원목',c:'#e7cfa6',p:'plank',c2:'#d6ba8c'},
  art:(x,w,h)=>{x.fillStyle='#fbf3dc';x.fillRect(0,0,w,h);cherry(x,w*.46,h*.52,1.55);x.fillStyle='#d8402f';[[.14,.12],[.86,.9],[.16,.9],[.9,.12]].forEach(p=>{x.beginPath();x.arc(p[0]*w,p[1]*h,5,0,7);x.fill()})}},
 news:{n:'신문냥',kind:'case',fab:'#cf8546',
  wall:{n:'신문지',c:'#ebe5d6',rx:1.5,ry:1,draw:(x,w,h)=>{x.fillStyle='#ebe5d6';x.fillRect(0,0,w,h);const r=rnd(17);x.fillStyle='#4a463f';x.textAlign='center';x.font='900 21px Georgia,"Times New Roman",serif';x.fillText('THE PEAPOD TIMES',w/2,27,w-20);x.fillRect(10,36,w-20,1.6);x.fillRect(10,40,w-20,.8);
   for(let c=0;c<4;c++){const x0=12+c*59;let y=52;while(y<h-6){if(c===1&&y>84&&y<144){x.fillStyle='#cbc3b2';x.fillRect(x0,84,112,62);pawCat(x,x0+56,120,.95);y=154;continue}if(c===2&&y>84&&y<152){y=154;continue}x.fillStyle=(r()<.07)?'rgba(74,70,63,.75)':'rgba(74,70,63,.3)';x.fillRect(x0,y,r()<.15?28+r()*18:52,2);y+=6}}}},
  floor:{n:'골목 돌바닥',c:'#c2b59f',p:'check',c2:'#b5a78f',rx:4,ry:4},
  art:(x,w,h)=>{x.fillStyle='#d9cbb0';x.fillRect(0,0,w,h);pawCat(x,w/2,52,1.35);x.fillStyle='#f0ebdd';x.save();x.translate(w/2,112);x.beginPath();x.moveTo(-52,-30);x.lineTo(0,-24);x.lineTo(52,-30);x.lineTo(50,36);x.lineTo(0,42);x.lineTo(-50,36);x.fill();x.strokeStyle='#b9b09b';x.lineWidth=1.4;x.beginPath();x.moveTo(0,-24);x.lineTo(0,42);x.stroke();x.fillStyle='#4a463f';x.textAlign='center';x.font='900 9px Georgia,serif';x.fillText('PEAPOD',-26,-14);x.fillText('TIMES',26,-14);x.fillStyle='rgba(74,70,63,.4)';for(let i=0;i<7;i++){x.fillRect(-46,-6+i*6,40,2);x.fillRect(6,-6+i*6,40,2)}x.restore();x.fillStyle='#d9884a';[-1,1].forEach(q=>{x.beginPath();x.ellipse(w/2+q*52,104,8,10,0,0,7);x.fill()})}},
 satin:{n:'진주 새틴',kind:'case',fab:'#d3a0a3',
  wall:{n:'새틴',c:'#e8c4c3',rx:1.6,ry:1,draw:(x,w,h)=>{satin(x,w,h);[[.14,.2,13],[.23,.27,8],[.5,.13,10],[.6,.2,16],[.7,.29,8],[.88,.2,11],[.36,.42,9],[.82,.46,8]].forEach(p=>pearl(x,p[0]*w,p[1]*h,p[2]))}},
  floor:{n:'분홍 대리석',c:'#f3e5e1',rx:2,ry:2,draw:(x,w,h)=>{x.fillStyle='#f3e5e1';x.fillRect(0,0,w,h);x.strokeStyle='rgba(203,160,160,.45)';x.lineWidth=2;[[0,60,90,20,160,90,256,60],[0,190,70,230,170,160,256,190]].forEach(p=>{x.beginPath();x.moveTo(p[0],p[1]);x.bezierCurveTo(p[2],p[3],p[4],p[5],p[6],p[7]);x.stroke()});x.strokeStyle='rgba(160,120,120,.25)';x.lineWidth=1.5;x.strokeRect(0,0,w,h)}},
  art:(x,w,h)=>{satin(x,w,h);[[38,46,15],[64,64,20],[92,48,11],[50,88,9],[90,88,14],[74,112,8]].forEach(p=>pearl(x,p[0],p[1],p[2]))}}};
})());
// 테마 세트 = 방 + 옷 (가격은 정가)
const SETS={black:{price:4900,look:{top:'knit',bot:'slacks',shoe:'longboot'}},
 plant:{price:4900,look:{top:'mtm',bot:'jeans',shoe:'sneaker',acc:'sprout'}},
 cosmic:{price:5900,look:{top:'hood',bot:'shorts',shoe:'sneaker',acc:'headphone',accC:8}}};
// 코인 코디 (옷만)
const OUTFITS={street:{n:'스트릿 코디',price:100,look:{top:'hood',bot:'jeans',acc:'cap',accC:1,shoe:'sneaker'}},
 preppy:{n:'프레피 코디',price:100,look:{top:'shirt',bot:'mini',acc:'none',shoe:'loafer'}}};
const TEST_OPEN=true;/* 12/4~ 테스트 기간: 테마 전부 열기 (정식 출시 전 false) */
function themeOwned(k){if(!k)return true;const T=THM[k];eco();if(TEST_OPEN||ST.admin!==false)return true;return T.kind==='case'?ST.cases.indexOf(k)>=0:!!ST.inv['th_'+k]}

/* ---- 뽑기 ---- */
const GI=[{id:'bunny',t:'acc',n:'토끼 귀 머리띠',r:'일반',p:15},{id:'cherry',t:'fab',n:'체리 레드 패브릭',hex:'#b9353f',r:'일반',p:15},{id:'pearl',t:'fab',n:'라벤더 펄 패브릭',hex:'#cbbde6',r:'일반',p:15},
 {id:'neon',t:'deco',n:'PeaPod 네온사인',r:'레어',p:15},{id:'star',t:'acc',n:'별 머리핀',r:'레어',p:15},{id:'crown',t:'acc',n:'왕관',r:'전설',p:10}];
const GIM={};GI.forEach(g=>{GIM[g.id]=g;if(g.t==='fab'){g.fi=FAB.length;FAB.push(g.hex)}if(g.t==='cloth'){g.ci=CLOTH.length;CLOTH.push(g.hex)}});
// 뽑기 패브릭 색 번호가 밀리지 않게, 새 케이스 테마 색은 그 뒤에 붙인다
['todo','wave','chalk','cherry','news','satin'].forEach(k=>{THK.push(k);THM[k].fi=FAB.length;FAB.push(THM[k].fab)});
const has=id=>{eco();return ST.admin!==false||!GIM[id]||!!ST.inv[id]};
const lockedFab=i=>GI.some(g=>g.fi===i&&!has(g.id)),lockedCloth=i=>GI.some(g=>g.ci===i&&!has(g.id)),lockedAcc=a=>!!GIM[a]&&!has(a);
function nextFab(i){for(let n=1;n<=FAB.length;n++){const j=(i+n)%FAB.length;if(!lockedFab(j))return j}return i}
function roll(paid){eco();let pool=GI;if(paid){ST.pity.n++;ST.pity.rare++;if(ST.pity.n>=ECO.pityLegend)pool=GI.filter(g=>g.r==='전설');else if(ST.pity.rare>=ECO.pityRare)pool=GI.filter(g=>g.r!=='일반')}
 const tot=pool.reduce((a,g)=>a+g.p,0);let r=Math.random()*tot,g=pool[0];for(const x of pool){r-=x.p;if(r<=0){g=x;break}}
 if(paid){if(g.r!=='일반')ST.pity.rare=0;if(g.r==='전설')ST.pity.n=0}
 const dup=!!ST.inv[g.id];if(dup)ST.coin+=ECO.dup;else ST.inv[g.id]=1;save();return {g,dup}}
function gachaRun(paid,times,tix){eco();if(tix){luckOf();if(!ST.tix){toast('뽑기권이 없어 · 룰렛이나 나들이 보물에서 나와');return}ST.tix--}else if(!paid){if(ST.coin<ECO.gachaCoin){toast('코인이 '+(ECO.gachaCoin-ST.coin)+' 모자라 · 수확·출석·놀이터에서 모여');try{const c0=$('#coinpill b');if(c0)c0.textContent=ST.coin}catch(e){}return}ST.coin-=ECO.gachaCoin}
 const res=[];for(let i=0;i<(times||1);i++)res.push(roll(paid));save();closeSheet();if(SQX)SQX.spin=1.6;gachaShow(res[0],()=>{chrome()})}
/* 뽑기 연출 (건우 11/16): 손잡이 돌아감 → 캡슐 떨어져 통통 → 흔들흔들 → 반으로 열리며 반짝 → 뽑은 아이템 크게 */
function gItemImg(g){try{if(g.t==='pet')return petItemImg(g.id);if(g.t==='acc')return avThumb(Object.assign({},ST.look,{acc:g.id,accC:ST.look.accC||1}),'acc');if(g.t==='cloth')return avThumb(Object.assign({},ST.look,{topC:g.ci,top:'tee',out:'none'}),'top');if(g.t==='fab')return thumb(inst('loungeSofa',g.fi));if(g.t==='deco')return thumb(mkDeco(g.id,0),'front')}catch(e){}return ''}
function gachaShow(o,done){const g=o.g,rc={일반:'#8fa98a',레어:'#7aa7c7',전설:'#e8c65a'}[g.r],img=gItemImg(g);let ov=$('#gacha');if(ov)ov.remove();ov=el('div','gov');ov.id='gacha';
 ov.innerHTML='<div class="gm"><div class="gdome"><i style="background:#e6b8b0"></i><i style="background:#7aa7c7"></i><i style="background:#e8c65a"></i><i style="background:#8fa98a"></i><i style="background:#b79ad6"></i></div><div class="gbody"><b class="gknob"></b><span class="gslot"></span></div></div>'+
  '<div class="grays"></div><div class="gcap"><div class="gtop" style="background:'+rc+'"></div><div class="gbot"></div></div><div class="gflash"></div><div class="gfx"></div>'+
  '<div class="greveal"><small style="background:'+rc+'">'+(g.r==='전설'?'전설!':g.r)+'</small>'+(img?'<img src="'+img+'">':'')+'<b>'+g.n+'</b><span>'+(o.dup?(o.dupTxt||'이미 있어 · +'+ECO.dup+' 코인'):'새로 얻었어!')+'</span><div class="gbtns"><button class="btn" data-a="again">한 번 더 · '+(o.cost||ECO.gachaCoin)+' 코인</button><button class="btn k" data-a="ok">확인</button></div></div>';
 $('#app').appendChild(ov);const lv=({일반:1,레어:2,전설:3}[g.r]);ov.classList.add('g'+lv);
 // 등급별 효과 (재승 11/16): 일반 = 조용히 / 레어 = 파란 반짝이 / 전설 = 금빛 빛줄기 + 색종이 + 화면 흔들림
 const fx=ov.querySelector('.gfx'),N=lv===3?42:lv===2?14:0,cols=lv===3?['#e8c65a','#f3e39b','#c9463d','#7aa7c7','#8fa98a','#e6b8b0','#fff']:['#cfe2f8','#7aa7c7','#fff'];
 for(let i=0;i<N;i++){const s=document.createElement('i'),a=Math.random()*Math.PI*2,d=(lv===3?140:90)+Math.random()*(lv===3?160:70);s.style.setProperty('--x',(Math.cos(a)*d).toFixed(0)+'px');s.style.setProperty('--y',(Math.sin(a)*d-(lv===3?40:10)).toFixed(0)+'px');s.style.setProperty('--r',((Math.random()*720)|0)+'deg');s.style.background=cols[i%cols.length];s.style.setProperty('--d',(Math.random()*.2).toFixed(2)+'s');if(lv===3&&i%3===0)s.className='sq';fx.appendChild(s)}
 requestAnimationFrame(()=>ov.classList.add('go'));
 {const rv=ov.querySelector('.greveal');rv.style.pointerEvents='none';setTimeout(()=>{rv.style.pointerEvents=''},lv===3?3400:lv===2?2800:2500)}
 ov.querySelector('[data-a=ok]').onclick=()=>{ov.remove();done&&done()};ov.querySelector('[data-a=again]').onclick=()=>{ov.remove();(o.again||(()=>gachaRun(false,1)))()}}
function gachaResult(res,paid){const s=sheet();head(s,'뽑기 결과',paid?'데모라 실제 결제는 안 돼':'코인 '+ECO.gachaCoin+' 썼어');
 const g=el('div','gres');res.forEach(o=>{const c=el('div','gcard r'+({일반:1,레어:2,전설:3}[o.g.r]));c.appendChild(el('small',null,o.g.r));c.appendChild(el('b',null,o.g.n));c.appendChild(el('span',null,o.dup?'이미 있어 · +'+ECO.dup+' 코인':'새로 얻었어'));g.appendChild(c)});s.appendChild(g);
 const r=el('div','row');r.appendChild(el('button','btn','더 뽑기',()=>shopSheet('gacha')));r.appendChild(el('button','btn k','확인',()=>{closeSheet();chrome()}));s.appendChild(r)}

/* ---- 상점 ---- */
/* ---- 옷·헤어 잠금 (재승 11/15): 운영진(재승·건우)은 전부 열림, 일반 사용자는 몇 개 잠금 ----
   조건: s = 며칠 연속 출석, f = 친구 몇 명, c = 코인으로 열기. 테마 세트·코디를 사면 거기 든 옷은 열림.
   운영진/사용자 보기 전환은 아바타 꾸미기 위쪽 줄 (ST.admin). */
const LOCKS={'hair:wave':['s',3],'top:knit':['s',3],'hair:hime':['s',7],'out:tweed':['s',7],'bot:leopard':['s',7],
 'top:bearmtm':['f',3],'out:varsity':['f',3],'hair:wolf':['f',5],'out:mustang':['f',5],'bot:pleats':['f',5],
 'top:tiedye':['c',100],'top:jersey':['c',100],'shoe:longboot':['c',100],'acc:beanie':['c',100],'bot:camo':['c',120],'hair:mullet':['c',120],'out:boa':['c',150],'out:longpad':['c',200]};
const userView=()=>eco().admin===false;
function lockOf(tab,id){const L=LOCKS[tab+':'+id];if(!L)return null;eco();const t=L[0],n=L[1],label=t==='s'?n+'일 출석':t==='f'?'친구 '+n+'명':n+' 코인';
 if(ST.inv['it_'+tab+':'+id])return null;if(t==='s'&&(ST.streak||1)>=n)return null;if(t==='f'&&(FRIENDS.me||[]).length>=n)return null;return {t,n,label}}
function lockMsg(L){return L.t==='s'?L.n+'일 연속 출석하면 열려 (지금 '+(ST.streak||1)+'일째)':L.t==='f'?'친구 '+L.n+'명 되면 열려 (지금 '+(FRIENDS.me||[]).length+'명)':L.n+' 코인으로 열 수 있어'}
function coinUnlock(tab,id,name,n,after){const s=sheet();head(s,name+' 열기',n+' 코인 · 지금 '+ST.coin+' 코인');const r=el('div','row');r.appendChild(el('button','btn','취소',after));
 r.appendChild(el('button','btn k',n+' 코인으로 열기',()=>{if(ST.coin<n){toast('코인이 모자라 · 수확하고 펫이랑 놀면 모여');return}ST.coin-=n;ST.inv['it_'+tab+':'+id]=1;save();toast(name+' 열었어');after()}));s.appendChild(r)}
function grantLook(lk){['top','bot','out','shoe','acc','hair'].forEach(c=>{if(lk[c])ST.inv['it_'+c+':'+lk[c]]=1})}
function gachaSheet(){if(SQX)SQX.spin=1.2;shopSheet('gacha')}
function shopSheet(tab){eco();tab=tab||'set';const s=sheet();head(s,'상점','코인 '+ST.coin);
 tabsRow(s,[['set','테마 세트'],['coin','코인 상점'],['gacha','방 뽑기'],['pet','펫 캡슐'],['dex','도감'],['roulette','룰렛']],tab,shopSheet);const box=el('div','shop');
 if(tab==='pet'){petCapsuleSheet(s,box);s.appendChild(box);return}if(tab==='dex'){dexSheet(s,box);s.appendChild(box);return}if(tab==='roulette'){rouletteSheet(s,box);s.appendChild(box);return}
 const row=(art,title,sub,btn,fn,dark)=>{const r=el('div','srow');const a=el('div','sart');if(art)a.style.background=art;r.appendChild(a);const t=el('div','stx');t.appendChild(el('b',null,title));t.appendChild(el('span',null,sub));r.appendChild(t);r.appendChild(el('button','sbtn'+(dark?' k':''),btn,fn));box.appendChild(r)};
 const sw=k=>{const c=document.createElement('canvas');c.width=c.height=72;const x=c.getContext('2d');const W=THM[k].wall;if(W.draw){x.scale(72/256,72/256);W.draw(x,256,256)}else{x.fillStyle=patCss(W).indexOf('gradient')>=0?W.c:W.c;x.fillRect(0,0,72,72);if(W.c2){x.fillStyle=W.c2;x.fillRect(0,0,36,36);x.fillRect(36,36,36,36)}}return 'url('+c.toDataURL()+') center/cover'};
 if(tab==='set'){box.appendChild(el('div','sub','옷 한 벌 + 벽지·바닥·패브릭 + 포스터를 한 번에. 정가로만 팔아'));
  Object.keys(SETS).forEach(k=>{const own=themeOwned(k),S=SETS[k];row(sw(k),THM[k].n+' 세트',own?'갖고 있어 · 누르면 방이랑 옷에 바로 입혀':won(S.price)+' · 옷 + 방',own?'입히기':won(S.price),()=>own?ppWearAsk(k):buySheet(k),!own)})}
 else if(tab==='coin'){box.appendChild(el('div','sub','코인 버는 법: 수확 = 작물 값(당근 8 · 토마토 10 · 딸기 12 · 옥수수 14 · 호박 20), 서리 = 그 절반 · 펫 쓰다듬기 +'+ECO.pet+' (하루 '+ECO.petMax+'번) · 출석 +'+ECO.daily+'부터'));
  ['pastel','cabin'].forEach(k=>{const own=themeOwned(k),T=THM[k];row(sw(k),T.n+' 방 테마',own?'갖고 있어':T.price+' 코인',own?'입히기':T.price+' 코인',()=>{if(!own&&ST.coin<T.price){toast('코인이 '+(T.price-ST.coin)+' 모자라 · 수확·출석·놀이터에서 모여');return}ppAsk(T.n+' 방 테마',own?'벽지·바닥·천 색이 이 테마로 바뀌어':T.price+' 코인으로 사서 바로 방에 입혀 (지금 '+ST.coin+' 코인)',own?'입히기':T.price+' 코인으로 사기',()=>{if(!own){if(ST.coin<T.price)return;ST.coin-=T.price;ST.inv['th_'+k]=1;save();toast(T.n+' 샀어')}applyTheme(ST.room,k);save();go('room');toast(T.n+' 방으로 바꿨어')},()=>shopSheet('coin'))},!own)});
  Object.keys(OUTFITS).forEach(k=>{const O=OUTFITS[k],own=!!ST.inv['of_'+k];let ofu='';try{ofu=TH['of_'+k]||(TH['of_'+k]=(()=>{const a=new Avatar(Object.assign({},ST.look,O.look));a.yawT=.25;a.snap();a.apply(0);const u=thumb(a.g,'front');a.dispose();return u})())}catch(e){}row(ofu?'#f3f0ea url('+ofu+') center/contain no-repeat':'#f3f0ea',O.n,own?'갖고 있어':O.price+' 코인 · 옷만',own?'입기':O.price+' 코인',()=>{if(!own&&ST.coin<O.price){toast('코인이 '+(O.price-ST.coin)+' 모자라 · 수확·출석·놀이터에서 모여');return}ppAsk(O.n,own?'지금 입은 옷이 이 코디로 바뀌어':O.price+' 코인으로 사서 바로 입어 (지금 '+ST.coin+' 코인)',own?'입기':O.price+' 코인으로 사기',()=>{if(!own){if(ST.coin<O.price)return;ST.coin-=O.price;ST.inv['of_'+k]=1}grantLook(O.look);Object.assign(ST.look,O.look);save();go('room');toast(O.n+' 입었어')},()=>shopSheet('coin'))},!own)})}
 else{const pr=el('div','gprob');pr.appendChild(el('div','sub','확률 (처음부터 공개)'));GI.forEach(g=>{const r=el('div','gp');r.appendChild(el('span','gr r'+({일반:1,레어:2,전설:3}[g.r]),g.r));r.appendChild(el('b',null,g.n+(ST.inv[g.id]?' · 있음':'')));r.appendChild(el('i',null,ppPct(GI,g)+'%'));pr.appendChild(r)});box.appendChild(pr);
  box.appendChild(el('div','sub','광장 뽑기 가게에서 열려 · 겹치면 +'+ECO.dup+' 코인'));if(PAID_GACHA)box.appendChild(el('div','sub','유료 뽑기 천장: '+ECO.pityRare+'회 안에 레어 이상, '+ECO.pityLegend+'회째 전설 확정 · 지금 '+ST.pity.n+'회째'));
  box.appendChild(probLink());const r1=el('div','row');r1.appendChild(el('button','btn'+(luckOf().tix?'':' dim'),'뽑기권 쓰기 · '+(luckOf().tix)+'장',()=>gachaRun(false,1,true)));r1.appendChild(el('button','btn k','뽑기 · '+ECO.gachaCoin+' 코인',()=>gachaRun(false,1)));box.appendChild(r1);
  if(PAID_GACHA){const r2=el('div','row');r2.style.paddingTop='0';r2.appendChild(el('button','btn','1회 · '+won(ECO.gachaWon),()=>gachaRun(true,1)));r2.appendChild(el('button','btn k','10회 · '+won(ECO.gacha10Won),()=>gachaRun(true,10)));box.appendChild(r2)}}
 s.appendChild(box)}
function buySheet(k){const S=SETS[k],s=sheet();head(s,THM[k].n+' 세트',won(S.price));s.appendChild(el('div','sub','데모라 실제로 돈은 안 나가. 진짜 서비스에선 여기서 결제'));
 const r=el('div','row');r.appendChild(el('button','btn','취소',()=>shopSheet('set')));r.appendChild(el('button','btn k',won(S.price)+' 결제 (데모)',()=>{eco();ST.inv['th_'+k]=1;save();wearSet(k)}));s.appendChild(r)}
function wearSet(k){applyTheme(ST.room,k);const T=THM[k];if(T.plants&&!ST.inv['pl_'+k]){ST.inv['pl_'+k]=1;T.plants.forEach(p=>{if(!ST.room.items.some(it=>it.k===p[1]&&Math.abs(it.x-(p[2]-RMD))<.3&&Math.abs(it.z-(p[3]-RMD))<.3)){const ni=lay([p])[0];ni.x-=RMD;ni.z-=RMD;ST.room.items.push(ni)}})}
 Object.assign(ST.look,{out:'none',acc:'none'},SETS[k].look);grantLook(SETS[k].look);save();closeSheet();go('room');toast(T.n+' 세트 입혔어 · 방이랑 옷 같이')}

/* ---- 방 채팅 (기록 안 남음) ---- */
let TALK=[];const REPLY=['ㅋㅋㅋ 맞아','오 진짜?','나도!','방 예쁘다','배고프다…','내일 뭐 해?','ㅇㅇ 좋아'];
function chatOK(){return view==='friend'||(view==='room'&&VISIT&&AVS.some(a=>a.fid===VISIT&&a.g.parent))}
function chatWith(){return view==='friend'?fid:VISIT}
function chatBar(){const b=el('div','chatbar');b.id='chatbar';const i=el('input');i.placeholder='말 걸기';i.maxLength=40;const go_=()=>{const t=i.value.trim();if(!t)return;i.value='';say(me,'나',t);
  const id=chatWith();setTimeout(()=>{const a=AVS.find(x=>x.fid===id);if(a&&id&&FRM[id]&&chatOK()&&String(id).indexOf('o_')!==0)say(a,FRM[id].name,REPLY[(Math.random()*REPLY.length)|0])},1300+Math.random()*900)};
 i.enterKeyHint='send';i.onkeydown=e=>{if(e.key!=='Enter'||e.isComposing||e.keyCode===229)return;e.preventDefault();go_()};b.appendChild(i);b.appendChild(el('button','cbtn','보내기',()=>{go_();i.focus()}));b.appendChild(el('button','crep','신고',reportSheet));if(view==='room'&&VISIT)b.appendChild(el('button','crep','내보내기',kickVisitor));
 /* 재승 11/22: 채팅창은 접어두고 '말 걸기'를 눌러야 열림 */const n=el('div','cnote');n.appendChild(el('span',null,'대화는 어디에도 저장 안 돼'));const w=el('div','chatwrap'+(window.__chatOpen?'':' mini'));w.id='chatwrap';
 n.appendChild(el('button','cfold','접기',()=>{window.__chatOpen=0;w.classList.add('mini');$('#app').classList.remove('chatting')}));
 w.appendChild(el('button','chatopen','말 걸기',()=>{window.__chatOpen=1;w.classList.remove('mini');$('#app').classList.add('chatting');i.focus()}));w.appendChild(n);w.appendChild(b);return w}
function say(av,who,t){if(!av)return;TALK.push({who,t,at:Date.now()});if(TALK.length>4)TALK.shift();const o=label('bub talk',t,()=>av.headPos(.36),-24);setTimeout(()=>{const k=LB.indexOf(o);if(k>=0)LB.splice(k,1);o.el.remove()},5000)}
function reportSheet(){const s=sheet(),id=chatWith(),nm=id&&FRM[id]?FRM[id].name:'친구';head(s,nm+' 신고하기','평소엔 아무것도 안 남아');
 const live=TALK.filter(x=>Date.now()-x.at<60000);s.appendChild(el('div','sub',live.length?'지금 화면에 남아 있던 마지막 '+live.length+'줄만 같이 보내져':'같이 보낼 대화가 없어 (이미 사라졌어)'));
 const l=el('div','tlines');live.forEach(x=>{const r=el('div','tline');r.appendChild(el('b',null,x.who));r.appendChild(el('span',null,x.t));l.appendChild(r)});s.appendChild(l);
 const r=el('div','row');r.appendChild(el('button','btn','취소',closeSheet));r.appendChild(el('button','btn k','신고 보내기 (데모)',()=>{TALK=[];closeSheet();toast('신고 접수했어 · 운영팀만 볼 수 있어')}));s.appendChild(r)}

/* ---- 후보 8번: 방 안에 내 실물 케이스 ---- */
function caseTex(k){return ctex(96,192,(x,w,h)=>{const T=THM[k]||THM.sunset;x.fillStyle='#fbfaf5';x.fillRect(0,0,w,h);x.save();x.beginPath();x.roundRect?x.roundRect(4,4,w-8,h-8,18):x.rect(4,4,w-8,h-8);x.clip();x.drawImage(themeArt(k).image,0,0,128,160,4,4,w-8,h-8);x.restore();
 x.fillStyle='rgba(31,30,28,.85)';x.beginPath();x.roundRect?x.roundRect(12,12,30,30,8):x.rect(12,12,30,30);x.fill();x.fillStyle='#555';x.beginPath();x.arc(27,27,8,0,7);x.fill();
 x.fillStyle='#fff';x.fillRect(w-34,h-34,24,24);x.fillStyle='#1f1e1c';[[0,0],[16,0],[0,16],[8,8],[16,16],[4,12],[12,4]].forEach(p=>x.fillRect(w-32+p[0],h-32+p[1],6,6))})}
function caseSheet(k){const T=THM[k]||THM.sunset,s=sheet(),d=today();head(s,'내 케이스',T.n+' 케이스');
 const nums=el('div','tnums');[[d.qr,'오늘 QR 찍힘'],[d.knock,'오늘 콩'],[ST.streak||1,'출석 연속']].forEach(q=>{const c=el('div','tnum');c.appendChild(el('b',null,String(q[0])));c.appendChild(el('span',null,q[1]));nums.appendChild(c)});s.appendChild(nums);
 s.appendChild(el('div','sub','이 케이스로 '+T.n+' 방 테마가 열려 있어'));const r=el('div','row');r.appendChild(el('button','btn','닫기',closeSheet));r.appendChild(el('button','btn k','케이스 테마로 꾸미기',()=>{closeSheet();editOn();catSheet('tm')}));s.appendChild(r)}

/* ----- 길찾기 (재승 11/15): 걸어갈 때 가구·텃밭을 돌아서 감 -----
   방 바닥을 0.25 칸 격자로 나눠 A*, 그 다음 직선으로 갈 수 있는 점은 건너뜀(줄 당기기). 러그·작은 소품은 밟고 지나감. */
const NAVS=.25,NAVN=Math.round((2*RMH-.5)/NAVS)+1,NAV0=-(RMH-.25);
function navBlocked(x,z){if(Math.abs(x)>RMH-.24||Math.abs(z)>RMH-.24)return true;if(cur.items.some(p=>{const c=CATM[p.userData.k];if(!c||c.tab==='r'||c.small)return false;const h=cur.half(p),it=p.userData.it;return Math.abs(x-it.x)<h[0]+.16&&Math.abs(z-it.z)<h[1]+.16}))return true;
 if(GARD&&view==='room'||GARD&&view==='friend'){const g=GARD.g.position,h=gHalf(GARD.g.rotation.y);if(Math.abs(x-g.x)<h[0]+.14&&Math.abs(z-g.z)<h[1]+.14)return true}return false}
function navLine(a,b){const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(d/.03);for(let i=1;i<n;i++){const t=i/n;if(navBlocked(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))return false}return true}
function navPath(a,b,dep){if(navLine(a,b))return [b];const ci=v=>Math.max(0,Math.min(NAVN-1,Math.round((v-NAV0)/NAVS))),cx=i=>NAV0+i*NAVS;
 const free=[];for(let i=0;i<NAVN;i++){free[i]=[];for(let j=0;j<NAVN;j++)free[i][j]=!navBlocked(cx(i),cx(j))}
 const si=ci(a[0]),sj=ci(a[1]),ti=ci(b[0]),tj=ci(b[1]);free[si][sj]=true;free[ti][tj]=true;
 const key=(i,j)=>i*NAVN+j,g={},f={},from={},open=[key(si,sj)],closed={};g[open[0]]=0;
 const hh=(i,j)=>Math.hypot(i-ti,j-tj);f[open[0]]=hh(si,sj);let found=false,guard=0;
 while(open.length&&guard++<4000){let bi=0;for(let k=1;k<open.length;k++)if(f[open[k]]<f[open[bi]])bi=k;const c=open.splice(bi,1)[0];if(c===key(ti,tj)){found=true;break}closed[c]=1;
  const i=Math.floor(c/NAVN),j=c%NAVN;for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){if(!di&&!dj)continue;const ni=i+di,nj=j+dj;if(ni<0||nj<0||ni>=NAVN||nj>=NAVN||!free[ni][nj])continue;if(di&&dj&&(!free[i+di][j]||!free[i][j+dj]))continue;
   const nk=key(ni,nj);if(closed[nk])continue;const ng=g[c]+(di&&dj?1.414:1);if(g[nk]==null||ng<g[nk]){g[nk]=ng;f[nk]=ng+hh(ni,nj);from[nk]=c;if(open.indexOf(nk)<0)open.push(nk)}}}
 if(!found){const e=dep?null:navExit(b);if(e&&(e[0]!==b[0]||e[1]!==b[1])){const p2=navPath(a,e,1);if(p2.length&&!(p2.length===1&&!navLine(a,e)))return p2.concat([b])}return [b]}const pts=[];let c=key(ti,tj);while(c!==undefined&&c!==key(si,sj)){pts.unshift([cx(Math.floor(c/NAVN)),cx(c%NAVN)]);c=from[c]}pts[pts.length-1]=b;
 // 줄 당기기
 const out=[];let p0=a,k=0;while(k<pts.length){let far=k;for(let m=pts.length-1;m>k;m--)if(navLine(p0,pts[m])){far=m;break}out.push(pts[far]);p0=pts[far];k=far+1}return out}
function approachOf(it){const a=it.rotation.y,sz=it.userData.sz,c=[[0,1,sz.z/2+.38],[0,-1,sz.z/2+.38],[1,0,sz.x/2+.38],[-1,0,sz.x/2+.38]];
 for(const q of c){const dx=Math.sin(a)*q[1]+Math.cos(a)*q[0],dz=Math.cos(a)*q[1]-Math.sin(a)*q[0],p=[clamp(it.position.x+dx*q[2],-(RMH-.3),RMH-.3),clamp(it.position.z+dz*q[2],-(RMH-.3),RMH-.3)];if(!cur||!navBlocked(p[0],p[1]))return p}
 const a0=Math.sin(a),b0=Math.cos(a);return [clamp(it.position.x+a0*(sz.z/2+.38),-(RMH-.3),RMH-.3),clamp(it.position.z+b0*(sz.z/2+.38),-(RMH-.3),RMH-.3)]}
function navExit(s){let best=null,bd=9;for(let r=.25;r<=1.6&&!best;r+=.25)for(let k=0;k<16;k++){const a=k/16*PI*2,q=[s[0]+Math.cos(a)*r,s[1]+Math.sin(a)*r];if(!navBlocked(q[0],q[1])){const d=Math.hypot(q[0]-s[0],q[1]-s[1]);if(d<bd){bd=d;best=q}}}return best}
function walkPath(av,x,z,done){const s=[av.g.position.x,av.g.position.z],pre=[];
 // 소파·침대·의자에 앉아/누워 있다가 일어나면: 그 가구 앞으로 먼저 나온 다음 길찾기 (가구 뚫고 지나가던 것 수정, 재승 11/16)
 if(av._on&&!navBlocked(av._on[0],av._on[1]))pre.push(av._on);else if(navBlocked(s[0],s[1])){const e=navExit(s);if(e)pre.push(e)}av._on=null;
 const p=pre.concat(navPath(pre.length?pre[0]:s,[x,z]));let i=0;const step=()=>{if(i>=p.length){done&&done();return}const q=p[i++];av.walkTo(q[0],q[1],step)};step()}
/* ----- 자동 화질: 2초마다 fps 확인, 두 번 연속 42 아래면 한 단계 내림 (내려가면 안 올림) ----- */
const PF={t0:0,n:0,low:0};
function perfTick(now){if(document.hidden){PF.t0=now;PF.n=0;return}if(!PF.t0){PF.t0=now;return}PF.n++;if(now-PF.t0<2000)return;const fps=PF.n*1000/(now-PF.t0);PF.t0=now;PF.n=0;PF.fps=fps;if(/[?&]fps/.test(location.search)){let o=$('#fpsbox');if(!o){o=el('div');o.id='fpsbox';o.style.cssText='position:absolute;left:8px;bottom:calc(64px + env(safe-area-inset-bottom));z-index:30;background:rgba(31,30,28,.8);color:#fff;font:700 11px/1.3 monospace;padding:4px 7px;border-radius:8px;pointer-events:none';$('#app').appendChild(o)}o.textContent=fps.toFixed(0)+'fps · 화질 '+QUAL+' · 사람 '+AVS.length}
 if(PF.off)return;if(PF.was!=null){const w=PF.was;PF.was=null;if(fps<w+4){PF.back=(PF.back||0)+1;setQual(QUAL+1);if(PF.back>=1)PF.off=1;return}}
 if(fps<42&&QUAL>0){if(++PF.low>=2){PF.was=fps;setQual(QUAL-1);PF.low=0}}else PF.low=0}
/* ----- 가구 누르면 그걸 쓰기 (건우 요청 11/15): 침대 = 자기, 책상 의자 = 공부, 소파·의자 = 쉬기, 커피머신 = 커피 ----- */
const USE={bedSingle:'sleep',bedDouble:'sleep',chairDesk:'work',chairRounded:'work',loungeSofa:'chill',loungeSofaLong:'chill',loungeChair:'chill',loungeDesignSofa:'chill',loungeDesignChair:'chill',benchCushion:'chill',chairCushion:'chill',kitchenCoffeeMachine:'coffee'};
function useItem(p){const k=p.userData.k,st=USE[k];if(k==='mirrorStand'&&me&&view==='room')return ppMirror(p);if(!st||!me)return false;
 const ap=approachOf(p),tx=ap[0],tz=ap[1];
 if(me.pose!=='stand'){me.setPose('stand');me.g.position.y=0;me.snap();me.apply(0)}
 const mine=view==='room';
 const v0=view;walkPath(me,tx,tz,()=>{if(view!==v0||!cur)return;if(mine){ST.status=st;if(myBub)myBub.el.textContent=STM[st].t;chrome()}cur.place(me,st,[tx,tz],p);if(st==='coffee'){me.yawT=Math.atan2(p.position.x-tx,p.position.z-tz)}if(mine){ST.room.spot=[tx,tz];save()}});
 return true}
/* ================= 시작 ================= */
let _dl=performance.now();function frame(t){const _n=performance.now(),_d=Math.min(.05,(_n-_dl)/1000);_dl=_n;if(DOOR)DOOR.tick(_d);if(SQX)SQX.tick(_d);if(SSN)SSN.tick(_d);PETX.forEach(p=>p.tick(_d));if(GARD)GARD.tick(_d);
 if(sel&&cur){const o=sel;let p;
  if(o.userData.kind==='item'){selMark.position.set(o.position.x,(o.userData.y||0)+.035,o.position.z);selMark.rotation.z=0;selMark.material.opacity=.5+.16*Math.sin(performance.now()/240);const h=cur.half(o);selMark.scale.set(1,1,1);if(selMark.geometry.parameters.width!==h[0]*2+.46){selMark.geometry.dispose();selMark.geometry=new THREE.PlaneGeometry(h[0]*2+.46,h[1]*2+.46);ppSelEdge()}p=new V3(o.position.x,o.position.y+o.userData.sz.y+.35,o.position.z)}
  else p=o.position.clone().add(new V3(0,o.userData.h/2+.3,0));
  const q=proj(p),sb=$('#selbar'),bw=sb.offsetWidth||200,bh=sb.offsetHeight||36,W0=cv.clientWidth||390,qx=Math.max(bw/2+8,Math.min(W0-bw/2-8,q[0])),lo=bh+116;let qy=q[1];if(qy<lo){let qb=null;try{if(o.userData.kind==='item'){const hh=cur.half(o);qb=proj(new V3(o.position.x+hh[0],o.position.y,o.position.z+hh[1]))}else qb=proj(o.position.clone().add(new V3(0,-o.userData.h/2,0)))}catch(e){}const sh=$('#sheet'),lim=(sh.classList.contains('on')?sh.getBoundingClientRect().top:(cv.clientHeight||800)-90)-8,yb=qb?qb[1]+bh+12:0;qy=(yb&&yb<=lim&&yb>lo)?yb:lo}let qx2=qx;try{const vr=i=>{const e=document.getElementById(i);if(!e||e.style.display==='none')return null;const r=e.getBoundingClientRect();return r.width?r:null},rz=vr('rzb'),dp=vr('dpad'),hit=r=>!!r&&qy>r.top-6&&qy-bh<r.bottom+6;
   let L=hit(rz)?rz.right+8:8,Rr=hit(dp)?dp.left-8:W0-8;
   if(Rr-L<bw&&hit(dp)&&dp.top-8>=lo){qy=dp.top-8;Rr=W0-8;L=hit(rz)?rz.right+8:8}
   if(Rr-L<bw&&hit(rz)&&rz.top-8>=lo){qy=rz.top-8;L=8;Rr=hit(dp)?dp.left-8:W0-8}
   if(Rr-L>=bw)qx2=Math.max(L+bw/2,Math.min(Rr-bw/2,qx))}catch(e){}sb.style.transform='translate('+qx2.toFixed(1)+'px,'+qy.toFixed(1)+'px) translate(-50%,-100%)'}
 if(cur)for(const o of cur.items.concat(cur.decos))if(o.userData.pop){o.userData.pop=Math.max(0,o.userData.pop-.06);const s=1-.35*o.userData.pop*o.userData.pop;o.scale.setScalar(s)}}
(async function(){resize();
 // 빠르게 시작: 문 앞 화면에 필요한 화분 하나만 먼저 불러오고 바로 문을 띄운다.
 // 나머지 가구 49개는 노크하는 동안 뒤에서 불러오고, 문이 열릴 때 다 됐는지 확인한다.
 // 내 방은 바로 들어가고, 노크는 남의 방에 갈 때만 한다.
 READY=loadModels(p=>{$('#bar').style.width=(p*100).toFixed(0)+'%'})
  // account.js가 save·go·boot 같은 함수를 바꾼 뒤에 이어 간다. 먼저 돌면 바뀌기 전 함수를 쓴다
  .then(()=>document.readyState==='loading'&&new Promise(r=>document.addEventListener('DOMContentLoaded',r,{once:true}))).then(()=>{Object.keys(MD).forEach(k=>{SZ[k]=inst(k).userData.sz});mkFriends();giveFriendPets();applyTheme(FRM.minji.room,'doodle');applyTheme(FRM.harin.room,'door');FRM.minji.room.deco.push(D('mycase','L',.6,1.85,THK.indexOf('doodle')));FRM.harin.room.deco.push(D('mycase','L',.6,1.85,THK.indexOf('door')));friendGardens();Object.keys(FRM).forEach(k=>{try{growRoom(FRM[k].room)}catch(e){}});ST=loadState()});
 await READY;if(document.readyState==='loading')await new Promise(r=>document.addEventListener('DOMContentLoaded',r,{once:true}));if(typeof PP==='undefined')return;/* account.js를 못 받았다. 안내는 room.html이 띄운다 */try{PP.boot()}catch(e){console.error(e);go('room')}
 const ld=$('#load');ld.style.opacity=0;setTimeout(()=>ld.remove(),450);
 let last=performance.now();(function loop(now){const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;const t=now/1000,k=1-Math.exp(-dt*7);
  ['tx','ty','tz','hw','hh','sh'].forEach(p=>{vw[p]+=(vt[p]-vw[p])*k});vw.sb=vt.sb;applyCam();AVS.forEach(a=>a.tick(t,dt));frame(t);R.render(S,cam);updLabels();perfTick(now);requestAnimationFrame(loop)})(last);
 window.APP={go:(v,a)=>READY.then(()=>go(v,a)),ready:()=>READY,pv:p=>READY.then(()=>{PV=p||'me';go('sq')}),ST:()=>ST,kicked:id=>READY.then(()=>kickedMe(id)),quality:q=>{if(q!=null)setQual(q);return {quality:QUAL,fps:PF.fps&&+PF.fps.toFixed(1)}},fast:x=>{GROWX=x||1;if(GARD)GARD.draw()},visit:id=>READY.then(()=>visitNotify(id||'minji')),fake:n=>READY.then(()=>{PV='me';fakeFriends(n||0)}),editOn:editOn,avSheet:avSheet,catSheet:catSheet,season:k=>READY.then(()=>{go('season',k);seasonPicker()}),luck:t=>READY.then(()=>{if(t==='prob')luckSheet();else shopSheet(t||'pet')}),bean:()=>READY.then(()=>{go('hub');beanGame()}),mail:()=>READY.then(()=>{go('room');mailSheet()}),write:id=>READY.then(()=>{go('door',id||'minji');writeSheet(id||'minji')})}})();

/* ================= 나들이: 계절 장소 (건우 11/22: "계절별로 친구들과 할 수 있게") =================
   광장 위 제목 "광장 | 나들이" 에서 들어감. 겨울 스키장 / 여름 수영장 / 봄 피크닉 / 가을 단풍 피크닉.
   - 들어가면 지금 계절(11월 = 가을)이 먼저 뜨고, 계절 고르기 카드 4장으로 바꿀 수 있음.
   - 내 친구(FRIENDS[PV] + 아파트 친구)가 장소마다 정해진 놀이를 반복함. WHERE[친구] 가 그 계절 키면 "OO랑 같이 나들이 중" 표시.
   - 장면은 W 그룹 안에 만든다. W 는 PI/4 돌려 놓아서 W 안 좌표 (x, y, z) = 광장과 같은 (u 오른쪽, 높이, v 화면 아래쪽).
   - 눈/꽃잎/낙엽/물 반짝이는 Points 하나씩 (그리기 명령 1개).
   - 직접 누르기: 썰매·눈사람·눈덩이·오두막 / 튜브·선베드·다이빙대·빙수 / 돗자리·바구니·연·포토존 / 돗자리·군고구마·김밥·보온병·낙엽 더미. 빈 땅 누르면 걸어감.
   - 코인: 놀이 하나 끝낼 때마다 ECO.outing (하루 ECO.outMax 번까지).
   콘솔: APP.go('season','winter'|'summer'|'spring'|'autumn'), APP.season() = 고르기 카드 */
const SEASONS={
 winter:{n:'겨울 스키장',s:'스키장',short:'겨울',ic:'⛷️',sub:'썰매 · 눈사람 · 눈싸움 · 핫초코',ground:'#F2F5FA',m:[12,1,2],me:'추워!',hint:'썰매·눈사람·눈덩이·오두막을 눌러봐'},
 summer:{n:'여름 수영장',s:'수영장',short:'여름',ic:'🏊',sub:'튜브 · 선베드 · 다이빙 · 빙수',ground:'#EFE7DA',m:[6,7,8],me:'시원해!',hint:'튜브·선베드·다이빙대·빙수를 눌러봐'},
 spring:{n:'봄 피크닉',s:'벚꽃 피크닉',short:'봄',ic:'🌸',sub:'돗자리 · 연날리기 · 사진',ground:'#CFDFB6',m:[3,4,5],me:'봄이다~',hint:'돗자리·바구니·연·포토존을 눌러봐'},
 autumn:{n:'가을 단풍 피크닉',s:'단풍 피크닉',short:'가을',ic:'🍁',sub:'김밥 · 군고구마 · 낙엽 점프',ground:'#E4D3B0',m:[9,10,11],me:'가을이다~',hint:'돗자리·군고구마·김밥·낙엽 더미를 눌러봐'}};
const SSK=['winter','summer','spring','autumn'];
function realSeason(d){const m=(d||new Date()).getMonth()+1;return SSK.find(k=>SEASONS[k].m.indexOf(m)>=0)||'autumn'}
// 나들이에 같이 나오는 사람: 광장 친구 + (내 시점이면) 아파트 친구. 아직 수락 안 한 신청은 빼기
function outPeople(V){ppReqSync();const ids=(FRIENDS[V]||[]).slice();if(V==='me')FR.forEach(f=>{if(ids.indexOf(f.id)<0&&!(REQ&&REQ.st==='pending'&&REQ.from===f.id))ids.push(f.id)});return ids.filter(id=>PPL[id]&&id!==V)}
function ssNames(ids,V){const n=ids.map(id=>nameIn(id,V));return n.length<=2?n.join(' · '):n.slice(0,2).join(' · ')+' 외 '+(n.length-2)+'명'}
function outCoin(why){eco();const k=dkey();if(!ST.outc||ST.outc.d!==k)ST.outc={d:k,n:0};if(ST.outc.n>=ECO.outMax){toast(why+' · 오늘 나들이 코인은 다 받았어');return}ST.outc.n++;save();addCoin(ECO.outing,why)}
let SSN=null;
const ssL=(a,b,p)=>a+(b-a)*p,ssE=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2,pk=a=>a[(Math.random()*a.length)|0];
function faceTo(a,u,v){a.yawT=Math.atan2(u-a.g.position.x,v-a.g.position.z)}
function curUV(a){return [a.g.position.x,a.g.position.z]}

/* ---- 동작 순서 실행기: 단계 = {d 초, start, upd(p,e), end} 또는 {walk:[u,v] | ()=>[[u,v],...]} ---- */
function Seq(a,steps,loop){this.a=a;this.steps=steps;this.loop=loop;this.i=-1;this.done=false;this.next()}
Seq.prototype.next=function(){const s=this;s.i++;if(s.i>=s.steps.length){if(!s.loop){s.done=true;return}s.i=0}
 const c=s.cur=s.steps[s.i];s.e=0;s.wait=false;if(c.start)c.start();
 if(c.walk){let w=typeof c.walk==='function'?c.walk():c.walk;s.q=Array.isArray(w[0])?w.slice():[w];s.wait=true;s.a.setPose('stand');s.go()}};
Seq.prototype.go=function(){const s=this,p=s.q.shift();if(!p){s.wait=false;return}s.a.walkTo(p[0],p[1],()=>s.go())};
Seq.prototype.tick=function(dt){const s=this;if(s.done)return;const c=s.cur;s.e+=dt;
 if(c.walk){if(c.upd)c.upd(0,s.e);if(!s.wait){if(c.end)c.end();s.next()}return}
 const d=c.d||0,p=d>0?Math.min(1,s.e/d):1;if(c.upd)c.upd(p,s.e);if(s.e>=d){if(c.end)c.end();s.next()}};

/* ---- 탈것 (아바타 안 좌표, 아바타와 같이 움직임) ---- */
const VEHB={
 ski(){const g=new THREE.Group(),m=mat('#BBA8DA'),d=mat('#2A2433');[-1,1].forEach(s=>{mesh(G.box(.075,.022,.78,.01),m,s*.085,.012,.05,g);const t=mesh(G.box(.075,.022,.14,.01),m,s*.085,.04,.48,g);t.rotation.x=-.6;mesh(G.box(.09,.04,.13,.01),d,s*.085,.035,.02,g)});return g},
 sled(){const g=new THREE.Group(),w=mat('#C49A6C'),r=mat('#7C2F3A');mesh(G.box(.46,.05,.74,.02),w,0,.1,0,g);[-1,1].forEach(s=>{mesh(G.box(.03,.03,.8,.01),r,s*.19,.02,0,g);[-.25,.25].forEach(z=>mesh(G.box(.03,.08,.03),r,s*.19,.06,z,g));const c=mesh(G.tor(.06,.015,PI),r,s*.19,.08,.4,g);c.rotation.y=PI/2});return g},
 tube(col){const g=new THREE.Group();const t=mesh(G.tor(.3,.12),col||'#E9B8A8',0,.12,0,g);t.rotation.x=PI/2;return g},
 chair(){const g=new THREE.Group(),m=mat('#5D6B7A');mesh(G.box(.5,.05,.34,.02),m,0,.17,-.02,g);mesh(G.box(.5,.32,.04,.02),m,0,.34,-.2,g);const top=1.5/AS+.2;seg(new V3(0,.5,-.2),new V3(0,top,-.2),.015,m,g);mesh(G.box(.3,.03,.03),m,0,top,-.2,g);return g}};
function vehOn(a,k,col){a.veh=a.veh||{};if(k&&!a.veh[k]){const g=VEHB[k](col);a.g.add(g);a.veh[k]=g}for(const n in a.veh)a.veh[n].visible=n===k}

/* ---- 입자 (Points 하나 = 그리기 명령 1개) ---- */
const PTEX={};
function pTex(kind){if(PTEX[kind])return PTEX[kind];return PTEX[kind]=ctex(64,64,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='#fff';
 if(kind==='dot'){const g=x.createRadialGradient(32,32,0,32,32,30);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.5,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h)}
 else if(kind==='petal'){x.translate(32,32);x.rotate(.6);x.beginPath();x.ellipse(0,0,25,15,0,0,7);x.fill();x.globalCompositeOperation='destination-out';x.beginPath();x.moveTo(27,0);x.lineTo(33,-7);x.lineTo(33,7);x.fill()}
 else if(kind==='leaf'){x.translate(32,34);x.beginPath();for(let i=0;i<10;i++){const a=-PI/2+i*PI/5,r=i%2?17:28;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fill();x.beginPath();x.arc(0,0,15,0,7);x.fill();x.fillRect(-2,8,4,22)}
 else if(kind==='spark'){x.translate(32,32);const g=x.createRadialGradient(0,0,0,0,0,10);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(-10,-10,20,20);x.fillStyle='#fff';x.beginPath();x.ellipse(0,0,30,3,0,0,7);x.ellipse(0,0,3,30,0,0,7);x.fill()}})}
function mkPts(n,kind,size,o){o=o||{};const geo=new THREE.BufferGeometry(),pos=new Float32Array(n*3),col=new Float32Array(n*3);geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));
 const m=new THREE.PointsMaterial({size,map:pTex(kind),vertexColors:true,transparent:true,depthWrite:false,alphaTest:.02,opacity:o.op==null?1:o.op,blending:o.add?THREE.AdditiveBlending:THREE.NormalBlending});
 const p=new THREE.Points(geo,m);p.frustumCulled=false;p.renderOrder=3;
 return {p,pos,col,n,dirty(){geo.attributes.position.needsUpdate=true},cdirty(){geo.attributes.color.needsUpdate=true},color(i,h){const c=C(h);col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b}}}
// 계속 내리는 것 (눈·꽃잎·낙엽). box=[u0,u1,v0,v1,y0,y1]
function weather(X,kind,n,cols,size,fall,box){const P=mkPts(n,kind,size);X.W.add(P.p);const ph=new Float32Array(n),sp=new Float32Array(n);
 const rs=(i,top)=>{P.pos[i*3]=ssL(box[0],box[1],Math.random());P.pos[i*3+1]=top?box[5]+Math.random():ssL(box[4],box[5],Math.random());P.pos[i*3+2]=ssL(box[2],box[3],Math.random());ph[i]=Math.random()*7;sp[i]=.7+Math.random()*.6};
 for(let i=0;i<n;i++){rs(i,false);P.color(i,cols[i%cols.length])}P.cdirty();
 const drift=kind==='snow'||kind==='dot'?0:.28;
 X.tk.push((dt,t)=>{for(let i=0;i<n;i++){const j=i*3;P.pos[j+1]-=fall*dt*sp[i];P.pos[j]+=(Math.sin(t*1.3+ph[i])*.35+drift)*dt;P.pos[j+2]+=Math.cos(t*1.1+ph[i])*dt*.22;if(P.pos[j+1]<0||P.pos[j]>box[1]+1)rs(i,true)}P.dirty()});return P}
// 한 번 튀는 것 (물보라·눈뭉치·낙엽 더미)
function burst(X,kind,n,cols,size,grav){const P=mkPts(n,kind,size);X.W.add(P.p);const v=new Float32Array(n*3);for(let i=0;i<n;i++){P.pos[i*3+1]=-50;P.color(i,cols[i%cols.length])}P.cdirty();P.dirty();let live=0;
 X.tk.push(dt=>{if(live<=0)return;live-=dt;for(let i=0;i<n;i++){const j=i*3;if(P.pos[j+1]<-20)continue;v[j+1]-=grav*dt;if(kind==='leaf'&&v[j+1]<-.7)v[j+1]=-.7;P.pos[j]+=v[j]*dt;P.pos[j+1]+=v[j+1]*dt;P.pos[j+2]+=v[j+2]*dt;if(P.pos[j+1]<-.3&&v[j+1]<0)P.pos[j+1]=-50}if(live<=0)for(let i=0;i<n;i++)P.pos[i*3+1]=-50;P.dirty()});
 return {fire(u,y,w,s,up){live=3;for(let i=0;i<n;i++){const j=i*3,a=Math.random()*PI*2,r=s*(.35+Math.random()*.65);P.pos[j]=u;P.pos[j+1]=y+.05;P.pos[j+2]=w;v[j]=Math.cos(a)*r;v[j+1]=up*(.6+Math.random()*.6);v[j+2]=Math.sin(a)*r}P.dirty()}}}

/* ---- 바닥·질감 ---- */
function gTex(k){return ctex(256,256,(x,w,h)=>{x.fillStyle=SEASONS[k].ground;x.fillRect(0,0,w,h);let s=k.length*977+3;const r=()=>((s=(s*9301+49297)%233280)/233280);
 if(k==='winter'){for(let i=0;i<70;i++){x.fillStyle=r()>.5?'rgba(196,210,230,.35)':'rgba(255,255,255,.9)';x.beginPath();x.ellipse(r()*w,r()*h,5+r()*14,2+r()*4,0,0,7);x.fill()}}
 else if(k==='summer'){x.strokeStyle='rgba(170,150,120,.28)';x.lineWidth=3;for(let i=0;i<=4;i++){x.beginPath();x.moveTo(i*64,0);x.lineTo(i*64,h);x.stroke();x.beginPath();x.moveTo(0,i*64);x.lineTo(w,i*64);x.stroke()}}
 else if(k==='spring'){for(let i=0;i<140;i++){x.strokeStyle=r()>.5?'rgba(140,175,110,.55)':'rgba(225,240,200,.6)';x.lineWidth=2;const a=r()*w,b=r()*h;x.beginPath();x.moveTo(a,b);x.lineTo(a+(r()-.5)*5,b-5-r()*6);x.stroke()}
  for(let i=0;i<26;i++){x.fillStyle=['#fbfaf5','#F3E3A0','#F2D4DC'][i%3];x.beginPath();x.arc(r()*w,r()*h,2.5,0,7);x.fill()}}
 else if(k==='hub'){/* 재승 11/22: 광장 바닥 타일 무늬 없앰, 바닐라 무지 */}
 else{for(let i=0;i<34;i++){x.save();x.translate(r()*w,r()*h);x.rotate(r()*7);x.globalAlpha=.45;x.fillStyle=['#C9573E','#D9783F','#E3A64A','#B8473A'][i%4];x.beginPath();x.ellipse(0,0,6,3.5,0,0,7);x.fill();x.restore()}
  for(let i=0;i<50;i++){x.strokeStyle='rgba(150,130,90,.25)';x.lineWidth=2;const a=r()*w,b=r()*h;x.beginPath();x.moveTo(a,b);x.lineTo(a+2,b-5);x.stroke()}}})}
function groundMesh(X,k,hole){const S=new THREE.Shape();S.moveTo(-60,-60);S.lineTo(60,-60);S.lineTo(60,60);S.lineTo(-60,60);S.lineTo(-60,-60);
 if(hole){const h=new THREE.Path();h.moveTo(hole[0],-hole[2]);h.lineTo(hole[1],-hole[2]);h.lineTo(hole[1],-hole[3]);h.lineTo(hole[0],-hole[3]);h.lineTo(hole[0],-hole[2]);S.holes.push(h)}
 const t=gTex(k);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(.25,.25);
 const m=new THREE.Mesh(new THREE.ShapeGeometry(S),new THREE.MeshStandardMaterial({map:t,roughness:1}));m.rotation.x=-PI/2;m.receiveShadow=true;X.W.add(m);return m}
function tileTex(base,line,n){return ctex(128,128,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);x.strokeStyle=line;x.lineWidth=3;for(let i=0;i<=n;i++){x.beginPath();x.moveTo(i*w/n,0);x.lineTo(i*w/n,h);x.stroke();x.beginPath();x.moveTo(0,i*h/n);x.lineTo(w,i*h/n);x.stroke()}})}
function texRep(t,rx,ry){const c=t.clone();c.needsUpdate=true;c.wrapS=c.wrapT=THREE.RepeatWrapping;c.repeat.set(rx,ry);return c}
function signT(txt,bg,fg,w){return ctex(w||256,80,(x,W,H)=>{x.fillStyle=bg;x.fillRect(0,0,W,H);x.fillStyle=fg;x.font='800 40px -apple-system,"Apple SD Gothic Neo",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(txt,W/2,H/2+2)})}
function sign(X,txt,bg,fg,u,y,v,w,h,ry){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:signT(txt,bg,fg)}));m.position.set(u,y,v);m.rotation.y=ry||0;X.W.add(m);return m}
// 직선이 사각형 안을 지나가면 모서리로 돌아가기 (수영장)
function segHit(a,b,R){for(let i=1;i<40;i++){const t=i/40,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;if(x>R[0]+.01&&x<R[1]-.01&&z>R[2]+.01&&z<R[3]-.01)return true}return false}
function routeRect(a,b,R){if(!R||!segHit(a,b,R))return [b];const cs=[[R[0],R[2]],[R[1],R[2]],[R[1],R[3]],[R[0],R[3]]],d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);let best=null,bd=1e9;
 cs.forEach(c=>{if(!segHit(a,c,R)&&!segHit(c,b,R)){const l=d(a,c)+d(c,b);if(l<bd){bd=l;best=[c,b]}}});if(best)return best;
 cs.forEach((c,i)=>[(i+1)%4,(i+3)%4].forEach(j=>{const c2=cs[j];if(!segHit(a,c,R)&&!segHit(c,c2,R)&&!segHit(c2,b,R)){const l=d(a,c)+d(c,c2)+d(c2,b);if(l<bd){bd=l;best=[c,c2,b]}}}));return best||[b]}

/* ---- 나무 ---- */
function cherry(X,u,v,s){const t=new THREE.Group();t.position.set(u,0,v);t.scale.setScalar(s||1);X.W.add(t);const br=X.M('#8A6A55');
 seg(new V3(0,0,0),new V3(.06,1.05,0),.1,br,t);seg(new V3(.05,.9,0),new V3(-.5,1.45,.12),.055,br,t);seg(new V3(.05,.95,0),new V3(.5,1.4,-.1),.055,br,t);
 [[0,1.78,0,.72,'#F2D4DC'],[-.58,1.55,.18,.52,'#F7E3E8'],[.58,1.5,-.08,.55,'#EBC3CF'],[.12,1.45,.5,.48,'#F7E3E8'],[-.1,2.2,-.12,.44,'#EBC3CF']].forEach(c=>mesh(new THREE.IcosahedronGeometry(c[3],1),X.M(c[4]),c[0],c[1],c[2],t));
 const d=new THREE.Mesh(new THREE.CircleGeometry(1.15,20),new THREE.MeshStandardMaterial({map:X.petalTex,transparent:true,depthWrite:false,roughness:1}));d.rotation.x=-PI/2;d.position.y=.012;d.receiveShadow=true;t.add(d);return t}
function maple(X,u,v,s,c){const t=new THREE.Group();t.position.set(u,0,v);t.scale.setScalar(s||1);X.W.add(t);const br=X.M('#7A5A45'),fm=X.F(c),fm2=X.F(hexOf(shade(c,.14)));
 seg(new V3(0,0,0),new V3(-.04,1.0,0),.11,br,t);seg(new V3(0,.85,0),new V3(.45,1.35,.05),.05,br,t);
 [[0,1.75,0,.78,fm],[-.55,1.45,.15,.55,fm2],[.55,1.5,-.05,.58,fm],[.1,1.4,.48,.48,fm2],[0,2.25,-.08,.45,fm2]].forEach(q=>mesh(new THREE.IcosahedronGeometry(q[3],0),q[4],q[0],q[1],q[2],t));return t}
function pine(X,u,y,v,s){const t=new THREE.Group();t.position.set(u,y,v);t.scale.setScalar(s||1);X.W.add(t);mesh(G.cyl(.07,.08,.3),X.M('#7A5A45'),0,.15,0,t);
 [[.62,.75,.6],[.48,.65,1.05],[.34,.55,1.45]].forEach(q=>{mesh(new THREE.ConeGeometry(q[0],q[1],7),X.F('#5F7F6A'),0,q[2],0,t);const hc=q[1]*.42;mesh(new THREE.ConeGeometry(q[0]*.44+.02,hc,7),X.F('#FBFCFE'),0,q[2]+q[1]/2-hc/2+.01,0,t)});return t}

/* ================= 장면 만들기 ================= */
function buildSeason(k){k=SEASONS[k]?k:realSeason();const V=PV,ppl=outPeople(V),crowd=ppl.length>8;LOWP=crowd?1:0;NOSHAD=crowd?1:0;try{return buildSeason0(k,V,ppl)}finally{LOWP=0;NOSHAD=0}}
function buildSeason0(k,V,ppl){
 const W=new THREE.Group();W.rotation.y=PI/4;VG.add(W);const MC={},FC={};
 const X={k,t:0,W,tk:[],taps:[],seqs:[],av:[],meSeq:null,meRel:null,meSt:{},E:SEMO[k],
  M:h=>MC[h]||(MC[h]=mat(h)),F:h=>FC[h]||(FC[h]=mat(h,{flatShading:true})),R:null,
  route(a,b){return routeRect(a,b,X.R)}};
 X.tick=function(dt){X.t+=dt;X.seqs.forEach(s=>s.tick(dt));if(X.meSeq)X.meSeq.tick(dt);X.tk.forEach(f=>f(dt,X.t))};
 X.tap=(o,fn)=>{o.userData.kind='so';o.userData.tap=fn;X.taps.push(o);return o};
 X.walk=pt=>({walk:()=>X.route(curUV(me),pt)});
 X.coin=why=>{if(V==='me')outCoin(why)};
 // 사람 놓기
 const wp=new V3();
 X.mkAv=(id)=>{const a=new Avatar(lookOf(id));a.pid=id;if(FRM[id])a.fid=id;W.add(a.g);X.av.push(a);const p=new V3();label('name',nameIn(id,V),()=>a.g.visible?a.g.getWorldPosition(p):null,16);return a};
 X.put=(a,pose,u,y,v,yaw)=>{a.setPose(pose);a.g.position.set(u,y,v);if(yaw!=null)a.yawT=yaw;a.snap();a.apply(0)};
 // 내가 하는 것: 하던 것(앉기·튜브·연)을 먼저 정리하고 순서대로
 X.meDo=(steps)=>{if(!me)return;const pre=[];const st=X.meSt;
  if(st.pool&&X.exitPool)pre.push(X.exitPool());
  pre.push({d:.01,start(){if(X.meRel){X.meRel();X.meRel=null}me.armOv=null;me.g.rotation.x=0;me.g.visible=true;vehOn(me,null);me.setPose('stand');if(!X.meSt.pool)me.g.position.y=X.H?X.H(me.g.position.x,me.g.position.z):0}});
  X.meSt={};X.meSeq=new Seq(me,pre.concat(steps),false)};
 // 자리(돗자리·선베드): 비어 있는 가장 가까운 곳
 X.freeSeat=(list,uv)=>{let b=null,bd=1e9;list.forEach(s=>{if(s.by)return;const d=Math.hypot(s.u-uv[0],s.v-uv[1]);if(d<bd){bd=d;b=s}});return b};
 X.pickTarget=(a)=>{const c=X.av.filter(b=>b!==a&&b.g.visible&&b.g.position.y<.6&&b.g.position.y>-.3&&Math.hypot(b.g.position.x-a.g.position.x,b.g.position.z-a.g.position.z)<6.5);return c.length?pk(c):null};
 X.wander=(a,pts)=>new Seq(a,[{walk:()=>X.route(curUV(a),pk(pts))},{d:1.6+Math.random()*2.4,start(){if(Math.random()<.45)emo(a,pk(X.E.wander))}}],true);

 const B=SBUILD[k](X);if(k!=='hub')X.tk.push(seasonSep(X));/* 재승 11/22: 나들이 친구끼리 비켜가기 */if(V==='me')seasonTreasure(X,k);/* 숨은 보물 (luck.js) */
 // 친구 배치: 지금 여기 나들이 중(WHERE)인 친구 먼저
 const here=ppl.filter(id=>WHERE[id]===k),order=here.concat(ppl.filter(id=>WHERE[id]!==k)),cap=QUAL===0?7:11,vis=order.slice(0,cap);
 vis.forEach((id,i)=>{const a=X.mkAv(id),sl=B.slots[i]||'wander';if(B.act[sl])B.act[sl](a,i);else X.seqs.push(X.wander(a,B.wander)),(()=>{const p0=pk(B.wander);X.put(a,'stand',p0[0],0,p0[1])})()});
 // 나
 me=new Avatar(lookOf(V));W.add(me.g);X.av.push(me);me.pid=V;X.put(me,'stand',B.me[0],0,B.me[1],0);{const p=new V3();label('name',nameIn(V,V),()=>me.g.visible?me.g.getWorldPosition(p):null,16)}
 if(here.length){const a0=X.av.find(a=>a.pid===here[0]);label('bump',josa(ssNames(here,V),'이랑','랑')+' 같이 나들이 중',()=>a0&&a0.g.visible?a0.headPos(.8):null,0)}
 if(order.length>vis.length)label('zone','+'+(order.length-vis.length)+'명 더',()=>W.localToWorld(new V3(0,0,B.v1-.4)),0);
 X.n=vis.length;X.here=here;
 // 카메라: 광장과 같은 방식 (sq 방향, 끌어서 둘러보기·확대)
 PZB={u0:-(B.pu||5.4),u1:(B.pu||5.4),v0:B.v0,v1:B.v1};
 const cw0=cv.clientWidth||390,ch0=cv.clientHeight||844,hw0=cw0>ch0?Math.min(sqMax()/1.08,9):B.hw||4.6,F0=sqFit(hw0),mv=(PZB.v0+PZB.v1)/2;
 const vC=(B.vf!=null?B.vf:mv)+F0.off,c0=PW(B.uf||0,vC);CAMS.ssn={tx:c0.x,ty:0,tz:c0.z,hw:hw0,hh:1,sh:0,sb:14,dir:'sq'};
 $('#app').dataset.ss=k;
 return X}

/* 계절마다 말풍선 */
const SEMO={
 winter:{ski:['슝~','한 번 더!','신난다'],sled:['꺄아!','또 타자!','ㅋㅋㅋ'],snowman:['눈사람!','코 어디 갔지','동글동글'],ball:['받아라!','에잇!','❄'],hit:['앗 차가워!','으악','반칙!'],cocoa:['따뜻해~','핫초코 최고','후후'],wander:['눈 온다','추워','뽀득뽀득']},
 summer:{tube:['둥둥~','시원해','여기 천국'],lie:['따뜻해','졸려…','☀'],dive:['간다!','푸하!'],splash:['첨벙!','에잇!','받아라'],hit:['앗!','차가워!'],cart:['빙수 최고','달다','머리 띵'],wander:['덥다','물 좋다','수영 하자']},
 spring:{mat:['ㅋㅋ','맛있다','꽃 예쁘다','배불러'],kite:['높이 난다!','바람 좋다'],photo:['찰칵!','하나 둘 셋','인생샷'],wander:['꽃 예쁘다','봄이다','♪']},
 autumn:{mat:['김밥 맛있다','따뜻해','ㅋㅋ','배불러'],jump:['와아!','폭신해','ㅋㅋㅋ'],walk:['단풍 예쁘다','사각사각','♪'],photo:['찰칵!','인생샷'],bench:['후후','따뜻하다'],wander:['단풍 예쁘다','가을이다','♪']}};

const SBUILD={
/* ---------- 겨울 스키장 ---------- */
winter(X){const W=X.W,M=X.M,E=X.E;
 const SB=-1.6,STp=-8.6,TOPH=2.94,H=(u,v)=>(u>-4.7&&u<1.5)?(v>=SB?0:v<=STp?TOPH:(SB-v)*.42):0;X.H=H;
 groundMesh(X,'winter');
 {const sh=new THREE.Shape();sh.moveTo(SB,0);sh.lineTo(STp,TOPH);sh.lineTo(-11.4,TOPH);sh.lineTo(-11.4,0);sh.lineTo(SB,0);
  const ct=ctex(128,128,(x,w,h)=>{x.fillStyle='#F8FAFD';x.fillRect(0,0,w,h);for(let i=0;i<16;i++){x.fillStyle=i%2?'rgba(200,214,234,.45)':'rgba(255,255,255,.7)';x.fillRect(i*8,0,4,h)}});ct.wrapS=ct.wrapT=THREE.RepeatWrapping;ct.repeat.set(.5,.5);
  const m=mesh(new THREE.ExtrudeGeometry(sh,{depth:6.15,bevelEnabled:false}),new THREE.MeshStandardMaterial({map:ct,roughness:1}),0,0,0,W);m.rotation.y=-PI/2;m.position.x=1.5}
 // 슬로프 위 자국
 for(let i=0;i<5;i++){const v=-2.4-i*1.3,m=mesh(G.box(.05,.01,1.0),M('#E3E9F2'),-1.4+Math.sin(i*1.7)*.6,H(0,v)+.02,v,W);m.rotation.x=.4;m.rotation.y=Math.sin(i)*.5}
 // 뒤 산
 [[-2.6,-14.2,3.6,4.6],[2.6,-13.6,2.8,3.6],[-6.4,-12.6,2.4,3.0],[5.8,-12.2,2.0,2.6]].forEach(q=>{mesh(new THREE.ConeGeometry(q[2],q[3],7),X.F('#D3DBE6'),q[0],q[3]/2,q[1],W);const hc=q[3]*.36;mesh(new THREE.ConeGeometry(q[2]*.36+.03,hc,7),X.F('#FBFCFE'),q[0],q[3]-hc/2+.02,q[1],W)});
 // 나무
 [[-5.4,0,-3.2,1.1],[-5.6,0,1.4,.95],[3.4,0,1.4,.8],[4.8,0,3.8,1.05],[-4.9,0,4.8,.9],[2.6,0,-6.4,1.1],[4.6,0,-5.2,.95],[-3.2,TOPH,-10.2,.9],[-.6,TOPH,-10.6,1.0],[5.2,0,-0.4,.8],[-3.6,0,6.6,1.0],[3.4,0,6.9,.9],[.4,0,8.0,1.05],[-1.6,0,7.6,.8],[5.0,0,6.2,.75]].forEach(q=>pine(X,q[0],q[1],q[2],q[3]));
 {const sg=new THREE.Group();sg.position.set(-.6,0,5.6);W.add(sg);[-.5,.5].forEach(x=>mesh(G.cyl(.04,.04,1.0),M('#8A6A55'),x,.5,0,sg));const t=new THREE.Mesh(new THREE.PlaneGeometry(1.3,.42),new THREE.MeshBasicMaterial({map:signT('PeaPod 스키장','#FBFAF5','#2A2433',320)}));t.position.set(0,.85,.03);sg.add(t);mesh(G.box(1.36,.46,.04,.02),M('#8A6A55'),0,.85,-.01,sg);mesh(G.box(1.4,.08,.1,.03),M('#FBFCFE'),0,1.1,0,sg)}
 // 울타리 (슬로프 왼쪽)
 {const pm=M('#8A6A55'),rm=M('#D98F6C'),pts=[];for(let v=.8;v>=-10.6;v-=1.15)pts.push([-4.45,v]);pts.forEach(p=>mesh(G.cyl(.035,.035,.62),pm,p[0],H(p[0],p[1])+.31,p[1],W));
  for(let i=0;i+1<pts.length;i++){const a=pts[i],b=pts[i+1];[.25,.5].forEach(y=>seg(new V3(a[0],H(a[0],a[1])+y,a[1]),new V3(b[0],H(b[0],b[1])+y,b[1]),.018,rm,W))}}
 // 기문 깃발
 [[-.6,-3.0,'#BBA8DA'],[-2.5,-4.6,'#E8C65A'],[-.5,-6.2,'#BBA8DA']].forEach(q=>{const y=H(q[0],q[1]);mesh(G.cyl(.02,.02,.75),M('#2A2433'),q[0],y+.37,q[1],W);const f=mesh(G.box(.02,.2,.26),M(q[2]),q[0],y+.62,q[1]+.13,W)});
 // 리프트
 const cy=v=>1.75+TOPH*((-.4-v)/9.0);X.cy=cy;
 {const m=M('#5D6B7A');[-.4,-5.0,-9.4].forEach(v=>{const h=H(1.1,v);seg(new V3(1.1,h,v),new V3(1.1,cy(v)+.12,v),.06,m,W);mesh(G.box(.6,.05,.08),m,1.1,cy(v)+.1,v,W)});
  [.88,1.32].forEach(u=>seg(new V3(u,cy(-.4),-.4),new V3(u,cy(-9.4),-9.4),.012,M('#2A2433'),W));
  mesh(G.box(1.0,.12,1.0,.04),M('#D8DEE7'),1.1,.06,.25,W)}
 const deco=[];for(let i=0;i<4;i++){const g=new THREE.Group(),m=M('#5D6B7A');mesh(G.box(.5,.05,.34,.02),m,0,.0,0,g);mesh(G.box(.5,.32,.04,.02),m,0,.16,-.18,g);seg(new V3(0,.3,-.18),new V3(0,1.5*1.0,-.18),.015,m,g);W.add(g);deco.push({g,s:i/4,up:i%2===0})}
 X.tk.push(dt=>deco.forEach(d=>{d.s=(d.s+dt/9)%1;const v=d.up?ssL(-.4,-9.4,d.s):ssL(-9.4,-.4,d.s);d.g.position.set(d.up?.88:1.32,cy(v)-1.5,v);d.g.rotation.y=d.up?PI:0}));
 // 오두막 + 핫초코
 const CH=new THREE.Group();CH.position.set(3.6,0,-2.9);W.add(CH);X.tap(CH,()=>cocoaMe());
 {const wood=M('#B9895B');mesh(G.box(2.2,1.25,1.7,.04),wood,0,.625,0,CH);
  for(let i=0;i<5;i++)mesh(G.box(2.22,.025,1.72),M('#A97B50'),0,.2+i*.24,0,CH);
  const sh=new THREE.Shape();sh.moveTo(-1.05,0);sh.lineTo(1.05,0);sh.lineTo(0,.8);sh.lineTo(-1.05,0);const rf=mesh(new THREE.ExtrudeGeometry(sh,{depth:2.5,bevelEnabled:false}),M('#7C2F3A'),0,1.25,0,CH);rf.rotation.y=-PI/2;rf.position.x=1.25;
  const sl=Math.atan(.8/1.05),ln=Math.hypot(.8,1.05)+.12;[-1,1].forEach(s=>{const b=mesh(G.box(2.6,.1,ln,.04),M('#FBFCFE'),0,1.25+.42,s*.52,CH);b.rotation.x=s*sl});
  mesh(G.box(.28,.6,.28),M('#8A6A55'),.6,1.95,-.3,CH);mesh(G.box(.32,.08,.32,.03),M('#FBFCFE'),.6,2.27,-.3,CH);
  mesh(G.box(.5,.82,.06,.02),M('#5b3a29'),-.45,.41,.86,CH);
  const wm=mat('#FFE7A0',{emissive:C('#FFD98A'),emissiveIntensity:.5});[.35,.8].forEach(x=>mesh(G.box(.36,.32,.05,.02),wm,x,.72,.86,CH));
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.45),new THREE.MeshBasicMaterial({map:signT('핫초코','#2A2433','#FBFAF5')}));sg.position.set(.1,1.5,.98);CH.add(sg);
  const tb=inst('tableRound');tb.scale.multiplyScalar(.7);tb.position.set(-.7,0,1.55);CH.add(tb);const ty=SZ.tableRound.y*.7;
  [[-.8,1.5],[-.6,1.62]].forEach(p=>{mesh(G.cyl(.06,.05,.12),M('#FBFAF5'),p[0],ty+.06,p[1],CH);mesh(G.cyl(.055,.055,.01),M('#8a5a3c'),p[0],ty+.12,p[1],CH)})}
 // 김 · 연기
 {const sm=[];for(let i=0;i<5;i++){const m=new THREE.Mesh(G.sph(.09),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false}));W.add(m);sm.push({m,o:i/5})}
  X.tk.push((dt,t)=>sm.forEach((s,i)=>{const p=(t*.35+s.o)%1,ch=i<3;s.m.position.set(ch?4.2+p*.3:2.9+Math.sin(t*3+i)*.03,ch?2.3+p*1.2:SZ.tableRound.y*.7+.15+p*.4,ch?-3.2-p*.2:-1.3);s.m.scale.setScalar(ch?.6+p*1.4:.35+p*.5);s.m.material.opacity=(1-p)*(ch?.55:.4)}))}
 // 썰매 (놓여 있는 것)
 const SLED=VEHB.sled();SLED.scale.setScalar(AS);SLED.position.set(-3.2,0,1.5);SLED.rotation.y=.3;W.add(SLED);X.tap(SLED,()=>sledMe());
 // 눈사람
 const SMP=[-1.0,2.7],SMg=new THREE.Group();SMg.position.set(SMP[0],0,SMP[1]);W.add(SMg);X.tap(SMg,()=>snowmanMe());
 const sw=M('#FBFCFE'),ink=M('#2A2433'),parts=[[mesh(G.sph(.42),sw,0,.36,0,SMg)],[mesh(G.sph(.31),sw,0,.92,0,SMg)],[mesh(G.sph(.23),sw,0,1.33,0,SMg)],
  [mesh(G.sph(.03),ink,-.08,1.38,.2,SMg),mesh(G.sph(.03),ink,.08,1.38,.2,SMg),(()=>{const n=mesh(new THREE.ConeGeometry(.04,.2,8),M('#E8924A'),0,1.31,.3,SMg);n.rotation.x=PI/2;return n})(),seg(new V3(-.28,.98,0),new V3(-.62,1.22,0),.018,M('#7A5A45'),SMg),seg(new V3(.28,.98,0),new V3(.62,1.2,.05),.018,M('#7A5A45'),SMg)],
  [mesh(G.cyl(.15,.15,.2),ink,0,1.62,0,SMg),mesh(G.cyl(.24,.24,.025),ink,0,1.52,0,SMg),(()=>{const s=mesh(G.tor(.2,.05),M('#BBA8DA'),0,1.13,0,SMg);s.rotation.x=PI/2;return s})(),mesh(G.box(.09,.25,.04,.02),M('#BBA8DA'),.12,1.0,.18,SMg)]];
 const SM={st:3,set(n){SM.st=n;parts.forEach((ps,i)=>ps.forEach(m=>m.visible=i<n))},add(who){if(SM.st>=5){SM.set(1);emo(who,'다시 만들자');return false}SM.set(SM.st+1);SMg.scale.setScalar(1.08);return SM.st>=5}};SM.set(3);
 X.tk.push(dt=>{const s=SMg.scale.x;if(s>1)SMg.scale.setScalar(Math.max(1,s-dt*.5))});
 // 눈덩이 더미 + 던지기
 const PILE=new THREE.Group();PILE.position.set(2.1,0,3.4);W.add(PILE);[[0,.1,0],[.16,.09,.08],[-.14,.09,.1],[.04,.25,.05],[.02,.09,-.16]].forEach(q=>mesh(G.sph(.12),sw,q[0],q[1],q[2],PILE));X.tap(PILE,()=>ballMe());
 const puff=burst(X,'dot',18,['#ffffff','#E3EAF4'],6,4);
 const balls=[],bg=G.sph(.08);
 X.throwBall=(a,tg)=>{const m=new THREE.Mesh(bg,sw);W.add(m);const s=a.g.position.clone().add(new V3(0,.95,0));balls.push({m,s,tg,t:0});};
 X.tk.push(dt=>{for(let i=balls.length-1;i>=0;i--){const b=balls[i];b.t+=dt/.7;const e=b.tg.g.position.clone().add(new V3(0,.9,0)),p=Math.min(1,b.t);b.m.position.lerpVectors(b.s,e,p);b.m.position.y+=Math.sin(p*PI)*.8;
  if(p>=1){W.remove(b.m);balls.splice(i,1);b.tg.poke=performance.now()/1000+.6;emo(b.tg,pk(E.hit));puff.fire(e.x,e.y,e.z,1.2,1.6)}}});
 // 걷는 사람은 슬로프 높이를 따라감
 X.tk.push(()=>X.av.forEach(b=>{if(b.walk)b.g.position.y=H(b.g.position.x,b.g.position.z)}));
 // 눈
 weather(X,'dot',300,['#ffffff','#F1F5FB','#E6EDF7'],6.5,.9,[-8,8,-14,10,0,7]);
 // ---- 친구 놀이 ----
 const sky=(a,lane,ph)=>{vehOn(a,'ski');X.put(a,'ski',lane,TOPH,-9.0,0);X.seqs.push(new Seq(a,[
  {d:.6+ph,start(){a.setPose('ski');vehOn(a,'ski');a.g.rotation.x=0;a.yawT=0}},
  {d:4.6,start(){if(Math.random()<.6)emo(a,pk(E.ski))},upd(p){const v=ssL(-9.0,-.2,p),u=lane+Math.sin(p*PI*3)*1.0;a.g.position.set(u,H(u,v),v);a.yawT=Math.atan2(Math.cos(p*PI*3)*PI*3,8.8);a.g.rotation.x=(v<SB&&v>STp)?.12:0}},
  {d:.9,start(){a.g.rotation.x=0;a.yawT=0;if(Math.random()<.6)emo(a,'한 번 더!')}},
  {walk:[.88,.05]},
  {d:6.5,start(){a.setPose('sitC',.2);vehOn(a,'chair');a.yawT=PI},upd(p){const v=ssL(-.3,-9.4,p);a.g.position.set(.88,Math.max(H(.88,v),cy(v)-1.5),v)}},
  {d:.5,start(){vehOn(a,'ski');a.setPose('ski')},upd(p){a.g.position.set(ssL(.88,.1,p),ssL(cy(-9.4)-1.5,TOPH,p),ssL(-9.4,-9.9,p))}},
  {walk:[lane,-9.2],upd(){a.g.position.y=TOPH}}],true))};
 const sledF=(a,lane,ph)=>{vehOn(a,'sled');X.put(a,'sled',lane,TOPH,-9.1,0);X.seqs.push(new Seq(a,[
  {d:.5+ph,start(){a.setPose('sled');vehOn(a,'sled');a.veh.sled.position.z=0;a.yawT=0;a.g.rotation.x=0}},
  {d:3.4,start(){emo(a,'꺄아!')},upd(p){const q=p<.75?Math.pow(p/.75,1.6)*.86:.86+(1-Math.pow(1-(p-.75)/.25,2))*.14,v=ssL(-9.1,1.0,q);a.g.position.set(lane,H(lane,v),v);a.g.rotation.x=(v<SB-.1&&v>STp+.1)?.4:0}},
  {d:.8,start(){a.g.rotation.x=0;if(Math.random()<.6)emo(a,pk(E.sled))}},
  {d:.01,start(){a.veh.sled.position.z=-.55}},
  {walk:[-4.2,.9]},{walk:[-4.2,-9.1],upd(){a.g.position.y=H(a.g.position.x,a.g.position.z)}},{walk:[lane,-9.3],upd(){a.g.position.y=TOPH}}],true))};
 const smb=(a)=>{X.put(a,'kneel',-.2,0,3.2);faceTo(a,SMP[0],SMP[1]);a.snap();let n=0;X.seqs.push(new Seq(a,[
  {d:2.6,upd(p,e){a.armOv=[-1.0+Math.sin(e*9)*.25,.15,-.5,-1.0-Math.sin(e*9)*.25,.15,-.5]},end(){a.armOv=null}},
  {d:.01,start(){if(++n%2)return;const done=SM.add(a);if(done)emo(a,'완성!');else if(SM.st>1)emo(a,pk(E.snowman))}},
  {d:1.6}],true))};
 const thrower=(a,u,v,ph)=>{X.put(a,'stand',u,0,v,0);let tg=null;X.seqs.push(new Seq(a,[{d:1.5+ph+Math.random()*2},
  {d:.6,start(){a.setPose('kneel')}},
  {d:.45,start(){a.setPose('stand');tg=X.pickTarget(a);if(tg)faceTo(a,tg.g.position.x,tg.g.position.z)},upd(p){a.armOv=[0,.09,0,-2.6*p,.25,-.7*p]}},
  {d:.25,start(){if(tg){X.throwBall(a,tg);if(Math.random()<.6)emo(a,pk(E.ball))}},upd(p){a.armOv=[0,.09,0,-2.6+3.0*p,.25,-.7+.7*p]},end(){a.armOv=null}},
  {d:2.4}],true))};
 const cocoaF=(a)=>{X.put(a,'coffee',3.5,0,-.85);faceTo(a,2.9,-1.4);a.snap();X.seqs.push(new Seq(a,[{d:2.5+Math.random()*2},
  {d:1.1,upd(p){const k=Math.sin(Math.min(1,p/.32)*PI/2)*(p>.7?Math.max(0,1-(p-.7)/.3):1);a.armOv=[0,.09,0,-.95-k*.8,.05+k*.15,-1.35-k*.6]},end(){a.armOv=null}},
  {d:.01,start(){if(Math.random()<.6)emo(a,pk(E.cocoa))}}],true))};
 // ---- 내가 하는 것 ----
 function sledMe(){if(X.meSt.sled)return;X.meDo([X.walk([-3.0,1.9]),
  {d:.2,start(){SLED.visible=false;vehOn(me,'sled');me.veh.sled.position.z=-.55;X.meSt.sled=1;X.meRel=()=>{SLED.visible=true}}},
  {walk:[-4.2,1.0]},{walk:[-4.2,-9.0],upd(){me.g.position.y=H(me.g.position.x,me.g.position.z)}},{walk:[-3.4,-9.3],upd(){me.g.position.y=TOPH}},
  {d:.4,start(){me.setPose('sled');vehOn(me,'sled');me.veh.sled.position.z=0;me.yawT=0}},
  {d:3.4,start(){emo(me,'우와아!')},upd(p){const q=p<.75?Math.pow(p/.75,1.6)*.86:.86+(1-Math.pow(1-(p-.75)/.25,2))*.14,v=ssL(-9.3,1.6,q);me.g.position.set(-3.4,H(-3.4,v),v);me.g.rotation.x=(v<SB-.1&&v>STp+.1)?.4:0}},
  {d:.4,start(){me.g.rotation.x=0;X.coin('썰매 한 판')}},
  {d:.01,start(){vehOn(me,null);SLED.visible=true;X.meRel=null;X.meSt={};me.setPose('stand')}}])}
 function snowmanMe(){X.meDo([X.walk([-1.75,3.15]),{d:.01,start(){me.setPose('kneel');faceTo(me,SMP[0],SMP[1])}},
  {d:1.2,upd(p,e){me.armOv=[-1.0+Math.sin(e*9)*.25,.15,-.5,-1.0-Math.sin(e*9)*.25,.15,-.5]},end(){me.armOv=null}},
  {d:.01,start(){const was=SM.st;const done=SM.add(me);if(done){emo(me,'완성!');X.coin('눈사람 완성')}else if(was<5)emo(me,'하나 더!')}}])}
 function ballMe(){let tg=null;X.meDo([X.walk([2.0,2.75]),{d:.5,start(){me.setPose('kneel');faceTo(me,2.1,3.4)}},
  {d:.45,start(){me.setPose('stand');tg=X.pickTarget(me);if(tg)faceTo(me,tg.g.position.x,tg.g.position.z)},upd(p){me.armOv=[0,.09,0,-2.6*p,.25,-.7*p]}},
  {d:.3,start(){if(tg){X.throwBall(me,tg);emo(me,'받아라!')}else emo(me,'아무도 없네')},upd(p){me.armOv=[0,.09,0,-2.6+3.0*p,.25,-.7+.7*p]},end(){me.armOv=null}},
  {d:.6,start(){if(tg)X.coin('눈싸움')}}])}
 function cocoaMe(){X.meDo([X.walk([2.5,-.75]),{d:.01,start(){me.setPose('coffee');faceTo(me,2.9,-1.4)}},
  {d:1.2,upd(p){const k=Math.sin(Math.min(1,p/.32)*PI/2)*(p>.7?Math.max(0,1-(p-.7)/.3):1);me.armOv=[0,.09,0,-.95-k*.8,.05+k*.15,-1.35-k*.6]},end(){me.armOv=null}},
  {d:.01,start(){emo(me,'따뜻해~');X.coin('핫초코 한 잔')}}])}
 X.ground=(u,v)=>H(u,v)===0&&Math.abs(u)<5.2&&v<6&&v>-1.4&&!(u>2.4&&v<-1.9);
 return {v0:-11.5,v1:8.6,hw:3.9,vf:-.6,uf:-.2,me:[.7,2.0],wander:[[-2.4,4.6],[.2,4.9],[1.4,1.0],[-.2,.5],[3.2,1.8],[2.8,4.8]],
  slots:['ski','snowman','sled','ball','cocoa','ski2','sled2','ball2','cocoa'],
  act:{ski:a=>sky(a,-1.4,0),ski2:a=>sky(a,-.2,2.4),sled:a=>sledF(a,-3.9,0),sled2:a=>sledF(a,-2.9,1.8),snowman:a=>smb(a),ball:a=>thrower(a,2.7,4.3,0),ball2:a=>thrower(a,-2.4,4.6,1.2),cocoa:a=>cocoaF(a)}}},

/* ---------- 여름 수영장 ---------- */
summer(X){const W=X.W,M=X.M,E=X.E;
 const PL={u0:-2.8,u1:2.8,v0:-3.2,v1:2.2},WY=-.16,PD=.95,pw=PL.u1-PL.u0,pd=PL.v1-PL.v0,pc=(PL.v0+PL.v1)/2;X.R=[PL.u0-.35,PL.u1+.35,PL.v0-.35,PL.v1+.35];
 groundMesh(X,'summer',[PL.u0,PL.u1,PL.v0,PL.v1]);
 const tt=tileTex('#A6D6DF','#E3F4F6',4),lm=(rx,ry)=>new THREE.MeshStandardMaterial({map:texRep(tt,rx,ry),roughness:.5});
 const wall=(w,x,z,ry)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,PD),lm(w/.5,PD/.5));m.position.set(x,-PD/2,z);m.rotation.y=ry;m.receiveShadow=true;W.add(m)};
 wall(pw,0,PL.v0,0);wall(pw,0,PL.v1,PI);wall(pd,PL.u0,pc,PI/2);wall(pd,PL.u1,pc,-PI/2);
 {const f=new THREE.Mesh(new THREE.PlaneGeometry(pw,pd),lm(pw/.5,pd/.5));f.rotation.x=-PI/2;f.position.set(0,-PD,pc);f.receiveShadow=true;W.add(f);const ln=new THREE.Mesh(new THREE.PlaneGeometry(.22,pd-1),M('#6FA9B8'));ln.rotation.x=-PI/2;ln.position.set(0,-PD+.01,pc);W.add(ln)}
 {const cm=M('#F4F1EA');mesh(G.box(pw+.5,.07,.25,.03),cm,0,.035,PL.v0-.125,W);mesh(G.box(pw+.5,.07,.25,.03),cm,0,.035,PL.v1+.125,W);mesh(G.box(.25,.07,pd,.03),cm,PL.u0-.125,.035,pc,W);mesh(G.box(.25,.07,pd,.03),cm,PL.u1+.125,.035,pc,W)}
 // 물 + 일렁임
 const wave=(x,w,h,n,al,lw,seed)=>{let q=seed;const r=()=>((q=(q*9301+49297)%233280)/233280);for(let i=0;i<n;i++){const y0=r()*h,amp=3+r()*6,f=(1+((r()*3)|0))*PI*2/w,ph=r()*7;x.strokeStyle='rgba(255,255,255,'+(al*(.5+r()*.5))+')';x.lineWidth=lw*(.6+r()*.8);x.beginPath();for(let X0=0;X0<=w;X0+=8){const Y=y0+Math.sin(X0*f+ph)*amp;X0?x.lineTo(X0,Y):x.moveTo(X0,Y)}x.stroke()}};
 const wt=ctex(256,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#94D3DE');g.addColorStop(1,'#84C8D6');x.fillStyle=g;x.fillRect(0,0,w,h);wave(x,w,h,22,.35,3,5)});
 wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.repeat.set(1.6,1.6);
 const water=new THREE.Mesh(new THREE.PlaneGeometry(pw,pd),new THREE.MeshStandardMaterial({map:wt,transparent:true,opacity:.8,roughness:.12,depthWrite:false}));water.rotation.x=-PI/2;water.position.set(0,WY,pc);water.renderOrder=2;W.add(water);
 const lt=ctex(256,256,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);wave(x,w,h,16,.8,2.5,9)});
 lt.wrapS=lt.wrapT=THREE.RepeatWrapping;lt.repeat.set(1.3,1.3);
 const shim=new THREE.Mesh(new THREE.PlaneGeometry(pw,pd),new THREE.MeshBasicMaterial({map:lt,transparent:true,opacity:.28,blending:THREE.AdditiveBlending,depthWrite:false}));shim.rotation.x=-PI/2;shim.position.set(0,WY+.005,pc);shim.renderOrder=2;W.add(shim);
 X.tk.push((dt,t)=>{wt.offset.set(t*.012,t*.008+Math.sin(t*.6)*.01);lt.offset.set(-t*.018,Math.sin(t*.45)*.04)});
 // 반짝임
 {const n=46,P=mkPts(n,'spark',9,{add:true});W.add(P.p);const ph=new Float32Array(n);for(let i=0;i<n;i++){P.pos[i*3]=ssL(PL.u0+.2,PL.u1-.2,Math.random());P.pos[i*3+1]=WY+.03;P.pos[i*3+2]=ssL(PL.v0+.2,PL.v1-.2,Math.random());ph[i]=Math.random()*20}P.dirty();
  X.tk.push((dt,t)=>{for(let i=0;i<n;i++){const k=Math.pow(Math.max(0,Math.sin(t*1.7+ph[i])),8);P.col[i*3]=P.col[i*3+1]=P.col[i*3+2]=k}P.cdirty()})}
 const splash=burst(X,'dot',26,['#ffffff','#DDF3F7','#BFE6EE'],6,6);X.splash=splash;
 // 사다리 (오른쪽)
 {const m=M('#CDD6D8');[.6,1.0].forEach(z=>{seg(new V3(2.6,-.7,z),new V3(2.6,.45,z),.025,m,W);seg(new V3(2.6,.45,z),new V3(3.0,.45,z),.025,m,W);seg(new V3(3.0,.45,z),new V3(3.05,0,z),.025,m,W)});[-.5,-.25,0].forEach(y=>mesh(G.box(.06,.03,.4),m,2.62,y,.8,W))}
 // 다이빙대
 const DB=new THREE.Group();W.add(DB);mesh(G.box(.6,.36,.6,.05),M('#BBA8DA'),1.6,.18,-3.85,DB);mesh(G.box(.5,.07,1.95,.03),M('#F4F1EA'),1.6,.395,-3.0,DB);mesh(G.box(.3,.075,1.9),M('#E5DDF1'),1.6,.4,-3.0,DB);X.tap(DB,()=>diveMe());
 // 선베드 + 파라솔
 const LNG=[],stripe=(c)=>{const t=ctex(128,16,(x,w,h)=>{for(let i=0;i<8;i++){x.fillStyle=i%2?'#FBFAF5':c;x.fillRect(i*16,0,16,h)}});return t};
 [[-2.7,4.9,'#BBA8DA'],[-.3,4.9,'#9CC6D9'],[2.1,4.9,'#E8C65A']].forEach((q,i)=>{const g=new THREE.Group();g.position.set(q[0],0,q[1]);W.add(g);const fr=M('#F4F1EA');
  mesh(G.box(1.55,.06,.58,.02),fr,0,.25,0,g);[[-.7,-.24],[-.7,.24],[.5,-.24],[.5,.24]].forEach(p=>mesh(G.box(.05,.25,.05),fr,p[0],.125,p[1],g));
  mesh(G.box(1.0,.05,.52,.02),M(i===1?'#E5DDF1':'#F6F2FA'),-.25,.3,0,g);const bk=new THREE.Group();bk.position.set(.3,.3,0);bk.rotation.z=.68;g.add(bk);mesh(G.box(.7,.06,.54,.02),M(i===1?'#E5DDF1':'#F6F2FA'),.33,.02,0,bk);
  const pa=new THREE.Group();pa.position.set(q[0]+1.05,0,q[1]+.15);W.add(pa);mesh(G.cyl(.03,.03,2.0),M('#F4F1EA'),0,1.0,0,pa);const cn=new THREE.Mesh(new THREE.ConeGeometry(.82,.34,8,1,true),new THREE.MeshStandardMaterial({map:stripe(q[2]),side:THREE.DoubleSide,roughness:.8}));cn.position.y=1.92;cn.castShadow=!NOSHAD;pa.add(cn);mesh(G.sph(.05),M('#F4F1EA'),0,2.13,0,pa);
  mesh(G.cyl(.16,.16,.04),M('#F4F1EA'),q[0]+.75,.38,q[1]+.5,W);mesh(G.cyl(.03,.03,.36),M('#F4F1EA'),q[0]+.75,.18,q[1]+.5,W);mesh(G.cyl(.05,.04,.12),M(q[2]),q[0]+.75,.46,q[1]+.5,W);
  const L={u:q[0]+.28,v:q[1],by:null,g};LNG.push(L);X.tap(g,()=>loungeMe(L))});
 const lieOn=(a,L)=>{L.by=a;X.put(a,'lounge',L.u,.3,L.v,-PI/2)};
 [[-1.4,6.6,'#BBA8DA',.3],[1.0,6.9,'#9CC6D9',-.2]].forEach(q=>{const t=mesh(G.box(.7,.02,1.2,.01),M(q[2]),q[0],.01,q[1],W);t.rotation.y=q[3];const t2=mesh(G.box(.7,.021,.25),M('#FBFAF5'),q[0],.012,q[1],W);t2.rotation.y=q[3]});
 // 빙수 가게
 const CT=new THREE.Group();CT.position.set(4.3,0,-1.6);W.add(CT);X.tap(CT,()=>cartMe());
 {mesh(G.box(.8,.85,1.3,.04),M('#F4F1EA'),0,.425,0,CT);mesh(G.box(.82,.06,1.32,.02),M('#BBA8DA'),0,.86,0,CT);[-.6,.6].forEach(z=>mesh(G.cyl(.025,.025,1.0),M('#CDD6D8'),.3,1.35,z,CT));
  for(let i=0;i<6;i++)mesh(G.box(.9,.04,.24),M(i%2?'#FBFAF5':'#BBA8DA'),.15,1.85,-.6+i*.24,CT);
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(.9,.28),new THREE.MeshBasicMaterial({map:signT('빙수','#2A2433','#FBFAF5')}));sg.position.set(-.41,.55,0);sg.rotation.y=-PI/2;CT.add(sg);
  mesh(G.cyl(.13,.09,.1),M('#FBFAF5'),0,.95,.2,CT);mesh(G.sph(.12,0,PI*2,0,PI/2),M('#FFFFFF'),0,1.0,.2,CT);mesh(G.sph(.04),M('#7C2F3A'),0,1.11,.2,CT)}
 // 화분
 [[-4.1,-4.3],[4.3,-4.5],[4.5,3.4],[-4.5,3.6],[-4.4,-.6],[-3.6,7.4],[3.8,7.6],[.2,8.2]].forEach(p=>{const o=inst('pottedPlant');o.scale.multiplyScalar(1.3);o.position.set(p[0],0,p[1]);W.add(o)});
 // 튜브 (데크에 하나) · 비치볼 · 매트
 const TUBE=VEHB.tube('#BBA8DA');TUBE.scale.setScalar(AS);TUBE.position.set(-3.7,0,1.5);W.add(TUBE);X.tap(TUBE,()=>tubeMe());
 const bt=ctex(64,32,(x,w,h)=>{['#E9B8A8','#FBFAF5','#9CC6D9','#FBFAF5','#E8C65A','#FBFAF5'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*w/6,0,w/6+1,h)})});
 const ball=new THREE.Mesh(G.sph(.2),new THREE.MeshStandardMaterial({map:bt,roughness:.5}));ball.castShadow=!NOSHAD;W.add(ball);
 const mat0=mesh(G.box(1.05,.12,.5,.05),M('#E5DDF1'),0,WY+.03,-2.4,W);
 X.tk.push((dt,t)=>{ball.position.set(-.2+Math.sin(t*.23)*1.3,WY+.12+Math.sin(t*2.1)*.02,-.6+Math.cos(t*.19)*.9);ball.rotation.set(t*.4,t*.3,0);mat0.position.set(-.4+Math.sin(t*.15)*.5,WY+.04+Math.sin(t*1.6+1)*.015,-2.4);mat0.rotation.y=Math.sin(t*.2)*.4});
 // ---- 친구 놀이 ----
 const TC=['#E9B8A8','#9CC6D9','#E8C65A','#BBA8DA'];
 const tubeF=(a,cu,cv,r,ci)=>{vehOn(a,'tube',TC[ci%4]);X.put(a,'float',cu+r,WY-.08,cv,0);let ang=Math.random()*6,nx=2+Math.random()*4;
  X.tk.push((dt,t)=>{ang+=dt*.22;a.g.position.set(cu+Math.cos(ang)*r,WY-.08+Math.sin(t*2+ci)*.025,cv+Math.sin(ang)*r);a.yawT=ang*.7;if(t>nx){nx=t+5+Math.random()*5;if(Math.random()<.6)emo(a,pk(E.tube))}})};
 const lieF=(a,i)=>{const L=LNG[i];lieOn(a,L);X.seqs.push(new Seq(a,[{d:5+Math.random()*5},{d:.01,start(){if(Math.random()<.6)emo(a,pk(E.lie))}}],true))};
 const exitR=[3.2,.8],BASE=[1.6,-4.45];
 const diveSteps=(a,after)=>[
  {walk:()=>X.route(curUV(a),BASE)},
  {d:.3,start(){a.yawT=0},upd(p){a.g.position.set(1.6,ssL(0,.43,p),ssL(BASE[1],-3.85,p))}},
  {walk:[1.6,-2.25],upd(){a.g.position.y=.43}},
  {d:.6,start(){a.setPose('jump');a.yawT=0;emo(a,'간다!')},upd(p){a.g.position.y=.43+Math.abs(Math.sin(p*PI*2))*.16}},
  {d:.75,start(){a.setPose('dive')},upd(p){a.g.position.set(1.6,.43+Math.sin(p*PI)*.9-p*1.2,ssL(-2.25,-1.0,p))}},
  {d:.6,start(){splash.fire(1.6,WY,-1.0,1.3,2.4);a.g.visible=false}},
  {d:2.6,start(){if(a===me)X.meSt.pool=1;a.g.visible=true;a.setPose('stand');emo(a,'푸하!');a.yawT=Math.atan2(.85,1.8)},upd(p,e){a.g.position.set(ssL(1.6,2.4,p),WY-.5,ssL(-1.0,.8,p));a.armOv=[-2.4+Math.sin(e*6)*.4,.3,0,-2.4-Math.sin(e*6)*.4,.3,0]},end(){a.armOv=null}},
  {d:.5,start(){a.yawT=PI/2},upd(p){a.g.position.set(ssL(2.4,exitR[0],p),ssL(WY-.5,0,p)+Math.sin(p*PI)*.3,.8)},end(){if(a===me)X.meSt.pool=0}}].concat(after||[]);
 const diveF=(a)=>{X.put(a,'stand',BASE[0],0,BASE[1],0);X.seqs.push(new Seq(a,[{d:1+Math.random()*2}].concat(diveSteps(a)),true))};
 const splashF=(a)=>{X.put(a,'stand',-1.7,WY-.4,.3,0);let tg=null;X.seqs.push(new Seq(a,[{d:2+Math.random()*3},
  {d:1.0,start(){tg=X.av.find(b=>b!==a&&b.veh&&b.veh.tube&&b.veh.tube.visible);if(tg)faceTo(a,tg.g.position.x,tg.g.position.z);emo(a,pk(E.splash))},upd(p,e){a.armOv=[-1.3-Math.sin(e*14)*.5,.35,-.3,-1.3+Math.sin(e*14)*.5,.35,-.3];if(((e*5)|0)!==(((e-.017)*5)|0)){const d=new V3(Math.sin(a.yawT),0,Math.cos(a.yawT));splash.fire(a.g.position.x+d.x*.5,WY,a.g.position.z+d.z*.5,.9,1.8)}},end(){a.armOv=null;if(tg&&Math.random()<.7){tg.poke=performance.now()/1000+.5;emo(tg,pk(E.hit))}}}],true))};
 const cartF=(a)=>{X.put(a,'coffee',3.55,0,-1.1,PI/2);X.seqs.push(new Seq(a,[{d:3+Math.random()*2},{d:1.1,upd(p){const k=Math.sin(Math.min(1,p/.32)*PI/2)*(p>.7?Math.max(0,1-(p-.7)/.3):1);a.armOv=[0,.09,0,-.95-k*.8,.05+k*.15,-1.35-k*.6]},end(){a.armOv=null}},{d:.01,start(){if(Math.random()<.6)emo(a,pk(E.cart))}}],true))};
 // ---- 내가 하는 것 ----
 const MEC=[-.5,-.1];
 X.exitPool=()=>{let s0,q,y0;return {d:.5,start(){s0=curUV(me);y0=me.g.position.y;const c=[[PL.u0-.35,s0[1]],[PL.u1+.35,s0[1]],[s0[0],PL.v0-.35],[s0[0],PL.v1+.35]],d=[s0[0]-PL.u0,PL.u1-s0[0],s0[1]-PL.v0,PL.v1-s0[1]];q=c[d.indexOf(Math.min(...d))];
  me.setPose('stand');vehOn(me,null);if(X.meRel){X.meRel();X.meRel=null}faceTo(me,q[0],q[1])},upd(p){me.g.position.set(ssL(s0[0],q[0],p),ssL(y0,0,p)+Math.sin(p*PI)*.3,ssL(s0[1],q[1],p))}}};
 function tubeMe(){if(X.meSt.pool)return;let ang=0;X.meDo([X.walk([PL.u0-.4,1.3]),{d:.2,start(){TUBE.visible=false;X.meRel=()=>{TUBE.visible=true}}},
  {d:.5,start(){me.setPose('float');vehOn(me,'tube','#BBA8DA');X.meSt.pool=1},upd(p){me.g.position.set(ssL(PL.u0-.4,MEC[0]+.6,p),ssL(0,WY-.08,p)+Math.sin(p*PI)*.4,ssL(1.3,MEC[1],p))}},
  {d:.01,start(){emo(me,'둥둥~');X.coin('튜브 타기')}},
  {d:1e9,upd(p,e){ang+=1/60*.25;me.g.position.set(MEC[0]+Math.cos(ang)*.6,WY-.08+Math.sin(e*2)*.025,MEC[1]+Math.sin(ang)*.6);me.yawT=ang*.7}}])}
 function loungeMe(L){if(L.by&&L.by!==me){toast(nameIn(L.by.pid,PV)+' 자리야');return}if(L.by===me)return;X.meDo([X.walk([L.u-.1,L.v+.6]),
  {d:.4,start(){L.by=me;X.meRel=()=>{L.by=null}},upd(p){me.g.position.set(ssL(L.u-.1,L.u,p),ssL(0,.3,p),ssL(L.v+.6,L.v,p))}},
  {d:.01,start(){X.put(me,'lounge',L.u,.3,L.v,-PI/2);emo(me,'☀ 따뜻해');X.coin('선베드 휴식')}}])}
 function diveMe(){X.meDo(diveSteps(me,[{d:.01,start(){X.coin('다이빙')}}]))}
 function cartMe(){X.meDo([X.walk([3.55,-2.0]),{d:.01,start(){me.setPose('coffee');me.yawT=PI/2}},{d:1.2,upd(p){const k=Math.sin(Math.min(1,p/.32)*PI/2)*(p>.7?Math.max(0,1-(p-.7)/.3):1);me.armOv=[0,.09,0,-.95-k*.8,.05+k*.15,-1.35-k*.6]},end(){me.armOv=null}},{d:.01,start(){emo(me,'빙수 최고');X.coin('빙수')}}])}
 X.ground=(u,v)=>Math.abs(u)<5.2&&v>-5&&v<6&&!(u>X.R[0]&&u<X.R[1]&&v>X.R[2]&&v<X.R[3]);
 return {v0:-5.6,v1:8.6,hw:3.7,vf:1.5,me:[-2.8,3.05],wander:[[-3.8,-2.2],[-3.6,3.2],[3.6,3.2],[3.8,1.6],[-3.6,-4.0],[0,-4.3],[.8,6.6],[-1.6,6.8]],
  slots:['tube','lounger','dive','splash','tube2','lounger2','cart','tube3'],
  act:{tube:a=>tubeF(a,-1.3,-1.4,.8,0),tube2:a=>tubeF(a,.9,.9,.65,1),tube3:a=>tubeF(a,-1.6,.6,.4,2),lounger:a=>lieF(a,0),lounger2:a=>lieF(a,2),dive:a=>diveF(a),splash:a=>splashF(a),cart:a=>cartF(a)}}},

/* ---------- 봄 피크닉 ---------- */
spring(X){const W=X.W,M=X.M,E=X.E;
 groundMesh(X,'spring');
 X.petalTex=ctex(128,128,(x,w,h)=>{let s=3;const r=()=>((s=(s*9301+49297)%233280)/233280);for(let i=0;i<70;i++){const a=r()*7,d=Math.sqrt(r())*56;x.fillStyle=['rgba(242,212,220,.9)','rgba(247,227,232,.9)','rgba(235,195,207,.9)'][i%3];x.beginPath();x.ellipse(64+Math.cos(a)*d,64+Math.sin(a)*d,4,2.5,r()*3,0,7);x.fill()}});
 [[-4.4,-3.8,1],[-1.3,-5.6,1.1],[2.3,-5.2,.95],[4.6,-1.8,1],[-4.8,1.2,.9],[4.6,3.8,.95],[-4.2,5.6,1],[-1.6,7.8,1],[2.4,8.2,.9],[5.0,7.0,.85]].forEach(q=>cherry(X,q[0],q[1],q[2]));
 // 징검돌 길
 const PATH=[[3.8,6.6],[2.9,4.8],[3.4,2.8],[2.9,.7],[3.3,-1.1],[2.0,-3.2],[.2,-3.5],[-1.8,-3.0],[-3.3,-2.0]];
 {const curve=new THREE.CatmullRomCurve3(PATH.map(p=>new V3(p[0],0,p[1]))),n=Math.round(curve.getLength()/.75);for(let i=0;i<=n;i++){const p=curve.getPointAt(i/n),m=mesh(G.cyl(.26,.28,.05),M('#E6E0D2'),p.x,.02,p.z,W);m.scale.set(1,1,.8);m.rotation.y=i;m.castShadow=false}}
 // 돗자리
 const MC0=[.2,1.2],gt=ctex(128,128,(x,w,h)=>{x.fillStyle='#F6F2FA';x.fillRect(0,0,w,h);x.fillStyle='rgba(187,168,218,.55)';for(let i=0;i<4;i++){x.fillRect(i*32,0,16,h);x.fillRect(0,i*32,w,16)}});gt.wrapS=gt.wrapT=THREE.RepeatWrapping;gt.repeat.set(3,2.3);
 const MAT=new THREE.Mesh(G.box(3.4,.03,2.6),new THREE.MeshStandardMaterial({map:gt,roughness:.95}));MAT.position.set(MC0[0],.015,MC0[1]);MAT.receiveShadow=true;W.add(MAT);X.tap(MAT,()=>sitMe());
 const BASK=new THREE.Group();BASK.position.set(-.3,.03,.9);W.add(BASK);mesh(G.box(.5,.26,.36,.05),M('#C49A6C'),0,.13,0,BASK);mesh(G.box(.46,.04,.32,.02),M('#BBA8DA'),0,.27,0,BASK);const hd=mesh(G.tor(.2,.022,PI),M('#A97B50'),0,.27,0,BASK);X.tap(BASK,()=>eatMe('샌드위치','냠냠'));
 {const pl=new THREE.Group();pl.position.set(.55,.03,.75);W.add(pl);mesh(G.cyl(.24,.2,.03),M('#FBFAF5'),0,.015,0,pl);[[-.07,0],[.1,.05]].forEach((p,i)=>{const s=new THREE.Group();s.position.set(p[0],.03,p[1]);s.rotation.y=i*1.7;pl.add(s);mesh(G.cyl(.12,.12,.03,false),M('#F3E3C3'),0,.015,0,s).geometry=new THREE.CylinderGeometry(.12,.12,.03,3);const f=mesh(new THREE.CylinderGeometry(.115,.115,.02,3),M('#8FA98A'),0,.04,0,s);mesh(new THREE.CylinderGeometry(.12,.12,.03,3),M('#F3E3C3'),0,.065,0,s)});X.tap(pl,()=>eatMe('샌드위치','냠냠'))}
 [[.15,1.6,'#E8B86A'],[.3,1.7,'#E9B8A8']].forEach(q=>{mesh(G.cyl(.05,.05,.24),M(q[2]),q[0],.15,q[1],W);mesh(G.cyl(.03,.03,.05),M('#FBFAF5'),q[0],.29,q[1],W)});
 {const fp=new THREE.Group();fp.position.set(.85,.03,1.5);W.add(fp);mesh(G.cyl(.2,.17,.03),M('#FBFAF5'),0,.015,0,fp);for(let i=0;i<6;i++)mesh(G.sph(.042),M('#D9665B'),Math.cos(i)*.1,.05,Math.sin(i)*.1,fp)}
 const SEATS=[[-1.05,1.25,PI/2],[1.45,1.15,-PI/2],[.2,.15,0],[-.45,2.2,PI*.85],[.85,2.2,-PI*.85]].map(q=>({u:q[0],v:q[1],y:q[2],by:null}));
 // 포토존
 const PZ=new THREE.Group();PZ.position.set(-3.2,0,3.0);W.add(PZ);{const wd=M('#C49A6C');[-.55,.55].forEach(x=>mesh(G.box(.1,1.6,.1,.02),wd,x,.8,0,PZ));mesh(G.box(1.3,.12,.12,.02),wd,0,1.6,0,PZ);
  [[-.55,1.62],[.55,1.62],[0,1.7],[-.3,1.68],[.3,1.68]].forEach((p,i)=>mesh(G.sph(.1),M(['#F2D4DC','#F7E3E8','#EBC3CF'][i%3]),p[0],p[1],.02,PZ));
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(.9,.24),new THREE.MeshBasicMaterial({map:signT('봄 피크닉','#FBFAF5','#2A2433')}));sg.position.set(0,1.9,0);PZ.add(sg)}
 X.tap(PZ,()=>photoMe());
 // 연
 const mkKite=(c1,c2)=>{const g=new THREE.Group(),s1=new THREE.Shape();s1.moveTo(0,.42);s1.lineTo(.3,0);s1.lineTo(-.3,0);s1.lineTo(0,.42);const s2=new THREE.Shape();s2.moveTo(-.3,0);s2.lineTo(.3,0);s2.lineTo(0,-.55);s2.lineTo(-.3,0);
  [[s1,c1],[s2,c2]].forEach(q=>{const m=new THREE.Mesh(new THREE.ShapeGeometry(q[0]),new THREE.MeshStandardMaterial({color:C(q[1]),side:THREE.DoubleSide,roughness:.8}));g.add(m)});
  for(let i=0;i<4;i++)mesh(G.box(.08,.05,.02),M(i%2?c1:c2),Math.sin(i*1.3)*.06,-.62-i*.16,0,g);return g};
 const kites=[];const kiteOf=(flyer,c1,c2,base)=>{const k=mkKite(c1,c2);VG.add(k);const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(),new V3()]),new THREE.LineBasicMaterial({color:C('#766A85')}));VG.add(line);const o={k,line,flyer,base,on:true,h:1};kites.push(o);return o};
 const hw=new V3(),kw=new V3();
 X.tk.push((dt,t)=>kites.forEach((o,i)=>{const b=o.base;o.h=ssL(o.h,o.on?1:0,Math.min(1,dt*1.5));const lp=new V3(b[0]+Math.sin(t*.7+i)*.9*o.h,ssL(.06,b[1]+Math.sin(t*1.4+i)*.35,o.h),b[2]+Math.cos(t*.5+i)*.3*o.h);
  W.localToWorld(kw.copy(lp));o.k.position.copy(kw);if(o.h>.05){o.k.quaternion.copy(cam.quaternion);o.k.rotateZ(Math.sin(t*1.8+i)*.25)}else{o.k.rotation.set(-PI/2,0,0)}
  if(o.flyer&&o.on&&o.flyer.g.visible){o.flyer.armR.el.localToWorld(hw.set(0,-.17,0));o.line.visible=true;const pa=o.line.geometry.attributes.position;pa.setXYZ(0,hw.x,hw.y,hw.z);pa.setXYZ(1,kw.x,kw.y-.35,kw.z);pa.needsUpdate=true}else o.line.visible=false}));
 const SK=kiteOf(null,'#E8C65A','#BBA8DA',[-2.4,4.6,-6.0]);SK.on=false;SK.h=0;
 {const kp=new THREE.Mesh(new THREE.BoxGeometry(.7,.3,.9),new THREE.MeshBasicMaterial({visible:false}));kp.position.set(-2.4,.15,-6.0);W.add(kp);X.tap(kp,()=>kiteMe())}
 // 나비
 const flies=[[-2.0,-2.6],[2.4,3.0]].map((c,i)=>{const g=new THREE.Group();W.add(g);const wm=new THREE.MeshStandardMaterial({color:C(i?'#F3E3A0':'#FBFAF5'),side:THREE.DoubleSide});const w1=new THREE.Mesh(new THREE.CircleGeometry(.09,8),wm),w2=w1.clone();w1.position.x=.08;w2.position.x=-.08;const p1=new THREE.Group(),p2=new THREE.Group();p1.add(w1);p2.add(w2);g.add(p1,p2);mesh(G.cyl(.012,.012,.12),M('#2A2433'),0,0,0,g).rotation.x=PI/2;return {g,p1,p2,c}});
 X.tk.push((dt,t)=>flies.forEach((f,i)=>{f.g.position.set(f.c[0]+Math.sin(t*.6+i)*1.2,.9+Math.sin(t*1.7+i)*.3,f.c[1]+Math.sin(t*.9+i*2)*.8);f.g.rotation.y=t*.6+i;const fl=Math.sin(t*20+i)*.9;f.p1.rotation.z=fl;f.p2.rotation.z=-fl}));
 weather(X,'petal',170,['#F2D4DC','#F7E3E8','#EBC3CF','#FBFAF5'],10,.45,[-8,8,-12,10,0,6]);
 // V 포즈 (사진 찍을 때)
 X.vt=0;X.tk.push(()=>X.av.forEach(a=>{if(a.vUntil){if(X.t<a.vUntil)a.armOv=[0,.09,0,-2.1,.5,-1.6];else{a.vUntil=0;a.armOv=null}}}));
 const flash=(a,txt)=>{const p=a.headPos(.55);const o=label('cheers',txt||'찰칵!',()=>p,0);setTimeout(()=>{const i=LB.indexOf(o);if(i>=0)LB.splice(i,1);o.el.remove()},900)};
 // ---- 친구 놀이 ----
 const sitOn=(a,s,pose)=>{s.by=a;X.put(a,pose||'sitM',s.u,.03,s.v,s.y)};
 const matF=(a,i)=>{const s=SEATS[i],pz=i===1?'sitCup':'sitM';sitOn(a,s,pz);X.seqs.push(new Seq(a,[{d:2.5+Math.random()*4},
  {d:1.4,upd(p,e){if(pz==='sitCup'){const k=Math.sin(Math.min(1,p/.3)*PI/2)*(p>.7?Math.max(0,1-(p-.7)/.3):1);a.armOv=[.3,.14,0,-.95-k*.8,.05+k*.15,-1.35-k*.6]}else{const k=Math.abs(Math.sin(e*4));a.armOv=[.3,.14,0,-1.3-k*.5,.1,-1.7*k]}},end(){a.armOv=null}},
  {d:.01,start(){if(Math.random()<.7)emo(a,pk(E.mat));else a.poke=performance.now()/1000+.5}}],true))};
 const kiteF=(a)=>{X.put(a,'kite',2.7,0,-2.1);faceTo(a,1.4,-6.4);a.snap();const o=kiteOf(a,'#BBA8DA','#FBFAF5',[1.4,4.8,-6.4]);X.seqs.push(new Seq(a,[{d:4+Math.random()*4},{d:.01,start(){if(Math.random()<.6)emo(a,pk(E.kite))}}],true))};
 const photoF=(a)=>{X.put(a,'photo',-1.9,0,3.6);faceTo(a,MC0[0],MC0[1]);a.snap();X.seqs.push(new Seq(a,[{d:3.5+Math.random()*3},{d:.7,start(){emo(a,'하나 둘 셋');X.av.forEach(b=>{if(b!==a&&Math.hypot(b.g.position.x-MC0[0],b.g.position.z-MC0[1])<2)b.vUntil=X.t+1.6})}},{d:.01,start(){flash(a)}},{d:1}],true))};
 const strollF=(a,dir)=>{const pts=dir?PATH.slice().reverse():PATH.slice();X.put(a,'stand',pts[0][0],0,pts[0][1]);X.seqs.push(new Seq(a,[{walk:pts.slice(1)},{d:1.5,start(){if(Math.random()<.6)emo(a,pk(E.wander))}},{walk:pts.slice(0,-1).reverse()},{d:1.5}],true))};
 // ---- 내가 하는 것 ----
 function sitMe(after){const s=me&&X.meSt.seat?X.meSt.seat:X.freeSeat(SEATS,curUV(me));if(!s){toast('돗자리가 꽉 찼어');return}
  if(X.meSt.seat===s){if(after)X.meSeq=new Seq(me,after,false);return}
  X.meDo([X.walk([s.u+Math.sin(s.y)*-.1,s.v+Math.cos(s.y)*-.1]),{d:.01,start(){sitOn(me,s,'sitM');X.meRel=()=>{s.by=null};X.meSt.seat=s;if(!after){emo(me,'피크닉 좋다');X.coin('돗자리 피크닉')}}}].concat(after||[]))}
 function eatMe(what,say){sitMe([{d:1.6,upd(p,e){const k=Math.abs(Math.sin(e*4));me.armOv=[.3,.14,0,-1.3-k*.5,.1,-1.7*k]},end(){me.armOv=null}},{d:.01,start(){emo(me,say);X.coin(what)}}])}
 function kiteMe(){if(X.meSt.kite)return;X.meDo([X.walk([-2.1,-1.9]),{d:.01,start(){me.setPose('kite');faceTo(me,-2.4,-6);SK.flyer=me;SK.on=true;X.meSt.kite=1;X.meRel=()=>{SK.on=false;SK.flyer=null}}},{d:1.6},{d:.01,start(){emo(me,'높이 난다!');X.coin('연 날리기')}}])}
 function photoMe(){X.meDo([X.walk([-3.2,3.35]),{d:.01,start(){me.yawT=0;me.vUntil=X.t+2.2;emo(me,'브이~')}},{d:1.2},{d:.01,start(){flash(me);X.coin('벚꽃 인생샷')}}])}
 X.ground=(u,v)=>Math.abs(u)<5.2&&v>-5.5&&v<6.5;
 return {v0:-7.2,v1:8.8,hw:3.7,vf:1.6,me:[2.3,4.4],wander:[[-2.4,-1.0],[1.8,-2.2],[-3.0,.4],[2.4,1.6],[-1.4,4.6],[1.0,4.8],[0,6.6]],
  slots:['mat0','kite','mat1','photo','mat2','stroll','mat3','stroll2','mat4'],
  act:{mat0:a=>matF(a,0),mat1:a=>matF(a,1),mat2:a=>matF(a,2),mat3:a=>matF(a,3),mat4:a=>matF(a,4),kite:a=>kiteF(a),photo:a=>photoF(a),stroll:a=>strollF(a,0),stroll2:a=>strollF(a,1)}}},

/* ---------- 가을 단풍 피크닉 ---------- */
autumn(X){const W=X.W,M=X.M,E=X.E;
 groundMesh(X,'autumn');
 // 산책길 (리본)
 const PATH=[[-4.9,6.8],[-3.4,4.6],[-2.5,2.4],[-1.9,0],[-1.6,-2.2],[-.4,-3.8],[1.6,-4.6],[3.6,-4.3],[5.2,-5.4]];
 const curve=new THREE.CatmullRomCurve3(PATH.map(p=>new V3(p[0],0,p[1])));
 {const n=80,pos=[],idx=[];for(let i=0;i<=n;i++){const p=curve.getPointAt(i/n),tg=curve.getTangentAt(i/n),nx=-tg.z,nz=tg.x,w=.48+Math.sin(i*.7)*.04;pos.push(p.x+nx*w,.012,p.z+nz*w,p.x-nx*w,.012,p.z-nz*w);if(i<n){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();if(geo.attributes.normal.getY(0)<0){idx.reverse();geo.setIndex(idx);geo.computeVertexNormals()}
  const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:C('#D2BC93'),roughness:1,side:THREE.DoubleSide}));m.receiveShadow=true;W.add(m)}
 const WPTS=[];for(let i=0;i<=12;i++){const p=curve.getPointAt(i/12);WPTS.push([p.x,p.z])}
 [[-4.6,-2.2,1,'#C9573E'],[-2.9,-5.8,1.1,'#D9783F'],[.6,-6.6,1.05,'#E3A64A'],[3.8,-1.8,1,'#B8473A'],[4.7,2.2,.95,'#D9783F'],[3.6,5.6,1,'#E3A64A'],[-4.9,3.0,.85,'#C9573E'],[4.9,-6.2,.9,'#C9573E'],[-1.0,7.8,.95,'#E3A64A'],[2.4,8.0,1,'#C9573E'],[-3.6,8.6,.8,'#D9783F']].forEach(q=>maple(X,q[0],q[1],q[2],q[3]));
 // 벤치
 const bench=inst('benchCushion',3);bench.position.set(.7,0,-2.5);W.add(bench);const bY=SZ.benchCushion.y*SURF.benchCushion/AS;
 // 돗자리
 const MC0=[.6,1.4],gt=ctex(128,128,(x,w,h)=>{x.fillStyle='#F3EBDD';x.fillRect(0,0,w,h);x.fillStyle='rgba(205,160,90,.55)';for(let i=0;i<4;i++){x.fillRect(i*32,0,16,h);x.fillRect(0,i*32,w,16)}});gt.wrapS=gt.wrapT=THREE.RepeatWrapping;gt.repeat.set(3,2.3);
 const MAT=new THREE.Mesh(G.box(3.4,.03,2.6),new THREE.MeshStandardMaterial({map:gt,roughness:.95}));MAT.position.set(MC0[0],.015,MC0[1]);MAT.receiveShadow=true;W.add(MAT);X.tap(MAT,()=>sitMe());
 // 김밥
 const GB=new THREE.Group();GB.position.set(.2,.03,1.0);W.add(GB);mesh(G.box(.72,.03,.3,.01),M('#FBFAF5'),0,.015,0,GB);
 {const top=new THREE.MeshStandardMaterial({map:ctex(64,64,(x,w,h)=>{x.fillStyle='#2F2D2B';x.fillRect(0,0,w,h);x.fillStyle='#FBFAF5';x.beginPath();x.arc(32,32,27,0,7);x.fill();[['#E8C65A',22,30],['#E8924A',36,24],['#6aa86a',38,38],['#D9665B',26,40],['#8a5a3c',30,32]].forEach(q=>{x.fillStyle=q[0];x.fillRect(q[1]-3,q[2]-3,7,7)})}),roughness:.8}),side=M('#2F2D2B');
  for(let i=0;i<6;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.05,LOWP?10:16),[side,top,top]);m.position.set(-.27+i*.11,.06,0);m.rotation.x=-.35;m.castShadow=!NOSHAD;GB.add(m)}}
 X.tap(GB,()=>eatMe('김밥','김밥 최고'));
 // 군고구마
 const SP=new THREE.Group();SP.position.set(1.15,.03,.95);W.add(SP);{const f=mesh(G.box(.5,.01,.4,.004),mat('#D6DCE0',{metalness:.5,roughness:.35}),0,.006,0,SP);
  [[-.1,-.05,.3],[.1,.06,-.4]].forEach(q=>{const m=mesh(G.cap(.055,.16),M('#7A4A5A'),q[0],.06,q[1],SP);m.rotation.z=PI/2;m.rotation.y=q[2]});const hf=mesh(G.cap(.055,.06),M('#7A4A5A'),.05,.06,.14,SP);hf.rotation.z=PI/2;const y=mesh(G.cyl(.05,.05,.01),M('#E8B04A'),.14,.06,.14,SP);y.rotation.z=PI/2}
 X.tap(SP,()=>eatMe('군고구마','앗 뜨거! 호호'));
 // 보온병 + 컵 + 김
 const TH=new THREE.Group();TH.position.set(.7,.03,2.05);W.add(TH);mesh(G.cyl(.07,.07,.3),M('#8FA98A'),0,.15,0,TH);mesh(G.cyl(.075,.075,.07),M('#5F7F6A'),0,.33,0,TH);[[.18,.05],[.26,-.1]].forEach(p=>{mesh(G.cyl(.05,.04,.08),M('#FBFAF5'),p[0],.04,p[1],TH);mesh(G.cyl(.045,.045,.005),M('#C49A6C'),p[0],.079,p[1],TH)});X.tap(TH,()=>teaMe());
 {const st=[];for(let i=0;i<3;i++){const m=new THREE.Mesh(G.sph(.05),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,depthWrite:false}));W.add(m);st.push(m)}X.tk.push((dt,t)=>st.forEach((m,i)=>{const p=(t*.4+i/3)%1;m.position.set(.88+Math.sin(t*2+i)*.02,.12+p*.45,2.0);m.scale.setScalar(.6+p*1.2);m.material.opacity=(1-p)*.45}))}
 // 감 바구니
 {const pb=new THREE.Group();pb.position.set(1.35,.03,1.75);W.add(pb);mesh(G.cyl(.18,.14,.1),M('#C49A6C'),0,.05,0,pb);[[-.06,0],[.06,.03],[0,-.07]].forEach(p=>{mesh(G.sph(.07),M('#E8924A'),p[0],.14,p[1],pb);mesh(G.box(.05,.015,.05),M('#5F7F6A'),p[0],.205,p[1],pb)})}
 const SEATS=[[-.65,1.45,PI/2],[1.85,1.35,-PI/2],[.6,.35,0],[0,2.45,PI*.85],[1.25,2.45,-PI*.85]].map(q=>({u:q[0],v:q[1],y:q[2],by:null}));
 // 낙엽 더미
 const PILE=[-3.8,1.2],LP=new THREE.Group();LP.position.set(PILE[0],0,PILE[1]);W.add(LP);
 const lt=ctex(128,128,(x,w,h)=>{x.fillStyle='#D9783F';x.fillRect(0,0,w,h);let s=11;const r=()=>((s=(s*9301+49297)%233280)/233280);for(let i=0;i<90;i++){x.save();x.translate(r()*w,r()*h);x.rotate(r()*7);x.fillStyle=['#C9573E','#E3A64A','#B8473A','#E8924A'][i%4];x.beginPath();for(let j=0;j<10;j++){const a=-PI/2+j*PI/5,q=j%2?4:10;x.lineTo(Math.cos(a)*q,Math.sin(a)*q)}x.fill();x.restore()}});
 const mound=mesh(G.sph(.85,0,PI*2,0,PI/2),new THREE.MeshStandardMaterial({map:lt,roughness:1}),0,0,0,LP);mound.scale.y=.42;X.tap(LP,()=>jumpMe());
 const lburst=burst(X,'leaf',44,['#C9573E','#D9783F','#E3A64A','#B8473A'],13,3.2);
 const squash=()=>{mound.scale.y=.25;lburst.fire(PILE[0],.3,PILE[1],1.6,2.6)};X.tk.push(dt=>{mound.scale.y=Math.min(.42,mound.scale.y+dt*.15)});
 weather(X,'leaf',90,['#C9573E','#D9783F','#E3A64A','#B8473A'],12,.55,[-8,8,-12,10,0,6]);
 // ---- 친구 놀이 ----
 const sitOn=(a,s,pose)=>{s.by=a;X.put(a,pose||'sitM',s.u,.03,s.v,s.y)};
 const matF=(a,i)=>{const s=SEATS[i],pz=i===1||i===4?'sitCup':'sitM';sitOn(a,s,pz);X.seqs.push(new Seq(a,[{d:2.5+Math.random()*4},
  {d:1.4,upd(p,e){if(pz==='sitCup'){const k=Math.sin(Math.min(1,p/.3)*PI/2)*(p>.7?Math.max(0,1-(p-.7)/.3):1);a.armOv=[.3,.14,0,-.95-k*.8,.05+k*.15,-1.35-k*.6]}else{const k=Math.abs(Math.sin(e*4));a.armOv=[.3,.14,0,-1.3-k*.5,.1,-1.7*k]}},end(){a.armOv=null}},
  {d:.01,start(){if(Math.random()<.7)emo(a,pk(E.mat));else a.poke=performance.now()/1000+.5}}],true))};
 const RUN=[-2.5,2.3];
 const jumpSteps=(a)=>[{walk:()=>X.route(curUV(a),RUN)},{d:.5,start(){faceTo(a,PILE[0],PILE[1]);emo(a,'간다!')}},
  {walk:[-3.05,1.85]},
  {d:.7,start(){a.setPose('jump');faceTo(a,PILE[0],PILE[1])},upd(p){a.g.position.set(ssL(-3.05,PILE[0],p),Math.sin(p*PI)*.9-p*.12,ssL(1.85,PILE[1],p))}},
  {d:.01,start(){squash();emo(a,pk(E.jump))}},
  {d:1.7,start(){a.setPose('sitM');a.g.position.y=-.1}},
  {d:.3,start(){a.setPose('stand');a.g.position.y=0}}];
 const jumpF=(a)=>{X.put(a,'stand',RUN[0],0,RUN[1]);X.seqs.push(new Seq(a,[{d:1+Math.random()*2}].concat(jumpSteps(a),[{walk:RUN},{d:1.5}]),true))};
 const walkF=(a,dir)=>{const pts=dir?WPTS.slice().reverse():WPTS.slice();X.put(a,'stand',pts[0][0],0,pts[0][1]);X.seqs.push(new Seq(a,[{walk:pts.slice(1,7)},{d:1.4,start(){if(Math.random()<.7)emo(a,pk(E.walk))}},{walk:pts.slice(7)},{d:1.2},{walk:pts.slice(0,-1).reverse()},{d:1.2}],true))};
 const photoF=(a)=>{X.put(a,'photo',2.7,0,-.5);faceTo(a,3.8,-1.8);a.snap();X.seqs.push(new Seq(a,[{d:3.5+Math.random()*3},{d:.01,start(){emo(a,pk(E.photo))}}],true))};
 const benchF=(a,k)=>{X.put(a,'drinkC',.7+(k?.38:-.38),0,-2.5,0);a.setPose('drinkC',bY);a.snap();X.seqs.push(new Seq(a,[{d:4+Math.random()*4},{d:.01,start(){if(Math.random()<.6)emo(a,pk(E.bench))}}],true))};
 // ---- 내가 하는 것 ----
 function sitMe(after){const s=X.meSt.seat||X.freeSeat(SEATS,curUV(me));if(!s){toast('돗자리가 꽉 찼어');return}
  if(X.meSt.seat===s){if(after)X.meSeq=new Seq(me,after,false);return}
  X.meDo([X.walk([s.u,s.v]),{d:.01,start(){sitOn(me,s,'sitM');X.meRel=()=>{s.by=null};X.meSt.seat=s;if(!after){emo(me,'단풍 좋다');X.coin('단풍 피크닉')}}}].concat(after||[]))}
 function eatMe(what,say){sitMe([{d:1.6,upd(p,e){const k=Math.abs(Math.sin(e*4));me.armOv=[.3,.14,0,-1.3-k*.5,.1,-1.7*k]},end(){me.armOv=null}},{d:.01,start(){emo(me,say);X.coin(what)}}])}
 function teaMe(){sitMe([{d:.01,start(){me.setPose('sitCup')}},{d:1.4,upd(p){const k=Math.sin(Math.min(1,p/.3)*PI/2)*(p>.7?Math.max(0,1-(p-.7)/.3):1);me.armOv=[.3,.14,0,-.95-k*.8,.05+k*.15,-1.35-k*.6]},end(){me.armOv=null}},{d:.01,start(){emo(me,'따뜻하다');X.coin('따뜻한 차')}}])}
 function jumpMe(){X.meDo(jumpSteps(me).concat([{d:.01,start(){X.coin('낙엽 점프')}}]))}
 X.ground=(u,v)=>Math.abs(u)<5.2&&v>-5.5&&v<6.5;
 return {v0:-7.4,v1:8.8,hw:3.7,vf:1.6,uf:-.3,me:[2.6,4.2],wander:[[2.4,3.8],[-1.0,4.4],[3.0,.4],[-.6,-1.2],[1.6,5.0]],
  slots:['mat0','jump','walk','mat1','photo','bench','mat2','walk2','mat3','bench2','mat4'],
  act:{mat0:a=>matF(a,0),mat1:a=>matF(a,1),mat2:a=>matF(a,2),mat3:a=>matF(a,3),mat4:a=>matF(a,4),jump:a=>jumpF(a),walk:a=>walkF(a,0),walk2:a=>walkF(a,1),photo:a=>photoF(a),bench:a=>benchF(a,0),bench2:a=>benchF(a,1)}}}};

/* ---- 누르기 ---- */
function seasonTap(e,a){const X=SSN;if(!X)return;
 if(a){if(a===me){me.poke=performance.now()/1000+1;emo(me,SEASONS[X.k].me)}else if(a.fid&&FRM[a.fid]&&(PV!=='me'||outPeople('me').indexOf(a.fid)>=0))friendSheet(a.fid);else if(a.pid&&PPL[a.pid]){a.poke=performance.now()/1000+.8;toast(PPL[a.pid].name)}return}
 const h=ray.intersectObjects(X.taps,true)[0];if(h){let o=h.object;while(o&&!o.userData.tap)o=o.parent;if(o){closeSheet();if(PV!=='me'){toast('내 나들이에서만 할 수 있어');return}o.userData.tap();return}}
 closeSheet();
 // 빈 땅: 걸어가기
 if(PV==='me'&&me&&X.ground){const p=planeHit('y',0);if(p){const q=X.W.worldToLocal(p.clone());if(X.ground(q.x,q.z))X.meDo([X.walk([q.x,q.z])])}}}

/* ---- 계절 고르기 카드 ---- */
function seasonPicker(){const cur=SSN?SSN.k:null,real=realSeason(),s=sheet();head(s,'어디로 나들이 갈까?','지금은 '+SEASONS[real].short);
 const gr=el('div','ssgrid');SSK.forEach(k=>{const S=SEASONS[k],c=el('button','sscard ss-'+k+(k===cur?' on':''),null,()=>{closeSheet();if(k!==cur||view!=='season')go('season',k)});
  {const ic=el('i','ic');ic.innerHTML=(typeof ICO!=='undefined'&&ICO[k])||S.ic;c.appendChild(ic)}if(k===real)c.appendChild(el('i','bdg','지금 계절'));c.appendChild(el('b',null,S.n));c.appendChild(el('span',null,S.sub));
  const here=outPeople(PV).filter(id=>WHERE[id]===k);if(here.length)c.appendChild(el('em','who',ssNames(here,PV)+' 나들이 중'));gr.appendChild(c)});
 s.appendChild(gr);s.appendChild(el('div','sub ssnote','친구들이랑 같이 노는 곳 · 장소는 내가 골라 (위치는 안 모아) · 놀이 하나 끝내면 +'+ECO.outing+' 코인, 하루 '+ECO.outMax+'번'))}

/* ================= 코인으로만 하는 랜덤 (건우 11/22 추가 요청) =================
   현금 결제 없음 (PAID_GACHA=false 그대로). 모든 확률은 아래 LUCK 한 곳에 모음 → luckSheet() "확률 보기" 가 이 표를 그대로 보여줌.
   1) 펫 캡슐: 펫 꾸밈(희귀 털색·무지개 꼬리·별무늬·리본·선글라스·왕관 등) 뽑기. 등급 일반/레어/전설, 천장, 겹치면 일부 환급. 연출은 gachaShow() 재사용.
   2) 도감: 펫 꾸밈 · 방 뽑기 · 황금 작물 · 나들이 보물. 모은 건 그림, 안 모은 건 실루엣. 세트 다 모으면 코인 또는 칭호.
   3) 럭키 룰렛: 하루 1번 무료 (코인 · 행운 씨앗 · 뽑기권).
   4) 황금 작물: 수확할 때 낮은 확률로 황금 → 코인 3배.
   5) 나들이 숨은 보물: 계절 장소마다 하루 3곳 반짝임 → 누르면 코인/뽑기권/씨앗/그 계절 보물.
   콘솔: APP.luck('pet'|'dex'|'roulette'|'prob') */
const LUCK={
 pet:{cost:60,dupBack:25,pity:20,/* 코인 캡슐 20번째 안에 레어 이상 확정 */
  pool:[{id:'p_ribbon',n:'라벤더 리본',r:'일반',p:16,acc:'ribbon'},{id:'p_scarf',n:'체크 스카프',r:'일반',p:16,acc:'scarf'},{id:'p_bell',n:'방울 목걸이',r:'일반',p:15,acc:'bell'},{id:'p_flower',n:'꽃 화관',r:'일반',p:15,acc:'flower'},
   {id:'p_gold',n:'크림 골드 털',r:'레어',p:9,fur:['#ecd39a','#d9b66a']},{id:'p_lav',n:'라벤더 털',r:'레어',p:9,fur:['#d9cdea','#bba8da']},{id:'p_sun',n:'선글라스',r:'레어',p:10,acc:'sun'},
   {id:'p_rainbow',n:'무지개 꼬리',r:'전설',p:4,tail:1},{id:'p_star',n:'별무늬 털',r:'전설',p:4,star:1},{id:'p_crown',n:'펫 왕관',r:'전설',p:2,acc:'crown'}]},
 roulette:[{k:'c10',n:'10 코인',p:40,coin:10},{k:'c20',n:'20 코인',p:22,coin:20},{k:'c50',n:'50 코인',p:6,coin:50},{k:'seed',n:'행운 씨앗 1개',p:20,seed:1},{k:'tix',n:'뽑기권 1장',p:12,tix:1}],
 golden:{p:5,mul:3},/* 수확할 때 5% 황금, 코인 3배 */
 treasure:{perDay:3,pool:[{k:'c5',n:'5 코인',p:40,coin:5},{k:'c15',n:'15 코인',p:25,coin:15},{k:'item',n:'그 계절 보물',p:20},{k:'seed',n:'행운 씨앗 1개',p:10,seed:1},{k:'tix',n:'뽑기권 1장',p:5,tix:1}]},
 seedHours:1/* 행운 씨앗 = 아무 작물이나 1시간 만에 다 익음 */};
const PCI=LUCK.pet.pool,PCIM={};PCI.forEach(x=>{PCIM[x.id]=x;x.t='pet'});
const TRS={winter:{id:'t_gift',n:'눈 속 선물',ic:'🎁'},summer:{id:'t_shell',n:'수영장 바닥 조개',ic:'🐚'},spring:{id:'t_clover',n:'행운 클로버',ic:'🍀'},autumn:{id:'t_acorn',n:'도토리',ic:'🌰'}};
const DEXSETS=[
 {id:'s_pet1',n:'펫 꾸밈 일반 4종',ids:PCI.filter(x=>x.r==='일반').map(x=>x.id),coin:40},
 {id:'s_pet2',n:'펫 꾸밈 레어 3종',ids:PCI.filter(x=>x.r==='레어').map(x=>x.id),title:'반짝 집사'},
 {id:'s_pet3',n:'펫 꾸밈 전설 3종',ids:PCI.filter(x=>x.r==='전설').map(x=>x.id),coin:200,title:'전설의 집사'},
 {id:'s_room',n:'방 뽑기 '+GI.length+'종',ids:GI.map(g=>g.id),coin:100},
 {id:'s_gold',n:'황금 작물 5종',ids:Object.keys(CROPS).map(k=>'g_'+k),title:'황금 농부'},
 {id:'s_trs',n:'나들이 보물 4종',ids:SSK.map(k=>TRS[k].id),coin:60,title:'보물 사냥꾼'}];
function luckOf(){eco();ST.tix=ST.tix||0;ST.seeds=ST.seeds||0;ST.ppity=ST.ppity||0;ST.titles=ST.titles||[];ST.setc=ST.setc||{};ST.dex=ST.dex||{};return ST}
const owned=id=>{luckOf();return !!(ST.inv[id]||ST.dex[id])};
function pickP(list){const tot=list.reduce((a,x)=>a+x.p,0);let r=Math.random()*tot;for(const x of list){r-=x.p;if(r<=0)return x}return list[list.length-1]}
function grantR(x,why){luckOf();if(x.coin){ST.coin+=x.coin}if(x.seed)ST.seeds+=x.seed;if(x.tix)ST.tix+=x.tix;save();const c=$('#coinpill b');if(c)c.textContent=ST.coin}

/* ---- 펫 꾸밈 모양 (petMesh 가 부름) ---- */
function petDeco(g,t,v,head,tail,body){const X=PCIM[v];if(!X)return;const dog=t==='dog';
 const hy=dog?.15:.12,hz=dog?0:0;
 if(X.acc==='ribbon'){const m=mat('#BBA8DA');[-1,1].forEach(s=>{const b=mesh(new THREE.ConeGeometry(.045,.08,4),m,s*.045,hy+.02,-.03,head);b.rotation.z=s*PI/2});mesh(G.sph(.022),m,0,hy+.02,-.03,head)}
 else if(X.acc==='scarf'){const m=new THREE.MeshStandardMaterial({map:patTex('#c9463d','check',1),roughness:.9});const r=mesh(G.tor(.11,.035),m,0,-.1,-.02,head);r.rotation.x=PI/2;mesh(G.box(.06,.1,.02,.01),m,.05,-.17,.08,head)}
 else if(X.acc==='bell'){const r=mesh(G.tor(.1,.018),mat('#7aa7c7'),0,-.11,-.02,head);r.rotation.x=PI/2;mesh(G.sph(.03),mat('#e8c65a',{metalness:.5,roughness:.3}),0,-.14,.1,head)}
 else if(X.acc==='flower'){const r=mesh(G.tor(.1,.015),mat('#8fa98a'),0,hy-.01,0,head);r.rotation.x=PI/2;for(let i=0;i<6;i++){const a=i/6*PI*2;mesh(G.sph(.028),mat(['#fbfaf5','#e8c65a','#BBA8DA'][i%3]),Math.cos(a)*.1,hy,Math.sin(a)*.1,head)}}
 else if(X.acc==='sun'){const m=mat('#2A2433',{roughness:.3});[-1,1].forEach(s=>{const l=mesh(G.cyl(.035,.035,.015),m,s*.055,.03,dog?.15:.13,head);l.rotation.x=PI/2});mesh(G.box(.05,.01,.01),m,0,.035,dog?.15:.13,head)}
 else if(X.acc==='crown'){const gold=mat('#e2b84b',{roughness:.35,metalness:.4});const r=mesh(G.cyl(.07,.075,.05,true),gold,0,hy+.03,0,head);r.material.side=THREE.DoubleSide;for(let i=0;i<5;i++){const a=i/5*PI*2;mesh(new THREE.ConeGeometry(.018,.045,6),gold,Math.sin(a)*.07,hy+.07,Math.cos(a)*.07,head)}}
 if(X.tail){const RB=['#e9a7a0','#e8c65a','#a7c4a0','#7aa7c7','#bba8da'];let i=0;tail.traverse(o=>{if(o.isMesh){o.material=mat(RB[i%5]);i++}});if(i<3)for(let k=0;k<4;k++)mesh(G.sph(.03),mat(RB[k]),0,.05+k*.05,-.05-k*.02,tail)}
 if(X.star){const sm=mat('#e8c65a',{emissive:C('#e8c65a'),emissiveIntensity:.25});[[.1,.36,.05],[-.09,.33,-.08],[.02,.4,-.15],[-.11,.3,.12]].forEach(q=>{const s=mesh(new THREE.OctahedronGeometry(.03,0),sm,q[0],dog?q[1]:q[1]-.06,q[2],body);s.scale.set(1,1,.4)})}}
const PCTH={};
function petItemImg(id){if(PCTH[id])return PCTH[id];const t=id==='p_scarf'||id==='p_rainbow'?'cat':'dog',b=t==='dog'?'maltese':'korshort';try{return PCTH[id]=thumb(petMesh(t,b,0,id),'front')}catch(e){return ''}}

/* ---- 1) 펫 캡슐 ---- */
function petRoll(){luckOf();ST.ppity++;let pool=PCI;if(ST.ppity>=LUCK.pet.pity)pool=PCI.filter(x=>x.r!=='일반');const g=pickP(pool);if(g.r!=='일반')ST.ppity=0;
 const dup=!!ST.inv[g.id];if(dup)ST.coin+=LUCK.pet.dupBack;else ST.inv[g.id]=1;save();return {g,dup,dupTxt:'이미 있어 · +'+LUCK.pet.dupBack+' 코인 돌려받음',cost:LUCK.pet.cost,again:()=>petRun()}}
function petRun(useTix){luckOf();if(useTix&&ST.tix>0)ST.tix--;else{if(ST.coin<LUCK.pet.cost){toast('코인이 모자라 · 룰렛·수확·나들이로 모여');return}ST.coin-=LUCK.pet.cost}
 const o=petRoll();closeSheet();gachaShow(o,()=>{chrome();if(ST.room.pet&&!o.dup)toast('반려동물 시트에서 '+o.g.n+' 입혀봐')})}
function petCapsuleSheet(s,box){luckOf();
 box.appendChild(el('div','sub','펫 꾸밈 10종 · 코인 '+LUCK.pet.cost+' 또는 뽑기권 1장 · 겹치면 '+LUCK.pet.dupBack+' 코인 돌려받음'));
 const pr=el('div','gprob');PCI.forEach(g=>{const r=el('div','gp');r.appendChild(el('span','gr r'+({일반:1,레어:2,전설:3}[g.r]),g.r));r.appendChild(el('b',null,g.n+(ST.inv[g.id]?' · 있음':'')));r.appendChild(el('i',null,g.p+'%'));pr.appendChild(r)});box.appendChild(pr);
 const left=LUCK.pet.pity-ST.ppity;box.appendChild(el('div','sub','천장: '+LUCK.pet.pity+'번 안에 레어 이상 확정 · 지금 '+ST.ppity+'번째 (레어까지 최대 '+left+'번)'));
 box.appendChild(probLink());
 const r=el('div','row');r.appendChild(el('button','btn'+(ST.tix?'':' dim'),'뽑기권 쓰기 · '+ST.tix+'장',()=>{if(!ST.tix){toast('뽑기권이 없어 · 룰렛이나 나들이 보물에서 나와');return}petRun(true)}));r.appendChild(el('button','btn k','펫 캡슐 · '+LUCK.pet.cost+' 코인',()=>petRun(false)));box.appendChild(r)}

/* ---- 2) 도감 ---- */
function dexEntries(){return [
 {sec:'펫 꾸밈',list:PCI.map(x=>({id:x.id,n:x.n,r:x.r,img:()=>petItemImg(x.id)}))},
 {sec:'방 뽑기',list:GI.map(g=>({id:g.id,n:g.n,r:g.r,img:()=>gItemImg(g)}))},
 {sec:'황금 작물',list:Object.keys(CROPS).map(k=>({id:'g_'+k,n:'황금 '+CROPS[k].n,ic:'🌟',col:'#e8c65a',img:()=>cropImg(k)}))},
 {sec:'나들이 보물',list:SSK.map(k=>({id:TRS[k].id,n:TRS[k].n,ic:TRS[k].ic}))}]}
const CRTH={};function cropImg(k){if(CRTH[k])return CRTH[k];try{const g=plantMesh(k,3);g.traverse(o=>{if(o.isMesh&&o.material&&o.material.color){const c=o.material.color.clone();o.material=o.material.clone();o.material.color.copy(c.lerp(C('#e8c65a'),.75));o.material.metalness=.35;o.material.roughness=.35}});return CRTH[k]=thumb(g)}catch(e){return ''}}
function dexSheet(s,box){luckOf();const all=dexEntries(),tot=all.reduce((a,x)=>a+x.list.length,0),got=all.reduce((a,x)=>a+x.list.filter(e=>owned(e.id)).length,0);
 box.appendChild(el('div','sub','모은 것 '+got+' / '+tot+(ST.titles.length?' · 칭호: '+ST.titles.join(', '):' · 세트를 다 모으면 코인이나 칭호')));
 all.forEach(sec=>{box.appendChild(el('div','dexh',sec.sec+' '+sec.list.filter(e=>owned(e.id)).length+'/'+sec.list.length));const g=el('div','grid dexg');
  sec.list.forEach(e=>{const has_=owned(e.id),c=el('div','cell dex'+(has_?'':' no'));let im=e.img?e.img():'';if(im){const i=el('img');i.src=im;c.appendChild(i)}else c.appendChild(el('i','dic',e.ic||'?'));if(e.r)c.appendChild(el('em','dr r'+({일반:1,레어:2,전설:3}[e.r]),e.r));c.appendChild(el('span',null,has_?e.n:'???'));g.appendChild(c)});box.appendChild(g)});
 box.appendChild(el('div','dexh','세트 보상'));DEXSETS.forEach(S=>{const n=S.ids.filter(owned).length,done=n===S.ids.length,cl=!!ST.setc[S.id],r=el('div','srow');
  const t=el('div','stx');t.appendChild(el('b',null,S.n+' · '+n+'/'+S.ids.length));t.appendChild(el('span',null,(S.coin?S.coin+' 코인':'')+(S.coin&&S.title?' + ':'')+(S.title?'칭호 "'+S.title+'"':'')));r.appendChild(t);
  r.appendChild(el('button','sbtn'+(done&&!cl?' k':''),cl?'받았어':done?'보상 받기':'모으는 중',()=>{if(!done||cl)return;ST.setc[S.id]=1;if(S.coin)ST.coin+=S.coin;if(S.title&&ST.titles.indexOf(S.title)<0)ST.titles.push(S.title);save();toast(S.n+' 완성! '+(S.coin?'+'+S.coin+' 코인 ':'')+(S.title?'칭호 "'+S.title+'"':''));shopSheet('dex')}));box.appendChild(r)});
 box.appendChild(probLink())}

/* ---- 3) 럭키 룰렛 (하루 1번 무료) ---- */
function rouletteSheet(s,box){luckOf();const k=dkey(),done=ST.roul===k,L=LUCK.roulette,tot=L.reduce((a,x)=>a+x.p,0);
 const cols=['#E5DDF1','#F3E3C3','#BBA8DA','#DCE8C8','#CBE5EA'];let acc=0;const stops=L.map((x,i)=>{const a0=acc/tot*360;acc+=x.p;return cols[i%5]+' '+a0.toFixed(1)+'deg '+(acc/tot*360).toFixed(1)+'deg'}).join(',');
 const wrap=el('div','rlw'),wh=el('div','rlwheel');wh.style.background='conic-gradient('+stops+')';acc=0;
 L.forEach(x=>{const mid=(acc+x.p/2)/tot*360;acc+=x.p;const lb=el('span','rll',x.n);lb.style.transform='rotate('+mid+'deg) translateY(-82px)';wh.appendChild(lb)});
 wrap.appendChild(wh);wrap.appendChild(el('i','rlpin'));wrap.appendChild(el('b','rlhub',done?'내일 또':'GO'));box.appendChild(wrap);
 const pr=el('div','gprob');L.forEach(x=>{const r=el('div','gp');r.appendChild(el('b',null,x.n));r.appendChild(el('i',null,x.p+'%'));pr.appendChild(r)});box.appendChild(pr);box.appendChild(probLink());
 const r=el('div','row');const btn=el('button','btn k',done?'오늘은 이미 돌렸어':'무료로 돌리기 (하루 1번)',()=>{if(ST.roul===dkey()){toast('내일 또 돌릴 수 있어');return}
  ST.roul=dkey();const x=pickP(L);{const cp=$('#coinpill b'),ct=cp?cp.textContent:null;grantR(x);if(cp&&ct!=null)cp.textContent=ct}let a0=0;for(const y of L){if(y===x)break;a0+=y.p}const mid=(a0+x.p/2)/tot*360,rot=360*5+(360-mid);wh.style.transition='transform 3.2s cubic-bezier(.15,.85,.2,1)';wh.style.transform='rotate('+rot+'deg)';btn.disabled=true;
  setTimeout(()=>{toast('럭키 룰렛: '+x.n+'!');const c=$('#coinpill b');if(c)c.textContent=ST.coin;wrap.querySelector('.rlhub').textContent=x.n.split(' ')[0];btn.textContent=x.n+' 받았어 · 내일 또';try{const f=box.querySelector('.rlft');if(f)f.textContent=rlft()}catch(e){}},3300)});
 r.appendChild(btn);box.appendChild(r);{const hb=wrap.querySelector('.rlhub');if(hb){hb.style.cursor='pointer';hb.onclick=()=>{if(!btn.disabled)btn.click()}}}
 const rlft=()=>'행운 씨앗: 텃밭 빈 칸에 심으면 '+LUCK.seedHours+'시간 만에 다 익음 · 뽑기권: 방 뽑기·펫 캡슐 1번 무료 · 지금 씨앗 '+ST.seeds+' · 뽑기권 '+ST.tix;box.appendChild(el('div','sub rlft',rlft()))}

/* ---- 확률 보기 (전부 한 화면) ---- */
function probLink(){const b=el('button','plink','확률 보기 ›',()=>luckSheet());return b}
function luckSheet(){luckOf();const s=sheet();head(s,'확률 보기','모든 랜덤은 코인으로만 · 현금 결제 없음');const box=el('div','shop');
 const tbl=(title,list,fmt)=>{box.appendChild(el('div','dexh',title));const pr=el('div','gprob');list.forEach(x=>{const r=el('div','gp');if(x.r)r.appendChild(el('span','gr r'+({일반:1,레어:2,전설:3}[x.r]),x.r));r.appendChild(el('b',null,x.n));r.appendChild(el('i',null,(fmt?fmt(x):ppPct(list,x))+'%'));pr.appendChild(r)});box.appendChild(pr)};
 tbl('방 뽑기 · '+ECO.gachaCoin+' 코인 (겹치면 +'+ECO.dup+')',GI);
 tbl('펫 캡슐 · '+LUCK.pet.cost+' 코인 (겹치면 +'+LUCK.pet.dupBack+', '+LUCK.pet.pity+'번 안에 레어 이상)',PCI);
 tbl('럭키 룰렛 · 하루 1번 무료',LUCK.roulette);
 tbl('텃밭 수확',[{n:'황금 작물 (코인 '+LUCK.golden.mul+'배)',p:LUCK.golden.p},{n:'보통 작물',p:100-LUCK.golden.p}]);
 tbl('나들이 숨은 보물 · 장소마다 하루 '+LUCK.treasure.perDay+'곳',LUCK.treasure.pool.map(x=>x.k==='item'?Object.assign({},x,{n:'그 계절 보물 (선물·조개·클로버·도토리)'}):x));
 s.appendChild(box);const r=el('div','row');r.appendChild(el('button','btn','닫기',closeSheet));s.appendChild(r)}

/* ---- 4) 황금 작물: gardenSheet 수확 버튼이 부름 ---- */
function harvestLuck(c){luckOf();const gold=Math.random()*100<LUCK.golden.p,v=CROPS[c].v*(gold?LUCK.golden.mul:1);if(gold){ST.dex['g_'+c]=(ST.dex['g_'+c]||0)+1;save()}return {gold,v}}
function luckySeed(gd,i){luckOf();if(ST.seeds<=0)return;ST.seeds--;const ks=Object.keys(CROPS),c=ks[(Math.random()*ks.length)|0];gd.plots[i]={c,t0:now()-(ripeT(c)-LUCK.seedHours*3600)/GROWX,lucky:1};save()}

/* ---- 5) 나들이 숨은 보물 ---- */
const TSPOT={winter:[[-2.6,3.6],[3.0,5.2],[-.4,-.6],[4.4,1.0],[-3.8,4.8],[1.6,5.8]],summer:[[-1.8,-2.4],[1.2,.4],[-.6,1.6],[-3.9,-1.6],[3.7,4.0],[.4,-1.0]],
 spring:[[-3.0,-.8],[3.8,4.6],[-1.4,4.2],[1.6,-2.4],[-4.0,3.2],[4.0,.4]],autumn:[[-3.4,1.6],[3.2,4.6],[-1.2,-1.0],[2.8,-2.4],[-4.2,4.6],[1.2,5.6]]};
function seasonTreasure(X,k){if(!TSPOT[k])return;luckOf();const d=dkey();if(!ST.trs||ST.trs.d!==d)ST.trs={d,got:{}};const got=ST.trs.got[k]=ST.trs.got[k]||[];
 let h=0;for(const ch of d+k)h=(h*31+ch.charCodeAt(0))%9973;const idx=[];const P=TSPOT[k];while(idx.length<LUCK.treasure.perDay){h=(h*7919+13)%9973;const i=h%P.length;if(idx.indexOf(i)<0)idx.push(i)}
 const spots=[];const sp=mkPts(idx.length*6,'spark',12,{add:true});X.W.add(sp.p);
 idx.forEach((i,n)=>{const q=P[i],y=(k==='summer'&&q[0]>-2.8&&q[0]<2.8&&q[1]>-3.2&&q[1]<2.2)?-.86:0,g=new THREE.Group();g.position.set(q[0],y,q[1]);X.W.add(g);
  if(k==='winter'){mesh(G.sph(.22,0,PI*2,0,PI/2),X.M('#FBFCFE'),0,0,0,g).scale.y=.5;mesh(G.box(.14,.12,.14,.02),X.M('#BBA8DA'),.06,.1,0,g);mesh(G.box(.15,.02,.03),X.M('#e8c65a'),.06,.16,0,g)}
  else if(k==='summer'){const s=mesh(G.sph(.1,0,PI*2,0,PI/2),X.M('#F3D6C8'),0,0,0,g);s.scale.set(1,.5,1.1)}
  else if(k==='spring'){[0,1,2,3].forEach(j=>{const a=j*PI/2;mesh(G.sph(.05),X.M('#6aa86a'),Math.cos(a)*.05,.05,Math.sin(a)*.05,g).scale.y=.4})}
  else{mesh(G.sph(.08),X.M('#a8703f'),0,.08,0,g);mesh(G.sph(.075,0,PI*2,0,PI/2),X.M('#6f4a2d'),0,.1,0,g)}
  const hit=new THREE.Mesh(new THREE.BoxGeometry(.7,.6,.7),new THREE.MeshBasicMaterial({visible:false}));hit.position.y=.3;g.add(hit);
  const S={g,q,y,i,done:got.indexOf(i)>=0,n};g.visible=!S.done;spots.push(S);
  X.tap(g,()=>{if(S.done)return;if(k==='summer'&&y<0){const R=X.R,c=[[R[0],q[1]],[R[1],q[1]],[q[0],R[2]],[q[0],R[3]]],dd=[q[0]-R[0],R[1]-q[0],q[1]-R[2],R[3]-q[1]],e=c[dd.indexOf(Math.min(...dd))];X.meDo([X.walk(e),{d:.01,start(){faceTo(me,q[0],q[1]);me.setPose('kneel')}},{d:.6},{d:.01,start(){openT(S)}}]);return}
   X.meDo([X.walk([q[0]+.45,q[1]+.35]),{d:.01,start(){me.setPose('kneel');faceTo(me,q[0],q[1])}},{d:.6},{d:.01,start(){openT(S)}}])})});
 function openT(S){if(S.done)return;S.done=true;S.g.visible=false;got.push(S.i);save();const x=pickP(LUCK.treasure.pool);let msg;
  if(x.k==='item'){const T=TRS[k];const dup=!!ST.dex[T.id];ST.dex[T.id]=(ST.dex[T.id]||0)+1;if(dup){ST.coin+=10;msg=T.ic+' '+T.n+' (또 찾음 +10 코인)'}else msg=T.ic+' '+T.n+' 도감에 들어갔어!'}
  else{grantR(x);msg=TRS[k].ic+' 숨은 보물: '+x.n}save();const c=$('#coinpill b');if(c)c.textContent=ST.coin;if(me)emo(me,'찾았다!');toast(msg+' · 오늘 '+got.length+'/'+LUCK.treasure.perDay)}
 X.tk.push((dt,t)=>{spots.forEach((S,n)=>{for(let j=0;j<6;j++){const o=(n*6+j)*3,a=t*1.4+j*1.05+n;if(S.done){sp.pos[o+1]=-50;continue}sp.pos[o]=S.q[0]+Math.cos(a)*.22;sp.pos[o+1]=S.y+.15+((t*.6+j/6)%1)*.5;sp.pos[o+2]=S.q[1]+Math.sin(a)*.22;const b=Math.pow(Math.max(0,Math.sin(t*3+j)),2);sp.col[o]=sp.col[o+1]=b;sp.col[o+2]=b*.7}});sp.dirty();sp.cdirty()});
 X.tleft=()=>spots.filter(s=>!s.done).length}

/* ================= 새 광장 (건우 11/22 추가 요청 3-B) =================
   예전 광장(친구들이 가게에서 뭐 하는지) = 화면 이름 "골목" (코드 view 이름은 'sq' 그대로).
   새 광장 = view 'hub'. 넓은 마당에서 나·친구 아바타가 돌아다님. 빈 땅 누르면 걸어감, 아래 감정표현 4개 (점프·손 흔들기·하트·춤).
   가장자리 입구: 나들이 문(계절 카드 → 4곳) · 뽑기 가게(방 뽑기[예전 골목 뽑기통]·펫 캡슐·도감·룰렛) · 놀이 구역(콩 줍기 30초) · 아파트 입구 · 골목 가는 길 표지판.
   장면 틀은 나들이(season.js buildSeason)를 그대로 씀: SEASONS.hub / SEMO.hub / SBUILD.hub. 콘솔 APP.go('hub'), APP.bean() */
SEASONS.hub={n:'광장',s:'광장',short:'광장',ic:'',sub:'',ground:'#F4ECD6',m:[],me:'안녕!',hint:'빈 땅을 누르면 걸어가 · 이름표 붙은 곳을 눌러봐 · 친구는 꾹 누르면 밀기'};
SEMO.hub={wander:['안녕!','♪','뭐해?','심심해','나들이 갈래?','콩 줍기 하자']};
LUCK.bean={gold:10,goldPts:5,sec:30,coinPer:2,coinMax:30,dayMax:60};/* 콩 줍기: 황금콩 10% (5점), 2점 = 1 코인, 한 판 최대 30, 하루 60 */
/* 재승 11/22: 광장 넓이·사물 간격 배율 (1 = 건우 원래). 조형물·가게 크기는 그대로, 위치만 벌어짐 */
const HS=1.4;
SBUILD.hub=function(X){const W=X.W,M=X.M;
 groundMesh(X,'hub');
 // 가운데: 콩 꼬투리 조형물
 {const g=new THREE.Group();g.position.set(0,0,-.4);W.add(g);mesh(G.cyl(1.25,1.35,.3),M('#E5DDF1'),0,.15,0,g);mesh(G.cyl(1.05,1.05,.04),M('#F6F2FA'),0,.31,0,g);
  const pod=mesh(G.cap(.42,1.3),M('#8FA98A'),0,.85,0,g);pod.rotation.z=PI/2;pod.scale.z=.62;pod.rotation.y=.35;
  [-.45,0,.45].forEach((x,i)=>mesh(G.sph(.27),M('#B7D3A8'),Math.cos(.35)*x,1.12,-Math.sin(.35)*x,g));
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.3),new THREE.MeshBasicMaterial({map:signT('PeaPod 광장','#2A2433','#FBFAF5',320)}));sg.position.set(0,.2,1.33);g.add(sg);
  X.tk.push((dt,t)=>{pod.position.y=.85+Math.sin(t*1.5)*.03})}
 // 벤치 · 등 · 화분 · 나무
 [[-1.9,1.4,PI/2],[1.9,1.4,-PI/2]].forEach(q=>{const b=inst('benchCushion',8);b.position.set(q[0]*HS,0,q[1]*HS);b.rotation.y=q[2];W.add(b)});
 [[-2.2,-2.4],[2.2,-2.4],[-2.4,3.6],[2.4,3.6]].forEach(p=>{const o=inst('lampRoundFloor');o.position.set(p[0]*HS,0,p[1]*HS);W.add(o)});
 [[-4.6,-1.6],[4.7,-1.8],[-4.7,4.4],[4.6,4.6],[-1.4,-5.6],[1.4,-5.6]].forEach((p,i)=>{const t=new THREE.Group();t.position.set(p[0]*HS,0,p[1]*HS);W.add(t);seg(new V3(0,0,0),new V3(0,.9,0),.08,M('#8A6A55'),t);[[0,1.25,0,.55],[-.3,1.05,.15,.38],[.3,1.0,-.1,.4]].forEach(c=>mesh(new THREE.IcosahedronGeometry(c[3],1),M(i%2?'#A7C4A0':'#8FA98A'),c[0],c[1],c[2],t));if(i%2===0)for(let k=0;k<5;k++)mesh(G.sph(.05),M('#BBA8DA'),Math.cos(k*1.3)*.45,1.1+Math.sin(k)*.25,Math.sin(k*1.3)*.45,t)});
 const lbl=(txt,u,y,v)=>label('zone',txt,()=>W.localToWorld(new V3(u,y,v)),0);
 // 나들이 문 (계절 4색 아치)
 {const g=new THREE.Group();g.position.set(-3.0*HS,0,-4.5*HS);W.add(g);[-.85,.85].forEach(x=>mesh(G.box(.22,1.9,.22,.05),M('#FBFAF5'),x,.95,0,g));
  ['#D9783F','#F2D4DC','#9CC6D9','#DCE4EF'].forEach((c,i)=>{const a=mesh(G.tor(.85,.12,PI/4),M(c),0,1.9,0,g);a.rotation.z=i*PI/4});
  const pt=new THREE.Mesh(new THREE.PlaneGeometry(1.48,1.85),new THREE.MeshBasicMaterial({transparent:true,opacity:.85,map:ctex(64,128,(x,w,h)=>{const gr=x.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#DCE4EF');gr.addColorStop(.35,'#CBE5EA');gr.addColorStop(.65,'#F2E4E8');gr.addColorStop(1,'#F1DFC6');x.fillStyle=gr;x.fillRect(0,0,w,h)})}));pt.position.set(0,.93,-.02);g.add(pt);
  X.tap(g,()=>X.meDo([X.walk([-3.0*HS,-4.5*HS+.9]),{d:.01,start(){if(ppBusy())return;me.yawT=PI;seasonPicker()}}]));lbl('나들이 문',-3.0*HS,2.9,-4.5*HS);
  const sp=mkPts(16,'spark',10,{add:true});g.add(sp.p);X.tk.push((dt,t)=>{for(let i=0;i<16;i++){const a=t*.8+i*.39;sp.pos[i*3]=Math.cos(a)*.6;sp.pos[i*3+1]=.9+Math.sin(a*1.3)*.75;sp.pos[i*3+2]=.05;const b=Math.max(0,Math.sin(t*2+i));sp.col[i*3]=sp.col[i*3+1]=sp.col[i*3+2]=b}sp.dirty();sp.cdirty()})}
 // 뽑기 가게
 {const g=new THREE.Group();g.position.set(3.0*HS,0,-4.6*HS);W.add(g);mesh(G.box(2.0,1.1,1.0,.05),M('#FBFAF5'),0,.55,0,g);for(let i=0;i<8;i++)mesh(G.box(.26,.05,1.2),M(i%2?'#FBFAF5':'#BBA8DA'),-.91+i*.26,1.78,.15,g);[-.95,.95].forEach(x=>mesh(G.cyl(.03,.03,.7),M('#CDD6D8'),x,1.45,.55,g));
  [[-.5,'#c9463d'],[.5,'#BBA8DA']].forEach(q=>{mesh(G.box(.42,.42,.36,.05),M(q[1]),q[0],1.31,0,g);const d=new THREE.Mesh(G.sph(.2),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.35,roughness:.1}));d.position.set(q[0],1.68,0);g.add(d);['#e6b8b0','#7aa7c7','#e8c65a','#8fa98a'].forEach((c,k)=>mesh(G.sph(.06),M(c),q[0]+Math.cos(k*1.6)*.08,1.58+(k%2)*.07,Math.sin(k*1.6)*.08,g))});
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(1.3,.32),new THREE.MeshBasicMaterial({map:signT('뽑기 가게','#2A2433','#FBFAF5')}));sg.position.set(0,.72,.51);g.add(sg);
  X.tap(g,()=>X.meDo([X.walk([3.0*HS,-4.6*HS+1.1]),{d:.01,start(){if(ppBusy())return;me.yawT=PI;gachaShop()}}]));lbl('뽑기 가게',3.0*HS,2.35,-4.6*HS)}
 // 놀이 구역: 콩 줍기
 {const g=new THREE.Group();g.position.set(3.9*HS,0,1.6*HS);W.add(g);mesh(G.box(1.9,.04,1.9,.1),M('#E5DDF1'),0,.02,0,g);mesh(G.cyl(.32,.26,.3),M('#C49A6C'),.45,.17,-.4,g);for(let k=0;k<7;k++)mesh(G.sph(.08),M(k===3?'#e8c65a':'#8FA98A'),.45+Math.cos(k)*.14,.34+(k%2)*.05,-.4+Math.sin(k)*.14,g);
  [-.7,.7].forEach(x=>mesh(G.cyl(.03,.03,1.2),M('#8A6A55'),x,.6,-.85,g));const sg=new THREE.Mesh(new THREE.PlaneGeometry(1.4,.36),new THREE.MeshBasicMaterial({map:signT('놀이터 · 미니게임','#8FA98A','#FBFAF5',360)}));sg.position.set(0,1.1,-.83);g.add(sg);
  X.tap(g,()=>X.meDo([X.walk([3.9*HS-.6,1.6*HS+.4]),{d:.01,start(){if(ppBusy())return;playZone()}}]));lbl('놀이터',3.9*HS,1.75,1.6*HS-.8)}
 // 아파트 입구
 {const g=new THREE.Group();g.position.set(-3.7*HS,0,1.4*HS);g.rotation.y=PI/2;W.add(g);mesh(G.box(2.2,2.4,.6,.05),M('#E5DDF1'),0,1.2,0,g);mesh(G.box(.7,1.15,.08,.03),M('#8fa98a'),0,.58,.3,g);mesh(G.sph(.04),M('#d9b36c'),.22,.58,.35,g);
  const wm=mat('#FFE7A0',{emissive:C('#FFD98A'),emissiveIntensity:.35});[[-.65,1.75],[.65,1.75],[-.65,1.0],[.65,1.0]].forEach(p=>mesh(G.box(.42,.36,.05,.02),wm,p[0],p[1],.3,g));
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(1.0,.3),new THREE.MeshBasicMaterial({map:signT('아파트','#2A2433','#FBFAF5')}));sg.position.set(0,2.15,.31);g.add(sg);mesh(G.box(1.0,.06,.5,.02),M('#cfc6db'),0,.03,.6,g);
  X.tap(g,()=>X.meDo([X.walk([-3.7*HS+.8,1.4*HS]),{d:.01,start(){if(ppBusy())return;go('apt')}}]));lbl('아파트',-3.7*HS,3.0,1.4*HS)}
 // 골목 가는 길 표지판
 {const g=new THREE.Group();g.position.set(1.2*HS,0,5.4*HS);W.add(g);mesh(G.cyl(.05,.05,1.6),M('#8A6A55'),0,.8,0,g);const ar=new THREE.Shape();ar.moveTo(-.6,-.18);ar.lineTo(.42,-.18);ar.lineTo(.62,0);ar.lineTo(.42,.18);ar.lineTo(-.6,.18);ar.lineTo(-.6,-.18);
  const b=new THREE.Mesh(new THREE.ShapeGeometry(ar),new THREE.MeshStandardMaterial({color:C('#BBA8DA'),side:THREE.DoubleSide}));b.position.set(.1,1.35,.06);g.add(b);const sg=new THREE.Mesh(new THREE.PlaneGeometry(.9,.3),new THREE.MeshBasicMaterial({transparent:true,map:signT('골목 →','#BBA8DA','#2A2433')}));sg.position.set(.05,1.35,.07);g.add(sg);
  X.tap(g,()=>X.meDo([X.walk([1.2*HS,5.4*HS-.6]),{d:.01,start(){if(ppBusy())return;go('sq')}}]));lbl('골목',1.2*HS,2.05,5.4*HS)}
 /* 재승 11/22: 꾸밈 구조물 더 (누르는 기능 없음, 길찾기에서 자동으로 피함). 좌표는 HS 곱하기 전 기준 */
 {const S=(u,v)=>[u*HS,v*HS],FL=['#BBA8DA','#F2D4DC','#FBFAF5','#E8C65A','#CDB9E6'];
  const tree=(u,v,i)=>{const t=new THREE.Group();const p=S(u,v);t.position.set(p[0],0,p[1]);W.add(t);seg(new V3(0,0,0),new V3(0,.9,0),.08,M('#8A6A55'),t);[[0,1.25,0,.55],[-.3,1.05,.15,.38],[.3,1.0,-.1,.4]].forEach(c=>mesh(new THREE.IcosahedronGeometry(c[3],1),M(i%2?'#A7C4A0':'#8FA98A'),c[0],c[1],c[2],t));if(i%2===0)for(let k=0;k<5;k++)mesh(G.sph(.05),M('#BBA8DA'),Math.cos(k*1.3)*.45,1.1+Math.sin(k)*.25,Math.sin(k*1.3)*.45,t)};
  const bush=(u,v,s,i)=>{const g=new THREE.Group();const p=S(u,v);g.position.set(p[0],0,p[1]);g.scale.setScalar(s);W.add(g);[[0,.28,0,.36],[-.32,.2,.08,.26],[.3,.2,-.05,.28],[.05,.18,.3,.22]].forEach((c,k)=>mesh(new THREE.IcosahedronGeometry(c[3],1),M((i+k)%2?'#A7C4A0':'#94B08E'),c[0],c[1],c[2],g));for(let k=0;k<6;k++)mesh(G.sph(.045),M(FL[(i+k)%FL.length]),Math.cos(k*1.1)*.33,.32+Math.sin(k*2)*.12,Math.sin(k*1.1)*.3,g)};
  const planter=(u,v,ry,i)=>{const g=new THREE.Group();const p=S(u,v);g.position.set(p[0],0,p[1]);g.rotation.y=ry;W.add(g);mesh(G.box(1.3,.38,.46,.06),M('#E5DDF1'),0,.19,0,g);mesh(G.box(1.18,.04,.36,.02),M('#8A6A55'),0,.39,0,g);for(let k=0;k<9;k++){const x=-.5+k*.125,z=(k%2?.08:-.08);mesh(G.cyl(.012,.012,.16),M('#8FA98A'),x,.47,z,g);mesh(G.sph(.055),M(FL[(i+k)%FL.length]),x,.57,z,g)}};
  const pot=(u,v,k)=>{const o=inst(k);const p=S(u,v);o.position.set(p[0],0,p[1]);W.add(o)};
  const patch=(u,v,r,i)=>{const p=S(u,v);const d=mesh(G.cyl(r,r,.02),M('#DCE8C8'),p[0],.01,p[1],W);for(let k=0;k<10;k++){const a=k*2.4,rr=r*.75*Math.sqrt((k+1)/10);mesh(G.sph(.04),M(FL[(i+k)%FL.length]),p[0]+Math.cos(a)*rr,.05,p[1]+Math.sin(a)*rr,W)}};
  // 조형물 양옆 꽃 화단
  planter(-2.07,-.64,0,0);planter(2.07,-.64,0,2);
  // 아래쪽 벤치 두 개 + 휴지통
  [[-1.29,3.71,PI],[2.29,5.29,PI]].forEach(q=>{const b=inst('benchCushion',8);const p=S(q[0],q[1]);b.position.set(p[0],0,p[1]);b.rotation.y=q[2];W.add(b)});
  {const o=inst('trashcan');const p=S(-2.39,1.43);o.position.set(p[0],0,p[1]);W.add(o)}
  // 피크닉 테이블
  {const p=S(-2.79,2.86);const t=inst('tableRound');t.position.set(p[0],0,p[1]);W.add(t);[[-.62,0,PI/2],[.62,0,-PI/2]].forEach(c=>{const ch=inst('chairCushion',6);ch.position.set(p[0]+c[0],0,p[1]+c[1]);ch.rotation.y=c[2];W.add(ch)})}
  // 덤불 (가장자리)
  [[-4.43,-.43,1.1],[4.57,0,1.0],[-4.5,2.86,.9],[4.5,3.29,1.1],[-2.29,5.71,1.0],[3.43,5.79,.9],[0,-4.57,1.2]].forEach((q,i)=>bush(q[0],q[1],q[2],i));
  // 나무 더
  [[-4.57,-3.86],[4.64,-3.71],[-3.86,5.86],[4.14,5.71]].forEach((q,i)=>tree(q[0],q[1],i+1));
  // 화분 (가게·나들이 문 옆)
  pot(2.07,-4.29,'pottedPlant');pot(3.93,-4.29,'plantSmall2');pot(-1.9,-4.3,'pottedPlant');
  // 바닥 꽃밭 (밟아도 됨)
  [[1.5,-2.6,.42],[-1.6,2.9,.36],[3.0,3.9,.4],[-3.4,-1.9,.34]].forEach((q,i)=>patch(q[0],q[1],q[2],i))}
 // 친구: 돌아다니다가 가끔 손 흔들기·점프·하트
 const WP=[[-2.6,-1.6],[2.6,-1.4],[-1.0,2.6],[1.6,2.8],[-2.8,4.2],[2.8,4.4],[0,4.4],[-3.2,-2.8],[3.2,-2.8],[-.6,-2.6]].map(p=>[p[0]*HS,p[1]*HS]);
 const hubF=a=>{{const p0=pk(WP);X.put(a,'stand',p0[0],0,p0[1])}X.seqs.push(new Seq(a,[{walk:()=>X.route(curUV(a),pk(WP))},{d:.8+Math.random()*2.5},{d:.01,start(){const r=Math.random();if(r<.3)a.vT=1;else if(r<.5)emo(a,pk(X.E.wander))}},
  {d:1.4,upd(p,e){if(a.vT===1){a.armOv=[0,.09,0,0,2.3+Math.sin(e*12)*.35,-.3]}else if(Math.random()<.002)a.poke=performance.now()/1000+.6},end(){a.armOv=null;a.vT=0}}],true))};
 X.hubWave=a=>{a.armOv=[0,.09,0,0,2.3,-.3];setTimeout(()=>{a.armOv=null},1200)};
 X.ground=(u,v)=>Math.abs(u)<4.8*HS&&v>-4*HS&&v<6*HS&&Math.hypot(u,v+.4)>1.45;
 /* 재승 11/22: 구조물·사람 통과 막기 (길찾기 + 서로 비켜가기) */
 X.route=hubNav(X);X.tk.push(hubSep(X));hubHoldInit();
 const act={};for(let i=0;i<12;i++)act['f'+i]=hubF;
 return {v0:-6.4*HS,v1:6.8*HS,hw:5.4,vf:.1,pu:5.4*HS,me:[.8*HS,2.6*HS],wander:WP,slots:Object.keys(act),act}};

/* 감정표현 (광장 아래 버튼 4개) */
function hubEmote(t){const X=SSN;if(!X||view!=='hub'||!me)return;
 const S={jump:[{d:.7,start(){me.setPose('jump')},upd(p){me.g.position.y=Math.sin(p*PI)*.7},end(){me.g.position.y=0;me.setPose('stand')}}],
  wave:[{d:1.6,start(){emo(me,'안녕!')},upd(p,e){me.armOv=[0,.09,0,0,2.3+Math.sin(e*12)*.35,-.3]},end(){me.armOv=null}}],
  heart:[{d:1.3,start(){const p=me.g.getWorldPosition(new V3());for(let i=0;i<3;i++)setTimeout(()=>{const o=label('heart','♥',()=>new V3(p.x+(i-1)*.25,1.6+i*.1,p.z),0);setTimeout(()=>{const k=LB.indexOf(o);if(k>=0)LB.splice(k,1);o.el.remove()},1000)},i*180)},upd(){me.armOv=[-1.7,-.45,-1.0,-1.7,-.45,-1.0]},end(){me.armOv=null}}],
  dance:[{d:2.6,start(){emo(me,'♪ ♪')},upd(p,e){const s=Math.sin(e*8);me.armOv=[0,1.3+s,0,0,1.3-s,0];me.g.position.y=Math.abs(Math.sin(e*8))*.08;me.yawT+=.06},end(){me.armOv=null;me.g.position.y=0;me.yawT=0}}]}[t];
 X.meDo(S);
 // 가까운 친구 하나가 따라 함
 const near=X.av.filter(a=>a!==me&&a.g.visible).sort((a,b)=>a.g.position.distanceTo(me.g.position)-b.g.position.distanceTo(me.g.position))[0];
 if(near&&near.g.position.distanceTo(me.g.position)<4)setTimeout(()=>{if(!near.g.parent)return;if(t==='wave'){emo(near,'안녕!');X.hubWave(near)}else if(t==='heart')emo(near,'♥');else{near.poke=performance.now()/1000+1.2;emo(near,t==='dance'?'♪':'와!')}},600)}

/* 뽑기 가게 */
function gachaShop(){luckOf();const s=sheet();head(s,'뽑기 가게','코인으로만 · 확률 공개');const box=el('div','shop');
 const row=(art,t,sub,btn,fn)=>{const r=el('div','srow');const a=el('div','sart');a.style.background=art;a.style.display='flex';a.style.alignItems='center';a.style.justifyContent='center';a.style.fontSize='26px';r.appendChild(a);const x=el('div','stx');x.appendChild(el('b',null,t));x.appendChild(el('span',null,sub));r.appendChild(x);r.appendChild(el('button','sbtn k',btn,fn));box.appendChild(r);return a};
 /* 재승 11/22: 골목 뽑기통(방 뽑기)을 여기로 합침 → 방 뽑기를 맨 위에 */
 row('#F3E3C3','방 뽑기','옷 색·소품·패브릭·네온 · '+ECO.gachaCoin+' 코인','열기',()=>shopSheet('gacha')).innerHTML=ICO.gift;
 row('#E5DDF1','펫 캡슐','펫 꾸밈 10종 · '+LUCK.pet.cost+' 코인','열기',()=>shopSheet('pet')).innerHTML=ICO.paw;
 row('#DCE8C8','도감','모은 것 · 세트 보상','보기',()=>shopSheet('dex')).innerHTML=ICO.book;
 row('#CBE5EA','럭키 룰렛',ST.roul===dkey()?'오늘은 돌렸어 · 내일 또':'하루 1번 무료','돌리기',()=>shopSheet('roulette')).innerHTML=ICO.wheel;
 s.appendChild(box);s.appendChild(probLink());const r=el('div','row');r.appendChild(el('button','btn','닫기',closeSheet));s.appendChild(r)}

/* 놀이 구역: 콩 줍기 (30초, 떨어지는 콩 누르기) */
function beanGame(auto){closeSheet();let ov=$('#beang');if(ov)ov.remove();ov=el('div','beang');ov.id='beang';$('#app').appendChild(ov);
 const B=LUCK.bean;let score=0,left=B.sec,run=false,beans=[],raf=0,last=0,spawn=0;
 const top=el('div','bgtop');const sc=el('b',null,'0점'),tm=el('span',null,B.sec+'초');top.appendChild(el('i',null,'콩 줍기'));top.appendChild(sc);top.appendChild(tm);top.appendChild(el('button','bgx','✕',()=>{if(Date.now()-(ov._xt||0)<600)return;if(run&&score>0){run=false;cancelAnimationFrame(raf);ov._xt=Date.now();end();return}run=false;cancelAnimationFrame(raf);ov.remove()}));ov.appendChild(top);ov._x=()=>{if(run&&score>0){run=false;cancelAnimationFrame(raf);end()}};
 const field=el('div','bgfield');ov.appendChild(field);
 const intro=el('div','bgcard');intro.appendChild(el('b',null,'콩 줍기'));intro.appendChild(el('span',null,B.sec+'초 동안 떨어지는 콩을 눌러 · 초록 콩 1점, 황금 콩 '+B.goldPts+'점 ('+B.gold+'%) · '+B.coinPer+'점 = 1 코인 (한 판 최대 '+B.coinMax+')'));
 const r=el('div','gbtns');r.appendChild(el('button','btn',' 닫기',()=>{cancelAnimationFrame(raf);ov.remove()}));r.appendChild(el('button','btn k','시작',()=>{intro.remove();start()}));{eco();const g0=ST.beanc&&ST.beanc.d===dkey()?ST.beanc.c:0;intro.appendChild(el('span','bgbest',g0>=B.dayMax?'오늘 코인은 다 받았어 · 기록만 남아':'오늘 더 받을 수 있는 코인 '+(B.dayMax-g0)))}intro.appendChild(r);ov.appendChild(intro);if(auto){intro.remove();start()}
 function start(){run=true;last=performance.now();raf=requestAnimationFrame(loop)}
 function drop(){const gold=Math.random()*100<B.gold,b=el('button','bean'+(gold?' gold':''));const W=field.clientWidth||360;b.style.left=(10+Math.random()*(W-60))+'px';b.style.top='-50px';b.dataset.v=gold?B.goldPts:1;
  const o={el:b,y:-50,v:150+Math.random()*130+(B.sec-left)*6,r:Math.random()*360,vr:(Math.random()-.5)*200};b.onpointerdown=e=>{e.stopPropagation();if(!run||o.hit)return;o.hit=1;score+=+b.dataset.v;sc.textContent=score+'점';b.classList.add('pop');const f=el('i','bgplus','+'+b.dataset.v);f.style.left=b.style.left;f.style.top=o.y+'px';field.appendChild(f);setTimeout(()=>f.remove(),600);setTimeout(()=>b.remove(),180)};field.appendChild(b);beans.push(o)}
 function loop(now){if(!ov.isConnected){run=false;return}const dt=Math.min(.05,(now-last)/1000);last=now;left-=dt;tm.textContent=Math.max(0,Math.ceil(left))+'초';spawn-=dt;if(spawn<=0){drop();spawn=.32+Math.random()*.25}
  const H=field.clientHeight||600;beans=beans.filter(o=>{if(o.hit)return false;o.y+=o.v*dt;o.r+=o.vr*dt;o.el.style.transform='translateY('+o.y+'px) rotate('+o.r+'deg)';if(o.y>H+70){o.el.remove();return false}return true});
  if(left<=0){run=false;end();return}raf=requestAnimationFrame(loop)}
 function end(){beans.forEach(o=>o.el.remove());eco();const k=dkey();if(!ST.beanc||ST.beanc.d!==k)ST.beanc={d:k,c:0};let c=Math.min(B.coinMax,Math.floor(score/B.coinPer));c=Math.max(0,Math.min(c,B.dayMax-ST.beanc.c));ST.beanc.c+=c;save();if(c)addCoin(c,'콩 줍기');
  const card=el('div','bgcard');card.appendChild(el('b',null,score+'점!'));card.appendChild(el('span',null,c?'+'+c+' 코인':(ST.beanc.c>=B.dayMax?'오늘 콩 줍기 코인은 다 받았어 ('+B.dayMax+')':B.coinPer+'점부터 코인이 나와')));{const nb=ppBest('bean',score);card.appendChild(el('span','bgbest'+(nb?' new':''),nb?'내 최고 기록!':'내 최고 '+ppRec('bean')+'점'))}const r2=el('div','gbtns');r2.appendChild(el('button','btn','닫기',()=>ov.remove()));r2.appendChild(el('button','btn k','한 판 더',()=>beanGame(1)));card.appendChild(r2);ov.appendChild(card);if(me)emo(me,score+'점!')}}

/* ================= 광장 길찾기 + 비켜가기 (재승 11/22) =================
   - 광장 안 구조물(조형물·벤치·등·나무·가게·아파트·표지판 등)의 바닥 위 부분을 자동으로 재서 막힌 칸으로 만든다 (0.2 칸 격자).
     바닥에 깔린 납작한 것(콩 줍기 매트, 아파트 발판)은 밟아도 됨.
   - X.route(a,b): 막힌 칸을 돌아가는 길 (A*) → 꼭짓점 줄여서 반환. 목적지가 막혀 있으면 가장 가까운 빈 칸으로.
   - hubSep: 사람끼리 0.72 안으로 겹치면 밀어내고, 걷는 사람은 옆으로 비켜 지나감. 목적지 바로 앞에서 막히면 거기서 멈춤. */
function hubNav(X){const CS=.2,U0=-4.8*HS,V0=-4*HS,NU=Math.ceil(9.6*HS/CS),NV=Math.ceil(10*HS/CS),AR=.26;let BL=null;
 const boxes=()=>{const W=X.W;W.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(W.matrixWorld).invert(),m=new THREE.Matrix4(),b=new THREE.Box3(),R=[];const avs=new Set(X.av.map(a=>a.g));
  W.children.forEach(ch=>{if(avs.has(ch))return;ch.traverse(o=>{if(!o.isMesh||!o.geometry)return;const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();m.multiplyMatrices(inv,o.matrixWorld);b.copy(g.boundingBox).applyMatrix4(m);
   if(b.max.y<.12||b.min.y>1.7)return;if(b.max.x-b.min.x>6||b.max.z-b.min.z>6)return;R.push([b.min.x,b.max.x,b.min.z,b.max.z])})});return R};
 const build=()=>{const R=boxes();BL=new Uint8Array(NU*NV);for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){const u=U0+(i+.5)*CS,v=V0+(j+.5)*CS;let bad=!X.ground(u,v);if(!bad)for(const r of R)if(u>r[0]-AR&&u<r[1]+AR&&v>r[2]-AR&&v<r[3]+AR){bad=true;break}BL[j*NU+i]=bad?1:0}};
 const cell=(u,v)=>[Math.max(0,Math.min(NU-1,Math.floor((u-U0)/CS))),Math.max(0,Math.min(NV-1,Math.floor((v-V0)/CS)))];
 const cc=(i,j)=>[U0+(i+.5)*CS,V0+(j+.5)*CS];
 const free=(u,v)=>{if(!BL)build();if(u<=U0||u>=U0+NU*CS||v<=V0||v>=V0+NV*CS)return false;const c=cell(u,v);return !BL[c[1]*NU+c[0]]};
 const clear=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/.08));for(let k=1;k<=n;k++){const t=k/n;if(!free(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))return false}return true};
 const nearest=(i,j)=>{if(!BL[j*NU+i])return [i,j];for(let r=1;r<40;r++){let best=null,bd=1e9;for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue;const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=NU||jj>=NV||BL[jj*NU+ii])continue;const d=di*di+dj*dj;if(d<bd){bd=d;best=[ii,jj]}}if(best)return best}return [i,j]};
 X.navFree=free;X.navReset=()=>{BL=null};
 return function(a,b){if(!BL)build();let t=cell(b[0],b[1]),tgt=b;if(!free(b[0],b[1])){t=nearest(t[0],t[1]);tgt=cc(t[0],t[1])}
  if(clear(a,tgt))return [tgt];
  let s=cell(a[0],a[1]);if(BL[s[1]*NU+s[0]])s=nearest(s[0],s[1]);
  const N=NU*NV,G=new Float32Array(N).fill(1e9),P=new Int32Array(N).fill(-1),C=new Uint8Array(N),open=[],s0=s[1]*NU+s[0],t0=t[1]*NU+t[0];G[s0]=0;open.push(s0);
  const h=k=>Math.hypot((k%NU)-t[0],((k/NU)|0)-t[1]);
  while(open.length){let bi=0,bf=1e9;for(let q=0;q<open.length;q++){const k=open[q],f=G[k]+h(k);if(f<bf){bf=f;bi=q}}const k=open[bi];open[bi]=open[open.length-1];open.pop();if(C[k])continue;C[k]=1;if(k===t0)break;const ki=k%NU,kj=(k/NU)|0;
   for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const ii=ki+di,jj=kj+dj;if(ii<0||jj<0||ii>=NU||jj>=NV)continue;const nk=jj*NU+ii;if(BL[nk]||C[nk])continue;if(di&&dj&&(BL[kj*NU+ii]||BL[jj*NU+ki]))continue;const g=G[k]+(di&&dj?1.414:1);if(g<G[nk]){G[nk]=g;P[nk]=k;open.push(nk)}}}
  if(t0===s0||P[t0]<0)return [tgt];
  const pts=[];for(let k=t0;k!==-1&&k!==s0;k=P[k])pts.push(cc(k%NU,(k/NU)|0));pts.reverse();pts[pts.length-1]=tgt;
  const out=[];let cur=a,i=0;while(i<pts.length){let j=pts.length-1;while(j>i&&!clear(cur,pts[j]))j--;out.push(pts[j]);cur=pts[j];i=j+1}return out}}
function hubSep(X){const D=.72;return dt=>{const L=X.av.filter(a=>a.g.visible&&!a.__nosep&&Math.abs(a.g.position.y)<.3);
 const ok=(u,v)=>!X.navFree||X.navFree(u,v);
 const arrive=Q=>{if(Q.walk&&Math.hypot(Q.walk.x-Q.g.position.x,Q.walk.z-Q.g.position.z)<.8){const f=Q.walk;Q.walk=null;f.done&&f.done()}};
 const step=(Q,dx,dz)=>{const u=Q.g.position.x+dx,v=Q.g.position.z+dz;if(ok(u,v)){Q.g.position.x=u;Q.g.position.z=v}};
 const dodge=(Q,O,d)=>{if(!Q.walk)return;const tx=Q.walk.x-Q.g.position.x,tz=Q.walk.z-Q.g.position.z,tl=Math.hypot(tx,tz)||1,ox=(O.g.position.x-Q.g.position.x)/d,oz=(O.g.position.z-Q.g.position.z)/d;
  if((tx*ox+tz*oz)/tl<.15)return;let sx=-tz/tl,sz=tx/tl;if(sx*ox+sz*oz>0){sx=-sx;sz=-sz}step(Q,sx*dt*2.2,sz*dt*2.2)};
 for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const A=L[i],B=L[j];let dx=B.g.position.x-A.g.position.x,dz=B.g.position.z-A.g.position.z,d=Math.hypot(dx,dz);if(d>=D)continue;if(d<1e-3){dx=Math.random()-.5;dz=Math.random()-.5;d=Math.hypot(dx,dz)}
  arrive(A);arrive(B);const nx=dx/d,nz=dz/d,ov=Math.min(D-d,dt*3),wa=!!A.walk,wb=!!B.walk,ka=wa===wb?.5:(wa?1:0),kb=1-ka;
  if(ka)step(A,-nx*ov*ka,-nz*ov*ka);if(kb)step(B,nx*ov*kb,nz*ov*kb);dodge(A,B,d);dodge(B,A,d)}}}

/* ================= 광장 밀기 (재승 11/22) =================
   친구를 꾹(0.45초) 누르면 밀기 켜짐 → 내가 다가가서 두 손으로 툭 → 친구가 뒤로 밀려나며 ><  o  표정 + "앗!" 말풍선.
   - 누르는 동안 손가락 아래 연보라 원이 차오름. 짧게 누르면 예전처럼 친구 카드.
   - 밀리는 동안 친구의 원래 동작(걷기)은 잠깐 멈췄다가 다시 이어감. 밀려나는 곳도 구조물은 못 뚫음 (X.navFree).
   콘솔: hubPush(SSN.av[1]) */
const PUSH={hold:450,dist:1.0,lines:['앗!','으앗!','왜 밀어~','깜짝이야!','힝']};
function hubHoldInit(){if(window.__hubHold)return;window.__hubHold=1;cv.addEventListener('contextmenu',e=>e.preventDefault());/* 안드로이드 꾹 누르기 메뉴 막기 */let T=0,st=null,ring=null;
 if(!document.getElementById('pushCss')){const s=document.createElement('style');s.id='pushCss';s.textContent='.pushring{position:fixed;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;pointer-events:none;z-index:50;border:2.5px solid #BBA8DA;background:rgba(187,168,218,.18);transform:scale(.35);opacity:.9;animation:pushgrow .45s linear forwards}.pushring.go{animation:pushpop .3s ease-out forwards}.pushring b{position:absolute;left:50%;top:-24px;transform:translateX(-50%);font:800 13px -apple-system,sans-serif;color:#2A2433;background:#fff;border-radius:10px;padding:3px 8px;white-space:nowrap;opacity:0}.pushring.go b{opacity:1}@keyframes pushgrow{to{transform:scale(1)}}@keyframes pushpop{0%{transform:scale(1)}50%{transform:scale(1.25);opacity:1}100%{transform:scale(1.4);opacity:0}}';document.head.appendChild(s)}
 const kill=()=>{clearTimeout(T);st=null;if(ring&&!ring.classList.contains('go')){ring.remove()}ring=null};
 cv.addEventListener('pointerdown',e=>{kill();const hk=holdKey();if(!hk||PV!=='me'||!SSN||!me||SSN.__pushing)return;cast(e);const X=SSN,L=X.av.filter(a=>a!==me&&a.g.visible);const h=ray.intersectObjects(L.map(a=>a.g),true)[0];if(!h)return;
  let o=h.object,a=null;while(o&&!a){a=L.find(q=>q.g===o)||null;o=o.parent}if(!a)return;
  st={x:e.clientX,y:e.clientY,a};ring=document.createElement('div');ring.className='pushring';ring.style.left=e.clientX+'px';ring.style.top=e.clientY+'px';ring.innerHTML='<b>'+HOLDACT[hk].lab+'</b>';document.body.appendChild(ring);
  T=setTimeout(()=>{if(!st)return;const tgt=st.a;st=null;if(dn){dn.moved=true;dn.pan=null}if(ring){const r=ring;r.classList.add('go');setTimeout(()=>r.remove(),320);ring=null}try{navigator.vibrate&&navigator.vibrate(18)}catch(x){}if(holdKey()===hk)HOLDACT[hk].fn(tgt)},PUSH.hold)});
 cv.addEventListener('pointermove',e=>{if(st&&Math.hypot(e.clientX-st.x,e.clientY-st.y)>9)kill()});
 cv.addEventListener('pointerup',kill);cv.addEventListener('pointercancel',kill)}
function pushFace(a,on){if(!a.eyes||!a.eyes.length)return;const head=a.eyes[0].parent;
 if(on&&!a.__pf){const g=new THREE.Group(),ink=a.eyes[0].material,lip=a.mouth?a.mouth.material:ink;
  a.eyes.forEach(e=>{const s=e.position.x<0?-1:1;[1,-1].forEach(k=>{const b=new THREE.Mesh(new THREE.BoxGeometry(.046,.012,.012),ink);b.position.set(e.position.x+s*.012,e.position.y+k*.012,e.position.z+.004);b.rotation.z=k*s*.5;g.add(b)})});
  if(a.mouth){const o=new THREE.Mesh(new THREE.TorusGeometry(.019,.0068,8,20),lip);o.position.copy(a.mouth.position);o.position.y-=.004;g.add(o)}
  const bl=new THREE.MeshBasicMaterial({color:0xF4A7B0,transparent:true,opacity:.75});a.eyes.forEach(e=>{const c=new THREE.Mesh(new THREE.SphereGeometry(.026,12,8),bl);c.scale.set(1.3,.7,.3);c.position.set(e.position.x*1.32,e.position.y-.045,e.position.z-.012);g.add(c)});
  head.add(g);a.__pf=g}
 if(a.__pf)a.__pf.visible=!!on;a.eyes.forEach(e=>e.visible=!on);if(a.mouth)a.mouth.visible=!on}
function hubPush(a){const X=SSN;if(!X||!me||!a||X.__pushing)return;X.__pushing=1;
 // 친구 잠깐 멈추기: 걷던 거 보관, 새 걷기도 보관
 const pend=a.walk;a.walk=null;a.__pend=pend;a.walkTo=function(x,z,done){this.__pend={x,z,done}};a.__nosep=1;me.__nosep=1;
 const ap=()=>{const dx=me.g.position.x-a.g.position.x,dz=me.g.position.z-a.g.position.z,d=Math.hypot(dx,dz)||1;let u=a.g.position.x+dx/d*.62,v=a.g.position.z+dz/d*.62;if(X.navFree&&!X.navFree(u,v)){for(let k=0;k<12;k++){const ang=k*PI/6;u=a.g.position.x+Math.sin(ang)*.62;v=a.g.position.z+Math.cos(ang)*.62;if(X.navFree(u,v))break}}return [u,v]};
 const near=Math.hypot(me.g.position.x-a.g.position.x,me.g.position.z-a.g.position.z)<.95;
 const steps=[];if(!near)steps.push({walk:()=>X.route(curUV(me),ap())});
 let from=null;
 steps.push({d:.01,start(){faceTo(me,a.g.position.x,a.g.position.z);faceTo(a,me.g.position.x,me.g.position.z)}},
  {d:.22,start(){me.setPose('stand');from=[me.g.position.x,me.g.position.z]},upd(p){me.armOv=[-1.1-p*.4,.08,-.9+p*.7,-1.1-p*.4,-.08,-.9+p*.7]}},
  {d:.12,upd(p){const dx=a.g.position.x-from[0],dz=a.g.position.z-from[1],d=Math.hypot(dx,dz)||1;me.g.position.x=from[0]+dx/d*.16*Math.sin(p*PI/2);me.g.position.z=from[1]+dz/d*.16*Math.sin(p*PI/2);me.armOv=[-1.5,.05,-.1,-1.5,-.05,-.1]},end(){X.meRel=null;knockBack(a);emo(me,'툭!')}},
  {d:.35,upd(p){const k=1-p;me.armOv=[-1.5*k,.05,-.1*k,-1.5*k,-.05,-.1*k]},end(){me.armOv=null;me.__nosep=0}});
 steps.unshift({d:.01,start(){X.meRel=()=>{delete a.walkTo;a.__nosep=0;me.__nosep=0;const pd=a.__pend;a.__pend=null;if(pd)a.walkTo(pd.x,pd.z,pd.done);X.__pushing=0}}});
 X.meDo(steps)}
function knockBack(a){const X=SSN;const dx=a.g.position.x-me.g.position.x,dz=a.g.position.z-me.g.position.z,d=Math.hypot(dx,dz)||1,nx=dx/d,nz=dz/d,sx=a.g.position.x,sz=a.g.position.z;
 let L=PUSH.dist;if(X.navFree)while(L>.1&&!X.navFree(sx+nx*L,sz+nz*L))L-=.1;
 pushFace(a,true);emo(a,pk(PUSH.lines));a.yawT=Math.atan2(-nx,-nz);
 const t0=performance.now();let done=false;
 const tk=dt=>{if(done)return;const p=Math.min(1,(performance.now()-t0)/420),e=1-Math.pow(1-p,3);
  a.g.position.x=sx+nx*L*e;a.g.position.z=sz+nz*L*e;a.g.position.y=Math.sin(p*PI)*.16;a.g.rotation.z=Math.sin(p*PI*3)*.16*(1-p);a.armOv=[-.2,1.25,-.5,-.2,1.25,-.5];
  if(p>=1){done=true;a.g.position.y=0;a.g.rotation.z=0;
   setTimeout(()=>{a.armOv=null;pushFace(a,false);delete a.walkTo;a.__nosep=0;const pd=a.__pend;a.__pend=null;if(pd)a.walkTo(pd.x,pd.z,pd.done);if(SSN)SSN.__pushing=0},900)}};
 X.tk.push(tk)}

/* ================= 나들이 꾹 누르기: 겨울 눈 던지기 · 여름 물총 (재승 11/22) =================
   광장 밀기와 같은 꾹 누르기(원 차오름)로 켜짐. 장소마다 동작만 다름.
   - 겨울 스키장: 친구 꾹 → (멀면 다가감) → 쪼그려 눈 뭉치기 → 팔 돌려 던지기 → 눈덩이가 포물선으로 날아가 머리에 퍽, 눈가루
   - 여름 수영장: 친구 꾹 → (멀면 다가감) → 물총 꺼내 1.3초 쏘기 → 물줄기 방울이 날아가 맞으면 물보라
   - 맞은 친구: 밀기 때와 같은 >< o 표정 + 볼 분홍, 팔 허우적, 몸 흔들, 말풍선. 튜브·썰매 탄 친구는 자리 그대로 표정만
   - 코인: 기존 눈싸움과 같은 X.coin (하루 한도 그대로) */
const HOLDACT={hub:{lab:'밀기!',fn:a=>hubPush(a)},winter:{lab:'눈 던지기!',fn:a=>snowMe(a)},summer:{lab:'물총!',fn:a=>waterMe(a)}};
const HITL={snow:['앗 차가워!','으앗!','눈 맞았어~','반칙이야!','차가워~'],water:['으악 물!','앗 차가워!','젖었잖아~','푸하!','반칙이야!']};
function holdKey(){if(view==='hub')return 'hub';if(view==='season'&&SSN&&HOLDACT[SSN.k])return SSN.k;return null}
function hitReact(a,lines,dur){if(!a||a.__hit)return;a.__hit=1;pushFace(a,true);emo(a,pk(lines));
 if(!a.veh&&me&&a.pose==='stand')a.yawT=Math.atan2(me.g.position.x-a.g.position.x,me.g.position.z-a.g.position.z);
 const X=SSN,t0=performance.now();let done=false;
 X.tk.push(()=>{if(done)return;const e=(performance.now()-t0)/1000,p=Math.min(1,e/dur);a.g.rotation.z=Math.sin(e*18)*.13*(1-p);if(!a.veh)a.armOv=[-.2,1.15+Math.sin(e*20)*.25,-.5,-.2,1.15-Math.sin(e*20)*.25,-.5];
  if(p>=1){done=true;a.g.rotation.z=0;if(!a.veh)a.armOv=null;pushFace(a,false);a.__hit=0}})}
function aimPt(a,want){const X=SSN,dx=me.g.position.x-a.g.position.x,dz=me.g.position.z-a.g.position.z,d=Math.hypot(dx,dz)||1;const p=[a.g.position.x+dx/d*want,a.g.position.z+dz/d*want];return (!X.ground||X.ground(p[0],p[1]))?p:null}
function snowMe(a){const X=SSN;if(!X||!me||X.__pushing)return;X.__pushing=1;setTimeout(()=>{if(SSN===X)X.__pushing=0},4500);
 const d=Math.hypot(me.g.position.x-a.g.position.x,me.g.position.z-a.g.position.z),steps=[];
 if(d>3.4){const p=aimPt(a,2.5);if(p)steps.push({walk:()=>X.route(curUV(me),p)})}
 steps.push({d:.5,start(){faceTo(me,a.g.position.x,a.g.position.z);me.setPose('kneel');emo(me,'뭉쳐뭉쳐')},upd(p){me.armOv=[-.9,.2,-.6,-.9,-.2,-.6]},end(){me.armOv=null}},
  {d:.38,start(){me.setPose('stand');faceTo(me,a.g.position.x,a.g.position.z)},upd(p){me.armOv=[0,.09,0,-2.6*p,.25,-.7*p]}},
  {d:.28,start(){snowBall(a);emo(me,'받아라!')},upd(p){me.armOv=[0,.09,0,-2.6+3.0*p,.25,-.7+.7*p]},end(){me.armOv=null}},
  {d:.5,start(){X.coin('눈싸움')}});
 X.meDo(steps)}
function snowBall(a){const X=SSN,W=X.W;const m=new THREE.Mesh(new THREE.SphereGeometry(.09,14,10),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}));m.castShadow=true;W.add(m);
 const s=me.g.position.clone().add(new V3(0,1.05,0)),t0=performance.now();let done=false;
 const puff=X.__snowPuff||(X.__snowPuff=burst(X,'dot',24,['#ffffff','#E3EAF4','#F6F9FD'],7,4));
 X.tk.push(()=>{if(done)return;const p=Math.min(1,(performance.now()-t0)/550),e=a.g.position.clone().add(new V3(0,.95,0));m.position.lerpVectors(s,e,p);m.position.y+=Math.sin(p*PI)*.75;m.rotation.x+=.3;
  if(p>=1){done=true;W.remove(m);puff.fire(e.x,e.y,e.z,1.3,1.6);a.poke=performance.now()/1000+.5;hitReact(a,HITL.snow,1.3);setTimeout(()=>{if(SSN===X)X.__pushing=0},900)}})}
function waterMe(a){const X=SSN;if(!X||!me||X.__pushing)return;X.__pushing=1;setTimeout(()=>{if(SSN===X)X.__pushing=0},5000);
 const d=Math.hypot(me.g.position.x-a.g.position.x,me.g.position.z-a.g.position.z),steps=[];
 if(d>3.6){const p=aimPt(a,2.6);if(p)steps.push({walk:()=>X.route(curUV(me),p)})}
 let gun=null,last=0,hit=false;
 steps.push({d:.25,start(){faceTo(me,a.g.position.x,a.g.position.z);me.setPose('stand');gun=waterGun();X.meRel=()=>{if(gun){X.W.remove(gun);gun=null}X.__pushing=0};emo(me,'물총 발사!')},upd(p){me.armOv=[-1.45*p,.08,-.15,-1.45*p,-.08,-.15];gunAt(gun)}},
  {d:1.4,upd(p,e){faceTo(me,a.g.position.x,a.g.position.z);me.armOv=[-1.45,.08,-.15,-1.45,-.08,-.15];gunAt(gun);if(e-last>.045){last=e;drop(a,()=>{if(!hit){hit=true;hitReact(a,HITL.water,1.7)}})}}},
  {d:.3,upd(p){me.armOv=[-1.45*(1-p),.08,-.15,-1.45*(1-p),-.08,-.15];gunAt(gun)},end(){me.armOv=null;if(gun){X.W.remove(gun);gun=null}X.meRel=null;X.coin('물총');setTimeout(()=>{if(SSN===X)X.__pushing=0},600)}});
 X.meDo(steps)}
function waterGun(){const M=SSN.M,g=new THREE.Group();mesh(G.box(.11,.13,.34,.04),M('#BBA8DA'),0,0,0,g);mesh(G.sph(.085),M('#A6D6DF'),0,.12,-.04,g);const n=mesh(G.cyl(.026,.026,.14),M('#FBFAF5'),0,.02,.23,g);n.rotation.x=PI/2;mesh(G.box(.06,.12,.06,.02),M('#8E7BB5'),0,-.1,-.08,g);SSN.W.add(g);return g}
function gunAt(g){if(!g)return;const ry=me.g.rotation.y;g.rotation.y=ry;g.position.set(me.g.position.x+Math.sin(ry)*.42,me.g.position.y+.98,me.g.position.z+Math.cos(ry)*.42)}
function drop(a,onHit){const X=SSN,W=X.W;const m=new THREE.Mesh(X.__dropG||(X.__dropG=new THREE.SphereGeometry(.035,8,6)),X.__dropM||(X.__dropM=new THREE.MeshBasicMaterial({color:0x9FD8E6,transparent:true,opacity:.85})));W.add(m);
 const ry=me.g.rotation.y,s=new V3(me.g.position.x+Math.sin(ry)*.66,me.g.position.y+1.0,me.g.position.z+Math.cos(ry)*.66),jit=new V3((Math.random()-.5)*.12,(Math.random()-.5)*.1,(Math.random()-.5)*.12),t0=performance.now();let done=false;
 X.tk.push(()=>{if(done)return;const p=Math.min(1,(performance.now()-t0)/380),e=a.g.position.clone().add(new V3(0,.9,0)).add(jit);m.position.lerpVectors(s,e,p);m.position.y+=Math.sin(p*PI)*.22;
  if(p>=1){done=true;W.remove(m);if(X.splash&&Math.random()<.5)X.splash.fire(e.x,e.y-.1,e.z,.5,1.0);onHit&&onHit()}})}
try{hubHoldInit()}catch(e){}/* 나들이로 바로 들어와도 꾹 누르기 켜지게 */

/* 재승 11/22: 이모지 대신 우리 색 단순 그림 (나들이 고르기 카드, 뽑기 가게) */
const ICO={winter:'<svg viewBox="0 0 24 24" fill="none" stroke="#7C9CC0" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M12 3l-2.2 2.2M12 3l2.2 2.2M12 21l-2.2-2.2M12 21l2.2-2.2"/></svg>',
 summer:'<svg viewBox="0 0 24 24"><circle cx="16.5" cy="7.5" r="3.6" fill="#E8C65A"/><path d="M2.5 15c2-1.6 3.5-1.6 5.5 0s3.5 1.6 5.5 0 3.5-1.6 5.5 0 2.5 1 2.5 1M2.5 19.5c2-1.6 3.5-1.6 5.5 0s3.5 1.6 5.5 0 3.5-1.6 5.5 0 2.5 1 2.5 1" fill="none" stroke="#5FA8BF" stroke-width="1.8" stroke-linecap="round"/></svg>',
 spring:'<svg viewBox="0 0 24 24"><g fill="#F2A7BB"><ellipse cx="12" cy="6.6" rx="3" ry="4.2" transform="rotate(0 12 12)"/><ellipse cx="12" cy="6.6" rx="3" ry="4.2" transform="rotate(72 12 12)"/><ellipse cx="12" cy="6.6" rx="3" ry="4.2" transform="rotate(144 12 12)"/><ellipse cx="12" cy="6.6" rx="3" ry="4.2" transform="rotate(216 12 12)"/><ellipse cx="12" cy="6.6" rx="3" ry="4.2" transform="rotate(288 12 12)"/></g><circle cx="12" cy="12" r="2.6" fill="#E8C65A"/></svg>',
 autumn:'<svg viewBox="0 0 24 24"><path d="M12 2.5c4.5 3 7 6.8 7 10.5a7 7 0 0 1-14 0c0-3.7 2.5-7.5 7-10.5z" fill="#D9783F"/><path d="M12 6v15.5M12 11l-3-2.5M12 14.5l3.2-2.6" stroke="#9C4A27" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
 gift:'<svg viewBox="0 0 24 24"><rect x="3.5" y="9" width="17" height="11.5" rx="2" fill="#BBA8DA"/><rect x="2.5" y="6.5" width="19" height="4" rx="1.5" fill="#8E7BB5"/><rect x="10.8" y="6.5" width="2.4" height="14" fill="#fff"/><path d="M12 6.5c-1.5-3-5-3.2-5-1.2 0 1.4 2.8 1.2 5 1.2zm0 0c1.5-3 5-3.2 5-1.2 0 1.4-2.8 1.2-5 1.2z" fill="#8E7BB5"/></svg>',
 paw:'<svg viewBox="0 0 24 24" fill="#8E7BB5"><ellipse cx="12" cy="15.5" rx="4.6" ry="4"/><circle cx="6" cy="10.5" r="2"/><circle cx="9.5" cy="6.5" r="2.1"/><circle cx="14.5" cy="6.5" r="2.1"/><circle cx="18" cy="10.5" r="2"/></svg>',
 book:'<svg viewBox="0 0 24 24"><path d="M3 5.5c3-1.2 6-1.2 9 .8v14c-3-2-6-2-9-.8z" fill="#8FA98A"/><path d="M21 5.5c-3-1.2-6-1.2-9 .8v14c3-2 6-2 9-.8z" fill="#A7C4A0"/></svg>',
 wheel:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#E5DDF1"/><path d="M12 12V3a9 9 0 0 1 7.8 4.5z" fill="#7AA7C7"/><path d="M12 12l7.8-4.5A9 9 0 0 1 19.8 16.5z" fill="#E8C65A"/><path d="M12 12l7.8 4.5A9 9 0 0 1 12 21z" fill="#BBA8DA"/><circle cx="12" cy="12" r="2.2" fill="#2A2433"/><path d="M12 1.5l-1.6 2.6h3.2z" fill="#2A2433"/></svg>'};

/* ================= 나들이 꾹 누르기: 봄 꽃잎 뿌리기 · 가을 낙엽 던지기 (재승 11/22) ================= */
const TOSS={spring:{kind:'petal',cols:['#F2D4DC','#F7E3E8','#EBC3CF','#FBFAF5'],ball:['#F2D4DC','#EBC3CF','#FBFAF5'],lines:['꽃비다~','에취!','예쁘다!','간지러워~','봄이다!'],grab:'꽃잎 모으기',say:'꽃잎 받아라~',coin:'꽃잎 뿌리기'},
 autumn:{kind:'leaf',cols:['#C9573E','#D9783F','#E3A64A','#B8473A'],ball:['#D9783F','#E3A64A','#C9573E'],lines:['으앗 낙엽!','에퉤퉤','가을이다~','반칙이야!','바스락!'],grab:'낙엽 한 줌',say:'낙엽 받아라!',coin:'낙엽 던지기'}};
HOLDACT.spring={lab:'꽃잎 뿌리기!',fn:a=>tossMe(a,'spring')};HOLDACT.autumn={lab:'낙엽 던지기!',fn:a=>tossMe(a,'autumn')};
function tossMe(a,k){const X=SSN,C=TOSS[k];if(!X||!me||X.__pushing)return;X.__pushing=1;setTimeout(()=>{if(SSN===X)X.__pushing=0},4500);
 const d=Math.hypot(me.g.position.x-a.g.position.x,me.g.position.z-a.g.position.z),steps=[];
 if(d>3.0){const p=aimPt(a,2.0);if(p)steps.push({walk:()=>X.route(curUV(me),p)})}
 steps.push({d:.45,start(){faceTo(me,a.g.position.x,a.g.position.z);me.setPose('kneel');emo(me,C.grab)},upd(){me.armOv=[-.9,.2,-.6,-.9,-.2,-.6]},end(){me.armOv=null}},
  {d:.32,start(){me.setPose('stand');faceTo(me,a.g.position.x,a.g.position.z)},upd(p){me.armOv=[-.6*p,.3*p,-.4,-.6*p,-.3*p,-.4]}},
  {d:.3,start(){tossFly(a,C,k);emo(me,C.say)},upd(p){me.armOv=[-.6-1.6*p,.3,-.4+.4*p,-.6-1.6*p,-.3,-.4+.4*p]},end(){me.armOv=null}},
  {d:.5,start(){X.coin(C.coin)}});
 X.meDo(steps)}
function tossFly(a,C,k){const X=SSN,W=X.W,g=new THREE.Group();for(let i=0;i<6;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.05,8,6),new THREE.MeshStandardMaterial({color:C.ball[i%C.ball.length],roughness:.8}));m.scale.set(1.2,.35,.9);m.position.set((Math.random()-.5)*.18,(Math.random()-.5)*.12,(Math.random()-.5)*.18);m.rotation.set(Math.random()*3,Math.random()*3,0);g.add(m)}W.add(g);
 const s=me.g.position.clone().add(new V3(0,1.15,0)),t0=performance.now();let done=false;const bk='__tb_'+k,B=X[bk]||(X[bk]=burst(X,C.kind,34,C.cols,12,1.4));
 X.tk.push(()=>{if(done)return;const p=Math.min(1,(performance.now()-t0)/520),e=a.g.position.clone().add(new V3(0,1.25,0));g.position.lerpVectors(s,e,p);g.position.y+=Math.sin(p*PI)*.6;g.rotation.y+=.2;
  if(p>=1){done=true;W.remove(g);B.fire(e.x,e.y,e.z,.9,1.3);a.poke=performance.now()/1000+.5;hitReact(a,C.lines,1.4);setTimeout(()=>{if(SSN===X)X.__pushing=0},900)}})}

/* ================= 나들이 친구끼리 비켜가기 (재승 11/22) =================
   나들이는 정해진 놀이(썰매·튜브·돗자리·눈사람 등)가 있어서 광장처럼 세게 밀지 않음.
   - 걷고 있는 사람만 움직임: 0.6 안에 다른 사람이 있으면 겹친 만큼 비켜나고, 앞에 있으면 옆으로 돌아감
   - 타는 중(썰매·튜브)·앉은·누운·물속 사람은 안 건드리고, 걷는 쪽이 피해 감
   - 걸을 수 없는 땅·수영장 안으로는 안 밀림 */
function seasonSep(X){const D=.6;const busy=a=>!!a.veh||/C$/.test(a.pose||'')||a.pose==='lie'||a.pose==='sleep'||a.g.position.y<-.1;
 const ok=(u,v)=>(!X.ground||X.ground(u,v))&&!(X.R&&u>X.R[0]&&u<X.R[1]&&v>X.R[2]&&v<X.R[3]);
 const step=(Q,dx,dz)=>{const u=Q.g.position.x+dx,v=Q.g.position.z+dz;if(ok(u,v)){Q.g.position.x=u;Q.g.position.z=v}};
 return dt=>{const L=X.av.filter(a=>a.g.visible&&!a.__nosep);for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const A=L[i],B=L[j];
  let dx=B.g.position.x-A.g.position.x,dz=B.g.position.z-A.g.position.z,d=Math.hypot(dx,dz);if(d>=D||d<1e-4)continue;const nx=dx/d,nz=dz/d,ov=Math.min(D-d,dt*2.5);
  [A,B].forEach(Q=>{if(Q!==me&&Q.walk&&!busy(Q)&&typeof Q.walk.x==='number'&&Math.hypot(Q.walk.x-Q.g.position.x,Q.walk.z-Q.g.position.z)<.8){const f=Q.walk;Q.walk=null;try{f.done&&f.done()}catch(e){}}});
  const wa=!!A.walk&&!busy(A),wb=!!B.walk&&!busy(B);if(!wa&&!wb)continue;const ka=wa&&wb?.5:(wa?1:0),kb=wa&&wb?.5:(wb?1:0);
  [[A,B,ka,-1],[B,A,kb,1]].forEach(([Q,O,k,s])=>{if(!k)return;step(Q,s*nx*ov*k,s*nz*ov*k);const tx=Q.walk.x-Q.g.position.x,tz=Q.walk.z-Q.g.position.z,tl=Math.hypot(tx,tz)||1,ox=(O.g.position.x-Q.g.position.x)/d,oz=(O.g.position.z-Q.g.position.z)/d;
   if((tx*ox+tz*oz)/tl>.15){let sx=-tz/tl,sz=tx/tl;if(sx*ox+sz*oz>0){sx=-sx;sz=-sz}step(Q,sx*dt*1.8,sz*dt*1.8)}})}}}

/* ================= 우편함 (건우 11/22 추가 요청 3-A: 힙한 방명록) =================
   - 친구 방 문 앞(door) · 친구 방 앞 · 내 방 앞에 작은 우편함. 친구 방에선 "편지 넣기" (봉투 색 6 · 우표 8 · 글 60자).
   - 내 방: 안 읽은 편지 있으면 깃발이 올라가고 "편지 N통". 누르면 봉투 더미 → 하나씩 누르면 봉투가 열리고 폴라로이드 카드 (보낸 친구 얼굴 · 이름).
   - 읽은 편지는 "편지함". 마음에 든 편지는 "코르크보드에 꽂기" → 내 방 왼쪽 벽 코르크보드에 폴라로이드로 꽂힘.
   - 답장 = 채팅이 아니라 그 친구 방(문 앞)에 가서 편지 넣기. 친구끼리만 (익명 없음), 신고 · 삭제, 간단한 금칙어 거르기.
   - 저장 ST.mail = {inbox:[{id,from,c,s,t,at,read,pin}], sent:[{to,c,s,t,at}], rep:[]}. 가짜 친구 편지 3통이 데모로 들어 있음.
   ※ README 8번(재승: 글 주고받는 기능 안 넣음)과 부딪히는 기능이라 재승이랑 다시 정해야 함. */
const ENVC=[['라벤더','#BBA8DA'],['크림','#F3E3C3'],['세이지','#A7C4A0'],['스카이','#9CC6D9'],['버터','#E8D38A'],['클라우드','#F0EEE9']];
const STAMP8=['🌷','⭐','🍀','🐶','🐱','☕','🎈','🌙'];
const BADW=['씨발','시발','ㅅㅂ','병신','ㅂㅅ','개새','좆','존나','꺼져','닥쳐','fuck','shit','bitch'];
let MBOX=null;
function mailOf(){if(!ST.mail){const h=3600e3,n=Date.now();ST.mail={inbox:[
 {id:'m1',from:'minji',c:0,s:'🌷',t:PPL.me.name+', 어제 방 진짜 예뻤어! 다음엔 콩이 데리고 놀러 갈게',at:n-3*h,read:false,pin:false},
 {id:'m2',from:'seojun',c:3,s:'☕',t:'과제 끝나면 카페 ㄱ? 내가 살게',at:n-26*h,read:false,pin:false},
 {id:'m3',from:'harin',c:2,s:'🍀',t:'단풍 피크닉 또 가자 김밥은 내가 쌀게',at:n-50*h,read:false,pin:false}],sent:[],rep:[]};save()}return ST.mail}
const unread=()=>mailOf().inbox.filter(m=>!m.read).length;
function ago(t){const m=Math.floor((Date.now()-t)/60000);return m<60?Math.max(1,m)+'분 전':m<1440?Math.floor(m/60)+'시간 전':Math.floor(m/1440)+'일 전'}
function badWord(t){const raw=String(t).toLowerCase(),s=raw.replace(/\s/g,'');return BADW.some(w=>(/^[ㄱ-ㅎ]+$/.test(w)?s:raw).indexOf(w)>=0)}
function mailName(id){return PPL[id]?PPL[id].name:FRM[id]?FRM[id].name:'친구'}

/* 3D 우편함 (깃발: 안 읽은 편지 있으면 올라감) */
function mailboxMesh(up){const g=new THREE.Group();g.userData.kind='mbox';
 mesh(G.cyl(.04,.05,.7),'#8A6A55',0,.35,0,g);mesh(G.box(.42,.3,.6,.06),'#BBA8DA',0,.82,0,g);const top=mesh(G.cyl(.21,.21,.6,false,0,PI),'#BBA8DA',0,.97,0,g);top.rotation.x=PI/2;top.rotation.z=PI/2;
 mesh(G.box(.26,.03,.02),'#2A2433',0,.92,.305,g);
 const fp=new THREE.Group();fp.position.set(.22,.8,-.1);g.add(fp);mesh(G.box(.02,.4,.03),'#2A2433',0,.2,0,fp);mesh(G.box(.02,.14,.2),'#E8C65A',0,.33,.1,fp);
 g.userData.flag=fp;g.setFlag=u=>{fp.rotation.x=u?0:PI/2};g.setFlag(up);g.scale.setScalar(1.1);return g}
function placeMailbox(room,mine){const up=mine?unread()>0:false,g=mailboxMesh(up),mp=room.d&&Array.isArray(room.d.mbox)?room.d.mbox:null;g.position.set(mp?mp[0]:RMH+.65,0,mp?mp[1]:1.3);g.rotation.y=PI/2.6;room.g.add(g);MBOX=g;
 if(mine){const n=unread();if(n)label('bump','편지 '+n+'통',()=>g.localToWorld(new V3(0,1.5,0)),0)}
 return g}

/* 편지 넣기 (친구 방 / 문 앞) */
let WR={c:0,s:0,t:''};
function writeSheet(fid){if(WR.to!==fid){WR.t='';WR.to=fid}const nm=mailName(fid),s=sheet();head(s,nm+'네 우편함에 편지 넣기','친구끼리만 · 이름이 같이 가');
 const pv=el('div','envpv');const env=el('div','env');env.style.background=ENVC[WR.c][1];env.appendChild(el('i','estamp',STAMP8[WR.s]));env.appendChild(el('b','eto','To. '+nm));env.appendChild(el('span','efrom','From. '+(PPL.me?PPL.me.name:'두부')));pv.appendChild(env);s.appendChild(pv);
 s.appendChild(el('div','sub','봉투 색'));const cc=el('div','sw');ENVC.forEach((c,i)=>{const b=el('button',WR.c===i?'on':'',null,()=>{WR.c=i;env.style.background=c[1];[...cc.children].forEach((x,j)=>x.classList.toggle('on',j===i))});b.style.background=c[1];b.title=c[0];cc.appendChild(b)});s.appendChild(cc);
 s.appendChild(el('div','sub','우표'));const sc=el('div','chips stampc');STAMP8.forEach((x,i)=>sc.appendChild(el('button',WR.s===i?'on':'',x,()=>{WR.s=i;env.querySelector('.estamp').textContent=x;[...sc.children].forEach((b,j)=>b.classList.toggle('on',j===i))})));s.appendChild(sc);
 const box=el('div','inp mailinp'),ta=document.createElement('textarea');ta.maxLength=60;ta.placeholder='짧게 한마디 (60자)';ta.value=WR.t;const cnt=el('small','mcnt',WR.t.length+'/60');ta.oninput=()=>{WR.t=ta.value;cnt.textContent=ta.value.length+'/60'};box.appendChild(ta);box.appendChild(cnt);s.appendChild(box);
 const r=el('div','row');r.appendChild(el('button','btn','닫기',closeSheet));r.appendChild(el('button','btn k','우편함에 넣기',()=>{const t=ta.value.trim().slice(0,60);if(!t){toast('한마디 써줘');ta.focus();return}if(badWord(t)){toast('그 말은 못 보내 · 다르게 써줘');return}
  mailOf().sent.push({to:fid,c:WR.c,s:STAMP8[WR.s],t,at:Date.now()});WR={c:WR.c,s:WR.s,t:'',to:fid};save();closeSheet();if(MBOX&&view!=='room'){MBOX.setFlag(true)}toast(nm+' 우편함에 넣었어 · '+nm+' 들어오면 깃발이 올라가')}));s.appendChild(r);
 s.appendChild(el('div','sub','답장도 이렇게 친구 방에 와서 넣는 거야 · 채팅 아님 · 욕설은 걸러져'))}

/* 내 우편함: 봉투 더미 → 열기 */
function mailSheet(){closeSheet();const M=mailOf();let ov=$('#mailov');if(ov)ov.remove();ov=el('div','mailov');ov.id='mailov';$('#app').appendChild(ov);
 const close=()=>{ov.remove();if(view==='room'&&mailSheet.dirty){mailSheet.dirty=0;go('room')}};
 const hd=el('div','mhd');hd.appendChild(el('b',null,'우편함'));hd.appendChild(el('span',null,unread()?'안 읽은 편지 '+unread()+'통 · 맨 위 봉투를 눌러':'다 읽었어'));hd.appendChild(el('button','x','✕',close));ov.appendChild(hd);
 const pile=el('div','mpile');ov.appendChild(pile);const list=M.inbox.filter(m=>!m.read);
 list.slice().reverse().forEach((m,i,arr)=>{const k=arr.length-1-i,e=el('button','env big');e.style.background=ENVC[m.c][1];e.style.setProperty('--r',((k*37)%15-7)+'deg');e.style.setProperty('--y',(k*-10)+'px');e.style.zIndex=10-k;
  e.appendChild(el('i','estamp',m.s));e.appendChild(el('b','eto','From. '+mailName(m.from)));e.appendChild(el('span','efrom',ago(m.at)));e.appendChild(el('i','eflap'));
  e.onclick=()=>{if(k!==0)return;openLetter(m,e)};pile.appendChild(e)});
 if(!list.length)pile.appendChild(el('div','mempty','새 편지는 없어 · 편지함에서 지난 편지를 볼 수 있어'));
 const r=el('div','gbtns mbtm');r.appendChild(el('button','btn','편지함 · '+M.inbox.filter(m=>m.read).length,()=>mailList()));r.appendChild(el('button','btn k','닫기',close));ov.appendChild(r);
 function openLetter(m,e){if(e.classList.contains('open'))return;e.classList.add('open');setTimeout(()=>{if(!ov.isConnected)return;m.read=true;save();mailSheet.dirty=1;showCard(m)},650)}
 function showCard(m){const cv0=el('div','mcardwrap');const c=el('div','mcard');const ph=el('div','mphoto');ph.style.background=ENVC[m.c][1];
  let face='';try{face=avThumb(lookOf(m.from),'face')}catch(x){}if(face){const im=el('img');im.src=face;ph.appendChild(im)}ph.appendChild(el('i','mst',m.s));c.appendChild(ph);
  c.appendChild(el('p','mtext',m.t));c.appendChild(el('span','mfrom','from. '+mailName(m.from)+' · '+ago(m.at)));
  const a=el('div','macts');a.appendChild(el('button','mpin'+(m.pin?' on':''),m.pin?'코르크보드에 꽂힘 ✓':'코르크보드에 꽂기',function(){if(!m.pin&&M.inbox.filter(x=>x.pin).length>=4){toast('코르크보드엔 4장까지 꽂을 수 있어 · 하나 빼고 다시 해줘');return}m.pin=!m.pin;save();mailSheet.dirty=1;this.textContent=m.pin?'코르크보드에 꽂힘 ✓':'코르크보드에 꽂기';this.classList.toggle('on',m.pin);toast(m.pin?'내 방 코르크보드에 꽂았어':'코르크보드에서 뺐어')}));
  a.appendChild(el('button',null,'답장하러 가기',()=>{ov.remove();if(FRM[m.from])go('door',m.from);else toast('그 친구 방이 없어')}));
  a.appendChild(el('button',null,'신고',function(){if(!ppTwice(this,'한 번 더 누르면 신고'))return;mailOf().rep.push({id:m.id,from:m.from,t:m.t,at:Date.now()});M.inbox=M.inbox.filter(x=>x!==m);save();mailSheet.dirty=1;toast('신고했어 · 이 편지는 지웠어');cv0.remove();mailSheet()}));
  a.appendChild(el('button',null,'삭제',function(){if(!ppTwice(this,m.pin?'꽂아 둔 편지야 · 한 번 더 누르면 삭제':'한 번 더 누르면 삭제'))return;M.inbox=M.inbox.filter(x=>x!==m);save();mailSheet.dirty=1;toast('지웠어');cv0.remove();mailSheet()}));c.appendChild(a);
  cv0.appendChild(c);cv0.appendChild(el('button','btn k mnext',unread()?'다음 편지':'확인',()=>{cv0.remove();mailSheet()}));cv0.addEventListener('click',e=>{if(e.target===cv0){cv0.remove();mailSheet()}});ov.appendChild(cv0)}
 function mailList(){const s=el('div','mlist');const rd=M.inbox.filter(m=>m.read);s.appendChild(el('div','mhd2','편지함 · '+rd.length+'통'));const g=el('div','mgrid');
  rd.forEach(m=>{const c=el('button','mmini');c.style.setProperty('--c',ENVC[m.c][1]);c.appendChild(el('i',null,m.s));c.appendChild(el('b',null,mailName(m.from)));c.appendChild(el('span',null,m.t));if(m.pin)c.appendChild(el('em',null,'📌'));c.onclick=()=>{s.remove();showCard(m)};g.appendChild(c)});
  if(!rd.length)g.appendChild(el('div','mempty','아직 읽은 편지가 없어'));s.appendChild(g);s.appendChild(el('button','btn mback','‹ 우편함',()=>s.remove()));ov.appendChild(s)}}

/* 코르크보드 (내 방 벽 장식, 꽂은 편지가 폴라로이드로) */
DECO.cork=['코르크보드',1.3,.95];
function corkTex(){const pins=mailOf().inbox.filter(m=>m.pin).slice(0,4);return ctex(256,188,(x,w,h)=>{x.fillStyle='#C9A57A';x.fillRect(0,0,w,h);let s=7;const r=()=>((s=(s*9301+49297)%233280)/233280);for(let i=0;i<260;i++){x.fillStyle=r()>.5?'rgba(120,80,40,.25)':'rgba(255,240,210,.25)';x.fillRect(r()*w,r()*h,2,2)}
 pins.forEach((m,i)=>{x.save();x.translate(38+i*60,50+(i%2)*40);x.rotate(((i*37)%13-6)/40);x.fillStyle='#fbfaf5';x.fillRect(-24,-30,48,62);x.fillStyle=ENVC[m.c][1];x.fillRect(-20,-26,40,34);x.font='20px sans-serif';x.textAlign='center';x.fillText(m.s,0,-2);x.fillStyle='#2A2433';x.font='700 9px sans-serif';x.fillText(mailName(m.from),0,24);x.fillStyle='#c9463d';x.beginPath();x.arc(0,-30,4,0,7);x.fill();x.restore()});
 if(!pins.length){x.fillStyle='rgba(42,36,51,.55)';x.font='700 15px sans-serif';x.textAlign='center';x.fillText('편지를 꽂아봐',w/2,h/2)}})}
function ensureCork(){const pinned=mailOf().inbox.some(m=>m.pin),has_=ST.room.deco.some(d=>d.k==='cork');if(pinned&&!has_)ST.room.deco.push(D('cork','L',1.55,1.75,0));}


