// サーバー側の動きを、テストから起こす
export class FakeWebSocket extends EventTarget {
  static readonly instances: FakeWebSocket[] = [];
  readonly url: string;
  readonly sent: unknown[] = [];
  isClosedByClient = false;

  constructor(url: string) {
    super();
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(JSON.parse(data));
  }

  close() {
    this.isClosedByClient = true;
  }

  open() {
    this.dispatchEvent(new Event("open"));
  }

  receive(data: string) {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }

  drop() {
    this.dispatchEvent(new Event("close"));
  }
}
