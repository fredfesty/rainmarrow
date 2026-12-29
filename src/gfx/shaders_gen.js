// Shaders that run once at start-up to paint the procedural textures.
export const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(h12(mod(i,per)),h12(mod(i+vec2(1,0),per)),f.x),mix(h12(mod(i+vec2(0,1),per)),h12(mod(i+1.,per)),f.x),f.y);}
float fbmT(vec2 p,vec2 per,int o){float a=.5,s=0.,w=0.;for(int i=0;i<o;i++){s+=a*vn(p,per);w+=a;p=p*2.+7.;per*=2.;a*=.5;}return s/w;}
float ridT(vec2 p,vec2 per,int o){float a=.5,s=0.,w=0.;for(int i=0;i<o;i++){float n=1.-abs(vn(p,per)*2.-1.);s+=a*n*n;w+=a;p=p*2.+7.;per*=2.;a*=.5;}return s/w;}
vec3 worT(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per);vec2 o=h22(c);float d=length(g+o-f);if(d<a){b=a;a=d;id=h12(c+3.7);}else if(d<b)b=d;}return vec3(a,b,id);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+1.),f.x),f.y),f.z);}
float fbm3(vec3 p,int o){float a=.5,s=0.,w=0.;for(int i=0;i<o;i++){s+=a*vn3(p);w+=a;p=p*2.03+vec3(17.1,3.7,9.2);a*=.5;}return s/w;}
`;
// height + roughness of one tileable detail layer
export const DETAIL_H = NOISE + `
in vec2 uv;out vec4 o;uniform float uL;
struct Sub{vec2 lo,hi;float id;};
Sub subd(vec2 p,int n,float seed,float stop){Sub s=Sub(vec2(0),vec2(1),seed);
 for(int i=0;i<n;i++){vec2 z=s.hi-s.lo;float r=h11(s.id*1.37+.5),c=.25+.5*h11(s.id*2.11+3.1);if(i>2&&h11(s.id*3.3+9.)<stop)break;
  if(z.x>z.y*(.7+.6*r)){float m=mix(s.lo.x,s.hi.x,c);if(p.x<m){s.hi.x=m;s.id=s.id*2.+1.;}else{s.lo.x=m;s.id=s.id*2.+2.;}}
  else{float m=mix(s.lo.y,s.hi.y,c);if(p.y<m){s.hi.y=m;s.id=s.id*2.+1.;}else{s.lo.y=m;s.id=s.id*2.+2.;}}}
 return s;}
