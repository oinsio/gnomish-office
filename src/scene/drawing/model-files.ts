import type { AnimationClip, Group } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { type PropRole, propRoles } from "../roles.ts";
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

export type SceneModels = { props: PropModels; worker: ActorModel };

async function loadProps(passports: SceneOrder["passports"]): Promise<PropModels> {
  const models = await Promise.all(
    propRoles.map(async (role) => [role, (await loadFile(passports[role].file)).scene] as const),
  );
  return Object.fromEntries(models) as PropModels;
}

/** Модели предметов и гнома-работника. Если не пришла хотя бы одна, цех не построить. */
export async function loadModels(passports: SceneOrder["passports"]): Promise<SceneModels> {
  const [props, worker] = await Promise.all([
    loadProps(passports),
    loadFile(passports.worker.file),
  ]);
  return { props, worker };
}
