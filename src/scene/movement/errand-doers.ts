import { type Character, isAtCube } from "./character.ts";
import type { CrewHall } from "./crew-hall.ts";
import { type Change, callFree, callNewcomer } from "./free-characters.ts";
import { spotBeside } from "./hall-spots.ts";
import type { CubeSpot } from "./staging.ts";
import { Doer, type TaskMove } from "./task-moves.ts";

export const findOwner = ({ characters }: CrewHall, taskNumber: string) =>
  characters.find((character) => isAtCube(character, taskNumber));

/** Зовёт того, кто должен заняться кубом. Место говорит, куда ему идти сначала. */
export function call(change: Change, doer: Doer, move: TaskMove, place: CubeSpot): Character {
  const { taskNumber, from } = move;
  switch (doer) {
    case Doer.owner: {
      const owner = findOwner(change.hall, taskNumber);
      if (!owner) throw new Error(`У куба ${taskNumber} нет гнома`);
      return owner;
    }
    case Doer.resting:
      return callFree(change, "worker", spotBeside(place, change.hall.plan));
    case Doer.newcomer:
      return callNewcomer(change, "worker", from ? undefined : taskNumber);
  }
}