float bd(Sub s,vec2 p){vec2 d=min(p-s.lo,s.hi-p);return min(d.x,d.y);}
void main(){vec2 p=uv;float h=.5,r=.5;int L=int(uL+.5);
 float mic=fbmT(p*64.,vec2(64.),4),big=fbmT(p*4.,vec2(4.),5);
 if(L==0){Sub s=subd(p,6,1.,.16);float d=bd(s,p);vec2 z=s.hi-s.lo;
  h=.55+.16*(h11(s.id+4.)-.5);h-=.42*(1.-smoothstep(.0010,.0038,d));
  if(h11(s.id+8.)>.66){h-=.13*smoothstep(.016,.020,d);}
  if(h11(s.id+12.)>.80&&min(z.x,z.y)>.07){float q=z.x>z.y?p.x:p.y;h-=step(.026,d)*.26*smoothstep(.2,.8,.5+.5*sin(q*6.28318*52.));}
  if(h11(s.id+2.)>.35){vec2 g=fract(p*40.)-.5;h+=.16*smoothstep(.30,.16,length(g))*step(.008,d)*step(d,.034);}
  float sc=smoothstep(.70,.82,vn(p*vec2(7.,220.),vec2(7.,220.)))*smoothstep(.45,.7,big);
  h+=.02*(mic-.5)-.03*sc;r=.5+.25*(h11(s.id+21.)-.5)+.35*(mic-.5)+.25*(big-.5)-.2*sc+.25*(1.-smoothstep(.0,.012,d));}
 else if(L==1){h=.18;r=.5;for(int k=0;k<3;k++){float fk=float(k);Sub s=subd(p,7+k*2,17.+fk*11.,.08);float d=bd(s,p),t=h11(s.id+3.),a=h11(s.id+5.);vec2 z=s.hi-s.lo;float am=.5-.11*fk;float e=smoothstep(.002,.006,d);
   if(t<.34)h=max(h,e*(.25+am*a+.05));
   else if(t<.60){bool vx=z.x>z.y;float q=vx?p.y-s.lo.y:p.x-s.lo.x,w=vx?z.y:z.x,c=max(1.,floor(w/.026));float f=fract(q/w*c)*2.-1.;h=max(h,e*(.16+am*a*.8+.20*sqrt(max(0.,1.-f*f))));}
   else if(t<.72){vec2 c=(s.lo+s.hi)*.5;float R=min(z.x,z.y)*.42,l=length(p-c);h=max(h,(.28+am*a)*smoothstep(R,R-.004,l)-.14*smoothstep(R*.62,R*.62-.004,l)+.1*smoothstep(R*.25,R*.25-.004,l));}
   else if(t<.80){h=mix(h,.06,smoothstep(.004,.008,d));}}
  h+=.03*(mic-.5);r=.5+.4*(mic-.5)+.2*(big-.5)+.2*(.4-h);}
 else if(L==2){float w=abs(sin(p.y*3.14159*24.+.4*sin(p.x*6.28318*3.)));h=.25+.6*pow(w,.45)+.05*(mic-.5);r=.5+.3*(mic-.5)+.3*(.5-w);}
 else if(L==3){float n=fbmT(p*6.,vec2(6.),5);float f=fbmT(vec2(p.x*5.+n*1.6,p.y*46.+n*5.),vec2(5.,46.),4);vec3 w=worT(p*26.,vec2(26.));float pit=smoothstep(.16,.05,w.x)*step(.62,w.z);float cr=smoothstep(.90,1.,ridT(p*5.+n,vec2(5.),4)*1.18);
  h=.42+.32*(n-.5)*1.6+.24*(f-.5)-.30*pit-.42*cr+.03*(mic-.5);r=.48+.45*(f-.5)+.3*pit+.4*cr;}
 else if(L==4){float n=fbmT(p*7.,vec2(7.),5);float g=0.;for(int k=0;k<3;k++){float S=k==0?30.:k==1?52.:90.;vec2 q=p*S+float(k)*3.7;vec3 w=worT(q+vec2(fbmT(p*20.,vec2(20.),2)-.5)*2.,vec2(S));g+=(1.-w.x)*(1.-w.x)*(k==0?.5:k==1?.32:.2)*(.6+.6*w.z);}
  h=.12+.62*g+.26*(n-.5);r=.62+.3*(mic-.5)-.2*g;}
 else if(L==5){vec3 w=worT(p*18.,vec2(18.)),w2=worT(p*47.,vec2(47.));float n=fbmT(p*9.,vec2(9.),6);h=.5+.5*(n-.5)-.26*smoothstep(.34,.0,w.x)*step(.45,w.z)-.14*smoothstep(.3,.0,w2.x)*step(.5,w2.z);r=.55+.9*(n-.5)+.2*(mic-.5);}
 else if(L==6){float g=0.;vec3 a=worT(p*46.,vec2(46.)),c=worT(p*92.+.5,vec2(92.));g=smoothstep(.62,.10,a.x)*(.45+.55*a.z)*.6+smoothstep(.6,.1,c.x)*(.4+.6*c.z)*.42;float n=fbmT(p*8.,vec2(8.),5);
  h=.22+.48*g+.24*(n-.5)+.05*(mic-.5);r=.60+.3*(n-.5)+.25*(mic-.5)-.12*g;}
 else{float s=smoothstep(.80,.86,vn(p*vec2(5.,260.),vec2(5.,260.)))*smoothstep(.55,.75,fbmT(p*5.+3.,vec2(5.),4))+smoothstep(.82,.88,vn(p*vec2(230.,4.),vec2(230.,4.)))*smoothstep(.58,.75,fbmT(p*6.+1.,vec2(6.),4));
  h=.5+.018*(mic-.5)+.03*(big-.5)-.05*s;r=.5+.18*(mic-.5)+.30*(big-.5)-.18*s;}
 o=vec4(clamp(h,0.,1.),clamp(r,0.,1.),0.,1.);}`;
export const DETAIL_N = `in vec2 uv;out vec4 o;uniform sampler2D uH;uniform float uL,uN;
void main(){float e=1./uN;float st[8]=float[8](5.5,7.,5.,5.,6.,5.,6.,2.6);int L=int(uL+.5);float s=st[L]*uN/1024.;
 float l=texture(uH,uv-vec2(e,0)).r,r=texture(uH,uv+vec2(e,0)).r,d=texture(uH,uv-vec2(0,e)).r,u=texture(uH,uv+vec2(0,e)).r;vec2 c=texture(uH,uv).rg;
 float b=0.,w=0.;for(int i=0;i<40;i++){float a=float(i)*2.39996,q=sqrt((float(i)+.5)/40.)*22.;b+=texture(uH,uv+vec2(cos(a),sin(a))*q*e*uN/1024.).r;w+=1.;}b/=w;
 vec2 n=vec2(l-r,d-u)*s;n/=sqrt(1.+dot(n,n));o=vec4(n*.5+.5,clamp(.5+(c.r-b)*1.5,0.,1.),c.g);}`;

export const ENV = `in vec2 uv;out vec4 o;uniform float uR;
vec3 dec(vec2 f){f=f*2.-1.;vec3 n=vec3(f,1.-abs(f.x)-abs(f.y));float t=max(-n.z,0.);n.xy+=mix(vec2(t),vec2(-t),step(0.,n.xy));return normalize(n);}
float bx(vec2 p,vec2 c,vec2 h,float s,float a){float ca=cos(a),sa=sin(a);p-=c;p=vec2(p.x*ca+p.y*sa,-p.x*sa+p.y*ca);vec2 d=abs(p)-h;return smoothstep(s,-s,max(d.x,d.y));}
vec3 pat(vec3 d){vec2 p=d.xy/(abs(d.z)*.75+.42);float up=smoothstep(-.12,.10,d.z);
 float k=bx(p,vec2(-.55,.62),vec2(.62,.17),.05,.45)*1.25+bx(p,vec2(-.30,1.16),vec2(.85,.045),.03,.30)*1.5+bx(p,vec2(.75,.30),vec2(.05,.55),.04,.2)*.55+bx(p,vec2(-1.25,-.1),vec2(.09,.5),.05,.1)*.7;
 float s=.16+.55*smoothstep(-.2,1.,d.z)+.5*exp(-pow(abs(d.z-.10)*7.,2.))+.25*smoothstep(.2,1.,d.y);
 float r=bx(p,vec2(.72,-.85),vec2(.75,.08),.05,.5)*1.5+bx(p,vec2(.15,-1.25),vec2(1.1,.06),.05,.12)*1.0+.6*exp(-pow((d.z+.28)*4.,2.))*(.5+.5*d.x);
 return vec3(k*up,s,r*smoothstep(-.6,.05,d.z)+(1.-up)*.25);}
