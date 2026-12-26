import type { ReactNode } from "react";
import { useEscape } from "../keyboard.ts";
import type { WorkshopPageModel } from "./workshop-page-view-model.ts";
import "./workshop-page-view.css";

type WorkshopPageViewProps = {
  page: WorkshopPageModel;
  connectionStatus: ReactNode;
  /** Зал. Его нет, пока цех нельзя построить. */
  children: ReactNode;
};

export function WorkshopPageView({ page, connectionStatus, children }: WorkshopPageViewProps) {
  const { title, obstacle, leave } = page;
  useEscape(leave.act);
  return (
    <main className="workshop-page">
      <header>
        {title && <h1>{title}</h1>}
        {connectionStatus}
        <button type="button" className="main" onClick={leave.act}>
          {leave.text}
        </button>
      </header>
      {obstacle && (
        <div role="alert" className="workshop-obstacle">
          {obstacle.title && <p>{obstacle.title}</p>}
          <p>{obstacle.text}</p>
        </div>
      )}
      {children}
    </main>
  );
}
