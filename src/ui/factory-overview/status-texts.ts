import {
  FactoryStatus,
  SnapshotGap,
  type StatusReport,
  type UnknownStatus,
  unknown,
} from "../../observation/contract.ts";
import { Temporal } from "../../shared/clock.ts";
import { describeMoment, type Wording } from "../wording.ts";

export type StatusTexts = {
  text: string;
  /** Когда записан последний снимок фабрики, которая его больше не обновляет. */
  lastSnapshotText: string | undefined;
  /** Почему состояние неизвестно. */
  troubleText: string | undefined;
};

function describeGap(report: UnknownStatus, name: string, { t }: Wording): string {
  switch (report.reason) {
    case SnapshotGap.noSnapshot:
      return t("status.gap.noSnapshot", { name });
    case SnapshotGap.unreadable:
      return t("status.gap.unreadable", { name });
    case SnapshotGap.unfamiliarFormat:
      return report.version === null
        ? t("status.gap.unnamedFormat", { name })
        : t("status.gap.unfamiliarFormat", { name, version: report.version });
    case SnapshotGap.unfamiliarStatus:
      return t("status.gap.unfamiliarStatus", { name, word: report.word });
  }
}

// Requirement: ui/factory-overview / Состояние фабрики на странице
/** Состояние фабрики словами. */
export function describeStatus(report: StatusReport, name: string, wording: Wording): StatusTexts {
  const { t } = wording;
  const text = t(`status.${report.status}`);
  switch (report.status) {
    case FactoryStatus.running:
    case FactoryStatus.draining:
    case FactoryStatus.stopping:
      return { text, lastSnapshotText: undefined, troubleText: undefined };
    case FactoryStatus.stopped:
    case FactoryStatus.unresponsive: {
      const time = describeMoment(Temporal.Instant.from(report.writtenAt), wording);
      return { text, lastSnapshotText: t("status.lastSnapshot", { time }), troubleText: undefined };
    }
    case unknown:
      return {
        text,
        lastSnapshotText: undefined,
        troubleText: describeGap(report, name, wording),
      };
  }
}
