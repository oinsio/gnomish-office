import { useTranslation } from "react-i18next";
import type { ModelSet } from "../../scene/model-sets.ts";
import { translateSetText } from "../interface-texts.ts";
import { moveCoat, readCoatOrder } from "./coat-order.ts";
import type { LookChoice } from "./look-choice.ts";

/** Кнопка у окраса. Без `act` она на месте, но не работает. */
type CoatButton = { text: string; label: string; act: (() => void) | undefined };

export type CoatOrderModel = {
  title: string;
  hint: string;
  /** Слова о пустой очереди. */
  emptyText: string | undefined;
  coats: { code: string; name: string; buttons: CoatButton[] }[];
  additionsTitle: string | undefined;
  additions: CoatButton[];
};

// Requirement: ui/look-settings / Очередь окрасов котят
// Requirement: ui/look-settings / Правка очереди окрасов
/** Очередь окрасов выбранного набора. Если окрас один, выбирать не из чего, и очереди нет. */
export function useCoatOrder(
  { look, choose }: LookChoice,
  { code: setCode, passports }: ModelSet,
): CoatOrderModel | undefined {
  const { t, i18n } = useTranslation();
  const { coats } = passports.kitten;
  if (coats.length < 2) return undefined;

  const saved = look["coat-orders"];
  const order = readCoatOrder(saved, { code: setCode, coats });
  const save = (next: string[]) => choose("coat-orders", { ...saved, [setCode]: next });
  const nameOf = (coat: string) => translateSetText(i18n, setCode, `coats.${coat}`);

  function describeCoat(coat: string, index: number) {
    const name = nameOf(coat);
    const isFirst = index === 0;
    const isLast = index === order.length - 1;
    return {
      code: coat,
      name,
      buttons: [
        {
          text: t("look.coats.raise"),
          label: t("look.coats.raiseCoat", { name }),
          act: isFirst ? undefined : () => save(moveCoat(order, coat, -1)),
        },
        {
          text: t("look.coats.lower"),
          label: t("look.coats.lowerCoat", { name }),
          act: isLast ? undefined : () => save(moveCoat(order, coat, 1)),
        },
        {
          text: t("look.coats.remove"),
          label: t("look.coats.removeCoat", { name }),
          act: () => save(order.filter((other) => other !== coat)),
        },
      ],
    };
  }

  const others = coats.map(({ code }) => code).filter((coat) => !order.includes(coat));
  return {
    title: t("look.coats.title"),
    hint: t("look.coats.hint"),
    emptyText: order.length === 0 ? t("look.coats.empty") : undefined,
    coats: order.map(describeCoat),
    additionsTitle: others.length > 0 ? t("look.coats.add") : undefined,
    additions: others.map((coat) => ({
      text: nameOf(coat),
      label: t("look.coats.addCoat", { name: nameOf(coat) }),
      act: () => save([...order, coat]),
    })),
  };
}
