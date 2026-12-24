import { FactoryChoiceView } from "./factory-choice-view.tsx";
import type { MainPageModel } from "./main-page-view-model.ts";
import { SearchPlacesView } from "./search-places-view.tsx";

// Requirement: ui/factory-choice / Управление с клавиатуры
export function MainPageView({ page }: { page: MainPageModel }) {
  const { staleText, factoryChoice, searchPlaces } = page;
  return (
    <>
      {staleText && <p className="trouble">{staleText}</p>}
      <FactoryChoiceView choice={factoryChoice} />
      <SearchPlacesView search={searchPlaces} />
    </>
  );
}
