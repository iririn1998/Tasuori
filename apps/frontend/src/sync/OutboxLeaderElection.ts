import { IndexedDBAdapter, type LeaderElection } from "@tanstack/offline-transactions";

let indexedDBProbe: Promise<boolean> | undefined;

const canUseIndexedDB = () =>
  (indexedDBProbe ??= IndexedDBAdapter.probe().then(({ available }) => available));

// 未送信の変更を保存して送る、担当のタブを選ぶ。担当のタブが閉じたら、待っていたタブが引き継ぐ。
// ライブラリの既定の選出は起動時に 1 回試すだけで引き継がないため、担当が空くまで待つ。
// IndexedDB を使えない端末では、どのタブも担当にならず、変更を保存せずに直接送る
export class OutboxLeaderElection implements LeaderElection {
  readonly #lockName: string;
  readonly #listeners = new Set<(isLeader: boolean) => void>();
  readonly #waiting = new AbortController();
  #leader = false;
  #release = () => {};

  constructor(lockName: string) {
    this.#lockName = lockName;
  }

  #hold() {
    return new Promise<void>((resolve) => {
      this.#release = resolve;
    });
  }

  #setLeader(isLeader: boolean) {
    if (this.#leader === isLeader) {
      return;
    }
    this.#leader = isLeader;
    for (const listener of this.#listeners) {
      listener(isLeader);
    }
  }

  async requestLeadership() {
    if (!(await canUseIndexedDB())) {
      return false;
    }
    const acquired = await new Promise<boolean>((resolve) => {
      navigator.locks
        .request(this.#lockName, { ifAvailable: true }, (lock) => {
          if (!lock) {
            resolve(false);
            return undefined;
          }
          this.#leader = true;
          resolve(true);
          return this.#hold();
        })
        .catch(() => resolve(false));
    });
    if (!acquired) {
      navigator.locks
        .request(this.#lockName, { signal: this.#waiting.signal }, () => {
          this.#setLeader(true);
          return this.#hold();
        })
        // 担当になる前に releaseLeadership で待つのをやめたとき
        .catch(() => {});
    }
    return acquired;
  }

  releaseLeadership() {
    this.#waiting.abort();
    this.#release();
    this.#setLeader(false);
  }

  isLeader() {
    return this.#leader;
  }

  onLeadershipChange(callback: (isLeader: boolean) => void) {
    this.#listeners.add(callback);
    return () => {
      this.#listeners.delete(callback);
    };
  }
}
