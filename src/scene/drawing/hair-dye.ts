import {
  Color,
  type Material,
  type MeshStandardMaterial,
  SRGBColorSpace,
  type Texture,
} from "three";
import { blendInto, brightest, clampShare, type Rgb, readColor } from "./paint/colors.ts";
import { type Pixels, readPixels, replaceTexture, sizeOf, wholeOf } from "./paint/pixels.ts";

/** Волосы и брови занимают верхнюю половину картинки прядей, а белая борода нижнюю. */
const dyedShare = 1 / 2;
/** Насколько глаз чувствителен к красному, зелёному и синему. */
const visible = { red: 0.3, green: 0.59, blue: 0.11 };
/** Какие точки считаются тенью, серединой и светом: доли точек, которые темнее их. */
const levels = { shade: 0.03, middle: 0.5, light: 0.98 };
/** Насколько тень гуще краски, середина темнее её, а свет ближе к белому. */
const tones = { shade: 0.4, middle: 0.92, light: 0.24 };
const channels = 4;

/** Насколько ярка каждая точка. */
function measureBrightness(data: Uint8ClampedArray, count: number): Uint8ClampedArray {
  const brightness = new Uint8ClampedArray(count);
  for (let index = 0; index < count; index += 1) {
    const at = index * channels;
    const [red, green, blue] = [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0];
    brightness[index] = visible.red * red + visible.green * green + visible.blue * blue;
  }
  return brightness;
}

/** Средний цвет этих точек. */
function averageOf(data: Uint8ClampedArray, count: number): Rgb {
  const average: Rgb = [0, 0, 0];
  for (let at = 0; at < count * channels; at += channels) {
    for (let channel = 0; channel < average.length; channel += 1) {
      average[channel] = (average[channel] ?? 0) + (data[at + channel] ?? 0) / count;
    }
  }
  return average;
}

/** Самая частая яркость и яркость, темнее и светлее которой почти ничего нет. */
type Levels = Record<keyof typeof levels, number>;

function findLevels(brightness: Uint8ClampedArray): Levels {
  const sorted = Uint8ClampedArray.from(brightness).sort();
  const levelAt = (share: number) => sorted[Math.floor(sorted.length * share)] ?? 0;
  return {
    shade: levelAt(levels.shade),
    middle: levelAt(levels.middle),
    light: levelAt(levels.light),
  };
}

/** Картинка волос и всё, что нужно знать о ней до покраски. Для всех красок она одна. */
type HairPicture = { pixels: Pixels; brightness: Uint8ClampedArray; levels: Levels; was: Rgb };

/** Разбирает картинку волос: насколько ярка каждая точка и какого цвета волосы были. */
export function studyHair(pixels: Pixels): HairPicture {
  const { data, width, height } = pixels;
  const count = width * Math.floor(height * dyedShare);
  const brightness = measureBrightness(data, count);
  return { pixels, brightness, levels: findLevels(brightness), was: averageOf(data, count) };
}

/** Часть шкалы от одной яркости до другой и цвета на её концах. */
type Stretch = { from: number; to: number; start: Rgb; end: Rgb };

const colorAt = (value: number, { from, to, start, end }: Stretch): Rgb => {
  const color: Rgb = [...start];
  blendInto(color, end, clampShare((value - from) / (to - from || 1)));
  return color;
};

/** Цвет волос для каждой яркости: в тени краска гуще, на свету ближе к белому. */
function mixDye({ shade, middle, light }: Levels, color: string): Rgb[] {
  const dye = readColor(color);
  const dark = dye.map((value) => ((value * value) / brightest) * tones.shade) as Rgb;
  const usual = dye.map((value) => value * tones.middle) as Rgb;
  const bright = dye.map((value) => value + (brightest - value) * tones.light) as Rgb;
  const below = { from: shade, to: middle, start: dark, end: usual };
  const above = { from: middle, to: light, start: usual, end: bright };
  return Array.from({ length: brightest + 1 }, (_color, value) =>
    colorAt(value, value < middle ? below : above),
  );
}

