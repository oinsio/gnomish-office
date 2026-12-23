import type texts from "../locales/en.json";

// Английский файл полный, поэтому по нему TypeScript находит опечатку в имени текста.
declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: Omit<typeof texts, "_meta"> };
  }
}
