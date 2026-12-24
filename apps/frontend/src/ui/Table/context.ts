import { createContext } from "react";
import type { Key } from "react-aria-components";

export type ExpansionPhase = "opening" | "closing";

type ExpansionContextValue = {
  phases: ReadonlyMap<Key, ExpansionPhase>;
  finishPhase: (key: Key) => void;
};

export const ExpansionContext = createContext<ExpansionContextValue>({
  phases: new Map(),
  finishPhase: () => {},
});
