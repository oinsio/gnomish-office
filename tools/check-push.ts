import { text } from "node:stream/consumers";
import { readUncommitted } from "./change-selection/changed-files.ts";
import { askGit } from "./change-selection/run-program.ts";
import { alreadyPassedText, hasPassed } from "./check-memory/check-memory.ts";
import { chooseForPush, type PushChoice } from "./push-selection/choose-for-push.ts";
import { readPushed } from "./push-selection/pushed-refs.ts";
import { runAllChecks } from "./run-all-checks.ts";
import { allScenarios } from "./scenarios/chosen-scenarios.ts";
import { listRunnable, readSpecFiles, readSpecifications } from "./scenarios/spec-files.ts";

const handRunText =
  "Эту команду запускает Git перед отправкой ветки. Проверить всё самому: npm run check:full\n";
const otherCommitText =
  "Отправляется не последний коммит этой папки, поэтому здесь его не проверить. Его проверит GitHub в запросе на слияние\n";
const uncommittedText =
  "На диске есть незаписанные правки, и проверены файлы вместе с ними. Без них всё проверит GitHub\n";

function describeForPush({ scenarios, because }: PushChoice): string {
  const total = listRunnable(readSpecifications(readSpecFiles())).length;
  const count = scenarios === allScenarios ? `все ${total}` : `${scenarios.length} из ${total}`;
  return `Сценарии перед отправкой: ${count}, потому что ${because}\n`;
}

// Requirement: tooling/check-layers / Отправка уже проверенного
async function checkUnlessPassed(choice: PushChoice) {
  if (hasPassed(choice.scenarios)) {
    process.stdout.write(alreadyPassedText);
  } else {
    process.stdout.write(describeForPush(choice));
    await runAllChecks(choice.scenarios);
  }
}

// Requirement: tooling/check-layers / Проверка перед отправкой
// Requirement: tooling/check-layers / Отправка другого коммита
// Requirement: tooling/check-layers / Незаписанные правки при отправке
async function checkPush() {
  const pushed = readPushed(await text(process.stdin));
  const lastCommit = askGit("rev-parse", "HEAD").trim();
  const own = pushed.filter(({ commit }) => commit === lastCommit);
  if (own.length < pushed.length) process.stdout.write(otherCommitText);
  const choice = chooseForPush(own);
  if (!choice) return;
  await checkUnlessPassed(choice);
  if (readUncommitted().files.length > 0) process.stdout.write(uncommittedText);
}

/** Git называет программе общее хранилище, а человек запускает её без слов. */
const isStartedByGit = Boolean(process.argv[2]);
if (isStartedByGit) {
  await checkPush();
} else {
  process.stdout.write(handRunText);
  process.exitCode = 1;
}
