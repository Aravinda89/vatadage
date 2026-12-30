// Surfaces are computed from position, so stone, brick and tile need no photo textures.
import * as THREE from 'three';
import { EVIDENCE } from './measurements.js';
import { flowerPanel, leaves, moonstone, mural } from './textures.js';

export const shared = { uEv: { value: 0 }, uRoof: { value: 0 } };

const NOISE = /* glsl */`
varying vec3 vP; varying vec3 vG; varying vec2 vC;
uniform float uAge, uEv, uRoof; uniform vec3 uEvCol;
float gH, gR;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h21(vec2 p){return h31(vec3(p,7.3));}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);
  return mix(mix(mix(h31(i),h31(i+e.yxx),f.x),mix(h31(i+e.xyx),h31(i+e.yyx),f.x),f.y),
             mix(mix(h31(i+e.xxy),h31(i+e.yxy),f.x),mix(h31(i+e.xyy),h31(i+e.yyy),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
`;

const STONE = /* glsl */`
float grime(vec3 p, vec3 N, float mid){
  float streak=fbm(vec3(p.x*2.2,p.y*.4,p.z*2.2)+3.);
  float spot=n3(p*14.)*.12;
  return smoothstep(.47,.70,mid*.42+streak*.5+spot-.04+smoothstep(.25,.9,N.y)*.20)*uAge;}
vec3 stone(vec3 p, vec3 N){
  float big=fbm(p*.7), mid=fbm(p*2.6+9.), fine=n3(p*38.);
  vec3 old=mix(vec3(.30,.265,.215),vec3(.57,.43,.235),smoothstep(.36,.6,big));
  vec3 c=mix(vec3(.55,.405,.245),old,.12+.88*uAge)*(.80+.42*mid)*(.93+.14*fine);
  c=mix(c,vec3(.052,.046,.039),grime(p,N,mid)*.82);
  gH=(mid*.02+fine*.003)*mix(.3,1.,uAge); gR=.93; return c;}
`;

