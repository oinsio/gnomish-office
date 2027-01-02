import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Group, Mesh, MeshStandardMaterial, Texture } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { vi } from "vitest";
import type { ActorModel } from "../../src/scene/drawing/model-files.ts";

const builtFolder = join(import.meta.dirname, "../../models/built");
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** Куски файла GLB: заголовок занимает 12 байт, а перед каждым куском стоят его длина и вид. */
const headerSize = 12;
const chunkHeaderSize = 8;

/**
 * Файл готовой модели без картинок. Раскрыть картинку умеет только браузер, а тестам хватает своих,
 * маленьких.
 */
function withoutPictures(name: string): ArrayBuffer {
  const file = readFileSync(join(builtFolder, `${name}.glb`));
  const from = headerSize + chunkHeaderSize;
  const to = from + file.readUInt32LE(headerSize);
  const {
    images: _images,
    textures: _textures,
    ...model
  } = JSON.parse(file.toString("utf8", from, to));
  const written = Buffer.from(
    JSON.stringify({
      ...model,
      materials: model.materials.map(({ name: material }: { name: string }) => ({
        name: material,
      })),
    }),
  );
  const described = Buffer.concat([written, Buffer.alloc((4 - (written.length % 4)) % 4, " ")]);
  const header = Buffer.from(file.subarray(0, from));
  header.writeUInt32LE(from + described.length + file.length - to, 8);
  header.writeUInt32LE(described.length, headerSize);
  const whole = Buffer.concat([header, described, file.subarray(to)]);
  return new Uint8Array(whole).buffer;
}

const opened = new Map<string, Promise<ActorModel>>();

/** Адрес, по которому загрузчик цеха получит готовую модель без картинок. */
export const addressOf = (name: string) =>
  `data:model/gltf-binary;base64,${Buffer.from(withoutPictures(name)).toString("base64")}`;

/** Открывает готовую модель заново. Её можно менять, и другим тестам это не помешает. */
export const openOwnBuilt = (name: string): Promise<ActorModel> =>
  loader.parseAsync(withoutPictures(name), "");

/** Открывает готовую модель проекта тем же загрузчиком, что и цех. */
export function openBuilt(name: string): Promise<ActorModel> {
  const model = opened.get(name) ?? openOwnBuilt(name);
  opened.set(name, model);
  return model;
}

type Size = { width: number; height: number };
type Point = readonly [red: number, green: number, blue: number];
/** Картинка, которую читает поддельный холст. Размер лежит не в ней самой, как и в браузере. */
class Picture {
  readonly #size: Size;
  readonly #colorAt: (x: number, y: number) => Point;
  constructor(size: Size, colorAt: (x: number, y: number) => Point) {
    this.#size = size;
    this.#colorAt = colorAt;
  }
  get width() {
    return this.#size.width;
  }
  get height() {
    return this.#size.height;
  }
  colorAt(x: number, y: number) {
    return this.#colorAt(Math.floor(x), Math.floor(y));
  }
}

/** Картинка модели, у которой цвет каждой точки говорит функция. */
export function pictureOf(size: Size, colorAt: (x: number, y: number) => Point): Texture {
  return new Texture(new Picture(size, colorAt));
}

/** Даёт картинку материалам с этим именем. */
export function givePicture(
  model: Group,
  material: string,
  pictures: Pick<Partial<MeshStandardMaterial>, "map" | "emissiveMap">,
) {
  model.traverse((part) => {
    if (!(part instanceof Mesh && part.material instanceof MeshStandardMaterial)) return;
    if (part.material.name === material) Object.assign(part.material, pictures);
  });
}

function createCanvas() {
  const canvas = { width: 0, height: 0, getContext: () => pen };
  let drawn = new Uint8ClampedArray();
  const pen = {
    drawImage(picture: Picture, ...[x, y, width, height]: [number, number, number, number]) {
      drawn = new Uint8ClampedArray(canvas.width * canvas.height * 4);
      for (let point = 0; point < canvas.width * canvas.height; point += 1) {
        const column = ((point % canvas.width) + 0.5) / canvas.width;
        const row = (Math.floor(point / canvas.width) + 0.5) / canvas.height;
        drawn.set([...picture.colorAt(x + column * width, y + row * height), 255], point * 4);
      }
    },
    getImageData: () => ({ data: drawn }),
  };
  return canvas;
}

/** Без браузера холста нет. Этот умеет только прочитать картинку из `pictureOf`. */
export const useFakeCanvas = () => vi.stubGlobal("document", { createElement: createCanvas });
