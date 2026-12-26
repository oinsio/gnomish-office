// Одноразовая проба скорости рисования. Строит цех по настоящему плану, ставит скелетных гномов и кубы
// и меряет кадры. Параметры в адресе: ?stages=10&limit=100&gnomes=50&shadows=static&anim=all&view=overview&seconds=10&sync=0
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

const q = new URLSearchParams(location.search);
const opt = {
  stages: Number(q.get("stages") ?? 10),
  limit: Number(q.get("limit") ?? 100),
  gnomes: Number(q.get("gnomes") ?? 50),
  waitingCubes: Number(q.get("waiting") ?? 50),
  benchCubes: Number(q.get("benchCubes") ?? 50),
  /** dynamic: гномы отбрасывают тень, тени каждый кадр; static: тени мебели один раз; none: теней нет. */
  shadows: q.get("shadows") ?? "static",
  /** all: движения у всех; visible: только у тех, кто в кадре; alternate: половина гномов через кадр; none. */
  anim: q.get("anim") ?? "all",
  view: q.get("view") ?? "overview",
  seconds: Number(q.get("seconds") ?? 10),
  warmup: Number(q.get("warmup") ?? 2),
  /** 1: после каждого кадра ждать, пока видеокарта дорисует (readPixels), чтобы видеть её время. */
  sync: q.get("sync") === "1",
};
const info = document.getElementById("info");
const setBase = "/src/scene/model-sets/gnomes/";

const plan = await (await fetch(`/plan.json?stages=${opt.stages}&limit=${opt.limit}`)).json();
const set = await (await fetch(`${setBase}set.json`)).json();
const loader = new GLTFLoader();
const load = (file) => loader.loadAsync(setBase + "models/" + file);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = opt.shadows !== "none";
renderer.shadowMap.autoUpdate = opt.shadows === "dynamic";
document.body.append(renderer.domElement);
const gl = renderer.getContext();
const dbg = gl.getExtension("WEBGL_debug_renderer_info");
const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#9cc7e6");
const { width: W, depth: D } = plan.plan.hall;

// Свет как в приложении: солнце с картой теней 4096, ровный свет, свет неба и четыре лампы.
const sun = new THREE.DirectionalLight("#fff1d6", 2.2);
const radius = Math.hypot(W, D) / 2 + 3;
sun.position.set(-0.45, 0.8, 0.4).setLength(2 * radius);
sun.castShadow = opt.shadows !== "none";
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, far: 4 * radius });
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, new THREE.AmbientLight("#ffffff", 0.9), new THREE.HemisphereLight("#bfdcff", "#6b5a45", 0.6));
for (const a of [plan.plan.checkersArea, plan.plan.restArea, plan.plan.waitingArea, { x: 0, z: 0 }]) {
  const lamp = new THREE.PointLight("#ffa25c", 1.2, 13, 1.7);
  lamp.position.set(a.x, 3.6, a.z);
  scene.add(lamp);
}

// Мебель, пол и стены настоящими моделями набора, копиями через InstancedMesh, как в приложении.
const placements = [
  ...plan.plan.furniture,
  ...plan.plan.floor,
  ...Object.values(plan.plan.walls).flat(),
  plan.plan.signPlace,
];
const byRole = Object.groupBy(placements, (p) => p.role);
const up = new THREE.Vector3(0, 1, 0);
for (const [role, places] of Object.entries(byRole)) {
  const passport = set.props[role];
  if (!passport) continue;
  const model = (await load(passport.file)).scene;
  model.updateMatrixWorld(true);
  const scale = passport.scale ?? 1;
  model.traverse((part) => {
    if (!part.isMesh) return;
    const copies = new THREE.InstancedMesh(part.geometry, part.material, places.length);
    places.forEach((p, i) => {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, 0, p.z),
        new THREE.Quaternion().setFromAxisAngle(up, p.turn),
        new THREE.Vector3(scale, scale, scale),
      );
      copies.setMatrixAt(i, m.multiply(part.matrixWorld));
    });
    copies.castShadow = true;
    copies.receiveShadow = true;
    scene.add(copies);
  });
}

