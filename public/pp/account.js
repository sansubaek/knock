/* ================= PeaPod plus (2026-11-24, 건우 요청) =================
   app.js 뒤에 그대로 이어 붙는 파일. app.js 는 9군데만 살짝 고쳤고(PATCHES.md), 나머지는 전부 여기 있음.
   1) QR 찍은 뒤 흐름: 환영 → 가입 → 닉네임 → 등록 코드 → 방 배정 → 문 열고 입장
   2) 남의 케이스를 찍었을 때: 문 앞(손님) / 잠긴 방 / 분실 신고된 케이스
   3) 오늘: 오늘의 운세, 오늘의 질문(커플), 첫날 할 일
   4) 커플룸: 방 같이 쓰기, 디데이, 지난 질문
   5) 설정: 닉네임, 공개 범위, 분실 모드, 알림, 차단, 약관, 로그아웃, 계정 삭제, 데모 메뉴
   6) 보안: 저장 데이터 검증, 주소 값 검증, 입력 글자 정리, 코드 입력 횟수 제한
   "SERVER:" 주석 = 서버를 붙일 때 서버로 옮겨야 하는 곳. 지금은 전부 이 브라우저 안에서만 돈다. */
const PP=(function(){

/* ---------- 0. 공통 ---------- */
const FREE_ROOM=true;                       // 케이스 없이도 기본 방을 만들 수 있게 (건우 결정 전이라 켜 둠. false 면 케이스 QR 로만 시작)
const CODE_RE=/^[A-HJ-NP-Z2-9]{6}$/;        // QR 주소 6자 (헷갈리는 0·1·I·O 제외)
const REG_RE=/^[0-9]{6}$/;                  // 카드에 적힌 등록 코드 6자리
const NICK_RE=/^[가-힣a-zA-Z0-9]{2,10}$/;
const DATE_RE=/^\d{4}-\d{2}-\d{2}$/;
const RESERVED=['운영자','관리자','운영팀','피팟','peapod','admin','root','system','손님'];
const strip=t=>String(t==null?'':t).normalize('NFC').replace(/[\u0000-\u001F\u007F-\u009F\u200B\u200C\u200E\u200F\u2028-\u202F\u2060-\u206F\uFEFF]/g,'');
const cut=(t,n)=>strip(t).replace(/\s+/g,' ').trim().slice(0,n);
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const rng=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}};
const dnum=d=>{const x=d||new Date();return Math.floor(Date.UTC(x.getFullYear(),x.getMonth(),x.getDate())/864e5)};
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const isGuest=()=>!ST||!ST.me||!!ST.out;
const nick=()=>ST&&ST.me?ST.me.nick:'손님';
const int=(v,a,b,d)=>Number.isInteger(v)&&v>=a&&v<=b?v:d;
const num=(v,a,b,d)=>typeof v==='number'&&isFinite(v)&&v>=a&&v<=b?v:d;
const txt=(v,n)=>typeof v==='string'?cut(v,n):'';
const has=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);   // 'constructor' 같은 물려받은 이름에 속지 않게
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const TMAX=()=>Date.now()+864e5;                                                     // 시간 값은 내일까지만 인정
const okDate=v=>{if(typeof v!=='string'||!DATE_RE.test(v))return false;const p=v.split('-').map(Number),d=new Date(p[0],p[1]-1,p[2]);return ymd(d)===v&&v>='1990-01-01'&&v<=ymd(new Date())};
const dots=()=>{const d=el('span','pp-dots');for(let i=0;i<3;i++)d.appendChild(el('i'));return d};
function H(parent){const h=el('h2','pp-h');for(let i=1;i<arguments.length;i++){const a=arguments[i];if(a==='\n')h.appendChild(document.createElement('br'));else if(Array.isArray(a))h.appendChild(el('em',null,a[0]));else h.appendChild(document.createTextNode(a))}parent.appendChild(h);return h}
const P=(parent,t)=>parent.appendChild(el('p','pp-p',t));

/* ---------- 1. 가짜 서버 (데모) ----------
   SERVER: 케이스 주인·공개 범위·분실 상태는 전부 서버가 판단한다.
   SERVER: 등록 코드는 브라우저로 절대 내려보내지 않는다. 서버가 해시(HMAC)로만 비교하고, 틀린 횟수도 서버가 센다. */
const SECK='peapod_sec_v1';let SECM={fail:0,until:0};   // 틀린 횟수는 방 데이터와 따로 보관 (처음부터 다시 해도 안 지워짐)
const secGet=()=>{try{const s=JSON.parse(localStorage.getItem(SECK));if(obj(s))SECM={fail:int(s.fail,0,5,0),until:num(s.until,0,Date.now()+6e5,0)}}catch(e){}return SECM};
const secSet=s=>{SECM=s;try{localStorage.setItem(SECK,JSON.stringify(s))}catch(e){}};
const SRV={cases:{
 PEA7QK:{theme:'sunset',reg:'246810',label:'새 케이스 (노을 구름)'},
 PEA9DX:{theme:'doodle',reg:'135790',label:'새 케이스 (곰돌이 낙서)'},
 MNJ2KD:{theme:'doodle',owner:'minji',label:'민지 케이스 (친구 방)'},
 DYN6ZB:{theme:null,owner:'doyun',vis:'me',label:'도윤 케이스 (잠긴 방)'},
 HRN4QX:{theme:'door',owner:'harin',lost:'학생회관 1층 카페에 맡겨주시면 찾으러 갈게요. 고맙습니다!',label:'하린 케이스 (분실 신고)'}},
 find(code){if(!CODE_RE.test(code))return null;const m=(ST.myc||[]).find(c=>c.code===code);if(m)return {code,mine:true,theme:m.theme};
  return has(this.cases,code)?Object.assign({code},this.cases[code]):null},
 ofOwner(id){const k=Object.keys(this.cases).find(k=>this.cases[k].owner===id);return k?Object.assign({code:k},this.cases[k]):null},
 claim(code,reg){const c0=has(this.cases,code)?this.cases[code]:null;if(c0&&c0.remote){/* 2차 테스트 케이스: 등록 코드 비교는 서버(/api/peapod/claim)가 한다. 브라우저엔 코드가 없다 */return fetch('/api/pp/claim',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({c:code,code:String(reg)})}).then(r=>r.json()).then(j=>j&&j.ok?{ok:true,theme:c0.theme}:{ok:false,left:j&&typeof j.left==='number'?j.left:0,wait:j&&j.wait?j.wait:0,msg:j&&j.msg}).catch(()=>({ok:false,left:0,msg:'연결이 불안정해요. 잠시 뒤에 다시 해 주세요.'}))}const s=secGet(),now=Date.now();
  if(s.until>now)return {ok:false,wait:Math.ceil((s.until-now)/1000)};
  const c=has(this.cases,code)?this.cases[code]:null;
  if(!c||c.owner||!REG_RE.test(reg)||c.reg!==reg){s.fail=(s.fail||0)+1;let r={ok:false,left:5-s.fail};if(s.fail>=5){s.fail=0;s.until=now+60000;r={ok:false,wait:60}}secSet(s);return r}
  secSet({fail:0,until:0});return {ok:true,theme:c.theme}}};

/* ---------- 2. 저장 데이터 검증 ----------
   localStorage 는 누구나 고칠 수 있으니, 불러올 때마다 모양과 길이를 다시 확인한다. 이상하면 그 부분만 기본값으로. */
function cleanLook(L,d){const o={};if(obj(L)){const ks=Object.keys(L);if(ks.length<=60)ks.forEach(k=>{const v=L[k];if(/^[a-zA-Z0-9_]{1,16}$/.test(k)&&((Number.isInteger(v)&&v>=0&&v<=200)||(typeof v==='string'&&/^[a-zA-Z0-9_]{1,24}$/.test(v))))o[k]=v})}
 Object.keys(d).forEach(k=>{if(typeof o[k]!==typeof d[k])o[k]=d[k]});return o}
function clean(s){const d=defState();if(!obj(s))s=d;
 const fin=(v,m)=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<=m,note=n=>({t:txt(n.t,60),from:txt(n.from,12),c:int(n.c,0,9,0)}),isNote=n=>obj(n)&&typeof n.t==='string';
 s.status=has(STM,s.status)?s.status:'rest';s.look=cleanLook(s.look,d.look);
 const r=obj(s.room)?s.room:d.room;
 r.wall=int(r.wall,0,WALLS.length-1,d.room.wall);r.floor=int(r.floor,0,FLOORS.length-1,d.room.floor);
 r.spot=Array.isArray(r.spot)&&r.spot.length===2?[num(r.spot[0],-RMH,RMH,0),num(r.spot[1],-RMH,RMH,0)]:d.room.spot;
 r.items=(Array.isArray(r.items)?r.items:[]).filter(i=>obj(i)&&has(CATM,i.k)&&fin(i.x,4)&&fin(i.z,4)).slice(0,120);
 r.items.forEach(i=>{i.r=num(i.r,-64,64,0);i.f=int(i.f,0,400,0)});
 r.deco=(Array.isArray(r.deco)?r.deco:[]).filter(x=>obj(x)&&has(DECO,x.k)&&fin(x.u,4)&&fin(x.v,4)&&(x.w==='B'||x.w==='L')).slice(0,60);
 r.deco.forEach(x=>{x.c=int(x.c,-1,400,0)});
 {const was=!r.sz;growRoom(r);r.sz=1;if(was&&obj(s.garden)&&Array.isArray(s.garden.pos)){const gp=s.garden.pos;[0,1].forEach(i=>{if(typeof gp[i]==='number')gp[i]=gp[i]>3?gp[i]+RMD:gp[i]-RMD})}}
 r.notes=(Array.isArray(r.notes)?r.notes:[]).filter(isNote).slice(-40).map(note);
 r.theme=has(THM,r.theme)?r.theme:null;
 if(r.mbox!=null){r.mbox=Array.isArray(r.mbox)&&r.mbox.length===2&&fin(r.mbox[0],5)&&fin(r.mbox[1],5)?[r.mbox[0],r.mbox[1]]:undefined;if(!r.mbox)delete r.mbox}
 if(r.pet!=null){const p=r.pet;if(obj(p)&&has(PETS,p.t)&&has(PETF,p.b))r.pet={t:p.t,b:p.b,c:int(p.c,0,40,0),n:txt(p.n,12),v:typeof p.v==='string'&&/^[a-zA-Z0-9_]{1,16}$/.test(p.v)?p.v:null}; else delete r.pet}
 {const okP=p=>obj(p)&&has(PETS,p.t)&&has(PETF,p.b),mk=p=>({t:p.t,b:p.b,c:int(p.c,0,40,0),n:txt(p.n,12),v:typeof p.v==='string'&&/^[a-zA-Z0-9_]{1,16}$/.test(p.v)?p.v:null,out:p.out?1:0,fed:num(p.fed,0,TMAX(),0)});
  r.pets=(Array.isArray(r.pets)?r.pets:(r.pet?[r.pet]:[])).filter(okP).slice(0,3).map(mk);const fp=r.pets.find(p=>!p.out);if(fp)r.pet={t:fp.t,b:fp.b,c:fp.c,n:fp.n,v:fp.v};else delete r.pet}
 s.room=r;
 const fn={};if(obj(s.fn))Object.keys(s.fn).slice(0,20).forEach(k=>{if(has(FRM,k)&&Array.isArray(s.fn[k]))fn[k]=s.fn[k].filter(isNote).slice(0,20).map(note)});s.fn=fn;
 if(s.coin!=null)s.coin=typeof s.coin==='number'&&isFinite(s.coin)?Math.floor(Math.max(0,Math.min(999999,s.coin))):120;
 if(s.cases!=null)s.cases=(Array.isArray(s.cases)?s.cases:[]).filter(k=>has(THM,k)).slice(0,20);
 if(obj(s.mail)){const M=s.mail,ok=m=>obj(m)&&typeof m.t==='string',at=v=>num(v,0,TMAX(),Date.now());
  M.inbox=(Array.isArray(M.inbox)?M.inbox:[]).filter(ok).slice(0,300).map(m=>({id:txt(m.id,24),from:txt(m.from,20),c:int(m.c,0,ENVC.length-1,0),s:txt(m.s,4),t:txt(m.t,120),at:at(m.at),read:!!m.read,pin:!!m.pin}));
  M.sent=(Array.isArray(M.sent)?M.sent:[]).filter(ok).slice(0,300).map(m=>({to:txt(m.to,20),c:int(m.c,0,ENVC.length-1,0),s:txt(m.s,4),t:txt(m.t,120),at:at(m.at)}));
  M.rep=(Array.isArray(M.rep)?M.rep:[]).filter(ok).slice(0,100).map(m=>({id:txt(m.id,24),from:txt(m.from,20),t:txt(m.t,120),at:at(m.at)}))}else delete s.mail;
 // app.js 가 쓰는 나머지 값: 모양이 이상하면 버려서, app.js 가 처음 값으로 다시 만들게 한다
 if(s.trace!=null){const T=s.trace;if(!(obj(T)&&obj(T.days)&&Array.isArray(T.stamps)))delete s.trace;
  else{const D2={};Object.keys(T.days).filter(k=>/^\d{4}-\d{1,2}-\d{1,2}$/.test(k)).slice(-60).forEach(k=>{const v=T.days[k];D2[k]={knock:int(v&&v.knock,0,1e6,0),friends:int(v&&v.friends,0,1e6,0),qr:int(v&&v.qr,0,1e6,0)}});T.days=D2;
   T.stamps=T.stamps.filter(x=>obj(x)&&has(FRM,x.from)).slice(0,100).map(x=>({from:x.from,s:txt(x.s,4),t:num(x.t,0,TMAX(),Date.now())}))}}
 if(s.hints!=null){const h={};if(obj(s.hints))Object.keys(s.hints).filter(k=>/^[a-zA-Z0-9_]{1,24}$/.test(k)).slice(0,200).forEach(k=>{h[k]=1});s.hints=h}
 if(s.garden!=null){const g=s.garden,okp=p=>obj(p)&&(p.c===null||(has(CROPS,p.c)&&typeof p.t0==='number'&&isFinite(p.t0)));
  if(!(obj(g)&&Array.isArray(g.plots)&&g.plots.length>=1&&g.plots.length<=8&&g.plots.every(okp)))delete s.garden;
  else{const bk={};if(obj(g.basket))Object.keys(g.basket).forEach(k=>{if(has(CROPS,k))bk[k]=int(g.basket[k],0,1e5,0)});g.basket=bk;g.stolen=(Array.isArray(g.stolen)?g.stolen:[]).filter(x=>obj(x)&&has(FRM,x.from)&&has(CROPS,x.c)).slice(0,20)}}
 ['inv','petc','setc','dex'].forEach(k=>{if(s[k]!=null&&!obj(s[k]))delete s[k]});
 if(s.pity!=null)s.pity=obj(s.pity)?{n:int(s.pity.n,0,1e6,0),rare:int(s.pity.rare,0,1e6,0)}:{n:0,rare:0};
 ['tix','seeds','ppity'].forEach(k=>{if(s[k]!=null)s[k]=int(s[k],0,1e6,0)});
 if(s.titles!=null&&!Array.isArray(s.titles))delete s.titles;
 if(s.trs!=null&&!(obj(s.trs)&&typeof s.trs.d==='string'&&obj(s.trs.got)))delete s.trs;
 if(s.streak!=null)s.streak=int(s.streak,1,99999,1);
 if(s.daily!=null&&typeof s.daily!=='string')delete s.daily;
 if(s.admin!=null&&typeof s.admin!=='boolean')delete s.admin;
 // 여기부터 plus 가 쓰는 값
 const me=s.me;if(obj(me)&&typeof me.nick==='string'&&!nickErr(me.nick))s.me={nick:me.nick,via:['kakao','apple','email'].indexOf(me.via)>=0?me.via:'email',at:num(me.at,0,TMAX(),Date.now()),addr:txt(me.addr,20),age14:!!me.age14,agree:{tos:num(me.agree&&me.agree.tos,0,TMAX(),0),pri:num(me.agree&&me.agree.pri,0,TMAX(),0),noti:!!(me.agree&&me.agree.noti)}};else delete s.me;
 s.out=s.out?1:0;
 if(s.rec!=null){const rc={};if(obj(s.rec))['bean','hoop','tower'].forEach(k=>{if(s.rec[k]!=null)rc[k]=int(s.rec[k],0,99999,0)});s.rec=rc}
 ['beanc','hoopc','towerc'].forEach(k=>{if(s[k]!=null){if(obj(s[k])&&typeof s[k].d==='string')s[k]={d:txt(s[k].d,12),c:int(s[k].c,0,1000,0)};else delete s[k]}});
 s.myc=(Array.isArray(s.myc)?s.myc:[]).filter(c=>obj(c)&&typeof c.code==='string'&&CODE_RE.test(c.code)).slice(0,10).map(c=>({code:c.code,theme:has(THM,c.theme)?c.theme:null,at:num(c.at,0,TMAX(),Date.now())}));
 const st=obj(s.set)?s.set:{};s.set={vis:['all','friends','me'].indexOf(st.vis)>=0?st.vis:'friends',lost:{on:!!(st.lost&&st.lost.on),msg:txt(st.lost&&st.lost.msg,80)},
  noti:{visit:!(st.noti&&st.noti.visit===false),seori:!(st.noti&&st.noti.seori===false)},blocked:(Array.isArray(st.blocked)?st.blocked:[]).filter(k=>has(FRM,k)).slice(0,50)};
 const c=s.couple;if(obj(c)&&has(FRM,c.with)&&s.set.blocked.indexOf(c.with)<0){const qa={};if(obj(c.qa))Object.keys(c.qa).filter(k=>/^\d{1,5}$/.test(k)).slice(-400).forEach(k=>{const a=c.qa[k];if(obj(a))qa[k]={qi:int(a.qi,0,QS.length-1,0),me:txt(a.me,80),pa:txt(a.pa,80)}});
  s.couple={with:c.with,since:okDate(c.since)?c.since:null,at:num(c.at,0,TMAX(),Date.now()),qa}}else delete s.couple;
 if(!s.me){s.out=0;s.myc=[];delete s.couple}
 s.qpay=int(s.qpay,0,1e7,0);delete s.sec;
 const f=s.fort;s.fort=obj(f)?{k:int(f.k,0,1e7,0),open:!!f.open,done:!!f.done}:{k:0,open:false,done:false};
 const td=obj(s.todo)?s.todo:{};s.todo={};['av','deco','qr','fort','shown','paid'].forEach(k=>{s.todo[k]=td[k]?1:0});
 return s}
