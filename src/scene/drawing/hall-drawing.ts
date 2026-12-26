import { BoxGeometry, Group, type Material, Mesh, MeshStandardMaterial, type Texture } from "three";
import type { ModelPassport } from "../catalog/model-passport.ts";
import type { Tint } from "../look/scene-look.ts";
import { describeLook } from "../look/scene-look.ts";
import { type Placement, WallSide } from "../plan/floor-plan.ts";
import type { PropRole } from "../roles.ts";
import type { SceneOrder } from "../scene-order.ts";
import { drawCopies, removeCopies } from "./copies.ts";
import type { PropModels } from "./model-files.ts";
import { drawSignTexture } from "./sign-texture.ts";

type Room = ReturnType<typeof describeLook>["room"];

/** Комнату красит тема, а мебель остаётся такой, какой её сделал набор. */
const tintsOf = ({ floorTint, wallTint }: Room): Partial<Record<PropRole, Tint>> => ({
  floor: floorTint,
  wall: wallTint,
  window: wallTint,
  doorway: wallTint,
});

/** Основание, на котором стоит зал. Оно чуть шире стен. */
const base = { margin: 1.2, height: 0.5, gap: 0.02 };

function drawBase({ plan }: SceneOrder, room: Room) {
  const { width, depth } = plan.hall;
  const drawn = new Mesh(
    new BoxGeometry(width + base.margin, base.height, depth + base.margin),
    new MeshStandardMaterial({ color: room.base, roughness: 0.9 }),
  );
  drawn.position.y = -base.height / 2 - base.gap;
  drawn.receiveShadow = true;
  return drawn;
}

/** Группирует предметы по ролям: копии одной модели рисуются вместе. */
const byRole = (placements: readonly Placement[]) =>
  Object.entries(Object.groupBy(placements, ({ role }) => role)) as [PropRole, Placement[]][];

function applyTint({ color }: MeshStandardMaterial, { red, green, blue }: Tint) {
  color.setRGB(color.r * red, color.g * green, color.b * blue);
}

type Paint = { accent: string; tint: Tint | undefined; signTexture: Texture | undefined };

/** Копия материала модели: крашеные части в цвете акцента, на месте текста вывески картинка. */
function paintCopy(original: Material, passport: ModelPassport, paint: Paint): Material {
  const material = original.clone();
  if (!(material instanceof MeshStandardMaterial)) return material;
  const { accent, tint, signTexture } = paint;
  if (tint) applyTint(material, tint);
  if (passport.accentParts.includes(material.name)) material.color.set(accent);
  if (material.name === passport.textPart) material.map = signTexture ?? null;
  return material;
}

export type HallDrawing = {
  group: Group;
  walls: Record<WallSide, Group>;
  remove: () => void;
};

// Requirement: scene/workshop-hall / Предметы на местах плана
/** Рисует зал по плану предметами набора. */
export function drawHall(order: SceneOrder, models: PropModels): HallDrawing {
  const { plan, passports, sign, accent, theme, daytime } = order;
  const signTexture = sign && drawSignTexture(sign);
  const { room } = describeLook(theme, daytime);
  const tints = tintsOf(room);
  const copies: Group[] = [];

  function draw(placements: readonly Placement[]): Group {
    const group = new Group();
    for (const [role, places] of byRole(placements)) {
      const passport = passports[role];
      const paint = { accent, tint: tints[role], signTexture };
      const dress = (material: Material) => paintCopy(material, passport, paint);
      const drawn = drawCopies({ model: models[role], scale: passport.scale, places, dress });
      copies.push(drawn);
      group.add(drawn);
    }
    return group;
  }

  const drawnBase = drawBase(order, room);
  const walls: Record<WallSide, Group> = {
    // Вывеска висит на дальней стене и скрывается вместе с ней.
    [WallSide.far]: draw([...plan.walls.far, ...(sign ? [plan.signPlace] : [])]),
    [WallSide.near]: draw(plan.walls.near),
    [WallSide.left]: draw(plan.walls.left),
    [WallSide.right]: draw(plan.walls.right),
  };
  // Стена то скрыта, то видна. Если бы она бросала тень, свет в зале менялся бы от поворота камеры.
  for (const wall of Object.values(walls)) {
    wall.traverse((part) => {
      part.castShadow = false;
    });
  }
  const group = new Group();
  group.add(draw(plan.floor), draw(plan.furniture), drawnBase, ...Object.values(walls));

  function remove() {
    for (const drawn of copies) removeCopies(drawn);
    signTexture?.dispose();
    drawnBase.geometry.dispose();
    drawnBase.material.dispose();
    group.removeFromParent();
  }
  return { group, walls, remove };
}