void main(){vec3 n=dec(uv);if(uR<.02){o=vec4(pat(n),1.);return;}
 vec3 u=normalize(cross(abs(n.z)<.9?vec3(0,0,1):vec3(1,0,0),n)),v=cross(n,u),s=vec3(0);float w=0.,a=uR*uR;
 for(int i=0;i<256;i++){float x=(float(i)+.5)/256.,ph=float(i)*2.3999632,ct=sqrt((1.-x)/(1.+(a*a-1.)*x)),st=sqrt(1.-ct*ct);vec3 h=u*cos(ph)*st+v*sin(ph)*st+n*ct,l=reflect(-n,h);float nl=dot(n,l);if(nl>0.){s+=pat(l)*nl;w+=nl;}}
 o=vec4(s/w,1.);}`;

// 8x8 flipbook of a ray-marched fireball: r heat, g opacity, b lighting
export const FIRE = NOISE + `in vec2 uv;out vec4 o;uniform float uSeed;
float den(vec3 p,float t,out float hot){float e=1.-pow(1.-t,2.6),r=mix(.26,.86,e);float l=length(p)/r;if(l>1.75){hot=0.;return 0.;}
 vec3 q=p*mix(3.6,2.1,e)+vec3(uSeed*13.7,uSeed*5.1,-t*1.3);vec3 w=vec3(vn3(q*1.1),vn3(q*1.1+31.),vn3(q*1.1+57.))-.5;float n=fbm3(q+w*1.5,5),b=1.-abs(fbm3(q*1.6+w+9.,4)*2.-1.);
 float d=1.-l+(n-.5)*1.9-(b)*.30;float hole=smoothstep(.25,1.,t)*(.55+.9*(n-.42));d-=hole*1.15;d=smoothstep(.0,.34,d);
 hot=clamp((1.12-t*1.18)*(1.35-l*.75)+(n-.5)*1.5*(.35+t),0.,1.6)*d;return d;}