const _load=loadState;loadState=function(){return clean(_load())};

const _sheet=sheet;sheet=function(){const s=_sheet();delete s.dataset.pp;return s};

/* ---------- 3. 입구 화면 틀 ---------- */
let OB=null,FLOW=null;
function obOpen(){obClose();const nb=$('#nban');if(nb)nb.remove();$('#app').classList.add('pp-ob');OB=el('div');OB.id='ppob';const pk=el('div','pp-peek'),lg=el('div','pp-logo','PeaPod');lg.appendChild(dots());pk.appendChild(lg);
 pk.appendChild(el('button','pp-demo','데모 메뉴',demoSheet));OB.appendChild(pk);$('#app').appendChild(OB);return OB}
function obClose(){if(OB){OB.remove();OB=null}$('#app').classList.remove('pp-ob')}
function card(step,total){if(!OB)obOpen();const old=OB.querySelector('.pp-card');if(old)old.remove();const c=el('div','pp-card');
 if(total){const s=el('div','pp-step');for(let i=1;i<=total;i++)s.appendChild(el('i',i<step?'done':i===step?'on':''));c.appendChild(s)}OB.appendChild(c);return c}
// 문 앞 장면을 배경으로 (문패 글자를 바꿔서)
function door(plate,fid){window.__plate=fid?null:plate;_go('door',fid);if(OB)$('#app').classList.add('pp-ob');setView({tx:-.1,ty:-.75,tz:0,hw:2.42,hh:5.1,sh:0,sb:6,dir:'front'},true)}
const steps=()=>FLOW&&FLOW.cs?4:3;

/* ---------- 4. QR 찍은 뒤: 환영 ---------- */
function welcome(cs,demo){FLOW={cs:cs||null,via:null,nick:'',agree:{}};obOpen();door(cs?'주인을 기다리는 방':'빈 방');const c=card();
 if(cs){c.appendChild(el('span','pp-tag','QR '+cs.code+(cs.theme?' · '+THM[cs.theme].n:'')));
  if(isGuest()){H(c,'새 케이스가','\n',['도착했어요.']);P(c,'이 케이스 뒤에는 방이 하나 있어요. 주인으로 등록하면 문이 열리고, 친구가 이 QR을 찍으면 내 방으로 찾아와요.');
   c.appendChild(el('button','pp-btn','시작하기',method));c.appendChild(el('button','pp-btn l','이미 계정이 있어요',login));c.appendChild(el('button','pp-link','주운 케이스라면 알려주기',()=>foundSheet(cs.code)));
   if(demo)c.appendChild(el('p','pp-note','데모: 새 케이스의 QR을 방금 찍은 상태예요.'))}
  else{H(c,'새 케이스를',' ',['등록할까요?']);P(c,nick()+'님 계정에 이 케이스를 더해요.'+(cs.theme?' 등록하면 '+THM[cs.theme].n+' 테마가 열려요.':''));
   c.appendChild(el('button','pp-btn','등록 코드 입력하기',codeStep));c.appendChild(el('button','pp-link','나중에 할게요',()=>{obClose();go('room')}))}}
 else{H(c,'찍으면,',' ',['열려요.']);P(c,'폰케이스 QR 뒤에 있는 내 방이에요. 케이스가 없어도 기본 방을 먼저 만들어 볼 수 있어요. 케이스를 등록하면 그 케이스의 테마가 열려요.');
  c.appendChild(el('button','pp-btn','케이스 없이 방 만들기',method));c.appendChild(el('button','pp-btn l','이미 계정이 있어요',login))}}
function welcomeBack(cs){obOpen();door(nick()+'네 방');const c=card();H(c,'다시',' ',['오셨네요.']);P(c,'이 기기에 '+nick()+'님의 방이 남아 있어요.'+(cs?' 들어온 뒤에 새 케이스를 등록할 수 있어요.':''));
 c.appendChild(el('button','pp-btn',nick()+'님으로 들어가기',()=>{ST.out=0;save();if(cs)welcome(cs);else enter()}));c.appendChild(el('button','pp-link','다른 계정으로 시작하기',()=>wipeSheet('다른 계정으로 시작하면 이 기기에 저장된 방이 지워져요.')))}
function login(){if(ST.me){ST.out=0;save();toast(nick()+'님으로 들어왔어요');if(FLOW&&FLOW.cs)welcome(FLOW.cs);else{obClose();go('room')}return}
 const s=sheet();head(s,'이미 계정이 있어요');const b=el('div','pp-scroll');b.appendChild(el('p','pp-p','이 기기에는 저장된 계정이 없어요. 다른 기기에서 만든 계정으로 들어오는 건 서버를 연결한 뒤에 돼요.'));b.appendChild(el('button','pp-btn','확인',closeSheet));s.appendChild(b)}
function foundSheet(code,owner){const s=sheet();head(s,'주운 케이스 알려주기',owner?'주인에게 알림이 가요':'운영팀이 받아요');const b=el('div','pp-scroll');
 b.appendChild(el('p','pp-p','어디에 두었는지 짧게 적어 주세요. 연락처는 적지 않아도 돼요.'));const ta=document.createElement('textarea');ta.className='pp-ta';ta.maxLength=80;ta.placeholder='예) 정문 앞 편의점 계산대에 맡겼어요';b.appendChild(ta);
 const er=el('div','pp-err');b.appendChild(er);
 b.appendChild(el('button','pp-btn','보내기',()=>{const t=cut(ta.value,80);if(t.length<4){er.textContent='조금만 더 자세히 적어 주세요.';return}if(badWord(t)){er.textContent='그 말은 보낼 수 없어요.';return}
  /* SERVER: 신고 내용 저장 + 주인에게 알림. 지금은 보내는 척만. */closeSheet();toast('알려주셔서 고맙습니다');if(owner)lostDone()}));s.appendChild(b)}

/* ---------- 5. 가입 방법 → 동의 → 닉네임 ---------- */
function method(){const c=card(1,steps());H(c,'어떻게',' ',['시작할까요?']);P(c,'전화번호와 실명은 받지 않아요.');
 [['kakao','카카오로 계속하기','pp-btn v'],['apple','Apple로 계속하기','pp-btn'],['email','이메일로 계속하기','pp-btn l']].forEach(m=>c.appendChild(el('button',m[2],m[1],()=>{FLOW.via=m[0];agree()})));
 c.appendChild(el('p','pp-note','데모라서 실제 로그인 창은 건너뛰어요. 서버를 연결하면 진짜 로그인으로 바뀌어요.'))}
function agree(){const c=card(1,steps());H(c,['동의'],'가 필요해요');const A=FLOW.agree,rows=[['age','만 14세 이상이에요',1],['tos','이용약관',1,'tos'],['pri','개인정보 수집·이용',1,'pri'],['noti','친구 방문·서리 알림 받기',0]];
 const all=el('button','pp-chk all');all.appendChild(el('i','bx'));all.appendChild(document.createTextNode('모두 동의'));c.appendChild(all);const els={};
 const upd=()=>{rows.forEach(r=>els[r[0]].classList.toggle('on',!!A[r[0]]));all.classList.toggle('on',rows.every(r=>A[r[0]]));nx.disabled=!rows.every(r=>!r[2]||A[r[0]])};
 rows.forEach(r=>{const b=el('button','pp-chk');b.appendChild(el('i','bx'));b.appendChild(document.createTextNode(r[1]));b.appendChild(el('small',null,r[2]?'필수':'선택'));
  if(r[3]){const v=el('span','vw','보기');v.onclick=e=>{e.stopPropagation();docSheet(r[3])};b.appendChild(v)}b.onclick=()=>{A[r[0]]=!A[r[0]];upd()};els[r[0]]=b;c.appendChild(b)});
 all.onclick=()=>{const on=!rows.every(r=>A[r[0]]);rows.forEach(r=>A[r[0]]=on);upd()};
 const nx=el('button','pp-btn','다음',()=>{A.seen=1;nickStep()});c.appendChild(nx);upd()}
function nickErr(t){if(t.length<2)return '2자 이상으로 지어 주세요.';if(!NICK_RE.test(t))return '한글·영문·숫자만, 2~10자로 지어 주세요.';if(badWord(t))return '그 이름은 쓸 수 없어요.';
 const lo=t.toLowerCase();if(RESERVED.some(w=>lo.indexOf(w)>=0))return '그 이름은 쓸 수 없어요.';return ''}
function nickStep(){const c=card(2,steps());H(c,'방 주인',' ',['이름'],'을 정해요');P(c,'문패에 걸리는 이름이에요. 나중에 설정에서 바꿀 수 있어요.');
 const i=document.createElement('input');i.className='pp-in';i.maxLength=10;i.placeholder='2~10자 · 한글, 영문, 숫자';i.value=FLOW.nick||'';i.autocomplete='off';i.spellcheck=false;c.appendChild(i);
 const pv=el('div','pp-err');pv.style.color='#766A85';c.appendChild(pv);const er=el('div','pp-err');c.appendChild(er);
 const show=()=>{const t=strip(i.value).trim();pv.textContent=t?'문패: '+t+'네 방':'';er.textContent=''};i.oninput=show;show();
 const next=()=>{const t=strip(i.value).trim(),e=nickErr(t);if(e){er.textContent=e;i.focus();return}FLOW.nick=t;i.blur();FLOW.cs?codeStep():assign()};
 i.onkeydown=e=>{if(e.key==='Enter')next()};c.appendChild(el('button','pp-btn','다음',next))}

