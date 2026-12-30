import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EVIDENCE, Y1, Y2 } from './measurements.js';
import { build, carveAll, surroundings } from './model.js';
import { shared } from './materials.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600;
const nextFrame = () => new Promise(r => setTimeout(r, 0));

const state = { split: .5, goal: .5, ev: 0, evGoal: 0, hour: 9, roof: 'cone', fly: null };
let dirty = true, stale = { today: true, orig: true };

function progress(f, text) {
  $('bar').style.width = `${Math.round(f * 100)}%`;
  if (text) $('step').textContent = text;
}

// ---- Scene ----

const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.setScissorTest(true);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbcd0de, 60, 260);
const camera = new THREE.PerspectiveCamera(50, 1, .1, 900);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: !calm, dampingFactor: .08, minDistance: 1.5, maxDistance: 57, maxPolarAngle: 1.56, zoomSpeed: .8 });
controls.addEventListener('change', () => { dirty = true; });
controls.addEventListener('start', () => { state.fly = null; });

const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { sun: { value: new THREE.Vector3(0, 1, 0) }, warm: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: /* glsl */`
    varying vec3 d; uniform vec3 sun; uniform float warm;
    float h(vec2 p){p=fract(p*vec2(.1031,.103)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){
      vec3 v=normalize(d); float y=max(v.y,0.);
      vec3 c=mix(mix(vec3(.56,.70,.82),vec3(.95,.62,.36),warm),mix(vec3(.075,.21,.47),vec3(.12,.18,.36),warm),pow(y,.48));
      vec2 q=v.xz/(y+.16)*1.5; float s=0.,a=.5; for(int i=0;i<5;i++){s+=a*n(q);q=q*2.1+3.7;a*=.5;}
      float cloud=smoothstep(.52,.78,s)*smoothstep(.02,.22,y);
      c=mix(c,mix(vec3(.95),vec3(1.,.80,.62),warm),cloud*.82);
      float g=max(dot(v,sun),0.); c+=vec3(1.,.85,.62)*(pow(g,900.)*6.+pow(g,14.)*.16);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
sky.renderOrder = -1;
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xcfe0f2, 0x8a6a45, 1);
scene.add(hemi);
const suns = {};
for (const k of ['today', 'orig']) {
  const l = new THREE.DirectionalLight(0xffffff, 3);
  l.castShadow = true;
  l.shadow.mapSize.setScalar(small ? 2048 : 4096);
  Object.assign(l.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 10, far: 130 });
  l.shadow.normalBias = .035; l.shadow.bias = -.0003;
  scene.add(l, l.target);
  suns[k] = l;
}
// Lamplight inside the finished building. Kept in the scene for both views, but dark in the ruin.
const lampLights = [0, 90, 180, 270].map(a => {
  const l = new THREE.PointLight(0xffb066, 0, 14, 1.7), t = a * Math.PI / 180;
  l.position.set(Math.sin(t) * 7.7, Y2 + 2.1, -Math.cos(t) * 7.7);
  scene.add(l);
  return l;
});

function setSun(hour) {
  state.hour = hour;
  const lat = .1387, dec = -.14, H = (hour - 12) * Math.PI / 12;
  const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const dir = new THREE.Vector3(-Math.cos(dec) * Math.sin(H), up, -(Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(H))).normalize();
  const t = THREE.MathUtils.smoothstep(dir.y, .02, .42), warm = 1 - THREE.MathUtils.smoothstep(dir.y, .08, .5);
  const color = new THREE.Color(1, .60, .33).lerp(new THREE.Color(1, .95, .86), t);
  for (const l of Object.values(suns)) {
    l.position.copy(dir).multiplyScalar(70);
    l.color.copy(color);
    l.intensity = 1.1 + 2.7 * t;
  }
  hemi.intensity = .62 + .5 * t;
  scene.fog.color.setRGB(.56, .70, .82).lerp(new THREE.Color(.95, .62, .36), warm * .8);
  sky.material.uniforms.sun.value.copy(dir);
  sky.material.uniforms.warm.value = warm;
  renderer.toneMappingExposure = .95;
  const h = Math.floor(hour), m = Math.round((hour - h) * 60);
  $('clock').textContent = `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  $('hour').setAttribute('aria-valuetext', $('clock').textContent);
  stale = { today: true, orig: true };
  dirty = true;
}

// ---- Camera ----

const VIEWS = {
  Whole: [[18.5, 13, -29.5], [0, 4.2, -2.2]],
  'North porch': [[.6, 1.75, -31.5], [0, 3.7, -12]],
  'East stairs': [[19.5, Y1 + 1.45, .55], [14.2, Y1 + 1, 0]],
  Inside: [[.8, Y2 + 1.6, -9.6], [-.15, Y2 + 1.95, 0]],
  Friezes: [[12.6, Y1 + 1.25, -9.4], [8.7, Y1 + 1.5, -8.7]],
  Above: [[1, 44, -9], [0, 1, -1.5]],
};

function pose(name) {
  const [p, t] = VIEWS[name].map(v => new THREE.Vector3(...v));
  // Step back on tall screens so that everything stays in view.
  if (camera.aspect < 1.1 && ['Whole', 'Above', 'East stairs'].includes(name)) p.sub(t).multiplyScalar(Math.min(1.6, 1.1 / camera.aspect)).add(t);
  return [p, t];
}

function go(name, instant) {
  const [p, t] = pose(name);
  document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', b.textContent === name));
  if (instant || calm) {
    camera.position.copy(p); controls.target.copy(t); controls.update(); dirty = true;
  } else state.fly = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p, t1: t };
}

