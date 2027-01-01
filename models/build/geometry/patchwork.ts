import type { Surface, Vector } from "../model-description.ts";
import { inspectFaces } from "./face-facts.ts";
import { dot } from "./vectors.ts";

/** Почти плоский кусок сетки: его номер, треугольники и сумма их направлений с учётом площади. */
export type Patch = { number: number; faces: number[]; direction: Vector };

const noPatch = -1;

/** Кому из лоскутов принадлежит каждый треугольник. Свободный не принадлежит никому. */
export function createPatchwork(surface: Surface) {
  const faces = inspectFaces(surface);
  const patches: Patch[] = [];
  const owners = new Int32Array(faces.count).fill(noPatch);

  function start(): Patch {
    const patch: Patch = { number: patches.length, faces: [], direction: [0, 0, 0] };
    patches.push(patch);
    return patch;
  }

  /** Учитывает направление треугольника в середине лоскута, а со знаком минус перестаёт учитывать. */
  function weigh({ direction }: Patch, face: number, sign: 1 | -1) {
    faces.facingOf(face).forEach((value, axis) => {
      direction[axis] = (direction[axis] as number) + sign * (value * faces.areaOf(face));
    });
  }

  function take(patch: Patch, face: number) {
    owners[face] = patch.number;
    patch.faces.push(face);
  }

  /** Освобождает треугольники лоскута, чтобы из них вырос новый. */
  function release(patch: Patch, released: ReadonlySet<number>) {
    for (const face of released) owners[face] = noPatch;
    patch.faces = patch.faces.filter((face) => !released.has(face));
  }

  /** Насколько треугольник смотрит туда же, куда весь лоскут: 1 значит точно туда же. */
  const likeness = ({ direction }: Patch, face: number) =>
    dot(faces.facingOf(face), direction) / (Math.hypot(...direction) || 1);

  return {
    faces,
    patches,
    start,
    weigh,
    take,
    release,
    likeness,
    isFree: (face: number) => owners[face] === noPatch,
    ownerOf: (face: number) => patches[owners[face] as number] as Patch,
  };
}

export type Patchwork = ReturnType<typeof createPatchwork>;
