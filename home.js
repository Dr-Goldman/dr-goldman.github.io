// Home page: a brain made of points that turns into a photograph, then an artwork, as you scroll.
(function(){
const wrap=document.getElementById('hx'),stage=document.getElementById('hxStage'),cv=document.getElementById('hxC');
if(!wrap)return;
const imgs=[document.getElementById('hxPhoto'),document.getElementById('hxArt')];
const scrim=document.getElementById('hxScrim'),FOCUS=[.5,.3];
const txt=[...document.querySelectorAll('.hx-txt')],ticks=[...document.querySelectorAll('.hx-prog b')];
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
const gl=!reduce&&cv.getContext('webgl',{antialias:false,alpha:false,premultipliedAlpha:false});
if(!gl||!window.BRAIN_PTS){wrap.classList.add('nogl');window.homeFx={start(){},stop(){}};return}

const small=innerWidth<760,N=small?20000:42000;
const raw=Uint8Array.from(atob(window.BRAIN_PTS),c=>c.charCodeAt(0)),NB=raw.length/4;
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

const VS=`
attribute vec3 aB;attribute float aS;attribute vec2 aP1;attribute vec3 aC1;attribute vec2 aP2;attribute vec3 aC2;attribute vec3 aR;
uniform float uT,uRot,uTime,uDpr,uBS,uTilt;uniform vec2 uRes,uCtr,uC1,uC2,uH1,uH2,uCell;
varying vec4 vC;varying float vRound;
float ez(float t){return t*t*(3.-2.*t);}
void main(){
  float c=cos(uRot),s=sin(uRot);
  vec3 b=vec3(aB.x*c+aB.z*s,aB.y,-aB.x*s+aB.z*c);
  float ct=cos(uTilt),st=sin(uTilt);b=vec3(b.x,b.y*ct-b.z*st,b.y*st+b.z*ct);
  float per=1.6/(1.6-b.z*.55);
  vec2 pb=uCtr+b.xy*uBS*per;
  float depth=.45+.55*smoothstep(-1.,1.,b.z);
  vec3 cb=vec3(.55,.74,.95)*(aS*.9+.1)*depth*1.15;
  vec2 p1=uC1+aP1*uH1,p2=uC2+aP2*uH2;
  float t1=ez(clamp(uT,0.,1.)),t2=ez(clamp(uT-1.,0.,1.));
  vec2 p=mix(mix(pb,p1,t1),p2,t2);
  float mid=sin(3.14159*clamp(uT,0.,1.))+sin(3.14159*clamp(uT-1.,0.,1.));
  float ang=aR.x*6.283+uTime*.6+uT*3.;
  p+=vec2(cos(ang),sin(ang*1.3))*mid*(40.+aR.y*150.)*uDpr;
  p+=(p-uCtr)*mid*.25*aR.z;
  vec3 col=mix(mix(cb,aC1,t1),aC2,t2);
  float sz=mix(mix(1.7*uDpr*per,uCell.x,t1),uCell.y,t2);
  sz=mix(sz,(1.2+aR.y*2.2)*uDpr,min(mid,1.)*.8);
  float add=(1.-clamp(uT*2.,0.,1.));
  vC=vec4(col,add);vRound=1.-min(t1+t2,1.);
  gl_Position=vec4(p/uRes*2.-1.,0.,1.);gl_Position.y=-gl_Position.y;
  gl_PointSize=max(sz,1.);
}`;
const FS=`precision mediump float;varying vec4 vC;varying float vRound;
void main(){vec2 d=gl_PointCoord-.5;float r=length(d);float a=mix(1.,smoothstep(.5,.2,r),vRound);
  if(a<.02)discard;gl_FragColor=vec4(vC.rgb*a,a*(1.-vC.a*.85));}`;
function sh(t,src){const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);return s}
const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){wrap.classList.add('nogl');window.homeFx={start(){},stop(){}};return}
gl.useProgram(pr);
const U={};['uT','uRot','uTime','uDpr','uBS','uTilt','uRes','uCtr','uC1','uC2','uH1','uH2','uCell'].forEach(n=>U[n]=gl.getUniformLocation(pr,n));
function attr(name,size,data){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  const l=gl.getAttribLocation(pr,name);if(l<0)return;gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,size,gl.FLOAT,false,0,0)}

// brain points (reused with a little jitter so the cloud is dense)
const aB=new Float32Array(N*3),aS=new Float32Array(N),aR=new Float32Array(N*3);
for(let i=0;i<N;i++){const k=(i%NB)*4,j=i<NB?0:.012;
  aB[i*3]=(raw[k]-128)/127+(rnd()-.5)*j;aB[i*3+1]=(raw[k+1]-128)/127+(rnd()-.5)*j;aB[i*3+2]=(raw[k+2]-128)/127+(rnd()-.5)*j;
  aS[i]=raw[k+3]/255;aR[i*3]=rnd();aR[i*3+1]=rnd();aR[i*3+2]=rnd()*2-1}
attr('aB',3,aB);attr('aS',1,aS);attr('aR',3,aR);

