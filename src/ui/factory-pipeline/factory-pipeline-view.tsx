import { useEffect, useRef } from "react";
import type {
  FactoryPipelineModel,
  ListedCheck,
  ListedStage,
} from "./factory-pipeline-view-model.ts";
import "./factory-pipeline-view.css";

/** Ставит выбор с клавиатуры на кнопку, когда модель об этом просит. */
function useFocusWhen(isWanted: boolean) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isWanted) button.current?.focus();
  }, [isWanted]);
  return button;
}

function Marks({ marks }: { marks: string[] }) {
  return marks.map((mark) => (
    <span key={mark} className="mark">
      {mark}
    </span>
  ));
}

function CheckItem({ check }: { check: ListedCheck }) {
  return (
    <li>
      {check.name && <span className="check-name">{check.name}</span>}
      <Marks marks={check.marks} />
    </li>
  );
}

function StageItem({ stage }: { stage: ListedStage }) {
  const { number, name, open, isFocusWanted, marks, checks, noChecksText } = stage;
  const button = useFocusWhen(isFocusWanted);
  return (
    <li>
      <div className="stage-title">
        <span className="stage-number">{number}</span>
        <button ref={button} type="button" className="stage-name" onClick={open}>
          {name}
        </button>
        <Marks marks={marks} />
      </div>
      {noChecksText && <p className="quiet">{noChecksText}</p>}
      {checks.length > 0 && (
        <ul className="checks">
          {checks.map((check) => (
            <CheckItem key={check.id} check={check} />
          ))}
        </ul>
      )}
    </li>
  );
}

function StagesLineView({ line }: { line: NonNullable<FactoryPipelineModel["line"]> }) {
  const button = useFocusWhen(line.isFocusWanted);
  return (
    <button
      ref={button}
      type="button"
      className="stages-line"
      aria-expanded={line.isExpanded}
      onClick={line.toggle}
    >
      <span>{line.countText}</span>
      <span className="quiet">{line.commitText}</span>
    </button>
  );
}

/** Строка об этапах фабрики и список под ней или причина, по которой этапы неизвестны. */
export function FactoryPipelineView({ pipeline }: { pipeline: FactoryPipelineModel }) {
  const { notYetText, unknown, line, stages } = pipeline;
  return (
    <div className="factory-pipeline">
      {notYetText && <p className="quiet">{notYetText}</p>}
      {unknown && (
        <div className="unknown-stages">
          <p>{unknown.title}</p>
          {unknown.reasonText && <p className="trouble">{unknown.reasonText}</p>}
          {unknown.gitMessage && <p className="quiet">{unknown.gitMessage}</p>}
        </div>
      )}
      {line && <StagesLineView line={line} />}
      {stages && (
        <ol className="stages">
          {stages.map((stage) => (
            <StageItem key={stage.name} stage={stage} />
          ))}
        </ol>
      )}
    </div>
  );
}
