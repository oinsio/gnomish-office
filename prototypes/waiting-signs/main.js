// Одноразовый макет. Зона ожидания цеха: ковёр, светящиеся кубы задач и знаки причины над ними.
// Параметры адреса для снимков: theme=light|dark, mode=face|spin, cam=all|top|row, panel=0, still=<секунды>.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeSign } from './signs.js';

const query = new URLSearchParams(location.search);
const state = { theme: query.get('theme') || 'light', mode: query.get('mode') || 'face', cam: query.get('cam') || 'all' };
const still = query.has('still') ? Number(query.get('still')) : null;
if (query.get('panel') === '0') document.getElementById('reader').hidden = true;

// Цвета взяты на глаз из макета цеха: светлая и тёмная тема.
const THEMES = {
  light: { background: '#dfe9f2', floor: '#d9b48a', plank: '#c39a6e', base: '#b98f6a', carpet: '#35507c', trim: '#c98b3c', air: 1.6, sun: 2.4, lamp: .5, halo: .3, emit: .45 },
  dark: { background: '#0a1424', floor: '#3a3550', plank: '#2c2940', base: '#4a3040', carpet: '#1c2a4e', trim: '#8a6230', air: .75, sun: 1.1, lamp: 1, halo: .75, emit: 1 },
};
const COLORS = ['#ff7a2f', '#4fb3bf', '#f2c14e', '#d95d8b', '#8fc065', '#9d8df1'];
const FONT = '"Yanone Kaffeesatz",sans-serif';
const STEP = 1.6, BACK = -3.5, FRONT = 1.5, MID = -.9, SIGN_Y = 1.6;

// Задние три куба показывают выбранные знаки, передний ряд сравнивает варианты контрольной точки.
const ROWS = [
  { z: BACK, step: 2.3, items: [
    { n: 155, kind: 'question', name: 'Эскалация', note: 'у гнома вопрос' },
    { n: 141, kind: 'exclamation', name: 'Сбой окружения', note: 'восклицательный знак' },
    { n: 188, kind: 'unknown', name: 'Причина неизвестна', note: 'многоточие' },
  ] },
  { z: FRONT, step: STEP, title: 'Контрольная точка: варианты', items: [
    { n: 163, kind: 'flag', name: '(а) флажок' },
    { n: 164, kind: 'eye', name: '(б) глаз' },
    { n: 166, kind: 'pause', name: '(в) пауза' },
    { n: 170, kind: 'stamp', name: '(г) печать с галочкой' },
    { n: 172, kind: 'barrier', name: '(д) шлагбаум' },
    { n: 175, kind: 'magnifier', name: '(е) лупа' },
    { n: 177, kind: 'valve', name: '(ж) вентиль', note: 'мой вариант' },
  ] },
];

const el = document.getElementById('view'), tags = document.getElementById('tags');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
el.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .35;
const air = new THREE.HemisphereLight('#fff1de', '#6a5a78', 1.35);
const sun = new THREE.DirectionalLight('#ffe2b8', 2.4);
sun.position.set(4, 14, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 40 });
const lamps = [-5, 5].map(x => { const l = new THREE.PointLight('#ffa25c', 9, 12, 1.7); l.position.set(x, 3, -2.5); return l; });
scene.add(air, sun, ...lamps);

const camera = new THREE.PerspectiveCamera(38, 1, .1, 100);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2 - .05;
const CAMS = { all: [[0, 8.6, 12.8], [0, .3, -.6]], top: [[0, 16.5, 7.4], [0, 0, -.7]], row: [[0, 5.6, 8.6], [0, .6, FRONT - .3]] };

// Пол из досок, основание и ковёр зоны ожидания с латунной каймой.
const std = c => new THREE.MeshStandardMaterial({ color: c, roughness: .9 });
const floorMat = std('#fff'), plankMat = std('#fff'), baseMat = std('#fff'), carpetMat = std('#fff'), trimMat = new THREE.MeshStandardMaterial({ roughness: .45, metalness: .6 });
const W = 15.5, D = 11;
const base = new THREE.Mesh(new THREE.BoxGeometry(W + .6, .7, D + .6), baseMat);
base.position.set(0, -.36, MID);
const floor = new THREE.Mesh(new THREE.BoxGeometry(W, .04, D), floorMat);
floor.position.z = MID;
floor.receiveShadow = base.receiveShadow = true;
scene.add(base, floor);
for (let x = -W / 2 + 1; x < W / 2; x += 1) {
  const gap = new THREE.Mesh(new THREE.BoxGeometry(.04, .042, D), plankMat);
  gap.position.set(x, 0, MID);
  scene.add(gap);
}
const trim = new THREE.Mesh(new THREE.BoxGeometry(13.3, .05, 8.3), trimMat);
const carpet = new THREE.Mesh(new THREE.BoxGeometry(13, .06, 8), carpetMat);
trim.position.set(0, .02, MID);
carpet.position.set(0, .025, MID);
trim.receiveShadow = carpet.receiveShadow = true;
scene.add(trim, carpet);

