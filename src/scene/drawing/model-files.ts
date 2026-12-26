import type { Group } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { type PropRole, propRoles } from "../roles.ts";
import type { SceneOrder } from "../scene-order.ts";

const loader = new GLTFLoader();
/** Загруженные файлы. При новом входе в цех их не нужно ни скачивать, ни разбирать заново. */
const loaded = new Map<string, Promise<Group>>();

function loadFile(address: string): Promise<Group> {
  const known = loaded.get(address);
  if (known) return known;
  const loading = loader.loadAsync(address).then(({ scene }) => scene);
  loaded.set(address, loading);
  // Неудача не запоминается, чтобы при следующем входе попробовать снова.
  loading.catch(() => loaded.delete(address));
  return loading;
}

export type PropModels = Record<PropRole, Group>;

/** Модели всех предметов набора. Если не пришла хотя бы одна, цех не построить. */
export async function loadProps(passports: SceneOrder["passports"]): Promise<PropModels> {
  const models = await Promise.all(
    propRoles.map(async (role) => [role, await loadFile(passports[role].file)] as const),
  );
  return Object.fromEntries(models) as PropModels;
}
