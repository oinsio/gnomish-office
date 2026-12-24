import { type AwaitingKnowledge, Knowledge } from "../../observation/contract.ts";

/** Название приложения. На всех языках оно одинаково. */
export const officeName = "Gnomish Office";

// Requirement: ui/factory-overview / Число в заголовке вкладки
/** Заголовок вкладки. Число стоит в нём, только когда оно известно и больше нуля. */
export function describeTabTitle(knowledge: AwaitingKnowledge | undefined): string {
  switch (knowledge?.state) {
    case Knowledge.known:
    case Knowledge.outdated: {
      const count = knowledge.list.tasks.length;
      return count > 0 ? `(${count}) ${officeName}` : officeName;
    }
    case Knowledge.notYet:
    case Knowledge.unknown:
    case undefined:
      return officeName;
  }
}
