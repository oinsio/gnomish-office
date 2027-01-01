// Мерные инструменты вдеты в кожаные петли над карманом: линейка, штангенциркуль и карандаш. Они
// наклонены вперёд, иначе у деда с животом их закрывает пряжка ремня.

import { Frame, inFrame } from "../../build/geometry/frame.ts";
import { step } from "../../build/geometry/numbers.ts";
import { strip } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { nearest } from "../gnomes/nearest.ts";
import { measuringToolsName } from "../gnomes/piece-names.ts";
import { TOOL_LOOPS_HEIGHT } from "../motions/soft-bones.ts";
import { leather, over, paintBrass, stitch, THREAD } from "../paint.ts";
import { landOnHem, stud } from "./apron-metal.ts";
import { type ApronPiece, fitHem } from "./apron-piece.ts";
import { aroundHem, plainHem } from "./apron-skirt.ts";
import { darkenLeather } from "./color-tones.ts";
import { caliper, indexOfNearest, pencil, ruler, type ToolPart } from "./measuring-tools.ts";

const { abs, cos, max, sin } = Math;

/** Петли для инструментов: угол вокруг тела, что в петле и насколько оно наклонено вбок. */
const loops: { angle: number; tool: ToolPart[]; lean: number }[] = [
  { angle: -0.36, tool: ruler, lean: -0.12 },
  { angle: -0.02, tool: caliper, lean: 0.07 },
  { angle: 0.36, tool: pencil, lean: 0.05 },
];
/** Углы заклёпок между петлями. */
const pinAngles = [-0.56, -0.19, 0.17, 0.56];

const strapLeather = darkenLeather(0.86);

/** Ремешок над инструментом выгнут, а между ними прижат к фартуку заклёпками. */
const bulge = (x: number): number =>
  max(0, ...loops.map(({ angle }) => step(0.036, 0.017, abs(x - sin(angle) * 0.27))));

const toStrapEdge: Shape = (x, y, z) =>
  max(abs(y - TOOL_LOOPS_HEIGHT) - 0.0165, (abs(aroundHem(x, z)) - 0.66) * 0.26, -z);

const band = strip(0, 0.0058, 0.004);
const loopStrap: Shape = (x, y, z) =>
  band(plainHem(x, y, z) - (0.0135 + 0.021 * bulge(x)), toStrapEdge(x, y, z));

const strapPiece = (): ApronPiece => ({
  name: "юбка с петлями",
  fit: fitHem,
  keep: true,
  shape: loopStrap,
  min: [-0.2, 0.825, 0.1],
  max: [0.2, 0.895, 0.36],
  step: 0.0052,
  triangleCount: 1080,
  detail: 1.2,
  paintSpot: (spot, paint) => {
    leather(paint, spot, strapLeather);
    const edge = toStrapEdge(spot.x, spot.y, spot.z);
    over(paint, THREAD, stitch(edge + 0.011, spot.x) * 0.7);
  },
});

const pinsPiece = (): ApronPiece => ({
  name: "заклёпки петель",
  fit: fitHem,
  keep: true,
  rigid: true,
  shape: nearest(
    ...pinAngles.map((angle) =>
      inFrame(landOnHem(loopStrap, angle, TOOL_LOOPS_HEIGHT), stud(0.0085)),
    ),
  ),
  min: [-0.2, 0.835, 0.1],
  max: [0.2, 0.88, 0.36],
  step: 0.0045,
  triangleCount: 259,
  detail: 1.3,
  probe: 0.0008,
  paintSpot: paintBrass,
});

/** Ставит инструмент в петлю на подоле `skirt`. */
function placeInLoop(skirt: Shape, angle: number, lean: number): Frame {
  const onHem = landOnHem(skirt, angle, 0.85);
  return new Frame(onHem.out(0, 0, 0.015), [sin(angle), -0.27, cos(angle)], [lean, 1, 0]);
}

function toolsPiece(skirt: Shape): ApronPiece {
  const parts = loops.flatMap(({ angle, tool, lean }) => {
    const frame = placeInLoop(skirt, angle, lean);
    return tool.map(({ shape, paintSpot }) => ({
      frame,
      shape: inFrame(frame, shape),
      paintSpot,
    }));
  });
  return {
    name: measuringToolsName,
    fit: fitHem,
    keep: true,
    rigid: true,
    shape: nearest(...parts.map(({ shape }) => shape)),
    min: [-0.2, 0.78, 0.12],
    max: [0.2, 1.07, 0.42],
    step: 0.0034,
    triangleCount: 1512,
    detail: 1.5,
    probe: 0.0008,
    paintSpot: (spot, paint) => {
      const { x, y, z } = spot;
      const part = parts[
        indexOfNearest(parts.map(({ shape }) => shape(x, y, z)))
      ] as (typeof parts)[0];
      part.paintSpot(spot, paint, part.frame.at(x, y, z));
    },
  };
}

/** Ремешок с петлями, его заклёпки и инструменты. */
export const toolPieces = (skirt: Shape): ApronPiece[] => [
  strapPiece(),
  pinsPiece(),
  toolsPiece(skirt),
];
