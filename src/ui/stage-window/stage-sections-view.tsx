import { useId } from "react";
import { LawTextView } from "./law-text-view.tsx";
import type { Fold } from "./stage-sections-view-model.ts";
import type { StageWindowModel } from "./stage-window-view-model.ts";
import "./stage-sections-view.css";

function SettingValue({ values }: { values: string[] }) {
  const [only, ...others] = values;
  if (others.length === 0) return only && <span className="setting-value">{only}</span>;
  return (
    <ul>
      {values.map((value, place) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: части значения могут повторяться, а порядок их не меняется
        <li key={place} className="setting-value">
          {value}
        </li>
      ))}
    </ul>
  );
}

function SettingsView({ settings }: Pick<Fold, "settings">) {
  return (
    <ul className="law-settings">
      {settings.map(({ name, values, comment }) => (
        <li key={name}>
          <span className="setting-name">{name}</span> <SettingValue values={values} />
          {comment !== null && <p className="setting-comment">{comment}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Уровень заголовка. Раздел стоит под заголовком окна, а блоки вложены в него. */
type Level = "h3" | "h4" | "h5";
const nextLevel: Record<Level, Level> = { h3: "h4", h4: "h5", h5: "h5" };

const headingNumbers: Record<Level, number> = { h3: 3, h4: 4, h5: 5 };

type FoldingProps = Pick<StageWindowModel, "folding">;

function FoldContent({ fold, folding, level }: FoldingProps & { fold: Fold; level: Level }) {
  const { words, command, settings, lawText, blocks } = fold;
  return (
    <div className="fold-content">
      {words.map((text) => (
        <p key={text} className="law-words">
          {text}
        </p>
      ))}
      {command && (
        // biome-ignore lint/a11y/useSemanticElements: набор полей формы здесь ни при чём
        <div role="group" aria-label={command.title}>
          <pre>{command.text}</pre>
        </div>
      )}
      {settings.length > 0 && <SettingsView settings={settings} />}
      {lawText && <LawTextView text={lawText} headingAbove={headingNumbers[level]} />}
      {blocks.map((block) => (
        // biome-ignore lint/a11y/useSemanticElements: набор полей формы здесь ни при чём
        <div key={block.id} role="group" aria-label={block.title} className="fold">
          <FoldView fold={block} folding={folding} level={nextLevel[level]} />
        </div>
      ))}
    </div>
  );
}

/** Заголовок блока и под ним содержимое, если блок развёрнут. */
export function FoldView({ fold, folding, level }: FoldingProps & { fold: Fold; level: Level }) {
  const lineId = useId();
  const Heading = level;
  const { id, title, line } = fold;
  const isUnfolded = folding.isUnfolded(id);
  return (
    <>
      <div className="fold-title">
        <Heading>
          <button
            type="button"
            aria-expanded={isUnfolded}
            aria-describedby={line ? lineId : undefined}
            onClick={() => folding.toggle(id)}
          >
            {title}
          </button>
        </Heading>
        {line && (
          <span id={lineId} className="fold-line">
            {line}
          </span>
        )}
      </div>
      {isUnfolded && <FoldContent {...{ fold, folding, level }} />}
    </>
  );
}

// Requirement: ui/stage-window / Окно этапа с клавиатуры и для программы чтения с экрана
export function StageSectionsView({
  sections,
  folding,
}: Pick<StageWindowModel, "sections" | "folding">) {
  return sections.map((fold) => (
    <section key={fold.id} aria-label={fold.title} className="fold">
      <FoldView fold={fold} folding={folding} level="h3" />
    </section>
  ));
}