/* ---------- 6. 등록 코드 ---------- */
function codeStep(){const member=!isGuest(),c=card(member?0:3,member?0:steps());H(c,'카드의',' ',['6자리 코드'],'를','\n','입력해요');
 P(c,'케이스와 함께 온 카드에 적혀 있어요. 한 번 등록하면 이 케이스의 주인은 한 명뿐이에요.');
 const w=el('div','pp-code'),ins=[];for(let k=0;k<6;k++){const i=document.createElement('input');i.inputMode='numeric';i.maxLength=1;i.autocomplete=k?'off':'one-time-code';i.setAttribute('aria-label','코드 '+(k+1)+'번째 숫자');ins.push(i);w.appendChild(i)}c.appendChild(w);
 const er=el('div','pp-err');c.appendChild(er);const val=()=>ins.map(i=>i.value).join('');
 const fill=t=>{const d=String(t).replace(/\D/g,'').slice(0,6).split('');ins.forEach((i,k)=>i.value=d[k]||'');(ins[Math.min(d.length,5)]).focus()};
 ins.forEach((i,k)=>{i.oninput=()=>{const v=i.value.replace(/\D/g,'');if(v.length>1){fill(v);return}i.value=v;w.classList.remove('bad');er.textContent='';if(v&&k<5)ins[k+1].focus()};
  i.onkeydown=e=>{if(e.key==='Backspace'&&!i.value&&k>0){ins[k-1].value='';ins[k-1].focus()}if(e.key==='Enter')sub()};
  i.onpaste=e=>{e.preventDefault();fill((e.clipboardData||window.clipboardData).getData('text'))}});
 let busy=0;const sub=()=>{const v=val();if(!REG_RE.test(v)){er.textContent='숫자 6자리를 모두 입력해 주세요.';return}if(busy)return;busy=1;Promise.resolve(SRV.claim(FLOW.cs.code,v)).then(r=>{busy=0;
  if(r.ok){ins.forEach(i=>i.blur());assign();return}w.classList.remove('bad');void w.offsetWidth;w.classList.add('bad');
  er.textContent=r.msg?r.msg:r.wait?'여러 번 틀렸어요. '+r.wait+'초 뒤에 다시 시도해 주세요.':'코드가 맞지 않아요. 다시 확인해 주세요.'+(typeof r.left==='number'&&r.left>0?' (남은 시도 '+r.left+'번)':'');ins.forEach(i=>i.value='');ins[0].focus()})};
 c.appendChild(el('button','pp-btn','등록하기',sub));
 c.appendChild(el('button','pp-link','코드 카드를 잃어버렸어요',()=>{const s=sheet();head(s,'코드 카드를 잃어버렸어요');const b=el('div','pp-scroll');b.appendChild(el('p','pp-p','구매 내역을 확인한 뒤 새 코드를 보내 드려요. peapod.kr 문의하기로 주문 정보를 보내 주세요.'));b.appendChild(el('button','pp-btn','확인',closeSheet));s.appendChild(b)}));
 if(SRV.cases[FLOW.cs.code]&&SRV.cases[FLOW.cs.code].reg)c.appendChild(el('p','pp-note','데모 코드: '+SRV.cases[FLOW.cs.code].reg))}

/* ---------- 7. 방 배정 → 입장 ---------- */
function roomNo(seed){const h=hash(seed);return (1+h%4)+'동 '+((2+(h>>>3)%7)*100+1+(h>>>7)%8)+'호'}
function assign(){const cs=FLOW.cs,member=!isGuest(),c=card(member?0:steps(),member?0:steps());H(c,'방을',' ',['배정'],'하고 있어요');const w=el('div','pp-wait');for(let i=0;i<3;i++)w.appendChild(el('i'));c.appendChild(w);const F=FLOW;
 setTimeout(()=>{if(!OB||FLOW!==F)return;/* 기다리는 사이 다른 화면으로 갔으면 그만 */const now=Date.now();
  if(!member&&ST.me){/* 로그아웃된 예전 계정이 남아 있으면 그 데이터를 물려받지 않게 새로 시작 */ST=clean(defState())}eco();
  if(!member){ST.me={nick:FLOW.nick,via:FLOW.via||'email',at:now,addr:roomNo((cs?cs.code:'')+FLOW.nick),age14:true,agree:{tos:now,pri:now,noti:!!FLOW.agree.noti}};ST.out=0;ST.admin=false;ST.cases=[];ST.trace={days:{},stamps:[]};const n=!!FLOW.agree.noti;ST.set.noti={visit:n,seori:n};PPL.me.name=ST.me.nick}
  if(cs){if(!ST.myc.some(x=>x.code===cs.code))ST.myc.push({code:cs.code,theme:cs.theme,at:now});if(cs.theme){ST.cases=[cs.theme].concat((ST.cases||[]).filter(k=>k!==cs.theme));if(!member)setTheme(cs.theme)}}
  save();door(nick()+'네 방');result(cs,member)},1500)}
function setTheme(k){applyTheme(ST.room,k);ST.room.deco=ST.room.deco.filter(d=>d.k!=='mycase');save()}
function result(cs,member){const c=card(member?0:steps(),member?0:steps());
 if(member){H(c,'케이스를',' ',['등록했어요.']);const k=el('div','pp-key');keyRow(k,'케이스',cs.code);if(cs.theme)keyRow(k,'열린 테마',THM[cs.theme].n,THM[cs.theme].fab);c.appendChild(k);
  if(cs.theme&&ST.room.theme!==cs.theme){c.appendChild(el('button','pp-btn','방을 '+THM[cs.theme].n+' 테마로 바꾸기',()=>{setTheme(cs.theme);enter()}));c.appendChild(el('button','pp-btn l','지금 방 그대로 두기',enter))}else c.appendChild(el('button','pp-btn','내 방으로',enter));return}
 H(c,nick()+'님의 방이','\n',['배정됐어요.']);const k=el('div','pp-key');keyRow(k,'주소','PeaPod '+ST.me.addr);keyRow(k,'열쇠',cs?'케이스 '+cs.code:'아직 없어요');
 keyRow(k,'방 테마',cs&&cs.theme?THM[cs.theme].n:'기본',cs&&cs.theme?THM[cs.theme].fab:null);keyRow(k,'공개 범위','QR 찍은 사람');c.appendChild(k);
 P(c,cs?'문패를 걸어뒀어요. 친구가 내 케이스 QR을 찍으면 이 문 앞으로 와요.':'문패를 걸어뒀어요. 케이스를 등록하면 그 케이스의 테마가 열려요.');c.appendChild(el('button','pp-btn','문 열고 들어가기',enter))}
function keyRow(k,a,b,col){const r=el('div','r');r.appendChild(el('span',null,a));const v=el('b');if(col){const s=el('i','sw1');s.style.background=col;v.appendChild(s)}v.appendChild(document.createTextNode(b));r.appendChild(v);k.appendChild(r)}
function enter(){obClose();FLOW=null;window.__plate=null;if(view!=='door'||!DOOR){go('room');return}
 const D=DOOR;D.opening=false;D.n=2;D.shake=.22;try{knockSound();setTimeout(knockSound,240)}catch(e){}
 setTimeout(()=>{if(DOOR!==D)return;D.opening=true;if(me)me.setPose('happy')},520);
 setTimeout(()=>{if(DOOR===D)setView({tx:0,ty:1.2,tz:-.2,hw:.9,hh:1.4,sh:0})},850);
 setTimeout(()=>{if(DOOR===D)$('#fade').classList.add('on')},1300);
 setTimeout(()=>{if(DOOR!==D){$('#fade').classList.remove('on');return}go('room');requestAnimationFrame(()=>$('#fade').classList.remove('on'))},1800)}

/* ---------- 8. 남의 케이스를 찍었을 때 ---------- */
function lostScreen(msg,code,owner){obOpen();door('주인을 찾고 있어요');const c=card();c.appendChild(el('span','pp-tag','분실 신고된 케이스'));H(c,'이 폰을',' ',['주우셨나요?']);
 const q=el('div','pp-ans');q.appendChild(el('b',null,'주인이 남긴 말'));q.appendChild(document.createTextNode(msg||'(남긴 말이 없어요)'));c.appendChild(q);
 P(c,'주인의 이름과 연락처는 보이지 않아요. 아래 버튼으로 알려주시면 주인이 방에 들어올 때 바로 보여요.').style.marginTop='12px';
 c.appendChild(el('button','pp-btn','주인에게 알리기',()=>foundSheet(code,owner||'owner')))}
function lockedScreen(name){obOpen();if(name)door(null,name.id);else door('잠긴 방');const c=card();H(c,'지금은 문이',' ',['잠겨 있어요.']);P(c,(name?name.n+'님이':'주인이')+' 방을 닫아뒀어요. 문이 열리면 다시 찾아와 주세요.');
 c.appendChild(el('button','pp-btn',isGuest()?'나도 방 만들기':'내 방으로',()=>isGuest()?route({}):(obClose(),go('room'))))}
function visit(cs){if(!has(FRM,cs.owner)){unknown(cs.code);return}const f=FRM[cs.owner];
 if(cs.lost){lostScreen(cs.lost,cs.code,cs.owner);return}
 if(cs.vis==='me'){lockedScreen({id:cs.owner,n:f.name});return}
 obClose();_go('door',cs.owner)}
function lostDone(){const c=card();H(c,'알림을',' ',['보냈어요.']);P(c,'주인이 확인하면 찾으러 갈 거예요. 고맙습니다.');c.appendChild(el('button','pp-btn',isGuest()?'PeaPod 가 뭔지 보기':'내 방으로',()=>isGuest()?route({}):(obClose(),go('room'))))}
function unknown(code){obOpen();door('빈 방');const c=card();H(c,'등록되지 않은',' ',['QR이에요.']);P(c,code?'코드 '+code+' 를 찾을 수 없어요. 케이스의 QR을 다시 찍어 주세요.':'PeaPod 케이스의 QR이 아니에요. 케이스 뒷면의 QR을 다시 찍어 주세요.');c.appendChild(el('button','pp-btn','처음으로',()=>route({})))}
function needJoin(){const s=sheet();head(s,'방 주인만 할 수 있어','구경은 그대로 할 수 있어');const r=el('div','row');r.appendChild(el('button','btn','닫기',closeSheet));r.appendChild(el('button','btn k','나도 방 만들기',()=>{closeSheet();route({})}));s.appendChild(r)}

/* ---------- 9. 길 정하기 ---------- */
function params(){const o={};try{const u=new URLSearchParams(location.search),c=String(u.get('c')||'').toUpperCase();if(c)o.c=CODE_RE.test(c)?c:'??????';if(u.has('free'))o.free=1}catch(e){}return o}
function route(q){q=q||{};closeSheet();obClose();
 if(q.c){const cs=SRV.find(q.c);if(!cs){unknown(CODE_RE.test(q.c)?q.c:'');return}if(cs.mine){if(isGuest()){/* 로그아웃한 채로 내 케이스가 찍혔을 때 = 남이 찍은 것과 같다 */if(ST.set.lost.on){lostScreen(ST.set.lost.msg,cs.code,null);return}if(ST.set.vis==='me'){lockedScreen(null);return}welcomeBack();return}go('room');toast('내 케이스야');return}if(cs.owner){visit(cs);return}if(ST.me&&ST.out){welcomeBack(cs);return}welcome(cs);return}
 if(q.free&&FREE_ROOM&&isGuest()&&!ST.me){welcome(null);return}
 if(ST.me&&!ST.out){go('room');return}
 if(ST.me&&ST.out){welcomeBack();return}
 welcome(SRV.find('PEA7QK'),true)}
function boot(){let raw=null;try{raw=localStorage.getItem(KEY)}catch(e){}
 try{prep();route(params());return}catch(e){console.error('PeaPod: 저장된 방을 여는 중 오류',e);window.__ppErr=e}
 // 저장 데이터 때문에 못 열었을 때: 지우지 않고 따로 보관해 둔 뒤, 기본 상태로 연다
 if(!DEMO&&AUTH){AUTH=false;netFail(window.__ppErr||'err');return}
 try{if(raw)localStorage.setItem(KEY+'_bad',raw)}catch(e){}
 try{obClose();ST=clean(defState());prep();route({});toast('저장된 방을 여는 데 문제가 있어서 새로 시작했어')}catch(e){console.error(e);_go('room')}}
function prep(){ST=clean(ST);PPL.me.name=nick();eco();
 // 아바타·반려동물은 실제로 한 번 만들어 보고, 못 만들면 기본값으로
 try{const a=new Avatar(ST.look);a.dispose()}catch(e){ST.look=defState().look}
 if(ST.room.pet){try{petMesh(ST.room.pet.t,ST.room.pet.b,ST.room.pet.c,ST.room.pet.v)}catch(e){delete ST.room.pet}}}

/* ---------- 10. 화면 훅 (app.js 함수를 감싸서 덧붙임) ---------- */
const _go=go,GUEST_OK={door:1,friend:1};
go=function(v,arg){if(isGuest()&&!GUEST_OK[v]){route({});return}
 if((v==='door'||v==='friend')&&arg){const oc=SRV.ofOwner(arg);if(oc&&oc.vis==='me'){lockedScreen({id:arg,n:FRM[arg].name});return}}   // 잠근 방은 어느 길로 가도 잠겨 있다
 _go(v,arg);if(OB)$('#app').classList.add('pp-ob');if(v==='room')try{ppUnstick()}catch(x){}
 if(v==='room'&&!isGuest()){placePartner();if(!ST.todo.shown){ST.todo.shown=1;save();setTimeout(()=>{if(view==='room'&&!edit)nbanner('방에 잘 들어왔어','첫날 할 일 보기',()=>todaySheet())},2600)}}
 if(v==='friend')mark('visit');if(v==='av')mark('av')};
const _chrome=chrome;
chrome=function(){const g0=$('#ppguest');if(g0)g0.remove();_chrome();if(edit)return;
 if(isGuest()){$('#nav').classList.add('hide');if(view==='friend'){$('#tr').innerHTML=''}
  if((view==='door'||view==='friend')&&!OB){const g=el('div','pp-guest');g.id='ppguest';g.appendChild(el('span',null,DEMO?'손님으로 구경하는 중이에요':'손님으로 구경 중'));if(!DEMO){const lb=el('button',null,'내 방이면 로그인',()=>{obOpen();acct('login')});lb.style.cssText='background:transparent;color:#fff;text-decoration:underline;padding:9px 4px;margin-left:auto';g.appendChild(lb)}g.appendChild(el('button',null,'나도 방 만들기',()=>route({})));$('#app').appendChild(g)}return}
 if(view==='room'){const b=$('#tl .ttl b'),c=ST.couple;if(b&&c&&FRM[c.with])b.textContent=nick()+' · '+FRM[c.with].name+'네 방';
  const fb=$('#fabs'),t=el('button','pill',null,()=>todaySheet());if(todayNew())t.appendChild(el('i','nw'));t.appendChild(document.createTextNode('오늘'));fb.insertBefore(t,fb.firstChild);fb.insertBefore(el('button','pill','설정',setSheet),fb.firstChild)}};
// 손님은 구경만
const _write=writeSheet;writeSheet=function(id){if(isGuest()){needJoin();return}_write(id)};
const _seori=seoriSheet;seoriSheet=function(id){if(isGuest()){needJoin();return}_seori(id)};
const _notes=notesSheet;notesSheet=function(){if(isGuest()){needJoin();return}_notes()};
const _poke=poke;poke=function(id){if(isGuest()){needJoin();return}if(view==='room'&&PARTNER&&ST.couple&&id===ST.couple.with){partnerSheet();return}_poke(id)};
const _cok=chatOK;chatOK=function(){if(isGuest())return false;return _cok()||(view==='room'&&!!PARTNER&&!!PARTNER.g.parent)};
const _cw=chatWith;chatWith=function(){return view==='room'&&!VISIT&&PARTNER&&ST.couple?ST.couple.with:_cw()};
// 차단한 친구, 커플 상대는 '놀러 왔어' 알림에서 뺌 / 알림을 꺼두면 배너 없이 조용히 들어옴
const _visit=visitNotify;visitNotify=function(id){if(isGuest()||ST.set.blocked.indexOf(id)>=0||(ST.couple&&ST.couple.with===id))return;if(!ST.set.noti.visit){if(!has(FRM,id))return;VISIT=id;VISIT_T=performance.now();if(view==='room')showVisitor();return}_visit(id)};
const _stolen=stolenCard;stolenCard=function(){if(!isGuest()&&!ST.set.noti.seori)return;const gd=myGarden();if(gd.stolen)gd.stolen=gd.stolen.filter(x=>ST.set.blocked.indexOf(x.from)<0);_stolen()};
const _report=reportSheet;reportSheet=function(){_report();const id=chatWith();if(!id||!FRM[id]||(ST.couple&&ST.couple.with===id))return;
 $('#sheet').appendChild(el('button','pp-link','이 친구 차단하기',()=>{block(id);closeSheet()}))};
