import { HallWindowView } from "../hall-window/hall-window-view.tsx";
import { LawSwitchView } from "./law-switch-view.tsx";
import { OpenedFileView } from "./opened-file-view.tsx";
import { StageSectionsView } from "./stage-sections-view.tsx";
import type { StageWindowModel } from "./stage-window-view-model.ts";
import "./stage-window-view.css";

function NewLawView({ newLaw }: { newLaw: NonNullable<StageWindowModel["newLaw"]> }) {
  const { text, missing, show } = newLaw;
  return (
    <div className="stage-window-new-law">
      <p role="status">{text}</p>
      {missing && <p>{missing}</p>}
      {show && (
        <button type="button" onClick={show.act}>
          {show.text}
        </button>
      )}
    </div>
  );
}

// Requirement: ui/stage-window / Окно этапа с клавиатуры и для программы чтения с экрана
export function StageWindowView({ window }: { window: StageWindowModel }) {
  const { title, label, close, law, lawSwitch, newLaw, file, everything, sections, folding } =
    window;
  return (
    <HallWindowView
      {...{ title, label, close }}
      underTitle={
        <>
          {law && (
            <p className="stage-window-law">
              <span>{law.title}</span> <span>{law.commit}</span>
            </p>
          )}
          <LawSwitchView lawSwitch={lawSwitch} />
          {newLaw && <NewLawView newLaw={newLaw} />}
        </>
      }
    >
      {lawSwitch.instead ? (
        <p className="law-switch-instead">{lawSwitch.instead}</p>
      ) : file ? (
        <OpenedFileView file={file} />
      ) : (
        <>
          <button type="button" className="unfold-everything" onClick={everything.act}>
            {everything.text}
          </button>
          <StageSectionsView sections={sections} folding={folding} />
        </>
      )}
    </HallWindowView>
  );
}
