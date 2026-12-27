import type { EnglishTexts } from "./english-texts.gen.d.ts";

// Английский файл полный, поэтому по нему TypeScript находит опечатку в имени текста и подстановки.
// Наборы моделей приложение узнаёт из папок, поэтому у их текстов известен только вид.
declare module "i18next" {
  interface CustomTypeOptions {
    resources: {
      translation: EnglishTexts;
      [setTexts: `set-${string}`]: {
        name: string;
        coats: Record<string, string>;
        phrases: Record<string, Record<string, string>>;
      };
    };
  }
}
