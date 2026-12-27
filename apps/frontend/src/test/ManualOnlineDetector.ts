import type { OnlineDetector } from "@tanstack/offline-transactions";

// 通信できるかどうかを、テストから切り替える
export class ManualOnlineDetector implements OnlineDetector {
  readonly #listeners = new Set<() => void>();
  #online = true;

  setOnline(online: boolean) {
    this.#online = online;
    if (online) {
      this.notifyOnline();
    }
  }

  subscribe(callback: () => void) {
    this.#listeners.add(callback);
    return () => {
      this.#listeners.delete(callback);
    };
  }

  notifyOnline() {
    for (const listener of this.#listeners) {
      listener();
    }
  }

  isOnline() {
    return this.#online;
  }

  dispose() {
    this.#listeners.clear();
  }
}
