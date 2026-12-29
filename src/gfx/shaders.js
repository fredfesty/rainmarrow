// Per-frame shaders.
const COM = `
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return n.xy;}
vec3 octD(vec2 f){vec3 n=vec3(f,1.-abs(f.x)-abs(f.y));float t=max(-n.z,0.);n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t);return normalize(n);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float sat(float x){return clamp(x,0.,1.);}
`;
export const TRI_FN = COM + `
#ifdef LITE
vec4 tri(sampler2DArray D,vec3 p,vec3 b,float l,out vec3 dn){vec2 q,X,Y;int k=b.x>b.y&&b.x>b.z?0:b.y>b.z?1:2;vec3 gx=dFdx(p),gy=dFdy(p);if(k==0){q=p.yz;X=gx.yz;Y=gy.yz;}else if(k==1){q=p.zx;X=gx.zx;Y=gy.zx;}else{q=p.xy;X=gx.xy;Y=gy.xy;}vec4 t=textureGrad(D,vec3(q,l),X,Y);vec2 a=t.xy*2.-1.;dn=k==0?vec3(0.,a):k==1?vec3(a.y,0.,a.x):vec3(a,0.);return t;}
#else
vec4 tri(sampler2DArray D,vec3 p,vec3 b,float l,out vec3 dn){vec4 x=texture(D,vec3(p.yz,l)),y=texture(D,vec3(p.zx,l)),z=texture(D,vec3(p.xy,l));
 vec2 a=x.xy*2.-1.,c=y.xy*2.-1.,d=z.xy*2.-1.;dn=vec3(0.,a)*b.x+vec3(c.y,0.,c.x)*b.y+vec3(d,0.)*b.z;return x*b.x+y*b.y+z*b.z;}
#endif
`;
const DEFORM = `
vec3 deform(vec3 p,vec3 n,float w,float seed,float t,int cls){if(w>0.){float k=max(p.z,0.);float a=t*1.6+seed*40.;p.x+=sin(a)*w*k*k*.02;p.y+=cos(a*.83+1.)*w*k*k*.016;if(cls==1)p+=n*w*.05*sin(t*5.+p.x*3.+p.y*4.+seed*20.);}else if(w<0.){float a=t*(7.+seed*4.)+seed*60.;p.z+=max(0.,sin(a))*-w*smoothstep(.0,.05,p.z+1.);}return p;}
`;
const MESH_IN = `
layout(location=0) in vec3 aPos;layout(location=1) in vec2 aNrm;layout(location=2) in vec4 aCol;layout(location=3) in vec4 aPar;
layout(location=4) in vec4 iR0;layout(location=5) in vec4 iR1;layout(location=6) in vec4 iR2;layout(location=7) in vec4 iA;layout(location=8) in vec4 iB;layout(location=9) in vec4 iT;layout(location=10) in vec4 iU;
uniform vec3 uB0,uB1;uniform float uTime;
#ifdef SKIN
layout(location=11) in vec4 aBn;layout(location=12) in vec4 aBw;uniform sampler2D uBones;
vec4 bn(int k,int row){ivec3 b=ivec3(aBn.xyz+.5)*3+k;return (texelFetch(uBones,ivec2(b.x,row),0)*aBw.x+texelFetch(uBones,ivec2(b.y,row),0)*aBw.y+texelFetch(uBones,ivec2(b.z,row),0)*aBw.z)/(aBw.x+aBw.y+aBw.z);}
#endif
`;
const FLAT=`
#ifdef SKIN
#define FL
#else
#define FL flat
#endif
`;

export const GBUF_VS = COM + DEFORM + MESH_IN + FLAT + `
uniform mat4 uVP,uVPn,uPVP;uniform float uTexS;
out vec3 vP,vN,vNo;out vec4 vCol;out vec3 vPar;flat out ivec2 vLK;out vec4 vC,vQ;flat out vec4 vI;FL out vec3 vR0,vR1,vR2;out vec3 vW;flat out vec4 vT,vU;
void main(){vT=iT;vU=iU;vec3 p=uB0+aPos*uB1,n=octD(aNrm);int lk=int(aPar.w*255.+.5);vLK=ivec2(lk&15,lk>>4);float seed=fract(iB.w);
 p=deform(p,n,iB.z,seed,uTime,vLK.y);vP=p*uTexS+seed*3.;vNo=n;
 vec4 h=vec4(p,1.),r0=iR0,r1=iR1,r2=iR2;
#ifdef SKIN
 int row=int(iA.x+.5)*2;r0=bn(0,row);r1=bn(1,row);r2=bn(2,row);
#endif
 vec3 w=vec3(dot(r0,h),dot(r1,h),dot(r2,h)),pw=w-iA.xyz;vN=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));
#ifdef SKIN
 pw=vec3(dot(bn(0,row+1),h),dot(bn(1,row+1),h),dot(bn(2,row+1),h));
#endif
 vR0=r0.xyz;vR1=r1.xyz;vR2=r2.xyz;vCol=aCol;vPar=aPar.xyz;vI=vec4(iA.w,iB.x,iB.y,iB.w);vW=w;
 gl_Position=uVP*vec4(w,1.);vC=uVPn*vec4(w,1.);vQ=uPVP*vec4(pw,1.);}`;

