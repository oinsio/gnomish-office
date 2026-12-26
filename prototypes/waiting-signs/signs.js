// Одноразовый макет. Знаки причины, по которой задача ждёт человека.
// Каждый знак собран из простых тел в плоскости XY и смотрит вдоль оси Z. Высота знака около 0.7.
import * as THREE from 'three';

const V = (x, y) => new THREE.Vector3(x, y, 0);
const sphere = (m, r, x, y) => at(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m), x, y);
const box = (m, w, h, d, x, y) => at(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y);
const rod = (m, r1, r2, h, x, y) => at(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 16), m), x, y);
const ring = (m, R, r, x, y) => at(new THREE.Mesh(new THREE.TorusGeometry(R, r, 12, 40), m), x, y);
/** Трубка по точкам. Если smooth равно false, трубка идёт прямыми отрезками. */
const tube = (m, pts, r, smooth = true, closed = false) =>
  new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed, 'catmullrom', smooth ? 0.5 : 0), 64, r, 10, closed), m);
function at(o, x = 0, y = 0) { o.position.set(x, y, 0); return o; }

/** Список знаков. glow задаёт цвет свечения, make собирает тела из светлого материала m и тёмного d. */
export const SIGNS = {
  question: {
    glow: '#ffb629',
    make: m => [
      tube(m, [[-.17, .1], [-.14, .26], [0, .34], [.15, .27], [.17, .12], [.04, 0], [0, -.13]], .06),
      sphere(m, .08, 0, -.3),
    ],
  },
  exclamation: {
    glow: '#ff4a2b',
    make: m => [rod(m, .1, .05, .46, 0, .1), sphere(m, .1, 0, .33), sphere(m, .085, 0, -.3)],
  },
  unknown: {
    glow: '#cdb38a',
    make: m => [sphere(m, .095, -.27, 0), sphere(m, .095, 0, 0), sphere(m, .095, .27, 0)],
  },
  flag: {
    glow: '#14c79b',
    make: m => {
      const s = new THREE.Shape([[-.2, .36], [.34, .2], [-.2, .02]].map(p => new THREE.Vector2(...p)));
      const cloth = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .06, bevelEnabled: false }), m);
      cloth.position.z = -.03;
      return [rod(m, .035, .035, .74, -.22, 0), sphere(m, .06, -.22, .39), cloth];
    },
  },
  eye: {
    glow: '#14c79b',
    make: m => {
      const lens = [];
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        lens.push([c * .4, Math.sign(s) * Math.pow(Math.abs(s), 1.6) * .22]);
      }
      const pupil = sphere(m, .12, 0, 0);
      pupil.scale.z = .6;
      return [tube(m, lens, .04, true, true), pupil];
    },
  },
  pause: {
    glow: '#14c79b',
    make: m => [box(m, .17, .58, .12, -.16, 0), box(m, .17, .58, .12, .16, 0)],
  },
  stamp: {
    glow: '#14c79b',
    make: m => {
      const parts = [ring(m, .31, .045), tube(m, [[-.16, 0], [-.04, -.13], [.17, .15]], .05, false)];
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        parts.push(sphere(m, .05, Math.cos(a) * .37, Math.sin(a) * .37));
      }
      return parts;
    },
  },
  barrier: {
    glow: '#14c79b',
    make: (m, d) => {
      const parts = [box(m, .1, .56, .1, -.3, -.08), box(m, .2, .08, .14, -.3, -.36), box(d, .16, .18, .12, -.42, .14)];
      for (let i = 0; i < 6; i++) parts.push(box(i % 2 ? d : m, .125, .11, .09, -.27 + i * .125, .14));
      return parts;
    },
  },
  magnifier: {
    glow: '#14c79b',
    make: m => {
      const handle = rod(m, .05, .05, .34, -.2, -.2);
      handle.rotation.z = -Math.PI / 4;
      const glass = at(new THREE.Mesh(new THREE.CircleGeometry(.2, 32),
        new THREE.MeshBasicMaterial({ color: '#bff5ea', transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false })), .08, .1);
      return [ring(m, .21, .045, .08, .1), handle, glass];
    },
  },
  valve: {
    glow: '#14c79b',
    make: m => {
      const a = rod(m, .035, .035, .58, 0, 0), b = rod(m, .035, .035, .58, 0, 0);
      a.rotation.z = Math.PI / 4;
      b.rotation.z = -Math.PI / 4;
      return [ring(m, .29, .05), a, b, sphere(m, .08, 0, 0)];
    },
  },
};

let haloTexture;
function halo() {
  if (haloTexture) return haloTexture;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,.9)');
  g.addColorStop(.35, 'rgba(255,255,255,.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return haloTexture = new THREE.CanvasTexture(cv);
}

/** Собирает знак: тела, ореол свечения и то, что нужно для пульсации. */
export function makeSign(kind) {
  const def = SIGNS[kind], glow = new THREE.Color(def.glow);
  const lit = new THREE.MeshStandardMaterial({ color: glow.clone().multiplyScalar(.8), emissive: glow, emissiveIntensity: 1, metalness: .35, roughness: .35 });
  const dark = new THREE.MeshStandardMaterial({ color: '#4a2416', emissive: '#2a0f08', metalness: .3, roughness: .5 });
  const body = new THREE.Group();
  body.add(...def.make(lit, dark));
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  aura.scale.setScalar(1.7);
  aura.renderOrder = -1;
  const root = new THREE.Group();
  root.add(aura, body);
  return { root, body, aura, lit };
}
