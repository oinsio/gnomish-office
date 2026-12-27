import { expect } from "vitest";
import type { openCrew } from "./crew-in-hall.ts";

type Hall = ReturnType<typeof openCrew>;

/** Стоит ли точка за дверью. */
export const isOutside = ({ plan }: Hall, x: number) => x < -plan.hall.width / 2;

/** Кто вошёл в дверь, пока все не разошлись по местам: у каждого новичка куб, который он внёс. */
export function watchEntrances(hall: Hall) {
  const known = new Set(hall.crew.characters().map(({ id }) => id));
  const entered: (string | undefined)[] = [];
  const look = () => {
    for (const { id, cube, position } of hall.crew.characters()) {
      if (known.has(id)) continue;
      known.add(id);
      expect(isOutside(hall, position.x)).toBe(true);
      entered.push(cube);
    }
  };
  hall.crew.advance(1 / 60);
  look();
  hall.waitUntil(() => {
    look();
    return !hall.isAnyoneOnWay();
  });
  return entered;
}