export const GBUF_FS = COM + FLAT + `
in vec3 vP,vN,vNo;in vec4 vCol;in vec3 vPar;flat in ivec2 vLK;in vec4 vC,vQ;flat in vec4 vI;FL in vec3 vR0,vR1,vR2;in vec3 vW;flat in vec4 vT,vU;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec3 o2;layout(location=3) out vec2 o3;
uniform sampler2DArray uDet;uniform sampler2D uNoise;uniform float uTime,uClip;uniform vec3 uCam;
#ifdef LITE
vec4 tri(vec3 p,vec3 b,float l,out vec3 dn){vec2 q,X,Y;int k=b.x>b.y&&b.x>b.z?0:b.y>b.z?1:2;vec3 gx=dFdx(p),gy=dFdy(p);if(k==0){q=p.yz;X=gx.yz;Y=gy.yz;}else if(k==1){q=p.zx;X=gx.zx;Y=gy.zx;}else{q=p.xy;X=gx.xy;Y=gy.xy;}vec4 t=textureGrad(uDet,vec3(q,l),X,Y);vec2 a=t.xy*2.-1.;dn=k==0?vec3(0.,a):k==1?vec3(a.y,0.,a.x):vec3(a,0.);return t;}
#else
vec4 tri(vec3 p,vec3 b,float l,out vec3 dn){vec4 x=texture(uDet,vec3(p.yz,l)),y=texture(uDet,vec3(p.zx,l)),z=texture(uDet,vec3(p.xy,l));
 vec2 a=x.xy*2.-1.,c=y.xy*2.-1.,d=z.xy*2.-1.;dn=vec3(0.,a)*b.x+vec3(c.y,0.,c.x)*b.y+vec3(d,0.)*b.z;return x*b.x+y*b.y+z*b.z;}
#endif
void main(){
 if(vI.x<-.5){float a=-vI.x-1.;if(ign(gl_FragCoord.xy)>a)discard;}
 vec3 no=normalize(vNo),b=pow(abs(no),vec3(5.));b/=b.x+b.y+b.z;float L=float(vLK.x);int K=vLK.y;
 vec3 d1,d2,d3;float L2=vLK.x<2?5.:vLK.x==7?5.:L;
#ifdef LITE
 vec4 t=tri(vP,b,L,d1),t2=t,g=vec4(.5,.5,.52,.5);d2=vec3(0.);
#else
 vec4 t=tri(vP,b,L,d1),t2=tri(vP*3.37+.37,b,L2,d2);vec4 g=tri(vP*.31+.7,b,5.,d3);
#endif

 float cav=t.z*.72+t2.z*.28;float ks=K==2?0.:K==6?.06:1.;no=normalize(no+(d1*1.15+d2*.45)*ks);
 vec3 N=normalize(vec3(dot(vR0,no),dot(vR1,no),dot(vR2,no)));if(!gl_FrontFacing)N=-N;
 vec3 cb=vCol.rgb*vCol.rgb;if(K==8)cb*=vT.rgb;if(K==9)cb*=vU.rgb;vec3 c=cb;float m=vPar.x,r=vPar.y,e=vPar.z*vPar.z*16.,ao=vCol.a;
 float gr=smoothstep(.36,.64,g.z+(cav-.5)*.6)*ks;
 c*=mix(.42,1.30,smoothstep(.16,.70,cav))*mix(.66,1.06,gr);
 if(K==2){c*=.35;}if(K==8||K==9){c=mix(c,cb,.72);}
 if(K==8||K==9)ks=.25;r=clamp(r+((t.w-.5)*.55+(t2.w-.5)*.25+(.6-gr)*.12)*ks,.045,1.);
 ao*=mix(1.,smoothstep(.0,.55,cav),.75*ks);
 vec3 dx=dFdx(N),dy=dFdy(N);r=sqrt(sqrt(min(1.,r*r*r*r+min(.22,(dot(dx,dx)+dot(dy,dy))*.5))));
 vec3 em=vec3(0.);float seed=fract(vI.w),hero=step(1.,vI.w);
 if(e>0.01){float p=1.;if(K==3){float ph=fract(uTime*.55+seed+vW.x*.035);p=.12+1.5*smoothstep(.0,.05,ph)*smoothstep(.45,.10,ph);}
  if(K==5){p=.55+.45*sin(uTime*7.+vP.x*9.+seed*40.)*sin(uTime*4.3+vP.y*11.);}
  vec3 h=vCol.rgb*vCol.rgb;if(K==10){vec3 q=floor(vP*vec3(1.05,1.05,.8)+.01);float hh=fract(sin(dot(q,vec3(12.9,78.2,37.7))+seed*91.)*43758.5);p=hh>.45?(.25+hh):.02;h=mix(h,vec3(.35,.7,1.),step(.86,hh));}if(K==11){p=.55+.45*sin(uTime*2.3+seed*30.);h*=vT.rgb;}if(K==8)h*=vT.rgb;if(K==9)h*=vU.rgb;em=h*e*vI.y*p*(K==1?mix(.25,1.3,cav):1.);c*=.2;}
 if(K==2){float f=pow(max(1.-abs(N.z),0.),2.);em+=vCol.rgb*vCol.rgb*(.10+.45*f);r=.07;m=.35;}
 if(K==7){float f=pow(max(1.-abs(N.z),0.),1.4),g2=1.-smoothstep(.25,.75,cav);em+=vCol.rgb*vCol.rgb*vec3(.22,.85,1.10)*(.035+.30*f+.10*g2)*vI.y;r=mix(r,.10,.45);}
 if(K==4){vec2 q=vW.xy*.075;float tt=uTime*.035;vec2 w=vec2(texture(uNoise,q*.5+tt).x,texture(uNoise,q*.5-tt+.4).y)-.5;float n=texture(uNoise,q+w*.55+vec2(tt*.9,0.)).x,n2=texture(uNoise,q*2.7-w*.8-vec2(0.,tt*1.3)).z;
  float h=smoothstep(.36,.72,n*.62+n2*.42);vec3 hot=vCol.rgb*vCol.rgb;em=mix(hot*hot*.18,hot*1.7+vec3(.8,.42,.12)*pow(h,6.)*1.9,pow(h,1.9))*vI.y;c=vec3(.02);r=mix(.75,.3,h);N=normalize(vec3((texture(uNoise,q+w*.55+vec2(tt*.9+.01,0.)).x-n)*5.,(texture(uNoise,q+w*.55+vec2(tt*.9,.01)).x-n)*5.,1.));ao=1.;}
 float bu=vI.z;if(bu>0.){float n=texture(uNoise,vP.xy*.9+vP.z*.61).x*.62+texture(uNoise,vP.yz*2.3+.3).y*.38;float q=n-bu*1.05+.02;if(q<0.)discard;float w=smoothstep(.10,.0,q);em+=vec3(6.,1.7,.25)*w*w*min(1.,bu*8.);c*=1.-.85*smoothstep(.0,.35,bu);}
 float fl=max(vI.x,0.);if(fl>0.){float f=.35+.65*pow(max(1.-abs(N.z),0.),1.5);em+=vec3(1.,.92,.80)*fl*f*2.4;c=mix(c,vec3(1.),fl*.5);}
 o0=vec4(sqrt(clamp(c,0.,1.)),m);o1=vec4(octE(N),r,clamp(ao,0.,.999)+(hero>.5?2.:0.)+(K==1?1.:0.));o2=em;
 vec2 a=vC.xy/vC.w,q=vQ.xy/vQ.w;o3=(a-q)*.5;}`;

export const SHADOW_VS = COM + DEFORM + MESH_IN + `uniform mat4 uVP;out vec3 vP;flat out float vB;
void main(){vec3 p=uB0+aPos*uB1,n=octD(aNrm);int lk=int(aPar.w*255.+.5);p=deform(p,n,iB.z,fract(iB.w),uTime,lk>>4);vP=p;vB=iB.y+(iA.w<-.5?2.:0.);vec4 h=vec4(p,1.),r0=iR0,r1=iR1,r2=iR2;
#ifdef SKIN
 int row=int(iA.x+.5)*2;r0=bn(0,row);r1=bn(1,row);r2=bn(2,row);
#endif
 gl_Position=uVP*vec4(dot(r0,h),dot(r1,h),dot(r2,h),1.);}`;
export const SHADOW_FS = `in vec3 vP;flat in float vB;void main(){if(vB>.55)discard;}`;