/** Грань куба: цвет задачи светится из середины, поверх стоит номер. */
function face(color, n) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d'), g = c.createRadialGradient(128, 128, 10, 128, 128, 180);
  g.addColorStop(0, '#fff6dc');
  g.addColorStop(.45, color);
  g.addColorStop(1, color);
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  c.font = '700 150px ' + FONT;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 10;
  c.strokeStyle = '#fff4e2';
  c.strokeText(n, 128, 140);
  c.fillStyle = '#241832';
  c.fillText(n, 128, 140);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Светящийся куб задачи с номером на гранях и латунной рамкой по рёбрам. */
function makeCube(n, color) {
  const S = .62, g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(S, S, S), new THREE.MeshBasicMaterial({ map: face(color, n), toneMapped: false }));
  body.position.y = S / 2 + .06;
  body.castShadow = true;
  g.add(body);
  const brass = new THREE.MeshStandardMaterial({ color: '#c98b3c', metalness: .7, roughness: .35 }), h = S / 2, r = .035;
  for (const axis of ['x', 'y', 'z']) for (const a of [-h, h]) for (const b of [-h, h]) {
    const size = { x: r, y: r, z: r }; size[axis] = S + r;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), brass), [u, v] = ['x', 'y', 'z'].filter(k => k !== axis);
    edge.position[u] = a; edge.position[v] = b;
    body.add(edge);
  }
  const light = new THREE.PointLight(color, 1.2, 2.2, 2);
  light.position.y = .5;
  g.add(light);
  return g;
}

const signs = [], labels = [];
function tag(html, cls, x, y, z) {
  const d = document.createElement('div');
  d.innerHTML = html;
  if (cls) d.className = cls;
  tags.append(d);
  labels.push({ d, p: new THREE.Vector3(x, y, z) });
}
ROWS.forEach(row => {
  const x0 = -(row.items.length - 1) / 2 * row.step;
  if (row.title) tag(row.title, 'row', 0, .05, row.z + 1.8);
  row.items.forEach((it, i) => {
    const x = x0 + i * row.step, cube = makeCube(it.n, COLORS[it.n % COLORS.length]), sign = makeSign(it.kind);
    cube.position.set(x, 0, row.z);
    sign.root.position.set(x, SIGN_Y, row.z);
    scene.add(cube, sign.root);
    signs.push({ ...sign, phase: i * 1.7 + row.z, y: SIGN_Y });
    tag(it.name + (it.note ? `<small>${it.note}</small>` : ''), '', x, .05, row.z + .7);
  });
});

function applyTheme() {
  const t = THEMES[state.theme];
  document.documentElement.dataset.theme = state.theme;
  scene.background.set(t.background);
  floorMat.color.set(t.floor); plankMat.color.set(t.plank); baseMat.color.set(t.base); carpetMat.color.set(t.carpet); trimMat.color.set(t.trim);
  air.intensity = t.air; sun.intensity = t.sun; lamps.forEach(l => l.intensity = 9 * t.lamp);
}
function applyCam() {
  const [p, look] = CAMS[state.cam];
  camera.position.set(...p);
  controls.target.set(...look);
  controls.update();
}
function pressed() {
  for (const [id, key] of [['themes', 'theme'], ['modes', 'mode'], ['cams', 'cam']])
    for (const b of document.getElementById(id).children) b.setAttribute('aria-pressed', b.dataset.v === state[key]);
}
for (const [id, key, after] of [['themes', 'theme', applyTheme], ['modes', 'mode', () => {}], ['cams', 'cam', applyCam]])
  document.getElementById(id).onclick = e => { if (e.target.dataset.v) { state[key] = e.target.dataset.v; after(); pressed(); } };

function resize() {
  const w = el.clientWidth, h = el.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

const clock = new THREE.Clock(), v = new THREE.Vector3();
function frame() {
  const t = still ?? clock.getElapsedTime(), { halo: haloBase, emit } = THEMES[state.theme];
  controls.update();
  for (const s of signs) {
    s.root.position.y = s.y + Math.sin(t * 1.6 + s.phase) * .06;
    const pulse = .5 + .5 * Math.sin(t * 3 + s.phase);
    s.lit.emissiveIntensity = emit * (.75 + .5 * pulse);
    s.aura.material.opacity = haloBase * (.6 + .4 * pulse);
    if (state.mode === 'face') s.body.quaternion.copy(camera.quaternion);
    else s.body.rotation.set(0, t * .8 + s.phase, 0);
  }
  renderer.render(scene, camera);
  const w = el.clientWidth, h = el.clientHeight;
  for (const { d, p } of labels) {
    v.copy(p).project(camera);
    d.style.transform = `translate(-50%,0) translate(${(v.x + 1) / 2 * w}px,${(1 - v.y) / 2 * h}px)`;
  }
  requestAnimationFrame(frame);
}

applyTheme(); resize(); applyCam(); pressed();
document.fonts.ready.then(() => { document.body.dataset.ready = '1'; });
frame();
