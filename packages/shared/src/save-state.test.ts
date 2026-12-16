import { describe, expect, it } from "vite-plus/test";
import * as Y from "yjs";
import { decodeBase64, encodeBase64, encodeSavedSnapshot, isDocumentSaved } from "./save-state.ts";

describe("保存確認の判定", () => {
  it("base64 の変換は往復できる", () => {
    const ascii = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));
    expect(encodeBase64(ascii("Man"))).toBe("TWFu");
    expect(encodeBase64(ascii("Ma"))).toBe("TWE=");
    expect(encodeBase64(ascii("M"))).toBe("TQ==");
    const bytes = Uint8Array.from({ length: 300 }, (_, i) => (i * 37) % 256);
    expect(decodeBase64(encodeBase64(bytes))).toEqual(bytes);
    expect(decodeBase64("")).toEqual(new Uint8Array());
  });

  it("文字を削除しただけの変更は、削除を含む保存の後でなければ保存済みにならない", () => {
    const doc = new Y.Doc();
    const text = new Y.XmlText("ABCDE");
    doc.getXmlFragment("description").insert(0, [text]);
    const saved = encodeSavedSnapshot(doc);
    expect(isDocumentSaved(doc, saved)).toBe(true);

    const stateVector = Y.encodeStateVector(doc);
    text.delete(2, 3);
    expect(Y.encodeStateVector(doc)).toEqual(stateVector);
    expect(isDocumentSaved(doc, saved)).toBe(false);

    // サーバーが削除を受け取って保存した結果なら保存済み
    const server = new Y.Doc();
    Y.applyUpdate(server, Y.encodeStateAsUpdate(doc));
    expect(isDocumentSaved(doc, encodeSavedSnapshot(server))).toBe(true);
  });

  it("保存の後に追加した変更や、他の端末の削除だけを含む保存は、自分の変更の保存済みにならない", () => {
    const doc = new Y.Doc();
    const text = new Y.XmlText("ABCDE");
    doc.getXmlFragment("description").insert(0, [text]);
    const saved = encodeSavedSnapshot(doc);
    text.insert(5, "F");
    expect(isDocumentSaved(doc, saved)).toBe(false);

    // 別々の範囲を削除した 2 つの端末。相手の削除だけを含む保存では、自分の削除は保存済みにならない
    const other = new Y.Doc();
    Y.applyUpdate(other, Y.encodeStateAsUpdate(doc));
    (other.getXmlFragment("description").get(0) as Y.XmlText).delete(0, 1);
    text.delete(4, 2);
    const merged = new Y.Doc();
    Y.applyUpdate(merged, Y.encodeStateAsUpdate(other));
    expect(isDocumentSaved(doc, encodeSavedSnapshot(merged))).toBe(false);
    Y.applyUpdate(merged, Y.encodeStateAsUpdate(doc));
    expect(isDocumentSaved(doc, encodeSavedSnapshot(merged))).toBe(true);
  });
});