// half resolution ambient occlusion, linear depth in g
export const AO_FS = COM + `in vec2 uv;out vec2 o;uniform sampler2D uD,uN;uniform mat4 uIVP,uV;uniform vec2 uPx,uZ;uniform float uF,uFrame;
float lin(float d){return uZ.x*uZ.y/(uZ.y-d*(uZ.y-uZ.x));}
vec3 wp(vec2 q){vec4 h=uIVP*vec4(vec3(q,texture(uD,q).r)*2.-1.,1.);return h.xyz/h.w;}
void main(){float d=texture(uD,uv).r;if(d>=1.){o=vec2(1.,1e4);return;}if(uF<=0.){o=vec2(1.,lin(d));return;}vec3 P=wp(uv),N=octD(texture(uN,uv).xy);float z=lin(d),R=1.15,pr=min(R*uF/z,.12);P+=N*.02;
 float s=0.,j=ign(gl_FragCoord.xy+5.588238*mod(uFrame,32.)),a0=j*6.28318;const int K=12;for(int i=0;i<K;i++){float r=(float(i)+j)/float(K);r=mix(.04,1.,r*r);float a=a0+float(i)*2.39996;vec2 q=uv+vec2(cos(a)*uPx.x/uPx.y,sin(a))*r*pr;vec3 v=wp(q)-P;float l=dot(v,v),n=dot(v,N);s+=max(0.,n-.035)/(l+.05)*sat(1.3-l/(R*R));}
 o=vec2(pow(sat(1.-s*2.2/float(K)*1.15),1.25),z);}`;
export const AOBLUR_FS = `in vec2 uv;out vec2 o;uniform sampler2D uT;uniform vec2 uDir;void main(){vec2 c=texture(uT,uv).xy;float s=c.x,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 t=texture(uT,uv+uDir*float(i)).xy;float k=exp(-abs(t.y-c.y)*5.)*exp(-float(i*i)*.12);s+=t.x*k;w+=k;}o=vec2(s/w,c.y);}`;

const SHADOWFN = `
#ifdef LITE
#define TAPS 4
#else
#define TAPS 10
#endif
uniform sampler2DShadow uSh;uniform mat4 uSVP;uniform float uShT;
float shad(vec3 P,vec3 N,float nl,float j){vec4 s=uSVP*vec4(P+N*(.045+.10*(1.-nl)),1.);vec3 q=s.xyz*.5+.5;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;q.z-=.00035;float r=0.;for(int i=0;i<TAPS;i++){float a=(float(i)+j)*2.39996,l=sqrt((float(i)+.5)/float(TAPS))*2.6;r+=texture(uSh,vec3(q.xy+vec2(cos(a),sin(a))*l*uShT,q.z));}return r/float(TAPS);}
float shad1(vec3 P){vec4 s=uSVP*vec4(P,1.);vec3 q=s.xyz*.5+.5;if(any(lessThan(q.xy,vec2(0.)))||any(greaterThan(q.xy,vec2(1.))))return 1.;return texture(uSh,vec3(q.xy,q.z-.0004));}
`;
// light focused by waves: every texel looks up which patch of the surface refracts onto it. Tiles in both directions.
export const CAUSTIC_FS = `in vec2 uv;out vec4 o;uniform float uTime;
void main(){vec2 K[9]=vec2[9](vec2(2,1),vec2(-1,3),vec2(3,-2),vec2(4,2),vec2(-3,-4),vec2(1,-5),vec2(5,-3),vec2(-6,2),vec2(4,6));vec2 x=uv;float D=.0105,xx,yy,xy;
 for(int it=0;it<4;it++){vec2 g=vec2(0);xx=yy=xy=0.;for(int i=0;i<9;i++){float l=length(K[i]),a=1./pow(l,1.55),w=1.1*sqrt(l),ph=6.2831853*dot(K[i],x)+uTime*w*(i%2==0?1.:-1.)+float(i)*2.4;vec2 k=K[i]*6.2831853;float s=sin(ph)*a,c=cos(ph)*a;g-=k*s;xx-=k.x*k.x*c;yy-=k.y*k.y*c;xy-=k.x*k.y*c;}if(it<3)x=uv-D*.1*g;}
 float d=(1.+D*.1*xx)*(1.+D*.1*yy)-D*.1*xy*D*.1*xy;float c=1./(abs(d)+.16);o=vec4(min(c*.62,4.5),0.,0.,1.);}`;
const WATER = `uniform sampler2D uCau;uniform vec4 uSea,uSpP,uSpD,uSpC;`;
// volumetric light: rgb in-scatter, a transmittance
export const FOG_FS = COM + SHADOWFN + WATER + `in vec2 uv;out vec4 o;uniform vec3 uL;uniform sampler2D uD,uNoise;uniform mat4 uIVP;uniform vec3 uCam,uFogA,uFogK;uniform vec4 uFog;uniform float uTime,uFrame;uniform vec2 uWind;
void main(){float d=texture(uD,uv).r;vec4 h=uIVP*vec4(vec3(uv,min(d,.99995))*2.-1.,1.);vec3 E=h.xyz/h.w,D=E-uCam;float L=length(D);D/=L;float t0=0.;if(D.z<-.05){t0=max(0.,(uFog.y+uFog.z*2.2-uCam.z)/D.z);}L=min(L,t0+90.);if(L<=t0){o=vec4(0,0,0,1);return;}
 const int N=STEPS;float ds=(L-t0)/float(N),j=ign(gl_FragCoord.xy+5.588238*mod(uFrame,64.)),T=1.;vec3 S=vec3(0);
 for(int i=0;i<N;i++){vec3 p=uCam+D*(t0+(float(i)+j)*ds);float z=(p.z-uFog.y)/uFog.z;float r=uFog.x*exp(-max(z,-2.2));vec2 w=uWind*uTime;float n=texture(uNoise,p.xy*.021+w*.02+p.z*.017).x,n2=texture(uNoise,p.xy*.058-w*.031-p.z*.041).y;r*=mix(1.,clamp((n*.62+n2*.42-.34)*4.2,0.,2.6),uFog.w);
  float s=shad1(p),a=1.-exp(-r*ds);if(uSea.y>0.){float q=textureLod(uCau,(p.xy-uL.xy/uL.z*p.z)*uSea.z*.30,3.2).r;s*=mix(1.,clamp(q*q*1.5-.12,0.,3.),uSea.y);}
  if(uSpC.a>0.){vec3 v=p-uSpP.xyz;float l=length(v),k=smoothstep(uSpD.w,uSpD.w+(1.-uSpD.w)*.75,dot(v/l,uSpD.xyz));S+=T*uSpC.rgb*uSpC.a*k*k*pow(sat(1.-l/uSpP.w),1.5)/(1.+l*.22)*(.35+n*1.1)*ds;}S+=T*a*(uFogA+uFogK*s);T*=1.-a;if(T<.01)break;}
 o=vec4(S,T);}`;

