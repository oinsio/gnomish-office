import type { TFunction } from "i18next";
import type { Pipeline } from "../../workshop/pipeline.ts";

/** Всё, что нужно, чтобы сказать о задаче словами. */
export type CardWording = {
  t: TFunction;
  /** По конвейеру видно, какой у этапа номер. */
  pipeline: Pipeline;
  /** Время в виде для человека. */
  tellTime: (moment: string) => string;
  /** День в виде для человека. */
  tellDay: (moment: string) => string;
};
