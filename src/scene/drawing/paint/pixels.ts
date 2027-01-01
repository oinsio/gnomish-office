import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
  type Texture,
} from "three";

/** Числа одной точки картинки: красный, зелёный, синий и прозрачность. */
export const channels = 4;

/** Точки картинки подряд, по `channels` чисел на точку. */
export type Pixels = { width: number; height: number; data: Uint8ClampedArray };

/** Прямоугольник на картинке. */
type Area = { x: number; y: number; width: number; height: number };

/** Читает часть картинки и приводит её к этому размеру. */
export function readPixels({ image }: Texture, { width, height }: Size, area: Area): Pixels {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("Браузер не дал холст, чтобы прочитать картинку модели");
  const source = image as CanvasImageSource;
  pen.drawImage(source, area.x, area.y, area.width, area.height, 0, 0, width, height);
  return { width, height, data: pen.getImageData(0, 0, width, height).data };
}

type Size = { width: number; height: number };

/** Размер картинки. Числа берём по одному, потому что `{ ...image }` у картинки браузера пуст. */
export function sizeOf({ image }: Texture): Size {
  const { width, height } = image as Size;
  return { width, height };
}

export const wholeOf = (size: Size): Area => ({ x: 0, y: 0, ...size });

/** Насколько чёткой остаётся картинка под острым углом. */
const sharpness = 4;

/** Картинка из новых точек на месте прежней картинки модели. */
export function replaceTexture(was: Texture, { data, width, height }: Pixels): Texture {
  const texture = new DataTexture(new Uint8Array(data.buffer), width, height);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = was.flipY;
  texture.channel = was.channel;
  texture.wrapS = was.wrapS;
  texture.wrapT = was.wrapT;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = sharpness;
  texture.needsUpdate = true;
  return texture;
}