function block(id){if(!has(FRM,id))return;if(ST.set.blocked.indexOf(id)<0)ST.set.blocked.push(id);const M=mailOf();M.inbox=M.inbox.filter(m=>m.from!==id);save();if(VISIT===id)kickVisitor();if(view==='room')go('room');toast(FRM[id].name+' 차단했어 · 설정에서 풀 수 있어')}
// 첫날 할 일 · 운세 미션 표시
const _editOn=editOn;editOn=function(){_editOn();mark('deco')};
const _mail=mailSheet;mailSheet=function(){_mail();mark('mail')};
const _qr=qrSheet;qrSheet=function(){_qr();mark('qr')};
function mark(k){if(isGuest())return;let ch=false;if(k in ST.todo&&!ST.todo[k]){ST.todo[k]=1;ch=true}
 const F=fortune();if(F.mis.k===k&&ST.fort.k===F.day&&ST.fort.open&&!ST.fort.done){ST.fort.done=true;ch=true;setTimeout(()=>addCoin(10,'운세 미션'),900)}
 if(ch){save();todoPay()}}
const TODO=[['av','아바타 꾸미기',()=>go('av')],['deco','가구 하나 놓아 보기',()=>editOn()],['qr','친구 추가 화면 열어 보기',()=>{go('hub');setTimeout(qrSheet,300)}],['fort','오늘의 운세 열어 보기',null]];
function todoPay(){if(!ST.todo.paid&&TODO.every(t=>ST.todo[t[0]])){ST.todo.paid=1;save();setTimeout(()=>addCoin(30,'첫날 할 일 끝'),1200)}}

/* ---------- 11. 오늘 ---------- */
const LINES=['미뤄둔 연락 하나만 해도 하루가 가벼워져.','오늘은 서두르지 않는 쪽이 이겨.','작게 시작한 일이 생각보다 멀리 가는 날.','먼저 인사하면 좋은 일이 따라와.','평소 안 가던 길로 가 보면 재밌는 걸 발견해.','오늘 한 정리는 내일의 나를 살려.',
 '고민은 짧게, 간식은 든든하게.','누가 도와달라고 하면 흔쾌히. 금방 돌아와.','계획이 틀어져도 괜찮아. 바뀐 쪽이 더 나아.','오래 못 본 친구 생각이 나면 그게 신호야.','집중이 잘 되는 날. 딱 하나만 끝내 보자.','칭찬 한마디가 오늘의 행운을 불러.',
 '쉬는 것도 일정에 넣어야 하는 날.','새로운 걸 배우기 좋은 날. 10분이면 충분해.','말보다 메모가 힘을 쓰는 날.','기대 안 한 곳에서 웃을 일이 생겨.','오늘은 내 속도가 정답이야.','사소한 약속을 지키면 큰 믿음이 돼.',
 '방을 조금 바꾸면 기분도 따라 바뀌어.','망설이던 걸 물어보기 좋은 날.','하나 덜어내면 하나가 들어와.','오늘의 실수는 내일의 이야깃거리.','좋아하는 노래로 시작하면 끝까지 순조로워.','고마운 사람한테 표현하기 딱 좋은 날.'];
const SPOTS=['침대','소파','책상','텃밭','우편함 앞','창가','러그 위'];
const MIS=[{k:'visit',t:'친구 방에 놀러 가기'},{k:'deco',t:'방 꾸미기 열어 보기'},{k:'av',t:'아바타 꾸미러 가기'},{k:'mail',t:'우편함 열어 보기'}];
function fortune(){const day=dnum(),r=rng(hash((ST.me?ST.me.at:0)+'|'+day));const pick=a=>a[Math.floor(r()*a.length)];
 return {day,line:pick(LINES),luck:[['사람운',2+Math.floor(r()*4)],['공부·일운',2+Math.floor(r()*4)],['금전운',2+Math.floor(r()*4)]],col:pick(ENVC),spot:pick(SPOTS),mis:pick(MIS)}}
const todayNew=()=>!isGuest()&&(!(ST.fort.k===dnum()&&ST.fort.open)||(ST.couple&&!todayQA().me));
function todaySheet(){if(isGuest()){needJoin();return}const s=sheet(),d=new Date();s.dataset.pp='today';head(s,'오늘',(d.getMonth()+1)+'월 '+d.getDate()+'일 '+'일월화수목금토'[d.getDay()]+'요일');const b=el('div','pp-scroll');s.appendChild(b);
 if(!ST.todo.paid)todoBox(b);fortBox(b);try{ppToday(b)}catch(e){}qBox(b)}
function fortBox(b){const F=fortune(),x=el('div','pp-box k');b.appendChild(x);x.appendChild(el('h4',null,'오늘의 운세'));
 if(!(ST.fort.k===F.day&&ST.fort.open)){x.appendChild(el('div','sm','하루에 한 번, '+nick()+'의 오늘을 봐줄게.'));x.appendChild(el('button','pp-mini','운세 열어 보기',()=>{ST.fort={k:F.day,open:true,done:false};save();mark('fort');todaySheet();chrome()}));return}
 x.appendChild(el('div','big',F.line));const rs=el('div','pp-rows');F.luck.forEach(l=>{const r=el('div','r');r.appendChild(el('span',null,l[0]));const v=el('b'),p=el('span','pp-luck');for(let i=1;i<=5;i++)p.appendChild(el('i',i<=l[1]?'on':''));v.appendChild(p);r.appendChild(v);rs.appendChild(r)});
 const r1=el('div','r');r1.appendChild(el('span',null,'행운의 색'));const v1=el('b'),sw=el('i','sw1');sw.style.cssText='display:inline-block;width:13px;height:13px;border-radius:50%;margin-right:6px;vertical-align:-1px;border:1.5px solid rgba(42,36,51,.2);background:'+F.col[1];v1.appendChild(sw);v1.appendChild(document.createTextNode(F.col[0]));r1.appendChild(v1);rs.appendChild(r1);
 const r2=el('div','r');r2.appendChild(el('span',null,'행운의 자리'));r2.appendChild(el('b',null,F.spot));rs.appendChild(r2);
 const r3=el('div','r');r3.appendChild(el('span',null,'오늘 방에서 할 일'));r3.appendChild(el('b',null,F.mis.t+(ST.fort.done?' · 완료':' · +10 코인')));rs.appendChild(r3);x.appendChild(rs);
 x.appendChild(el('div','sm','재미로 보는 운세야.')).style.marginTop='8px'}
function todoBox(b){const x=el('div','pp-box');b.appendChild(x);x.appendChild(el('h4',null,'첫날 할 일 · 다 하면 +30 코인'));
 TODO.forEach(t=>{const on=!!ST.todo[t[0]],r=el('button','pp-todo'+(on?' on':''));r.appendChild(el('i','bx'));r.appendChild(document.createTextNode(t[1]));if(!on&&t[2]){r.appendChild(el('span','go','하러 가기 ›'));r.onclick=()=>{closeSheet();t[2]()}}x.appendChild(r)})}

/* ---------- 12. 커플룸 ---------- */
const QS=[['처음 만난 날, 서로의 첫인상은 어땠어?','생각보다 말이 많아서 편했어.'],['요즘 가장 자주 듣는 노래는?','아침에 듣는 잔잔한 거. 이따 보내줄게.'],['같이 가 보고 싶은 곳 하나만 고른다면?','바다 보이는 조용한 동네.'],['내가 해준 것 중에 제일 기억에 남는 건?','아플 때 죽 사다 준 거.'],
 ['오늘 하루를 한 단어로 말하면?','무난.'],['상대의 어떤 버릇이 귀여워?','집중하면 입 내미는 거.'],['다퉜을 때 먼저 풀리는 방법은?','맛있는 거 먹으러 가자고 하면 풀려.'],['둘이서 꼭 배워 보고 싶은 게 있어?','요리. 파스타부터.'],
 ['요즘 나한테 고마웠던 순간은?','늦게까지 얘기 들어줬을 때.'],['쉬는 날 이상적인 하루는?','늦잠, 산책, 영화 한 편.'],['최근에 혼자 웃었던 일은?','네가 보낸 사진 다시 보다가.'],['우리만 아는 말이나 장난이 있다면?','문 앞에서 콩콩 하는 거.'],
 ['상대가 제일 멋있어 보일 때는?','뭔가에 푹 빠져 있을 때.'],['올해 안에 같이 해보고 싶은 것?','일출 보러 가기.'],['내가 모를 것 같은 요즘 고민이 있어?','잠을 좀 못 자.'],['함께 먹은 것 중 최고는?','비 오는 날 먹은 칼국수.'],
 ['상대에게 어울리는 색은?','연보라. 이유는 비밀.'],['기념일에 받고 싶은 건 선물이야, 시간이야?','시간. 하루 통째로.'],['어릴 때 꿈은 뭐였어?','만화 그리는 사람.'],['요즘 제일 갖고 싶은 건?','푹 자는 주말.'],
 ['서로 닮았다고 느끼는 점은?','길 잘 못 찾는 거.'],['반대로 정말 다른 점은?','나는 아침형, 너는 올빼미.'],['힘들 때 듣고 싶은 말은?','잘하고 있어, 한마디.'],['같이 본 것 중 다시 보고 싶은 영화나 드라마는?','처음 같이 본 그거.'],
 ['상대의 방에서 제일 마음에 드는 건?','창가 자리.'],['10년 뒤 우리는 뭐 하고 있을까?','지금처럼 별거 아닌 걸로 웃고 있을 듯.'],['오늘 서로에게 주고 싶은 점수는? 이유도.','100점. 답장이 빨랐어.'],['최근에 새로 알게 된 상대의 모습은?','생각보다 눈물이 많더라.'],
 ['둘만의 규칙을 하나 만든다면?','자기 전에 오늘 좋았던 거 하나 말하기.'],['같이 키우고 싶은 게 있어? 식물도 좋아.','작은 화분 하나.'],['내가 요리해 준다면 뭘 먹고 싶어?','계란말이.'],['첫 데이트에서 기억나는 장면은?','길 헤매다 웃은 거.'],
 ['요즘 제일 편안한 순간은?','통화하다 잠들 때.'],['상대에게 배우고 싶은 점은?','미루지 않는 거.'],['같이 찍은 사진 중 제일 좋아하는 건?','둘 다 눈 감은 그 사진.'],['다음 주에 같이 하고 싶은 사소한 일은?','편의점 새로 나온 거 먹어 보기.'],
 ['내가 삐졌을 때 알아채는 신호는?','답장이 짧아져.'],['여행 가면 계획파야, 즉흥파야?','숙소만 정하고 나머지는 즉흥.'],['상대에게 붙여주고 싶은 별명은?','콩알.'],['오늘 꼭 전하고 싶은 한마디는?','오늘도 수고했어.']];
const MILE=[100,200,300,500,1000,1500,2000,3000];
// 다음 기념일: 100일 단위(첫날을 1일로 셈)와 주년(달력 날짜 기준) 중 더 가까운 것
function nextMile(){const c=ST.couple,d=dplus(),p=c.since.split('-').map(Number),t=dnum();let best=null;const m=MILE.find(x=>x>d);if(m)best=[m+'일',m-d];
 for(let y=1;y<60;y++){const left=dnum(new Date(p[0]+y,p[1]-1,p[2]))-t;if(left>0){if(!best||left<best[1])best=[y+'주년',left];break}}return best}
let PARTNER=null,PEND=false;
const cday=()=>{const c=ST.couple;return c?Math.max(0,dnum()-dnum(new Date(c.at))):0};          // 커플룸 만든 지 며칠째 (0부터) → 오늘 질문 번호
const dplus=()=>{const c=ST.couple;if(!c||!c.since)return 0;const p=c.since.split('-').map(Number);return dnum()-dnum(new Date(p[0],p[1]-1,p[2]))+1};
function todayQA(){const c=ST.couple,k=String(cday());return (c.qa[k]=c.qa[k]||{qi:cday()%QS.length,me:'',pa:''})}
function placePartner(){PARTNER=null;const c=ST.couple;if(!c||!FRM[c.with]||view!=='room'||!cur||!me)return;const f=FRM[c.with],a=new Avatar(f.look);a.fid=c.with;
 const far=(q,o,d)=>!o||Math.hypot(q[0]-o.position.x,q[1]-o.position.z)>d;
 const sp=[[-.6,2.3],[.5,2.5],[2.5,-.4],[1.5,-.8],[-1.3,2.4],[2.4,1.2]].find(q=>!cur.blocked(q[0],q[1])&&far(q,me.g,1.2)&&far(q,GARD&&GARD.g,1.1)&&far(q,PET&&PET.g,.6)&&AVS.every(o=>o===me||o===a||far(q,o.g,1)))||[2.1,2.1];
 const st=['phone','coffee','rest','happy'][dnum()%4];cur.place(a,st,sp);a.yawT=Math.atan2(me.g.position.x-sp[0],me.g.position.z-sp[1]);a.snap();
 a._lb=[bubble(a,STM[st].t),label('name',f.name,()=>a.g.position.clone(),16)];PARTNER=a;setTimeout(()=>{if(view==='room'&&PARTNER===a)chrome()},0)}
