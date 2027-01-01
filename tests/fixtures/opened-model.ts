import { readFileSync } from "node:fs";
import { extname } from "node:path";
import type { Page } from "@playwright/test";

const address = "http://models.test";
const contentTypes: Record<string, string> = {
  ".js": "text/javascript",
  ".glb": "model/gltf-binary",
};
/** Пустая страница, которая знает, где лежит библиотека трёхмерной графики цеха. */
const emptyPage = `<!doctype html><script type="importmap">${JSON.stringify({
  imports: { three: "/three/build/three.module.js", "three/addons/": "/three/examples/jsm/" },
})}</script>`;

/** Что нашла в файле модели библиотека трёхмерной графики. */
export type OpenedModel = { parts: string[]; motions: string[] };

/** Открывает файл модели той же библиотекой, которой пользуется цех, с её распаковщиком. */
export async function openModel(page: Page, file: string): Promise<OpenedModel> {
  await page.route(`${address}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: emptyPage });
    const path = pathname === "/model.glb" ? file : `node_modules${pathname}`;
    const contentType = contentTypes[extname(path)] as string;
    return route.fulfill({ contentType, body: readFileSync(path) });
  });
  await page.goto(address);
  return page.evaluate(async () => {
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const { MeshoptDecoder } = await import("three/addons/libs/meshopt_decoder.module.js");
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene, animations } = await loader.loadAsync("/model.glb");
    const parts: string[] = [];
    scene.traverse((each) => {
      if ("isMesh" in each) parts.push(each.name);
    });
    return { parts, motions: animations.map(({ name }) => name) };
  });
}
