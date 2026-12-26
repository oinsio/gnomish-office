import { Group, InstancedMesh, type Material, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import type { Placement } from "../plan/floor-plan.ts";

const upright = new Vector3(0, 1, 0);

const matrixOf = ({ x, z, turn }: Placement, scale: number) =>
  new Matrix4().compose(
    new Vector3(x, 0, z),
    new Quaternion().setFromAxisAngle(upright, turn),
    new Vector3(scale, scale, scale),
  );

type Copies = {
  model: Group;
  scale: number;
  places: readonly Placement[];
  /** Материал для части модели: свой или перекрашенный. */
  dress: (material: Material) => Material;
};

/** Ставит модель на все места. Видеокарта рисует все копии за один раз, сколько бы их ни было. */
export function drawCopies({ model, scale, places, dress }: Copies): Group {
  const drawn = new Group();
  model.updateMatrixWorld(true);
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const copies = new InstancedMesh(part.geometry, dress(part.material), places.length);
    for (const [index, place] of places.entries()) {
      copies.setMatrixAt(index, matrixOf(place, scale).multiply(part.matrixWorld));
    }
    copies.castShadow = true;
    copies.receiveShadow = true;
    drawn.add(copies);
  });
  return drawn;
}

/** Освобождает память видеокарты. Модели остаются загруженными. */
export function removeCopies(drawn: Group) {
  drawn.traverse((part) => {
    if (!(part instanceof InstancedMesh)) return;
    part.material.dispose();
    part.dispose();
  });
  drawn.removeFromParent();
}
