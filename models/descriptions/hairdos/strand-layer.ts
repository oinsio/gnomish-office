import { createRandom, createSpread } from "../../build/geometry/noise.ts";
import { subtract } from "../../build/geometry/vectors.ts";
import type { MovePoint } from "../gnomes/figure.ts";
import { stripCount } from "./hair-paint.ts";
import { addStrand, emptyMesh, type HairMesh, type Strand } from "./strand-mesh.ts";

/** Как прижимают волосы очки на глазах и очки, поднятые на лоб. */
export type GogglesPress = { eyes: MovePoint; head: MovePoint };

/** Очки сняты, надеты на глаза или подняты на лоб. */
const seats = ["off", "eyes", "head"] as const;
const wornSeats = ["eyes", "head"] as const;
/** Имя сетки с прядями, которым очки не мешают. */
const always = "";
/** Если точки пряди сдвинулись меньше этого, очки ей не мешают. */
const smallestPress = 0.004;
const checkedPoints = 11;

/** Складывает пряди в сетки и даёт для них случайные числа. */
export type StrandLayer = {
  /**
   * Готовые сетки. Имя сетки говорит, при какой посадке очков её показывать: `off`, `eyes`, `head`
   * или несколько через дефис. Сетку с пустым именем показывают всегда.
   */
  meshes: Record<string, HairMesh>;
  lay: (strand: Strand) => void;
  /** Случайное число от `from` до `to`. */
  pick: (from: number, to: number) => number;
  /** Случается ли то, что бывает с такой вероятностью. */
  happens: (probability: number) => boolean;
};

/**
 * Одинаковый `seed` даёт одинаковые волосы, если пряди кладут в одном порядке. Пряди, которым мешают
 * очки, лежат в отдельных сетках. Без `press` все пряди попадают в одну сетку.
 */
export function createStrandLayer(seed: number, press?: GogglesPress): StrandLayer {
  const random = createRandom(seed);
  const meshes: Record<string, HairMesh> = { [always]: emptyMesh() };
  const pick = createSpread(random);
  const happens = (probability: number) => random() < probability;

  function meshFor(name: string): HairMesh {
    meshes[name] ??= emptyMesh();
    return meshes[name];
  }

  function isMoved({ path }: Strand, pressPoint: MovePoint): boolean {
    return Array.from({ length: checkedPoints }, (_, index) =>
      path(index / (checkedPoints - 1)),
    ).some((point) => Math.hypot(...subtract(point, pressPoint(point))) > smallestPress);
  }

  function lay(strand: Strand) {
    const strip = Math.floor(random() * stripCount);
    const isFlipped = happens(0.5);
    const tint = { strip, isFlipped, tone: (strand.shade ?? 1) * pick(0.84, 1.1) };
    if (!press || strand.fixed) {
      addStrand(meshFor(always), strand, tint);
      return;
    }
    const pressed = wornSeats.filter((seat) => isMoved(strand, press[seat]));
    const free = seats.filter((seat) => !pressed.some((other) => other === seat));
    addStrand(meshFor(pressed.length > 0 ? free.join("-") : always), strand, tint);
    for (const seat of pressed) {
      const path = (share: number) => press[seat](strand.path(share));
      addStrand(meshFor(seat), { ...strand, path }, tint);
    }
  }

  return { meshes, lay, pick, happens };
}
