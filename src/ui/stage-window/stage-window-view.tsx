import { useId } from "react";
import { HallWindowView } from "../hall-window/hall-window-view.tsx";
import { LawSwitchView } from "./law-switch-view.tsx";
import { OpenedFileView } from "./opened-file-view.tsx";
import { SharedTabView } from "./shared-tab-view.tsx";
import { StageSectionsView } from "./stage-sections-view.tsx";
import type { StageWindowModel } from "./stage-window-view-model.ts";
import { WindowTabsView } from "./window-tabs-view.tsx";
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

/** Содержимое выбранной вкладки. Файл, открытый по ссылке, стоит вместо него. */
function TabContentView({ window }: { window: StageWindowModel }) {
  const { lawSwitch, file, everything, sections, shared, folding } = window;
  if (file) return <OpenedFileView file={file} />;
  if (!shared && lawSwitch.instead) {
    return <p className="law-switch-instead">{lawSwitch.instead}</p>;
  }
  const hasFolds = shared ? shared.groups.length > 0 : true;
  return (
    <>
      {hasFolds && (
        <button type="button" className="unfold-everything" onClick={everything.act}>
          {everything.text}
        </button>
      )}
      {shared ? (
        <SharedTabView shared={shared} folding={folding} />
      ) : (
        <StageSectionsView sections={sections} folding={folding} />
      )}
    </>
  );
}

// Requirement: ui/stage-window / Окно этапа с клавиатуры и для программы чтения с экрана
export function StageWindowView({ window }: { window: StageWindowModel }) {
  const { title, label, close, law, lawSwitch, newLaw, tabs } = window;
  const idStart = useId();
  const idOf = (tab: string) => `${idStart}-${tab}`;
  return (
    <HallWindowView
      {...{ title, label, close }}
      tab={{ id: idOf(tabs.chosen), panelId: `${idStart}-panel` }}
      underTitle={
        <>
          {law && (
            <p className="stage-window-law">
              <span>{law.title}</span> <span>{law.commit}</span>
            </p>
          )}
          <LawSwitchView lawSwitch={lawSwitch} />
          {newLaw && <NewLawView newLaw={newLaw} />}
          <WindowTabsView tabs={tabs} idOf={idOf} />
        </>
      }
    >
      <TabContentView window={window} />
    </HallWindowView>
  );
}