const SURF = {
  stone: `vec3 surf(vec3 p, vec3 N){return stone(p,N);}`,

  relief: `vec3 surf(vec3 p, vec3 N){vec3 c=stone(p,N);gH*=.5;return c;}`,

  // Figures from sculpt.js. vC.x is how open the spot is, vC.y how sharp an edge it sits on.
  carved: `vec3 surf(vec3 p, vec3 N){
    vec3 c=stone(p,N); gH*=.28;
    float open_=smoothstep(.05,.95,vC.x);
    c=mix(c*mix(vec3(.62),vec3(.44,.41,.37),uAge),c*1.06,open_);
    return mix(c,mix(c,vec3(.60,.49,.34),.5),smoothstep(.25,.8,vC.y)*open_*uAge*.55);}`,

  brick: `vec3 surf(vec3 p, vec3 N){
    float r=length(p.xz), a=atan(p.x,p.z); vec2 e=normalize(p.xz+1e-5);
    float out_=dot(N.xz,e);
    vec2 q=abs(N.y)>.7?vec2(a*r,r):vec2(abs(out_)>.6?a*r:r,p.y);
    float ch=abs(N.y)>.7?.15:.058, bl=.27;
    float row=floor(q.y/ch); q.x+=mod(row,2.)*bl*.5+h21(vec2(row,3.))*.05;
    float col=floor(q.x/bl); vec2 f=vec2(fract(q.x/bl)*bl,fract(q.y/ch)*ch);
    float d=min(min(f.x,bl-f.x),min(f.y,ch-f.y));
    float w=max(fwidth(q.x),fwidth(q.y)), far=smoothstep(.012,.05,w);
    float brick=mix(smoothstep(.003,.009+w,d),.82,far);
    float id=h21(vec2(col,row)), mid=fbm(p*1.7), big=fbm(p*.55+4.);
    vec3 b=mix(vec3(.155,.066,.044),vec3(.36,.142,.086),mix(id,.5,far*.7));
    b=mix(b,vec3(.135,.092,.068),smoothstep(.42,.68,mid));
    vec3 c=mix(vec3(.105,.080,.062),b,brick)*(.75+.5*mid)*(.86+.28*n3(p*31.));
    float black=smoothstep(.46,.72,fbm(vec3(p.x*1.6,p.y*.5,p.z*1.6))*.75+smoothstep(4.6,6.7,p.y)*.30+max(N.y,0.)*.26);
    c=mix(c,vec3(.030,.025,.022),black*.85*uAge);
    float patch_=smoothstep(.60,.64,fbm(p*.9+21.)+(out_<-.6?.13:-.045));
    c=mix(c,vec3(.36,.30,.235)*(.55+.8*mid),patch_*uAge*(1.-black*.7)*step(abs(N.y),.6)*step(6.6,r));
    gH=brick*.0045*(1.-far)*(1.-patch_*.85)+mid*.02+n3(p*40.)*.002; gR=.95; return c;}`,

  paving: `vec2 hv(vec2 p){return vec2(h21(p),h21(p+31.7));}
  vec3 surf(vec3 p, vec3 N){
    vec2 q=p.xz*.92, i=floor(q); float d1=9.,d2=9.,id=0.;
    for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=i+vec2(x,y),o=g+.5+(hv(g)-.5)*.72;
      vec2 v=abs(q-o); float d=max(v.x,v.y)*.6+length(v)*.4; if(d<d1){d2=d1;d1=d;id=h21(g+5.);}else if(d<d2)d2=d;}
    float w=fwidth(q.x)+fwidth(q.y), gap=smoothstep(.006,.024+w,d2-d1);
    vec3 c=stone(p,vec3(0.,.35,0.))*(.76+.42*id);
    vec3 joint=mix(vec3(.30,.225,.14),mix(vec3(.115,.092,.064),vec3(.095,.115,.036),smoothstep(.52,.62,fbm(p*1.4))),uAge);
    c=mix(joint,c,gap); gH+=gap*.007; return c;}`,

  plaster: `vec3 surf(vec3 p, vec3 N){
    float mid=fbm(p*1.3); vec3 c=vec3(.80,.715,.565)*(.86+.24*mid);
    gH=mid*.012; gR=.88; return c;}`,

  mural: `vec3 surf(vec3 p, vec3 N){float m=fbm(p*2.);gH=m*.006;gR=.85;return vec3(.72+.4*m);}`,

  tiles: `vec3 surf(vec3 p, vec3 N){
    float r=length(p.xz), sl=length(vec2(N.y,length(N.xz)));
    float rh=.17, row=floor(p.y/(rh*max(length(N.xz),.25))+.5*0.), fy=fract(p.y/(rh*max(length(N.xz),.25)));
    float cot=N.y/max(length(N.xz),.05), rq=max(r+(fy-.5)*rh*N.y,.05);
    float n=max(6.,floor(6.2832*rq/.17)), u=atan(p.x,p.z)/6.2832*n+mod(row,2.)*.5;
    float fx=fract(u), id=h21(vec2(floor(u),row));
    float w=max(fwidth(p.y)/rh,fwidth(r)/rh), far=smoothstep(.18,.7,w);
    float edge=mix(smoothstep(0.,.10,min(fx,1.-fx))*smoothstep(0.,.16,fy),.8,far);
    vec3 c=mix(vec3(.25,.062,.024),vec3(.43,.125,.047),mix(id,.5,far*.7))*(.42+.62*edge)*(.8+.4*fbm(p*.8));
    gH=((1.-fy)*.02+edge*.008)*(1.-far); gR=.85; return c;}`,

  wood: `vec3 surf(vec3 p, vec3 N){float g=fbm(p*vec3(5.,5.,5.));gH=g*.006;gR=.7;
    return mix(vec3(.095,.042,.018),vec3(.21,.095,.040),g);}`,

  gold: `vec3 surf(vec3 p, vec3 N){gH=0.;gR=.32;return vec3(.80,.52,.16);}`,

  ground: `vec3 surf(vec3 p, vec3 N){
    float r=length(p.xz), m=fbm(p*.35), f=fbm(p*3.), t=n3(p*22.);
    vec3 grass=mix(vec3(.105,.150,.032),vec3(.215,.225,.065),m)*(.65+.7*f)*(.8+.4*t);
    vec3 sand=vec3(.47,.31,.165)*(.75+.5*f);
    float path_=smoothstep(3.2,1.4,abs(p.x)+m*2.)*step(p.z,0.);
    float s=clamp(smoothstep(23.,19.2,r+m*5.)+path_,0.,1.);
    gH=f*.03; gR=1.; return mix(grass,sand,s*.9);}`,

  leaf: `vec3 surf(vec3 p, vec3 N){float m=fbm(p*.5), f=n3(p*5.5);
    gH=0.; gR=1.; return mix(vec3(.040,.066,.016),vec3(.165,.205,.050),m*.7+f*.4)*(.62+.45*N.y);}`,

  bark: `vec3 surf(vec3 p, vec3 N){float g=fbm(p*vec3(6.,1.2,6.));gH=g*.05;gR=1.;
    return mix(vec3(.06,.048,.036),vec3(.19,.155,.115),g);}`,
};

