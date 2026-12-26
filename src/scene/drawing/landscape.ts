import {
  BackSide,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  ConeGeometry,
  Float32BufferAttribute,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
  SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { OutsideLook } from "../look/scene-look.ts";

/** Радиус неба в метрах, пока пейзаж не растянут под большой зал. */
export const skyRadius = 280;
const landRadius = 275;
/** Земля лежит ниже пола, поэтому основание зала стоит на ней. */
const landLevel = -0.55;
const fullTurn = 2 * Math.PI;
const luminaryRadius = 8;
const skyPicture = { width: 4, height: 256 };
const stars = { count: 700, radius: 265, size: 1.6, lowest: 0.05 };
const roundness = { sky: 24, land: 48, luminary: 20 };

/** Конусы, расставленные кольцом вокруг зала: горы, холмы и ёлки. */
type Ring = {
  count: number;
  from: number;
  to: number;
  height: number;
  radius: number;
  sides: number;
  /** На сколько конус утоплен в землю, чтобы стать пологим. */
  sunk: number;
};
const rings = {
  mountains: { count: 26, from: 190, to: 240, height: 19, radius: 40, sides: 6, sunk: 2 },
  hills: { count: 40, from: 120, to: 175, height: 11, radius: 38, sides: 8, sunk: 3 },
  forest: { count: 320, from: 62, to: 125, height: 8, radius: 2.3, sides: 6, sunk: 0 },
} satisfies Record<string, Ring>;

/** Насколько соседние конусы отличаются друг от друга. */
const spreadOf = { size: 0.6, least: 0.65, angle: 0.2 };

/** Числа от 0 до 1, одинаковые при каждом запуске: лес не должен прыгать при смене времени суток. */
function createShuffle() {
  const step = 16_807;
  const size = 2_147_483_647;
  let last = 5;
  return () => {
    last = (last * step) % size;
    return last / size;
  };
}

function buildRing(ring: Ring, shuffle: () => number): BufferGeometry {
  const sizeOf = () => spreadOf.least + shuffle() * spreadOf.size;
  const cones = Array.from({ length: ring.count }, (_, index) => {
    const angle = (index / ring.count) * fullTurn + shuffle() * spreadOf.angle;
    const distance = ring.from + shuffle() * (ring.to - ring.from);
    const height = ring.height * sizeOf();
    return new ConeGeometry(ring.radius * sizeOf(), height, ring.sides)
      .rotateY(shuffle() * fullTurn)
      .translate(
        Math.cos(angle) * distance,
        height / 2 + landLevel - ring.sunk,
        Math.sin(angle) * distance,
      );
  });
  return mergeGeometries(cones);
}

function drawSky({ top, middle, horizon }: OutsideLook["sky"]): Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = skyPicture.width;
  canvas.height = skyPicture.height;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("Браузер не дал холст для неба");
  // Верхняя половина картинки накрывает небо над горизонтом.
  const gradient = pen.createLinearGradient(0, 0, 0, skyPicture.height / 2);
  const middleStop = 0.6;
  gradient.addColorStop(0, top);
  gradient.addColorStop(middleStop, middle);
  gradient.addColorStop(1, horizon);
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, skyPicture.width, skyPicture.height);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new Mesh(
    new SphereGeometry(skyRadius, roundness.sky, roundness.sky),
    new MeshBasicMaterial({ map, side: BackSide, toneMapped: false, depthWrite: false }),
  );
}

function drawStars(shuffle: () => number): Points {
  const places = Array.from({ length: stars.count }, () => {
    const angle = shuffle() * fullTurn;
    const height = stars.lowest + shuffle() * (1 - stars.lowest);
    const reach = Math.sqrt(1 - height * height);
    return [Math.cos(angle) * reach, height, Math.sin(angle) * reach].map(
      (part) => part * stars.radius,
    );
  });
  const axes = 3;
  const geometry = new BufferGeometry().setAttribute(
    "position",
    new Float32BufferAttribute(places.flat(), axes),
  );
  return new Points(geometry, new PointsMaterial({ color: "white", size: stars.size }));
}

function drawLuminary({ color, place }: OutsideLook["luminary"]): Mesh {
  const drawn = new Mesh(
    new SphereGeometry(luminaryRadius, roundness.luminary, roundness.luminary),
    new MeshBasicMaterial({ color, toneMapped: false }),
  );
  drawn.position.copy(place);
  return drawn;
}

/** Рисует всё, что видно за окнами. */
export function drawLandscape({ sky, hasStars, luminary, land }: OutsideLook): Group {
  const shuffle = createShuffle();
  const paint = (color: string) => new MeshLambertMaterial({ color, flatShading: true });
  const meadow = new Mesh(
    new CircleGeometry(landRadius, roundness.land).rotateX(-Math.PI / 2),
    paint(land.meadow),
  );
  meadow.position.y = landLevel;
  const landscape = new Group();
  landscape.add(
    drawSky(sky),
    meadow,
    new Mesh(buildRing(rings.mountains, shuffle), paint(land.mountains)),
    new Mesh(buildRing(rings.hills, shuffle), paint(land.hills)),
    new Mesh(buildRing(rings.forest, shuffle), paint(land.forest)),
    drawLuminary(luminary),
  );
  if (hasStars) landscape.add(drawStars(shuffle));
  return landscape;
}

/** Убирает пейзаж и освобождает память видеокарты. */
export function removeLandscape(landscape: Group) {
  landscape.traverse((part) => {
    if (!(part instanceof Mesh || part instanceof Points)) return;
    part.geometry.dispose();
    if (part.material instanceof MeshBasicMaterial) part.material.map?.dispose();
    if (part.material instanceof Material) part.material.dispose();
  });
  landscape.removeFromParent();
}
