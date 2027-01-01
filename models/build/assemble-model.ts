import { BuildStep, runStep } from "./build-failure.ts";
import type { NamedDescription } from "./description-files.ts";
import { creditOrigin } from "./licenses.ts";
import type { Bone, Motion, Part, Picture } from "./model-description.ts";
import { bindBones } from "./model-file/bind-bones.ts";
import { writeModelFile } from "./model-file/write-model-file.ts";
import { createSheetCrew } from "./sheets/sheet-crew.ts";
import { createSheetPainter } from "./sheets/sheet-painter.ts";

export type AssemblyTools = {
  compressPicture: (picture: Picture) => Promise<Buffer>;
  crewSize: number;
  isDraft: boolean;
};

const mapSheets = async <From, To>(
  sheets: Record<string, From>,
  change: (sheet: From, name: string) => Promise<To>,
): Promise<Record<string, To>> => {
  const changed: Record<string, To> = {};
  for (const [name, sheet] of Object.entries(sheets)) changed[name] = await change(sheet, name);
  return changed;
};

const isComplete = (numbers: ArrayLike<number>) => {
  for (let i = 0; i < numbers.length; i++) if (!Number.isFinite(numbers[i])) return false;
  return true;
};

function checkParts(parts: Part[]): Part[] {
  if (parts.length === 0) throw new Error("в модели нет ни одной части");
  const broken = parts.find(({ points, normals, uv }) => ![points, normals, uv].every(isComplete));
  if (broken) throw new Error(`у части ${broken.name} есть вершина без координат`);
  return parts;
}

function checkMotions(motions: Motion[], bones: Bone[]): Motion[] {
  const known = new Set(bones.map(({ name }) => name));
  for (const { name, tracks } of motions) {
    const lost = tracks.find((track) => !known.has(track.name));
    if (lost) throw new Error(`движение ${name} называет кость ${lost.name}, которой нет`);
  }
  return motions;
}

/** Собирает одну модель в несжатый файл. */
export async function assembleModel(
  { model, url, description }: NamedDescription,
  { compressPicture, crewSize, isDraft }: AssemblyTools,
): Promise<{ file: Buffer; triangles: number }> {
  const step = <T>(name: BuildStep, work: () => T | Promise<T>) => runStep(model, name, work);
  const crews: { dismiss: () => Promise<unknown> }[] = [];
  function openSheet(sheet: (typeof description.sheets)[string], name: string) {
    const crew = createSheetCrew({ descriptionUrl: url, sheet: name }, crewSize);
    crews.push(crew);
    return createSheetPainter(sheet, isDraft, crew);
  }

  try {
    const { painters, shaped, parts } = await step(BuildStep.shape, async () => {
      const painters = await mapSheets(description.sheets, async (sheet, name) =>
        openSheet(sheet, name),
      );
      const shaped = await mapSheets(painters, (painter) => painter.shape());
      return { painters, shaped, parts: checkParts(description.parts(shaped)) };
    });
    const images = await step(BuildStep.paint, async () => {
      const painted = await mapSheets(painters, (painter, name) =>
        painter.paint(shaped[name] as (typeof shaped)[string]),
      );
      const compressed: Buffer[] = [];
      for (const picture of description.pictures(painted, isDraft)) {
        compressed.push(await compressPicture(picture));
      }
      return compressed;
    });
    const { bones, bound } = await step(BuildStep.skeleton, () => {
      const bones = description.bones(parts);
      return { bones, bound: parts.map((part) => bindBones(part, bones)) };
    });
    const motions = await step(BuildStep.motions, () =>
      checkMotions(description.motions(parts), bones),
    );
    const file = await step(BuildStep.writing, () =>
      writeModelFile({
        parts: bound,
        bones,
        motions,
        materials: description.materials,
        images,
        about: { title: description.title, license: creditOrigin(description.origin) },
      }),
    );
    return { file, triangles: parts.reduce((sum, { triangles }) => sum + triangles.length / 3, 0) };
  } finally {
    await Promise.all(crews.map((crew) => crew.dismiss()));
  }
}
