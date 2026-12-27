import type { AnimationClip, Group } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { type PropRole, propRoles, type SingleModelRole, singleModelRoles } from "../roles.ts";
import type { SceneOrder } from "../scene-order.ts";

const loader = new GLTFLoader();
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
  actors: Record<SingleModelRole, ActorModel>;
  /** Модели котёнка по кодам окрасов. */
  kittens: Record<string, ActorModel>;
};

async function loadProps(passports: SceneOrder["passports"]): Promise<PropModels> {
  const models = await Promise.all(
    propRoles.map(async (role) => [role, (await loadFile(passports[role].file)).scene] as const),
  );
  return Object.fromEntries(models) as PropModels;
}

async function loadActors(passports: SceneOrder["passports"]): Promise<SceneModels["actors"]> {
  const models = await Promise.all(
    singleModelRoles.map(async (role) => [role, await loadFile(passports[role].file)] as const),
  );
  return Object.fromEntries(models) as SceneModels["actors"];
}

async function loadKittens({ kitten }: SceneOrder["passports"]): Promise<SceneModels["kittens"]> {
  const models = await Promise.all(
    kitten.coats.map(async ({ code, file }) => [code, await loadFile(file)] as const),
  );
  return Object.fromEntries(models);
}

/** Модели предметов и персонажей. Если не пришла хотя бы одна, цех не построить. */
export async function loadModels(passports: SceneOrder["passports"]): Promise<SceneModels> {
  const [props, actors, kittens] = await Promise.all([
    loadProps(passports),
    loadActors(passports),
    loadKittens(passports),
  ]);
  return { props, actors, kittens };
}