// Requirement: scene/gnome-appearance / Цвет волос
/** Отдаёт картинку волос в этой краске. Светотень остаётся прежней. */
export function dyeHair({ pixels, brightness, levels }: HairPicture, color: string): Pixels {
  const dye = mixDye(levels, color);
  const data = pixels.data.slice();
  for (let index = 0; index < brightness.length; index += 1) {
    const dyed = dye[brightness[index] ?? 0] ?? [];
    for (let channel = 0; channel < dyed.length; channel += 1) {
      data[index * channels + channel] = dyed[channel] ?? 0;
    }
  }
  return { ...pixels, data };
}

const pictures = new WeakMap<Texture, HairPicture>();

function findPicture(map: Texture): HairPicture {
  const size = sizeOf(map);
  const picture = pictures.get(map) ?? studyHair(readPixels(map, size, wholeOf(size)));
  pictures.set(map, picture);
  return picture;
}

type DyedHair = { material: MeshStandardMaterial; was: Rgb };
const dyedHair = new WeakMap<Material, Map<string, DyedHair>>();
const dyedHeads = new WeakMap<Material, Map<string, MeshStandardMaterial>>();

/** Отдаёт готовое, а если его ещё нет, готовит и запоминает. */
function findOrMake<Made>(
  store: WeakMap<Material, Map<string, Made>>,
  source: Material,
  color: string,
  make: () => Made,
): Made {
  const known = store.get(source) ?? new Map<string, Made>();
  store.set(source, known);
  const ready = known.get(color) ?? make();
  known.set(color, ready);
  return ready;
}

/** Материал волос, окрашенный этой краской. Картинка рисуется один раз на модель и краску. */
export function dyeMaterial(source: MeshStandardMaterial, color: string): DyedHair {
  return findOrMake(dyedHair, source, color, () => {
    const { map } = source;
    if (!map) return { material: source, was: [0, 0, 0] };
    const picture = findPicture(map);
    const material = source.clone();
    material.map = replaceTexture(map, dyeHair(picture, color));
    return { material, was: picture.was };
  });
}

/**
 * Корни волос и основа бороды нарисованы на коже головы и видны между прядями. Поэтому видеокарта
 * красит на голове всё, что цветом ближе к прежним волосам, чем к коже. У седых волос своего цвета
 * нет, и их корни остаются как были.
 */
const rootShader = `#include <map_fragment>
  {
    const vec3 eye = vec3(.21, .72, .07), third = vec3(1. / 3.);
    vec3 color = diffuseColor.rgb, tone = color - dot(color, third);
    vec3 hair = hairWas - dot(hairWas, third), face = normalize(skin - dot(skin, third));
    float strength = length(hair);
    hair /= max(strength, 1e-5);
    float apart = 1. - dot(hair, face);
    float nearer = dot(tone, hair - face) / max(length(tone), 1e-5);
    float bright = max(max(color.r, color.g), max(color.b, 1e-4));
    float share = smoothstep(-.4 * apart, .4 * apart, nearer)
      * smoothstep(.08, .25, length(tone) / bright) * step(.02, strength);
    vec3 dyed = hairNow * min(1.4, dot(color, eye) / max(dot(hairWas, eye), 1e-4));
    diffuseColor.rgb = mix(color, dyed, share);
  }`;

/** Материал головы, на котором корни волос окрашены той же краской. */
export function dyeRoots(
  head: MeshStandardMaterial,
  { color, was, skin }: { color: string; was: Rgb; skin: string },
): MeshStandardMaterial {
  return findOrMake(dyedHeads, head, color, () => {
    const material = head.clone();
    const [red, green, blue] = was.map((value) => value / brightest) as Rgb;
    const uniforms = {
      hairWas: { value: new Color().setRGB(red, green, blue, SRGBColorSpace) },
      hairNow: { value: new Color(color) },
      skin: { value: new Color(skin) },
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      const painted = shader.fragmentShader.replace("#include <map_fragment>", rootShader);
      shader.fragmentShader = `uniform vec3 hairWas, hairNow, skin;\n${painted}`;
    };
    material.customProgramCacheKey = () => "roots";
    return material;
  });
}
