import { mix } from "./numbers.ts";

const { floor } = Math;
const wholeRange = 4294967296;

/** Случайное на вид число от 0 до 1. У одного места оно всегда одно и то же. */
function scatter(i: number, j: number, k: number): number {
  let bits = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177);
  bits = Math.imul(bits ^ (bits >>> 13), 1103515245);
  return ((bits ^ (bits >>> 16)) >>> 0) / wholeRange;
}

const smooth = (share: number) => share * share * (3 - 2 * share);

/**
 * Плавный шум от -1 до 1. Он одинаков при каждой сборке, поэтому и модели от запуска к запуску не
 * меняются.
 */
export function noise(x: number, y: number, z: number): number {
  const i = floor(x);
  const j = floor(y);
  const k = floor(z);
  const u = smooth(x - i);
  const v = smooth(y - j);
  const w = smooth(z - k);
  const alongX = (dj: number, dk: number) =>
    mix(scatter(i, j + dj, k + dk), scatter(i + 1, j + dj, k + dk), u);
  const near = mix(alongX(0, 0), alongX(1, 0), v);
  const far = mix(alongX(0, 1), alongX(1, 1), v);
  return mix(near, far, w) * 2 - 1;
}

/** Складывает несколько слоёв шума, каждый вдвое мельче и слабее прежнего. */
export function layeredNoise(px: number, py: number, pz: number, layers = 3): number {
  let [x, y, z] = [px, py, pz];
  let sum = 0;
  let strength = 0.5;
  for (let layer = 0; layer < layers; layer++) {
    sum += strength * noise(x, y, z);
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 5.3;
    z = z * 2.03 + 9.7;
    strength *= 0.5;
  }
  return sum;
}

/** Ряд случайных на вид чисел от 0 до 1. Одинаковое начало даёт одинаковый ряд. */
export function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 1 | state);
    state = (state + 0x6d2b79f5) | 0;
    let bits = Math.imul(state ^ (state >>> 15), 1 | state);
    bits = (bits + Math.imul(bits ^ (bits >>> 7), 61 | bits)) ^ bits;
    return ((bits ^ (bits >>> 14)) >>> 0) / wholeRange;
  };
}

/** Случайное число между двумя. */
export const createSpread =
  (random: () => number) =>
  (from: number, to: number): number =>
    from + (to - from) * random();
