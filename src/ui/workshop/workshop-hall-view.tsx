import { type ReactNode, useEffect, useRef } from "react";
import type { HallLine, WorkshopHallModel } from "./workshop-hall-view-model.ts";
import "./workshop-hall-view.css";

type Shown = NonNullable<WorkshopHallModel["shown"]>;

// Requirement: scene/cube-choice / Строка задачи открывает карточку
// Requirement: scene/cube-choice / Задача без куба
// Requirement: scene/station-choice / Участок открывает окно с клавиатуры
function LineView({ line: { text, thing } }: { line: HallLine }) {
  if (!thing) return text;
  return (
    <button type="button" onClick={thing.choose} onFocus={thing.focus} onBlur={thing.blur}>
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

type DescriptionProps = Pick<Shown, "description" | "stations" | "outlined" | "tasks" | "sign">;

function DescriptionView(props: DescriptionProps) {
  const { description, stations, outlined, tasks, sign } = props;
  const { title, stationsTitle, facts } = description;
  return (
    <section className="workshop-description" aria-label={title}>
      <ol aria-label={stationsTitle}>
        {stations.map((station) => (
          <li key={station.key}>
            <LineView line={station} />
          </li>
        ))}
      </ol>
      <ul>
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      {outlined && <p className="outlined-thing">{outlined}</p>}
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

// Requirement: scene/status-sign / Вывеска для программы чтения с экрана
type WorkshopHallViewProps = {
  hall: WorkshopHallModel;
  /** Открыто ли поверх зала окно, пусть даже нарисованное не здесь. */
  isWindowOpen: boolean;
  children: ReactNode;
};

export function WorkshopHallView({ hall, isWindowOpen, children }: WorkshopHallViewProps) {
  const { place, waitingText, failureText, shown } = hall;
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Браузер возвращает выбор на строку задачи или кнопку участка сам. Если её больше нет, выбор остался ни на чём.
    if (!isWindowOpen) return;
    return () => {
      if (document.activeElement === document.body) element.current?.focus();
    };
  }, [isWindowOpen]);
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
          <button
            type="button"
            className="overview"
            aria-pressed={shown.overview.isShown}
            onClick={shown.overview.show}
          >
            {shown.overview.text}
          </button>
          <NoticesView notices={shown.notices} />
          <DescriptionView {...shown} />
        </>
      )}
      {children}
    </div>
  );
}