export const BRDF = `
float D_G(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d+1e-6);}
float V_S(float nl,float nv,float a){float k=a*.5;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k)+1e-4);}
vec3 envB(vec3 f,float r,float nv){vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),q=r*c0+c1;float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 ab=vec2(-1.04,1.04)*a+q.zw;return f*ab.x+ab.y;}
vec3 lit(vec3 N,vec3 V,vec3 L,vec3 alb,vec3 f0,float r,float org){vec3 H=normalize(V+L);float nl=dot(N,L),nv=max(dot(N,V),.02),nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),a=max(r*r,.003);float w=org*.45;float df=max((nl+w)/((1.+w)*(1.+w)),0.);nl=max(nl,0.);vec3 F=f0+(1.-f0)*pow(max(1.-vh,0.),5.);vec3 sss=org*alb*vec3(1.2,.35,.25)*.30*pow(max(dot(V,-normalize(L+N*.35)),0.),2.);return alb*df*(1.-F)/3.14159+F*D_G(nh,a)*V_S(nl,nv,a)*nl+sss;}
`;
export const LIGHT_FS = COM + SHADOWFN + BRDF + WATER + `
#ifdef LITE
#define SST .30
#define SSN 11
#define SSG 1.42
#else
#define SST .22
#define SSN 22
#define SSG 1.17
#endif
in vec2 uv;out vec4 o;
uniform sampler2D uG0,uG1,uG2,uD,uAO,uEnv,uNoise;uniform mat4 uIVP;uniform vec3 uCam,uL,uKey,uSky,uGnd,uFillD,uFill,uRim,uEnvK,uEnvS,uEnvR;uniform float uFrame,uTime;uniform vec4 uDeep;uniform vec3 uSkZ,uSkH,uSkK,uSkC;uniform vec4 uSkS,uSkM;uniform sampler2D uPrev;uniform mat4 uPVPc,uVPc;uniform vec2 uRf;uniform vec3 uFar;uniform float uFarK;
vec3 env(vec3 r,float ro){vec3 e=textureLod(uEnv,octE(r)*.5+.5,ro*6.).rgb;return e.r*uEnvK+e.g*uEnvS+e.b*uEnvR;}
float n2(vec2 p){return texture(uNoise,p).x;}
vec3 space(vec3 rd){float e=rd.z;vec3 c=mix(uSkH,uSkZ,pow(sat(e*1.15+.02),.55));vec2 p=rd.xz/max(rd.y,.15);p.x+=uCam.x*.0016;
 if(uSkS.x>0.){vec2 g=p*46.,i=floor(g),f=fract(g)-.5;float h=fract(sin(dot(i,vec2(12.9898,78.233)))*43758.5);vec2 o2=vec2(fract(h*91.7),fract(h*47.3))-.5;float tw=.6+.4*sin(uTime*(1.+h*3.)+h*50.);c+=vec3(.9,.95,1.)*step(.86,h)*smoothstep(.09,.0,length(f-o2*.7))*tw*uSkS.x*smoothstep(.0,.25,e);}
 if(uSkM.w>0.){vec2 d2=(p-uSkM.xy);float r=length(d2)/uSkM.z,cr=n2(d2/uSkM.z*.22+.3);c+=uSkC*uSkM.w*(smoothstep(1.,.96,r)*(.55+.75*smoothstep(.30,.62,cr))+.16/(r*r+.35)*smoothstep(6.,1.,r)*.5);}
 if(uSkS.y>0.){vec2 q=p*vec2(.16,.34)+vec2(uTime*uSkS.w,0.);float n=n2(q)*.55+n2(q*2.3+.3)*.3+n2(q*5.1+.7)*.15;float k=smoothstep(.62-uSkS.y*.42,.80-uSkS.y*.22,n);float u=n2(q+vec2(.02,.035));vec3 cl=mix(uSkK*.35,uSkK*1.25,smoothstep(-.12,.16,(n-u*.8)*.9-.02));c=mix(c,cl,k*smoothstep(-.02,.10,e)*.92);}
 c=mix(c,uSkH*1.05,smoothstep(.10,-.02,e)*uSkS.z);return c;}
void main(){float d=texture(uD,uv).r;vec4 h=uIVP*vec4(vec3(uv,d)*2.-1.,1.);vec3 P=h.xyz/h.w,V=normalize(uCam-P);if(d>=1.){o=vec4(space(-V),1.);return;}
 vec4 g0=texture(uG0,uv),g1=texture(uG1,uv);vec3 em=texture(uG2,uv).rgb;vec3 alb=g0.rgb*g0.rgb,N=octD(g1.xy);float m=g0.a,r=g1.z,fl=floor(g1.w),ao=fract(g1.w),org=mod(fl,2.),hero=step(1.5,fl);
 vec2 A=texture(uAO,uv).xy;float ss=A.x;float occ=ao*ss;vec3 f0=mix(vec3(.04),alb,m),df=alb*(1.-m);float nv=max(dot(N,V),.02),nl=max(dot(N,uL),0.);
 float sh=nl>0.||org>0.?shad(P,N,nl,ign(gl_FragCoord.xy+5.588238*mod(uFrame,64.))*10.):0.;sh*=mix(1.,smoothstep(0.,.5,occ),.6);
 vec3 ky=uKey*sh;if(uSea.x>0.){vec2 q=(P.xy-uL.xy/uL.z*P.z)*uSea.z;ky*=mix(vec3(1.),.26+vec3(texture(uCau,q).r,texture(uCau,q+vec2(.005,.002)).r,texture(uCau,q+vec2(.010,.004)).r)*.92,uSea.x);}
 vec3 c=lit(N,V,uL,df,f0,r,org)*ky;
 if(uSpC.a>0.){vec3 l=uSpP.xyz-P;float d2=length(l);l/=d2;float k=smoothstep(uSpD.w,uSpD.w+(1.-uSpD.w)*.6,dot(-l,uSpD.xyz));c+=lit(N,V,l,df,f0,max(r,.2),org)*uSpC.rgb*k*pow(sat(1.-d2/uSpP.w),1.3)/(1.+d2*d2*.010)*mix(.25,1.,occ);}

#ifdef LITE
 c+=df*max(dot(N,uFillD),0.)*.318*uFill*mix(.25,1.,occ);
#else
 c+=lit(N,V,uFillD,df,f0,max(r,.25),org)*uFill*mix(.25,1.,occ);
#endif

 vec3 amb=mix(uGnd,uSky,N.z*.5+.5);c+=df*amb*occ*(1.+.35*alb*(1.-occ));
 vec3 R=reflect(-V,N);float so=sat(pow(nv+occ,exp2(-16.*r-1.))-1.+occ);vec3 ev=env(R,r);
 if(uRf.x>0.&&r<.42&&N.z>.7&&R.z>.01){float j=ign(gl_FragCoord.xy+5.588238*mod(uFrame,64.)),st=SST;vec3 q=P+N*.03;bool ok=false;vec2 su=vec2(0);q+=R*st*j;for(int i=0;i<SSN;i++){q+=R*st;st*=SSG;vec4 k=uVPc*vec4(q,1.);vec3 n3=k.xyz/k.w*.5+.5;if(any(lessThan(n3.xy,vec2(.002)))||any(greaterThan(n3.xy,vec2(.998))))break;float dd=texture(uD,n3.xy).r;vec4 hh=uIVP*vec4(vec3(n3.xy,dd)*2.-1.,1.);vec3 hp=hh.xyz/hh.w;float ex=length(q-uCam)-length(hp-uCam);if(ex>0.&&ex<st*1.6+.25&&dd<1.){ok=true;q=hp;su=n3.xy;break;}}
  if(ok){vec4 k=uPVPc*vec4(q,1.);vec2 u2=k.xy/k.w*.5+.5;if(all(greaterThan(u2,vec2(0)))&&all(lessThan(u2,vec2(1)))){vec2 ed=smoothstep(vec2(0),vec2(.08),u2)*smoothstep(vec2(1),vec2(.92),u2);ev=mix(ev,min(texture(uPrev,u2).rgb,vec3(6.)),ed.x*ed.y*uRf.x*smoothstep(.42,.12,r));}}}
 c+=ev*envB(f0,r,nv)*so*(1.+uRf.y*smoothstep(.4,.1,r)*step(.7,N.z));
 float fr=pow(max(1.-nv,0.),3.);c+=uRim*fr*(.12+hero*.95)*(.4+.6*occ)*(.35+.65*sat(N.y*.6+.5));c*=1.+hero*.22;c*=mix(vec3(1.),uDeep.rgb,smoothstep(-1.3,-uDeep.w,P.z));float fk=1.-exp(-max(P.y-9.,0.)*uFarK);c=mix(c+em,uFar,fk);em=vec3(0.);
 o=vec4(c+em,1.);}`;

