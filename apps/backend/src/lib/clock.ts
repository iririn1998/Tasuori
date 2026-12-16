/** 現在時刻の取得と、時刻を指定した処理の予約。テストで期限切れなどを再現できるよう差し替え可能にする。 */
export type Clock = {
  now: () => Date;
  /** at の時刻になったら callback を呼ぶ。戻り値の関数で取り消す。 */
  schedule: (at: Date, callback: () => void) => () => void;
};

/** setTimeout に渡せる最大の待ち時間（約 24.8 日）。これより先の予約は途中で待ち直す。 */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

export const systemClock: Clock = {
  now: () => new Date(),
  schedule: (at, callback) => {
    let timer: NodeJS.Timeout;
    const arm = () => {
      const delay = Math.min(Math.max(at.getTime() - Date.now(), 0), MAX_TIMEOUT_MS);
      timer = setTimeout(() => (Date.now() >= at.getTime() ? callback() : arm()), delay);
      timer.unref();
    };
    arm();
    return () => clearTimeout(timer);
  },
};

export const addMilliseconds = (date: Date, ms: number): Date => new Date(date.getTime() + ms);

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
