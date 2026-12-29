import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import type { HallLine, WorkshopHallModel } from "./workshop-hall-view-model.ts";
import "./workshop-hall-view.css";

type Shown = NonNullable<WorkshopHallModel["shown"]>;

/** Подпись стоит над точкой сцены. Стили не дают ей выйти за край окна. */
function StationLabelsView({ labels }: Pick<Shown, "labels">) {
  return (
    <div className="station-labels" aria-hidden="true">
      {labels.map(({ text, point }) => (
        <span
          key={text}
          className="station-label"
          hidden={!point}
          style={{ "--x": `${point?.x}px`, "--y": `${point?.y}px` } as CSSProperties}
        >
          {text}
        </span>
      ))}
    </div>
  );
}

// Requirement: scene/cube-choice / Строка задачи открывает карточку
// Requirement: scene/cube-choice / Задача без куба
function LineView({ line: { text, task } }: { line: HallLine }) {
  if (!task) return text;
  return (
    <button type="button" onClick={task.choose} onFocus={task.focus} onBlur={task.blur}>
      {text}
    </button>
  );
}

/**
 * Строки о том, чего в цехе не показать. Их видит и зрячий человек. Роли `status` здесь нет, потому
 * что на странице её уже носит состояние связи.
 */
function NoticesView({ notices }: Pick<Shown, "notices">) {
  return (
    <div className="workshop-notices" aria-live="polite">
      {notices.map((notice) => (
        <p key={notice.key}>
          <LineView line={notice} />
        </p>
      ))}
    </div>
  );
}

type DescriptionProps = Pick<Shown, "description" | "tasks" | "sign">;

function DescriptionView({ description, tasks, sign }: DescriptionProps) {
  const { title, stationsTitle, stations, facts } = description;
  return (
    <section className="workshop-description" aria-label={title}>
      <ol aria-label={stationsTitle}>
        {stations.map((station) => (
          <li key={station}>{station}</li>
        ))}
      </ol>
      <ul>
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      {tasks.lines.length > 0 && (
        <ul aria-label={tasks.title}>
          {tasks.lines.map((line) => (
            <li key={line.key}>
              <LineView line={line} />
            </li>
          ))}
        </ul>
      )}
      {sign && (
        <>
          <p className="sign-phrase">{sign.phrase}</p>
          <p className="sign-status">{sign.status}</p>
        </>
      )}
    </section>
  );
}

// Requirement: scene/workshop-hall / Подпись участка
// Requirement: scene/status-sign / Вывеска для программы чтения с экрана
export function WorkshopHallView({ hall, card }: { hall: WorkshopHallModel; card: ReactNode }) {
  const { place, waitingText, failureText, shown } = hall;
  const element = useRef<HTMLDivElement>(null);
  const isCardOpen = Boolean(card);
  useEffect(() => {
    // Браузер возвращает выбор на строку задачи сам. Если её больше нет, выбор остался ни на чём.
    if (!isCardOpen) return;
    return () => {
      if (document.activeElement === document.body) element.current?.focus();
    };
  }, [isCardOpen]);
  return (
    <div className="workshop-hall" ref={element} tabIndex={-1}>
      {!failureText && <div className="workshop-scene" aria-hidden="true" ref={place} />}
      {waitingText && <p className="workshop-message">{waitingText}</p>}
      {failureText && (
        <p role="alert" className="workshop-message">
          {failureText}
        </p>
      )}
      {shown && (
        <>
          <StationLabelsView labels={shown.labels} />
          <button
            type="button"
            className="overview"
            aria-pressed={shown.overview.isShown}
            onClick={shown.overview.show}
          >
            {shown.overview.text}
          </button>
          <NoticesView notices={shown.notices} />
          <DescriptionView description={shown.description} tasks={shown.tasks} sign={shown.sign} />
        </>
      )}
      {card}
    </div>
  );
}
