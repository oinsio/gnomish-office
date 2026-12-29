import {
  BackSide,
  Box3,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Raycaster,
  Vector3,
} from "three";
import type { ModelPassport } from "../catalog/model-passport.ts";
import { cubeColorOf } from "../look/cube-color.ts";
import { drawTexture } from "./drawn-texture.ts";

/** Картинка на грани куба, в точках. */
const face = { width: 256, height: 256, margin: 26 };
const letters = { largest: 150, color: "#2b1a0e" };

const fontOf = (size: number) => `800 ${size}px system-ui, sans-serif`;

/** Рисует номер задачи во всю грань. Длинный номер написан мельче. */
const drawNumber = (taskNumber: string) =>
  drawTexture(face, (pen) => {
    pen.fillStyle = cubeColorOf(taskNumber);
    pen.fillRect(0, 0, face.width, face.height);
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = fontOf(letters.largest);
    const room = face.width - 2 * face.margin;
    const { width } = pen.measureText(taskNumber);
    pen.font = fontOf(letters.largest * Math.min(1, room / width));
    pen.fillStyle = letters.color;
    pen.fillText(taskNumber, face.width / 2, face.height / 2);
  });

/** Обводка больше куба во столько раз. */
const outlineScale = 1.14;
/** Видна только внутренняя сторона обводки, поэтому сам куб она не закрывает. */
const outlineMaterial = new MeshBasicMaterial({
  color: "#ffffff",
  side: BackSide,
  toneMapped: false,
});

/** Увеличенная копия куба с той же серединой. */
function buildOutline(model: Group): Group {
  const outline = new Group();
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const copy = new Mesh(part.geometry, outlineMaterial);
    copy.applyMatrix4(part.matrixWorld);
    // Щелчок мимо куба по обводке задачу не выбирает.
    copy.raycast = () => undefined;
    outline.add(copy);
  });
  const middle = new Box3().setFromObject(model).getCenter(new Vector3());
  outline.name = "outline";
  outline.visible = false;
  outline.position.copy(middle).multiplyScalar(1 - outlineScale);
  outline.scale.setScalar(outlineScale);
  return outline;
}

/** Куб с номером. `remove` освобождает память видеокарты, занятую номером. */
export function buildCube(model: Group, passport: ModelPassport, taskNumber: string) {
  model.updateMatrixWorld(true);
  const group = model.clone();
  const texture = drawNumber(taskNumber);
  const painted: Material[] = [];
  group.name = `cube ${taskNumber}`;
  group.scale.setScalar(passport.scale);
  group.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.castShadow = true;
    part.receiveShadow = true;
    if (part.material.name !== passport.textPart) return;
    const material = part.material.clone();
    if (material instanceof MeshStandardMaterial) {
      material.color.set("white");
      material.map = texture;
    }
    painted.push(material);
    part.material = material;
  });
  const outline = buildOutline(model);
  group.add(outline);

  function setOutlined(isOutlined: boolean) {
    outline.visible = isOutlined;
  }

  function remove() {
    texture.dispose();
    for (const material of painted) material.dispose();
    group.removeFromParent();
  }
  return { group, setOutlined, remove };
}

/** Высота модели, какой она стоит в зале. */
export const heightOf = (model: Group, { scale }: ModelPassport): number =>
  new Box3().setFromObject(model).max.y * scale;

const farAbove = 100;

/** На какой высоте лежит то, что поставили на середину предмета. */
export function topOf(model: Group, { scale }: ModelPassport): number {
  model.updateMatrixWorld(true);
  const down = new Raycaster(new Vector3(0, farAbove, 0), new Vector3(0, -1, 0));
  const [hit] = down.intersectObject(model);
  return (hit?.point.y ?? 0) * scale;
}
