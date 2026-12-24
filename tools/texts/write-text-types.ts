import { readFileSync, writeFileSync } from "node:fs";

const englishFile = "src/ui/locales/en.json";
const typesFile = "src/ui/interface-language/english-texts.gen.d.ts";

const { _meta, ...texts } = JSON.parse(readFileSync(englishFile, "utf8"));

// Запись JSON подходит и как тип TypeScript. Так он знает сами тексты, а не только то, что это строки.
writeFileSync(
  typesFile,
  `// Файл создаёт tools/texts/write-text-types.ts из ${englishFile}. Не правь его вручную.
export type EnglishTexts = ${JSON.stringify(texts, null, 2)};
`,
);
