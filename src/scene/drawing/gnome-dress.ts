import { type Group, type MeshStandardMaterial, type Object3D, Skeleton } from "three";
import { type Costume, describeCostume } from "../catalog/gnome-costume.ts";
import type { GnomeCrew } from "../catalog/gnome-crew.ts";
import type { HairStrands } from "../catalog/hair-strands.ts";
import type { Motion } from "../catalog/model-passport.ts";
import type { Appearance, Trait } from "../roles.ts";
import { enclose } from "./body-sphere.ts";
import { dyeMaterial } from "./hair-dye.ts";
import { type HungHair, hangHair } from "./living-hair.ts";
import { dyeRoots } from "./paint/hair-roots.ts";
import { showCell } from "./paint/sheet-cell.ts";
import { nameInFile } from "./part-names.ts";
import { listSkinnedParts, type SkinnedPart } from "./skinned-parts.ts";

/** Части всех файлов с вещами и причёсками по именам. */
export type Shelves = ReadonlyMap<string, SkinnedPart>;

export const readShelves = (shelves: readonly Group[]): Shelves =>
  new Map(shelves.flatMap(listSkinnedParts).map((part) => [nameInFile(part), part]));

/** Черта, вещи которой висят на прядях, а не на теле. */
const hairTrait = "hairdo" satisfies Trait;

/** Тело гнома и всё, что у него меняет облик. */
function readBody(body: Object3D, { body: named }: GnomeCrew) {
  const own = new Map(listSkinnedParts(body).map((part) => [nameInFile(part), part]));
  const partOf = (name: string | undefined) => (name === undefined ? undefined : own.get(name));
  const [first] = own.values();
  if (!first) throw new Error("В файле модели гнома нет ни одной части");
  const hair = partOf(named?.hair);
  const head = partOf(named?.head);
  return {
    body,
    own,
    skeleton: first.skeleton,
    hair,
    head,
    eyes: partOf(named?.eyes),
    /** Материалы из файла. К ним гном возвращается, когда краску смыли. */
    plain: { hair: hair?.material, head: head?.material },
  };
}
type Gnome = ReturnType<typeof readBody>;

/** Гном, вещи всех гномов и правила набора о них. */
type Dressing = { gnome: Gnome; shelves: Shelves; crew: GnomeCrew };

/** Возвращает волосам и корням волос на голове цвет модели. */
function washHair({ hair, head, plain }: Gnome) {
  if (hair && plain.hair) hair.material = plain.hair;
  if (head && plain.head) head.material = plain.head;
}

/** Красит волосы, брови и корни волос на голове. */
function dyeOwnHair({ hair, head, plain }: Gnome, color: string, skin: string) {
  if (!hair || !plain.hair) return;
  const { material, was } = dyeMaterial(plain.hair, color);
  hair.material = material;
  if (head && plain.head) head.material = dyeRoots(plain.head, { color, was, skin });
}

/** Общая картинка глаз лежит в файле с вещами, потому что глаза за стеклом рисуются с неё же. */
const findEyeMaterial = (shelves: Shelves, name: string | undefined) =>
  [...shelves.values()].find(({ material }) => material.name === name && material.map)?.material;

/** Красит гнома по облику: волосы и собственные глаза. */
function colorGnome({ gnome, shelves, crew }: Dressing, { dye, eyes }: Costume) {
  washHair(gnome);
  if (dye !== undefined && crew.body) dyeOwnHair(gnome, dye, crew.body.skin);
  const eyeMaterial = findEyeMaterial(shelves, crew.body?.materials.eyes);
  if (gnome.eyes && eyeMaterial && eyes) gnome.eyes.material = showCell(eyeMaterial, eyes);
}

/** Материал вещи: волосы красятся вместе с бровями, глаз и стекло берут свой рисунок. */
function materialOf(
  source: MeshStandardMaterial,
  { gnome, crew }: Dressing,
  { eyesBehindGlass, glass }: Costume,
): MeshStandardMaterial {
  const { hair, eyes, glass: glasses } = crew.body?.materials ?? {};
  if (source.name === hair) return gnome.hair?.material ?? source;
  if (source.name === eyes && eyesBehindGlass) return showCell(source, eyesBehindGlass);
  if (source.name === glasses && glass) return showCell(source, glass);
  return source;
}

