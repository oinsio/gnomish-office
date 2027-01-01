// Перед рубашки: планка с пуговицами и карманами или запах.
import { step } from "../../build/geometry/numbers.ts";
import type { Paint, Spot } from "../../build/model-description.ts";
import { brass, type Color, over, put, rgb, stitch } from "../paint.ts";
import { darken } from "./color-tones.ts";
import type { ShirtCut } from "./shirt-cut.ts";
import { brassButton, ShirtFront } from "./shirt-styles.ts";
import { line, toPocket } from "./shirt-weave.ts";

const { abs, max, min, sqrt } = Math;

/** Перед рубашки: его рельеф и краска поверх ткани. */
export type Front = {
  raise: (distance: number, x: number, y: number) => number;
  paint: (spot: Spot, paint: Paint) => void;
};

const plainFront: Front = { raise: (distance) => distance, paint: () => {} };

/** Планка лежит чуть левее середины. */
const placketX = 0.002;
/** Выше этого места планка кончается вырезом. */
const placketTop = 1.235;
const buttonHeights = [1.185, 1.105, 1.025, 0.955];
/** Пуговица кармана. */
const pocketButton = { x: 0.098, y: 1.0865 };

const toButton = (x: number, y: number) =>
  min(...buttonHeights.map((height) => sqrt((x - placketX) ** 2 + (y - height) ** 2)));

const nearestButton = (y: number) =>
  buttonHeights.reduce((best, height) => (abs(height - y) < abs(best - y) ? height : best));

/** Край клапана на кармане. */
const toPocketFlap = (x: number, y: number) => y - 1.092 + 0.35 * abs(x - 0.098);

/** Место на пуговице: расстояние до её середины и сдвиг от неё. */
type OnButton = { fromMiddle: number; x: number; y: number };
type PaintButton = (spot: Spot, paint: Paint, on: OnButton) => void;

const paintBrassButton: PaintButton = (spot, paint, { fromMiddle }) => {
  brass(paint, spot);
  over(paint, [0.2, 0.1, 0.03], line(fromMiddle - 0.0062, 0.0016) * 0.7);
};

/** Цветная пуговица с ободком и четырьмя дырочками. */
const plainButton =
  (color: Color): PaintButton =>
  (_spot, paint, { fromMiddle, x, y }) => {
    put(paint, color);
    const toHole = sqrt((abs(x) - 0.0026) ** 2 + (abs(y) - 0.0026) ** 2);
    const shade = max(line(fromMiddle - 0.0095, 0.0016), step(0.0022, 0.001, toHole));
    over(paint, darken(color, 0.4), shade);
    paint.rough = 0.42;
  };

function paintButtonOf(button: string | undefined): PaintButton {
  if (button === undefined) throw new Error("у рубашки с планкой не назван цвет пуговиц");
  return button === brassButton ? paintBrassButton : plainButton(rgb(button));
}

/** Планка с пуговицами и один или два кармана. */
function placket({ style, color }: ShirtCut): Front {
  const { hasTwoPockets, seam } = style;
  const seamColor = seam ? rgb(seam) : darken(color, 0.62);
  const paintButton = paintButtonOf(style.button);
  const pocketX = (x: number) => (hasTwoPockets ? abs(x) : x);

  function raise(distance: number, x: number, y: number): number {
    const px = pocketX(x);
    const pocket = toPocket(px, y);
    const onPlacket =
      y < placketTop
        ? 0.0025 * step(0.0215, 0.0195, abs(x - placketX)) +
          0.0035 * step(0.0105, 0.008, toButton(x, y))
        : 0;
    const onPocket =
      0.003 * step(0.002, -0.002, pocket) -
      0.0022 * line(toPocketFlap(px, y), 0.0022) * step(0, -0.004, pocket);
    return distance - onPlacket - onPocket;
  }

  function paintPlacket(spot: Spot, paint: Paint) {
    const { x, y } = spot;
    const aside = abs(x - placketX);
    over(paint, darken(color, 0.5), line(aside - 0.0215, 0.0016) * 0.6);
    over(paint, seamColor, stitch(aside - 0.0325, y) * 0.7);
    const fromMiddle = toButton(x, y);
    if (fromMiddle >= 0.0105) return;
    paintButton(spot, paint, { fromMiddle, x: x - placketX, y: y - nearestButton(y) });
  }

  function paintPocket(spot: Spot, paint: Paint) {
    const { y } = spot;
    const x = pocketX(spot.x);
    const pocket = toPocket(x, y);
    const flap = line(toPocketFlap(x, y), 0.0016) * step(0, -0.004, pocket);
    over(paint, darken(color, 0.45), max(line(pocket, 0.0016), flap) * 0.6);
    if (seam && pocket < 0) over(paint, seamColor, stitch(pocket - 0.0105, x + y) * 0.8);
    const [dx, dy] = [x - pocketButton.x, y - pocketButton.y];
    const fromMiddle = sqrt(dx ** 2 + dy ** 2);
    if (fromMiddle >= 0.0085) return;
    // Пуговица кармана меньше, поэтому рисунок на ней растянут.
    paintButton(spot, paint, { fromMiddle: fromMiddle * 1.2, x: dx * 1.2, y: dy * 1.2 });
  }

  return {
    raise,
    paint: (spot, paint) => {
      if (spot.y < placketTop) paintPlacket(spot, paint);
      paintPocket(spot, paint);
    },
  };
}

/** Запах: левая пола лежит поверх правой, и её край идёт наискосок. */
export const flapX = (y: number): number => (1.185 - y) * 0.42;

const wrap = ({ color }: ShirtCut): Front => ({
  raise: (distance, x, y) =>
    y < 1.185 ? distance - 0.0045 * step(0.003, -0.003, x - flapX(y)) : distance,
  paint: ({ x, y }, paint) => {
    if (y >= 1.2) return;
    const toEdge = x - flapX(y);
    over(paint, darken(color, 0.4), line(toEdge - 0.0035, 0.003) * 0.75);
    over(paint, rgb("#8cc4c8"), stitch(-abs(toEdge + 0.011) - 0.0165, y) * 0.7);
  },
});

export function frontOf(shirt: ShirtCut): Front {
  if (shirt.style.front === ShirtFront.placket) return placket(shirt);
  return shirt.style.front === ShirtFront.wrap ? wrap(shirt) : plainFront;
}