function partnerSheet(){const f=FRM[ST.couple.with],s=sheet();head(s,f.name,'같이 쓰는 방');const r=el('div','row');r.appendChild(el('button','btn','콕 찌르기',()=>{closeSheet();_poke(ST.couple.with)}));r.appendChild(el('button','btn k','오늘의 질문',()=>todaySheet()));s.appendChild(r)}
function qBox(b){const x=el('div','pp-box');b.appendChild(x);x.appendChild(el('h4',null,'오늘의 질문'));const c=ST.couple;
 if(!c){x.appendChild(el('div','sm','커플룸을 만들면 매일 질문이 하나씩 와. 둘 다 답해야 서로의 답이 보여.'));x.appendChild(el('button','pp-mini v','커플룸 만들기',coupleSheet));return}
 const f=FRM[c.with],a=todayQA(),q=QS[a.qi];x.appendChild(el('div','big',q[0]));
 if(!a.me){const ta=document.createElement('textarea');ta.className='pp-ta';ta.maxLength=80;ta.placeholder='내 답 (80자)';ta.style.marginTop='8px';x.appendChild(ta);const cn=el('small','pp-cnt','0/80');x.appendChild(cn);ta.oninput=()=>cn.textContent=ta.value.length+'/80';
  const er=el('div','pp-err');x.appendChild(er);x.appendChild(el('button','pp-mini','답하기',()=>{const t=cut(ta.value,80);if(!t){er.textContent='한마디만 적어 줘.';return}if(badWord(t)){er.textContent='그 말은 못 남겨. 다르게 써줘.';return}
   a.me=t;save();/* SERVER: 상대 답은 둘 다 답한 뒤에만 내려보낸다 (그 전엔 서버가 가림) */todaySheet();chrome();setTimeout(()=>{if(!ST.couple||a.pa)return;a.pa=q[1];save();if(ST.qpay!==dnum()){ST.qpay=dnum();addCoin(15,'둘 다 답했어')}if($('#sheet').classList.contains('on')&&$('#sheet').dataset.pp==='today')todaySheet()},1600)}));
  x.appendChild(el('div','sm',f.name+'의 답은 내가 답한 뒤에 보여.')).style.marginTop='8px'}
 else{const m=el('div','pp-ans');m.appendChild(el('b',null,'나'));m.appendChild(document.createTextNode(a.me));x.appendChild(m);const p=el('div','pp-ans'+(a.pa?'':' wait'));p.appendChild(el('b',null,f.name));p.appendChild(document.createTextNode(a.pa||'답을 쓰는 중이야…'));x.appendChild(p)}
 const n=Object.keys(c.qa).filter(k=>c.qa[k].me).length;if(n)x.appendChild(el('button','pp-mini l','지난 질문 '+n+'개',qaHist))}
function qaHist(){const c=ST.couple,f=FRM[c.with],s=sheet();head(s,'지난 질문',nick()+' · '+f.name);const b=el('div','pp-scroll');s.appendChild(b);
 Object.keys(c.qa).filter(k=>c.qa[k].me).sort((x,y)=>y-x).forEach(k=>{const a=c.qa[k],x=el('div','pp-box'),dt=new Date(c.at+k*864e5);x.appendChild(el('h4',null,(dt.getMonth()+1)+'월 '+dt.getDate()+'일'));x.appendChild(el('div','big',QS[a.qi][0]));
  const m=el('div','pp-ans');m.appendChild(el('b',null,'나'));m.appendChild(document.createTextNode(a.me));x.appendChild(m);if(a.pa){const p=el('div','pp-ans');p.appendChild(el('b',null,f.name));p.appendChild(document.createTextNode(a.pa));x.appendChild(p)}b.appendChild(x)});
 b.appendChild(el('button','pp-btn l','닫기',closeSheet))}
function coupleSheet(){if(isGuest()){needJoin();return}const c=ST.couple,s=sheet();const b=el('div','pp-scroll');
 if(c){const f=FRM[c.with];head(s,'커플룸',nick()+' · '+f.name);s.appendChild(b);const x=el('div','pp-box k');b.appendChild(x);
  const top=el('div');x.appendChild(top);const paint=()=>{top.innerHTML='';if(c.since){const dd=el('div','pp-dday','D+'+dplus()),nx=nextMile();if(nx)dd.appendChild(el('small',null,nx[0]+'까지 '+nx[1]+'일'));top.appendChild(dd)}else top.appendChild(el('div','sm','처음 만난 날을 넣으면 디데이가 보여.'))};paint();
  const dr=el('div','pp-rows'),r=el('div','r');r.appendChild(el('span',null,'처음 만난 날'));const di=document.createElement('input');di.type='date';di.className='pp-in';di.style.cssText='width:auto;padding:8px 10px;font-size:14px';di.max=ymd(new Date());di.min='1990-01-01';di.value=c.since||'';
  di.onchange=()=>{const v=di.value;if(v&&!okDate(v))return;c.since=v||null;save();paint()};di.onblur=()=>{if(di.value&&!okDate(di.value)){toast('1990년부터 오늘 사이로 골라줘');di.value=c.since||''}};r.appendChild(di);dr.appendChild(r);x.appendChild(dr);
  const y=el('div','pp-box');b.appendChild(y);y.appendChild(el('h4',null,'같이 쓰는 방'));y.appendChild(el('div','sm',f.name+'도 이 방에 같이 있고, 둘 다 꾸밀 수 있어. 오늘의 질문과 답은 둘만 볼 수 있어.'));
  y.appendChild(el('button','pp-mini','오늘의 질문',()=>todaySheet()));
  b.appendChild(el('button','pp-link','커플룸 나가기',()=>{const s2=sheet();head(s2,'커플룸 나가기');const b2=el('div','pp-scroll');b2.appendChild(el('p','pp-p',josa(f.name,'과','와')+' 같이 쓰던 방이 다시 내 방이 돼. 지난 질문과 답은 둘 다에게서 지워지고 되돌릴 수 없어.'));
   b2.appendChild(el('button','pp-btn','나가기',()=>{delete ST.couple;save();closeSheet();go('room');toast('커플룸에서 나왔어')}));b2.appendChild(el('button','pp-btn l','취소',coupleSheet));s2.appendChild(b2)}));return}
 head(s,'커플룸 만들기','방을 둘이 같이 써');s.appendChild(b);b.appendChild(el('p','pp-p','상대가 초대를 받으면 내 방에 같이 살게 돼. 둘 다 꾸밀 수 있고, 매일 질문이 하나씩 와.'));
 let pick=null;b.appendChild(el('div','pp-sec','누구랑?'));const ch=el('div','pp-seg');ch.style.flexWrap='wrap';FR.forEach(f=>{if(ST.set.blocked.indexOf(f.id)>=0)return;const bt=el('button',null,f.name,()=>{pick=f.id;[...ch.children].forEach(z=>z.classList.toggle('on',z===bt));er.textContent=''});bt.style.flex='1 0 22%';ch.appendChild(bt)});b.appendChild(ch);
 b.appendChild(el('div','pp-sec','처음 만난 날 (안 넣어도 돼)'));const di=document.createElement('input');di.type='date';di.className='pp-in';di.max=ymd(new Date());di.min='1990-01-01';b.appendChild(di);
 const er=el('div','pp-err');b.appendChild(er);
 b.appendChild(el('button','pp-btn','초대 보내기',()=>{if(!pick){er.textContent='누구랑 쓸지 골라줘.';return}const v=di.value;if(v&&!okDate(v)){er.textContent='1990년부터 오늘 사이로 골라줘.';return}if(PEND)return;PEND=true;
  /* SERVER: 1회용 초대 링크(24시간)를 만들고, 상대가 로그인해서 수락해야 커플룸이 된다. 지금은 데모라 바로 수락. */
  const nm=FRM[pick].name;closeSheet();toast(nm+'한테 초대 보냈어');setTimeout(()=>{PEND=false;if(isGuest()||ST.couple)return;ST.couple={with:pick,since:v||null,at:Date.now(),qa:{}};if(VISIT===pick)VISIT=null;save();if(view==='room'&&!edit)go('room');nbanner(josa(nm,'이','가')+' 초대를 받았어','이제 이 방을 같이 써',()=>todaySheet())},1500)}));
 b.appendChild(el('p','pp-note',DEMO?'데모: 친구 중에 고르면 바로 수락돼. 실제로는 상대에게 초대 링크가 가.':'테스트 기간이라 친구 캐릭터 중에 고르면 바로 수락돼. 실제 친구 초대는 준비 중이야.'))}

/* ---------- 13. 설정 ---------- */
function setRow(b,a,v,fn,cls){const r=el('button','pp-set'+(cls?' '+cls:''),a,fn);if(v!=null)r.appendChild(typeof v==='string'?el('span',null,v):v);b.appendChild(r);return r}
function tg(on){return el('i','pp-tg'+(on?' on':''))}
function setSheet(){if(isGuest()){needJoin();return}const s=sheet();head(s,'설정',nick()+' · PeaPod '+(ST.me.addr||''));const b=el('div','pp-scroll');s.appendChild(b);const S_=ST.set;
 b.appendChild(el('div','pp-sec','내 방'));
 setRow(b,'닉네임',nick(),nickSheet);
 setRow(b,'내 케이스',ST.myc.length?ST.myc.map(c=>c.code).join(', '):'없음 · 등록하기',caseList);
 setRow(b,'방 카드 만들기','이미지로 저장',roomCard);
 setRow(b,'커플룸',ST.couple&&FRM[ST.couple.with]?josa(FRM[ST.couple.with].name,'과','와')+' 같이 쓰는 중':'만들기',coupleSheet);
 b.appendChild(el('div','pp-sec','누가 내 방에 들어올 수 있나'));const seg=el('div','pp-seg');[['all','QR 찍은 사람'],['me','나만']].forEach(o=>seg.appendChild(el('button',(S_.vis==='me'?'me':'all')===o[0]?'on':'',o[1],()=>{S_.vis=o[0];save();setSheet();toast(o[0]==='me'?'문을 잠갔어 · QR을 찍어도 못 들어와':'QR을 찍으면 누구나 들어올 수 있어')})));b.appendChild(seg);
 b.appendChild(el('div','pp-sec','분실 모드'));
 setRow(b,'폰을 잃어버렸어',tg(S_.lost.on),()=>{S_.lost.on=!S_.lost.on;save();setSheet();toast(S_.lost.on?'분실 모드 켰어 · QR을 찍으면 방 대신 안내가 떠':'분실 모드 껐어')});
 if(S_.lost.on){setRow(b,'주운 사람에게 남길 말',S_.lost.msg||'적기',lostSheet);setRow(b,'주운 사람이 보는 화면','미리 보기',lostPreview)}
 b.appendChild(el('div','pp-sec','알림'));[['visit','친구가 놀러 왔을 때 위에 뜨는 알림'],['seori','텃밭 서리를 당했을 때 뜨는 카드']].forEach(o=>setRow(b,o[1],tg(S_.noti[o[0]]),()=>{S_.noti[o[0]]=!S_.noti[o[0]];save();setSheet()}));
 b.appendChild(el('div','pp-sec','안전'));
 setRow(b,'차단한 친구',S_.blocked.length?S_.blocked.length+'명':'없음',blockSheet);
 setRow(b,'이용약관','보기',()=>docSheet('tos',setSheet));setRow(b,'개인정보 처리방침','보기',()=>docSheet('pri',setSheet));
 setRow(b,'PeaPod 소개 페이지','보기',()=>{location.href='https://peapod.kr/index.html'});/* 로그인한 사람은 / 로 가면 다시 내 방이 열린다 */
 b.appendChild(el('div','pp-sec','계정'));
 setRow(b,'로그아웃',null,()=>{const s2=sheet();head(s2,'로그아웃할까요?');const b2=el('div','pp-scroll');s2.appendChild(b2);b2.appendChild(el('p','pp-p','다시 들어오려면 가입한 이메일과 비밀번호가 필요해요. 방은 서버에 그대로 남아 있어요.'));b2.appendChild(el('button','pp-btn','로그아웃',()=>{ST.out=1;save();closeSheet();if(window.__ppDemo)route({})}));b2.appendChild(el('button','pp-btn l','취소',setSheet))});
 setRow(b,'계정 삭제',null,delSheet,'d');
 b.appendChild(el('div','pp-sec','데모'));
 setRow(b,'다른 상황 보기','데모 메뉴',demoSheet);
 setRow(b,'전부 열린 운영진 화면',tg(ST.admin!==false),()=>{ST.admin=ST.admin===false?true:false;save();setSheet()})}
function nickSheet(){const s=sheet();head(s,'닉네임 바꾸기');const b=el('div','pp-scroll');s.appendChild(b);const i=document.createElement('input');i.className='pp-in';i.maxLength=10;i.value=nick();i.autocomplete='off';b.appendChild(i);const er=el('div','pp-err');b.appendChild(er);
 const ok=()=>{const t=strip(i.value).trim(),e=nickErr(t);if(e){er.textContent=e;return}ST.me.nick=t;PPL.me.name=t;save();closeSheet();go('room');toast('문패를 '+t+'네 방으로 바꿨어')};i.onkeydown=e=>{if(e.key==='Enter')ok()};
 b.appendChild(el('button','pp-btn','바꾸기',ok));b.appendChild(el('button','pp-btn l','취소',setSheet))}
function caseList(){const s=sheet();head(s,'내 케이스','케이스 하나가 열쇠 하나');const b=el('div','pp-scroll');s.appendChild(b);
 if(!ST.myc.length)b.appendChild(el('p','pp-p','아직 등록한 케이스가 없어. 케이스의 QR을 찍으면 등록할 수 있어.'));
 ST.myc.forEach(c=>{const k=el('div','pp-key');keyRow(k,'케이스',c.code);keyRow(k,'테마',c.theme?THM[c.theme].n:'없음',c.theme?THM[c.theme].fab:null);const d=new Date(c.at);keyRow(k,'등록한 날',d.getFullYear()+'.'+(d.getMonth()+1)+'.'+d.getDate());b.appendChild(k)});
 const left=Object.keys(SRV.cases).filter(k=>!SRV.cases[k].owner&&!ST.myc.some(c=>c.code===k));
 if(left.length)b.appendChild(el('button','pp-btn',DEMO?'새 케이스 QR 찍기 (데모)':'새 케이스 등록하기',()=>route({c:left[0]})));b.appendChild(el('button','pp-btn l','뒤로',setSheet))}
function lostSheet(){const s=sheet();head(s,'주운 사람에게 남길 말','연락처는 적지 않는 걸 추천해');const b=el('div','pp-scroll');s.appendChild(b);const ta=document.createElement('textarea');ta.className='pp-ta';ta.maxLength=80;ta.value=ST.set.lost.msg||'';ta.placeholder='예) 학생회관 1층 카페에 맡겨주세요';b.appendChild(ta);const er=el('div','pp-err');b.appendChild(er);
 b.appendChild(el('button','pp-btn','저장',()=>{const t=cut(ta.value,80);if(badWord(t)){er.textContent='그 말은 남길 수 없어.';return}ST.set.lost.msg=t;save();setSheet()}));b.appendChild(el('button','pp-btn l','취소',setSheet))}
function lostPreview(){closeSheet();obOpen();door('주인을 찾고 있어요');const c=card();c.appendChild(el('span','pp-tag','미리 보기 · 주운 사람에게 보이는 화면'));H(c,'이 폰을',' ',['주우셨나요?']);
 const q=el('div','pp-ans');q.appendChild(el('b',null,'주인이 남긴 말'));q.appendChild(document.createTextNode(ST.set.lost.msg||'(남긴 말 없음)'));c.appendChild(q);
 const p=P(c,'주인의 이름과 연락처는 보이지 않아요. 아래 버튼으로 알려주시면 주인이 방에 들어올 때 바로 보여요.');p.style.marginTop='12px';
 const bt=el('button','pp-btn','주인에게 알리기');bt.disabled=true;c.appendChild(bt);c.appendChild(el('button','pp-btn l','미리 보기 닫기',()=>{obClose();window.__plate=null;go('room')}))}
