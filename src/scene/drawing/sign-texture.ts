import type { CanvasTexture } from "three";
import type { SignTexts } from "../scene-order.ts";
import { drawTexture, type Pen } from "./drawn-texture.ts";

/** Размер картинки в точках. Стороны относятся так же, как у таблички вывески. */
const board = { width: 1024, height: 360, margin: 40 };
const phraseLetters = { largest: 92, smallest: 34, step: 4, lineHeight: 1.12 };
const statusLetters = { size: 66, fromBottom: 50 };
const phraseArea = { top: 20, height: 220 };
const colors = { board: "#f3e4c4", phrase: "#3a2414", status: "#8a4a1c" };

const fontOf = (size: number) => `700 ${size}px system-ui, sans-serif`;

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

/** Рисует фразу крупными буквами в верхней части таблички. */
function drawPhrase(pen: Pen, phrase: string) {
  const { lines, lineHeight } = fitPhrase(pen, phrase);
  const firstLine = phraseArea.top + (phraseArea.height - (lines.length - 1) * lineHeight) / 2;
  pen.fillStyle = colors.phrase;
  for (const [index, line] of lines.entries()) {
    pen.fillText(line, board.width / 2, firstLine + index * lineHeight);
  }
}

/** Рисует состояние фабрики мелкими буквами у нижнего края таблички. */
function drawStatus(pen: Pen, status: string) {
  pen.fillStyle = colors.status;
  pen.font = fontOf(statusLetters.size);
  pen.fillText(status, board.width / 2, board.height - statusLetters.fromBottom);
}

/** Рисует обе строки вывески. Получается картинка для таблички. */
export const drawSignTexture = ({ phrase, status }: SignTexts): CanvasTexture =>
  drawTexture(board, (pen) => {
    pen.fillStyle = colors.board;
    pen.fillRect(0, 0, board.width, board.height);
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    drawPhrase(pen, phrase);
    drawStatus(pen, status);
  });