export const PL_VS = `layout(location=0) in vec4 iP;layout(location=1) in vec4 iC;uniform mat4 uV;uniform vec2 uPr;flat out vec4 vP,vC;
void main(){vec2 k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vec3 c=(uV*vec4(iP.xyz,1.)).xyz;float r=iP.w,n=-c.z-r,f=-c.z+r;vP=iP;vC=iC;if(n<.2){if(f<.2){gl_Position=vec4(2.,2.,2.,1.);return;}gl_Position=vec4(k*2.-1.,0.,1.);return;}
 vec2 lo=min((c.xy-r)/n,(c.xy-r)/f),hi=max((c.xy+r)/n,(c.xy+r)/f);gl_Position=vec4(clamp(mix(lo,hi,k)*uPr,-1.,1.),0.,1.);}`;
export const PL_FS = COM + BRDF + `flat in vec4 vP,vC;out vec4 o;uniform sampler2D uG0,uG1,uD,uAO,uFogT;uniform mat4 uIVP;uniform vec3 uCam;uniform vec2 uPx;uniform float uAir;
void main(){vec2 uv=gl_FragCoord.xy*uPx;float d=texture(uD,uv).r;vec4 h=uIVP*vec4(vec3(uv,d)*2.-1.,1.);vec3 P=h.xyz/h.w,E=P-uCam;float eL=length(E);vec3 D=E/eL,c=vec3(0);
 vec3 q=vP.xyz-uCam;float tc=dot(q,D),hh=sqrt(max(dot(q,q)-tc*tc,0.)+.10);if(hh<vP.w){float w=1.-hh/vP.w;c+=vC.rgb*vC.a*uAir*w*w*(atan((eL-tc)/hh)+atan(min(tc,60.)/hh))/hh;}
 if(d<1.){vec3 L=vP.xyz-P;float l2=dot(L,L);if(l2<vP.w*vP.w){float l=sqrt(l2);L/=l;vec4 g0=texture(uG0,uv),g1=texture(uG1,uv);vec3 alb=g0.rgb*g0.rgb,N=octD(g1.xy);float fl=floor(g1.w),org=mod(fl,2.),ao=fract(g1.w)*texture(uAO,uv).x;float t=l/vP.w;t*=t;t*=t;float a=(1.-t)*(1.-t)/(l2+.55);
  float T=texture(uFogT,uv).a;c+=lit(N,-D,L,alb*(1.-g0.a),mix(vec3(.04),alb,g0.a),max(g1.z,.12),org)*vC.rgb*a*T*mix(.3,1.,ao)*3.;}}
 o=vec4(c,0.);}`;
export const FOGUP_FS = `in vec2 uv;out vec4 o;uniform sampler2D uT,uAO,uD;uniform vec2 uPx,uZ;float lin(float d){return uZ.x*uZ.y/(uZ.y-d*(uZ.y-uZ.x));}
void main(){float z=min(lin(texture(uD,uv).r),1e4);vec4 s=vec4(0);float w=0.;for(int i=0;i<9;i++){vec2 q=uv+vec2(i%3-1,i/3-1)*uPx;float k=1./(.04+abs(texture(uAO,q).y-z)/z)*(i==4?2.:1.);s+=texture(uT,q)*k;w+=k;}o=s/w;}`;

export const TAA_FS = `in vec2 uv;out vec4 o;uniform sampler2D uC,uH,uVel,uD;uniform vec2 uPx;uniform float uReset;
vec3 Y(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 R(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 it(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),1e-3);}
vec3 cr(vec2 p){vec2 sz=1./uPx,q=p*sz-.5,f=fract(q),b=floor(q)+.5;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o2=w2/w,a=(b-1.)*uPx,c=(b+2.)*uPx,m=(b+o2)*uPx;
 vec3 s=texture(uH,vec2(m.x,a.y)).rgb*w.x*w0.y+texture(uH,vec2(a.x,m.y)).rgb*w0.x*w.y+texture(uH,m).rgb*w.x*w.y+texture(uH,vec2(c.x,m.y)).rgb*w3.x*w.y+texture(uH,vec2(m.x,c.y)).rgb*w.x*w3.y;float t=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;return max(s/t,0.);}
void main(){vec3 c=texture(uC,uv).rgb;if(uReset>.5){o=vec4(c,1.);return;}vec2 best=vec2(0);float bd=2.;vec3 m1=vec3(0),m2=vec3(0);
 
#ifdef LITE
 for(int i=0;i<5;i++){vec2 q=vec2(i==1?-1:i==2?1:0,i==3?-1:i==4?1:0)*uPx;float d=texture(uD,uv+q).r;if(d<bd){bd=d;best=q;}vec3 s=Y(tm(texture(uC,uv+q).rgb));m1+=s;m2+=s*s;}m1*=1.8;m2*=1.8;
#else
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=vec2(x,y)*uPx;float d=texture(uD,uv+q).r;if(d<bd){bd=d;best=q;}vec3 s=Y(tm(texture(uC,uv+q).rgb));m1+=s;m2+=s*s;}
#endif

 vec2 v=texture(uVel,uv+best).xy,h=uv-v;if(any(lessThan(h,vec2(0)))||any(greaterThan(h,vec2(1)))){o=vec4(c,1.);return;}
 m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,0.));vec3 H=Y(tm(cr(h))),e=sg*1.15+.002,k=H-m1,u=abs(k/e);float mm=max(u.x,max(u.y,u.z));if(mm>1.)H=m1+k/mm;
 vec3 C=Y(tm(c));float a=mix(.085,.22,clamp(length(v/uPx)*.03,0.,1.));o=vec4(it(clamp(R(mix(H,C,a)),0.,.999)),1.);}`;