function blockSheet(){const s=sheet();head(s,'차단한 친구','내 방에 못 놀러 오고, 받은 편지는 지워져');const b=el('div','pp-scroll');s.appendChild(b);
 if(!ST.set.blocked.length)b.appendChild(el('p','pp-p','차단한 친구가 없어. 친구가 내 방에 왔을 때 신고 화면에서 차단할 수 있어.'));
 ST.set.blocked.forEach(id=>setRow(b,FRM[id].name,'풀기',()=>{ST.set.blocked=ST.set.blocked.filter(x=>x!==id);save();blockSheet()}));b.appendChild(el('button','pp-btn l','뒤로',setSheet))}
function delSheet(){const s=sheet();head(s,'계정 삭제','되돌릴 수 없어');const b=el('div','pp-scroll');s.appendChild(b);
 b.appendChild(el('p','pp-p','방, 아바타, 코인과 아이템, 편지, 커플룸 기록이 전부 지워져. 등록한 케이스는 주인 없는 상태로 돌아가서 다시 등록할 수 있어.'));
 b.appendChild(el('div','pp-sec','확인을 위해 닉네임을 그대로 적어줘'));const i=document.createElement('input');i.className='pp-in';i.maxLength=10;i.placeholder=nick();i.autocomplete='off';b.appendChild(i);const er=el('div','pp-err');b.appendChild(er);
 b.appendChild(el('button','pp-btn','계정 삭제',()=>{if(strip(i.value).trim()!==nick()){er.textContent='닉네임이 달라.';return}/* SERVER: 서버 데이터도 같이 지우고, 케이스는 owner 를 비운다. */wipe()}));b.appendChild(el('button','pp-btn l','취소',setSheet))}
function wipeSheet(msg){const s=sheet();head(s,'처음부터 시작');const b=el('div','pp-scroll');s.appendChild(b);b.appendChild(el('p','pp-p',msg));b.appendChild(el('button','pp-btn','지우고 처음부터',wipe));b.appendChild(el('button','pp-btn l','취소',closeSheet))}
function wipe(){/* 화면에 남아 있던 것(쓰던 편지, 대화, 예약된 코인)까지 없애려고 페이지를 새로 불러온다 */save=function(){};try{localStorage.removeItem(KEY)}catch(e){}try{location.replace(location.pathname)}catch(e){location.reload()}}
const DOCS={tos:['이용약관 요약','전체 약관은 peapod.kr/terms 에 있어요.\n\n1. PeaPod 는 폰케이스의 QR 로 열리는 개인 방 서비스예요.\n2. 만 14세 이상만 가입할 수 있어요.\n3. 케이스 하나의 주인은 한 명이에요. 등록 코드를 다른 사람에게 알려주면 안 돼요.\n4. 다른 사람을 괴롭히거나 불쾌하게 하는 내용, 불법 정보를 올리면 이용이 제한될 수 있어요.\n5. 코인과 아이템은 현금으로 바꿀 수 없어요.\n6. 계정은 설정에서 언제든 삭제할 수 있고, 삭제하면 되돌릴 수 없어요.'],
 pri:['개인정보 수집·이용','전체 내용은 peapod.kr/privacy 에 있어요.\n\n수집하는 것\n- 이메일, 비밀번호 (되돌릴 수 없게 바꿔서 저장)\n- 닉네임, 방과 아바타 꾸민 내용, 오늘의 질문 답\n- 케이스 등록 기록, QR 이 찍힌 시각과 브라우저 종류\n\n수집하지 않는 것\n- 실명, 전화번호, 주소, 위치 (케이스를 주문하거나 받을 때만 따로 여쭤봐요)\n\n쓰는 곳\n- 방을 보여주고, 방문 수를 세고, 분실 메시지를 전달하는 데 써요.\n- 공개 범위가 \'나만\'이 아니면 QR 을 찍은 사람에게 닉네임, 아바타, 상태, 방이 보여요.\n\n보관 기간\n- 계정을 삭제하면 바로 지워요. 방문 기록은 1년 뒤에 지워요.\n\n동의를 거부할 수 있지만, 그러면 방을 만들 수 없어요.']};
function docSheet(k,back){const d=DOCS[k==='pri'?'pri':'tos'],s=sheet();head(s,d[0]);const b=el('div','pp-scroll');s.appendChild(b);b.appendChild(el('div','pp-doc',d[1]));b.appendChild(el('button','pp-btn l','닫기',back||closeSheet))}

/* ---------- 15. 방 카드 (내 방을 이미지 한 장으로) ----------
   방 장면만 찍어서 이름과 함께 카드로 만든다. 서버로 보내지 않고 이 기기에서만 만든다. */
function roomCard(){closeSheet();if(view!=='room'||edit){go('room')}
 setTimeout(()=>{let shot;const hid=[];try{/* 같이 있는 사람과 코르크보드(편지)는 빼고 찍는다 */AVS.forEach(a=>{if(a!==me&&a.g.visible){a.g.visible=false;hid.push(a.g)}});if(cur)cur.decos.forEach(o=>{if(o.userData&&o.userData.k==='cork'&&o.visible){o.visible=false;hid.push(o)}});
   R.render(S,cam);shot=cv.toDataURL('image/png')}catch(e){hid.forEach(o=>{o.visible=true});toast('이 브라우저에서는 방 사진을 못 찍어');return}hid.forEach(o=>{o.visible=true});
  const im=new Image();im.onload=()=>{const Wd=1080,Ht=1350,c=document.createElement('canvas');c.width=Wd;c.height=Ht;const x=c.getContext('2d'),F='-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif';
   x.fillStyle='#F0EEE9';x.fillRect(0,0,Wd,Ht);
   const side=Math.min(im.width,im.height*.62),sx=(im.width-side)/2,sy=Math.max(0,Math.min(im.height-side,im.height*.415-side/2));x.drawImage(im,sx,sy,side,side,70,330,940,940);
   x.fillStyle='#2A2433';x.textBaseline='alphabetic';x.font='900 46px '+F;x.fillText('PeaPod',80,112);const lw=x.measureText('PeaPod').width;x.fillStyle='#BBA8DA';[0,1,2].forEach(i=>{x.beginPath();x.arc(80+lw+22+i*24,97,8,0,7);x.fill()});
   const ttl=nick()+'네 방';x.font='800 92px '+F;const tw=Math.min(x.measureText(ttl).width,920);x.fillStyle='#BBA8DA';x.fillRect(76,238,tw+8,34);x.fillStyle='#2A2433';x.fillText(ttl,80,262,920);
   x.font='700 34px '+F;x.fillStyle='#766A85';x.fillText('PeaPod '+(ST.me.addr||''),80,322);
   x.fillStyle='#2A2433';x.font='800 44px '+F;x.fillText('찍으면, 열려요.',80,Ht-64);x.font='700 30px '+F;x.fillStyle='#766A85';x.textAlign='right';x.fillText('폰케이스 뒤, 내 방',Wd-80,Ht-66);
   const url=c.toDataURL('image/png'),s=sheet();head(s,'방 카드','지금 내 방 그대로');const b=el('div','pp-scroll');s.appendChild(b);const pv=el('img');pv.src=url;pv.alt='내 방 카드';pv.style.cssText='display:block;width:62%;margin:4px auto 10px;border-radius:14px;border:1.5px solid #E5DDF1';b.appendChild(pv);
   b.appendChild(el('button','pp-btn','이미지 저장',()=>{const a=document.createElement('a');a.href=url;a.download='peapod-room.png';document.body.appendChild(a);a.click();a.remove();toast('방 카드를 저장했어')}));
   if(navigator.share&&navigator.canShare)b.appendChild(el('button','pp-btn l','공유하기',()=>{c.toBlob(bl=>{if(!bl)return;const f=new File([bl],'peapod-room.png',{type:'image/png'});if(navigator.canShare({files:[f]}))navigator.share({files:[f]}).catch(()=>{});else toast('이 기기에서는 저장만 돼')},'image/png')}));
   b.appendChild(el('p','pp-note','카드에는 내 닉네임과 방 번호만 들어가. 같이 있는 사람과 코르크보드에 꽂은 편지는 빼고 찍어.'))};im.src=shot},view==='room'&&!edit?0:700)}

/* ---------- 14. 데모 메뉴 ---------- */
function demoSheet(){const s=sheet();head(s,'데모 메뉴','QR을 찍은 상황 바꿔 보기');const b=el('div','pp-scroll');s.appendChild(b);
 Object.keys(SRV.cases).forEach(k=>{const c=SRV.cases[k],mine=ST.myc.some(x=>x.code===k);setRow(b,c.label+(mine?' · 등록함':''),k,()=>route({c:k}))});
 setRow(b,'없는 QR','ZZZZZZ',()=>route({c:'ZZZZZZ'}));
 if(FREE_ROOM&&!ST.me)setRow(b,'케이스 없이 시작','기본 방',()=>route({free:1}));
 if(ST.me&&!ST.out)setRow(b,'내 방으로',nick(),()=>route({}));
 setRow(b,'전부 지우고 처음부터',null,()=>wipeSheet('이 기기에 저장된 방과 계정을 전부 지워요.'),'d')}

/* ---------- 15. 서버 연결 (2026-11-25, 정식 구조) ----------
   peapod.kr/room 에서는 케이스·계정·방 저장을 서버(/api/pp/*)가 맡는다.
   주소에 ?demo=1 을 붙이거나 파일로 직접 열면 예전처럼 이 브라우저 안에서만 도는 데모로 동작한다.
   - 시작: /api/pp/boot 로 (로그인 여부, 내 방, 찍힌 케이스 상태)를 한 번에 받아 온 뒤 길을 정한다.
   - 계정: 이메일 + 비밀번호 (Supabase Auth). 동의 → 계정 → 이름 → 카드 코드 → 방 배정.
   - 방: save() 할 때마다 1.5초 뒤 서버에 올린다. 다시 열면 서버 것이 기준.
   - 남의 케이스: 주인 방(읽기 전용)을 서버에서 받아 문 앞 → 방으로 보여 준다. */
