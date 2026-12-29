import { expect, type Page } from "@playwright/test";
import {
  type SharedFile,
  type SharedInstructions,
  sharedInstructionsSchema,
} from "../../src/observation/law-contract.ts";
import { usualWaitMs } from "./usual-wait.ts";

/** Причины словами сценариев. */
const reasonNames: Record<string, string> = {
  notText: "файл не текст",
  tooLarge: "файл слишком велик",
  gitFailed: "Git отказал",
};

/** Общие инструкции, которые приложение прислало в ответ на просьбу открытой вкладки. */
export function createSharedInstructionsFacts(page: Page) {
  const answers: SharedInstructions[] = [];
  page.on("response", async (response) => {
    if (!response.url().endsWith("/api/shared-instructions")) return;
    answers.push(sharedInstructionsSchema.parse(await response.json()));
  });

  /** Последний ответ приложения. Шаг ждёт его, потому что вкладка просит общие инструкции сама. */
  async function read(): Promise<SharedInstructions> {
    await expect.poll(() => answers.length, { timeout: usualWaitMs }).toBeGreaterThan(0);
    const answer = answers.at(-1);
    if (!answer) throw new Error("Приложение не прислало общих инструкций");
    return answer;
  }

  /** Группы агентов. Если общие инструкции неизвестны, шаг падает и называет причину. */
  async function agents() {
    const answer = await read();
    if (answer.state === "known") return answer.agents;
    throw new Error(`Общие инструкции неизвестны: ${JSON.stringify(answer.trouble)}`);
  }

  /** Пути файлов агента по порядку. У агента без файлов их нет. */
  const pathsOf = async (agent: string) =>
    (await agents()).find((group) => group.agent === agent)?.files.map(({ path }) => path) ?? [];

  async function file(path: string): Promise<SharedFile> {
    const found = (await agents()).flatMap(({ files }) => files).find((one) => one.path === path);
    if (!found) throw new Error(`Общей инструкции ${path} приложение не прислало`);
    return found;
  }

  /** Причина, по которой общие инструкции неизвестны целиком, словами сценария. */
  async function trouble() {
    const answer = await read();
    if (answer.state === "known") return undefined;
    return reasonNames[answer.trouble.reason] ?? answer.trouble.reason;
  }

  return { agents, pathsOf, file, trouble };
}
export type SharedInstructionsFacts = ReturnType<typeof createSharedInstructionsFacts>;

/** Причина, по которой текст файла неизвестен, словами сценария. */
export function nameFileTrouble({ text }: SharedFile) {
  return text.state === "unknown"
    ? (reasonNames[text.trouble.reason] ?? text.trouble.reason)
    : undefined;
}