// all sprites, beams and particles
export const FX_VS = `layout(location=0) in vec4 iA;layout(location=1) in vec4 iB;layout(location=2) in vec4 iC;layout(location=3) in vec4 iD;uniform mat4 uVP;uniform vec3 uCam,uCR,uCU;
out vec2 q;out vec3 vW;flat out vec4 vA,vB,vC,vD;
void main(){vec2 k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;q=k;vA=iA;vB=iB;vC=iC;vD=iD;int t=int(iA.w+.5);vec3 p=iA.xyz;float c=cos(iB.z),s=sin(iB.z);
 bool ax=t==1||t==7||t==8||t==9||t==10||t==11||t==13||t==19||t==20||t==16;vec3 X,Y;if(iD.z>.5&&(t==7||t==4))ax=false;if(iD.z<.5&&t==4||t==21||t==23){X=vec3(c,s,0.);Y=vec3(-s,c,0.);}else if(ax){X=normalize(vec3(c,s,t==1?iD.y:0.));Y=normalize(cross(uCam-p,X));}else{X=uCR*c+uCU*s;Y=-uCR*s+uCU*c;}
 p+=X*k.x*iB.x+Y*k.y*iB.y;vW=p;gl_Position=uVP*vec4(p,1.);}`;
export const FX_FS = COM + `in vec2 q;in vec3 vW;flat in vec4 vA,vB,vC,vD;out vec4 o;uniform sampler2D uD,uNoise;uniform sampler2DArray uFire;uniform mat4 uIVP;uniform vec2 uPx,uZ;uniform vec3 uCam,uAmb,uKeyC;uniform float uTime;
float lin(float d){return uZ.x*uZ.y/(uZ.y-d*(uZ.y-uZ.x));}
vec4 flip(vec2 p,float t,float l){t=clamp(t,0.,.9999)*63.;float a=floor(t),f=t-a;vec2 u=p*.5+.5;vec2 A=(vec2(mod(a,8.),7.-floor(a/8.))+u)/8.;float b=min(a+1.,63.);vec2 B=(vec2(mod(b,8.),7.-floor(b/8.))+u)/8.;return mix(textureLod(uFire,vec3(A,l),0.),textureLod(uFire,vec3(B,l),0.),f);}
vec3 bb(float h){return vec3(1.,.17,.018)*smoothstep(.04,.60,h)*1.05+vec3(1.,.47,.07)*pow(h,2.6)*1.55+vec3(1.,.85,.55)*pow(h,7.)*1.9;}
float caps(vec2 p,float asp){p.x=max(abs(p.x)-(1.-asp),0.)/asp;return length(p);}
void main(){int t=int(vA.w+.5);float age=vB.w,r=length(q),sd=vD.x;vec3 c=vC.rgb;float a=vC.a;vec4 R=vec4(0);
 if(t==0){float g=exp(-r*r*4.2)-.015;R=vec4(c*max(g,0.),0.)*a;}
 else if(t==1){float x=max(q.x*.5+.5,0.);float g=exp(-q.y*q.y*7.)*smoothstep(0.,.75,x)*smoothstep(1.,.82,x);R=vec4((c+vec3(.6)*g*x*max(c.r,max(c.g,c.b)))*g*a,0.);}
 else if(t==2){vec4 f=flip(q,age,step(.5,fract(sd*7.31)));float h=mix(f.r*1.25,exp(-r*r*3.4)*(1.05-age*.75)*(.55+f.r),.5);vec3 e=bb(h)*c*vD.z;vec3 sm=(uAmb*.5+uKeyC*f.b*.20)*vec3(.085,.075,.075);float op=mix(f.g,exp(-r*r*3.),.5)*a*smoothstep(1.,.72,age);R=vec4(e*smoothstep(1.,.8,age)*a+sm*op,op*.88);}
 else if(t==3){vec4 f=flip(q,mix(.42,.98,age),step(.5,fract(sd*7.31)));float op=mix(f.g,exp(-r*r*3.2)*(.35+f.g),.75)*a*smoothstep(0.,.12,age)*smoothstep(1.,.35,age)*smoothstep(1.,.7,r);R=vec4((uAmb*.55+uKeyC*f.b*.35)*c*op,op*.9);}
 else if(t==4){float w=vD.y>0.?vD.y*mix(1.4,.6,age):mix(.15,.022,age),g=smoothstep(w,0.,abs(r-(1.-w)));g=g*g*(r<1.-w?.55:1.);float n=.6+.7*texture(uNoise,vec2(atan(q.y,q.x)*.6366,age*.5+sd)).x;R=vec4(c*g*n*a*(1.-age),0.);}
 else if(t==5){float an=atan(q.y,q.x);float sp=pow(abs(cos(an*2.+sd*6.)),24.)+.7*pow(abs(cos(an*3.+1.+sd*9.)),40.);float g=exp(-r*r*14.)*2.2+sp*exp(-r*5.)*1.1+.06/(r*r*12.+.1);g*=smoothstep(1.,.35,r);R=vec4(c*g*a,0.);}
 else if(t==6){float pu=.5+.5*sin(uTime*21.+sd*6.28);float core=smoothstep(.50,.30,r),ring=smoothstep(.10,.0,abs(r-.50))*1.0,rim=smoothstep(.74,.60,r);vec3 hot=mix(c,vec3(1.),.88);R.rgb=hot*core*(2.6+.5*pu)+c*ring*2.6+c*exp(-r*r*5.)*.5*(1.-rim);R.a=rim*.92;R*=a*smoothstep(1.,.85,r);}
 else if(t==7){float l=caps(q,vB.y/vB.x);float core=smoothstep(.45,.22,l),rim=smoothstep(.72,.55,l);R.rgb=mix(c,vec3(1.),.85)*core*3.+c*smoothstep(.16,.0,abs(l-.5))*2.4+c*exp(-l*l*4.)*.35;R.a=rim*.9;R*=a*smoothstep(1.,.85,l);}
 else if(t==8){float l=caps(q,vB.y/vB.x),x=max(q.x*.5+.5,0.);float g=exp(-l*l*3.2)-.04;float core=smoothstep(.42,.12,l*(1.6-x*.75));R=vec4((c*max(g,0.)*1.1+mix(c,vec3(1.),.8)*core*2.6)*(.25+.75*x)*a,0.);}
 else if(t==9){float P=vD.y;vec2 p=vec2(q.x,q.y);float x=max(p.x*.5+.5,0.);float n=texture(uNoise,vec2(p.x*.35-uTime*2.3,p.y*.30+sd)).x,n2=texture(uNoise,vec2(p.x*.9-uTime*4.1,p.y*.7-sd)).z;
  float env=pow(smoothstep(0.,.86,x),1.5)*smoothstep(.985,.90,x+abs(p.y)*abs(p.y)*.30);float w=mix(.18,.80,pow(x,.8));float b=smoothstep(w,w*.12,abs(p.y)+(n-.5)*.62*(1.2-x));float core=smoothstep(w*.5,0.,abs(p.y)+(n2-.5)*.20)*smoothstep(.12,.9,x);float hel=smoothstep(.09,.0,abs(p.y-sin(p.x*9.-uTime*42.)*w*.72))+smoothstep(.09,.0,abs(p.y+sin(p.x*9.-uTime*42.)*w*.72));
  float bow=smoothstep(.10,.0,abs(length(vec2((p.x-.52)*2.05,p.y*1.02))-.86))*smoothstep(.55,.85,p.x+.12);R=vec4((c*b*1.5+vec3(.75,.93,1.)*core*3.4+c*hel*1.5*x+vec3(.7,.9,1.)*bow*2.2)*env*a*(.75+.5*n2),0.);}
 else if(t==10){float x=q.x;float ph=vD.y+x*vD.z,w=vD.w;float y1=sin(ph)*(1.-w*1.6),y2=-y1;float d1=cos(ph)*.5+.5;float g1=exp(-pow((q.y-y1)/w,2.)),g2=exp(-pow((q.y-y2)/w,2.));float en=clamp((1.-abs(x))/.27,0.,1.);float br=.55+.75*d1,br2=.55+.75*(1.-d1);vec3 k=vec3(1.,.95,.9);
  R=vec4((c*(g1*br+g2*br2)*1.5+k*(pow(g1,4.)*br+pow(g2,4.)*br2)*2.4+c*.10*pow(max(0.,1.-q.y*q.y),2.))*en*smoothstep(1.,.93,abs(q.y))*a,0.);}
 else if(t==11){float l=caps(q,vB.y/vB.x);float g=exp(-l*l*3.6)-.027,core=smoothstep(.50,.15,l);float n=.8+.4*sin(q.x*20.-uTime*60.);R=vec4((c*max(g,0.)*1.3*n+mix(c,vec3(1.),.85)*core*2.9)*a,0.);}
 else if(t==12){float n=texture(uNoise,q*.33+vec2(sd,-uTime*1.9)).x,n2=texture(uNoise,q*.8+vec2(sd-uTime*.7,-uTime*2.8)).z;float g=smoothstep(.95,.15,r+(n-.5)*1.1),core=smoothstep(.55,.0,r+(n2-.5)*.6);R=vec4((c*g*1.6+mix(c,vec3(1.,1.,.8),.75)*core*2.8)*a,g*.12*a);}
 else if(t==13){float x=max(q.x*.5+.5,0.);float w=mix(.16,.85,smoothstep(0.,1.,x))*mix(1.,.75,smoothstep(.85,1.,x));float n=texture(uNoise,vec2(x*.8+uTime*3.4,q.y*.3+sd)).x;float g=smoothstep(w,0.,abs(q.y)+(n-.5)*.35*(1.2-x));float dm=.7+.55*sin(x*34.+uTime*3.)*smoothstep(.2,.9,x);float core=smoothstep(w*.45,0.,abs(q.y))*pow(x,2.2);float f=pow(x,1.7);R=vec4((c*g*f*1.5*dm+mix(c,vec3(1.),.8)*core*2.8)*a,0.);}
 else if(t==14){vec2 p=q*1.05;float rr=length(p);float z=sqrt(max(0.,1.-rr*rr*1.35));float n=texture(uNoise,p*(.42-.12*z)+vec2(uTime*.16,sd)).x,n2=texture(uNoise,p*(.75-.2*z)-vec2(uTime*.23,uTime*.11)).z;float k=smoothstep(.35,.85,n*.65+n2*.5);float disc=smoothstep(.90,.82,rr);float f=pow(1.-z,1.6);vec3 hot=mix(c,vec3(1.,.96,.85),.72);R.rgb=(c*(.35+f*1.5)+hot*pow(k,1.7)*2.6+hot*pow(z,5.)*1.1*vD.y)*disc+c*exp(-pow(max(rr-.80,0.)*8.,2.))*.6*(1.-disc);R.a=disc*.93;R*=a;}
 else if(t==15){float an=atan(q.y,q.x),l=log(r+.02);float sw=sin(an*3.+l*7.+uTime*17.)*.5+.5,s2=sin(an*5.-l*9.+uTime*23.+sd)*.5+.5;float g=pow(sw,5.)*.9+pow(s2,8.)*.7;g*=smoothstep(1.,.45,r)*smoothstep(.02,.3,r);float core=exp(-r*r*mix(60.,11.,vD.y));R=vec4((c*g*vD.y+mix(c,vec3(1.),.75)*core*2.4)*a,0.);}
 else if(t==16){float x=q.x;float y=(texture(uNoise,vec2(x*.17*vD.y+sd,floor(uTime*28.)*.137+sd)).x-.5)*2.4*(1.-x*x),y2=(texture(uNoise,vec2(x*.6*vD.y+sd*3.,floor(uTime*31.)*.217)).y-.5)*.8*(1.-x*x);float d=abs(q.y-y-y2);float g=.030/(d+.018)-.05;R=vec4((c*max(g,0.)*1.0+vec3(1.)*smoothstep(.05,.0,d)*1.8)*a*(1.-x*x*x*x),0.);}
 else if(t==17){vec2 h=q*vec2(5.,5.*.866);vec2 hh=vec2(1.,1.732);vec2 A=mod(q*6.,hh)-hh*.5,B=mod(q*6.+hh*.5,hh)-hh*.5;vec2 G=dot(A,A)<dot(B,B)?A:B;float hx=max(abs(G.x),dot(abs(G),normalize(hh)));float g=smoothstep(.38,.5,hx);float w=smoothstep(.25,0.,abs(r-age*1.1));R=vec4(c*(g*.9+.25)*w*(1.-age)*smoothstep(1.,.8,r)*a,0.);}
 else if(t==18){float g=smoothstep(1.,.2,r);R=vec4(c*g*a,0.);}
 else if(t==19){float n=texture(uNoise,vec2(q.x*vD.y*.05-uTime*2.6,q.y*.35+sd)).x,n2=texture(uNoise,vec2(q.x*vD.y*.12+uTime*3.9,q.y*.5)).z;float y=abs(q.y);float g=smoothstep(1.,.25,y+(n-.5)*.5),core=smoothstep(.48,.12,y+(n2-.5)*.22);float ends=smoothstep(1.,.985,abs(q.x));R=vec4((c*g*1.7+mix(c,vec3(1.),.9)*core*4.2)*a*ends,core*.6*a);}
 else if(t==20){float da=smoothstep(.35,.5,abs(fract(q.x*vD.y-uTime*2.)-.5));float g=exp(-q.y*q.y*9.);R=vec4(c*g*(.35+.65*da)*a,0.);}
 else if(t==21){float an=atan(q.y,q.x);float g=smoothstep(.05,.0,abs(r-.82))*(.4+.6*step(.0,sin(an*8.+uTime*3.)))+smoothstep(.035,.0,abs(r-.66))*(.3+.7*step(.3,sin(an*3.-uTime*4.)));R=vec4(c*g*a+c*exp(-r*r*3.)*.25*a*smoothstep(1.,.6,r),0.);}
 else if(t==22){float g=exp(-r*r*5.)*(.55+.45*sin(uTime*30.+sd*50.));R=vec4(c*g*a,0.);}
 else if(t==23){float an=atan(q.y,q.x);float d=abs(r-.80);float seg=smoothstep(.0,.08,abs(fract(an*.6366*vD.y+uTime*.25)-.5)-.12);float g=smoothstep(.07,.02,d)*seg+.5*smoothstep(.02,.0,abs(r-.94));R=vec4(c*g*a,0.);}
 else if(t==24){float rim=smoothstep(.50,.90,r)*smoothstep(1.,.93,r);vec2 a1=q-vec2(-.40,.42),a2=q-vec2(.42,-.44);R=vec4(c*(rim*.85+.05*smoothstep(1.,.9,r))+(c*.5+.5)*(exp(-dot(a1,a1)*24.)*1.5+exp(-dot(a2,a2)*30.)*.5),rim*.30+.03)*a*smoothstep(1.,.96,r);}
 if(vD.w>-.5&&t!=10){float z=lin(texture(uD,gl_FragCoord.xy*uPx).r),f=lin(gl_FragCoord.z);if(f>z+.03)discard;if(vD.w>0.)R*=sat((z-f)/vD.w);}
 o=R;}`;

