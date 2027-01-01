import { parseArgs } from "node:util";
import { BuildFailure } from "./build-failure.ts";
import { buildModels } from "./model-build.ts";

// Папку моделей называет команда из package.json, а имена моделей и ключ `--draft` дописывает агент.
const { values, positionals } = parseArgs({
  options: { draft: { type: "boolean", default: false } },
  allowPositionals: true,
});
const [root = "models", ...models] = positionals;

try {
  await buildModels(
    root,
    { models, isDraft: values.draft },
    { say: (line) => process.stdout.write(`${line}\n`) },
  );
} catch (error) {
  if (!(error instanceof BuildFailure)) throw error;
  process.stderr.write(`${error.message}\n`);
  if (error.cause instanceof Error) process.stderr.write(`\n${error.cause.stack}\n`);
  process.exitCode = 1;
}
