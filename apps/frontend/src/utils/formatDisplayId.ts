export const formatDisplayId = (displayId: string | null, idPrefix: string) =>
  displayId ?? `${idPrefix}-…`;
