import { type MouseEvent, type ReactNode, type RefObject, useEffect, useRef } from "react";
import { keepTabInside, useEscapeToClose } from "../keyboard.ts";
import "./hall-window-view.css";

type HallWindowProps = {
  title: string;
  /** Как окно называет программа чтения с экрана. */
  label: string;
  close: { text: string; act: () => void };
  /** Строки под заголовком. Они не прокручиваются. */
  underTitle: ReactNode;
  /** Что получает выбор с клавиатуры при открытии. Без этого его выбирает браузер. */
  focusFirst?: RefObject<HTMLElement | null>;
  /** Вкладка, содержимым которой служит прокручиваемая часть окна. */
  tab?: { id: string; panelId: string };
  children: ReactNode;
};

/** Окно поверх зала. Выбор с клавиатуры внутри держит и потом возвращает сам браузер. */
export function HallWindowView(props: HallWindowProps) {
  const { title, label, close, underTitle, focusFirst, tab, children } = props;
  const panel = tab && { role: "tabpanel", id: tab.panelId, "aria-labelledby": tab.id };
  const element = useRef<HTMLDialogElement>(null);
  const isPressedOutside = useRef(false);
  useEffect(() => {
    element.current?.showModal();
    focusFirst?.current?.focus();
  }, [focusFirst]);

  const isHidden = useRef(false);
  /**
   * О закрытии браузер сообщает позже, чем закрывает. К этому времени человек мог открыть следующее
   * окно, поэтому об одном закрытии страница узнаёт один раз и сразу.
   */
  const tellClosed = () => {
    if (isHidden.current) return;
    isHidden.current = true;
    close.act();
  };
  const hide = () => {
    element.current?.close();
    tellClosed();
  };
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
      className="hall-window"
      aria-label={label}
      onClose={tellClosed}
      onKeyDown={(event) => keepTabInside(event, event.currentTarget)}
      onMouseDown={rememberPress}
      onMouseUp={hideFromOutside}
    >
      <div className="hall-window-frame">
        <div className="hall-window-title">
          <h2>{title}</h2>
          <button type="button" onClick={hide}>
            {close.text}
          </button>
          {underTitle}
        </div>
        {/* Без выбора длинное содержимое не прокрутить клавишами. */}
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: прокручиваемой части нужен выбор */}
        <div className="hall-window-content" tabIndex={0} {...panel}>
          {children}
        </div>
      </div>
    </dialog>
  );
}