const DEMO=location.protocol==='file:'||/[?&]demo=1(&|$)/.test(location.search);window.__ppDemo=DEMO;
let AUTH=false,RES=null,FOUND=[],syncT=0,syncBusy=false,syncDirty=false;
const api=(op,body)=>fetch('/api/pp/'+op,body===undefined?{credentials:'same-origin',cache:'no-store'}:{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
 .then(r=>r.json()).catch(()=>({ok:false,net:1,msg:'연결이 불안정해요. 잠시 뒤에 다시 해 주세요.'}));
const isReal=id=>typeof id==='string'&&id.indexOf('o_')===0;
const soon=()=>toast('아직 준비 중이야 · 지금은 구경만 할 수 있어');

let FROMLOCAL=false;/* 이 폰에 남아 있던, 아직 서버에 못 올린 방으로 열었다 */
function applyBoot(B){FROMLOCAL=false;REV=B.me?int(B.me.rev,0,2e9,0):0;let lrev=-1;try{lrev=+(localStorage.getItem(KEY+'_rev')||-1)}catch(e){}
 Object.keys(SRV.cases).forEach(k=>{delete SRV.cases[k]});          // 정식에서는 데모 케이스를 쓰지 않는다
 AUTH=!!B.me;RES=null;FOUND=[];
 if(B.me){let sv=obj(B.me.state)?B.me.state:null;
  /* 이 폰에서 바꿨는데 서버에 못 올라간 게 있으면(다른 앱으로 넘어가며 끊긴 경우 등) 이 폰 것을 쓴다 */
  try{const un=localStorage.getItem(KEY+'_uns');let ls=JSON.parse(localStorage.getItem(KEY)||'null');if(!(obj(ls)&&obj(ls.me))){try{const kp=JSON.parse(localStorage.getItem(KEY+'_keep')||'null');if(obj(kp)&&obj(kp.me))ls=kp}catch(x){}}if(un&&sv&&obj(ls)&&obj(ls.me)&&obj(sv.me)&&ls.me.at===sv.me.at&&(ls._t||0)>Math.max(sv._t||0,0)){sv=ls;FROMLOCAL=true;if(lrev>=0)REV=lrev;/* 이 폰 것은 lrev 판에서 고친 것이다. 그 사이 다른 기기가 저장했으면 올릴 때 충돌로 알려 준다 */setTimeout(()=>{try{save()}catch(e){}},2500)}
   else if(!sv&&obj(ls)&&obj(ls.me)&&obj(ls.room)&&typeof B.me.nick==='string'&&ls.me.nick===B.me.nick&&Array.isArray(B.me.cases)&&B.me.cases.length){sv=ls;FROMLOCAL=true;setTimeout(()=>{try{save();toast('이 폰에 남아 있던 방을 다시 올렸어')}catch(e){}},2500)}}catch(e){}
  ST=clean(sv||defState());
  const okn=typeof B.me.nick==='string'&&!nickErr(B.me.nick)?B.me.nick:'';
  const mine=(Array.isArray(B.me.cases)?B.me.cases:[]).filter(c=>obj(c)&&typeof c.code==='string'&&CODE_RE.test(c.code)).slice(0,10).map(c=>({code:c.code,theme:has(THM,c.theme)?c.theme:null,at:num(c.at,0,TMAX(),Date.now())}));
  if(sv&&ST.me){if(okn)ST.me.nick=okn;ST.out=0;ST.myc=mine;      // 이름·케이스는 서버 값이 기준
   if(Array.isArray(ST.cases))mine.forEach(c=>{if(c.theme&&ST.cases.indexOf(c.theme)<0)ST.cases.push(c.theme)});
   if(!ST.trace)ST.trace={days:{},stamps:[]};
   try{const d=today();d.qr=int(B.me.scans,0,1e6,0);d.knock=Math.max(d.knock||0,int(B.me.knocks,0,1e6,0))}catch(e){}
   FOUND=(Array.isArray(B.me.found)?B.me.found:[]).filter(m=>obj(m)&&typeof m.t==='string').slice(0,5).map(m=>({t:txt(m.t,300),c:txt(m.c,8),at:num(m.at,0,TMAX(),Date.now())}))}
  else{delete ST.me;ST.myc=[];ST.out=0;if(mine.length)RES={nick:okn,cs:{code:mine[0].code,theme:mine[0].theme}}}}   // 가입만 하고 방을 아직 안 만든 계정
 else{try{const k0=localStorage.getItem(KEY),l0=JSON.parse(k0||'null');if(localStorage.getItem(KEY+'_uns')&&obj(l0)&&obj(l0.me)&&obj(l0.room))localStorage.setItem(KEY+'_keep',k0)}catch(e){}ST=clean(defState())}   // 로그인 안 한 기기에는 방을 남기지 않는다 (안 올라간 것만 다음 로그인까지 보관)
 if(B.me){try{localStorage.removeItem(KEY+'_keep')}catch(e){}}
 try{localStorage.setItem(KEY,JSON.stringify(ST));if(B.me)localStorage.setItem(KEY+'_rev',String(REV))}catch(e){}
 const c=B.case;if(obj(c)&&typeof c.code==='string'&&CODE_RE.test(c.code)){
  if(c.state==='new')SRV.cases[c.code]={theme:has(THM,c.theme)?c.theme:null,remote:1,label:c.code};
  else if(c.state==='owned'||c.state==='locked'||c.state==='lost'){const oid='o_'+c.code,o=obj(c.owner)?c.owner:{},v=clean({look:o.look,status:o.status,room:o.room});
   const nm=typeof o.nick==='string'&&!nickErr(o.nick)?o.nick:'주인';
   FRM[oid]={id:oid,name:nm,status:v.status,look:v.look,room:v.room};PPL[oid]={name:nm,look:v.look};
   SRV.cases[c.code]={theme:null,owner:oid,real:1,vis:c.state==='locked'?'me':null,lost:c.state==='lost'?(txt(c.msg,80)||'주인이 찾고 있어요.'):null,label:c.code}}}}

const boot0=boot;
boot=function(){if(DEMO){boot0();return}document.body.classList.add('pp-live');const q=params();
 const bq='boot'+(q.c?'?c='+encodeURIComponent(q.c):''),early=window.ppBoot&&window.ppBoot.q===bq?window.ppBoot.p:null;
 Promise.resolve(early).then(B=>B&&B.ok?B:api(bq)).then(B=>{
  if(!B||!B.ok){netFail();return}
  try{applyBoot(B)}catch(e){console.error('PeaPod: 서버 값을 읽는 중 오류',e);AUTH=false;netFail();return}
  boot0();SYNCKEY=FROMLOCAL?'':roomKey();
  if(FOUND.length&&!isGuest()){let seen=0;try{seen=+localStorage.getItem(KEY+'_fs')||0}catch(e){}const mx=Math.max.apply(null,FOUND.map(m=>m.at||0));setTimeout(()=>{if(mx>seen&&view==='room'&&!edit&&!$('#sheet').classList.contains('on')){foundList();try{localStorage.setItem(KEY+'_fs',String(mx))}catch(e){}}else if(mx>seen&&view==='room'&&!edit)nbanner('주운 사람이 남긴 말이 있어','확인하기',foundList)},2200)}})};
function netFail(why){save=function(){};/* 이 화면에선 아무것도 저장하지 않는다: 기본 방이 이 폰·서버의 진짜 방을 덮으면 안 됨 */try{ST=clean(defState());prep();obOpen();try{door('잠시만요')}catch(e){console.error(e)}const c=card();
 if(why){H(c,'방을 여는 데',' ',['문제가 생겼어요.']);P(c,'만들어 둔 방은 그대로 있어요. 다시 시도해도 같으면 이 화면을 캡처해서 알려 주세요.');
  try{const m=String(why&&why.message||why||'').slice(0,90);if(m&&m!=='err'){const er=el('p','pp-p',m);er.style.cssText='font-size:11px;opacity:.5;word-break:break-all;margin-top:-4px';c.appendChild(er)}}catch(e){}
  c.appendChild(el('button','pp-btn','다시 시도',()=>location.reload()));
  let lk=0;c.appendChild(el('button','pp-btn l','로그아웃',()=>{if(lk)return;lk=1;/* 이 폰에만 있던 변경은 지우지 않고 따로 보관 */api('auth',{mode:'logout'}).then(r=>{if(r&&r.net){lk=0;toast('연결이 불안정해서 로그아웃하지 못했어 · 잠시 뒤에 다시 해줘');return}
    try{const raw=localStorage.getItem(KEY);if(raw)localStorage.setItem(KEY+(localStorage.getItem(KEY+'_bad')?'_bad2':'_bad'),raw)}catch(e){}
    try{localStorage.removeItem(KEY);localStorage.removeItem(KEY+'_keep');localStorage.removeItem(KEY+'_uns')}catch(e){}try{location.replace(location.pathname+location.search)}catch(e){location.reload()}})}))}
 else{H(c,'연결이',' ',['불안정해요.']);P(c,'잠시 뒤에 다시 시도해 주세요. 만들어 둔 방은 그대로 있어요.');c.appendChild(el('button','pp-btn','다시 시도',()=>location.reload()))}}catch(e){console.error(e)}}
function foundList(){const s=sheet();head(s,'주운 사람이 남긴 말','분실 모드로 받은 것');const b=el('div','pp-scroll');s.appendChild(b);
 FOUND.forEach(m=>{const q=el('div','pp-ans');q.appendChild(el('b',null,new Date(m.at).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'})+' · 케이스 '+m.c));q.appendChild(document.createTextNode(m.t));q.style.marginBottom='8px';b.appendChild(q)});
 b.appendChild(el('button','pp-btn','확인',closeSheet))}

/* 계정: 이메일 + 비밀번호 */
function inp(type,ph,ac){const i=document.createElement('input');i.className='pp-in';i.type=type;i.placeholder=ph;i.autocomplete=ac;i.spellcheck=false;i.setAttribute('autocapitalize','off');i.style.marginTop='8px';return i}
function acct(mode){const up=mode==='signup',c=card();H(c,up?'계정을':'다시',' ',[up?'만들어요':'로그인해요']);
 P(c,up?'이메일과 비밀번호만 있으면 돼요. 전화번호와 실명은 받지 않아요.':'가입할 때 쓴 이메일과 비밀번호를 넣어 주세요.');
 const em=inp('email','이메일',up?'email':'username'),pw=inp('password',up?'비밀번호 (8자 이상)':'비밀번호',up?'new-password':'current-password');em.maxLength=120;pw.maxLength=72;c.appendChild(em);{const w=el('div','pp-pww');pw.style.marginTop='0';pw.setAttribute('autocorrect','off');w.appendChild(pw);const t=el('button','pp-pwt','보기',()=>{const s=pw.type==='password';pw.type=s?'text':'password';t.textContent=s?'숨기기':'보기';t.setAttribute('aria-pressed',s?'true':'false');pw.focus()});t.type='button';t.setAttribute('aria-label','비밀번호 보기');w.appendChild(t);c.appendChild(w)}
 const er=el('div','pp-err');c.appendChild(er);let busy=0,btn=null;
 const run=()=>{if(busy)return;if(pw.type!=='password'){pw.type='password';const tb=c.querySelector('.pp-pwt');if(tb){tb.textContent='보기';tb.setAttribute('aria-pressed','false')}}const e=strip(em.value).trim().toLowerCase(),p=pw.value;
  if(!/^[^\s@]{1,64}@[^\s@]{1,80}\.[^\s@]{2,}$/.test(e)){er.textContent='이메일 주소를 확인해 주세요.';em.focus();return}
  if(p.length<8){er.textContent='비밀번호는 8자 이상으로 해 주세요.';pw.focus();return}
  busy=1;er.textContent='';btn.disabled=true;api('auth',{mode:mode,email:e,password:p}).then(r=>{busy=0;btn.disabled=false;
   if(r.ok&&r.needCode){otp(e,up,p);return}
   if(r.ok){if(up)authed();else location.reload();return}
   er.textContent=r.msg||'다시 시도해 주세요.'})};
 btn=el('button','pp-btn',up?'가입하고 계속':'로그인',run);pw.onkeydown=e=>{if(e.key==='Enter')run()};c.appendChild(btn);
 c.appendChild(el('button','pp-link',up?'이미 계정이 있어요':'처음이에요 · 계정 만들기',()=>{if(up){acct('login');return}if(!FLOW)FLOW={cs:null,via:'email',nick:'',agree:{}};agree()}));
 if(!up)c.appendChild(el('button','pp-link','비밀번호를 잊었어요',()=>pwReset(strip(em.value).trim().toLowerCase())));
 c.appendChild(el('button','pp-link','처음으로',()=>route(params())))}
function pwReset(e0){const c=card();H(c,'비밀번호를',' ',['새로 만들어요']);P(c,'가입한 이메일을 적으면 숫자 코드를 메일로 보내 드려요. 그 숫자와 새 비밀번호를 넣으면 바로 로그인돼요.');
 const em=inp('email','가입한 이메일','username');em.maxLength=120;em.value=e0||'';c.appendChild(em);const er=el('div','pp-err');c.appendChild(er);let busy=0,btn=null;
 const send=()=>{if(busy)return;const e=strip(em.value).trim().toLowerCase();if(!/^[^\s@]{1,64}@[^\s@]{1,80}\.[^\s@]{2,}$/.test(e)){er.textContent='이메일 주소를 확인해 주세요.';em.focus();return}
  busy=1;btn.disabled=true;er.textContent='';api('auth',{mode:'reset',email:e}).then(r=>{busy=0;btn.disabled=false;if(r.ok){pwNew(e);return}
   if(r.net||r.wait){er.textContent=r.msg||'잠시 뒤에 다시 해 주세요.';return}
   er.textContent='';const h=el('p','pp-note',(r.msg&&!/8자|잘못된/.test(r.msg)?r.msg+' ':'')+'여기서 안 되면 아래 버튼으로 열리는 로그인 화면에서 "비밀번호 찾기"를 눌러 새로 만든 뒤, 이 화면으로 돌아와 로그인해 주세요.');if(!c.querySelector('.pp-pwalt')){c.insertBefore(h,btn.nextSibling);const a=el('button','pp-btn l pp-pwalt','로그인 화면에서 찾기',()=>{location.href='/login?next='+encodeURIComponent('/room'+location.search)});c.insertBefore(a,h.nextSibling)}})};
 btn=el('button','pp-btn','메일로 숫자 받기',send);em.onkeydown=e=>{if(e.key==='Enter')send()};c.appendChild(btn);
 c.appendChild(el('button','pp-link','이미 받은 숫자가 있어요',()=>{const e=strip(em.value).trim().toLowerCase();if(!e){er.textContent='이메일을 먼저 적어 주세요.';return}pwNew(e)}));
 c.appendChild(el('button','pp-link','로그인으로 돌아가기',()=>acct('login')))}
function pwNew(email){const c=card();H(c,'메일로 온',' ',['숫자와 새 비밀번호']);P(c,email+' 로 메일을 보냈어요. 가입된 주소라면 1~2분 안에 와요. 안 보이면 스팸함도 확인해 주세요.');
 const i=inp('text','메일 속 숫자','one-time-code');i.inputMode='numeric';i.maxLength=8;c.appendChild(i);const pw=inp('password','새 비밀번호 (8자 이상)','new-password');pw.maxLength=72;c.appendChild(pw);
 const sh=el('button','pp-link','비밀번호 보기',()=>{pw.type=pw.type==='password'?'text':'password';sh.textContent=pw.type==='password'?'비밀번호 보기':'비밀번호 가리기'});sh.style.textAlign='right';c.appendChild(sh);
 const er=el('div','pp-err');c.appendChild(er);let busy=0,btn=null,cool=0;
 const run=()=>{if(busy)return;const t=i.value.replace(/\D/g,''),p=pw.value;if(t.length<6){er.textContent='메일에 온 숫자를 그대로 넣어 주세요.';i.focus();return}if(p.length<8){er.textContent='비밀번호는 8자 이상으로 해 주세요.';pw.focus();return}
  busy=1;btn.disabled=true;er.textContent='';api('auth',{mode:'recover',email:email,token:t,password:p}).then(r=>{busy=0;btn.disabled=false;if(r.ok){toast('비밀번호를 바꿨어요');location.reload();return}er.textContent=r.msg||'바꾸지 못했어요. 숫자를 다시 확인해 주세요.'})};
 btn=el('button','pp-btn','바꾸고 로그인',run);pw.onkeydown=e=>{if(e.key==='Enter')run()};c.appendChild(btn);
 const again=el('button','pp-link','숫자 다시 받기',()=>{if(Date.now()<cool){er.textContent='조금 전에 보냈어요. '+Math.ceil((cool-Date.now())/1000)+'초 뒤에 다시 받을 수 있어요.';return}cool=Date.now()+60000;api('auth',{mode:'reset',email:email}).then(r=>{er.textContent=r.ok?'다시 보냈어요. 가장 최근 메일의 숫자를 넣어 주세요.':(r.msg||'잠시 뒤에 다시 해 주세요.')})});c.appendChild(again);
 c.appendChild(el('button','pp-link','로그인으로 돌아가기',()=>acct('login')))}
function authed(){AUTH=true;nick0()}
function otp(email,up,pw0){const c=card();H(c,'메일로 온',' ',['숫자 코드']);P(c,email+' 로 확인 메일을 보냈어요. 메일에 적힌 숫자를 넣어 주세요. 안 보이면 스팸함도 확인해 주세요.');
 const i=inp('text','메일 속 숫자','one-time-code');i.inputMode='numeric';i.maxLength=8;c.appendChild(i);const er=el('div','pp-err');c.appendChild(er);let busy=0;
 const run=()=>{if(busy)return;const t=i.value.replace(/\D/g,'');if(t.length<6){er.textContent='메일에 온 숫자를 그대로 넣어 주세요.';return}busy=1;
  api('auth',{mode:'verify',email:email,token:t}).then(r=>{busy=0;if(r.ok){if(up)authed();else location.reload();return}er.textContent=r.msg||'코드가 맞지 않아요.'})};
 i.onkeydown=e=>{if(e.key==='Enter')run()};c.appendChild(el('button','pp-btn','확인',run));{let cool=Date.now()+30000;c.appendChild(el('button','pp-link','메일이 안 와요 · 다시 받기',()=>{if(Date.now()<cool){er.textContent='메일은 1~2분 걸릴 수 있어요. '+Math.ceil((cool-Date.now())/1000)+'초 뒤에 다시 받을 수 있어요.';return}cool=Date.now()+60000;/* 지금 서버는 '메일 확인 전 로그인'이 오면 확인 메일을 다시 보낸다 → 그 길로 다시 받기 */if(!pw0){er.textContent='"다른 이메일로 하기"를 눌러 같은 이메일로 한 번 더 해 주세요. 메일이 다시 가요.';return}api('auth',{mode:'login',email:email,password:pw0}).then(r=>{if(r.ok&&r.needCode){er.textContent='다시 보냈어요. 가장 최근 메일의 숫자를 넣어 주세요.';return}if(r.ok){if(up)authed();else location.reload();return}er.textContent=r.net?r.msg:'다시 보내지 못했어요. 잠시 뒤에 다시 해 주세요.'})}))}c.appendChild(el('button','pp-link','다른 이메일로 하기',()=>acct(up?'signup':'login')))}

const method0=method,login0=login,nick0=nickStep,code0=codeStep,assign0=assign,wipe0=wipe,visit0=visit,route0=route,del0=delSheet,set0=setSheet,found0=foundSheet;
method=function(){if(DEMO){method0();return}FLOW.via='email';agree()};
login=function(){if(DEMO){login0();return}if(AUTH){toast('이미 로그인돼 있어요');if(isGuest())agree();else{obClose();go('room')}return}acct('login')};
nickStep=function(){if(DEMO||AUTH){nick0();return}acct('signup')};
function withNick(fn){if(DEMO||!isGuest()||!FLOW||FLOW.nickOk){fn();return}
 api('profile',{nick:FLOW.nick,agreed:FLOW.agree&&FLOW.agree.seen?1:0,noti:!!(FLOW.agree&&FLOW.agree.noti)}).then(r=>{if(r.ok){FLOW.nickOk=1;fn()}else{nick0();toast(r.msg||'이름을 저장하지 못했어요')}})}
codeStep=function(){withNick(code0)};assign=function(){withNick(assign0)};

/* 방 저장: 서버로 올리기 */
const save0=save;
/* 저장 번호: REV 는 서버에서 마지막으로 받은 번호, TAB 은 이 화면의 번호.
   KEY_rev 는 이 폰에 저장된 방이 몇 번에서 고친 것인지다. 방과 함께만 적는다: 다른 탭의 번호가 섞이면 충돌을 놓친다.
   TAB 은 화면이 닫힐 때만 적어 두고 열 때 꺼낸다: 새로고침은 같은 번호를 잇고, 복제한 탭은 새 번호를 받는다.
   다른 기기가 먼저 저장했으면 서버가 받지 않고 conflict 로 답한다. 고를 때까지 올리지 않고 이 폰에만 저장한다. */
let REV=0,CLASH=false,SYNCKEY='';
const takeTab=()=>{try{const t=sessionStorage.getItem('pp_tab');sessionStorage.removeItem('pp_tab');return t}catch(e){return null}};
const TAB=takeTab()||(Date.now().toString(36)+Math.random().toString(36).slice(2)+'00000000').slice(0,20);
addEventListener('pagehide',()=>{try{sessionStorage.setItem('pp_tab',TAB)}catch(e){}});addEventListener('pageshow',e=>{if(e.persisted)takeTab()});
const payload=()=>({state:ST,rev:REV,by:TAB}),roomKey=()=>JSON.stringify([ST.room,ST.look,ST.set,ST.coin,ST.inv]);
const keepRev=()=>{try{localStorage.setItem(KEY+'_rev',String(REV))}catch(e){}};
const setRev=r=>{if(!(r>0))return;REV=r;try{if(JSON.parse(localStorage.getItem(KEY)||'null')._t===ST._t)keepRev()}catch(e){}};
function takeServer(){STALE=true;try{localStorage.removeItem(KEY+'_uns')}catch(e){}location.reload()}
function clash(rev){CLASH=true;clearTimeout(syncT);
 if(roomKey()===SYNCKEY){takeServer();return}/* 이 화면에서 방을 바꾼 게 없으면 묻지 않고 새 방을 받는다 */
 const ask=()=>{const s=sheet();head(s,'다른 기기에서도 방을 바꿨어요');const b=el('div','pp-scroll');s.appendChild(b);
  b.appendChild(el('p','pp-p','먼저 저장된 방과 지금 이 화면의 방이 달라요. 어느 방을 쓸지 골라 주세요. 고를 때까지 이 화면의 방은 이 기기에만 저장돼요.'));
  b.appendChild(el('button','pp-btn','다른 기기에서 저장한 방 쓰기',takeServer));
  b.appendChild(el('button','pp-btn l','지금 이 방 쓰기',()=>{CLASH=false;setRev(rev);const x=$('#ppclash');if(x)x.remove();closeSheet();if(edit)catSheet('f');else if(view==='av')avSheet();/* 꾸미던 중이면 묻느라 가린 목록을 되돌린다 */save()}))};
 if(!$('#ppclash')){const n=el('button','pp-notice','다른 기기에서도 방을 바꿨어 · 눌러서 고르기',ask);n.id='ppclash';$('#app').appendChild(n)}ask()}
let SENT=0;function push(){if(STALE||CLASH)return;if(syncBusy){syncDirty=true;return}syncBusy=true;syncDirty=false;SENT=ST._t;
 LASTPUSH=Date.now();const sentT=ST._t,sentKey=roomKey();api('state',payload()).then(r=>{syncBusy=false;if(r&&r.conflict){clash(r.rev);return}if(r&&r.auth===0){AUTH=false;LOSTAUTH=1;try{localStorage.setItem(KEY+'_uns',String(ST._t||Date.now()))}catch(e){}reLogin();try{if(!document.getElementById('pplostauth')){const lb=el('button','pp-notice','로그인이 풀렸어 · 지금은 이 폰에만 저장돼 · 눌러서 다시 로그인',()=>reLogin());lb.id='pplostauth';$('#app').appendChild(lb);$('#app').classList.add('pp-la')}}catch(e){}return}
 if(!r||!r.ok){FAILS++;if(FAILS===3)toast('저장이 늦어지고 있어 · 이 폰엔 남아 있어');clearTimeout(syncT);syncT=setTimeout(push,Math.min(60000,4000*FAILS));return}
 setRev(r.rev);SYNCKEY=sentKey;FAILS=0;SYNCED=sentT;if(syncDirty||ST._t!==sentT)queue();else{try{if(localStorage.getItem(KEY+'_uns')===String(sentT))localStorage.removeItem(KEY+'_uns')}catch(e){}}})}
let LOSTAUTH=0,MINE=0,SYNCED=0,STALE=false;
function reLogin(){try{const s=sheet();head(s,'로그인이 풀렸어요');const b=el('div','pp-scroll');s.appendChild(b);b.appendChild(el('p','pp-p','다시 로그인하면 방금 꾸민 것까지 그대로 저장돼요. 그 전까지는 이 폰에만 남아 있어요.'));b.appendChild(el('button','pp-btn','다시 로그인',()=>{closeSheet();obOpen();acct('login')}));b.appendChild(el('button','pp-btn l','나중에',closeSheet))}catch(e){toast('로그인이 풀렸어요 · 다시 들어와 주세요')}}
/* 다른 탭이 더 새 방을 저장했으면, 가려져 있던 이 탭은 옛 방을 올리지 않고 돌아왔을 때 새로 받는다 */
addEventListener('storage',e=>{if(DEMO||e.key!==KEY||!e.newValue||document.visibilityState==='visible')return;try{const o=JSON.parse(e.newValue);if(o&&typeof o._t==='number'&&ST&&o._t>(ST._t||0))STALE=true}catch(x){}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||DEMO)return;if(STALE){location.reload();return}try{if(AUTH&&ST&&ST.me&&MINE&&localStorage.getItem(KEY+'_uns')&&!syncBusy)queue()}catch(e){}});
let LASTPUSH=0,FAILS=0;function queue(){clearTimeout(syncT);const w=Math.max(1500,5000-(Date.now()-LASTPUSH));syncT=setTimeout(push,w)}
let LASTB=0;function flushNow(force){if(DEMO||!AUTH||!ST||!ST.me)return;if(STALE||CLASH||!MINE||MINE===SYNCED)return;const n=Date.now();if(n-LASTB<4000)return;if(!force&&!localStorage.getItem(KEY+'_uns'))return;if(syncBusy&&!syncDirty&&SENT===ST._t)return;LASTB=n;clearTimeout(syncT);try{navigator.sendBeacon('/api/pp/state',new Blob([JSON.stringify(payload())],{type:'application/json'}))}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushNow()});
save=function(){if(STALE)return;/* 옛 탭은 이 폰 저장 칸도 건드리지 않는다 (돌아오면 새로 받음) */if(ST)ST._t=Date.now();save0();if(DEMO||!ST||!ST.me)return;keepRev();if(!AUTH){if(LOSTAUTH){try{localStorage.setItem(KEY+'_uns',String(ST._t))}catch(e){}if(ST.out)location.reload()/* 이미 풀린 로그인이다. 새로 열면 첫 화면이 나오고 못 올린 방은 다음 로그인까지 보관된다 */}return}MINE=ST._t;try{localStorage.setItem(KEY+'_uns',String(ST._t))}catch(e){}
 if(ST.out){/* 설정의 로그아웃: 마지막 상태를 올리고, 서버에서도 로그아웃한 뒤 이 기기에서 지운다 */AUTH=false;clearTimeout(syncT);ST.out=0;toast('로그아웃하는 중');api('state',payload()).then(r=>{if(!r||(!r.ok&&r.auth!==0)){AUTH=true;toast('저장이 안 돼서 로그아웃을 멈췄어 · 잠시 뒤에 다시 해줘');queue();return}if(r.auth===0){location.reload();return}/* 서버에서는 이미 로그아웃됐다 */return api('auth',{mode:'logout'}).then(leave)});return}
 queue()};
addEventListener('pagehide',()=>flushNow(true));
const wipe1=()=>{try{localStorage.removeItem(KEY+'_rev');localStorage.removeItem(KEY+'_keep');localStorage.removeItem(KEY+'_uns')}catch(e){}wipe0()};
/* 서버에 닿지 않았으면 로그인이 그대로다. 이 기기만 지우면 로그아웃한 줄 알고 자리를 떠난다 */
const leave=r=>{if(r&&r.net){AUTH=true;toast('연결이 불안정해서 로그아웃하지 못했어 · 잠시 뒤에 다시 해줘');return}wipe1()};
wipe=function(){if(DEMO||!AUTH){wipe1();return}AUTH=false;clearTimeout(syncT);api('auth',{mode:'logout'}).then(leave)};
delSheet=function(){if(DEMO){del0();return}const s=sheet();head(s,'계정 삭제','되돌릴 수 없어');const b=el('div','pp-scroll');s.appendChild(b);
 b.appendChild(el('p','pp-p','방, 아바타, 코인과 아이템, 편지, 커플룸 기록이 서버에서도 전부 지워져. 등록한 케이스는 주인 없는 상태로 돌아가서 다시 등록할 수 있어.'));
 b.appendChild(el('div','pp-sec','확인을 위해 닉네임을 그대로 적어줘'));const i=document.createElement('input');i.className='pp-in';i.maxLength=10;i.placeholder=nick();i.autocomplete='off';b.appendChild(i);const er=el('div','pp-err');b.appendChild(er);let busy=0;
 b.appendChild(el('button','pp-btn','계정 삭제',()=>{if(busy)return;if(strip(i.value).trim()!==nick()){er.textContent='닉네임이 달라.';return}busy=1;clearTimeout(syncT);
  api('delete',{}).then(r=>{if(r.ok){AUTH=false;wipe1()}else{busy=0;er.textContent=r.msg||'삭제하지 못했어. 잠시 뒤에 다시 해줘.'}})}));b.appendChild(el('button','pp-btn l','취소',setSheet))};
setSheet=function(){set0();if(DEMO)return;const b=$('#sheet .pp-scroll');if(!b)return;if(FOUND.length){const fb=el('button','pp-btn l','주운 사람이 남긴 말 '+FOUND.length+'개 보기',foundList);b.insertBefore(fb,b.firstChild)}const d=Array.from(b.querySelectorAll('.pp-sec')).find(x=>x.textContent==='데모');if(d){let n=d;while(n){const nx=n.nextSibling;n.remove();n=nx}}};

/* 주운 케이스 알리기: 서버에 남긴다 */
foundSheet=function(code,owner){if(DEMO){found0(code,owner);return}const s=sheet();head(s,'주운 케이스 알려주기',owner?'주인에게 전달돼요':'운영팀이 받아요');const b=el('div','pp-scroll');
 b.appendChild(el('p','pp-p','어디에 두었는지 짧게 적어 주세요. 연락처는 적지 않아도 돼요.'));const ta=document.createElement('textarea');ta.className='pp-ta';ta.maxLength=80;ta.placeholder='예) 정문 앞 편의점 계산대에 맡겼어요';b.appendChild(ta);
 const er=el('div','pp-err');b.appendChild(er);let busy=0;
 b.appendChild(el('button','pp-btn','보내기',()=>{if(busy)return;const t=cut(ta.value,80);if(t.length<4){er.textContent='조금만 더 자세히 적어 주세요.';return}if(badWord(t)){er.textContent='그 말은 보낼 수 없어요.';return}busy=1;
  api('found',{c:code,msg:t}).then(r=>{busy=0;if(!r.ok){er.textContent=r.msg||'보내지 못했어요. 잠시 뒤에 다시 해 주세요.';return}closeSheet();toast('알려주셔서 고맙습니다');if(owner)lostDone()})}));s.appendChild(b)};

/* 진짜 주인의 방: 구경만. 콩(다녀간 흔적)은 서버에 남긴다 */
visit=function(cs){window.__ppReal=!!(cs&&cs.real);if(!DEMO&&cs&&cs.real&&!cs.lost&&cs.vis!=='me')api('knock',{c:cs.code});visit0(cs)};
const w3=writeSheet;writeSheet=function(id){if(isReal(id)){soon();return}w3(id)};
const s3=seoriSheet;seoriSheet=function(id){if(isReal(id)){soon();return}s3(id)};
const p3=poke;poke=function(id){if(isReal(id)){soon();return}p3(id)};
const c3=chatWith;chatWith=function(id){if(isReal(id)||(view==='friend'&&isReal(fid))){soon();return}return c3.apply(this,arguments)};
const m3=mailSheet;mailSheet=function(){if(view==='friend'&&isReal(fid)){soon();return}return m3.apply(this,arguments)};
const n3=notesSheet;notesSheet=function(){if(view==='friend'&&isReal(fid)){soon();return}return n3.apply(this,arguments)};

/* 길 정하기: 가입만 하고 방을 안 만든 계정은 이어서, 손님 첫 화면에는 둘러보기 길을 붙인다 */
route=function(q){q=q||{};
 if(!DEMO&&AUTH&&RES&&!ST.me){const r=RES;RES=null;closeSheet();obClose();FLOW={cs:r.cs,via:'email',nick:r.nick||'',agree:{age:1,tos:1,pri:1,noti:0}};obOpen();door('주인을 기다리는 방');if(r.nick){FLOW.nickOk=1;assign0()}else nick0();return}
 route0(q);
 if(!DEMO&&OB&&isGuest()&&!q.c){const cd=OB.querySelector('.pp-card');if(cd&&!cd.querySelector('.pp-tour')){const t=el('button','pp-link pp-tour','가입 없이 둘러보기',()=>{location.href='/room.html'});cd.appendChild(t)}}};

return {boot,route,todaySheet,coupleSheet,setSheet,demoSheet,fortune,clean,isGuest}})();
