import { CanvasTexture, SRGBColorSpace } from "three";
import type { SignTexts } from "../scene-order.ts";

/** Размер картинки в точках. Стороны относятся так же, как у таблички вывески. */
const board = { width: 1024, height: 360, margin: 40 };
const phraseLetters = { largest: 92, smallest: 34, step: 4, lineHeight: 1.12 };
const statusLetters = { size: 66, fromBottom: 50 };
const phraseArea = { top: 20, height: 220 };
const colors = { board: "#f3e4c4", phrase: "#3a2414", status: "#8a4a1c" };

const fontOf = (size: number) => `700 ${size}px system-ui, sans-serif`;

type Pen = CanvasRenderingContext2D;

/** Делит текст на строки, которые помещаются в ширину таблички. */
function wrap(pen: Pen, text: string): string[] {
  const lines = [""];
  for (const word of text.split(" ")) {
    const last = lines.length - 1;
    const longer = `${lines[last]} ${word}`.trim();
    if (pen.measureText(longer).width <= board.width - 2 * board.margin) lines[last] = longer;
    else lines.push(word);
  }
  return lines;
}

/** Самые крупные буквы, при которых вся фраза помещается на табличке. */
function fitPhrase(pen: Pen, phrase: string) {
  let size = phraseLetters.largest;
  for (; size > phraseLetters.smallest; size -= phraseLetters.step) {
    pen.font = fontOf(size);
    if (wrap(pen, phrase).length * size * phraseLetters.lineHeight <= phraseArea.height) break;
  }
  pen.font = fontOf(size);
  return { lines: wrap(pen, phrase), lineHeight: size * phraseLetters.lineHeight };
}

/** Рисует обе строки вывески. Получается картинка для таблички. */
export function drawSignTexture({ phrase, status }: SignTexts): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = board.width;
  canvas.height = board.height;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("Браузер не дал холст для вывески");
  pen.fillStyle = colors.board;
  pen.fillRect(0, 0, board.width, board.height);
  pen.textAlign = "center";
  pen.textBaseline = "middle";

  const middle = board.width / 2;
  const { lines, lineHeight } = fitPhrase(pen, phrase);
  const firstLine = phraseArea.top + (phraseArea.height - (lines.length - 1) * lineHeight) / 2;
  pen.fillStyle = colors.phrase;
  for (const [index, line] of lines.entries()) {
    pen.fillText(line, middle, firstLine + index * lineHeight);
  }
  pen.fillStyle = colors.status;
  pen.font = fontOf(statusLetters.size);
  pen.fillText(status, middle, board.height - statusLetters.fromBottom);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
