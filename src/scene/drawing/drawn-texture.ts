import { CanvasTexture, SRGBColorSpace } from "three";

export type Pen = CanvasRenderingContext2D;

/** Картинка для модели, которую рисует `draw`. Размер задан в точках. */
export function drawTexture(
  { width, height }: { width: number; height: number },
  draw: (pen: Pen) => void,
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("Браузер не дал холст для картинки");
  draw(pen);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