const asp=[1,1],grid=[[1,1],[1,1]];
function sample(img,which){
  const a=img.naturalWidth/img.naturalHeight;asp[which]=a;
  const cols=Math.round(Math.sqrt(N*a)),rows=Math.floor(N/cols);grid[which]=[cols,rows];
  const c=document.createElement('canvas');c.width=cols;c.height=rows;const x=c.getContext('2d');x.drawImage(img,0,0,cols,rows);
  const d=x.getImageData(0,0,cols,rows).data,P=new Float32Array(N*2),C=new Float32Array(N*3);
  const order=new Uint32Array(N);for(let i=0;i<N;i++)order[i]=i;
  for(let i=N-1;i>0;i--){const j=Math.floor(rnd()*(i+1)),t=order[i];order[i]=order[j];order[j]=t}
  for(let i=0;i<N;i++){const g=order[i]%(cols*rows),gx=g%cols,gy=(g/cols)|0;
    P[i*2]=((gx+.5)/cols)*2-1;P[i*2+1]=((gy+.5)/rows)*2-1;
    C[i*3]=d[g*4]/255;C[i*3+1]=d[g*4+1]/255;C[i*3+2]=d[g*4+2]/255}
  attr(which?'aP2':'aP1',2,P);attr(which?'aC2':'aC1',3,C);ready++;layout()}
let ready=0;
imgs.forEach((im,i)=>{if(im.complete&&im.naturalWidth)sample(im,i);else im.addEventListener('load',()=>sample(im,i),{once:true})});

let W=0,H=0,dpr=1,box=[null,null],ic=[[0,0],[0,0]],ctr=[0,0];
function layout(){
  const r=stage.getBoundingClientRect();if(!r.width)return;
  dpr=Math.min(devicePixelRatio||1,2);W=r.width;H=r.height;cv.width=W*dpr;cv.height=H*dpr;gl.viewport(0,0,cv.width,cv.height);
  const narrow=W<820;
  ctr=[narrow?W/2:W*.68,narrow?H*.36:H*.5];
  // each image covers the whole stage; FOCUS is the part of its height kept in view
  for(let i=0;i<2;i++){const w=Math.max(W,H*asp[i]),h=w/asp[i];box[i]=[w,h];
    const cy=Math.min(h/2,Math.max(H-h/2,H/2+(.5-FOCUS[i])*h));ic[i]=[W/2,cy];
    Object.assign(imgs[i].style,{width:w+'px',height:h+'px',left:(W/2-w/2)+'px',top:(cy-h/2)+'px'})}
  gl.uniform2f(U.uC1,ic[0][0]*dpr,ic[0][1]*dpr);gl.uniform2f(U.uC2,ic[1][0]*dpr,ic[1][1]*dpr);
  gl.uniform2f(U.uRes,W*dpr,H*dpr);gl.uniform2f(U.uCtr,ctr[0]*dpr,ctr[1]*dpr);gl.uniform1f(U.uDpr,dpr);
  gl.uniform2f(U.uH1,box[0][0]/2*dpr,box[0][1]/2*dpr);gl.uniform2f(U.uH2,box[1][0]/2*dpr,box[1][1]/2*dpr);
  gl.uniform2f(U.uCell,box[0][0]/grid[0][0]*dpr*1.08,box[1][0]/grid[1][0]*dpr*1.08);
  gl.uniform1f(U.uBS,Math.min(narrow?W*.42:W*.25,H*.36)*dpr);
}
addEventListener('resize',layout);

const seg=(p,a,b)=>Math.min(1,Math.max(0,(p-a)/(b-a)));
let run=false,mx=0,my=0,sm=0,t0=performance.now();
addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5},{passive:true});
function frame(now){
  if(!run)return;requestAnimationFrame(frame);
  const r=wrap.getBoundingClientRect(),total=r.height-innerHeight;if(r.bottom<0||ready<2)return;
  const p=Math.min(1,Math.max(0,-r.top/total));
  const T=seg(p,.16,.36)+seg(p,.56,.76);
  sm+=(T-sm)*.14;const time=(now-t0)/1000;
  gl.uniform1f(U.uT,sm);gl.uniform1f(U.uTime,time);gl.uniform1f(U.uRot,time*.28+mx*1.2+p*5.);gl.uniform1f(U.uTilt,-.12+my*.5);
  gl.clearColor(.02,.024,.03,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.POINTS,0,N);
  const o0=Math.min(seg(p,.38,.43),1-seg(p,.55,.58))*(Math.abs(sm-1)<.03?1:0),o1=seg(p,.79,.85)*(Math.abs(sm-2)<.03?1:0);
  imgs[0].style.opacity=o0;imgs[1].style.opacity=o1;
  if(scrim)scrim.style.opacity=Math.max(seg(p,.2,.36)*(1-seg(p,.56,.6)),seg(p,.62,.76));
  const st=p<.27?0:p<.67?1:2;
  txt.forEach((e,i)=>e.classList.toggle('on',i===st));ticks.forEach((e,i)=>e.classList.toggle('on',i===st));
  stage.classList.toggle('moved',p>.03);
}
window.homeFx={start(){if(run)return;run=true;layout();requestAnimationFrame(frame)},stop(){run=false}};
})();
