import { AmbientLight, DirectionalLight, Group, HemisphereLight, PointLight } from "three";
import type { SceneLook } from "../look/scene-look.ts";
import type { Area, FloorPlan } from "../plan/floor-plan.ts";

const shadow = { pixels: 4096, bias: -0.0006, normalBias: 0.03, margin: 3 };
/**
 * Ровный белый свет заменяет отражения. Их пришлось бы считать при каждом входе, и без видеокарты
 * это занимает почти секунду.
 */
const glow = { color: "#ffffff", intensity: 0.9 };
/** Лампа висит под потолком, которого в цехе не видно. */
const lamp = { color: "#ffa25c", height: 3.6, reach: 13, fading: 1.7 };

function createSun({ sun }: SceneLook["outside"], { width, depth }: Area, strength: number) {
  const light = new DirectionalLight(sun.color, sun.intensity * strength);
  const radius = Math.hypot(width, depth) / 2 + shadow.margin;
  const { x, y, z } = sun.from;
  const distance = (2 * radius) / Math.hypot(x, y, z);
  light.position.set(x * distance, y * distance, z * distance);
  light.castShadow = true;
  light.shadow.mapSize.set(shadow.pixels, shadow.pixels);
  light.shadow.bias = shadow.bias;
  light.shadow.normalBias = shadow.normalBias;
  const { camera } = light.shadow;
  Object.assign(camera, { left: -radius, right: radius, top: radius, bottom: -radius });
  camera.far = 2 * distance * Math.hypot(x, y, z);
  camera.updateProjectionMatrix();
  return light;
}

function createLamp({ x, z }: Area, intensity: number): PointLight {
  const light = new PointLight(lamp.color, intensity, lamp.reach, lamp.fading);
  light.position.set(x, lamp.height, z);
  return light;
}

/** Свет в зале: солнце или луна с тенями, свет неба и лампы над зонами. */
export function createLights(plan: FloorPlan, { room, outside }: SceneLook): Group {
  const { air, lamps } = outside;
  const whole: Area = { x: 0, z: 0, ...plan.hall };
  const lights = new Group();
  lights.add(
    createSun(outside, whole, room.sunlight),
    new AmbientLight(glow.color, glow.intensity),
    new HemisphereLight(air.above, air.below, air.intensity * room.airlight),
    ...[plan.checkersArea, plan.restArea, plan.waitingArea, whole].map((area) =>
      createLamp(area, lamps * room.lamplight),
    ),
  );
  return lights;
}

export function removeLights(lights: Group) {
  for (const light of lights.children) {
    if (light instanceof DirectionalLight) light.dispose();
  }
  lights.removeFromParent();
}
