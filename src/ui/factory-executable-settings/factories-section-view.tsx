import { type ReactNode, useEffect, useRef } from "react";
import type { FactoriesSectionModel } from "./factories-section-view-model.ts";
import "./factories-section-view.css";

type FactoriesSectionViewProps = {
  section: FactoriesSectionModel;
  /** Настройки каждой фабрики, незапускавшиеся проекты и скрытое. */
  children: ReactNode;
};

// Requirement: ui/factory-hiding / Скрытие с клавиатуры
export function FactoriesSectionView({ section, children }: FactoriesSectionViewProps) {
  const { title, announcement, noneFoundText, brokenFileText, hintText } = section;
  const heading = useRef<HTMLHeadingElement>(null);
  // Кнопка, которую нажал человек, исчезла вместе с записью, поэтому фокусу нужно новое место.
  useEffect(() => {
    if (announcement) heading.current?.focus();
  }, [announcement]);

  return (
    <section className="factories-section">
      <h2 ref={heading} tabIndex={-1}>
        {title}
      </h2>
      <p className="announcement" aria-live="polite">
        {announcement?.text}
      </p>
      {noneFoundText && <p>{noneFoundText}</p>}
      {brokenFileText && <p className="trouble">{brokenFileText}</p>}
      {hintText && <p className="quiet">{hintText}</p>}
      {children}
    </section>
  );
}
