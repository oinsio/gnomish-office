import type { EnglishTexts } from "./english-texts.gen.d.ts";

// Английский файл полный, поэтому по нему TypeScript находит опечатку в имени текста и подстановки.
declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: EnglishTexts };
  }
}
