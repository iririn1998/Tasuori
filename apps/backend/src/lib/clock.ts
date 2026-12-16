/** 現在時刻の取得。テストで期限切れなどを再現できるよう差し替え可能にする。 */
export type Clock = { now: () => Date };

export const systemClock: Clock = { now: () => new Date() };

export const addMilliseconds = (date: Date, ms: number): Date => new Date(date.getTime() + ms);

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
