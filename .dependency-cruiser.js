import { builtinModules } from "node:module";

const nodeModules = builtinModules.filter((name) => !name.startsWith("_"));

/**
 * Модели «Наблюдения». Они хранят правила предметной области и ничего не читают. Новая модель
 * добавляется строкой здесь.
 */
const observationModels = [
  "factory-status/observed-factory",
  "handed-tasks/handed-tasks",
  "observed-work/observed-work",
  "hidden-factories/hidden-list",
  "pipeline-reading/pipeline-knowledge",
  "pipeline-reading/check-interval",
  "law-reading/law-paths",
  "factory-executable/factory-executable",
  "awaiting-tasks/awaiting-knowledge",
  "awaiting-tasks/asking-schedule",
  "awaiting-tasks/known-targets",
];
const observationModel = `^src/observation/(${observationModels.join("|")})\\.ts$`;

/** Слова, общие для частей «Сцены»: роли предметов и персонажей и заказ. Решение 0012. */
const sceneWords = "^src/scene/(roles|scene-order)\\.ts$";
const sceneTest = "\\.test\\.ts$";

/** Границы контекстов из docs/context-map.md. Номера правил взяты из конца этого документа. */
export default {
  forbidden: [
    {
      name: "workshop-stands-alone",
      comment: "Правило 1. «Цех» не зависит от других контекстов, библиотек показа, сети и файлов.",
      severity: "error",
      from: { path: "^src/workshop/", pathNot: "\\.test\\.ts$" },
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
      to: {
        path: "^src/observation/",
        pathNot:
          "^src/observation/(hiding-|pipeline-|git-|documents-|law-|task-law-)?contract\\.ts$",
      },
    },
    {
      name: "only-open-files",
      comment: "Правило 5. У чужого контекста открыты только файлы прямо в его папке.",
      severity: "error",
      from: { path: "^src/([^/]+)/" },
      to: { path: "^src/(?!app/)[^/]+/[^/]+/", pathNot: "^src/$1/" },
    },
    {
      name: "observation-model-reads-nothing",
      comment:
        "Модель «Наблюдения» не обращается к диску, запуску программ и файлам, которые получают и преобразуют данные фабрики. Решение 0009.",
      severity: "error",
      from: { path: observationModel },
      to: {
        pathNot: [
          observationModel,
          "^src/observation/(hiding-|pipeline-|git-|documents-|law-|task-law-)?contract\\.ts$",
          "^src/observation/folder-reading/full-path\\.ts$",
          "^src/(shared|workshop)/",
          // Складывает пути как строки и к диску не обращается.
          "^(node:)?path$",
        ],
      },
    },
    {
      name: "tracker-stands-alone",
      comment: "«Трекер» не знает персонажей, сцены и форматов фабрики.",
      severity: "error",
      from: { path: "^src/tracker/", pathNot: "\\.test\\.ts$" },
      to: { pathNot: "^src/(tracker|workshop|shared)/" },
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
          // Строит из разметки элементы React. Решение 0019.
          "node_modules/(react-markdown|remark-gfm)/",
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
      name: "three-only-in-drawing",
      comment: "Библиотеку трёхмерной графики знает только рисование сцены. Решения 0011 и 0012.",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/scene/drawing/" },
      to: { path: "node_modules/(@types/)?three/" },
    },
    {
      name: "markdown-only-in-formatted-text",
      comment: "Чужую разметку показывает только «Оформленный текст». Решение 0019.",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/ui/formatted-text/" },
      to: { path: "node_modules/(react-markdown|remark-gfm)/" },
    },
    {
      name: "scene-plan-stands-alone",
      comment: "План цеха не знает моделей, оформления и рисования. Решение 0012.",
      severity: "error",
      from: { path: "^src/scene/plan/", pathNot: sceneTest },
      to: { pathNot: ["^src/scene/plan/", "^src/(shared|workshop)/", sceneWords] },
    },
    {
      name: "scene-movement-stands-alone",
      comment: "Движение не знает графики, оформления, моделей и рисования. Решение 0015.",
      severity: "error",
      from: { path: "^src/scene/movement/", pathNot: sceneTest },
      to: { pathNot: ["^src/scene/(movement|plan)/", "^src/(shared|workshop)/", sceneWords] },
    },
    {
      name: "scene-look-stands-alone",
      comment: "Оформление сцены не знает плана, моделей и рисования. Решение 0012.",
      severity: "error",
      from: { path: "^src/scene/look/", pathNot: sceneTest },
      to: { pathNot: ["^src/scene/look/", "^src/shared/", sceneWords] },
    },
    {
      name: "scene-catalog-stands-alone",
      comment: "Каталог моделей не знает плана, оформления и рисования. Решение 0012.",
      severity: "error",
      from: { path: "^src/scene/catalog/", pathNot: sceneTest },
      to: {
        pathNot: [
          "^src/scene/(catalog|model-sets)/",
          "^src/shared/",
          sceneWords,
          "node_modules/zod/",
        ],
      },
    },
    {
      name: "model-files-only-in-catalog",
      comment: "Правило 4. Файлы моделей и папки наборов знает только каталог моделей.",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/scene/(catalog|model-sets)/" },
      to: { path: ["^src/scene/model-sets/", "\\.(glb|gltf)$"] },
    },
    {
      name: "app-without-model-build",
      comment: "Приложение не обращается к сборке моделей. Решение 0020.",
      severity: "error",
      from: { path: "^src/" },
      to: { path: "^models/" },
    },
    {
      name: "model-build-without-app",
      comment: "Сборка моделей не обращается к коду приложения. Решение 0020.",
      severity: "error",
      from: { path: "^models/" },
      to: { path: "^src/" },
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
