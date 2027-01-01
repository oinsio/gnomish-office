import { assembleModel } from "../../models/build/assemble-model.ts";
import type { ModelDescription } from "../../models/build/model-description.ts";
import { tinyDescription } from "./tiny-description.ts";

/** Собирает крошечную модель. Вместо браузера картинку «сжимает» копирование. */
export const assembleTiny = (changes: Partial<ModelDescription> = {}) =>
  assembleModel(
    { model: "pebble", url: "", description: tinyDescription(changes) },
    { compressPicture: async ({ color }) => Buffer.from(color), crewSize: 1, isDraft: false },
  );