// ---- Drawing ----

let models;
function show(which) {
  for (const k of ['today', 'orig']) { models[k].group.visible = k === which; suns[k].visible = k === which; }
  const lit = which === 'orig' && state.roof !== 'open' ? 20 : 0;
  lampLights.forEach(l => { l.intensity = lit; });
  shared.uRoof.value = lit ? 1 : 0;
}

// Figures near the camera are drawn in full detail, the rest in a lighter version.
function detail(which) {
  for (const { near, far, ball, reach } of models[which].figures) {
    const close = camera.position.distanceTo(ball.center) - ball.radius < reach;
    near.forEach(m => { m.visible = close; });
    far.forEach(m => { m.visible = !close; });
  }
}

function pass(which, x, width) {
  if (width <= 0) return;
  show(which);
  detail(which);
  renderer.setScissor(x, 0, width, innerHeight);
  renderer.shadowMap.needsUpdate = stale[which];
  stale[which] = false;
  renderer.render(scene, camera);
}

function draw() {
  const x = Math.round(state.split * innerWidth);
  pass('today', 0, x);
  pass('orig', x, innerWidth - x);
  dirty = false;
}

function placeDivider() {
  const s = state.split, comparing = s > .001 && s < .999;
  $('divider').hidden = !comparing;
  $('divider').style.left = `${s * 100}%`;
  $('handle').setAttribute('aria-valuenow', Math.round(s * 100));
  $('roofs').style.visibility = s > .999 ? 'hidden' : 'visible';
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0);
  last = now;
  const ease = (a, b, k) => Math.abs(b - a) < .0015 || calm ? b : a + (b - a) * (1 - Math.exp(-dt * k));
  if (state.split !== state.goal) { state.split = ease(state.split, state.goal, 7); placeDivider(); dirty = true; }
  if (state.ev !== state.evGoal) { state.ev = shared.uEv.value = ease(state.ev, state.evGoal, 8); dirty = true; }
  if (state.fly) {
    const f = state.fly;
    f.t = Math.min(1, f.t + dt / 1.5);
    const e = f.t * f.t * (3 - 2 * f.t);
    camera.position.lerpVectors(f.p0, f.p, e);
    controls.target.lerpVectors(f.t0, f.t1, e);
    if (f.t === 1) state.fly = null;
    dirty = true;
  }
  controls.update();
  if (dirty) draw();
}

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // Centre the building in the space above the controls.
  camera.setViewOffset(innerWidth, innerHeight, 0, $('panel').offsetHeight / 2, innerWidth, innerHeight);
  camera.updateProjectionMatrix();
  dirty = true;
}

// ---- Controls ----

function setMode(goal) {
  state.goal = goal;
  document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.split) === goal));
}

function setRoof(kind) {
  state.roof = kind;
  for (const [k, g] of Object.entries(models.orig.roofs)) g.visible = k === kind;
  document.querySelectorAll('#roofs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.roof === kind));
  stale.orig = true;
  dirty = true;
}

function wire() {
  $('views').append(...Object.keys(VIEWS).map(name => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = name; b.onclick = () => go(name);
    return b;
  }));
  $('legend').append(...Object.values(EVIDENCE).map(({ color, label }) => {
    const li = document.createElement('li'), dot = document.createElement('i');
    dot.style.background = color;
    li.append(dot, label);
    return li;
  }));
  document.querySelectorAll('#modes button').forEach(b => { b.onclick = () => setMode(Number(b.dataset.split)); });
  document.querySelectorAll('#roofs button').forEach(b => { b.onclick = () => setRoof(b.dataset.roof); });
  $('hour').oninput = e => setSun(Number(e.target.value));
  $('evidence').onclick = () => {
    state.evGoal = state.evGoal ? 0 : 1;
    $('evidence').setAttribute('aria-pressed', !!state.evGoal);
    $('legend').hidden = !state.evGoal;
  };
  const drag = x => {
    state.split = state.goal = Math.min(.985, Math.max(.015, x / innerWidth));
    document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.split === '.5'));
    placeDivider();
    dirty = true;
  };
  const h = $('handle');
  h.onpointerdown = e => { h.setPointerCapture(e.pointerId); e.preventDefault(); h.focus(); };
  h.onpointermove = e => { if (h.hasPointerCapture(e.pointerId)) drag(e.clientX); };
  h.onkeydown = e => {
    const d = { ArrowLeft: -.03, ArrowRight: .03 }[e.key];
    if (d) { drag((state.split + d) * innerWidth); e.preventDefault(); }
  };
  addEventListener('resize', resize);
}

async function start() {
  progress(.05, 'Carving the figures');
  await carveAll(f => { progress(.05 + f * .6); return nextFrame(); }, small ? 1.4 : 1);
  progress(.68, 'Laying the stone and brick'); await nextFrame();
  models = { today: build('today') };
  progress(.8, 'Raising the original'); await nextFrame();
  models.orig = build('orig');
  scene.add(models.today.group, models.orig.group);
  progress(.92, 'Planting the trees'); await nextFrame();
  scene.add(surroundings());
  wire();
  resize();
  setRoof('cone');
  setSun(9);
  setMode(.5);
  placeDivider();
  go('Whole', true);
  progress(1, 'Ready'); await nextFrame();
  draw();
  document.body.classList.add('ready');
  requestAnimationFrame(frame);
  window.vatadage = { camera, controls, state, renderer, models, go, setMode, setRoof, setSun, draw, scene };
}

start().catch(err => {
  console.error(err);
  $('step').textContent = 'The 3D view could not start. It needs a browser with WebGL 2 turned on.';
});
