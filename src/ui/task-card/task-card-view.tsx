import { HallWindowView } from "../hall-window/hall-window-view.tsx";
import type { TaskCardModel } from "./task-card-view-model.ts";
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
export function TaskCardView({ card }: { card: TaskCardModel }) {
  const { title, name, close, tracker, facts, documents } = card;
  return (
    <HallWindowView title={title} label={title} close={close} underTitle={name && <p>{name}</p>}>
      {facts.map((fact) => (
        <p key={fact}>{fact}</p>
      ))}
      {tracker && <TrackerLine tracker={tracker} />}
      <TaskDocumentsView documents={documents} />
    </HallWindowView>
  );
}
