import type { CanvasTexture, MeshStandardMaterialParameters } from "three";
import type { StationLabelColors } from "../look/scene-look.ts";
import type { StationLabel, StationLabelStyle } from "../scene-order.ts";
import { drawTexture, measureText, type Pen } from "./drawn-texture.ts";

/** Наибольший размер подписи в метрах. */
type LabelRoom = { width: number; depth: number };

/** Готовая подпись: картинка, её ширина в метрах и то, чем её материал отличается от обычного. */
type LabelPicture = {
  texture: CanvasTexture;
  width: number;
  material: MeshStandardMaterialParameters;
};
type DrawPicture = (
  label: StationLabel,
  room: LabelRoom,
  colors: StationLabelColors,
) => LabelPicture;

const fontOf = (size: number) => `700 ${size}px system-ui, sans-serif`;

/** Табличка: номер и название одной строкой на светлой или тёмной доске. */
const plate = { height: 128, margin: 32, letters: 96 };
/** Во столько раз буквы таблички вытянуты, потому что человек смотрит на пол наискосок. */
const plateStretch = 1.4;

function drawPlate({ number, name }: StationLabel, room: LabelRoom, colors: StationLabelColors) {
  const text = `${number} ${name}`;
  const metersInPoint = room.depth / plate.height / plateStretch;
  const textWidth = measureText(fontOf(plate.letters), text);
  const boardWidth = Math.min(room.width / metersInPoint, textWidth + 2 * plate.margin);
  const letters = plate.letters * Math.min(1, (boardWidth - 2 * plate.margin) / textWidth);
  const size = { width: Math.round(boardWidth), height: plate.height };
  const texture = drawTexture(size, (pen) => {
    pen.fillStyle = colors.paper;
    pen.fillRect(0, 0, size.width, size.height);
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = fontOf(letters);
    pen.fillStyle = colors.ink;
    pen.fillText(text, size.width / 2, size.height / 2);
  });
  return { texture, width: boardWidth * metersInPoint, material: {} };
}

/** Краска на полу: номер в кружке, а справа название. Просветов три. Остальные размеры в долях глубины. */
const paint = {
  pointsInMeter: 128,
  gaps: 3,
  radius: 0.42,
  gap: 0.16,
  text: 0.94,
  lineHeight: 0.92,
};
/** Размер номера в долях радиуса кружка. */
const numberSize = 1.2;
/** Буквы чуть светятся, чтобы их было видно и ночью. */
const paintGlow = 0.4;
/** Название делится на две строки, только если буквы станут крупнее хотя бы во столько раз. */
const worthSplitting = 1.1;
/** Размер букв, при котором меряется ширина текста. */
const measured = 100;

type Lines = { lines: string[]; size: number; width: number };

/** Делит название после каждого дефиса и по каждому пробелу. */
function splitInTwo(name: string): string[][] {
  return Array.from(name.matchAll(/[- ]/g), ({ index }) => [
    name.slice(0, index + 1).trimEnd(),
    name.slice(index + 1),
  ]);
}

/** Самые крупные буквы, при которых эти строки помещаются. */
function fitLines(lines: string[], width: number, height: number): Lines {
  const widest = Math.max(...lines.map((line) => measureText(fontOf(measured), line)));
  const size = Math.min(height / lines.length / paint.lineHeight, (measured * width) / widest);
  return { lines, size, width: (widest * size) / measured };
}

/** Одна строка или две, смотря как буквы крупнее. */
function fitName(name: string, width: number, height: number): Lines {
  return splitInTwo(name)
    .map((lines) => fitLines(lines, width, height))
    .reduce(
      (best, next) => (next.size > best.size * worthSplitting ? next : best),
      fitLines([name], width, height),
    );
}

function writeLines(pen: Pen, { lines, size }: Lines, left: number, middle: number) {
  pen.textAlign = "left";
  pen.font = fontOf(size);
  for (const [index, line] of lines.entries()) {
    const fromMiddle = index - (lines.length - 1) / 2;
    pen.fillText(line, left, middle + fromMiddle * size * paint.lineHeight);
  }
}

function drawPaint({ number, name }: StationLabel, room: LabelRoom, colors: StationLabelColors) {
  const height = room.depth * paint.pointsInMeter;
  const radius = height * paint.radius;
  const gap = height * paint.gap;
  // Просвет есть слева от кружка, между ним и названием и справа от названия.
  const besideName = 2 * radius + paint.gaps * gap;
  const longest = room.width * paint.pointsInMeter - besideName;
  const fitted = fitName(name, longest, height * paint.text);
  const width = besideName + fitted.width;
  const middle = height / 2;
  const texture = drawTexture({ width: Math.ceil(width), height: Math.ceil(height) }, (pen) => {
    pen.textBaseline = "middle";
    pen.fillStyle = colors.ink;
    pen.beginPath();
    pen.arc(gap + radius, middle, radius, 0, 2 * Math.PI);
    pen.fill();
    pen.fillStyle = colors.paper;
    pen.textAlign = "center";
    pen.font = fontOf(radius * numberSize);
    pen.fillText(number, gap + radius, middle);
    pen.fillStyle = colors.ink;
    writeLines(pen, fitted, 2 * (gap + radius), middle);
  });
  const material = {
    transparent: true,
    depthWrite: false,
    emissive: "#ffffff",
    emissiveMap: texture,
    emissiveIntensity: paintGlow,
  };
  return { texture, width: width / paint.pointsInMeter, material };
}

/** Чем нарисовать подпись каждого вида. Новый вид добавляется строкой здесь. */
export const labelPictures: Record<StationLabelStyle, DrawPicture> = {
  painted: drawPaint,
  plate: drawPlate,
};
