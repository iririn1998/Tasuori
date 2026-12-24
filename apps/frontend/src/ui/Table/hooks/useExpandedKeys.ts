import { useState } from "react";
import { xor } from "es-toolkit";
import type { Key, TableProps } from "react-aria-components";
import type { ExpansionPhase } from "../context.ts";

type UseExpandedKeysOptions = Pick<
  TableProps,
  "expandedKeys" | "defaultExpandedKeys" | "onExpandedChange"
>;

export const useExpandedKeys = ({
  expandedKeys,
  defaultExpandedKeys = [],
  onExpandedChange,
}: UseExpandedKeysOptions) => {
  const [internalKeys, setInternalKeys] = useState(defaultExpandedKeys);
  const [phases, setPhases] = useState<ReadonlyMap<Key, ExpansionPhase>>(new Map());

  const currentKeys = new Set(expandedKeys ?? internalKeys);
  const closingKeys = [...phases.keys()].filter((key) => phases.get(key) === "closing");
  // 閉じる行は、アニメーションが終わるまで子の行を表示しておく
  const renderedKeys = new Set([...currentKeys, ...closingKeys]);

  const changeRenderedKeys = (keys: Set<Key>) => {
    const nextKeys = new Set(currentKeys);
    const nextPhases = new Map(phases);
    for (const key of xor([...renderedKeys], [...keys])) {
      if (nextKeys.delete(key)) {
        nextPhases.set(key, "closing");
      } else {
        nextKeys.add(key);
        nextPhases.set(key, "opening");
      }
    }
    setPhases(nextPhases);
    setInternalKeys(nextKeys);
    onExpandedChange?.(nextKeys);
  };

  const finishPhase = (key: Key) => {
    setPhases((prev) => {
      if (!prev.has(key)) {
        return prev;
      }
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  };

  const finishClosing = () => {
    if (closingKeys.length > 0) {
      setPhases(new Map([...phases].filter(([, phase]) => phase !== "closing")));
    }
  };

  return { renderedKeys, changeRenderedKeys, phases, finishPhase, finishClosing };
};
