import { FactoryOverviewView } from "../factory-overview/factory-overview-view.tsx";
import { WorkshopEntryView } from "../workshop/workshop-entry-view.tsx";
import { FactoryChoiceView } from "./factory-choice-view.tsx";
import type { MainPageModel } from "./main-page-view-model.ts";
import { SearchPlacesView } from "./search-places-view.tsx";

// Requirement: ui/factory-choice / Управление с клавиатуры
export function MainPageView({ page }: { page: MainPageModel }) {
  const { staleText, factoryChoice, workshopEntry, overview, searchPlaces } = page;
  return (
    <>
      {staleText && <p className="trouble">{staleText}</p>}
      <FactoryChoiceView choice={factoryChoice} />
      {workshopEntry && <WorkshopEntryView entry={workshopEntry} />}
      {overview && <FactoryOverviewView overview={overview} />}
      <SearchPlacesView search={searchPlaces} />
    </>
  );
}
