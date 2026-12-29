import type { SharedTabModel } from "./shared-tab-view-model.ts";
import { FoldView } from "./stage-sections-view.tsx";
import type { StageWindowModel } from "./stage-window-view-model.ts";

type SharedTabProps = { shared: SharedTabModel } & Pick<StageWindowModel, "folding">;

// Requirement: ui/stage-window / Вкладка «Общие инструкции»
export function SharedTabView({ shared, folding }: SharedTabProps) {
  return (
    <>
      {shared.notes.map((note) => (
        <p key={note} className="law-words">
          {note}
        </p>
      ))}
      {shared.groups.map(({ title, files }) => (
        <section key={title} aria-label={title} className="shared-group">
          <h3>{title}</h3>
          {files.map((file) => (
            // biome-ignore lint/a11y/useSemanticElements: набор полей формы здесь ни при чём
            <div key={file.id} role="group" aria-label={file.title} className="fold">
              <FoldView fold={file} folding={folding} level="h4" />
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