// Кубы: у каждого свой материал с номером, поэтому каждый куб рисуется отдельно.
const cubeGeometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
const colors = ["#e07a5f", "#3d85c6", "#81b29a", "#f2cc8f", "#9b72cf", "#6d6875"];
function numberedCube(n) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  x.fillStyle = colors[n % colors.length];
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = "#fff";
  x.font = "bold 56px sans-serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(String(100 + n), 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const cube = new THREE.Mesh(cubeGeometry, new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
  cube.castShadow = opt.shadows === "dynamic";
  cube.receiveShadow = true;
  return cube;
}
const benches = plan.plan.furniture.filter((p) => p.role === "workbench");
const pickEvenly = (list, count) => Array.from({ length: Math.min(count, list.length) }, (_, i) => list[Math.floor((i * list.length) / Math.min(count, list.length))]);
let cubeNo = 0;
for (const b of pickEvenly(benches, opt.benchCubes)) {
  const cube = numberedCube(cubeNo++);
  cube.position.set(b.x, 0.87 + 0.25, b.z);
  scene.add(cube);
}
// Ждущие кубы: на местах ожидания, остальные стопками по три рядом с зоной ожидания.
const sign = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  x.fillStyle = "#ffd54a";
  x.font = "bold 56px sans-serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText("?", 32, 34);
  const t = new THREE.CanvasTexture(c);
  return new THREE.MeshBasicMaterial({ map: t, transparent: true });
})();
const signGeometry = new THREE.PlaneGeometry(0.5, 0.5);
const wa = plan.plan.waitingArea;
for (let i = 0; i < opt.waitingCubes; i++) {
  const cube = numberedCube(cubeNo++);
  let at;
  if (i < plan.waitingCube.length) at = { ...plan.waitingCube[i], y: 0.25 };
  else {
    const k = i - plan.waitingCube.length;
    const stack = Math.floor(k / 3);
    at = { x: wa.x - wa.width / 2 - 0.5 - (stack % 2) * 0.7, z: wa.z - wa.depth / 2 + 0.5 + Math.floor(stack / 2) * 0.7, y: 0.25 + (k % 3) * 0.5 };
  }
  cube.position.set(at.x, at.y, at.z);
  scene.add(cube);
  const s = new THREE.Mesh(signGeometry, sign);
  s.position.set(at.x, at.y + 0.8, at.z);
  scene.add(s);
}

// Гномы: скелетная модель worker.glb, у каждого свой AnimationMixer и своё движение.
const gnomeFile = await load(set.actors.worker.file);
const workClips = ["Use_Item", "Interact", "1H_Melee_Attack_Chop", "Spellcasting", "Idle"]
  .map((name) => THREE.AnimationClip.findByName(gnomeFile.animations, name))
  .filter(Boolean);
const gnomes = [];
const spots = pickEvenly(plan.worker, opt.gnomes);
// Если гномов больше, чем мест работника, остальные стоят в зоне ожидания и проходах.
while (spots.length < opt.gnomes) spots.push({ x: (Math.random() - 0.5) * (W - 4), z: (Math.random() - 0.5) * (D - 4) });
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const spot of spots) {
  const body = cloneSkinned(gnomeFile.scene);
  body.position.set(spot.x, 0, spot.z);
  body.rotation.y = Math.PI;
  body.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = opt.shadows === "dynamic";
      m.receiveShadow = true;
    }
  });
  scene.add(body);
  const mixer = new THREE.AnimationMixer(body);
  const action = mixer.clipAction(workClips[Math.floor(random() * workClips.length)]);
  action.play();
  mixer.setTime(random() * 3);
  gnomes.push({ body, mixer, sphere: new THREE.Sphere(new THREE.Vector3(spot.x, 1.1, spot.z), 1.4) });
}
renderer.compile(scene, new THREE.PerspectiveCamera());