let maps;
function extras(kind) {
  maps ??= { panel: flowerPanel(), moon: moonstone(), mural: mural(), leaf: leaves() };
  if (kind === 'leaf') return { map: maps.leaf, alphaTest: .38 };
  if (kind === 'panel') return { map: maps.panel[1], normalMap: maps.panel[0] };
  if (kind === 'moon') return { map: maps.moon[1], normalMap: maps.moon[0] };
  if (kind === 'mural') return { map: maps.mural };
  return {};
}

const cache = new Map();

// key: "surface|evidence", for example "brick|place". age: 1 for today, 0 for new.
export function material(key, age) {
  const id = `${key}|${age}`;
  if (cache.has(id)) return cache.get(id);
  const [kind, ev = 'none'] = key.split('|');
  const surf = kind === 'panel' || kind === 'moon' ? 'relief' : kind;
  const m = new THREE.MeshStandardMaterial({
    ...extras(kind),
    metalness: kind === 'gold' ? .85 : 0,
    side: ['tiles', 'wood', 'leaf'].includes(kind) ? THREE.DoubleSide : THREE.FrontSide,
  });
  const uniforms = {
    uAge: { value: age },
    uRoof: age ? { value: 0 } : shared.uRoof,
    uEv: ev === 'none' ? { value: 0 } : shared.uEv,
    uEvCol: { value: new THREE.Color(EVIDENCE[ev]?.color ?? '#888') },
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vG; varying vec2 vC;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp_=vec4(transformed,1.); vec3 wn_=objectNormal;
        #ifdef USE_INSTANCING
        wp_=instanceMatrix*wp_; wn_=mat3(instanceMatrix)*wn_;
        #endif
        vP=(modelMatrix*wp_).xyz; vG=mat3(modelMatrix)*wn_; vC=uv;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}${STONE}${SURF[surf]}`)
      .replace('#include <color_fragment>', `
        vec3 tex_=diffuseColor.rgb, base_=surf(vP,normalize(vG))*tex_;
        float lum_=dot(base_,vec3(.3,.6,.1));
        diffuseColor.rgb=mix(base_,uEvCol*(.45+.9*sqrt(lum_)),uEv*.86);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
        { // Less sky light reaches the parts under the roof.
          float r_=length(vP.xz), in_=smoothstep(11.3,10.7,r_)*step(2.8,vP.y);
          float eave_=smoothstep(12.9,11.7,r_)*step(2.8,vP.y)*step(vP.y,5.75);
          irradiance*=1.-uRoof*max(in_*.52,eave_*.30); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${surf === 'leaf' ? 'normal=normalize(vNormal);' : ''}
        { vec3 px_=dFdx(-vViewPosition), py_=dFdy(-vViewPosition);
          vec3 r1_=cross(py_,normal), r2_=cross(normal,px_); float det_=dot(px_,r1_);
          vec3 g_=sign(det_)*(dFdx(gH)*r1_+dFdy(gH)*r2_);
          normal=normalize(abs(det_)*normal-g_*.9); }`);
  };
  m.customProgramCacheKey = () => surf;
  cache.set(id, m);
  return m;
}
