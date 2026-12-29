import { CanvasTexture, SRGBColorSpace } from "three";

export type Pen = CanvasRenderingContext2D;

function takePen(canvas: HTMLCanvasElement): Pen {
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("Браузер не дал холст для картинки");
  return pen;
}

/** Ширина текста этим шрифтом в точках. */
export function measureText(font: string, text: string): number {
  const pen = takePen(document.createElement("canvas"));
  pen.font = font;
  return pen.measureText(text).width;
}

/** Картинка для модели, которую рисует `draw`. Размер задан в точках. */
export function drawTexture(
  { width, height }: { width: number; height: number },
  draw: (pen: Pen) => void,
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(takePen(canvas));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
