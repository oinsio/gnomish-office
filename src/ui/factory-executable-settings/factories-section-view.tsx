import type { ReactNode } from "react";
import type { FactoriesSectionModel } from "./factories-section-view-model.ts";
import "./factories-section-view.css";

type FactoriesSectionViewProps = {
  section: FactoriesSectionModel;
  /** Настройки каждой фабрики. */
  children: ReactNode;
};

export function FactoriesSectionView({ section, children }: FactoriesSectionViewProps) {
  const { title, noneFoundText, brokenFileText, hintText } = section;
  return (
    <section className="factories-section">
      <h2>{title}</h2>
      {noneFoundText && <p>{noneFoundText}</p>}
      {brokenFileText && <p className="trouble">{brokenFileText}</p>}
      {hintText && <p className="quiet">{hintText}</p>}
      {children}
    </section>
  );
}