void main(){vec2 g=uv*8.;vec2 c=floor(g);float t=(c.x+(7.-c.y)*8.)/64.;vec2 p=(fract(g)-.5)*2.12;float T=1.,H=0.,B=0.;const int N=36;float ds=2./float(N);float j=h12(gl_FragCoord.xy);
 for(int i=0;i<N;i++){float z=1.-(float(i)+j)*ds;float hh;vec3 q=vec3(p,z);float d=den(q,t,hh);if(d>.004){float ld=0.,x;for(int k=1;k<=3;k++)ld+=den(q+normalize(vec3(-.5,.6,.65))*.17*float(k),t,x);float a=1.-exp(-d*ds*8.5);H+=T*a*hh*1.05;B+=T*a*exp(-ld*.85);T*=1.-a;if(T<.01)break;}}
 float e=smoothstep(1.06,.86,max(abs(p.x),abs(p.y)));o=vec4(clamp(H*.8,0.,1.),(1.-T)*e,B,1.)*vec4(e,1.,e,1.);}`;

// planet surface: r clouds, g land height, b fissure glow, a fine detail
export const PLANET = NOISE + `in vec2 uv;out vec4 o;void main(){vec2 p=uv*vec2(8.,8.),P=vec2(8.);vec2 w=vec2(fbmT(p,P,5),fbmT(p+vec2(3.,5.),P,5));
 float land=fbmT(p+floor(w*0.)+w*1.4,P,7);vec2 w2=vec2(fbmT(p*2.+w*2.4,P*2.,5),fbmT(p*2.+vec2(7.,2.)-w*2.,P*2.,5));float cl=fbmT(p*2.+w2*2.6,P*2.,7);cl=smoothstep(.44,.80,cl+.12*(fbmT(p*.5+1.,P*.5,3)-.5)*2.);
 float f=ridT(p*2.+w*2.,P*2.,6);float fis=smoothstep(.72,.98,f)*smoothstep(.56,.42,land);o=vec4(cl,land,fis,fbmT(p*16.,P*16.,4));}`;
// star field and nebula: rgb
export const NEBULA = NOISE + `in vec2 uv;out vec4 o;void main(){vec2 p=uv*4.,P=vec2(4.);vec2 w=vec2(fbmT(p,P,7),fbmT(p+vec2(2.,1.),P,7));float a=fbmT(p+w*2.2,P,8),b=fbmT(p+w*1.5+vec2(1.,2.),P,8),d=ridT(p*2.+w*3.,P*2.,7);
 float m=pow(smoothstep(.36,.88,a),1.6),n=pow(smoothstep(.44,.90,b),2.2);vec3 c=vec3(.030,.085,.26)*m*1.5+vec3(.30,.050,.20)*n*1.25+vec3(.10,.26,.34)*pow(m*n,1.3)*2.6+vec3(.55,.20,.10)*pow(smoothstep(.50,.95,a*b*2.3),3.)*.9;c*=.25+.75*smoothstep(.95,.35,d);c=c*.42*vec3(.92,.95,1.25)+vec3(.0040,.0065,.015);
 vec3 s=vec3(0);for(int k=0;k<4;k++){float S=pow(2.,float(k))*64.;vec2 q=uv*S,i=floor(q),f=fract(q)-.5;vec2 r=h22(i+float(k)*37.);float t=h12(i+float(k)*91.);float br=pow(t,30.-float(k)*5.)*(k==0?7.:3.2);float l=length(f-(r-.5)*.8);vec3 tc=mix(vec3(1.,.70,.42),vec3(.60,.76,1.),h12(i+5.));s+=tc*br*(exp(-l*l*(k==0?900.:260.))+(k==0?.05:.02)*exp(-l*18.));}
 o=vec4(c+s*(.55+m),1.);}`;
// 256 x 256 blue-ish noise and general purpose tileable noise
export const NOISETEX = NOISE + `in vec2 uv;out vec4 o;void main(){vec2 p=uv;o=vec4(fbmT(p*8.,vec2(8.),6),fbmT(p*16.+3.,vec2(16.),5),ridT(p*8.+2.,vec2(8.),5),worT(p*16.,vec2(16.)).x);}`;
