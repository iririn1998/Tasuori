import { use } from "react";
import { TableStateContext, type Key } from "react-aria-components";
import { ExpansionContext } from "../context.ts";

export const useRowExpansion = (cellKey: Key | undefined) => {
  const state = use(TableStateContext);
  const { phases, finishPhase } = use(ExpansionContext);

  const getParentKey = (key: Key | null | undefined) =>
    key == null ? null : state?.collection.getItem(key)?.parentKey;

  const rowKey = getParentKey(cellKey);
  const ancestorKeys: Key[] = [];
  for (let key = getParentKey(rowKey); key != null; key = getParentKey(key)) {
    ancestorKeys.push(key);
  }
  const movingKey =
    ancestorKeys.find((key) => phases.get(key) === "closing") ??
    ancestorKeys.find((key) => phases.has(key));

  return {
    isTree: state?.treeColumn != null,
    isClosing: rowKey != null && phases.get(rowKey) === "closing",
    phase: movingKey == null ? undefined : phases.get(movingKey),
    finishPhase: () => {
      if (movingKey != null) {
        finishPhase(movingKey);
      }
    },
  };
};
