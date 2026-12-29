import { type MouseEvent, useEffect, useRef } from "react";
import { keepTabInside, useEscapeToClose } from "../keyboard.ts";
import type { TaskCardModel } from "./task-card-view-model.ts";
import "./task-card-view.css";
import { TaskDocumentsView } from "./task-documents-view.tsx";

function TrackerLine({ tracker }: { tracker: NonNullable<TaskCardModel["tracker"]> }) {
  const { text, address } = tracker;
  if (!address) return <p>{text}</p>;
  return (
    <a href={address} target="_blank" rel="noreferrer">
      {text}
    </a>
  );
}

// Requirement: ui/task-card / Окно карточки
// Requirement: ui/task-card / Карточка с клавиатуры и для программы чтения с экрана
/** Окно поверх зала. Выбор с клавиатуры внутри держит и потом возвращает сам браузер. */
export function TaskCardView({ card }: { card: TaskCardModel }) {
  const { title, name, close, tracker, facts, documents } = card;
  const element = useRef<HTMLDialogElement>(null);
  const isPressedOutside = useRef(false);
  useEffect(() => element.current?.showModal(), []);

  const hide = () => element.current?.close();
  useEscapeToClose(hide);
  /** Содержимое закрывает окно целиком, поэтому само окно под указателем бывает только за его краем. */
  const isOutside = ({ target }: MouseEvent) => target === element.current;
  const rememberPress = (event: MouseEvent) => {
    isPressedOutside.current = isOutside(event);
  };
  const hideFromOutside = (event: MouseEvent) => {
    // Человек мог выделять текст в окне и отпустить кнопку уже за его краем.
    if (isPressedOutside.current && isOutside(event)) hide();
  };

  return (
    <dialog
      ref={element}
      className="task-card"
      aria-label={title}
      onClose={close.act}
      onKeyDown={(event) => keepTabInside(event, event.currentTarget)}
      onMouseDown={rememberPress}
      onMouseUp={hideFromOutside}
    >
      <div className="task-card-window">
        <div className="task-card-title">
          <h2>{title}</h2>
          <button type="button" onClick={hide}>
            {close.text}
          </button>
          {name && <p>{name}</p>}
        </div>
        {/* Без выбора длинную карточку не прокрутить клавишами. */}
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: прокручиваемой части нужен выбор */}
        <div className="task-card-content" tabIndex={0}>
          {facts.map((fact) => (
            <p key={fact}>{fact}</p>
          ))}
          {tracker && <TrackerLine tracker={tracker} />}
          <TaskDocumentsView documents={documents} />
        </div>
      </div>
    </dialog>
  );
}