export const DIST_VS = `layout(location=0) in vec4 iA;layout(location=1) in vec4 iB;uniform mat4 uVP;uniform vec3 uCR,uCU;out vec2 q;flat out vec4 vB;void main(){vec2 k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;q=k;vB=iB;gl_Position=uVP*vec4(iA.xyz+(uCR*k.x+uCU*k.y)*iA.w,1.);}`;
export const DIST_FS = `in vec2 q;flat in vec4 vB;out vec4 o;uniform sampler2D uNoise;uniform float uTime;void main(){float r=length(q);vec2 d=vec2(0);if(vB.y<.5){float w=.22;float g=smoothstep(w,0.,abs(r-(1.-w)));d=q/max(r,.01)*g*vB.x;}else{float g=smoothstep(1.,.1,r);d=(vec2(texture(uNoise,q*.22+vec2(vB.z,-uTime*.9)).x,texture(uNoise,q*.25+vec2(-uTime*.7,vB.z)).y)-.5)*g*vB.x;}o=vec4(d,0.,0.);}`;

export const DOWN_FS = `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uFirst;
vec4 w(vec4 c){float k=uFirst>.5?1./(1.+max(c.r,max(c.g,c.b))*.25):1.;return vec4(min(c.rgb,vec3(400.))*k,k);}
void main(){vec2 p=uPx;vec4 a=w(texture(uT,uv+p*vec2(-2,2))),b=w(texture(uT,uv+p*vec2(0,2))),c=w(texture(uT,uv+p*vec2(2,2))),d=w(texture(uT,uv+p*vec2(-2,0))),e=w(texture(uT,uv)),f=w(texture(uT,uv+p*vec2(2,0))),g=w(texture(uT,uv+p*vec2(-2,-2))),h=w(texture(uT,uv+p*vec2(0,-2))),i=w(texture(uT,uv+p*vec2(2,-2))),j=w(texture(uT,uv+p*vec2(-1,1))),k=w(texture(uT,uv+p*vec2(1,1))),l=w(texture(uT,uv+p*vec2(-1,-1))),m=w(texture(uT,uv+p*vec2(1,-1)));
 vec4 s=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;o=vec4(s.rgb/s.a,1.);}`;