// Камера: обзор всего зала, как в приложении (угол 32°, сверху и спереди), или близко к первому участку.
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.5, 2000);
function overview() {
  const halfHeight = Math.tan((32 / 2 / 180) * Math.PI) * 0.92;
  const halfWidth = halfHeight * camera.aspect;
  const k = Math.SQRT1_2;
  const ds = [D / 2, -D / 2].flatMap((z) => [0, 4].flatMap((y) => [y * k + z * k + W / 2 / halfWidth, y * k + z * k + Math.abs(y * k - z * k) / halfHeight]));
  const d = Math.max(...ds);
  camera.position.set(0, k * d, k * d);
  camera.lookAt(0, 0, 0);
}
if (opt.view === "close") {
  const s = plan.plan.stations[Math.floor(plan.plan.stations.length / 2)].area;
  camera.position.set(s.x, 10, s.z + 12);
  camera.lookAt(s.x, 0, s.z);
} else overview();
camera.updateMatrixWorld();

if (opt.shadows === "static") renderer.shadowMap.needsUpdate = true;

const frustum = new THREE.Frustum().setFromProjectionMatrix(
  new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
);
const visibleGnomes = gnomes.filter((g) => frustum.intersectsSphere(g.sphere)).length;
const pixel = new Uint8Array(4);

let frame = 0;
let last = 0;
let startedAt = 0;
const intervals = [];
const mixMs = [];
const renderMs = [];
const syncMs = [];
let calls = 0;
let triangles = 0;

function animate(dt) {
  if (opt.anim === "none") return;
  for (let i = 0; i < gnomes.length; i++) {
    const g = gnomes[i];
    if (opt.anim === "visible" && !frustum.intersectsSphere(g.sphere)) continue;
    if (opt.anim === "alternate") {
      if ((i + frame) % 2) continue;
      g.mixer.update(dt * 2);
    } else g.mixer.update(dt);
  }
}

function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
  const t0 = performance.now();
  animate(dt);
  const t1 = performance.now();
  renderer.render(scene, camera);
  const t2 = performance.now();
  if (opt.sync) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  const t3 = performance.now();
  const measuring = startedAt && now - startedAt >= opt.warmup * 1000;
  if (!startedAt) startedAt = now;
  if (measuring) {
    intervals.push(now - last);
    mixMs.push(t1 - t0);
    renderMs.push(t2 - t1);
    syncMs.push(t3 - t0);
    calls = renderer.info.render.calls;
    triangles = renderer.info.render.triangles;
  }
  last = now;
  frame++;
  if (measuring && now - startedAt >= (opt.warmup + opt.seconds) * 1000) return finish();
  requestAnimationFrame(tick);
}

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const slowest = (a, share) => {
  const sorted = [...a].sort((x, y) => y - x);
  return mean(sorted.slice(0, Math.max(1, Math.round(sorted.length * share))));
};
const r2 = (v) => Math.round(v * 100) / 100;

function finish() {
  const result = {
    options: opt,
    renderer: gpu,
    canvas: `${innerWidth}x${innerHeight}`,
    pixelRatio: renderer.getPixelRatio(),
    drawingBuffer: `${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`,
    hall: `${W}x${D}`,
    gnomes: gnomes.length,
    visibleGnomes,
    cubes: cubeNo,
    frames: intervals.length,
    fpsAverage: r2(1000 / mean(intervals)),
    fpsWorst1pc: r2(1000 / slowest(intervals, 0.01)),
    frameIntervalMsAvg: r2(mean(intervals)),
    mixerMsAvg: r2(mean(mixMs)),
    mixerMsWorst1pc: r2(slowest(mixMs, 0.01)),
    renderCallMsAvg: r2(mean(renderMs)),
    renderCallMsWorst1pc: r2(slowest(renderMs, 0.01)),
    cpuMsAvg: r2(mean(mixMs) + mean(renderMs)),
    syncedFrameMsAvg: opt.sync ? r2(mean(syncMs)) : null,
    syncedFrameMsWorst1pc: opt.sync ? r2(slowest(syncMs, 0.01)) : null,
    drawCalls: calls,
    triangles,
  };
  window.__result = result;
  info.textContent = JSON.stringify(result, null, 1);
}

info.textContent = `${gpu}\nгномов ${gnomes.length}, в кадре ${visibleGnomes}, кубов ${cubeNo}`;
requestAnimationFrame(tick);