/** Скелет для вещей одного файла: кости гнома в том порядке, который нужен этому файлу. */
function fitSkeleton(shelf: Skeleton, { bones }: Skeleton): Skeleton {
  const known = new Map(bones.map((bone) => [nameInFile(bone), bone]));
  const [root] = bones;
  const fitted = shelf.bones.map((bone) => known.get(nameInFile(bone)) ?? root ?? bone);
  return new Skeleton(fitted, shelf.boneInverses);
}

/** Подбирает вещам скелет: причёска висит на своих прядях, остальное держится на теле. */
function createTailor({ gnome, crew }: Dressing, hairdo: string) {
  const fitted = new Map<Skeleton["boneInverses"], Skeleton>();
  let hair: HungHair | undefined;

  function hang(shelf: Skeleton, strands: HairStrands): Skeleton {
    hair ??= hangHair({ body: gnome.body, skeleton: gnome.skeleton, strands }, shelf, hairdo);
    return hair.skeleton;
  }

  function skeletonFor(shelf: Skeleton, trait: Trait): Skeleton {
    if (trait === hairTrait && crew.strands) return hang(shelf, crew.strands);
    const known = fitted.get(shelf.boneInverses) ?? fitSkeleton(shelf, gnome.skeleton);
    fitted.set(shelf.boneInverses, known);
    return known;
  }

  function remove() {
    for (const skeleton of fitted.values()) skeleton.dispose();
    hair?.remove();
  }
  return { skeletonFor, hair: () => hair, remove };
}

/** Надевает на гнома копию вещи из файла. */
function wearCopy(source: SkinnedPart, dressing: Dressing, costume: Costume, skeleton: Skeleton) {
  const { gnome, crew } = dressing;
  const part = source.clone() as SkinnedPart;
  part.material = materialOf(source.material, dressing, costume);
  part.castShadow = source.material.name !== crew.body?.materials.glass;
  gnome.body.add(part);
  part.bind(skeleton, source.bindMatrix);
  return part;
}

/** Надевает на гнома всё, что называет облик. */
function putOn(dressing: Dressing, appearance: Appearance) {
  const { gnome, shelves, crew } = dressing;
  const costume = describeCostume(crew, appearance);
  // Гнома красят до вещей, потому что причёска берёт материал его собственных волос.
  colorGnome(dressing, costume);
  const tailor = createTailor(dressing, appearance.values.hairdo ?? "");
  const covered = costume.covered.flatMap((name) => gnome.own.get(name) ?? []);
  const worn = costume.worn.flatMap(({ part: name, trait }) => {
    const source = shelves.get(name);
    if (!source) return [];
    const skeleton = tailor.skeletonFor(source.skeleton, trait);
    return [{ trait, part: wearCopy(source, dressing, costume, skeleton) }];
  });

  // Requirement: scene/gnome-appearance / Вещь снята на время движения
  /** Прячет то, что закрыто вещами, и вещи, которые снимают на время движения. */
  function suit(motion: Motion | undefined) {
    for (const part of covered) part.visible = false;
    for (const { trait, part } of worn) part.visible = !motion?.without?.includes(trait);
  }

  function remove() {
    for (const { part } of worn) part.removeFromParent();
    for (const part of covered) part.visible = true;
    tailor.remove();
  }
  enclose(gnome.body);
  return { appearance, suit, hair: tailor.hair, remove };
}

// Requirement: scene/gnome-appearance / Гном одет по облику
// Requirement: scene/gnome-appearance / Глаза за очками
/** Одевает гнома и переодевает его, когда облик стал другим. */
export function dressGnome(body: Object3D, shelves: Shelves, crew: GnomeCrew) {
  const dressing = { gnome: readBody(body, crew), shelves, crew };
  let clothes: ReturnType<typeof putOn> | undefined;

  function wear(appearance: Appearance) {
    if (appearance === clothes?.appearance) return;
    clothes?.remove();
    clothes = putOn(dressing, appearance);
  }
  const hair = () => clothes?.hair();
  return {
    wear,
    suit: (motion: Motion | undefined) => clothes?.suit(motion),
    /** Двигает пряди. Гном к этому мигу уже принял позу. */
    move: (seconds: number) => hair()?.move(seconds),
    /** Просит показать пряди в покое, когда придёт следующий кадр. */
    rest: () => hair()?.rest(),
    remove: () => clothes?.remove(),
  };
}