export const UP_FS = `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uK;void main(){vec2 p=uPx;vec3 s=texture(uT,uv).rgb*4.;s+=(texture(uT,uv+p*vec2(-1,0)).rgb+texture(uT,uv+p*vec2(1,0)).rgb+texture(uT,uv+p*vec2(0,-1)).rgb+texture(uT,uv+p*vec2(0,1)).rgb)*2.;s+=texture(uT,uv+p).rgb+texture(uT,uv-p).rgb+texture(uT,uv+p*vec2(1,-1)).rgb+texture(uT,uv+p*vec2(-1,1)).rgb;o=vec4(s/16.*uK,1.);}`;

export const FINAL_FS = COM + `in vec2 uv;out vec4 o;uniform sampler2D uT,uB,uDs;uniform vec2 uPx,uRes;uniform vec3 uTint,uLift;uniform float uExp,uBl,uCa,uVig,uSat,uCon,uGrain,uTime,uFade,uFlash,uCrt,uSharp,uWob;uniform vec3 uFlashC;
vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;v=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
vec3 smp(vec2 p,vec2 ca){return vec3(texture(uT,p+ca).r,texture(uT,p).g,texture(uT,p-ca).b);}
void main(){vec2 p=uv;if(uCrt>.5){vec2 c=p*2.-1.;c*=1.+.028*dot(c.yx,c.yx)*vec2(1.,1.25);p=c*.5+.5;if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1)))){o=vec4(0,0,0,1);return;}}
 if(uWob>0.)p+=uWob*vec2(sin(p.y*19.+uTime*1.35)+.5*sin(p.y*43.-uTime*2.2+p.x*7.),cos(p.x*23.+uTime*1.15)+.5*sin(p.x*51.+uTime*1.9))*.001;
 vec2 d=texture(uDs,p).xy;p+=d;vec2 c=p-.5;float r2=dot(c,c);vec2 ca=c*r2*uCa*.007+d*.03;vec3 h=smp(p,ca);
 vec3 n=(texture(uT,p+vec2(uPx.x,0)).rgb+texture(uT,p-vec2(uPx.x,0)).rgb+texture(uT,p+vec2(0,uPx.y)).rgb+texture(uT,p-vec2(0,uPx.y)).rgb)*.25;vec3 sh=(h-n)/(1.+max(h,n));h=max(h+clamp(sh,-.35,.35)*uSharp*(1.+min(h,vec3(1.))),0.);
 vec3 b=texture(uB,p).rgb;h=h+b*uBl;h*=uExp*uTint;h+=uLift*uExp;h*=1.-uVig*smoothstep(.10,.62,r2);
 h+=uFlashC*uFlash;vec3 q=aces(h*1.05);float l=dot(q,vec3(.2126,.7152,.0722));q=max(mix(vec3(l),q,uSat),0.);q=mix(vec3(.18),q,uCon);q=clamp(q,0.,1.);q=pow(q,vec3(1./2.2));
 float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;q+=g*uGrain*(1.1-l);
 if(uCrt>.5){float ln=uRes.y/270.;float s=.5+.5*cos(uv.y*uRes.y/ln*6.28318);q*=mix(1.10,.70,s*(1.-.45*l));float m=mod(gl_FragCoord.x,3.);q*=m<1.?vec3(1.12,.94,.94):m<2.?vec3(.94,1.12,.94):vec3(.94,.94,1.12);}
 q*=uFade;q+=(ign(gl_FragCoord.xy)-.5)/255.;o=vec4(q,1.);}`;
export const COPY_FS = `in vec2 uv;out vec4 o;uniform sampler2D uT;void main(){o=texture(uT,uv);}`;
