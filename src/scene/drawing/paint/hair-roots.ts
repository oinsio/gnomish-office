import { Color, type MeshStandardMaterial, SRGBColorSpace } from "three";
import { brightest, type Rgb } from "./colors.ts";
import { findOrMake, type MadeMaterials } from "./made-materials.ts";

const dyedHeads: MadeMaterials<MeshStandardMaterial> = new WeakMap();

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
