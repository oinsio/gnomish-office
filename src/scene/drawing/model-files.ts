import type { AnimationClip, Group } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { type PropRole, propRoles, type SingleModelRole, singleModelRoles } from "../roles.ts";
import type { SceneOrder } from "../scene-order.ts";

/** Готовые модели проекта сжаты, поэтому загрузчику нужен распаковщик. */
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** Загруженные файлы. При новом входе в цех их не нужно ни скачивать, ни разбирать заново. */
const loaded = new Map<string, Promise<ActorModel>>();

/** Модель персонажа и движения, которые записаны в её файле. */
export type ActorModel = { scene: Group; animations: AnimationClip[] };

function loadFile(address: string): Promise<ActorModel> {
  const known = loaded.get(address);
  if (known) return known;
  const loading = loader.loadAsync(address);
  loaded.set(address, loading);
  // Неудача не запоминается, чтобы при следующем входе попробовать снова.
  loading.catch(() => loaded.delete(address));
  return loading;
}

export type PropModels = Record<PropRole, Group>;

export type SceneModels = {
  props: PropModels;
  /** Модели ролей. Их нет у набора, который назвал модели гномов. */
  actors: Partial<Record<SingleModelRole, ActorModel>>;
  /** Модели гномов по названиям и файлы с их вещами и причёсками. */
  gnomes: Record<string, ActorModel>;
  shelves: Group[];
  /** Модели котёнка по кодам окрасов. У окрасов, заданных краской, модель одна. */
  kittens: Record<string, ActorModel>;
};

/** Загружает файлы и раскладывает модели под теми же именами. */
async function loadNamed(files: readonly (readonly [name: string, file: string])[]) {
  const models = await Promise.all(
    files.map(async ([name, file]) => [name, await loadFile(file)] as const),
  );
  return Object.fromEntries(models);
}

async function loadProps(passports: SceneOrder["passports"]): Promise<PropModels> {
  const models = await loadNamed(propRoles.map((role) => [role, passports[role].file]));
  return Object.fromEntries(
    Object.entries(models).map(([role, { scene }]) => [role, scene]),
  ) as PropModels;
}

const loadActors = (passports: SceneOrder["passports"]): Promise<SceneModels["actors"]> =>
  loadNamed(
    singleModelRoles.flatMap((role) => {
      const { file } = passports[role];
      return file === undefined ? [] : [[role, file] as const];
    }),
  );

// Requirement: scene/gnome-appearance / Готовая модель не загрузилась
/** Модели предметов и персонажей. Если не пришла хотя бы одна, цех не построить. */
export async function loadModels({
  passports,
  gnomes: crew,
}: Pick<SceneOrder, "passports" | "gnomes">): Promise<SceneModels> {
  const gnomeFiles = Object.entries(crew?.models ?? {});
  const [props, actors, gnomes, shelves, kittens] = await Promise.all([
    loadProps(passports),
    loadActors(passports),
    loadNamed(gnomeFiles.map(([name, { file }]) => [name, file])),
    Promise.all((crew?.shelves ?? []).map(({ file }) => loadFile(file))),
    loadNamed(passports.kitten.coats.map(({ code, file }) => [code, file])),
  ]);
  return { props, actors, gnomes, shelves: shelves.map(({ scene }) => scene), kittens };
}
