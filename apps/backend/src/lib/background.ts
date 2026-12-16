/**
 * 応答を返したあとに続ける処理（メール送信など）。失敗はログに残す。
 * テストでは drain() で完了を待てる。
 */
export class BackgroundTasks {
  private readonly pending = new Set<Promise<void>>();

  run(task: () => Promise<void>, label: string): void {
    const promise = task()
      .catch((error: unknown) => {
        console.error(`[background] ${label} failed`, error);
      })
      .finally(() => {
        this.pending.delete(promise);
      });
    this.pending.add(promise);
  }

  async drain(): Promise<void> {
    while (this.pending.size > 0) {
      await Promise.all(this.pending);
    }
  }
}
