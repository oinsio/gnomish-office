import { builtinModules } from "node:module";

const nodeModules = builtinModules.filter((name) => !name.startsWith("_"));

/** Границы контекстов из docs/context-map.md. Номера правил взяты из конца этого документа. */
export default {
  forbidden: [
    {
      name: "workshop-stands-alone",
      comment: "Правило 1. «Цех» не зависит от других контекстов, библиотек показа, сети и файлов.",
      severity: "error",
      from: { path: "^src/workshop/" },
      to: { pathNot: "^src/(workshop|shared)/" },
    },
    {
      name: "factory-files-only-in-observation",
      comment: "Правило 2. К файлам компьютера обращаются только «Наблюдение» и src/app.",
      severity: "error",
      from: { path: "^src/", pathNot: ["^src/(observation|app)/", "\\.test\\.tsx?$"] },
      to: { dependencyTypes: ["core"] },
    },
    {
      name: "ui-sees-only-contract",
      comment: "«Интерфейс» видит у «Наблюдения» только вид списка.",
      severity: "error",
      from: { path: "^src/ui/" },
      to: { path: "^src/observation/", pathNot: "^src/observation/contract\\.ts$" },
    },
    {
      name: "only-open-files",
      comment: "Правило 5. У чужого контекста открыты только файлы прямо в его папке.",
      severity: "error",
      from: { path: "^src/([^/]+)/" },
      to: { path: "^src/(?!app/)[^/]+/[^/]+/", pathNot: "^src/$1/" },
    },
    {
      name: "contexts-do-not-know-app",
      comment: "Папка app соединяет контексты, а они о ней не знают.",
      severity: "error",
      from: { path: "^src/(?!app/)" },
      to: { path: "^src/app/" },
    },
    {
      name: "shared-stands-alone",
      comment: "Общий код не знает слов предметной области и ни от кого не зависит.",
      severity: "error",
      from: { path: "^src/shared/" },
      to: { path: "^src/(?!shared/)" },
    },
    {
      name: "view-only-shows",
      comment:
        "Представление рисует готовое. Ему доступны React, стили, имена клавиш и другие представления.",
      severity: "error",
      from: { path: "-view\\.tsx$" },
      to: {
        pathNot: [
          "-view\\.(tsx|css)$",
          "-view-model\\.ts$",
          "^src/ui/keyboard\\.ts$",
          "node_modules/(@types/)?react/",
        ],
      },
    },
    {
      name: "view-gets-model-ready",
      comment:
        "Представление знает только вид своей модели. Запускает модель тот, кто их соединяет.",
      severity: "error",
      from: { path: "-view\\.tsx$" },
      to: { path: "-view-model\\.ts$", dependencyTypesNot: ["type-only"] },
    },
    {
      name: "view-model-without-look",
      comment: "Модель представления не знает, как её показывают, поэтому вид можно заменить.",
      severity: "error",
      from: { path: "-view-model\\.ts$" },
      to: { path: "\\.(tsx|css)$" },
    },
    {
      name: "only-listed-libraries",
      comment: "Библиотека записана в package.json и найдена.",
      severity: "error",
      from: {},
      to: { dependencyTypes: ["npm-no-pkg", "npm-unknown", "unknown"] },
    },
    {
      name: "only-existing-files",
      comment: "Код обращается к файлу, которого нет.",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: "page-without-node",
      comment: "Страница работает в браузере, поэтому возможностей Node.js у неё нет.",
      severity: "error",
      from: { path: "^src/app/page\\.tsx$" },
      to: { path: `^(${nodeModules.join("|")})$`, reachable: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      extensions: [".ts", ".tsx", ".js", ".json", ".css"],
      exportsFields: ["exports"],
      conditionNames: ["import", "node", "default", "types"],
    },
  },
};
